import assert from "node:assert/strict";
import test from "node:test";
import { inPool, pool, problemOf } from "../../../packages/learning/src/families";
import { decide } from "../../../packages/learning/src/grade";
import { machineReleaseOf } from "../../../packages/learning/src/machine-validation";

test("all anquad releases are selectable, machine-certified and graded normally", () => {
  const ids = pool('anquad').items.map(q => q.id + ':w');
  assert.equal(new Set(ids).size, 300);
  for (const id of ids) {
    const q = problemOf(id)!;
    assert.ok(inPool(id) && machineReleaseOf(id), id);
    assert.equal(decide(id, q.answer).credit, true, id);
    const wrong = String(-Number(q.answer));
    assert.equal(decide(id, wrong).credit, false, id);
  }
});
