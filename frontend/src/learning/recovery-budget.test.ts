/**
 * Recovery gets to the fitting lesson sooner (two-wrong-stops@1, one-look-below@1, multiplication before long division in
 * step-first, and a question alone before the return after an own-skill lesson). Each case is a simulated learner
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
