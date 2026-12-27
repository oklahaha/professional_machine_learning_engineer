import type { Metadata } from "next";
import NotesIndex from "@/components/NotesIndex";
import { PMLE_NOTES } from "@/lib/notes";

export const metadata: Metadata = {
  title: "PMLE Revision Notes",
  description: "Revision notes for Google Cloud Professional Machine Learning Engineer, organised by the six exam sections.",
};

export default function Page() {
  return (
    <NotesIndex source={PMLE_NOTES}>
      <p>
        Google Cloud PMLE · Study by exam section or objective (1.1–6.2). Notes use Traditional Chinese with English
        Google Cloud terms, SQL and Python snippets.
      </p>
      <p className="text-sm leading-relaxed text-mist">
        Aligned with the official 6-section PMLE exam guide, Google Cloud documentation and high-frequency quiz traps.
      </p>
    </NotesIndex>
  );
}
