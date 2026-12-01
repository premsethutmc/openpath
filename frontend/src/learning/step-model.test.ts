// step-model@1: the working of a question is the calculation its answer comes from (packages/learning/src/step-model.ts).
// Migrated families must be clean on every question checked; every other family may only get better than the baseline.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkStep, StepModel } from "../../../packages/learning/src/step-model";
import { auditAll, checkFamily, FULL, STEP_MODEL_FAMILIES, type Counts } from "../../../packages/learning/src/step-model-audit";

const baseline = JSON.parse(readFileSync(new URL("../../../content/learning/step-model-baseline.v1.json", import.meta.url), "utf8")) as { families: Record<string, Counts> };

test("a step's arithmetic is worked out, not trusted", () => {
  assert.equal(checkStep({ op: "add", inputs: [0, 5], value: 2.5 }), "wrong");
  assert.equal(checkStep({ op: "add", inputs: [0, 5], value: 5 }), null);
  assert.equal(checkStep({ op: "divide", inputs: [5, 2], value: 2.5 }), null);
  assert.equal(checkStep({ op: "multiply", inputs: ["Σfx"], value: 340 }), "opaque");
  assert.equal(checkStep({ op: "multiply", inputs: [], value: 3 }), "opaque");
  assert.equal(checkStep({ op: "add", inputs: [4], value: 4 }), "arity");
  assert.equal(checkStep({ op: "quotient", inputs: [-80, 11], value: -8 }), null);
  assert.equal(checkStep({ op: "remainder", inputs: [-80, 11], value: 8 }), null);
  assert.equal(checkStep({ op: "factorise", inputs: ["x² − 9"], value: "(x − 3)(x + 3)" }), null, "a named operation claims no arithmetic");
});

test("the builder works each value out from its operands and records where they came from", () => {
  const r = new StepModel("MATH.statistics.grouped-mean");
  const sum = r.add("ends", 0, 5);
  const mark = r.divide("mark", sum, 2);
  assert.equal(mark.value, 2.5);
  assert.deepEqual(r.steps[1], { id: "mark", op: "divide", competency: "MATH.statistics.grouped-mean", inputs: [5, 2], value: 2.5, from: ["ends", null] });
  assert.equal(r.add("noise", 0.1, 0.2).value, 0.3);
  assert.throws(() => r.named("bad", "add", [1, 2], 3));
});

test("migrated families: every checked question's steps are true and its answer is the last step", () => {
  const bad: string[] = [];
  for (const id of STEP_MODEL_FAMILIES) {
    const r = checkFamily(id, FULL);
    if (r.error || !r.checked || Object.keys(r.counts).length || r.answerMismatch) bad.push(`${id}: ${r.error ?? ""} ${JSON.stringify(r.counts)} ${r.first ?? ""} ${r.firstAnswer ?? ""}`);
  }
  assert.deepEqual(bad, []);
});

test("every other family: no more broken steps than the baseline (content/learning/step-model-baseline.v1.json)", () => {
  const now = auditAll();
  const worse: string[] = [];
  const better: string[] = [];
  for (const id of new Set([...Object.keys(now), ...Object.keys(baseline.families)])) {
    for (const k of ["wrong", "opaque", "arity"] as const) {
      const a = now[id]?.[k] ?? 0, b = baseline.families[id]?.[k] ?? 0;
      if (a > b) worse.push(`${id} ${k}: ${b} → ${a}`);
      if (a < b) better.push(`${id} ${k}: ${b} → ${a}`);
    }
  }
  assert.deepEqual(worse, [], "a family's steps claim arithmetic that is not true: build them with the step model (step-model.ts)");
  assert.deepEqual(better, [], "fewer broken steps than the baseline: run node --import tsx ../packages/learning/scripts/step-model-audit.ts and commit");
});
