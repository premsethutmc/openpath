import { expect, test } from "bun:test";
import { FAMILIES, explainStep, problemOf } from "./families";

// Independent algebra, using the rendered question's values; the operands stay unchanged.
test("alsysx subtraction cancels the variable whose signs agree, not always x", () => {
  for (const [id, twice, value] of [
    ["gen:alsysx:1,5,1,1", 10, 5], // (x+y) -(y-x)=2x
    ["gen:alsysx:1,3,7,1", 6, 3],
    ["gen:alsysx:2,11,4,1", 8, 4], // (x+y) -(x-y)=2y
    ["gen:alsysx:3,3,11,1", 6, 3],
  ] as const) {
    const p = problemOf(id)!;
    const i = p.steps.findIndex(s => s.id === "subtract-equations");
    const s = p.steps[i];
    expect(s.value).toBe(twice);
    expect(p.steps[i+1].value).toBe(value);
    const why = FAMILIES.get(p.family)!.stepWhy!(s)!.join(" ");
    expect(why).toContain("same sign in both");
    expect(why).not.toContain("first unknown");
  }
});

test("auqwp retains the constant's minus sign when dividing its positive magnitude", () => {
  for (const [id, original, factor, reduced] of [
    ["gen:auqwp:2,20,20,3", 2400, 3, 800],
    ["gen:auqwp:3,5,6,1", 110, 2, 55],
  ] as const) {
    const p = problemOf(id)!;
    const s = p.steps.find(s => s.id === "divide-constant")!;
    expect(s.inputs).toEqual([original, factor]);
    expect(s.value).toBe(reduced);
    expect(explainStep(p, s)).toContain("magnitude of the negative constant");
    expect(FAMILIES.get(p.family)!.stepWhy!(s)!.join(" ")).toContain("keep its minus sign");
    expect(p.steps.find(s => s.id === "pair-product")!.value).toBe(-reduced);
  }
});

test("the two-event union calculation ends with its exact probability", () => {
  const p = problemOf("gen:asaddp:19,18,14,13,0")!;
  expect(explainStep(p, p.steps.find(s => s.id === "add")!)).toContain("32/19 − 13/19 = 1");
});

import { sampleIndices } from "../scripts/slip-visibility";
test("the spread sample reaches the last parameter combinations omitted by the old stride", () => {
  const sample = sampleIndices(228, 60);
  expect(sample).toHaveLength(60);
  expect(new Set(sample).size).toBe(60);
  expect(sample[0]).toBe(0);
  expect(sample.at(-1)).toBe(227);
  expect(sampleIndices(228, 60, "legacy").at(-1)).toBe(177);
  expect(sampleIndices(3, 60)).toEqual([0,1,2]);
  expect(sampleIndices(0, 60)).toEqual([]);
});
