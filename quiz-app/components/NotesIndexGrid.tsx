"use client";

import { useMemo, useState } from "react";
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

/**
 * Searchable notes index. Receives only lightweight titles/meta from the server component
 * (never the HTML bodies). Renders a single-page Exam Guide as a full-width starter banner,
 * uses compact code columns for short domain codes ("1.0"), and visually de-emphasizes Extra.
 */
export default function NotesIndexGrid({
  base,
  unit,
  groups,
}: {
  base: string;
  unit: string;
  groups: NoteIndexGroup[];
}) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    if (!needle) return groups;
    return groups
      .map((g) => {
        const groupMatch = `${g.course} ${g.title}`.toLowerCase().includes(needle);
        const notes = groupMatch
          ? g.notes
          : g.notes.filter((n) =>
              `${n.slug} ${n.unitLabel} ${n.title} ${n.meta}`.toLowerCase().includes(needle),
            );
        return { ...g, notes };
      })
      .filter((g) => g.notes.length > 0);
  }, [groups, needle]);

  const totalMatches = useMemo(() => filtered.reduce((sum, g) => sum + g.notes.length, 0), [filtered]);
  const totalAll = useMemo(() => groups.reduce((sum, g) => sum + g.notes.length, 0), [groups]);

  // Extract "Topics 2.1, 2.2" or "Topic 4.7" badge from CCNA meta lines for quick visual scanning.
  const topicBadge = (meta: string) => meta.match(/Topics?\s+[\d., ]+/)?.[0]?.trim() ?? null;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 sm:max-w-md">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Filter by ${unit}, topic (e.g. 4.7), or keyword…`}
            aria-label={`Filter revision notes by ${unit}, topic, or keyword`}
            className="field w-full px-3.5 py-2 pr-16 text-sm placeholder:text-mist/70"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="hud-label absolute right-2.5 top-1/2 -translate-y-1/2 rounded px-1.5 py-0.5 transition hover:text-paper"
            >
              Clear
            </button>
          )}
        </div>
        {needle && (
          <p role="status" className="hud-label tabular-nums">
            {totalMatches} of {totalAll} pages
          </p>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="holo rounded-lg px-6 py-10 text-center">
          <p className="font-sans text-base text-paperdim">No revision notes match &ldquo;{query.trim()}&rdquo;.</p>
          <button
            type="button"
            onClick={() => setQuery("")}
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
                  className="holo-card lift group animate-cell-in flex flex-wrap items-center justify-between gap-4 rounded-lg px-6 py-5 sm:px-7 md:col-span-2"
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
                    <h2 lang="zh-Hant" className="mt-2 font-display text-xl font-medium tracking-tight text-paper sm:text-2xl">
                      {g.title}
                    </h2>
                    <p className="hud-label mt-1">
                      Map every exam objective and verb (Configure, Troubleshoot, Diagnose, Interpret) to its revision page.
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
                className={`holo-card animate-cell-in rounded-lg p-6 sm:p-7 ${isExtra ? "opacity-85 hover:opacity-100 transition-opacity" : ""}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h2 className="flex items-baseline gap-2.5 font-display text-xl font-medium tracking-tight text-paper">
                    <span
                      translate="no"
                      className={`shrink-0 whitespace-nowrap ${
                        isExtra ? "text-mist" : "text-signal"
                      } ${compactCode ? "" : "w-[6.5rem]"}`}
                    >
                      {c.course}
                    </span>
                    <span className="min-w-0">{c.title}</span>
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
                          className="-mx-2 flex items-baseline gap-3 rounded-[6px] px-2 py-2 transition hover:bg-signal/10"
                        >
                          <span
                            lang="en"
                            className={`hud-label shrink-0 tabular-nums ${compactCode ? "w-[4.75rem]" : "w-[6.5rem]"}`}
                          >
                            {n.unitLabel}
                          </span>
                          <span className="min-w-0 flex-1 text-[15px] leading-snug text-paperdim">
                            {n.title}
                            {badge && (
                              <span
                                lang="en"
                                className="ml-2 inline-block whitespace-nowrap rounded bg-panel2 px-1.5 py-0.5 align-middle font-mono text-[11px] text-mist"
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
