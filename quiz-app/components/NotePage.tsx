import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import katex from "katex";
import "katex/dist/katex.min.css";
import { highlightCode } from "@/lib/notes-code";
import { renderMath } from "@/lib/notes-math";
import type { Note, NoteSource } from "@/lib/notes";
import ModeSwitch from "./ModeSwitch";
import { NotesCodeScroll, NotesToc } from "./NotesReader";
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

export default function NotePage({ source, slug }: Props) {
  const note = source.notes.find((n) => n.slug === slug);
  if (!note) notFound();

  const html = highlightCode(renderMath(note.html, tex));
  // Previous and next stay within the course; past either end the pager returns to the index.
  const siblings = source.notes.filter((n) => n.course === note.course);
  const at = siblings.indexOf(note);
  const units = `${source.unit[0].toUpperCase()}${source.unit.slice(1)}s`; // "Lectures", "Sections"

  return (
    <div className="study-shell max-w-7xl pb-6 sm:pb-12">
      {/* On desktop the header takes the study grid's first two columns, so the mode switch
          lines up with the lecture's left edge and the style toggle with its right. */}
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:grid lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,15rem)] lg:gap-x-8">
        <Link href={source.base} className="hud-label inline-flex items-center gap-1.5 transition hover:text-paper lg:justify-self-start">
          <span aria-hidden>←</span> All Revision Notes
        </Link>
        {/* On a phone this row wraps under the back link and spans it: mode switch left, style
            toggle at the right edge, as on the other study pages. */}
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:justify-between lg:justify-between">
          <div className="seg">
            <ModeSwitch source={source.id} />
          </div>
          <StyleToggle />
        </div>
      </header>

      <div className="study-grid lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,15rem)]">
        <main id="main" className="study-main">
          <article lang="zh-Hant" className="holo-card holo-solid rounded-lg px-4 py-6 sm:px-10 sm:py-10">
            <p className="hud-label">
              <span translate="no">{note.course}</span> {note.courseTitle} · {note.unitLabel}
            </p>
            <h1 className="mt-2 text-balance font-display text-3xl font-semibold leading-tight tracking-tight text-paper sm:text-4xl">
              {note.title}
            </h1>
            {/* break-words: the meta names a source file ("Module_2c_NormalDist_Approximation_L02_…"),
                one unbreakable word that pushed a 360px phone's page wider than the screen. */}
            <p className="hud-label mt-3 break-words">{note.meta}</p>

            <NotesToc headings={note.headings} variant="inline" />

            <div className="notes-prose mt-8" dangerouslySetInnerHTML={{ __html: html }} />
            <NotesCodeScroll />
          </article>

          <nav aria-label={units} className="mt-5 grid gap-3 sm:grid-cols-2">
            <PagerLink base={source.base} note={siblings[at - 1]} dir="prev" />
            <PagerLink base={source.base} note={siblings[at + 1]} dir="next" />
          </nav>
        </main>

        {/* Desktop: this course's lectures on the left, the page's contents on the right (xl only;
            narrower screens keep the contents inline at the top of the article, or the note column
            gets phone-narrow). Below lg the lecture list comes first and the notes under it; the
            markup keeps the article first, so the skip link and reading order reach it first. */}
        <aside className="hidden xl:col-start-3 xl:row-start-1 xl:sticky xl:top-6 xl:block xl:max-h-[calc(100dvh-3rem)] xl:min-w-0 xl:overflow-y-auto" aria-label="On this page">
          <NotesToc headings={note.headings} variant="rail" />
        </aside>
        <aside className="study-rail max-lg:order-first" aria-label={units}>
          <nav aria-label={`${note.course} ${source.unit}s`} className="holo rounded-lg p-4">
            <h2 className="hud-label mb-2 px-2.5">
              <span translate="no">{note.course}</span> {note.courseTitle}
            </h2>
            <ol className="flex flex-col gap-0.5">
              {siblings.map((n) => (
                <li key={n.slug}>
                  <Link
                    href={`${source.base}/${n.slug}`}
                    aria-current={n.slug === note.slug ? "page" : undefined}
                    className="flex items-baseline gap-2 rounded-[4px] px-2.5 lg:flex-col lg:gap-0 py-1.5 text-[14px] leading-snug text-mist transition hover:bg-signal/5 hover:text-paper aria-[current=page]:bg-signal/10 aria-[current=page]:text-signal"
                  >
                    <span className="w-[6.5rem] shrink-0 tabular-nums lg:w-auto lg:text-[12px]">{n.unitLabel}</span>
                    <span className="min-w-0 flex-1">{n.title}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
        </aside>
      </div>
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
