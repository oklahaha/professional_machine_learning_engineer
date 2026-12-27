"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { Card, CardBank } from "@/lib/cards";
import {
  EMPTY_FILTER,
  filterCards,
  isStart,
  orStart,
  pruneFilter,
  toggleCourse as toggleCourseIn,
  toggleUnit as toggleUnitIn,
  unitKey,
  type DeckFilter,
} from "@/lib/deck";
import { courseLabel } from "@/lib/dsai";
import {
  LEARNING_STEPS,
  MAX_INTERVAL,
  RELEARN_STEPS,
  MIN_EASE,
  STARTING_EASE,
  buildQueue,
  countCards,
  GRADE_LABEL,
  dayKey,
  previewIntervals,
  requeue,
  schedule,
  seedFrom,
  stateOf,
  type CardState,
  type Grade,
  type Phase,
  type States,
} from "@/lib/srs";
import DeckPanel, { type CourseStat } from "./DeckPanel";
import Flashcard from "./Flashcard";
import ModeSwitch, { HomeLink } from "./ModeSwitch";
import StyleToggle from "./StyleToggle";

const DEFAULT_LIMITS = { newPerDay: 20, reviewPerDay: 200 };
const EMPTY_DAY: DayLog = { newDone: 0, reviewsDone: 0 };

type DayLog = { newDone: number; reviewsDone: number };
type Limits = { newPerDay: number; reviewPerDay: number };
// Everything one grade changed, as it was before: enough to put the card back exactly.
// `note` is when the graded card comes back ("Back in 10m"), shown beside Undo: grading a new card
// leaves "in queue" unchanged (it is still in learning), so without it a grade can look like a no-op.
type Undo = { states: States; log: Record<string, DayLog>; queue: string[]; label: string; note: string };

type Persisted = {
  version: 1;
  states: States;
  log: Record<string, DayLog>; // "YYYY-MM-DD" (local midnight) -> what was done that day
  limits: Limits;
  courses: string[]; // whole-course filter; empty = the whole deck
  units: string[]; // "COURSE::UNIT" selections narrowing their course; see lib/deck.ts
  shuffleSeed?: number; // 0/absent = deck order; added field, still version 1
};

const PHASES = new Set<Phase>(["new", "learning", "review", "relearning"]);

const clamp = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

/**
 * Stored scheduling state is never trusted: it can be months old, hand-edited in devtools, or
 * written by an earlier version of this file. Coerce every field into range rather than letting
 * a NaN interval or an unknown phase wedge the queue.
 */
function sanitizeState(v: unknown): CardState | null {
  if (!v || typeof v !== "object") return null;
  const s = v as Record<string, unknown>;
  if (typeof s.phase !== "string" || !PHASES.has(s.phase as Phase)) return null;
  const steps = s.phase === "relearning" ? RELEARN_STEPS : LEARNING_STEPS;
  return {
    phase: s.phase as Phase,
    step: Number.isInteger(s.step) ? clamp(s.step, 0, steps.length - 1, 0) : 0,
    ease: clamp(s.ease, MIN_EASE, 5, STARTING_EASE),
    interval: clamp(s.interval, 0, MAX_INTERVAL, 0),
    reps: clamp(s.reps, 0, 1e6, 0),
    lapses: clamp(s.lapses, 0, 1e6, 0),
    due: clamp(s.due, 0, Number.MAX_SAFE_INTEGER, 0),
  };
}

function load({ cards, courses, units, storageKey }: CardBank): Persisted | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<Persisted>;
    const ids = new Set(cards.map((c) => c.id));

    const states: States = {};
    if (p.states && typeof p.states === "object") {
      for (const [id, v] of Object.entries(p.states)) {
        // Orphan: editing a DSAI card's Front changes its content hash, so this schedule no longer
        // belongs to any card in the deck. Drop it instead of carrying it forever.
        if (!ids.has(id)) continue;
        const s = sanitizeState(v);
        if (s) states[id] = s;
      }
    }

    const log: Record<string, DayLog> = {};
    if (p.log && typeof p.log === "object") {
      for (const [k, v] of Object.entries(p.log)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== "object") continue;
        const d = v as Partial<DayLog>;
        log[k] = {
          newDone: clamp(d.newDone, 0, 1e6, 0),
          reviewsDone: clamp(d.reviewsDone, 0, 1e6, 0),
        };
      }
    }

    return {
      version: 1,
      states,
      log,
      limits: {
        newPerDay: clamp(p.limits?.newPerDay, 0, 9999, DEFAULT_LIMITS.newPerDay),
        reviewPerDay: clamp(p.limits?.reviewPerDay, 0, 9999, DEFAULT_LIMITS.reviewPerDay),
      },
      // A stored course or unit that no longer exists (an edited CSV) would hide the deck
      // behind a filter matching nothing. Prune it against what the bank actually has.
      ...pruneFilter(
        {
          courses: Array.isArray(p.courses) ? p.courses : [],
          units: Array.isArray(p.units) ? p.units : [],
        },
        courses,
        units.map((u) => unitKey(u.course, u.unit)),
      ),
      shuffleSeed:
        typeof p.shuffleSeed === "number" && Number.isInteger(p.shuffleSeed) && p.shuffleSeed > 0
          ? p.shuffleSeed >>> 0
          : 0,
    };
  } catch {
    return null;
  }
}

// `bank` must be a module-level constant (see DsaiCardsApp / CcnaCardsApp): the effects below read
// it once.
export default function FlashcardApp({ bank }: { bank: CardBank }) {
  const { cards, courses, units, storageKey: STORAGE_KEY } = bank;
  const [states, setStates] = useState<States>({});
  const [log, setLog] = useState<Record<string, DayLog>>({});
  const [limits, setLimits] = useState<Limits>(DEFAULT_LIMITS);
  const [filter, setFilter] = useState<DeckFilter>(() => orStart(EMPTY_FILTER, bank.start));
  const [shuffleSeed, setShuffleSeed] = useState(1); // always shuffled; the real seed lands on hydration
  const [queue, setQueue] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [undo, setUndo] = useState<Undo | null>(null); // the last grade, until anything else changes the queue
  const [hydrated, setHydrated] = useState(false);
  // Session clock. Stays 0 until hydration so the server render and the first client render
  // agree — what is "due" depends on the wall clock, which the server cannot know.
  const [now, setNow] = useState(0);
  // Prevents cross-tab storage adoption from echoing stale filter/seed back into localStorage.
  const skipNextSave = useRef(false);
  // Keeps the user's persisted filter intact while a temporary ?section=/?unit= deep link is active.
  const savedFilterRef = useRef<DeckFilter | null>(null);

  const deck = useMemo(() => filterCards(cards, filter), [filter]);

  const fill = useCallback(
    (s: States, l: Record<string, DayLog>, lim: Limits, d: Card[], at: number, seed = shuffleSeed) => {
      const today = l[dayKey(at)] ?? EMPTY_DAY;
      return buildQueue(
        d,
        s,
        { ...lim, newDone: today.newDone, reviewsDone: today.reviewsDone, shuffleSeed: seed },
        at,
      );
    },
    [shuffleSeed],
  );

  useEffect(() => {
    const p = load(bank);
    const at = Date.now();
    const s = p?.states ?? {};
    const l = p?.log ?? {};
    const lim = p?.limits ?? DEFAULT_LIMITS;

    // Deep-link from revision notes: `/ccna/flashcards?section=25` or `?unit=COURSE::UNIT`.
    const params = new URLSearchParams(window.location.search);
    const sectionParam = params.get("section");
    const unitParam = params.get("unit");
    let linked: DeckFilter | null = null;
    if (sectionParam && /^\d+$/.test(sectionParam)) {
      const re = new RegExp(`^0*${Number(sectionParam)}_`);
      const matched = units.filter((u) => re.test(u.unit)).map((u) => unitKey(u.course, u.unit));
      if (matched.length > 0) linked = { courses: [], units: matched };
    } else if (unitParam) {
      const allKeys = new Set(units.map((u) => unitKey(u.course, u.unit)));
      if (allKeys.has(unitParam)) linked = { courses: [], units: [unitParam] };
    }

    const persistedFilter = orStart({ courses: p?.courses ?? [], units: p?.units ?? [] }, bank.start);
    if (linked) savedFilterRef.current = persistedFilter;
    const f = linked ?? persistedFilter;
    setStates(s);
    setLog(l);
    setLimits(lim);
    setFilter(f);
    // Cards are always shuffled. A stored 0 (deck order, from the old toggle) gets a fresh seed.
    const seed = p?.shuffleSeed || randomSeed();
    setShuffleSeed(seed);
    setNow(at);
    setQueue(fill(s, l, lim, filterCards(cards, f), at, seed));
    setHydrated(true);
    // Mount-only: `fill` changes identity with the seed, and re-running this would reload storage.
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    const storedFilter = savedFilterRef.current ?? filter;
    const p: Persisted = {
      version: 1,
      states,
      log,
      limits,
      courses: storedFilter.courses,
      units: storedFilter.units,
      shuffleSeed,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    } catch {
      /* storage may be unavailable (private mode) — ignore */
    }
  }, [hydrated, states, log, limits, filter, shuffleSeed]);

  // Another tab grading cards writes the same key. Adopt its schedules, counters and limits, or
  // this tab's next save would overwrite that history with its stale copy. Filter and shuffle
  // stay per tab. The queue is rebuilt, since the other tab may already have graded these cards.
  useEffect(() => {
    if (!hydrated) return;
    function onStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY) return;
      const p = load(bank);
      // Nothing this tab tracks changed (the other tab moved its filter, or echoed our own save):
      // stop here, or the two tabs would keep re-saving to each other forever.
      if (!p || JSON.stringify([p.states, p.log, p.limits]) === JSON.stringify([states, log, limits])) return;
      const at = Date.now();
      const next = fill(p.states, p.log, p.limits, deck, at);
      skipNextSave.current = true;
      setStates(p.states);
      setLog(p.log);
      setLimits(p.limits);
      setUndo(null);
      setNow(at);
      setQueue(next);
      if (next[0] !== queue[0]) setRevealed(false);
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [hydrated, fill, deck, queue, states, log, limits]);

  // Nothing left right now, but a learning step is a minute away: poll gently so the queue
  // refills itself instead of stranding the user on the "done" panel. Only runs while empty.
  useEffect(() => {
    if (!hydrated || queue.length > 0) return;
    const t = setInterval(() => {
      const at = Date.now();
      const next = fill(states, log, limits, deck, at);
      if (next.length > 0) {
        setQueue(next);
        setNow(at);
      }
    }, 30_000);
    return () => clearInterval(t);
  }, [hydrated, queue.length, states, log, limits, deck, fill]);

  const today = log[dayKey(now)] ?? EMPTY_DAY;
  const currentId = queue[0];
  const card = currentId ? cards.find((c) => c.id === currentId) : undefined;
  const cardState = currentId ? stateOf(states, currentId) : null;

  const previews = useMemo(
    () =>
      card && cardState
        ? previewIntervals(cardState, now, seedFrom(card.id))
        : ({ 1: "", 2: "", 3: "", 4: "" } as Record<Grade, string>),
    [card, cardState, now],
  );

  const counts = useMemo(() => countCards(deck, states, now), [deck, states, now]);

  const courseStats = useMemo<CourseStat[]>(
    () =>
      courses.map((course) => ({
        course,
        label: courseLabel(course),
        counts: countCards(
          cards.filter((c) => c.course === course),
          states,
          now,
        ),
        units: units
          .filter((u) => u.course === course)
          .map((u) => ({
            unit: u.unit,
            label: u.label,
            counts: countCards(
              cards.filter((c) => c.course === course && c.unit === u.unit),
              states,
              now,
            ),
          })),
      })),
    [states, now],
  );

  const grade = useCallback(
    (g: Grade) => {
      const id = queue[0];
      if (!id) return;
      const at = Date.now();
      const prev = stateOf(states, id);
      const next = schedule(prev, g, at, seedFrom(id));

      const nextStates = { ...states, [id]: next };
      const key = dayKey(at);
      const before = log[key] ?? EMPTY_DAY;
      // Only the first sight of a card counts as "new" and only a day-scale answer counts as a
      // "review" — climbing the learning steps must not eat the daily review allowance.
      const nextLog = {
        ...log,
        [key]: {
          newDone: before.newDone + (prev.phase === "new" ? 1 : 0),
          reviewsDone: before.reviewsDone + (prev.phase === "review" ? 1 : 0),
        },
      };

      const stillLearning = next.phase === "learning" || next.phase === "relearning";
      let nextQueue = stillLearning ? requeue(queue, id) : queue.filter((x) => x !== id);
      if (nextQueue.length === 0) nextQueue = fill(nextStates, nextLog, limits, deck, at);

      setUndo({
        states,
        log,
        queue,
        label: GRADE_LABEL[g],
        note: `${stillLearning ? "Back" : "Due again"} in ${previews[g]}`,
      });
      setStates(nextStates);
      setLog(nextLog);
      setQueue(nextQueue);
      setRevealed(false);
      setNow(at);
      setAnnouncement(
        `${GRADE_LABEL[g]}. ${stillLearning ? "Back" : "Due again"} in ${previews[g]}. ${
          nextQueue.length > 0 ? "Next card." : "Queue empty."
        }`,
      );
    },
    [queue, states, log, limits, deck, fill, previews],
  );

  // One step back, as Anki's undo: the graded card returns to the front of the queue face-down,
  // with its schedule and today's counts as they were before the grade.
  const undoGrade = useCallback(() => {
    if (!undo) return;
    setStates(undo.states);
    setLog(undo.log);
    setQueue(undo.queue);
    setRevealed(false);
    setNow(Date.now());
    setUndo(null);
    setAnnouncement(`${undo.label} undone. The card is back.`);
  }, [undo]);

  const reveal = useCallback(() => {
    setRevealed(true);
    setAnnouncement("Answer shown. Grade it Again, Hard, Good or Easy, keys 1 to 4.");
  }, []);

  // Anki's keys: space reveals, 1–4 grade. Ignored while typing in the limit inputs, and
  // space/Enter on a focused control is that control's own press (the card handles its own).
  useEffect(() => {
    if (!hydrated) return;
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (document.querySelector("dialog[open]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === "z" && undo) {
        e.preventDefault();
        undoGrade();
        return;
      }
      if (!queue[0]) return;
      if (!revealed && (e.key === " " || e.key === "Enter")) {
        if (el?.closest("button, a, [role='button']")) return;
        e.preventDefault();
        reveal();
        return;
      }
      if (revealed && e.key >= "1" && e.key <= "4") {
        e.preventDefault();
        grade(Number(e.key) as Grade);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hydrated, revealed, queue, grade, reveal, undo, undoGrade]);

  const applyLimits = useCallback(
    (next: Limits) => {
      const at = Date.now();
      const nextQueue = fill(states, log, next, deck, at);
      setLimits(next);
      setNow(at);
      setQueue(nextQueue);
      setUndo(null);
      // A different card now on top must start face-down, or its answer is on show.
      if (nextQueue[0] !== queue[0]) setRevealed(false);
    },
    [states, log, deck, fill, queue],
  );

  // Any filter change re-cuts the deck, so the queue is rebuilt from scratch — a half-graded
  // card from the old cut must not survive into the new one.
  const applyFilter = useCallback(
    (picked: DeckFilter) => {
      savedFilterRef.current = null;
      if (typeof window !== "undefined" && window.location.search) {
        window.history.replaceState(null, "", window.location.pathname);
      }
      const next = orStart(picked, bank.start);
      const at = Date.now();
      setFilter(next);
      setRevealed(false);
      setUndo(null);
      setNow(at);
      setQueue(fill(states, log, limits, filterCards(cards, next), at));
    },
    [states, log, limits, fill],
  );

  const toggleCourse = useCallback(
    (course: string) => applyFilter(toggleCourseIn(filter, course)),
    [filter, applyFilter],
  );

  const toggleUnit = useCallback(
    (course: string, unit: string) => applyFilter(toggleUnitIn(filter, course, unit)),
    [filter, applyFilter],
  );

  const clearFilter = useCallback(() => applyFilter(EMPTY_FILTER), [applyFilter]);

  function resetAll() {
    if (!window.confirm("Forget every card’s review history and start over?")) return;
    const at = Date.now();
    setStates({});
    setLog({});
    setRevealed(false);
    setUndo(null);
    // Starting over also deals a new shuffle.
    const seed = randomSeed();
    setShuffleSeed(seed);
    setNow(at);
    setQueue(fill({}, {}, limits, deck, at, seed));
  }

  function checkAgain() {
    const at = Date.now();
    setNow(at);
    setQueue(fill(states, log, limits, deck, at));
  }

  const noteSection =
    bank.source === "ccna" && card ? card.unit.match(/^(\d+)_/)?.[1] : undefined;
  const noteHref = noteSection ? `/ccna/notes/s${noteSection.padStart(2, "0")}` : undefined;
  const noteLabel = noteSection ? `Read Section ${Number(noteSection)} notes` : undefined;

  return (
    <div className="study-shell pb-12">
      {/* On desktop the header takes the study grid's columns, so the mode switch lines up with the
          card's left edge and the style toggle with its right. */}
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 lg:grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-x-8">
        <div>
          <HomeLink />
          <div className="mt-1.5 flex items-center gap-2.5">
            <span aria-hidden className="neon-glyph text-lg">◆</span>
            <h1 className="neon-title text-balance font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              <span translate="no">{bank.name}</span> Flashcards
            </h1>
          </div>
          <p className="hud-label mt-1">{bank.subtitle}</p>
        </div>

        {/* On a phone this row wraps under the title and spans it: mode switch left, style toggle
            at the right edge. */}
        <div className="flex flex-wrap items-center gap-2 self-center max-sm:w-full max-sm:justify-between lg:justify-between">
          <div className="seg">
            <ModeSwitch source={bank.source} />
          </div>
          <StyleToggle />
        </div>
      </header>

      {/* What a sighted user sees happen on the card: the answer turning up, the grade landing. */}
      <p role="status" className="sr-only">
        {announcement}
      </p>

      <div className="study-grid">

        <main id="main" className="study-main">
          {!hydrated ? (
            // A card's height (face min-height plus its header and footer), so nothing under it moves.
            <div className="holo hud-label flex min-h-[21.5rem] items-center justify-center rounded-lg p-10 text-center sm:min-h-[23.5rem]">
              Loading the deck…
            </div>
          ) : card && cardState ? (
            <Flashcard
              key={card.id}
              card={card}
              state={cardState}
              queueLeft={queue.length}
              revealed={revealed}
              previews={previews}
              onReveal={reveal}
              onGrade={grade}
              noteHref={noteHref}
              noteLabel={noteLabel}
            />
          ) : (
            <Done
              counts={counts}
              today={today}
              onCheckAgain={checkAgain}
              onMoreNew={() =>
                applyLimits({
                  ...limits,
                  newPerDay: Math.min(9999, Math.max(limits.newPerDay, today.newDone) + 10),
                })
              }
              canAddNew={counts.fresh > 0}
            />
          )}

          {hydrated && undo && (
            <div className="hud-label mt-3 flex flex-wrap items-center justify-center gap-x-1">
              <span className="tabular-nums">
                {undo.label} · {undo.note}
              </span>
              <button
                type="button"
                onClick={undoGrade}
                className="rounded-md px-2 py-2 underline-offset-4 transition hover:text-paper hover:underline"
              >
                Undo <span className="text-mist">(Z)</span>
              </button>
            </div>
          )}
          {hydrated && card && (
            <p className="hud-label mt-3 hidden text-center text-xs sm:block">
              Keyboard: <kbd className="rounded border border-line bg-panel2 px-1.5 py-0.5 font-mono text-[11px] text-paperdim">Space</kbd> flip ·{" "}
              <kbd className="rounded border border-line bg-panel2 px-1.5 py-0.5 font-mono text-[11px] text-paperdim">1</kbd>–
              <kbd className="rounded border border-line bg-panel2 px-1.5 py-0.5 font-mono text-[11px] text-paperdim">4</kbd> grade ·{" "}
              <kbd className="rounded border border-line bg-panel2 px-1.5 py-0.5 font-mono text-[11px] text-paperdim">Z</kbd> undo
            </p>
          )}
        </main>

        {/* Below lg the rail (queue, limits, decks) comes first and the card under it, as in PMLE;
            the markup keeps the card first, so the skip link and reading order reach it first. */}
        <aside className="study-rail max-lg:order-first" aria-label="Progress and filters">
          <div className="holo flex flex-wrap items-end gap-x-3 gap-y-2 rounded-lg px-3 py-3 sm:px-5 sm:py-4 md:col-span-2">
            <div className="flex flex-col-reverse">
              <div className="hud-label">in queue</div>
              <div className="readout hud-figure text-[32px] leading-none">
                {hydrated ? queue.length : <span className="text-mist">–</span>}
              </div>
            </div>
            {/* Neutral figures: colour only marks reviews waiting today, the one count that asks
                for action. (New, learning and mature are states, not verdicts.) */}
            <dl className="mb-0.5 flex flex-auto flex-wrap justify-between gap-x-2 gap-y-1">
              <Stat label="due" value={counts.due} tone={counts.due > 0 ? "text-signal" : "text-paper"} />
              <Stat label="new" value={counts.fresh} tone="text-paper" />
              <Stat label="learning" value={counts.learning} tone="text-paper" />
              <Stat label="mature" value={`${counts.mature}/${counts.total}`} tone="text-paper" />
            </dl>
          </div>

          <div className="md:col-span-2">
            <LimitsPanel limits={limits} today={today} onChange={applyLimits} onReset={resetAll} />
          </div>

          <div className="md:col-span-2">
            <DeckPanel
              stats={courseStats}
              words={bank.words}
              filter={filter}
              onToggleCourse={toggleCourse}
              onToggleUnit={toggleUnit}
              onClear={isStart(filter, bank.start) ? undefined : clearFilter}
              defaultSummary={
                isStart(filter, bank.start) && bank.start?.length
                  ? `v2.0 · ${bank.start.length} ${bank.words.group}s`
                  : undefined
              }
              clearLabel={bank.start?.length ? "Reset to v2.0" : "Clear"}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}

function randomSeed(): number {
  return (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1;
}

/** Daily limits and the history reset, folded shut above the decks until you need them. */
function LimitsPanel({
  limits,
  today,
  onChange,
  onReset,
}: {
  limits: Limits;
  today: DayLog;
  onChange: (next: Limits) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <div className="holo rounded-lg">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={open ? bodyId : undefined}
        className="flex w-full items-center gap-2 px-3 py-2 font-display text-sm font-medium text-paperdim transition hover:text-paper"
      >
        <span aria-hidden className={`transition-transform ${open ? "rotate-90" : ""}`}>
          ›
        </span>
        <span>Limits</span>
        <span className="hud-label tabular-nums">
          {limits.newPerDay} new · {limits.reviewPerDay} reviews a day
        </span>
      </button>
      {open && (
        <div id={bodyId} className="hud-label flex flex-wrap items-center gap-4 border-t border-signal/15 px-4 py-3">
          <LimitInput
            name="new-per-day"
            label="New a day"
            value={limits.newPerDay}
            onChange={(v) => onChange({ ...limits, newPerDay: v })}
          />
          <LimitInput
            name="reviews-per-day"
            label="Reviews a day"
            value={limits.reviewPerDay}
            onChange={(v) => onChange({ ...limits, reviewPerDay: v })}
          />
          <span className="tabular-nums">
            Today: {today.newDone} new, {today.reviewsDone} reviews
          </span>
          <button
            onClick={onReset}
            className="ml-auto rounded-lg px-2 py-1.5 text-mist transition hover:text-wrong"
          >
            Reset Review History
          </button>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="hud-label">{label}</dt>
      <dd className={`hud-figure text-base min-[400px]:text-xl ${tone}`}>{value}</dd>
    </div>
  );
}

function LimitInput({
  name,
  label,
  value,
  onChange,
}: {
  name: string;
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  // Committed on Enter or leaving the field, not per keystroke: typing 25 would otherwise
  // rebuild the queue at a limit of 2 on the way, and the field could never be cleared.
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    const n = parseInt(draft, 10);
    if (!Number.isNaN(n)) onChange(Math.min(9999, Math.max(0, n)));
    setDraft(null);
  }

  return (
    <label className="flex items-center gap-2">
      <span>{label}</span>
      <input
        type="text"
        pattern="[0-9]*"
        name={name}
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="done"
        value={draft ?? value}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          else if (e.key === "Escape") setDraft(null);
        }}
        className="field w-16 px-2 py-1.5 text-center text-sm tabular-nums"
      />
    </label>
  );
}

function Done({
  counts,
  today,
  onCheckAgain,
  onMoreNew,
  canAddNew,
}: {
  counts: ReturnType<typeof countCards>;
  today: DayLog;
  onCheckAgain: () => void;
  onMoreNew: () => void;
  canAddNew: boolean;
}) {
  return (
    <section className="holo-card animate-cell-in rounded-lg p-8 text-center">
      <h2 className="neon-title font-display text-3xl font-semibold tracking-tight">
        {counts.learning || counts.due ? "Caught Up for Now" : "Nothing Left for Today"}
      </h2>
      <p className="mx-auto mt-3 max-w-md font-sans text-base leading-relaxed text-paperdim">
        {today.newDone + today.reviewsDone > 0
          ? `You did ${today.reviewsDone} review${today.reviewsDone === 1 ? "" : "s"} and introduced ${today.newDone} new card${today.newDone === 1 ? "" : "s"}.`
          : "There are no cards in your queue right now."}{" "}
        {counts.learning > 0 && "Learning cards will return when their next step is due. "}
        {counts.due > 0 && "Increase the daily review limit to study more due cards. "}
        {counts.fresh > 0
          ? counts.fresh === 1
            ? "1 card in this deck is still unseen — it is held back by the daily new-card limit."
            : `${counts.fresh} cards in this deck are still unseen — they are held back by the daily new-card limit.`
          : "Every card in this deck has been introduced."}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          onClick={onCheckAgain}
          className="btn-cyber btn-ghost px-4 py-2 text-sm"
        >
          Check Again
        </button>
        {canAddNew && (
          <button
            onClick={onMoreNew}
            className="btn-cyber btn-neon px-4 py-2 text-sm"
          >
            Add 10 New Cards
          </button>
        )}
      </div>
    </section>
  );
}
