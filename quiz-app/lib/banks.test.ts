import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import aif from "../data/aif-questions.json" with { type: "json" };
import pmle from "../data/questions.json" with { type: "json" };
import dsai from "../data/dsai-questions.json" with { type: "json" };
import { presentQuestion } from "./present.ts";
import { presentMcq } from "./mcq-present.ts";

test("each quiz key maps back to selectable, distinct choices after shuffling", () => {
  for (const q of [...pmle, ...aif, ...dsai]) {
    const view = "hint" in q ? presentMcq(q, 42) : presentQuestion(q, 42);
    const { options, answers } = view.question;
    const where = String(q.id);
    assert.ok(options.length >= 2 && answers.length > 0, where);
    assert.equal(new Set(options.map((o) => o.text)).size, options.length, where);
    const picked = options.filter((o) => answers.includes(o.label)).map((o) => view.displayToOrig[o.label]);
    assert.deepEqual(picked.sort(), [...q.answers].sort(), where);
  }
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
