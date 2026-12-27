import type { Metadata } from "next";
import cardsRaw from "@/data/cards.json";
import mcqRaw from "@/data/dsai-questions.json";
import notesRaw from "@/data/notes.json";
import HomeProgress from "@/components/HomeProgress";
import { HomeLink } from "@/components/ModeSwitch";
import StyleToggle from "@/components/StyleToggle";
import Tile from "@/components/Tile";

export const metadata: Metadata = {
  title: "DSAI Study",
  description: "MSc in Data Science and Artificial Intelligence — flashcards, multiple choice and revision notes.",
};

// Read at build time on the server; no bank ships to the browser from this page.
const courses = [...new Set(cardsRaw.map((c) => c.course))].sort();
const cardDecks = new Set(cardsRaw.map((c) => c.deck)).size;
const mcqDecks = new Set(mcqRaw.map((q) => q.deck)).size;
const noteCourses = new Set(notesRaw.map((n) => n.course)).size;

export default function Page() {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 pb-16 pt-5 sm:px-6 sm:pt-10">
      <div className="flex items-center justify-between gap-4">
        <HomeLink />
        <div className="flex flex-wrap items-center justify-end gap-2">
          <StyleToggle />
        </div>
      </div>
      <header className="mb-6 mt-6 sm:mb-10 sm:mt-10">
        <h1 className="neon-title text-balance font-display text-4xl leading-tight sm:text-6xl">
          Data Science &amp; AI
        </h1>
        <p className="mt-2 max-w-2xl font-sans text-base sm:text-lg leading-relaxed text-paperdim">
          MSc · {courses.length} courses · <span translate="no">{courses.join(", ")}</span>.
        </p>
      </header>

      <div className="grid gap-3 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
        <Tile
          href="/dsai/flashcards"
          glyph="▣"
          title="Flashcards"
          subtitle="Spaced repetition, Anki-style"
          blurb="Grade each answer to schedule your next review."
          stats={[
            { label: "cards", value: cardsRaw.length },
            { label: "decks", value: cardDecks },
          ]}
          action="Review Cards"
          badge={<HomeProgress storageKey="msc-cards-srs-v1" mode="srs" />}
        />
        <Tile
          href="/dsai/quiz"
          glyph="◉"
          title="Quiz"
          subtitle="Multiple choice"
          blurb="Use a hint or check why each option is right or wrong."
          stats={[
            { label: "questions", value: mcqRaw.length },
            { label: "decks", value: mcqDecks },
          ]}
          action="Take the Quiz"
          badge={<HomeProgress storageKey="dsai-mcq-v1" mode="quiz" />}
        />
        <Tile
          href="/dsai/notes"
          glyph="▤"
          title="Notes"
          subtitle="One revision page per lecture"
          blurb="Review worked examples, self-tests and cheat sheets."
          stats={[
            { label: "lectures", value: notesRaw.length },
            { label: "courses", value: noteCourses },
          ]}
          action="Read the Notes"
        />
      </div>
    </main>
  );
}
