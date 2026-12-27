import type { Metadata } from "next";
import CcnaQuizApp from "@/components/CcnaQuizApp";
import { missingExhibits } from "@/lib/ccna-quiz";

export const metadata: Metadata = {
  title: "CCNA Quiz",
  description: "Practise Cisco CCNA 200-301 multiple-choice questions by topic.",
};

export default function Page() {
  return <CcnaQuizApp missingExhibits={missingExhibits} />;
}
