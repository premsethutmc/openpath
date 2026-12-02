// step-model@1: the working of a question is the calculation its answer comes from (packages/learning/src/step-model.ts).
// Migrated families must be clean on every question checked; every other family may only get better than the baseline.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkStep, StepModel } from "../../../packages/learning/src/step-model";
import { auditAll, checkFamily, CLAUDE_FAMILIES, FULL, STEP_MODEL_FAMILIES, type Counts } from "../../../packages/learning/src/step-model-audit";
import { checkDerived, checkFamilyDerived, DERIVED_FAMILIES, numbersIn } from "../../../packages/learning/src/step-model-derived";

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

// derived@1 (step-model-derived.ts): every operand is shown in the question, an earlier step's value or a constant, and
// add / subtract / multiply take two numbers.
test("derived@1: numbers a question shows, and operands that come from nowhere", () => {
  assert.deepEqual([...numbersIn("Add 3,260 and −4, then 2.5")].sort((a, b) => a - b), [-4, 2.5, 3260]);
  assert.ok(numbersIn("x − 4y = 7").has(-4) && numbersIn("x − 4y = 7").has(4), "a subtracted term shows both 4 and −4");
  assert.ok(numbersIn("P(−2, 3)").has(-2) && !numbersIn("P(−2, 3)").has(2), "a sign is kept");
  assert.ok(numbersIn("3/4 of 2 1/4").has(0.75) && numbersIn("3/4 of 2 1/4").has(2.25));
  assert.ok(numbersIn("three boxes").has(3));
  const q = { prompt: "Write 3/5 as a fraction with denominator 45." };
  const hidden = [{ id: "rename", op: "multiply", competency: "c", inputs: [3, 9], value: 27 }];
  assert.equal(checkDerived({ ...q, steps: hidden })[0]?.violation, "underived");
  const shown = [{ id: "factor", op: "divide", competency: "c", inputs: [45, 5], value: 9 }, ...hidden];
  assert.deepEqual(checkDerived({ ...q, steps: shown }), []);
  assert.equal(checkDerived({ prompt: "3 + 4 + 5", steps: [{ id: "s", op: "add", competency: "c", inputs: [3, 4, 5], value: 12 }] })[0]?.violation, "nary");
});

test("derived@1: listed families derive every operand, two numbers per step, on every checked question", () => {
  const claude = new Set(CLAUDE_FAMILIES);
  assert.deepEqual(DERIVED_FAMILIES.filter((id) => !claude.has(id)), [], "derived@1 applies only to Claude's migrated families");
  const bad: string[] = [];
  for (const id of DERIVED_FAMILIES) {
    const r = checkFamilyDerived(id, FULL);
    if (r.error || !r.checked || r.underived || r.nary) bad.push(`${id}: ${r.error ?? ""} underived ${r.underived}, nary ${r.nary}: ${r.first ?? ""}`);
  }
  assert.deepEqual(bad, []);
});
