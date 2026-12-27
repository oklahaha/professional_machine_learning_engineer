import type { Metadata } from "next";
import Link from "next/link";
import cardsRaw from "@/data/ccna-cards.json";
import HomeProgress from "@/components/HomeProgress";
import { HomeLink } from "@/components/ModeSwitch";
import StyleToggle from "@/components/StyleToggle";
import Tile from "@/components/Tile";
import { CCNA_NOTES } from "@/lib/notes";

export const metadata: Metadata = {
  title: "CCNA Study",
  description: "Cisco CCNA 200-301 v2.0 — flashcards and revision notes, by exam domain and section.",
};

// Read at build time on the server; no bank ships to the browser from this page.
const sections = new Set(cardsRaw.map((c) => c.unit)).size;

export default function Page() {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
      <div className="flex items-center justify-between gap-4">
        <HomeLink />
        <StyleToggle />
      </div>
      <header className="mb-8 mt-8 sm:mb-12 sm:mt-12">
        <h1 className="neon-title text-balance font-display text-5xl font-bold leading-[0.95] tracking-tight sm:text-7xl">
          CCNA 200-301
        </h1>
        <p className="mt-4 max-w-xl font-sans text-lg leading-relaxed text-paperdim">
          Cisco Certified Network Associate, exam v2.0. {sections} course sections under the five exam domains.
        </p>
        <div className="mt-5">
          <Link
            href="/ccna/notes/guide"
            className="btn-cyber btn-primary px-5 py-2.5 text-sm"
          >
            Start with v2.0 Exam Guide (29 topics)
            <span aria-hidden>→</span>
          </Link>
        </div>
      </header>

      <div className="grid gap-5 md:grid-cols-2">
        <Tile
          href="/ccna/flashcards"
          glyph="▣"
          title="Flashcards"
          subtitle="Spaced repetition, Anki-style"
          blurb="Recall the answer, then grade yourself Again, Hard, Good or Easy. Cards come back on an SM-2 schedule."
          stats={[
            { label: "cards", value: cardsRaw.length },
            { label: "sections", value: sections },
          ]}
          action="Review Cards"
          badge={<HomeProgress storageKey="ccna-cards-srs-v1" mode="srs" />}
        />
        <Tile
          href="/ccna/notes"
          glyph="▤"
          title="Notes"
          subtitle="One revision page per section"
          blurb="Start with the exam guide: all 29 topics and where to study each. Every page has commands, worked examples, a self-test and a cheat sheet."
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
