"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

export type NoteIndexItem = {
  slug: string;
  unitLabel: string;
  title: string;
  meta: string;
};

export type NoteIndexGroup = {
  course: string;
  title: string;
  notes: NoteIndexItem[];
};

const topicBadge = (meta: string) => meta.match(/Topics?\s+[\d., ]+/)?.[0]?.trim() ?? null;

/**
 * Searchable notes index. Receives only lightweight titles/meta from the server component
 * (never the HTML bodies). Renders a single-page Exam Guide as a full-width starter banner,
 * uses compact code columns for short domain codes ("1.0"), and visually de-emphasizes Extra.
 */
export default function NotesIndexGrid({
  base,
  unit,
  guideBlurb,
  groups,
}: {
  base: string;
  unit: string;
  guideBlurb?: string;
  groups: NoteIndexGroup[];
}) {
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const needle = query.trim().toLowerCase();

  // Keep Back and reload useful without creating a history entry per keystroke.
  useEffect(() => {
    setQuery(new URLSearchParams(window.location.search).get("filter") ?? "");
  }, []);

  function filter(value: string) {
    setQuery(value);
    const url = new URL(window.location.href);
    if (value.trim()) url.searchParams.set("filter", value);
    else url.searchParams.delete("filter");
    window.history.replaceState(null, "", url);
    if (!value) input.current?.focus();
  }

  const filtered = useMemo(() => {
    if (!needle) return groups;
    // All CCNA pages mention v2.0. Match a numeric domain or topic against its own field.
    const topic = unit === "section" && needle.match(/^(?:topic\s+)?(\d+\.\d+)$/)?.[1];
    const section = unit === "section" && needle.match(/^(?:section\s*|s)0*(\d+)$/)?.[1];
    return groups
      .map((g) => {
        const groupMatch = topic ? g.course === topic : `${g.course} ${g.title}`.toLowerCase().includes(needle);
        const notes = groupMatch
          ? g.notes
          : g.notes.filter((n) => {
              if (section) return n.unitLabel === `Section ${section}`;
              if (topic) return topicBadge(n.meta)?.match(/\d+\.\d+/g)?.includes(topic);
              return `${n.slug} ${n.unitLabel} ${n.title} ${n.meta}`.toLowerCase().includes(needle);
            });
        return { ...g, notes };
      })
      .filter((g) => g.notes.length > 0);
  }, [groups, needle, unit]);

  const totalMatches = useMemo(() => filtered.reduce((sum, g) => sum + g.notes.length, 0), [filtered]);
  const totalAll = useMemo(() => groups.reduce((sum, g) => sum + g.notes.length, 0), [groups]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:max-w-md">
          <input
            ref={input}
            type="search"
            value={query}
            onChange={(e) => filter(e.target.value)}
            placeholder={unit === "section" ? "Section, topic or keyword" : "Course, lecture or keyword"}
            aria-label={`Filter revision notes by ${unit}, topic, or keyword`}
            className="field w-full px-3.5 py-2.5 pr-16 text-sm placeholder:text-mist"
          />
          {query && (
            <button
              type="button"
              onClick={() => filter("")}
              className="hud-label absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-2 transition hover:text-paper"
            >
              Clear
            </button>
          )}
        </div>
        <p role="status" className="hud-label tabular-nums">
          {needle ? `${totalMatches} of ${totalAll} pages` : `${totalAll} pages`}
        </p>
      </div>

      {filtered.length === 0 ? (
        <div className="holo rounded-lg px-6 py-10 text-center">
          <p className="break-words font-sans text-base text-paperdim">No revision notes match &ldquo;{query.trim()}&rdquo;.</p>
          <button
            type="button"
            onClick={() => filter("")}
            className="btn-cyber btn-ghost mt-4 px-4 py-2 text-sm"
          >
            Show all {totalAll} pages
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((c) => {
            const isGuide = c.notes.length === 1 && c.notes[0].slug === "guide";
            const isExtra = c.course.startsWith("Extra");
            const compactCode = c.course.length <= 5;

            if (isGuide) {
              const g = c.notes[0];
              return (
                <Link
                  key={c.course}
                  href={`${base}/${g.slug}`}
                  className="holo-card lift group animate-cell-in flex flex-col items-start justify-between gap-4 rounded-lg p-4 sm:flex-row sm:items-center sm:px-7 sm:py-5 md:col-span-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span
                        translate="no"
                        className="rounded-full bg-signal/15 px-2.5 py-0.5 font-display text-xs font-semibold text-signal"
                      >
                        Start here · {c.course} {c.title}
                      </span>
                      <span className="hud-label tabular-nums">{g.unitLabel}</span>
                    </div>
                    <h2 lang="zh-Hant" className="mt-2 text-balance font-display text-xl font-medium tracking-tight text-paper sm:text-2xl">
                      {g.title}
                    </h2>
                    <p className="hud-label mt-1">
                      {guideBlurb ?? "Start with the exam guide to map each objective to its revision page."}
                    </p>
                  </div>
                  <span className="btn-cyber btn-neon shrink-0 px-4 py-2 text-sm">
                    Open Guide
                    <span aria-hidden className="transition-transform group-hover:translate-x-1">
                      →
                    </span>
                  </span>
                </Link>
              );
            }

            return (
              <section
                key={c.course}
                className="holo-card animate-cell-in min-w-0 rounded-lg p-4 sm:p-7"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h2 className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 font-display text-xl font-medium tracking-tight text-paper">
                    <span
                      translate="no"
                      className={`shrink-0 whitespace-nowrap ${
                        isExtra ? "text-mist" : "text-signal"
                      } ${compactCode ? "" : "sm:w-[6.5rem]"}`}
                    >
                      {c.course}
                    </span>
                    <span className="min-w-0 flex-[1_1_12rem]">{c.title}</span>
                  </h2>
                  {isExtra && (
                    <span className="rounded border border-line px-2 py-0.5 text-[11px] font-medium text-mist">
                      optional
                    </span>
                  )}
                </div>
                <ol lang="zh-Hant" className="mt-4 flex flex-col">
                  {c.notes.map((n) => {
                    const badge = topicBadge(n.meta);
                    return (
                      <li key={n.slug}>
                        <Link
                          href={`${base}/${n.slug}`}
                          className="-mx-2 flex flex-col items-baseline gap-1 rounded-[6px] px-2 py-2 transition hover:bg-signal/10 sm:flex-row sm:gap-3"
                        >
                          <span
                            lang="en"
                            className={`hud-label shrink-0 tabular-nums ${compactCode ? "w-[4.75rem]" : "w-[6.5rem]"}`}
                          >
                            {n.unitLabel}
                          </span>
                          <span className="min-w-0 max-w-full flex-1 text-[15px] leading-snug text-paperdim [overflow-wrap:anywhere]">
                            {n.title}
                            {badge && (
                              <span
                                lang="en"
                                className="ml-2 inline-block max-w-full rounded bg-panel2 px-1.5 py-0.5 align-middle font-mono text-xs text-mist"
                              >
                                {badge}
                              </span>
                            )}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
