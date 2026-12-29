/**
 * fewer-hidden@1 (20 Dec 2026): the arithmetic a rehearsal slip changes is written out as steps with two numbers in and one
 * number out, so step-first recovery can see it (scripts/slip-visibility.ts). Families: auqsplit, auqwp (b21),
 * amrecast, amcube, ammodel (b13). Every expected value below is worked out by hand in the comments, never read from the
 * family's own solver.
 */
import { describe, expect, test } from "bun:test";
import { checkFamily, SAMPLE } from "./step-model-audit.ts";
import { FAMILIES, explainStep, problemOf, type Step } from "./families.ts";
import { visibility } from "../scripts/slip-visibility";

const stepsHold = (f: string) => expect([f, checkFamily(f, SAMPLE).counts]).toEqual([f, {}]);
const N = "MATH.number.";
const IM = `${N}integer-multiply`, IA = `${N}integer-add`, MT = `${N}multiplication-tables`, MMUL = `${N}multi-multiplication`;
const LDIV = `${N}long-division`, MDAS = `${N}multi-digit-add-subtract`, DEC_PROD = `${N}decimal-product`;
const norm = (v: unknown) => String(v).replace(/−/g, "-").replace(/\s+/g, "");
/** the steps of a problem by id: [op, first input, second input, value, uses or, for an arithmetic step, its competency] */
function ops(qid: string): Record<string, [string, unknown, unknown, unknown, string | undefined]> {
  const p = problemOf(qid)!;
  return Object.fromEntries(p.steps.map((s) => [s.id, [s.op, s.inputs[0], s.inputs[1], s.value, (s as Step & { uses?: string }).uses ?? (s.competency.startsWith(N) ? s.competency : undefined)]]));
}
const ids = (qid: string) => problemOf(qid)!.steps.map((s) => s.id);
/** the method steps, in their order, are still there (others may sit between them) */
const inOrder = (qid: string, method: string[]) => expect(ids(qid).filter((i) => method.includes(i))).toEqual(method);
function explained(qid: string) {
  const p = problemOf(qid)!;
  const f = FAMILIES.get(p.family)!;
  for (const s of p.steps) {
    expect(explainStep(p, s)).not.toMatch(/undefined|NaN|\d\.\d{5}/);
    const w = f.stepWhy!(s)!;
    expect([s.id, w.length > 0]).toEqual([s.id, true]);
  }
}

// ahgen is not changed here: writing out its rule's arithmetic changed the Pythagoras lessons (their worked examples are
// ahgen questions), which reopened lessons an educator had sent back and moved a Class 10 learner who adds lengths instead of
// squares (late-arithmetic-recovery.test.ts) off the Pythagoras lesson. Left for its own change.
describe("auqwp: factorising the standard form, one operation at a time", () => {
  test("consecutive numbers with product 20", () => {
    // x(x + 1) = 20: x² + x − 20 = 0. Two numbers with product −20 and sum 1: −4 and 5. (−4) × 5 = −20, (−4) + 5 = 1.
    // (x − 4)(x + 5) = 0: (−1) × (−4) = 4, (−1) × 5 = −5; −5 is rejected, x = 4
    const q = "gen:auqwp:0,4,1,1";
    expect(norm(problemOf(q)!.answer)).toBe("4");
    expect(ids(q)).toEqual(["form", "pair-product", "pair-sum", "move1", "move2", "roots", "reject"]);
    expect(ops(q)["pair-product"]).toEqual(["multiply", -4, 5, -20, IM]);
    expect(ops(q)["pair-sum"]).toEqual(["add", -4, 5, 1, IA]);
    expect(ops(q)["move1"]).toEqual(["multiply", -1, -4, 4, IM]);
    expect(ops(q)["move2"]).toEqual(["multiply", -1, 5, -5, IM]);
    explained(q);
  });
  test("ages 7 apart with product 144; the train and the squares divide out their common factor first", () => {
    // x(x + 7) = 144: x² + 7x − 144 = 0; −9 and 16: (−9) × 16 = −144, (−9) + 16 = 7; roots 9 and −16, x = 9
    const a = "gen:auqwp:1,9,7,1";
    expect(norm(problemOf(a)!.answer)).toBe("9");
    expect(ops(a)["pair-product"].slice(0, 4)).toEqual(["multiply", -9, 16, -144]);
    expect(ops(a)["pair-sum"].slice(0, 4)).toEqual(["add", -9, 16, 7]);
    // 120 km, 20 km/h faster, 3 hours less: 3x² + 60x − 2400 = 0 (3 × 20 = 60, 120 × 20 = 2400). ÷ 3: 60 ÷ 3 = 20,
    // 2400 ÷ 3 = 800: x² + 20x − 800 = 0; −20 and 40: (−20) × 40 = −800, (−20) + 40 = 20; roots 20 and −40, x = 20
    const t = "gen:auqwp:2,20,20,3";
    expect(norm(problemOf(t)!.answer)).toBe("20");
    expect(ids(t)).toEqual(["t-times-s", "d-times-s", "form", "divide-x", "divide-constant", "pair-product", "pair-sum", "move1", "move2", "roots", "reject"]);
    expect(ops(t)["divide-x"]).toEqual(["divide", 60, 3, 20, LDIV]);
    expect(ops(t)["divide-constant"]).toEqual(["divide", 2400, 3, 800, LDIV]);
    expect(ops(t)["pair-product"].slice(0, 4)).toEqual(["multiply", -20, 40, -800]);
    expect(ops(t)["move2"].slice(0, 4)).toEqual(["multiply", -1, 40, -40]);
    // differ by 6, squares add to 146: 2x² + 12x − 110 = 0; ÷ 2: 12 ÷ 2 = 6, 110 ÷ 2 = 55; −5 and 11: (−5) × 11 = −55,
    // (−5) + 11 = 6; roots 5 and −11, x = 5
    const s = "gen:auqwp:3,5,6,1";
    expect(norm(problemOf(s)!.answer)).toBe("5");
    inOrder(s, ["two-s", "s-squared", "constant", "form", "roots", "reject"]);
    expect(ops(s)["divide-x"]).toEqual(["divide", 12, 2, 6, MT]);
    expect(ops(s)["divide-constant"]).toEqual(["divide", 110, 2, 55, LDIV]);
    expect(ops(s)["pair-sum"]).toEqual(["add", -5, 11, 6, IA]);
    for (const x of [a, t, s]) explained(x);
    stepsHold("auqwp");
  });
});

describe("auqsplit and amrecast: already a full working of their own method (unchanged)", () => {
  test("auqsplit: 3x² − 5x − 2 = 0", () => {
    // (x − 2)(3x + 1): a × c = 3 × (−2) = −6; the pair 1 and −6: 1 × (−6) = −6, 1 + (−6) = −5; the second pair −6x − 2 takes
    // out −6 ÷ 3 = −2; x − 2 = 0: (−1) × (−2) = 2; 3x + 1 = 0: (−1) × 1 = −1, −1 ÷ 3 = −1/3
    const q = "gen:auqsplit:1,-2,3,1";
    expect(norm(problemOf(q)!.answer)).toBe("-1/3,2");
    expect(ids(q)).toEqual(["a-times-c", "product", "check-product", "check-sum", "second-factor", "factor", "move1", "move2", "zero2", "roots"]);
    expect(ops(q)["a-times-c"]).toEqual(["multiply", 3, -2, -6, IM]);
    expect(ops(q)["check-sum"]).toEqual(["add", 1, -6, -5, IA]);
    expect(ops(q)["second-factor"]).toEqual(["divide", -6, 3, -2, IM]);
    expect(ops(q)["zero2"].slice(0, 3)).toEqual(["divide", -1, 3]);
    stepsHold("auqsplit");
  });
  test("amrecast: a sphere of radius 6 into spheres of radius 2", () => {
    // 6 ÷ 2 = 3 times the radius; 3 × 3 = 9; 9 × 3 = 27 spheres
    const q = "gen:amrecast:0,2,3,1,1";
    expect(norm(problemOf(q)!.answer)).toBe("27");
    inOrder(q, ["radius-ratio", "ratio-square", "ratio-cube"]);
    expect(ops(q)["x-b"]).toEqual(["divide", 6, 2, 3, MT]);
    expect(ops(q)["x-b3"]).toEqual(["multiply", 9, 3, 27, MT]);
  });
});

describe("amcube and ammodel: the radius before the parts", () => {
  test("amcube: 3.5 in halves before the hemisphere (k = 1, as for every odd k)", () => {
    // cube 7: 7 × 7 = 49, 49 × 7 = 343; r = 3.5 = 7/2: 3.5 × 2 = 7 halves; 2/3 × 22/7 × 7/2 × 7/2 × 7/2: 22 ÷ 2 = 11,
    // 11 × 7 = 77, 77 × 7 = 539, over 6; 343 + 539/6 = 2058/6 + 539/6 = 2597/6
    const q = "gen:amcube:0,1,7,1,0";
    expect(norm(problemOf(q)!.answer)).toBe("2597/6");
    expect(ids(q)).toEqual(["x-a2", "x-a3", "cube", "x-r2", "x-part-c1", "x-part-m1", "x-part-m2", "x-part-f", "part", "total"]);
    expect(ops(q)["x-r2"]).toEqual(["multiply", 3.5, 2, 7, DEC_PROD]);
    expect(ops(q)["x-part-m2"]).toEqual(["multiply", 77, 7, 539, MMUL]);
    expect(ops(q)["x-part-f"].slice(0, 4)).toEqual(["divide", 539, 6, 539 / 6]);
    expect(explainStep(problemOf(q)!, problemOf(q)!.steps.find(s => s.id === "x-part-f")!)).toContain("539 ÷ 6 = 539/6");
    explained(q);
    stepsHold("amcube");
  });
  test("ammodel: the tent's radius is half its diameter; the bowl's 3.5 in halves", () => {
    // diameter 7: 7 ÷ 2 = 3.5; walls 2 × 22/7 × 7/2 × 2 = 22 × 2 = 44; roof 22/7 × 7/2 × 7: 22 ÷ 2 = 11, 11 × 7 = 77;
    // 44 + 77 = 121
    const q = "gen:ammodel:0,1,2,7";
    expect(norm(problemOf(q)!.answer)).toBe("121");
    expect(ids(q)).toEqual(["model", "x-r", "x-p0-m1", "p0", "x-p1-c1", "x-p1-m1", "p1", "total"]);
    expect(ops(q)["x-r"]).toEqual(["divide", 7, 2, 3.5, DEC_PROD]);
    // diameter 14: 14 ÷ 2 = 7; walls 2 × 22/7 × 7 × 3 = 2 × 22 × 3 = 132; roof 22/7 × 7 × 10 = 220; 132 + 220 = 352
    const t = "gen:ammodel:0,2,3,10";
    expect(norm(problemOf(t)!.answer)).toBe("352");
    expect(ops(t)["x-r"]).toEqual(["divide", 14, 2, 7, MT]);
    inOrder(t, ["model", "p0", "p1", "total"]);
    // bowl of radius 3.5: 3.5 × 2 = 7 halves; 2/3 × 22/7 × (7/2)³ = 539/6
    const b = "gen:ammodel:1,1,0,0";
    expect(norm(problemOf(b)!.answer)).toBe("539/6");
    expect(ids(b)).toEqual(["model", "x-r2", "x-p0-c1", "x-p0-m1", "x-p0-m2", "x-p0-f", "p0", "total"]);
    expect(ops(b)["x-r2"]).toEqual(["multiply", 3.5, 2, 7, DEC_PROD]);
    for (const x of [q, t, b]) explained(x);
    stepsHold("ammodel");
  });
});

describe("slip visibility: recovery sees at least this share of the slipped operations", () => {
  // achieved on 20 Dec 2026 (before: auqsplit 118/275, auqwp 15/203, ahgen 0/62, amrecast 78/157, amcube 215/302, ammodel 189/319)
  const floor: Record<string, [number, number]> = { auqsplit: [118, 275], auqwp: [113, 203], amrecast: [78, 157], amcube: [259, 302], ammodel: [222, 319] };
  for (const [f, [v, n]] of Object.entries(floor))
    test(f, () => {
      const r = visibility(f, 60, "legacy");
      expect(r.changed).toBeGreaterThan(0);
      expect(r.errors).toEqual([]);
      expect(r.visible / r.changed).toBeGreaterThanOrEqual(v / n - 1e-12);
    });
});
