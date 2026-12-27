import type { Metadata } from "next";
import Link from "next/link";
import pmleRaw from "@/data/questions.json";
import HomeProgress from "@/components/HomeProgress";
import { HomeLink } from "@/components/ModeSwitch";
import PmleLegacyRedirect from "@/components/PmleLegacyRedirect";
import StyleToggle from "@/components/StyleToggle";
import Tile from "@/components/Tile";
import { DOMAINS } from "@/lib/domains";
import { PMLE_NOTES } from "@/lib/notes";

export const metadata: Metadata = {
  title: "PMLE Study",
  description: "Google Cloud Professional Machine Learning Engineer practice quiz and revision notes by exam section.",
};

export default function Page() {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 pb-16 pt-5 sm:px-6 sm:pt-10">
      <PmleLegacyRedirect />
      <div className="flex items-center justify-between gap-4">
        <HomeLink />
        <StyleToggle />
      </div>
      <header className="mb-6 mt-6 sm:mb-10 sm:mt-10">
        <h1 className="neon-title text-balance font-display text-4xl leading-tight sm:text-6xl">
          Professional ML Engineer
        </h1>
        <p className="mt-2 max-w-2xl font-sans text-base sm:text-lg leading-relaxed text-paperdim">
          Google Cloud · {DOMAINS.length} exam sections · 15 official objectives.
        </p>
        <div className="mt-5">
          <Link
            href="/pmle/notes/guide"
            className="btn-cyber btn-primary px-5 py-2.5 text-sm"
          >
            Exam guide · 15 topics
            <span aria-hidden>→</span>
          </Link>
        </div>
      </header>

      <div className="grid gap-3 sm:gap-5 md:grid-cols-2">
        <Tile
          href="/pmle/quiz"
          glyph="◉"
          title="Quiz"
          subtitle="Multiple choice · 417-question bank"
          blurb="Practise exam scenarios, track accuracy by section and jump straight to revision notes."
          stats={[
            { label: "questions", value: pmleRaw.length },
            { label: "exam sections", value: DOMAINS.length },
          ]}
          action="Take the Quiz"
          badge={<HomeProgress storageKey="pmle-practice-v3" mode="quiz" />}
        />
        <Tile
          href="/pmle/notes"
          glyph="▤"
          title="Notes"
          subtitle="Exam guide + 15 study sections"
          blurb="Work through Google Cloud ML architectures, SQL &amp; Python examples, self-tests and cheat sheets."
          stats={[
            { label: "pages", value: PMLE_NOTES.notes.length },
            { label: "exam sections", value: DOMAINS.length },
          ]}
          action="Read the Notes"
        />
      </div>
    </main>
  );
}
