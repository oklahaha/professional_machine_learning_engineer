import assert from "node:assert/strict";
import { test } from "node:test";

import { parsePractice, validAnswers } from "./practice-store.ts";

const options = ["A", "B", "C"].map((label) => ({ label }));
const bank = [1, 2, 7].map((id) => ({ id, options, answers: ["A"] }));
const isDomain = (d: number) => d >= 1 && d <= 6;
const saved = (over: object = {}) =>
  JSON.stringify({ orderMode: "shuffle", order: [2, 0, 1], pos: 1, answers: { 7: ["B"] }, domains: [3], ...over });

test("a state that fits the bank is kept whole", () => {
  const p = parsePractice(saved(), bank, isDomain)!;
  assert.equal(p.orderMode, "shuffle");
  assert.deepEqual(p.order, [2, 0, 1]);
  assert.equal(p.pos, 1);
  assert.deepEqual(p.answers, { 7: ["B"] });
  assert.deepEqual(p.domains, [3]);
});

test("a state from a smaller bank keeps its answers and drops only the order", () => {
  const p = parsePractice(saved(), [...bank, { ...bank[0], id: 8 }], isDomain)!;
  assert.equal(p.orderMode, undefined, "the caller must reshuffle");
  assert.deepEqual(p.answers, { 7: ["B"] });
  assert.deepEqual(p.domains, [3]);
});

test("tampered order, pos, answers and domains are coerced, not trusted", () => {
  const p = parsePractice(saved({ order: [0, 0, 1], pos: "x", answers: { 1: "A", 2: [3] }, domains: [9, 2] }), bank, isDomain)!;
  assert.equal(p.orderMode, undefined);
  assert.equal(p.pos, 0);
  assert.deepEqual(p.answers, {});
  assert.deepEqual(p.domains, [2]);
});

test("unreadable, array, or NaN-keyed storage is rejected or sanitized", () => {
  assert.equal(parsePractice("{oops", bank, isDomain), null);
  assert.equal(parsePractice("null", bank, isDomain), null);
  assert.equal(parsePractice("[]", bank, isDomain), null);
  const p = parsePractice(saved({ answers: { foo: ["A"], 7: ["B"] }, domains: [3, 3] }), bank, isDomain)!;
  assert.deepEqual(p.answers, { 7: ["B"] });
  assert.deepEqual(p.domains, [3]);
});

test("only complete, distinct picks from the current bank survive, including wrong answers", () => {
  const p = parsePractice(saved({ answers: { 1: [], 2: ["Z"], 7: ["B"], 99: ["C"] }, optSeed: "bad" }), bank, isDomain)!;
  assert.deepEqual(p.answers, { 7: ["B"] });
  assert.equal(p.optSeed, undefined);

  const multi = [{ id: "hash", options, answers: ["A", "B"] }];
  for (const hash of [["A"], ["A", "A"], ["A", "B", "C"], ["B", "Z"]])
    assert.deepEqual(validAnswers({ hash }, multi), {});
  assert.deepEqual(validAnswers({ hash: ["B", "A"] }, multi), { hash: ["B", "A"] });
});
