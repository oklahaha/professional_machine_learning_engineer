"use client";

import { useMemo } from "react";
import questions from "@/data/ccna-questions.json";
import { CCNA_DOMAINS } from "@/lib/domains";
import PracticeApp, { type Bank } from "./PracticeApp";

export default function CcnaQuizApp({ missingExhibits }: { missingExhibits: number[] }) {
  const bank = useMemo<Bank>(() => ({
    questions,
    domains: CCNA_DOMAINS,
    storageKey: "ccna-practice-v1",
    source: "ccna",
    name: "CCNA",
    subtitle: missingExhibits.length
      ? `200-301 · 2024 bank · ${missingExhibits.length} questions hidden due to missing exhibits`
      : "200-301 · 2024 bank · v2.0 domains",
    unavailable: new Set(missingExhibits),
  }), [missingExhibits]);

  return <PracticeApp bank={bank} />;
}
