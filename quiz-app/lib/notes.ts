/**
 * The revision notes: DSAI's, one page per lecture; CCNA's and PMLE's, one page per study section.
 * Built from HTML pages by `npm run notes`, `npm run notes:ccna`, and `npm run notes:pmle`
 * (scripts/build-notes.mjs).
 *
 * Server-only in practice — every page is prerendered, and the banks are megabytes of HTML, so no
 * client component may import this. Client code gets a page's slug and headings as props.
 */
import ccnaRaw from "@/data/ccna-notes.json";
import dsaiRaw from "@/data/notes.json";
import pmleRaw from "@/data/pmle-notes.json";

export type Heading = { id: string; text: string };

export type Note = {
  slug: string; // "COM6004-ch5", "s25": the file name and the route
  course: string; // "COM6004"; for CCNA/PMLE the exam domain's number, "2.0"
  courseTitle: string; // "Data Mining", "Network Access", "Low-code AI", from the page's breadcrumb
  unitLabel: string; // "Chapter 5", "Section 25"
  title: string;
  meta: string; // the source line: slide deck, slide count, topics
  headings: Heading[];
  html: string; // math still as $$…$$ / \(…\) source; see lib/notes-math.ts
};

export type NoteSource = {
  id: "dsai" | "ccna" | "pmle"; // which study modes the switch offers
  name: string;
  base: string; // route of the index; a page lives at `${base}/${slug}`
  unit: string; // what one page covers, singular
  guideBlurb?: string; // one-line description on the index's starter banner for guide.html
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
  guideBlurb: "Find the revision page for each of the 29 exam objectives.",
  notes: ccnaRaw,
};

export const PMLE_NOTES: NoteSource = {
  id: "pmle",
  name: "PMLE",
  base: "/pmle/notes",
  unit: "section",
  guideBlurb: "Find the revision page for each of the 15 official exam objectives across 6 sections.",
  notes: pmleRaw,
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
