import raw from "@/data/questions.json";
import type { CardImage } from "./cards";

export type Option = {
  label: string; // "A".."H"
  text: string;
};

export type Question = {
  id: number;
  question: string;
  options: Option[];
  answers: string[]; // correct option labels, e.g. ["B"]
  domain: number; // 1..6 — section of the official exam guide; see lib/domains.ts
  explanation: string;
  images?: CardImage[];
  note?: { section: number; title: string }; // related CCNA revision page
  reference?: string;
  needsReview: boolean;
  flags: string[];
  source?: string; // provenance: 解密 dump vs ExamTopics community-voted
  reviewNote?: string; // why this question is flagged — what a human should check
};

export const questions: Question[] = raw as Question[];

