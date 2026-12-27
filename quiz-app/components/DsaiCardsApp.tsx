"use client";

import raw from "@/data/cards.json";
import { cardBank, type Card } from "@/lib/cards";
import FlashcardApp from "./FlashcardApp";

// A client module of its own, like PmleApp, so each deck is bundled with its own route only.
const bank = cardBank(raw as Card[], {
  storageKey: "msc-cards-srs-v1", // v1: SM-2 states keyed by the content-hash card id
  source: "dsai",
  name: "DSAI",
  subtitle: "Data Science & AI, spaced repetition",
  words: { group: "course", unit: "unit" },
});

export default function DsaiCardsApp() {
  return <FlashcardApp bank={bank} />;
}
