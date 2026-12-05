import assert from "node:assert/strict";
import test from "node:test";
import audit from "../../../tools/mathematics/answer-key-certification/data/discrepancy-register.json";
import { inPool, problemOf } from "../../../packages/learning/src/families";
import { decide } from "../../../packages/learning/src/grade";
import { machineReleaseOf } from "../../../packages/learning/src/machine-validation";

test("all abmeas releases are selectable, machine-certified and graded normally", () => {
  const ids = audit.filter(row => row.family === 'abmeas').flatMap(row => row.questionIds).flatMap(id => [id, id + ':mc', id + ':w']);
  assert.equal(new Set(ids).size, 324);
  for (const id of ids) {
    const q = problemOf(id)!;
    assert.ok(inPool(id) && machineReleaseOf(id), id);
    assert.equal(decide(id, q.answer).credit, true, id);
    if (q.type !== "choice") assert.equal(decide(id, String(Number(q.answer) / 10)).credit, false, id);
    const wrong = q.type === "choice" ? (q.answer === "A" ? "B" : "A") : "-1";
    assert.equal(decide(id, wrong).credit, false, id);
  }
});
