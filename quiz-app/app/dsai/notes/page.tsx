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
      <p>DSAI · Worked examples and self-tests in Traditional Chinese with English technical terms.</p>
      <p className="text-sm leading-relaxed text-mist">
        Exam markers reflect the emphasis in the slides. Check the lecturer&rsquo;s guidance for exam scope.
      </p>
    </NotesIndex>
  );
}
