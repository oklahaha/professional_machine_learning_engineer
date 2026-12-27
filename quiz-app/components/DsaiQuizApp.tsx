"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  EMPTY_FILTER,
  filterCards,
  pruneFilter,
  toggleCourse as toggleCourseIn,
  toggleUnit as toggleUnitIn,
  unitKey,
  type DeckFilter,
} from "@/lib/deck";
import { courseLabel } from "@/lib/dsai";
import {
  MCQ_BY_ID,
  MCQ_COURSES,
  MCQ_ORDER,
  MCQ_UNITS,
  MCQ_UNIT_KEYS,
  mcqUnitsForCourse,
  mcqs,
  type Mcq,
} from "@/lib/mcq";
import { validAnswers } from "@/lib/practice-store";
import { presentMcq } from "@/lib/mcq-present";
import McqCard from "./McqCard";
import ModeSwitch, { HomeLink } from "./ModeSwitch";
import StyleToggle from "./StyleToggle";
import QuizDeckPanel, { type QuizCourseStat, type Score } from "./QuizDeckPanel";

// Its own key: shares nothing with the PMLE quiz (pmle-practice-v3) or the DSAI flashcards'
// SRS state (msc-cards-srs-v1). Answers are keyed by content-hash id, so a rebuilt bank keeps them.
const STORAGE_KEY = "dsai-mcq-v1";

type OrderMode = "sequential" | "shuffle";
type Answers = Record<string, string[]>; // question id -> committed labels

type Persisted = {
  version: 1;
  orderMode: OrderMode;
  order: string[]; // ids over the FULL bank; the filter is a cut of it, like PMLE's domains
  pos: number;
  answers: Answers;
  courses: string[];
  units: string[];
  shuffleOpts?: boolean; // shuffle answer options within each question (added field, still v1)
  optSeed?: number;
};

// Locale-aware, one decimal: "87.5" here, "87,5" in a comma-decimal locale.
const PERCENT = new Intl.NumberFormat(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const UNIT_LABEL = new Map(MCQ_UNITS.map((u) => [unitKey(u.course, u.unit), u.label]));

function sameSet(a: string[], b: string[]) {
  return a.length === b.length && a.every((x) => b.includes(x));
}

// Questions and options are always shuffled. An order or seed stored before that (from the old
// "In order" mode or with option shuffle off) is replaced once; the answers are kept.
function randomSeed(): number {
  return Math.floor(Math.random() * 0xffffffff) + 1;
}

function shuffled(ids: string[]): string[] {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Stored state can predate the current bank: a deck added, a question edited (new hash). Keep
 * the stored order for ids that still exist, shuffle in any new ones, drop orphaned answers.
 */
function load(): Persisted | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<Persisted>;

    const stored = Array.isArray(p.order) ? p.order.filter((id) => MCQ_BY_ID.has(id)) : [];
    const seen = new Set(stored);
    const order = [...seen];
    const pos = typeof p.pos === "number" && Number.isFinite(p.pos) ? Math.max(0, Math.floor(p.pos)) : 0;
    // A new deck's questions are dealt in at random places, not appended behind the whole bank;
    // only after the saved position, so the question you left stays where you left it.
    const at = Math.min(pos, order.length);
    for (const id of MCQ_ORDER)
      if (!seen.has(id)) order.splice(at + 1 + Math.floor(Math.random() * (order.length - at)), 0, id);

    return {
      version: 1,
      orderMode: p.orderMode === "shuffle" ? "shuffle" : "sequential",
      order,
      pos,
      answers: validAnswers(p.answers, mcqs),
      shuffleOpts: p.shuffleOpts === true,
      optSeed:
        typeof p.optSeed === "number" && Number.isInteger(p.optSeed) && p.optSeed > 0 ? p.optSeed : 1,
      ...pruneFilter(
        {
          courses: Array.isArray(p.courses) ? p.courses : [],
          units: Array.isArray(p.units) ? p.units : [],
        },
        MCQ_COURSES,
        MCQ_UNIT_KEYS,
      ),
    };
  } catch {
    return null;
  }
}

function scoreOf(items: Mcq[], answers: Answers): Score {
  let answered = 0;
  let correct = 0;
  for (const q of items) {
    const a = answers[q.id];
    if (!a) continue;
    answered++;
    if (sameSet(a, q.answers)) correct++;
  }
  return { total: items.length, answered, correct };
}

export default function DsaiQuizApp() {
  const [baseOrder, setBaseOrder] = useState<string[]>(MCQ_ORDER);
  const [rawPos, setPos] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [filter, setFilter] = useState<DeckFilter>(EMPTY_FILTER);
  const [pending, setPending] = useState<string[]>([]);
  const [hintShown, setHintShown] = useState(false);
  const [optSeed, setOptSeed] = useState(1);
  const [hydrated, setHydrated] = useState(false);
  const skipNextSave = useRef(false);

  useEffect(() => {
    const p = load();
    const keepOrder = p?.orderMode === "shuffle";
    const ord = keepOrder ? p.order : shuffled(MCQ_ORDER);
    let f: DeckFilter = p ? { courses: p.courses, units: p.units } : EMPTY_FILTER;
    let start = keepOrder ? p.pos : 0;

    // The URL wins over storage, so a shared link (?q=<id>&c=COM6001&u=COM6002::Lecture_1) opens
    // that question in that cut. A linked question the cut would hide clears the filter instead.
    const url = new URLSearchParams(window.location.search);
    if (url.has("c") || url.has("u")) {
      const list = (k: string) => (url.get(k) ?? "").split(",").filter(Boolean);
      f = pruneFilter({ courses: list("c"), units: list("u") }, MCQ_COURSES, MCQ_UNIT_KEYS);
      start = 0;
    }
    const qid = url.get("q");
    if (qid && MCQ_BY_ID.has(qid)) {
      const cut = (fl: DeckFilter) => filterCards(ord.map((id) => MCQ_BY_ID.get(id)!), fl).map((x) => x.id);
      let run = cut(f);
      if (!run.includes(qid)) {
        f = EMPTY_FILTER;
        run = cut(f);
      }
      start = run.indexOf(qid);
    }

    setBaseOrder(ord);
    if (p) setAnswers(p.answers);
    setOptSeed(p?.shuffleOpts ? p.optSeed! : randomSeed());
    setPos(start);
    setFilter(f);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    const p: Persisted = {
      version: 1,
      orderMode: "shuffle",
      order: baseOrder,
      pos: rawPos,
      answers,
      courses: filter.courses,
      units: filter.units,
      shuffleOpts: true,
      optSeed,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    } catch {
      /* storage may be unavailable (private mode) — ignore */
    }
  }, [hydrated, baseOrder, rawPos, answers, filter, optSeed]);

  // The run being walked: the persisted order narrowed to the filter. Never empty — an empty
  // cut falls back to the whole bank, so `order[pos]` always resolves.
  const order = useMemo(
    () => filterCards(baseOrder.map((id) => MCQ_BY_ID.get(id)!), filter).map((x) => x.id),
    [baseOrder, filter],
  );

  const pos = Math.min(Math.max(rawPos, 0), order.length - 1);
  const posRef = useRef(pos);
  posRef.current = pos;
  const q = MCQ_BY_ID.get(order[pos])!;

  // Moving to another question while scrolled down (the phone's → sits at the bottom, under the
  // option explanations) would leave the new stem above the screen, and on a phone the card sits
  // below the rail. Keep filters in view while editing them and leave the initial position alone.
  const shownId = useRef<string | null>(null);
  useEffect(() => {
    if (!hydrated) return;
    const first = shownId.current === null;
    shownId.current = q.id;
    if (first) return;
    const card = document.getElementById("main");
    if (!card) return;
    const top = card.getBoundingClientRect().top;
    if (top >= 0 && (top < window.innerHeight / 3 || document.activeElement?.closest(".study-rail"))) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    card.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, [hydrated, q.id]);

  // Mirror the current question and the course/unit cut into the URL, so the address bar is a
  // link to exactly this. replaceState, not push: stepping through must not flood history.
  useEffect(() => {
    if (!hydrated) return;
    const params = new URLSearchParams({ q: q.id });
    if (filter.courses.length > 0) params.set("c", filter.courses.join(","));
    if (filter.units.length > 0) params.set("u", filter.units.join(","));
    window.history.replaceState(null, "", `${window.location.pathname}?${params}`);
  }, [hydrated, q.id, filter]);

  const committed = answers[q.id] ?? null;
  const revealed = committed != null;

  // Another tab answering or resetting writes the same key; adopt its answers, or this tab's next
  // save would overwrite them with its stale copy. Order, position and filter stay per tab.
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY) return;
      const p = load();
      if (!p || JSON.stringify(answers) === JSON.stringify(p.answers)) return;
      // A remote check or retry ends this attempt. Leave drafts on unrelated questions alone.
      if (answers[q.id] || p.answers[q.id]) {
        setPending([]);
        setHintShown(false);
      }
      skipNextSave.current = true;
      setAnswers(p.answers);
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [answers, q.id]);

  // Option shuffle is a pure presentation transform: answers/pending/scoring stay in
  // ORIGINAL-label space; only the card sees display labels.
  const view = useMemo(() => presentMcq(q, optSeed), [q, optSeed]);
  const selected = (revealed ? committed : pending).map((l) => view.origToDisplay[l]).filter(Boolean);

  const runItems = useMemo(() => order.map((id) => MCQ_BY_ID.get(id)!), [order]);
  const run = useMemo(() => scoreOf(runItems, answers), [runItems, answers]);
  const accuracy = run.answered > 0 ? Math.round((run.correct / run.answered) * 1000) / 10 : null;

  // Over the full bank regardless of the filter: this is what you read to decide what to drill.
  const courseStats = useMemo<QuizCourseStat[]>(
    () =>
      MCQ_COURSES.map((course) => ({
        course,
        label: courseLabel(course),
        score: scoreOf(
          mcqs.filter((x) => x.course === course),
          answers,
        ),
        units: mcqUnitsForCourse(course).map((u) => ({
          unit: u.unit,
          label: u.label,
          score: scoreOf(
            mcqs.filter((x) => x.course === course && x.unit === u.unit),
            answers,
          ),
        })),
      })),
    [answers],
  );

  const goto = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(order.length - 1, next));
      if (clamped === posRef.current) return;
      setPos(clamped);
      setPending([]);
      setHintShown(false);
    },
    [order.length],
  );

  // Takes a DISPLAY label (what the card and keys see) and stores the original one.
  const select = useCallback(
    (displayLabel: string) => {
      if (revealed) return;
      const label = view.displayToOrig[displayLabel] ?? displayLabel;
      const multi = q.answers.length > 1;
      setPending((prev) =>
        multi ? (prev.includes(label) ? prev.filter((l) => l !== label) : [...prev, label]) : [label],
      );
    },
    [revealed, q, view],
  );

  const check = useCallback(() => {
    if (pending.length !== q.answers.length) return; // a "choose two" needs both picks
    setAnswers((a) => ({ ...a, [q.id]: pending }));
  }, [pending, q]);

  function clearCurrent() {
    setAnswers((a) => {
      const copy = { ...a };
      delete copy[q.id];
      return copy;
    });
    setPending([]);
    setHintShown(false);
  }

  // A filter change re-cuts the run, so restart at its first question.
  const applyFilter = useCallback((next: DeckFilter) => {
    setFilter(next);
    setPos(0);
    setPending([]);
    setHintShown(false);
  }, []);

  function resetAll() {
    if (!window.confirm("Clear every DSAI multiple-choice answer, and reshuffle?")) return;
    setAnswers({});
    setBaseOrder(shuffled(MCQ_ORDER));
    setOptSeed(randomSeed());
    setPos(0);
    setPending([]);
    setHintShown(false);
  }

  // Keys: A–D or 1–4 pick, Enter checks (and, once checked, moves on), ←/→ move, h toggles the hint. Enter on a focused
  // button is that button's own click, so the shortcut leaves it alone.
  useEffect(() => {
    if (!hydrated) return;
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const labels = view.question.options.map((o) => o.label);
      const byLetter = labels.find((l) => l.toLowerCase() === k);
      const byNumber = /^[1-9]$/.test(k) ? labels[Number(k) - 1] : undefined;
      if (!revealed && (byLetter || byNumber)) {
        e.preventDefault();
        select((byLetter ?? byNumber)!);
      } else if (k === "enter" && !revealed && pending.length === q.answers.length && !el?.closest("button, a")) {
        e.preventDefault();
        check();
      } else if (k === "enter" && revealed && !el?.closest("button, a")) {
        // Enter checks, then Enter again moves on: the whole loop works from the keyboard.
        e.preventDefault();
        goto(pos + 1);
      } else if ((k === "arrowright" || k === "arrowleft") && el?.closest("[data-options], pre, .question-map, .katex")) {
        // inside the answer options ←/→ move between options, inside a code listing they scroll it
      } else if (k === "arrowright") goto(pos + 1);
      else if (k === "arrowleft") goto(pos - 1);
      else if (k === "h" && q.hint && !revealed) setHintShown((v) => !v);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hydrated, q, view, revealed, pending, pos, select, check, goto]);

  return (
    <div className="study-shell pb-28 sm:pb-12">
      {/* On desktop the header takes the study grid's columns, so the mode switch lines up with the
          card's left edge and the style toggle with its right. */}
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 lg:grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-x-8">
        <div>
          <HomeLink />
          <div className="mt-1.5 flex items-center gap-2.5">
            <span aria-hidden className="neon-glyph text-lg">◆</span>
            <h1 className="neon-title text-balance font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              <span translate="no">DSAI</span> Quiz
            </h1>
          </div>
          <p className="hud-label mt-1">Data Science &amp; AI, multiple choice</p>
        </div>

        {/* On a phone this row wraps under the title and spans it: mode switch left, style toggle
            at the right edge. */}
        <div className="flex flex-wrap items-center gap-2 self-center max-sm:w-full max-sm:justify-between lg:justify-between">
          <div className="seg">
            <ModeSwitch source="dsai" />
          </div>
          <StyleToggle />
        </div>
      </header>

      <div className="study-grid">

        <main id="main" className="study-main scroll-mt-4">
          {!hydrated ? (
            // About a card's height, so the rail under it on a phone is not shoved down when the card lands.
            <div className="holo hud-label flex min-h-[75dvh] items-center justify-center rounded-lg p-10 text-center lg:min-h-[40rem]">
              Loading questions…
            </div>
          ) : (
            <McqCard
              question={view.question}
              unitLabel={UNIT_LABEL.get(unitKey(q.course, q.unit)) ?? q.unit}
              index={pos + 1}
              total={order.length}
              selected={selected}
              revealed={revealed}
              hintShown={hintShown}
              onSelect={select}
              onCheck={check}
              onClear={clearCurrent}
              onNext={pos < order.length - 1 ? () => goto(pos + 1) : undefined}
              onHint={() => setHintShown((v) => !v)}
            />
          )}

          <nav className="mt-5 hidden items-center justify-between gap-3 text-sm sm:flex">
            <NavButton dir="prev" disabled={pos === 0} onClick={() => goto(pos - 1)} />
            <JumpControl pos={pos} total={order.length} onJump={goto} onReset={resetAll} />
            <NavButton dir="next" disabled={pos === order.length - 1} onClick={() => goto(pos + 1)} />
          </nav>
        </main>

        {/* Below lg the rail (score, courses, coverage) comes first and the question under it, as in
            PMLE; the markup keeps the card first, so the skip link and reading order reach it first. */}
        <aside className="study-rail max-lg:order-first" aria-label="Progress and filters">
          <div className="quiz-score">
            <div className="flex shrink-0 flex-col-reverse">
              <div className="hud-label">accuracy</div>
              <div className="readout hud-figure text-[28px] leading-none sm:text-[32px]">
                {accuracy === null ? (
                  <span className="text-2xl text-mist">n/a</span>
                ) : (
                  <>
                    {PERCENT.format(accuracy)}
                    <span className="ml-0.5 text-lg text-signal">%</span>
                  </>
                )}
              </div>
            </div>
            <dl className="mb-0.5 flex gap-x-3 sm:gap-x-4">
              <Stat label="correct" value={run.correct} tone="text-correct" />
              <Stat label="wrong" value={run.answered - run.correct} tone="text-wrong" />
              <Stat label="seen" value={`${run.answered}/${run.total}`} tone="text-paper" />
            </dl>
          </div>

          <div className="md:col-span-2">
            <QuizDeckPanel
              stats={courseStats}
              filter={filter}
              onToggleCourse={(c) => applyFilter(toggleCourseIn(filter, c))}
              onToggleUnit={(c, u) => applyFilter(toggleUnitIn(filter, c, u))}
              onClear={() => applyFilter(EMPTY_FILTER)}
            />
          </div>

          <Coverage className="md:col-span-2" items={runItems} pos={pos} answers={answers} onJump={goto} />
        </aside>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-2 border-t border-signal/25 bg-ink/80 px-[max(1rem,env(safe-area-inset-left))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-10px_30px_-12px_rgba(var(--glow-cyan),0.35)] backdrop-blur-md sm:hidden">
        <NavButton dir="prev" disabled={pos === 0} onClick={() => goto(pos - 1)} compact />
        <JumpControl pos={pos} total={order.length} onJump={goto} onReset={resetAll} compact />
        <NavButton dir="next" disabled={pos === order.length - 1} onClick={() => goto(pos + 1)} compact />
      </nav>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="hud-label">{label}</dt>
      <dd className={`hud-figure text-xl ${tone}`}>{value}</dd>
    </div>
  );
}

function Coverage({
  className = "",
  items,
  pos,
  answers,
  onJump,
}: {
  className?: string;
  items: Mcq[];
  pos: number;
  answers: Answers;
  onJump: (n: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const map = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const grid = map.current;
    if (!expanded || !grid) return;
    const current = grid.children[pos] as HTMLElement;
    grid.scrollTop = current.offsetTop - (grid.clientHeight - current.offsetHeight) / 2;
  }, [expanded, pos]);
  return (
    <div className={`holo rounded-lg ${className}`}>
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-2 px-3 py-2 text-sm font-medium text-paperdim lg:hidden"
      >
        <span aria-hidden className={expanded ? "rotate-90" : ""}>›</span>
        Question map
        <span className="hud-label tabular-nums">{pos + 1} of {items.length}</span>
      </button>
      <div className={`px-4 py-3 ${expanded ? "" : "hidden lg:block"}`}>
        <div className="hud-label mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="hidden lg:inline">Coverage of {items.length} questions</span>
          <span className="flex items-center gap-2.5">
            <Legend color="bg-correct" text="right" />
            <Legend color="bg-wrong" text="wrong" />
            <Legend color="bg-linestrong" text="unseen" />
          </span>
        </div>
        {/* The jump input gives keyboard users the same destinations in one Tab stop. */}
        <div ref={map} className="question-map" tabIndex={0} role="group" aria-label="Question coverage map">
          {items.map((item, i) => {
            const labels = answers[item.id];
            const answered = labels != null;
            const right = answered && sameSet(labels, item.answers);
            const state = !answered ? "unseen" : right ? "correct" : "wrong";
            const label = `Question ${i + 1} · ${state}`;
            return (
              <button
                key={item.id}
                type="button"
                tabIndex={-1}
                onClick={() => {
                  setExpanded(false);
                  onJump(i);
                }}
                title={label}
                aria-label={label}
                aria-current={i === pos ? "step" : undefined}
                className={!answered ? "bg-linestrong/50 hover:bg-linestrong" : right ? "bg-correct text-ink" : "bg-wrong text-ink"}
              >
                <span className="lg:hidden">{i + 1}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function NavButton({
  dir,
  disabled,
  onClick,
  compact,
}: {
  dir: "prev" | "next";
  disabled: boolean;
  onClick: () => void;
  compact?: boolean;
}) {
  const isNext = dir === "next";
  const style = isNext ? "btn-neon" : "btn-ghost";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={compact ? (isNext ? "Next question" : "Previous question") : undefined}
      className={`btn-cyber ${style} ${
        compact ? "px-4 py-2.5" : "px-4 py-2"
      }`}
    >
      {compact ? (isNext ? "→" : "←") : isNext ? "Next →" : "← Previous"}
    </button>
  );
}

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-[2px] ${color}`} />
      {text}
    </span>
  );
}

/** DSAI's own copy of the PMLE jump field (the two sources share no components). */
function JumpControl({
  pos,
  total,
  onJump,
  onReset,
  compact,
}: {
  pos: number;
  total: number;
  onJump: (n: number) => void;
  onReset?: () => void;
  compact?: boolean;
}) {
  // Committed on Enter or leaving the field, never per keystroke: typing 120 must not visit
  // questions 1 and 12 on the way, and the field must be clearable to type a new number.
  const [draft, setDraft] = useState<string | null>(null);

  function commit() {
    if (draft === null) return;
    const n = parseInt(draft, 10);
    if (!Number.isNaN(n)) onJump(n - 1);
    setDraft(null);
  }

  return (
    <div className="hud-label flex items-center gap-2">
      {!compact && <span>Jump to</span>}
      <input
        type="text"
        pattern="[0-9]*"
        name="jump"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="go"
        value={draft ?? pos + 1}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          else if (e.key === "Escape") setDraft(null);
        }}
        className="field w-[4.5rem] px-2 py-1.5 text-center text-sm tabular-nums"
        aria-label="Jump to question number"
      />
      {!compact && <span className="text-mist">/ {total}</span>}
      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="ml-1 rounded-lg px-2 py-1.5 text-mist transition hover:text-wrong"
        >
          Reset
        </button>
      )}
    </div>
  );
}
