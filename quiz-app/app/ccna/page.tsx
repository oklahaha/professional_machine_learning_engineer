import type { Metadata } from "next";
import Link from "next/link";
import cardsRaw from "@/data/ccna-cards.json";
import HomeProgress from "@/components/HomeProgress";
import { HomeLink } from "@/components/ModeSwitch";
import StyleToggle from "@/components/StyleToggle";
import Tile from "@/components/Tile";
import { CCNA_NOTES } from "@/lib/notes";
import { questionCount } from "@/lib/ccna-quiz";
import { CCNA_DOMAINS } from "@/lib/domains";

export const metadata: Metadata = {
  title: "CCNA Study",
  description: "Cisco CCNA 200-301 practice quiz, flashcards and revision notes by domain and section.",
};

// Read at build time on the server; no bank ships to the browser from this page.
const sections = new Set(cardsRaw.map((c) => c.unit)).size;

export default function Page() {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 pb-16 pt-5 sm:px-6 sm:pt-10">
      <div className="flex items-center justify-between gap-4">
        <HomeLink />
        <StyleToggle />
      </div>
      <header className="mb-6 mt-6 sm:mb-10 sm:mt-10">
        <h1 className="neon-title text-balance font-display text-4xl leading-tight sm:text-6xl">
          CCNA 200-301
        </h1>
        <p className="mt-2 max-w-2xl font-sans text-base sm:text-lg leading-relaxed text-paperdim">
          Exam v2.0 · {sections} sections across five domains.
        </p>
        <div className="mt-5">
          <Link
            href="/ccna/notes/guide"
            className="btn-cyber btn-primary px-5 py-2.5 text-sm"
          >
            Exam guide · 29 topics
            <span aria-hidden>→</span>
          </Link>
        </div>
      </header>

      <div className="grid gap-3 sm:gap-5 md:grid-cols-2 lg:grid-cols-3">
        <Tile
          href="/ccna/flashcards"
          glyph="▣"
          title="Flashcards"
          subtitle="Spaced repetition, Anki-style"
          blurb="Grade each answer to schedule your next review."
          stats={[
            { label: "cards", value: cardsRaw.length },
            { label: "sections", value: sections },
          ]}
          action="Review Cards"
          badge={<HomeProgress storageKey="ccna-cards-srs-v1" mode="srs" />}
        />
        <Tile
          href="/ccna/quiz"
          glyph="◉"
          title="Quiz"
          subtitle="Multiple choice · 2024 bank"
          blurb="Check your answers by topic and open the matching notes."
          stats={[
            { label: "questions", value: questionCount },
            { label: "domains", value: CCNA_DOMAINS.length },
          ]}
          action="Take the Quiz"
          badge={<HomeProgress storageKey="ccna-practice-v1" mode="quiz" />}
        />
        <Tile
          href="/ccna/notes"
          glyph="▤"
          title="Notes"
          subtitle="One revision page per section"
          blurb="Work through commands, examples and self-tests by domain."
          stats={[
            { label: "pages", value: CCNA_NOTES.notes.length },
            { label: "exam domains", value: 5 },
          ]}
          action="Read the Notes"
        />
      </div>
    </main>
  );
}
