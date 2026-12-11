// right-run@1, like-first@1 and twice-wrong-teach@1 (Class 10 recovery, Dec 2026). A learner whose mistake was in
// the problem's own skill answered ten to thirty questions on other skills, all right, before that skill was explained.
import { test } from "node:test";
import assert from "node:assert/strict";
import { problemOf } from "../../../packages/learning/src/families";
import { rehearse, rehearsingClass, slipById } from "../../../packages/learning/src/lab/rehearsal";

const run = (qid: string, slip: string) => { rehearsingClass(10); return rehearse(qid, slipById(slip), 60, { grade: 10 }).run.rows; };
const questionsBefore = (rows: { prompt: string; qid?: string | null }[], lessonOn: string) => { const i = rows.findIndex((r) => r.prompt.startsWith("LESSON") && (r as { active?: string }).active === lessonOn); assert.ok(i > 0, "the own skill is explained"); return rows.slice(1, i).filter((r) => r.qid).length; };

test("right-run@1 + like-first@1: four right answers below, one question like the problem, then the problem's own skill", () => {
  assert.ok(problemOf("gen:prop:6,14,8"));
  const rows = run("gen:prop:6,14,8", "unitRateInverse");
  // was 12 questions (two probes, six on other skills, the problem again, three on proportion) before the explanation
  assert.ok(questionsBefore(rows, "MATH.number.proportion") <= 5);
  assert.equal(rows.at(-1)!.phase, "solved_after_help");
});

test("twice-wrong-teach@1: the problem wrong twice and a question like it wrong: the explanation, not six more questions", () => {
  const rows = run("gen:aqonto:6,-2,-1", "ontoDecreasing");
  // was 8 questions before the explanation
  assert.ok(questionsBefore(rows, "MATH.sets-relations.function-types") <= 2);
  assert.equal(rows.at(-1)!.phase, "solved_after_help");
});

test("right-run@1: a gap in a skill the problem's own working uses is still found before the own skill is explained", () => {
  const rows = run("gen:al3sys:3,1,1,3", "subNeg");
  const first = rows.find((r) => r.prompt.startsWith("LESSON")) as { active?: string };
  assert.equal(first.active, "MATH.number.integer-add");
  assert.equal(rows.at(-1)!.phase, "solved_after_help");
});
