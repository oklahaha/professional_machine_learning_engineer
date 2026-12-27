"use client";

import { useEffect, useId, useState } from "react";
import type { CardBank } from "@/lib/cards";
import { courseSelection, isUnitOn, type DeckFilter } from "@/lib/deck";
import type { Counts } from "@/lib/srs";

export type UnitStat = {
  unit: string; // "Lab1" — the tag's code, what the filter stores
  label: string; // "Lab 1" — what the deck file calls it
  counts: Counts;
};

export type CourseStat = {
  course: string;
  label: string; // course title if one is set, else the code
  counts: Counts;
  units: UnitStat[];
};

type Props = {
  stats: CourseStat[];
  words: CardBank["words"]; // what this deck calls the two levels: course and unit, domain and section
  filter: DeckFilter;
  onToggleCourse: (course: string) => void;
  onToggleUnit: (course: string, unit: string) => void;
  onClear?: () => void; // absent when there is nothing to clear
  defaultSummary?: string; // e.g. "v2.0 · 5 domains" when default start filter is active
  clearLabel?: string; // e.g. "Reset to v2.0" instead of ambiguous "Clear"
};

/**
 * Per-course progress, doubling as the deck filter — the readout that tells you which course
 * you are behind on is the control that lets you drill it. Each course opens onto its units
 * (lectures, sections, labs), so a session can be narrowed to a single topic.
 */
export default function DeckPanel({
  stats,
  words,
  filter,
  onToggleCourse,
  onToggleUnit,
  onClear,
  defaultSummary,
  clearLabel = "Clear",
}: Props) {
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const bodyId = useId();
  const [wide, setWide] = useState(false); // only for aria-expanded, which moves nothing
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const open = userOpen ?? wide;
  const auto = userOpen === null;
  const [expanded, setExpanded] = useState<string[]>([]);

  const totalDue = stats.reduce((s, d) => s + d.counts.due + d.counts.learning, 0);
  const active = stats.filter((d) => courseSelection(filter, d.course) !== "off");
  const narrowed = filter.units.length;

  const toggleExpanded = (course: string) =>
    setExpanded((e) => (e.includes(course) ? e.filter((c) => c !== course) : [...e, course]));

  const summaryText = defaultSummary
    ? defaultSummary
    : active.length === 0
      ? `all ${stats.length} ${words.group}s`
      : `${active.length} ${words.group}${active.length === 1 ? "" : "s"}${
          narrowed > 0 ? ` · ${narrowed} ${words.unit}${narrowed === 1 ? "" : "s"}` : ""
        }`;

  return (
    <div className="holo rounded-lg">
      <div className="flex items-center gap-2 px-3 py-2">
        <button
          type="button"
          onClick={() => setUserOpen(!open)}
          aria-expanded={open}
          aria-controls={auto || open ? bodyId : undefined}
          className="flex min-w-0 flex-1 items-center gap-2 font-display text-sm font-medium text-paperdim transition hover:text-paper"
        >
          <span
            aria-hidden
            className={`transition-transform ${auto ? "lg:rotate-90" : open ? "rotate-90" : ""}`}
          >
            ›
          </span>
          <span>Decks</span>
          <span className="hud-label truncate">{summaryText}</span>
        </button>

        {(auto || !open) && totalDue > 0 && (
          <span className={`hud-label shrink-0 ${auto ? "lg:hidden" : ""}`}>
            <span className="tabular-nums text-signal">{totalDue}</span> waiting
          </span>
        )}

        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="hud-label shrink-0 rounded px-1.5 py-0.5 transition hover:text-paper"
          >
            {clearLabel}
          </button>
        )}
      </div>

      {(auto || open) && (
        <div id={bodyId} className={`border-t border-line px-2 pb-2 pt-2 ${auto ? "hidden lg:block" : ""}`}>
          {/* Column legend for the eye; each row names its figures in sr-only words (see Figures). */}
          <div aria-hidden className="hud-label flex items-center justify-between gap-2 px-2.5 pb-1.5 text-[12px]">
            <span className="first-letter:uppercase">{words.group} &amp; maturity</span>
            <span className="shrink-0">Due / new · Total</span>
          </div>

          <div className="flex flex-col gap-1">
            {stats.map((d) => {
              const sel = courseSelection(filter, d.course);
              const on = sel !== "off";
              const showUnits = expanded.includes(d.course);
              const { counts } = d;
              const learned = counts.total > 0 ? (100 * counts.mature) / counts.total : 0;
              return (
                <div key={d.course}>
                  {/* Two controls, never nested: the row picks the group, the chevron opens its units. */}
                  <div
                    className={`flex items-stretch rounded-md border transition ${
                      on
                        ? "border-signal/50 bg-signal/[0.08]"
                        : "border-transparent hover:border-line hover:bg-panel2/40"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleCourse(d.course)}
                      aria-pressed={sel === "some" ? "mixed" : on}
                      title={`${d.label} — ${counts.mature}/${counts.total} mature (21+ day interval)`}
                      className="flex min-w-0 flex-1 flex-col gap-1.5 px-2.5 py-2 text-left"
                    >
                      <span
                        className={`flex flex-wrap items-baseline gap-x-1.5 font-sans text-sm leading-snug ${
                          on ? "font-medium text-paper" : "text-paperdim"
                        }`}
                      >
                        <span translate="no" className="min-w-0">{d.label}</span>
                        {sel === "some" && (
                          <span className="shrink-0 text-[12px] font-normal text-signal">some {words.unit}s</span>
                        )}
                      </span>

                      <span className="flex w-full items-center gap-2.5">
                        <span
                          aria-hidden
                          className="block h-1 flex-1 overflow-hidden rounded-full bg-linestrong/40"
                        >
                          <span
                            className="block h-full origin-left bg-iris transition-transform duration-300"
                            style={{ transform: `scaleX(${learned / 100})` }}
                          />
                        </span>
                        <Figures c={counts} />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleExpanded(d.course)}
                      aria-expanded={showUnits}
                      aria-label={`${showUnits ? "Hide" : "Show"} the ${d.units.length} ${words.unit}s of ${d.label}`}
                      title={`${d.units.length} ${words.unit}s`}
                      className="flex items-center px-2.5 text-base text-mist transition hover:text-paper"
                    >
                      <span aria-hidden className={`block transition-transform ${showUnits ? "rotate-90" : ""}`}>
                        ›
                      </span>
                    </button>
                  </div>

                  {showUnits && (
                    <div className="mb-1 ml-3 mt-1 border-l border-line/70 pl-2">
                      {d.units.map((u) => {
                        const unitOn = isUnitOn(filter, d.course, u.unit);
                        const c = u.counts;
                        return (
                          <button
                            key={u.unit}
                            type="button"
                            onClick={() => onToggleUnit(d.course, u.unit)}
                            aria-pressed={unitOn}
                            title={`${d.label} · ${u.label} — ${c.mature}/${c.total} mature`}
                            className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition ${
                              unitOn ? "bg-signal/[0.08]" : "hover:bg-panel2/40"
                            }`}
                          >
                            <span
                              aria-hidden
                              className={`shrink-0 text-[12px] ${
                                unitOn ? "text-signal" : "text-mist"
                              }`}
                            >
                              {unitOn ? "◆" : "◇"}
                            </span>
                            <span
                              className={`min-w-0 flex-1 font-sans text-[13px] leading-snug ${
                                unitOn ? "text-paper" : "text-paperdim"
                              }`}
                            >
                              {u.label}
                            </span>
                            <Figures c={c} />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * A row's "due / new · total" counts. sr-only words name each figure so screen readers and voice
 * control hear the full accessible meaning.
 */
function Figures({ c }: { c: Counts }) {
  return (
    <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
      <span className="hud-figure text-xs">
        <span className={c.due + c.learning > 0 ? "text-signal" : "text-mist"}>
          {c.due + c.learning}
          <span className="sr-only"> due,</span>
        </span>
        <span className="text-mist">/</span>
        <span className={c.fresh > 0 ? "text-paperdim" : "text-mist"}>
          {c.fresh}
          <span className="sr-only"> new,</span>
        </span>
      </span>
      <span className="hud-label min-w-[2rem] text-right text-xs">
        {c.total}
        <span className="sr-only"> cards, {c.mature} mature</span>
      </span>
    </span>
  );
}
