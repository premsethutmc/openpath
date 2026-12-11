/** answer-feedback@1: one wrong answer gets the mathematics, never a statement of the learner's unobserved reasoning. */
import test from "node:test";
import assert from "node:assert/strict";
import { question } from "../../../packages/learning/src/content";
import { FAMILIES, pool } from "../../../packages/learning/src/families";
import { answerFeedback, MIXUP_NOTE, principleOf } from "../../../packages/learning/src/answer-feedback";
import { misconception } from "./learners";

const CLAIM = /\b(was|were|is not yet reliable)\b/i;
const EXAMPLES: [string, string[], string][] = [
  // exterior angle (phone g1): before "The third interior angle was found instead. The exterior angle sits outside, next to that angle, on the straight line."
  ["gen:ahext:34,53,0", ["third-interior"], "The exterior angle sits outside, next to that angle, on the straight line."],
  // two dice (phone d1): before "The 8 possible totals were taken as equally likely. They are not: list all 20 pairs and count the ones that fit."
  ["gen:akdice:4,5,0,2", ["totals-equally-likely"], "List all 20 pairs and count the ones that fit."],
  // vertically opposite (phone g2): the modelled explanation states mathematics only, so it is kept whole
  ["gen:afcross:109,0", ["opposite-as-linear"], "Vertically opposite angles are equal; they do not add up to 180°."],
];

for (const [qid, bugs, principle] of EXAMPLES) test(`${qid}: the mix-up's answer gets the note and the mathematics, not the claim`, () => {
  const q = question(qid), wrong = misconception(qid, new Set(bugs))!;
  const f = answerFeedback(q, wrong)!;
  assert.equal(f.note, MIXUP_NOTE);
  assert.ok(f.principle!.startsWith(principle), f.principle!);
  assert.doesNotMatch(f.principle!, CLAIM);
  assert.equal(answerFeedback(q, String(q.answer)), null, "a right answer gets no mix-up note");
});

test("across every family: the kept text never states what the learner did, and never starts with a pronoun left dangling", () => {
  let kept = 0, none = 0;
  for (const f of FAMILIES.keys()) {
    let items; try { items = pool(f).items.slice(0, 3); } catch { continue; }
    for (const p of items) for (const b of p.bugs) {
      const t = principleOf(b.says);
      if (t === null) { none++; continue; }
      kept++;
      assert.doesNotMatch(t, CLAIM, `${f} ${b.id}: ${t}`);
    }
  }
  assert.ok(kept > none, `${kept} with mathematics kept, ${none} with the note alone`);
});

// notation-case@1: a principle that opens on notation keeps its case (a Grade 10 learner read "N(A × B) = n(A) × n(B)")
test("a principle that opens on notation is not capitalised; one that opens on a word is", () => {
  const cases: [string, string][] = [
    ["n(A) was subtracted from n(A × B); n(A × B) = n(A) × n(B), so divide by 8.", "n(A × B) = n(A) × n(B), so divide by 8."],
    ["5 was left out; f(2) = 5, so it is in the range.", "f(2) = 5, so it is in the range."],
    ["The least value was taken as reached; x = 3 is not in the domain.", "x = 3 is not in the domain."],
    ["log 5 was taken as log 2 + log 3; log 5 = 1 − log 2.", "log 5 = 1 − log 2."],
    ["The sign was dropped; x² is never negative.", "x² is never negative."],
    ["The sign was dropped; a square is never negative.", "A square is never negative."],
    ["The base was taken; divide the area by the base.", "Divide the area by the base."],
    ["The rule was misread; logs turn products into sums.", "Logs turn products into sums."],
    ["The angle was halved; sine of 30° is 1/2.", "Sine of 30° is 1/2."],
  ];
  for (const [says, shown] of cases) assert.equal(principleOf(says), shown, says);
});

test("across every family, a principle keeps the case of the notation it opens on", () => {
  let notation = 0;
  for (const f of FAMILIES.keys()) {
    let items; try { items = pool(f).items.slice(0, 3); } catch { continue; }
    for (const p of items) for (const b of p.bugs) {
      const t = principleOf(b.says);
      if (t === null) continue;
      // the clause the principle starts with, as written in the modelled explanation
      const first = b.says.split(/(?<=[.;:])\s+/).map((c) => c.trim()).find((c) => c.slice(1, 25) === t.slice(1, 25));
      if (!first || !/^(?:[nfghp]\(|[xyk] [=<>≤≥]|[xy]²|(?:log|sin|cos|tan) )/.test(first)) continue;
      notation++;
      assert.equal(t[0], first[0], `${f} ${b.id}: ${t.slice(0, 50)}`);
    }
  }
  assert.ok(notation > 0, "some principles open on notation");
});
