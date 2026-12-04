import assert from "node:assert/strict";
import test from "node:test";
import audit from "../../../tools/mathematics/answer-key-certification/data/discrepancy-register.json";
import { inPool, problemOf } from "../../../packages/learning/src/families";
import { decide } from "../../../packages/learning/src/grade";
import { machineReleaseOf } from "../../../packages/learning/src/machine-validation";
import { selectable } from "../../../packages/learning/src/question-status";

test("each historical amcrit hold earns a normal grading decision after recertification", () => {
  const ids = audit.filter(row => row.family === "amcrit").flatMap(row => row.questionIds);
  assert.equal(new Set(ids).size, 100);
  for (const id of ids) {
    const q = problemOf(id)!;
    assert.ok(inPool(id) && selectable(id), id);
    assert.ok(machineReleaseOf(id), id);
    assert.equal(decide(id, q.answer).credit, true, id);
    const other = q.answer === "A" ? "B" : "A";
    assert.equal(decide(id, other).credit, false, id);
  }
});
