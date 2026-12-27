"use client";

import raw from "@/data/ccna-cards.json";
import { cardBank, type Card } from "@/lib/cards";
import FlashcardApp from "./FlashcardApp";

const cards = raw as Card[];
const bank = cardBank(cards, {
  storageKey: "ccna-cards-srs-v1", // keyed by Anki's note id; see scripts/extract-ccna-cards.mjs
  source: "ccna",
  name: "CCNA",
  subtitle: "Cisco 200-301 v2.0, spaced repetition",
  words: { group: "domain", unit: "section" },
  start: [...new Set(cards.map((c) => c.course))].filter((c) => !c.startsWith("Extra")),
});

export default function CcnaCardsApp() {
  return <FlashcardApp bank={bank} />;
}
