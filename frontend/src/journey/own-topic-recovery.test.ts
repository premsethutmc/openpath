import assert from "node:assert/strict";
import test from "node:test";
import { problemKeyOf } from "../../../packages/learning/src/families";
import { rehearse, slipById } from "../../../packages/learning/src/lab/rehearsal";

test("a repeated conjugate error leads to the identities lesson and two fresh unaided checks before return", () => {
  const original = "gen:ansecpt:4,1,0,0";
  const { run } = rehearse(original, slipById("trigSameConjugate"));
  const back = run.rows.findIndex(row => row.phase === "return");
  assert.ok(back > 0);
  const before = run.rows.slice(0, back);
  assert.equal(before[1].right, false);
  assert.equal(before[2].active, "MATH.trigonometry.identities");
  assert.equal(before[2].prompt, "LESSON reciprocal_pair");
  const checks = before.slice(3);
  assert.equal(checks.length, 2);
  assert.ok(checks.every(row => row.phase === "investigate" && row.right));
  const questions = before.filter(row => row.qid).map(row => problemKeyOf(row.qid!));
  assert.equal(new Set(questions).size, questions.length);
  assert.equal(run.rows[back].qid, original);
  assert.equal(run.rows[back].right, true);
});
