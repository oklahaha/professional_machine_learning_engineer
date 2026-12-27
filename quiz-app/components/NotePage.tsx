import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import katex from "katex";
import "katex/dist/katex.min.css";
import { highlightCode } from "@/lib/notes-code";
import { renderMath } from "@/lib/notes-math";
import { notesByCourse, type Note, type NoteSource } from "@/lib/notes";
import ModeSwitch from "./ModeSwitch";
import { NotesBackToTop, NotesCodeScroll, NotesToc } from "./NotesReader";
import StyleToggle from "./StyleToggle";

// One page of revision notes: a DSAI lecture or a CCNA section. Each route prerenders its own pages
// (generateStaticParams) and hands this component the source and the slug.
type Props = { source: NoteSource; slug: string };

export function noteMetadata({ source, slug }: Props): Metadata {
  const note = source.notes.find((n) => n.slug === slug);
  if (!note) return {};
  return {
    title: `${note.course} ${note.unitLabel} · ${note.title}`,
    description: `${source.name} revision notes — ${note.course} ${note.courseTitle}, ${note.unitLabel}: ${note.title}.`,
  };
}

// KaTeX escapes its input and `trust` stays off; a formula it cannot parse renders as red
// source text. `npm test` asserts that none of the bank's formulas does.
const tex = (src: string, displayMode: boolean) => katex.renderToString(src, { displayMode, throwOnError: false });

/**
 * Wrap top-level tables and pre blocks in overflow/copy containers without touching source HTML.
 * Tracks nesting depth for <table> so nested tables (e.g. COM6002-w9) keep valid markup, and
 * skips inside <pre> blocks.
 */
function enhanceNoteHtml(html: string): string {
  const token = /<pre\b[^>]*>[\s\S]*?<\/pre>|<table\b[^>]*>|<\/table>/gi;
  let out = "";
  let last = 0;
  let depth = 0;
  for (const m of html.matchAll(token)) {
    const idx = m.index!;
    const raw = m[0];
    out += html.slice(last, idx);
    last = idx + raw.length;
    if (/^<pre\b/i.test(raw)) {
      out += `<div class="pre-wrap">${raw}</div>`;
    } else if (/^<table\b/i.test(raw)) {
      out += depth === 0 ? `<div class="table-wrap">${raw}` : raw;
      depth++;
    } else {
      depth = Math.max(0, depth - 1);
      out += depth === 0 ? `${raw}</div>` : raw;
    }
  }
  return out + html.slice(last);
}

export default function NotePage({ source, slug }: Props) {
  const note = source.notes.find((n) => n.slug === slug);
  if (!note) notFound();

  const html = enhanceNoteHtml(highlightCode(renderMath(note.html, tex)));
  const siblings = source.notes.filter((n) => n.course === note.course);
  const at = siblings.indexOf(note);
  const units = `${source.unit[0].toUpperCase()}${source.unit.slice(1)}s`; // "Lectures", "Sections"

  const guideNote = source.notes.find((n) => n.slug === "guide");
  const isGuide = note.slug === "guide";
  const allGroups = isGuide ? notesByCourse(source.notes).filter((g) => g.notes[0]?.slug !== "guide") : [];

  // For CCNA section pages (s03..s39), link straight into Flashcards filtered to this section.
  const ccnaSection =
    source.id === "ccna" && /^s\d+$/.test(note.slug) ? Number(note.slug.slice(1)) : null;

  // For PMLE section pages (s01..s15), link straight into the Quiz filtered to this exam section.
  const pmleDomain =
    source.id === "pmle" && /^s\d+$/.test(note.slug) ? Number.parseInt(note.course, 10) : null;

  // On the single-page guide, Next advances to the first real revision section instead of
  // rendering two identical "All Revision Notes" pager cards.
  const prevNote = siblings[at - 1];
  const nextNote = isGuide ? source.notes.find((n) => n.slug !== "guide") : siblings[at + 1];

  const siblingNavList = isGuide ? (
    <ol className="flex flex-col gap-0.5">
      {allGroups.map((g) => {
        const first = g.notes[0];
        return (
          <li key={g.course}>
            <Link
              href={`${source.base}/${first.slug}`}
              className="flex flex-col rounded-[4px] px-2.5 py-1.5 text-[14px] leading-snug text-mist transition hover:bg-signal/10 hover:text-paper"
            >
              <span translate="no" className="text-[12px] font-medium text-signal">
                {g.course} · {g.notes.length} {source.unit}s
              </span>
              <span className="min-w-0">{g.title}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  ) : (
    <ol className="flex flex-col gap-0.5">
      {siblings.map((n) => (
        <li key={n.slug}>
          <Link
            href={`${source.base}/${n.slug}`}
            aria-current={n.slug === note.slug ? "page" : undefined}
            className="flex items-baseline gap-2 rounded-[4px] px-2.5 py-1.5 text-[14px] leading-snug text-mist transition hover:bg-signal/10 hover:text-paper aria-[current=page]:bg-signal/10 aria-[current=page]:text-signal lg:flex-col lg:gap-0"
          >
            <span className="w-[5.25rem] shrink-0 tabular-nums lg:w-auto lg:text-[12px]">{n.unitLabel}</span>
            <span className="min-w-0 flex-1">{n.title}</span>
          </Link>
        </li>
      ))}
    </ol>
  );

  return (
    <div className="study-shell max-w-7xl pb-10 sm:pb-14">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:grid lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,15rem)] lg:gap-x-8">
        <Link
          href={source.base}
          className="hud-label inline-flex items-center gap-1.5 transition hover:text-paper lg:justify-self-start"
        >
          <span aria-hidden>←</span> All Revision Notes
        </Link>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:justify-between lg:justify-between">
          <div className="seg">
            <ModeSwitch source={source.id} />
          </div>
          <StyleToggle />
        </div>
      </header>

      {/* Mobile & tablet compact section switcher: collapsed by default so the article title
          is immediately above the fold instead of buried beneath 9–11 sibling links. */}
      <details className="holo mt-4 rounded-lg px-4 py-2.5 lg:hidden">
        <summary className="flex cursor-pointer items-center justify-between gap-2 font-display text-sm font-medium text-paperdim">
          <span className="min-w-0 truncate">
            {isGuide
              ? `Jump to domain · ${allGroups.length} groups`
              : `${note.course} ${note.courseTitle} · ${siblings.length} ${source.unit}s`}
          </span>
          <span className="hud-label shrink-0">Switch</span>
        </summary>
        <nav aria-label={`${note.course} ${source.unit}s`} className="mt-2.5 border-t border-line pt-2.5">
          {guideNote && !isGuide && (
            <Link
              href={`${source.base}/${guideNote.slug}`}
              className="mb-2 flex items-center justify-between rounded-[4px] bg-signal/10 px-2.5 py-1.5 text-[13px] font-medium text-signal transition hover:bg-signal/15"
            >
              <span>
                {guideNote.course} {guideNote.courseTitle} ({guideNote.unitLabel})
              </span>
              <span aria-hidden>→</span>
            </Link>
          )}
          {siblingNavList}
        </nav>
      </details>

      <div className="study-grid lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,15rem)]">
        <main id="main" className="study-main">
          <article lang="zh-Hant" className="holo-card holo-solid rounded-lg px-4 py-6 sm:px-10 sm:py-10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="hud-label">
                <span translate="no">{note.course}</span> {note.courseTitle} · {note.unitLabel}
              </p>
              {ccnaSection !== null && (
                <Link
                  lang="en"
                  href={`/ccna/flashcards?section=${ccnaSection}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-linestrong bg-panel2 px-3 py-1 font-display text-xs font-medium text-signal transition hover:border-signal hover:bg-signal/10"
                >
                  Practice Section {ccnaSection} Flashcards
                  <span aria-hidden>→</span>
                </Link>
              )}
              {pmleDomain !== null && !Number.isNaN(pmleDomain) && (
                <Link
                  lang="en"
                  href={`/pmle/quiz?s=${pmleDomain}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-linestrong bg-panel2 px-3 py-1 font-display text-xs font-medium text-signal transition hover:border-signal hover:bg-signal/10"
                >
                  Practice §{pmleDomain} Quiz
                  <span aria-hidden>→</span>
                </Link>
              )}
            </div>
            <h1 className="mt-2 text-balance font-display text-3xl font-semibold leading-tight tracking-tight text-paper sm:text-4xl">
              {note.title}
            </h1>
            <p className="hud-label mt-3 break-words">{note.meta}</p>

            <NotesToc headings={note.headings} variant="inline" />

            <div className="notes-prose mt-8" dangerouslySetInnerHTML={{ __html: html }} />
            <NotesCodeScroll key={note.slug} />
          </article>

          {ccnaSection !== null && (
            <div className="holo mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg px-5 py-4">
              <div>
                <p className="font-display text-sm font-medium text-paper">Finished reading Section {ccnaSection}?</p>
                <p className="hud-label mt-0.5">Lock it in with spaced-repetition flashcards filtered to this section.</p>
              </div>
              <Link
                href={`/ccna/flashcards?section=${ccnaSection}`}
                className="btn-cyber btn-neon shrink-0 px-4 py-2 text-sm"
              >
                Drill Section {ccnaSection} Cards →
              </Link>
            </div>
          )}

          {pmleDomain !== null && !Number.isNaN(pmleDomain) && (
            <div className="holo mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg px-5 py-4">
              <div>
                <p className="font-display text-sm font-medium text-paper">Finished reading {note.unitLabel}?</p>
                <p className="hud-label mt-0.5">
                  Test yourself on §{pmleDomain} ({note.courseTitle}) multiple-choice questions.
                </p>
              </div>
              <Link
                href={`/pmle/quiz?s=${pmleDomain}`}
                className="btn-cyber btn-neon shrink-0 px-4 py-2 text-sm"
              >
                Drill §{pmleDomain} Quiz →
              </Link>
            </div>
          )}

          <nav aria-label={units} className="mt-5 grid gap-3 sm:grid-cols-2">
            <PagerLink base={source.base} note={prevNote} dir="prev" />
            <PagerLink base={source.base} note={nextNote} dir="next" />
          </nav>
        </main>

        {/* Desktop right rail: scroll-tracking contents (xl+). */}
        <aside
          className="hidden xl:col-start-3 xl:row-start-1 xl:sticky xl:top-6 xl:block xl:max-h-[calc(100dvh-3rem)] xl:min-w-0 xl:overflow-y-auto"
          aria-label="On this page"
        >
          <NotesToc headings={note.headings} variant="rail" />
        </aside>

        {/* Desktop left rail: pinned Exam Guide link + this course's sections (lg+). */}
        <aside className="hidden lg:col-start-1 lg:row-start-1 lg:sticky lg:top-6 lg:flex lg:max-h-[calc(100dvh-3rem)] lg:min-w-0 lg:flex-col lg:gap-3 lg:overflow-y-auto" aria-label={units}>
          {guideNote && !isGuide && (
            <Link
              href={`${source.base}/${guideNote.slug}`}
              className="holo lift flex items-center justify-between rounded-lg px-4 py-3 text-sm font-medium text-signal"
            >
              <span>
                {guideNote.course} {guideNote.courseTitle}
              </span>
              <span className="hud-label">{guideNote.unitLabel} →</span>
            </Link>
          )}
          <nav aria-label={`${note.course} ${source.unit}s`} className="holo rounded-lg p-4">
            <h2 className="hud-label mb-2 px-2.5">
              {isGuide ? (
                "Exam Domains"
              ) : (
                <>
                  <span translate="no">{note.course}</span> {note.courseTitle}
                </>
              )}
            </h2>
            {siblingNavList}
          </nav>
        </aside>
      </div>

      <NotesBackToTop />
    </div>
  );
}

function PagerLink({ base, note, dir }: { base: string; note?: Note; dir: "prev" | "next" }) {
  const align = dir === "next" ? "sm:col-start-2 sm:items-end sm:text-right" : "";
  return (
    <Link
      href={note ? `${base}/${note.slug}` : base}
      className={`holo lift flex flex-col gap-1 rounded-lg px-5 py-4 ${align}`}
    >
      <span className="hud-label">
        {dir === "prev" ? "← " : ""}
        {note ? note.unitLabel : "All Revision Notes"}
        {dir === "next" ? " →" : ""}
      </span>
      {note && <span lang="zh-Hant" className="font-display text-base font-medium text-paper">{note.title}</span>}
    </Link>
  );
}
