import assert from "node:assert/strict";
import test from "node:test";
import audit from "../../../tools/mathematics/answer-key-certification/data/discrepancy-register.json";
import { inPool, problemOf } from "../../../packages/learning/src/families";
import { decide } from "../../../packages/learning/src/grade";
import { machineReleaseOf } from "../../../packages/learning/src/machine-validation";

test("all amsimc releases are selectable, machine-certified and graded normally", () => {
  const ids = audit.filter(row => row.family === 'amsimc').flatMap(row => row.questionIds);
  assert.equal(new Set(ids).size, 72);
  for (const id of ids) {
    const q = problemOf(id)!;
    assert.ok(inPool(id) && machineReleaseOf(id), id);
    assert.equal(decide(id, q.answer).credit, true, id);
    const wrong = q.answer === "A" ? "B" : "A";
    assert.equal(decide(id, wrong).credit, false, id);
  }
});
