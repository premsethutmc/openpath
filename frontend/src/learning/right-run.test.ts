// right-run@1, like-first@1, twice-wrong-teach@1 and slip-fit@1 (Class 10 recovery, Dec 2026). A learner whose mistake was in
// the problem's own skill answered ten to thirty questions on other skills, all right, before that skill was explained; and the
// calculation whose slip gives the learner's actual wrong answer was probed after the others.
import { test } from "node:test";
import assert from "node:assert/strict";
import { problemOf } from "../../../packages/learning/src/families";
import { gapCandidates, slipFit, type Taught } from "../../../packages/learning/src/step-first";
import { rehearse, rehearsingClass, slipById } from "../../../packages/learning/src/lab/rehearsal";

const taught: Taught = Object.assign((_: string) => true, { first: (_: string) => 1 });
const step = (op: string, a: number, b: number, value: number) => ({ op, inputs: [a, b], value, competency: "MATH.number.proportion" }) as never;

test("slip-fit@1: the calculation whose known slip gives the wrong answer is named, and probed first", () => {
  // 84 ÷ 6 = 14, then 14 × 8 = 112. Only the units digit multiplied: 8 × 4 = 32.
  const steps = [step("divide", 84, 6, 14), step("multiply", 14, 8, 112)];
  const fit = slipFit("112", "32", steps, taught);
  assert.ok(fit?.fits);
  assert.equal(fit!.keys.length, 1);
  assert.equal(gapCandidates(steps, taught, fit!.keys)[0].key, fit!.keys[0]);
  // a slip in the first calculation is carried through the rest of the working: 7 × 8 recalled as 63, then 63 + 10 = 73
  assert.ok(slipFit("66", "73", [step("multiply", 7, 8, 56), step("add", 56, 10, 66)], taught)?.fits);
});

test("slip-fit@1: an answer no known slip gives fits nothing and leaves the order alone; an answer that is not a number says nothing", () => {
  const steps = [step("divide", 84, 6, 14), step("multiply", 14, 8, 112)];
  const none = slipFit("112", "63", steps, taught);
  assert.deepEqual(none, { keys: [], fits: false });
  assert.deepEqual(gapCandidates(steps, taught, none!.keys), gapCandidates(steps, taught));
  assert.equal(slipFit("(5, 4)", "(5, 10/3)", steps, taught), null);
  assert.equal(slipFit("112", "112", steps, taught), null);
});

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
