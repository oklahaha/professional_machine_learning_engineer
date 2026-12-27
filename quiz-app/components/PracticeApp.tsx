"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Question } from "@/lib/questions";
import { presentQuestion } from "@/lib/present";
import { filterByDomain, type Domain } from "@/lib/domains";
import DomainPanel, { type DomainStat } from "./DomainPanel";
import ModeSwitch, { HomeLink } from "./ModeSwitch";
import StyleToggle from "./StyleToggle";
import QuestionCard from "./QuestionCard";
import { parsePractice, type Answers, type Persisted } from "@/lib/practice-store";

/** One exam bank. PMLE and CCNA also have other study modes; CCNA has locally extracted exhibits. */
export type Bank = {
  questions: Question[];
  domains: Domain[];
  storageKey: string;
  source?: "pmle" | "ccna";
  unavailable?: Set<number>;
  name: string; // short code in the title: "PMLE"
  subtitle: string; // the exam's full name
};

// order-independent set equality — a question is correct iff the chosen labels
// exactly match its answer set (handles single- and multi-answer questions).
function sameSet(a: string[], b: string[]) {
  return a.length === b.length && a.every((x) => b.includes(x));
}

function sequentialOrder(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}

// Questions and options are always shuffled. An order or seed stored before that (from the old
// "In order" mode or with option shuffle off) is replaced once; the answers are kept.
function shuffledOrder(n: number): number[] {
  const a = sequentialOrder(n);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Locale-aware, one decimal: "87.5" here, "87,5" in a comma-decimal locale.
const PERCENT = new Intl.NumberFormat(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function randomSeed(): number {
  return Math.floor(Math.random() * 0xffffffff) + 1;
}

function load({ questions, domains, storageKey }: Bank): Persisted | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    return raw ? parsePractice(raw, questions, (d) => domains.some((x) => x.id === d)) : null;
  } catch {
    return null; // storage may be unavailable (private mode)
  }
}

// Keep the full saved order and answers even if a build is missing some exhibits.
function available(order: number[], bank: Bank) {
  const { unavailable, questions } = bank;
  return unavailable?.size ? order.filter((i) => !unavailable.has(questions[i].id)) : order;
}

// Keep the bank stable: the effects below read it once.
export default function PracticeApp({ bank }: { bank: Bank }) {
  const { questions, domains: DOMAINS, storageKey: STORAGE_KEY } = bank;
  const [baseOrder, setBaseOrder] = useState<number[]>(() => sequentialOrder(questions.length));
  const [rawPos, setPos] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [optSeed, setOptSeed] = useState(1);
  const [domainFilter, setDomainFilter] = useState<number[]>([]); // empty = every section
  const [hydrated, setHydrated] = useState(false);
  const [pending, setPending] = useState<string[]>([]);
  const skipNextSave = useRef(false);

  useEffect(() => {
    const p = load(bank);
    const keepOrder = p?.orderMode === "shuffle";
    const ord = keepOrder ? p.order : shuffledOrder(questions.length);
    let domains = p?.domains ?? [];
    let start = keepOrder ? Math.min(p.pos, ord.length - 1) : 0;

    // The URL wins over storage, so a shared link (?q=120&s=3,4) opens that question in that cut.
    // A linked question the linked sections would hide clears the filter rather than going missing.
    const url = new URLSearchParams(window.location.search);
    const s = url.get("s");
    if (s !== null) {
      domains = [...new Set(s.split(",").map(Number).filter((d) => DOMAINS.some((x) => x.id === d)))];
      start = 0;
    }
    const qid = Number(url.get("q"));
    const playable = available(ord, bank);
    const at = url.has("q") ? playable.findIndex((i) => questions[i].id === qid) : -1;
    if (at >= 0) {
      let run = filterByDomain(playable, domains, (i) => questions[i].domain);
      if (!run.includes(playable[at])) {
        domains = [];
        run = playable;
      }
      start = run.indexOf(playable[at]);
    }

    setBaseOrder(ord);
    setAnswers(p?.answers ?? {});
    setOptSeed(p?.shuffleOpts && p.optSeed ? p.optSeed : randomSeed());
    setPos(start);
    setDomainFilter(domains);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (skipNextSave.current) {
      skipNextSave.current = false;
      return;
    }
    const p: Persisted = {
      orderMode: "shuffle",
      order: baseOrder,
      pos: rawPos,
      answers,
      shuffleOpts: true,
      optSeed,
      domains: domainFilter,
    };
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    } catch {
      /* storage may be unavailable (private mode) — ignore */
    }
  }, [hydrated, baseOrder, rawPos, answers, optSeed, domainFilter]);

  // The run the user is actually walking: the persisted order, narrowed to the selected
  // exam sections. filterByDomain guarantees a non-empty result, so `order[pos]` is always
  // a real question.
  const order = useMemo(
    () => filterByDomain(available(baseOrder, bank), domainFilter, (i) => questions[i].domain),
    [baseOrder, domainFilter, bank],
  );

  // Clamp on read: `order` shrinks the moment a filter is applied, and rawPos may point
  // past the end of the new run.
  const pos = Math.min(Math.max(rawPos, 0), order.length - 1);
  const posRef = useRef(pos);
  posRef.current = pos;

  const q = questions[order[pos]];

  // Moving to another question while scrolled down (the phone's → sits at the bottom, under the
  // explanation) would leave the new stem above the screen, and on a phone the card sits below the
  // rail. Keep filters in view while editing them and leave the initial position alone.
  const shownId = useRef<number | null>(null);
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

  // Mirror the current question and section cut into the URL, so the address bar is a link to
  // exactly this. replaceState, not push: stepping through questions must not flood history.
  useEffect(() => {
    if (!hydrated) return;
    const params = new URLSearchParams({ q: String(q.id) });
    if (domainFilter.length > 0) params.set("s", domainFilter.join(","));
    window.history.replaceState(null, "", `${window.location.pathname}?${params}`);
  }, [hydrated, q.id, domainFilter]);

  const committed = answers[q.id] ?? null;
  const revealed = committed != null;

  // Another tab answering or resetting writes the same key; adopt its answers, or this tab's next
  // save would overwrite them with its stale copy. Order, position and filter stay per tab.
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY) return;
      const p = load(bank);
      if (!p || JSON.stringify(answers) === JSON.stringify(p.answers)) return;
      // A remote check or retry ends this attempt. Leave drafts on unrelated questions alone.
      if (answers[q.id] || p.answers[q.id]) {
        setPending([]);
      }
      skipNextSave.current = true;
      setAnswers(p.answers);
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [answers, q.id, bank]);

  // Option shuffle is a pure presentation transform: state/scoring below stay
  // in ORIGINAL-letter space; only the view is remapped to display labels.
  const view = useMemo(
    () => presentQuestion(q, optSeed),
    [q, optSeed],
  );
  const selectedOrig = revealed ? committed : pending;
  const selectedDisplay = selectedOrig
    .map((l) => view.origToDisplay[l])
    .filter(Boolean);

  // Scoped to the current run, not the whole bank: while drilling one section, the headline
  // accuracy should be that section's accuracy. The per-domain table below is the global view.
  const { answeredCount, correctCount } = useMemo(() => {
    let answered = 0;
    let correct = 0;
    for (const i of order) {
      const item = questions[i];
      const labels = answers[item.id];
      if (!labels) continue;
      answered++;
      if (sameSet(labels, item.answers)) correct++;
    }
    return { answeredCount: answered, correctCount: correct };
  }, [order, answers]);

  const accuracy =
    answeredCount > 0 ? Math.round((correctCount / answeredCount) * 1000) / 10 : null;

  // Always over the FULL bank, regardless of the active filter — this is the readout you
  // consult to decide what to drill next, so it must not be narrowed by what you're drilling.
  const domainStats = useMemo<DomainStat[]>(() => {
    const stats = new Map(
      DOMAINS.map((d) => [d.id, { total: 0, answered: 0, correct: 0 }]),
    );
    for (const item of questions) {
      if (bank.unavailable?.has(item.id)) continue;
      const s = stats.get(item.domain);
      if (!s) continue;
      s.total++;
      const labels = answers[item.id];
      if (!labels) continue;
      s.answered++;
      if (sameSet(labels, item.answers)) s.correct++;
    }
    return DOMAINS.map((d) => {
      const s = stats.get(d.id)!;
      return {
        ...d,
        ...s,
        accuracy: s.answered > 0 ? Math.round((s.correct / s.answered) * 100) : null,
      };
    });
  }, [answers]);

  // stable so the memoized Minimap doesn't re-render on unrelated state changes
  const goto = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(order.length - 1, next));
      if (clamped === posRef.current) return;
      setPos(clamped);
      setPending([]);
    },
    [order.length],
  );

  const check = useCallback(() => {
    if (pending.length !== q.answers.length) return; // a "choose two" needs both picks
    setAnswers((a) => ({ ...a, [q.id]: pending }));
  }, [pending, q]);

  // QuestionCard works in display-letter space; translate the click back to the
  // original option label before storing. Toggle for multi-answer, else replace.
  const select = useCallback(
    (displayLabel: string) => {
      if (revealed) return;
      const label = view.displayToOrig[displayLabel] ?? displayLabel;
      const multi = q.answers.length > 1;
      setPending((prev) =>
        multi
          ? prev.includes(label)
            ? prev.filter((l) => l !== label)
            : [...prev, label]
          : [label],
      );
    },
    [revealed, view, q],
  );

  function clearCurrent() {
    setAnswers((a) => {
      const copy = { ...a };
      delete copy[q.id];
      return copy;
    });
    setPending([]);
  }

  // Toggling a section re-cuts the run, so restart at its first question. Deselecting the
  // last active section clears the filter rather than leaving nothing to answer.
  const toggleDomain = useCallback((id: number) => {
    setDomainFilter((prev) =>
      prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id],
    );
    setPos(0);
    setPending([]);
  }, []);

  const clearDomains = useCallback(() => {
    setDomainFilter([]);
    setPos(0);
    setPending([]);
  }, []);

  function resetAll() {
    if (!window.confirm("Reset all progress and answers, and reshuffle?")) return;
    setAnswers({});
    setBaseOrder(shuffledOrder(questions.length));
    setOptSeed(randomSeed());
    setPos(0);
    setPending([]);
  }

  // Keys, as in the DSAI quiz: A–E or 1–5 pick, Enter checks (and, once checked, moves on), ←/→ move. Enter on a focused
  // button is that button's own click, so the shortcut leaves it alone.
  useEffect(() => {
    if (!hydrated) return;
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable || el.closest("dialog"))) return;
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
      } else if ((k === "arrowright" || k === "arrowleft") && el?.closest("[data-options], pre, .question-map")) {
        // inside the answer options ←/→ move between options, inside a code listing they scroll it
      } else if (k === "arrowright") goto(pos + 1);
      else if (k === "arrowleft") goto(pos - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hydrated, view, revealed, pending, pos, select, check, goto]);

  return (
    <div className="study-shell pb-28 sm:pb-12">
      <header className="grid grid-cols-[1fr_auto] items-center gap-x-4">
        <div className="justify-self-start">
          <HomeLink />
        </div>
        <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-1 sm:row-start-2">
          <div className="mt-1.5 flex items-center gap-2.5">
            <span aria-hidden className="neon-glyph text-lg">{bank.source === "ccna" ? "❖" : "◇"}</span>
            <h1 className="neon-title text-balance font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              <span translate="no">{bank.name}</span> {bank.source ? "Quiz" : "Eval Console"}
            </h1>
          </div>
          <p className="hud-label mt-1">{bank.subtitle}</p>
        </div>

        <div className={`col-start-2 row-start-1 justify-self-end ${bank.source ? "" : "sm:row-span-2"}`}>
          <StyleToggle />
        </div>
        {bank.source && (
          <div className="seg col-span-2 mt-3 justify-self-start sm:col-span-1 sm:col-start-2 sm:row-start-2 sm:justify-self-end">
            <ModeSwitch source={bank.source} />
          </div>
        )}
      </header>

      <div className="study-grid">

        <main id="main" className="study-main scroll-mt-4">
          {/* Until storage is read, the question on screen would be Q1, not where you left off. */}
          {!hydrated ? (
            // About a card's height, so the rail under it on a phone is not shoved down when the card lands.
            <div className="holo hud-label flex min-h-[75dvh] items-center justify-center rounded-lg p-10 text-center lg:min-h-[40rem]">
              Loading questions…
            </div>
          ) : (
            <QuestionCard
              question={view.question}
              domain={DOMAINS.find((d) => d.id === q.domain)}
              notesHref={bank.source === "pmle" ? `/pmle/notes?filter=${q.domain}.0` : undefined}
              index={pos + 1}
              total={order.length}
              selected={selectedDisplay}
              revealed={revealed}
              onSelect={select}
              onCheck={check}
              onClear={clearCurrent}
              onNext={pos < order.length - 1 ? () => goto(pos + 1) : undefined}
            />
          )}

          {/* desktop controls */}
          <nav className="mt-5 hidden items-center justify-between gap-3 text-sm sm:flex">
            <NavButton dir="prev" disabled={pos === 0} onClick={() => goto(pos - 1)} />
            <JumpControl pos={pos} total={order.length} onJump={goto} onReset={resetAll} />
            <NavButton dir="next" disabled={pos === order.length - 1} onClick={() => goto(pos + 1)} />
          </nav>
        </main>

        {/* Below lg the rail (score, sections, coverage) comes first and the question
            under it; the markup keeps the card first, so the skip link and reading order still
            reach it before the rail. On desktop the grid places them side by side as before. */}
        <aside className="study-rail max-lg:order-first" aria-label="Progress and filters">
          {/* accuracy readout — the metric this whole app computes */}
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
              <Stat label="correct" value={correctCount} tone="text-correct" />
              <Stat label="wrong" value={answeredCount - correctCount} tone="text-wrong" />
              <Stat label="seen" value={`${answeredCount}/${order.length}`} tone="text-paper" />
            </dl>
          </div>

          {/* per-domain scorecard — doubles as the section filter */}
          <div className="md:col-span-2">
            <DomainPanel
              stats={domainStats}
              selected={domainFilter}
              onToggle={toggleDomain}
              onClear={clearDomains}
            />
          </div>

          {/* coverage minimap — signature: the question bank as an eval set */}
          <Minimap
            className="md:col-span-2"
            questions={questions}
            order={order}
            pos={pos}
            answers={answers}
            onJump={goto}
          />
        </aside>
      </div>

      {/* mobile sticky controls */}
      <nav className="fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-2 border-t border-signal/25 bg-ink/80 px-[max(1rem,env(safe-area-inset-left))] pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-10px_30px_-12px_rgba(var(--glow-cyan),0.35)] backdrop-blur-md sm:hidden">
        <NavButton dir="prev" disabled={pos === 0} onClick={() => goto(pos - 1)} compact />
        <JumpControl pos={pos} total={order.length} onJump={goto} onReset={resetAll} compact />
        <NavButton dir="next" disabled={pos === order.length - 1} onClick={() => goto(pos + 1)} compact />
      </nav>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone: string;
}) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="hud-label">{label}</dt>
      <dd className={`hud-figure text-xl ${tone}`}>{value}</dd>
    </div>
  );
}

const Minimap = memo(function Minimap({
  className = "",
  questions,
  order,
  pos,
  answers,
  onJump,
}: {
  className?: string;
  questions: Question[];
  order: number[];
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
        <span className="hud-label tabular-nums">{pos + 1} of {order.length}</span>
      </button>
      <div className={`px-4 py-3 ${expanded ? "" : "hidden lg:block"}`}>
        <div className="hud-label mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="hidden lg:inline">Coverage of {order.length} questions</span>
          <span className="flex items-center gap-2.5">
            <Legend color="bg-correct" text="right" />
            <Legend color="bg-wrong" text="wrong" />
            <Legend color="bg-linestrong" text="unseen" />
          </span>
        </div>
        {/* The jump input gives keyboard users the same destinations in one Tab stop. */}
        <div ref={map} className="question-map" tabIndex={0} role="group" aria-label="Question coverage map">
          {order.map((qi, i) => {
            const item = questions[qi];
            const labels = answers[item.id];
            const answered = labels != null;
            const right = answered && sameSet(labels, item.answers);
            const state = !answered ? "unseen" : right ? "correct" : "wrong";
            const label = `Question ${i + 1} · ID ${item.id} · ${state}`;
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
});

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-[2px] ${color}`} />
      {text}
    </span>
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
  const base = "btn-cyber";
  const style = isNext ? "btn-neon" : "btn-ghost";
  const size = compact ? "px-4 py-2.5" : "px-4 py-2";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={compact ? (isNext ? "Next question" : "Previous question") : undefined}
      className={`${base} ${style} ${size}`}
    >
      {compact ? (isNext ? "→" : "←") : isNext ? "Next →" : "← Previous"}
    </button>
  );
}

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
  // What is being typed, until Enter or leaving the field commits it. Jumping on every keystroke
  // would visit Q1 and Q12 on the way to Q120 (dropping a half-made selection at each), and a
  // controlled field that only ever shows `pos` cannot even be cleared to type a new number.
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
