/**
 * Recovery gets to the fitting lesson sooner (two-wrong-stops@1, one-look-below@1, below-before-repeat@1, multiplication
 * before long division in step-first, and a question alone before the return after an own-skill lesson). Each case is a simulated learner
 * with one slip, replayed through the real engine and scored by the rehearsal scorer.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { rehearse, rehearsingClass, slipById, target } from "../../../packages/learning/src/lab/rehearsal";
import { QUESTION_BUDGET, scoreRecovery } from "../../../packages/learning/scripts/class10-rehearsal-score";

function recover(grade: number, qid: string, slipId: string) {
  rehearsingClass(grade);
  const slip = slipById(slipId), { run } = rehearse(qid, slip, 60, { grade });
  rehearsingClass(10);
  const lessons = run.rows.filter((r) => !r.qid && r.prompt.startsWith("LESSON ")).map((r) => r.active);
  const firstLesson = run.rows.findIndex((r) => !r.qid && r.prompt.startsWith("LESSON "));
  const before = run.rows.slice(1, firstLesson).filter((r) => r.qid).map((r) => ({ skill: target(r.qid!), right: r.right }));
  return { score: scoreRecovery(run.rows, qid, slip, "tn", grade), lessons, before, rows: run.rows };
}

test("two wrong answers on a skill start its lesson; each skill below it gets one look, not two", () => {
  // 961 − 565 by a learner who drops the borrow: subtraction with regrouping is the gap
  const r = recover(5, "gen:adcol3:961,565,1", "dropBorrow");
  const on = (skill: string) => r.before.filter((x) => x.skill === skill);
  assert.deepEqual(on("MATH.number.subtraction-regroup").map((x) => x.right), [false, false], "two diagnostic questions, both wrong, and no third");
  assert.deepEqual(on("MATH.number.place-value-tens").map((x) => x.right), [true]); assert.deepEqual(on("MATH.number.addition-regroup").map((x) => x.right), [true]);
  assert.deepEqual(r.lessons, ["MATH.number.subtraction-regroup"]);
  assert.equal(r.score.passed, true, r.score.failure ?? ""); assert.ok(r.score.questionsToRecovery! <= QUESTION_BUDGET);
});

test("a multiplication slip inside a division is taught as multiplication, without a long-division lesson first", () => {
  const r = recover(6, "gen:avpmiss:7,13,7,1", "skipTensProduct");
  assert.deepEqual(r.lessons, ["MATH.number.multi-multiplication"]);
  assert.equal(r.score.passed, true, r.score.failure ?? "");
});

test("after a lesson on the problem's own skill, a question alone comes before the problem is given back", () => {
  const r = recover(7, "gen:aimulti:2,-32,21,11,11", "negPlusPos");
  const lesson = r.rows.findIndex((x) => !x.qid && x.prompt.startsWith("LESSON ")), back = r.rows.findIndex((x, i) => i > lesson && x.qid === "gen:aimulti:2,-32,21,11,11");
  assert.ok(lesson > 0 && back > lesson);
  assert.ok(r.rows.slice(lesson + 1, back).some((x) => x.qid && x.activity !== "guided" && x.right === true), "a question answered alone between the lesson and the return");
  assert.equal(r.score.passed, true, r.score.failure ?? "");
});

test("when the own skill's first explanation does not help, the skill underneath is looked at before a second explanation", () => {
  // 24, 31, 38, … the 9th term, by a learner who recalls the next multiple in the table for 8 × 7: times tables is the gap
  const r = recover(4, "gen:aepat:24,7,9", "nextMultiple");
  assert.deepEqual(r.lessons, ["MATH.algebra.pattern-rules", "MATH.number.multiplication-tables"], "pattern rules once, then times tables: no second or third pattern-rules explanation");
  const lower = r.rows.findIndex((x) => !x.qid && x.prompt.startsWith("LESSON ") && x.active === "MATH.number.multiplication-tables");
  const asked = r.rows.slice(1, lower).filter((x) => x.qid);
  assert.ok(asked.length <= QUESTION_BUDGET - 2, `the lower lesson comes after ${asked.length} questions, leaving its check and the return inside the budget`);
  assert.deepEqual(asked.filter((x) => target(x.qid!) === "MATH.number.multiplication-tables").map((x) => x.right), [false], "one question alone on the problem's own table fact, answered wrong");
  assert.equal(r.score.passed, true, r.score.failure ?? ""); assert.ok(r.score.questionsToRecovery! <= QUESTION_BUDGET);
});

test("a learner whose gap is the own skill is taught it once and is back in the same number of questions", () => {
  // the same problem by a learner who multiplies by n instead of n − 1: pattern rules itself is the gap
  const r = recover(4, "gen:aepat:24,7,9", "nthTimesStep");
  assert.deepEqual(r.lessons, ["MATH.algebra.pattern-rules"]);
  assert.deepEqual(r.rows.slice(1).filter((x) => x.qid).map((x) => target(x.qid!)), Array(7).fill("MATH.algebra.pattern-rules"), "no question on a skill underneath");
  // this slip is worked by a Class 4 worker, so the run is scored with that class's workers, as the rehearsal does
  rehearsingClass(4); const score = scoreRecovery(r.rows, "gen:aepat:24,7,9", slipById("nthTimesStep"), "tn", 4); rehearsingClass(10);
  assert.equal(score.passed, true, score.failure ?? ""); assert.equal(score.questionsToRecovery, 5);
});

test("check-on-slipped-step@1: after the lesson, the check alone uses the step the learner slipped on", () => {
  // HCF given where the word problem needs the LCM: the old check (an LCM sum) never asks which one is needed, so it could not
  // prove the lesson worked. The check is now a word problem that makes the learner choose, and it comes out right.
  const r = recover(6, "gen:aghlw:3,20,28", "hcfLcmSwap");
  assert.deepEqual(r.lessons, ["MATH.number.hcf-lcm"]);
  const lesson = r.rows.findIndex((x) => !x.qid && x.prompt.startsWith("LESSON "));
  const check = r.rows.find((x, i) => i > lesson && x.qid && x.activity === "check");
  assert.ok(check && check.qid!.startsWith("gen:aghlw:") && check.right === true, `check: ${check?.qid}`);
  // scored with the Class 6 learner's own working (recover() scores with Class 10's, which has no worker for this family)
  rehearsingClass(6);
  const score = scoreRecovery(r.rows, "gen:aghlw:3,20,28", slipById("hcfLcmSwap"), "tn", 6);
  rehearsingClass(10);
  assert.equal(score.passed, true, score.failure ?? ""); assert.ok(score.questionsToRecovery! <= QUESTION_BUDGET);
});
