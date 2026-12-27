import type { ReactNode } from "react";
import { notesByCourse, type NoteSource } from "@/lib/notes";
import ModeSwitch, { HomeLink } from "./ModeSwitch";
import NotesIndexGrid, { type NoteIndexGroup } from "./NotesIndexGrid";
import StyleToggle from "./StyleToggle";

/**
 * The list of revision notes, by course. A server component read at build time: only lightweight
 * titles and metadata reach the browser from it, never the HTML bodies.
 */
export default function NotesIndex({ source, children }: { source: NoteSource; children: ReactNode }) {
  const groups: NoteIndexGroup[] = notesByCourse(source.notes).map((c) => ({
    course: c.course,
    title: c.title,
    notes: c.notes.map((n) => ({
      slug: n.slug,
      unitLabel: n.unitLabel,
      title: n.title,
      meta: n.meta,
    })),
  }));

  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <HomeLink />
        {/* On a phone this group wraps under the back link and spans the row: mode switch left,
            style toggle at the right edge, as on the flashcards and quiz. */}
        <div className="flex items-center gap-2 max-sm:w-full max-sm:justify-between">
          <div className="seg">
            <ModeSwitch source={source.id} />
          </div>
          <StyleToggle />
        </div>
      </div>

      <header className="mb-8 mt-8 sm:mb-10 sm:mt-12">
        <h1 className="neon-title text-balance font-display text-5xl font-bold leading-[0.95] tracking-tight sm:text-7xl">
          Revision Notes
        </h1>
        <div className="mt-4 max-w-2xl space-y-3 font-sans text-lg leading-relaxed text-paperdim">{children}</div>
      </header>

      <NotesIndexGrid base={source.base} unit={source.unit} groups={groups} />
    </main>
  );
}
