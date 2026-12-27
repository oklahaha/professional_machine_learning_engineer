import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { highlightCode } from "./notes-code.ts";

const read = (name: string) => JSON.parse(readFileSync(new URL(`../data/${name}`, import.meta.url), "utf8"));
const notes: { slug: string; course: string; courseTitle: string; unitLabel: string; meta: string; html: string }[] =
  read("ccna-notes.json");
const cards: { course: string; unit: string }[] = read("ccna-cards.json");
const guide = notes.find((n) => n.slug === "guide")!;
const extras = notes.filter((n) => n.slug === "labs" || n.slug === "drag-drop");
const pages = notes.filter((n) => n !== guide && !extras.includes(n));

test("every section with flashcards has a revision page, filed under a domain that has its cards", () => {
  const filed = new Set(cards.map((c) => `${c.course} · Section ${parseInt(c.unit, 10)}`));
  assert.deepEqual(pages.map((n) => n.unitLabel).sort(), [...new Set([...filed].map((f) => f.split(" · ")[1]))].sort());
  for (const n of pages) {
    assert.equal(n.unitLabel, `Section ${Number(n.slug.slice(1))}`);
    assert.ok(filed.has(`${n.course} ${n.courseTitle} · ${n.unitLabel}`), `${n.slug}: no cards under ${n.course}`);
  }
});

test("the guide comes first, then companion practice guides, then pages by exam domain and section", () => {
  assert.equal(notes[0], guide);
  assert.deepEqual(
    extras.map((n) => n.slug),
    ["labs", "drag-drop"],
  );
  for (const n of extras) {
    assert.equal(n.course, guide.course);
    assert.ok(guide.html.includes(`/ccna/notes/${n.slug}"`), `guide does not link ${n.slug}`);
  }
  const order = pages.map((n) => `${n.course} ${n.slug}`);
  assert.deepEqual(order, [...order].sort());
});

test("every topic of the v2.0 exam is on a page, and the guide links to it", () => {
  const TOPICS = Object.entries({ 1: 7, 2: 5, 3: 4, 4: 7, 5: 6 }).flatMap(([d, n]) =>
    Array.from({ length: n }, (_, i) => `${d}.${i + 1}`),
  );
  assert.equal(TOPICS.length, 29);
  const covers = (meta: string) => (meta.match(/Topics? ([\d., ]+)/)?.[1] ?? "").split(",").map((t) => t.trim());
  for (const t of TOPICS) {
    const on = pages.filter((n) => covers(n.meta).includes(t));
    assert.ok(on.length, `no page covers topic ${t}`);
    const row = guide.html.match(new RegExp(`<tr><td><b>${t.replace(".", "\\.")}</b></td>[\\s\\S]*?</tr>`))?.[0];
    assert.ok(row, `the guide has no row for topic ${t}`);
    for (const n of on) assert.ok(row.includes(`/ccna/notes/${n.slug}"`), `topic ${t}: the guide does not link ${n.slug}`);
  }
});

test("a device prompt is never coloured as a Python comment", () => {
  // `#` opens a comment to the notes' highlighter, so "R1#show ip route" would turn grey. Device
  // output and text diagrams go in <pre class="plain">, which the highlighter leaves alone.
  const plain = `<pre class="plain"><code>R1#<b>show ip route</b></code></pre>`;
  assert.equal(highlightCode(plain), plain);
  for (const n of notes)
    for (const [, body] of n.html.matchAll(/<pre><code>([\s\S]*?)<\/code><\/pre>/g))
      assert.doesNotMatch(body, /^[\w.-]+(\([\w-]+\))?#/m, `${n.slug}: use <pre class="plain"> for device output`);
});

test("every page has the overview, a self-test and a cheat sheet", () => {
  for (const n of [...extras, ...pages]) {
    assert.match(n.html, /<div class="overview">/, n.slug);
    assert.ok((n.html.match(/<details class="q">/g) ?? []).length >= 5, `${n.slug}: fewer than 5 self-test questions`);
    assert.match(n.html, /Cheat sheet<\/h2>/, n.slug);
  }
});
