import type { Metadata } from "next";
import NotesIndex from "@/components/NotesIndex";
import { DSAI_NOTES } from "@/lib/notes";

export const metadata: Metadata = {
  title: "DSAI Revision Notes",
  description: "One revision page per lecture for the MSc in Data Science and Artificial Intelligence.",
};

export default function Page() {
  return (
    <NotesIndex source={DSAI_NOTES}>
      <p>
        {DSAI_NOTES.notes.length} lectures, one page each: the concepts explained in Traditional Chinese with the
        English terms kept, worked examples, a self-test and a one-page cheat sheet.
      </p>
      <p className="text-base leading-relaxed text-mist">
        Exam markers are inferred from what the slides stress, repeat and work through — they are not
        the lecturer&rsquo;s announced scope.
      </p>
    </NotesIndex>
  );
}
