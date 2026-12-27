import { deriveUnits, type Unit } from "./dsai";

/**
 * One flashcard. Two decks share this shape: DSAI's, built from CSVs by `npm run cards`, and
 * CCNA's, extracted from an Anki package by `npm run cards:ccna`.
 *
 * `id` never depends on a card's position — a content hash for DSAI and for CCNA's added cards,
 * Anki's own note id for the rest of CCNA.
 * Spaced-repetition state is stored against it, so it has to survive a rebuild.
 */
export type Card = {
  id: string; // stable across rebuilds
  front: string; // "" on a CCNA card whose question is its picture
  back: string;
  course: string; // "COM6001"; for CCNA the exam domain, "3.0 IP Routing"
  unit: string; // "Lecture_1", "Module_2A"…; "25_Spanning_Tree_Protocol"
  topic: string; // "" for most cards; an Anki tag's topic, or "added for v2.0" on a CCNA card
  tag: string; // "COM6001::Lecture_1", or "COURSE::UNIT::topic" when the row had a tag
  deck: string; // source file stem, "COM6001_Lecture_1"
  images?: { front?: CardImage[]; back?: CardImage[] }; // CCNA only
};

export type CardImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
  masks?: Mask[];
};

/** A label covered on the picture, in percent of its size. `ask` marks the one being asked for. */
export type Mask = { x: number; y: number; w: number; h: number; ask?: boolean };

/** One deck and how the app presents it. DsaiCardsApp and CcnaCardsApp each own one. */
export type CardBank = {
  cards: Card[];
  courses: string[];
  units: Unit[];
  storageKey: string; // localStorage key; one per deck, so neither sees the other's schedules
  source: "dsai" | "ccna"; // which study modes the switch offers
  name: string; // "DSAI Flashcards"
  subtitle: string;
  words: { group: string; unit: string }; // what the deck panel calls its two levels, singular
  start?: string[]; // courses picked whenever nothing else is; absent = the whole deck
};

/**
 * Courses and units are DERIVED from the cards, never hardcoded: a new CSV dropped into DSAI/
 * simply appears after the next `npm run cards`.
 */
export function cardBank(cards: Card[], app: Omit<CardBank, "cards" | "courses" | "units">): CardBank {
  return { ...app, cards, courses: [...new Set(cards.map((c) => c.course))].sort(), units: deriveUnits(cards) };
}
