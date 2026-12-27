import { existsSync } from "node:fs";
import { join } from "node:path";
import questions from "@/data/ccna-questions.json";

// Server only. A build without the local PDF exhibits still has a playable text-only quiz.
export const missingExhibits = questions
  .filter((q) => q.images?.some((image) => !existsSync(join(process.cwd(), "public", image.src))))
  .map((q) => q.id);
export const questionCount = questions.length - missingExhibits.length;
