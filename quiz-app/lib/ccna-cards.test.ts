import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { unitTitle } from "./deck.ts";
import { splitInline } from "./rich.ts";

type Mask = { x: number; y: number; w: number; h: number; ask?: boolean };
type Picture = { src: string; alt: string; width: number; height: number; masks?: Mask[] };
type Card = {
  id: string;
  front: string;
  back: string;
  course: string;
  unit: string;
  topic: string;
  images?: { front?: Picture[]; back?: Picture[] };
};

const cards: Card[] = JSON.parse(readFileSync(new URL("../data/ccna-cards.json", import.meta.url), "utf8"));
const byId = new Map(cards.map((c) => [c.id, c]));
const pictures = (c: Card) => [...(c.images?.front ?? []), ...(c.images?.back ?? [])];

const EXTRA = "Extra (not in v2.0)";
const isAdded = (c: Card) => c.topic === "added for v2.0";

test("every card of the Flackbox deck is there once, under Anki's own id", () => {
  // Anki's note id plus the cloze number: it survives a new release of the deck, an edited card and
  // a section moving to another exam domain, so none of those resets a schedule.
  assert.equal(byId.size, cards.length);
  assert.equal(cards.filter((c) => /^\d{13}-\d$/.test(c.id)).length, 814);
  for (const c of cards) assert.equal(/^\d{13}-\d$/.test(c.id), !isAdded(c), `${c.id}: ${c.topic}`);
});

test("sections 3 to 39 are filed under the five v2.0 domains, each in one, or set aside as extra", () => {
  const domainOf = new Map<number, string>();
  for (const c of cards) {
    if (c.course === EXTRA) continue;
    const n = parseInt(c.unit, 10);
    assert.equal(domainOf.get(n) ?? c.course, c.course, `section ${n} is in two domains`);
    domainOf.set(n, c.course);
  }
  assert.deepEqual([...new Set(cards.map((c) => parseInt(c.unit, 10)))].sort((a, b) => a - b), Array.from({ length: 37 }, (_, i) => i + 3));
  assert.deepEqual([...new Set(cards.map((c) => c.course))].sort(), [
    "1.0 Network Infrastructure and Connectivity",
    "2.0 Switching and Network Access",
    "3.0 IP Routing",
    "4.0 Network Services and Security",
    "5.0 AI, and Network Operations and Management",
    EXTRA,
  ]);
  // Topics v2.0 dropped are extra; what another topic still needs is not.
  const filed = (text: RegExp) => cards.find((c) => text.test(c.front))!.course;
  assert.equal(filed(/^What is the corresponding wildcard mask of a \/21/), "3.0 IP Routing");
  assert.equal(filed(/^RIP has a maximum hop count/), EXTRA);
  assert.equal(filed(/^The REST 201 response code/), EXTRA);
  assert.equal(filed(/^What does PAgP stand for/), EXTRA); // topic 2.1 names LACP only
  assert.equal(filed(/actively form a PAgP EtherChannel/), EXTRA);
  assert.ok(cards.filter((c) => c.unit.startsWith("35_")).every((c) => c.course === EXTRA));
});

test("the topics new in v2.0 have cards, none of them set aside", () => {
  const added = cards.filter(isAdded);
  assert.ok(added.every((c) => c.course !== EXTRA));
  for (const topic of [/OSPFv3/, /VRRP/, /power inline/, /storm.control/i, /RA guard/i, /CNAME/, /\bSCP\b/, /capture/i, /multipath/i, /agentic/i, /persona/i, /ansible/i])
    assert.ok(added.some((c) => topic.test(c.front + c.back)), `no added card on ${topic}`);
});

test("the added cards are the ones in v2-cards.json, word for word", () => {
  // Rebuilding the bank needs the Anki package, which is not in the repo. So this is what notices a
  // card added or corrected there without `npm run cards:ccna`.
  const written: { section: number; front: string; back: string }[] = JSON.parse(
    readFileSync(new URL("../../Cisco-CCNA-200-301/v2-cards.json", import.meta.url), "utf8"),
  );
  assert.deepEqual(
    cards.filter(isAdded).map((c) => ({ section: parseInt(c.unit, 10), front: c.front, back: c.back })),
    written.sort((a, b) => a.section - b.section),
  );
});

test("a cloze card hides only its own gap and answers with what was in it", () => {
  const source = byId.get("1647529731176-0")!;
  assert.match(source.front, /^The OSI \[…\] layer ensures/);
  assert.equal(source.back, "presentation");

  // Two gaps on one note are two cards, each showing the other's answer.
  const pair = cards.filter((c) => /port numbers can be used to track sessions/.test(c.front));
  assert.deepEqual(pair.map((c) => c.back).sort(), ["destination", "source"]);
  for (const c of pair) assert.equal(c.front.match(/\[…\]/g)?.length, 1);

  // The same word in two gaps is one answer, not two.
  const telnet = cards.find((c) => /to a particular port/.test(c.front))!;
  assert.equal(telnet.front.match(/\[…\]/g)?.length, 2);
  assert.equal(telnet.back, "telnet");

  // Gaps that differ keep one answer each, in order, even where two of them are equal.
  assert.equal(byId.get("1648983724799-0")!.back, "22\n20\n20");
});

test("the question side does not name the section, which is often the answer", () => {
  const stp = cards.find((c) => c.id === "1649099055151-0")!;
  assert.equal(unitTitle(stp.unit, "question"), "Section 25");
  assert.equal(unitTitle(stp.unit, "answer"), "25 Spanning Tree Protocol");
  assert.equal(unitTitle("Lecture_1", "question"), "Lecture 1"); // DSAI's give nothing away
});

test("review notes precede the original Anki answer and reach every cloze of a corrected note", () => {
  const corrected = cards.filter((c) => c.back.startsWith("CCNA: "));
  for (const c of corrected) {
    assert.ok(!isAdded(c), c.id);
    assert.match(c.back, /^CCNA: .+\n\nOriginal deck: \S/, c.id);
  }
  assert.match(byId.get("1648855980803-0")!.back, /^CCNA: .*low 24 bits.*\n\nOriginal deck: Neighbor Solicitation$/);
  for (const [ord, gap] of ["broadcast", "unicast"].entries()) {
    const parts = byId.get(`1648769883509-${ord}`)!.back.split("\n\nOriginal deck: ");
    assert.match(parts[0], /^CCNA: .*VLAN/);
    assert.equal(parts[1], gap);
  }
});

test("no Anki or HTML markup survives, and no text turns into maths", () => {
  for (const c of cards)
    for (const text of [c.front, c.back]) {
      assert.doesNotMatch(text, /\{\{c\d|\}\}|<\/?[a-z]+\b[^>]*>|&[a-z]+;/i, c.id);
      assert.ok(!splitInline(text).some((r) => r.kind === "math"), `${c.id}: ${text}`);
    }
});

test("command prompts are set as code", () => {
  const route = cards.find((c) => /next hop address of 172\.17\.1\.1/.test(c.front))!;
  assert.match(route.front, /```\nRouter\(config\)# \?\n```$/);
  assert.equal(route.back, "`ip route 172.16.0.0 255.255.0.0 172.17.1.1`");
});

test("every card can be answered in words, with or without its picture", () => {
  for (const c of cards) {
    assert.ok(c.back.trim(), `${c.id}: no answer text`);
    assert.ok(c.front.trim() || c.images?.front?.length, `${c.id}: no question`);
  }
});

test("every picture has a size and alt text, its masks stay inside it, and none was left out", () => {
  const extracted = existsSync(new URL("../public/ccna-cards/", import.meta.url)); // not in the repo
  const withPictures = cards.filter((c) => pictures(c).length > 0);
  assert.equal(withPictures.length, 87);
  for (const c of withPictures)
    for (const p of pictures(c)) {
      assert.ok(!extracted || existsSync(new URL(`../public${p.src}`, import.meta.url)), p.src);
      assert.ok(p.width > 0 && p.height > 0 && p.alt.length > 10, `${c.id}: ${p.src}`);
      for (const m of p.masks ?? [])
        assert.ok(m.x >= 0 && m.y >= 0 && m.w > 0 && m.h > 0 && m.x + m.w <= 100 && m.y + m.h <= 100, c.id);
    }
});

test("the IP traffic slide hides its three names in its title and first line too", () => {
  // Both list them in the order the definitions below are asked in.
  const slide = cards.filter((c) => c.images?.front?.[0].src.endsWith("/tmp44vi024e.png"));
  assert.equal(slide.length, 3);
  for (const c of slide) for (const p of pictures(c)) assert.equal(p.masks?.filter((m) => m.y < 45).length, 2, c.id);
});

test("a hidden label is hidden on the front, shown on the back, and not named in the alt text", () => {
  const hidden = cards.filter((c) => c.images?.front?.some((p) => p.masks?.some((m) => m.ask)));
  assert.equal(hidden.length, 54);
  for (const c of hidden) {
    assert.ok(!c.images!.back!.some((p) => p.masks?.some((m) => m.ask)), c.id);
    const asked = c.images!.front![0].alt.split("Hidden:")[1];
    assert.ok(asked, `${c.id}: the alt text does not say what is hidden`);
    assert.ok(!asked.toLowerCase().includes(c.back.toLowerCase()), `${c.id}: the alt text gives the answer`);
  }
});
