import { test } from "node:test";
import assert from "node:assert/strict";
import { exposureKey, problemKeyOf } from "../../../packages/learning/src/families";
import { UNREADABLE_LIMIT } from "../../../packages/learning/src/intervention";
import { CHECKS } from "../../../packages/learning/src/step-first";
import { Kid } from "../../../packages/learning/src/lab/kid";
import { LabRun } from "../../../packages/learning/src/lab/drive";
import { rehearse, slipById, WORKERS } from "../../../packages/learning/src/lab/rehearsal";
import { simulationSlip } from "../../../packages/learning/scripts/class10-rehearsal-score";

test("an unreadable recovery follow-up gets one retry, then yields to another route", () => {
  for (const [original, followup] of [
    ["gen:alratl:1,4,6", "gen:alratl:-3,4,-6"],
    ["gen:alrop:1,-2,-5,2,6", "gen:alrop:1,-2,5,6,-3"],
  ]) {
    const { run } = rehearse(original, simulationSlip(original, slipById("signMul")));
    const rows = run.rows.filter(r => r.qid && exposureKey(r.qid) === exposureKey(followup));
    assert.equal(rows.length, UNREADABLE_LIMIT, original);
    assert.ok(rows.every(r => r.right === null), original);
    assert.equal(run.state().records.attempts.filter(a => a.questionId === followup).length, 0, original);
    assert.notEqual(run.termination?.how, "max-steps", original);
  }
});

test("an unreadable after arithmetic teaching does not replace a fresh correct check", () => {
  const original = "gen:apinvv:-2,-4,2,-3,-2";
  const slip = slipById("signMul");
  const kid = new Kid(simulationSlip(original, slip), { workers: WORKERS });
  const arithmetic = "MATH.number.integer-multiply";
  let injected = false;
  const run = new LabRun("speed-unreadable-check", kid as never, { grade: 10, board: "tn", mutant: {
    respond(qid, response) {
      if (!injected && qid !== original && run.rows.some(r => r.active === arithmetic && r.prompt.startsWith("LESSON"))) {
        injected = true;
        return { ...response, text: "?" };
      }
      return response;
    },
  }});
  run.answer(original, "original", "year", "attempt", null);
  run.recover(original);
  const lesson = run.rows.findIndex(r => r.prompt.startsWith("LESSON") && r.active === arithmetic);
  assert.notEqual(lesson, -1);
  const back = run.rows.findIndex((r, i) => i > lesson && r.qid === original);
  assert.ok(back > lesson, "the repaired learner returns");
  const checks = run.rows.slice(lesson + 1, back).filter(r => r.qid);
  assert.ok(injected);
  assert.equal(checks.filter(r => r.right === null).length, 1);
  const right = checks.filter(r => r.right === true && r.qid && (r.hints ?? 0) === 0 && !r.solution);
  assert.equal(right.length, CHECKS);
  assert.equal(new Set(right.map(r => problemKeyOf(r.qid!))).size, CHECKS);
});
