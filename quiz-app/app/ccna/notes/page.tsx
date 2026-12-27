import type { Metadata } from "next";
import NotesIndex from "@/components/NotesIndex";
import { CCNA_NOTES } from "@/lib/notes";

export const metadata: Metadata = {
  title: "CCNA Revision Notes",
  description: "One revision page per course section for Cisco CCNA 200-301 v2.0, by exam domain.",
};

export default function Page() {
  return (
    <NotesIndex source={CCNA_NOTES}>
      <p>CCNA 200-301 v2.0 · Study by section or exam topic. Notes use Traditional Chinese with English terms and commands.</p>
      <p className="text-sm leading-relaxed text-mist">
        Based on Flackbox slides and Cisco documentation. Sections are grouped by the closest exam domain.
      </p>
    </NotesIndex>
  );
}
