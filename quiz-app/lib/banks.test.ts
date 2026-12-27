import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import aif from "../data/aif-questions.json" with { type: "json" };
import ccna from "../data/ccna-questions.json" with { type: "json" };
import notes from "../data/ccna-notes.json" with { type: "json" };
import pmle from "../data/questions.json" with { type: "json" };
import dsai from "../data/dsai-questions.json" with { type: "json" };
import { CCNA_DOMAINS } from "./domains.ts";
import { presentQuestion } from "./present.ts";
import { presentMcq } from "./mcq-present.ts";

test("each quiz key maps back to selectable, distinct choices after shuffling", () => {
  for (const q of [...pmle, ...aif, ...ccna, ...dsai]) {
    const view = "hint" in q ? presentMcq(q, 42) : presentQuestion(q, 42);
    const { options, answers } = view.question;
    const where = String(q.id);
    assert.ok(options.length >= 2 && answers.length > 0, where);
    assert.equal(new Set(options.map((o) => o.text)).size, options.length, where);
    const picked = options.filter((o) => answers.includes(o.label)).map((o) => view.displayToOrig[o.label]);
    assert.deepEqual(picked.sort(), [...q.answers].sort(), where);
  }
});

test("the CCNA multiple-choice bank keeps PDF ids, complete exhibits and matching revision pages", () => {
  assert.equal(ccna.length, 1204);
  assert.equal(new Set(ccna.map((q) => q.id)).size, ccna.length);
  assert.equal(ccna.filter((q) => q.answers.length > 1).length, 164);
  assert.equal(ccna.flatMap((q) => q.images ?? []).length, 419);
  for (const domain of CCNA_DOMAINS)
    assert.ok(ccna.some((q) => q.domain === domain.id && !q.images), domain.name);

  for (const q of ccna) {
    const where = `Q${q.id}`;
    assert.ok(q.id >= 1 && q.id <= 1395 && q.question.trim(), where);
    assert.ok(CCNA_DOMAINS.some((d) => d.id === q.domain), where);
    assert.ok(notes.some((n) => n.slug === `s${String(q.note.section).padStart(2, "0")}`), where);
    assert.ok(q.options.every((o, i) => o.text.trim() && o.label === "ABCDEF"[i]), where);
    const prompt = [q.question, ...q.options.map((o) => o.text)].join(" ");
    assert.doesNotMatch(prompt, /Most Voted|Selected Answer:|Community vote|[\u0000\uFB00-\uFB04]/i, where);
    if (/refer to the (exhibit|graphic)/i.test(q.question))
      assert.ok(q.images?.length || q.question.includes("```"), where);
    for (const image of q.images ?? []) {
      assert.match(image.src, /^\/ccna-quiz\/q-\d+_\d+\.(png|jpg)$/, where);
      assert.ok(image.alt && image.width > 0 && image.height > 0, where);
    }
    assert.equal(q.needsReview, Boolean(q.reviewNote && q.flags.length), where);
    if (q.reference) assert.equal(new URL(q.reference).origin, "https://www.cisco.com", where);
  }
});

test("a disputed CCNA answer remaps the community vote separately from the printed key", () => {
  const q = ccna.find((item) => item.id === 25)!;
  const { question, origToDisplay: labels } = presentQuestion(q, 42);
  assert.deepEqual(question.answers, [labels.C, labels.E].sort());
  assert.ok(question.reviewNote?.includes(`options ${labels.A} and ${labels.C} (55%)`));
});

test("an empty source deck cannot overwrite a working bank", (t) => {
  const root = mkdtempSync(join(tmpdir(), "study-banks-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ["scripts", "data", "input"]) mkdirSync(join(root, dir));
  for (const file of ["dsai-common.mjs", "build-cards.mjs", "build-mcq.mjs"])
    copyFileSync(new URL(`../scripts/${file}`, import.meta.url), join(root, "scripts", file));

  for (const [script, ext, empty, bank] of [
    ["build-cards", "csv", "Front,Back\n", "cards"],
    ["build-mcq", "json", "[]", "dsai-questions"],
  ]) {
    const out = join(root, "data", `${bank}.json`);
    writeFileSync(out, '[{"id":"saved"}]');
    writeFileSync(join(root, "input", `COM6001_Lecture_1.${ext}`), empty);
    const result = spawnSync(process.execPath, [`scripts/${script}.mjs`, "--dir", "input"], { cwd: root });
    assert.equal(result.status, 1);
    assert.match(result.stderr.toString(), /no usable cards|no questions/);
    assert.equal(readFileSync(out, "utf8"), '[{"id":"saved"}]');
  }
});
