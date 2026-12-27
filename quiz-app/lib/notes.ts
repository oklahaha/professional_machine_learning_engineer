/**
 * The revision notes: DSAI's, one page per lecture, and CCNA's, one page per course section. Built
 * from HTML pages by `npm run notes` and `npm run notes:ccna` (scripts/build-notes.mjs).
 *
 * Server-only in practice — every page is prerendered, and the banks are megabytes of HTML, so no
 * client component may import this. Client code gets a page's slug and headings as props.
 */
import ccnaRaw from "@/data/ccna-notes.json";
import dsaiRaw from "@/data/notes.json";

export type Heading = { id: string; text: string };

export type Note = {
  slug: string; // "COM6004-ch5", "s25": the file name and the route
  course: string; // "COM6004"; for CCNA the exam domain's number, "2.0"
  courseTitle: string; // "Data Mining", "Network Access", from the page's own breadcrumb
  unitLabel: string; // "Chapter 5", "Section 25"
  title: string;
  meta: string; // the source line: slide deck, slide count, topics
  headings: Heading[];
  html: string; // math still as $$…$$ / \(…\) source; see lib/notes-math.ts
};

export type NoteSource = {
  id: "dsai" | "ccna"; // which study modes the switch offers
  name: string;
  base: string; // route of the index; a page lives at `${base}/${slug}`
  unit: string; // what one page covers, singular
  notes: Note[]; // already in course and page order: the builder sorts them
};

export const DSAI_NOTES: NoteSource = {
  id: "dsai",
  name: "DSAI",
  base: "/dsai/notes",
  unit: "lecture",
  notes: dsaiRaw,
};

export const CCNA_NOTES: NoteSource = {
  id: "ccna",
  name: "CCNA",
  base: "/ccna/notes",
  unit: "section",
  notes: ccnaRaw,
};

export type NoteCourse = { course: string; title: string; notes: Note[] };

export function notesByCourse(notes: Note[]): NoteCourse[] {
  const map = new Map<string, NoteCourse>();
  for (const n of notes) {
    const c = map.get(n.course) ?? { course: n.course, title: n.courseTitle, notes: [] };
    c.notes.push(n);
    map.set(n.course, c);
  }
  return [...map.values()];
}
