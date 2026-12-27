import type { Metadata } from "next";
import CcnaCardsApp from "@/components/CcnaCardsApp";

export const metadata: Metadata = {
  title: "CCNA Flashcards",
  description: "Spaced-repetition flashcards for Cisco CCNA 200-301 v2.0, by exam domain and section.",
};

export default function Page() {
  return <CcnaCardsApp />;
}
