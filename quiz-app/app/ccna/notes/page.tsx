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
      <p>
        An exam guide and a page for each course section: the concepts explained in Traditional Chinese with
        the English terms and commands kept, worked examples, a self-test and a one-page cheat sheet.
      </p>
      <p className="text-base leading-relaxed text-mist">
        Written from the Flackbox slides, and from Cisco&rsquo;s documentation for the topics v2.0 added. The
        slides do not name a domain, so a section that touches two is under the closer one.
      </p>
    </NotesIndex>
  );
}
