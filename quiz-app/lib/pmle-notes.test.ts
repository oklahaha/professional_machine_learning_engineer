import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DOMAINS } from "./domains.ts";

const read = (name: string) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), "utf8"));
const notes: { slug: string; course: string; courseTitle: string; unitLabel: string; meta: string; html: string }[] =
  read("pmle-notes.json");
const guide = notes.find((n) => n.slug === "guide")!;
const pages = notes.filter((n) => n !== guide);

test("the PMLE guide comes first, followed by sections ordered across all 6 exam domains", () => {
  assert.equal(notes[0], guide);
  assert.equal(pages.length, 15);
  const domainsCovered = new Set(pages.map((n) => Number.parseInt(n.course, 10)));
  assert.deepEqual([...domainsCovered].sort(), DOMAINS.map((d) => d.id));
  for (const n of pages) {
    assert.equal(n.unitLabel, `Section ${Number(n.slug.slice(1))}`);
  }
  const order = pages.map((n) => `${n.course} ${n.slug}`);
  assert.deepEqual(order, [...order].sort());
});

test("every official PMLE objective (1.1..6.2) is covered on a page and linked from the guide", () => {
  const TOPICS = Object.entries({ 1: 3, 2: 3, 3: 3, 4: 2, 5: 2, 6: 2 }).flatMap(([d, n]) =>
    Array.from({ length: n }, (_, i) => `${d}.${i + 1}`),
  );
  assert.equal(TOPICS.length, 15);
  const covers = (meta: string) => (meta.match(/Topics? ([\d., ]+)/)?.[1] ?? "").split(",").map((t) => t.trim());
  for (const t of TOPICS) {
    const on = pages.filter((n) => covers(n.meta).includes(t));
    assert.ok(on.length > 0, `no PMLE note page covers topic ${t}`);
    const row = guide.html.match(new RegExp(`<tr><td><b>${t.replace(".", "\\.")}</b></td>[\\s\\S]*?</tr>`))?.[0];
    assert.ok(row, `the PMLE guide has no row for topic ${t}`);
    for (const n of on) {
      assert.ok(row.includes(`/pmle/notes/${n.slug}"`), `topic ${t}: the PMLE guide does not link ${n.slug}`);
    }
  }
});

test("every PMLE section page has an overview, at least 6 self-test questions, and a cheat sheet", () => {
  for (const n of pages) {
    assert.match(n.html, /<div class="overview">/, n.slug);
    assert.ok((n.html.match(/<details class="q">/g) ?? []).length >= 6, `${n.slug}: fewer than 6 self-test questions`);
    assert.match(n.html, /Cheat sheet<\/h2>/, n.slug);
  }
});
