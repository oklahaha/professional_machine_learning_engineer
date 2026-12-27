import aifRaw from "@/data/aif-questions.json";
import ccnaRaw from "@/data/ccna-cards.json";
import cardsRaw from "@/data/cards.json";
import mcqRaw from "@/data/dsai-questions.json";
import pmleNotesRaw from "@/data/pmle-notes.json";
import pmleRaw from "@/data/questions.json";
import HomeProgress from "@/components/HomeProgress";
import StyleToggle from "@/components/StyleToggle";
import Tile from "@/components/Tile";
import { questionCount as ccnaQuestions } from "@/lib/ccna-quiz";

// A server component: the bank sizes are read at build time, and none of the banks is
// shipped to the browser from this page — each source loads its own data on its own route.
const pmleCount = pmleRaw.length;
const pmleNoteCount = pmleNotesRaw.length;
const aifCount = aifRaw.length;
const cardCount = cardsRaw.length;
const mcqCount = mcqRaw.length;
const courseCount = new Set(cardsRaw.map((c) => c.course)).size;
const ccnaCount = ccnaRaw.length;
const sectionCount = new Set(ccnaRaw.map((c) => c.unit)).size;

export default function Home() {
  return (
    <main id="main" className="mx-auto min-h-dvh max-w-6xl px-4 pb-12 pt-5 sm:px-6 sm:pt-12">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3 sm:mb-10">
        <h1 className="neon-title font-display text-[clamp(1.875rem,9vw,3rem)] leading-tight sm:text-6xl">
          Study Console
        </h1>
        <StyleToggle />
      </header>

      <div className="grid gap-3 sm:gap-5 md:grid-cols-2">
        <Tile
          href="/pmle"
          glyph="◇"
          title="Professional ML Engineer"
          subtitle="Google Cloud · PMLE"
          blurb="Practise multiple choice and study revision notes by exam section."
          stats={[
            { label: "questions", value: pmleCount },
            { label: "notes", value: pmleNoteCount },
            { label: "exam sections", value: 6 },
          ]}
          action="Study PMLE"
          badge={<HomeProgress storageKey="pmle-practice-v3" mode="quiz" />}
        />
        <Tile
          href="/aif"
          glyph="◈"
          title="AI Practitioner"
          subtitle="AWS · AIF-C01"
          blurb="Practise multiple choice and check your accuracy by domain."
          stats={[
            { label: "questions", value: aifCount },
            { label: "exam domains", value: 5 },
          ]}
          action="Open quiz"
          badge={<HomeProgress storageKey="aif-practice-v1" mode="quiz" />}
        />
        <Tile
          href="/ccna"
          glyph="❖"
          title="CCNA"
          subtitle="Cisco · 200-301 v2.0"
          blurb="Practise quiz questions, review flashcards and read the exam guide."
          stats={[
            { label: "flashcards", value: ccnaCount },
            { label: "questions", value: ccnaQuestions },
            { label: "sections", value: sectionCount },
          ]}
          action="Study CCNA"
          badge={
            <>
              <HomeProgress storageKey="ccna-cards-srs-v1" mode="srs" />
              <HomeProgress storageKey="ccna-practice-v1" mode="quiz" />
            </>
          }
        />
        <Tile
          href="/dsai"
          glyph="◆"
          title="Data Science & AI"
          subtitle="MSc coursework"
          blurb="Browse lecture notes, flashcards and quizzes by course."
          stats={[
            { label: "flashcards", value: cardCount },
            { label: "questions", value: mcqCount },
            { label: "courses", value: courseCount },
          ]}
          action="Study DSAI"
          badge={
            <>
              <HomeProgress storageKey="msc-cards-srs-v1" mode="srs" />
              <HomeProgress storageKey="dsai-mcq-v1" mode="quiz" />
            </>
          }
        />
      </div>
    </main>
  );
}
