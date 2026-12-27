// Restore only the exhibits used by the curated bank. The PDF also contains solutions and comments.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import questions from "../data/ccna-questions.json" with { type: "json" };

const pdf = fileURLToPath(new URL("../../Cisco-CCNA-200-301/200-301-exam-dump.pdf", import.meta.url));
const out = fileURLToPath(new URL("../public/ccna-quiz/", import.meta.url));
const files = questions.flatMap((q) => (q.images ?? []).map((image) => basename(image.src)));
const dir = mkdtempSync(join(tmpdir(), "ccna-exhibits-"));
try {
  // Poppler numbers images by page and position, e.g. q-2_1.png.
  execFileSync("pdftohtml", ["-q", "-xml", "-zoom", "1", "-fmt", "png", pdf, join(dir, "q.xml")]);
  const missing = files.find((file) => !existsSync(join(dir, file)));
  if (missing) throw new Error(`Missing ${missing}. Check the 200-301 PDF version before replacing exhibits.`);
  mkdirSync(out, { recursive: true });
  for (const file of files) copyFileSync(join(dir, file), join(out, file));
  console.log(`Restored ${files.length} CCNA exhibits.`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
