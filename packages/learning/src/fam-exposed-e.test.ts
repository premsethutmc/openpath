/**
 * exposed@3 (30 Nov 2026): the verified hidden calculations of Class 10 families (docs/audits/HIDDEN_ARITHMETIC_V2.md, work
 * list) are steps with two numbers in and one number out, so recovery can find the arithmetic slip under a wrong answer:
 * b × b in the discriminant, the true differences and the squares of the distance formula, the sign reversal of −b/a, the
 * half class width, the parts (with a cone's slant height) and the final sum of combined solids, the differences and
 * the sum of an AP, the zeros of a factorised quadratic. Independent acceptance tests: every expected value below is worked
 * out by hand in the comments, never read from the family's own solver.
 */
import { describe, expect, test } from "bun:test";
import { auditFamily } from "./arithmetic-audit.ts";
import { FAMILIES, explainStep, problemOf, type Step } from "./families.ts";
import { questionSupports } from "./intervention.ts";
import { learnerState, make } from "./session.ts";
import { boardFor } from "./curricula.ts";
import type { LearningRecord } from "./records.ts";

const N = "MATH.number.";
const IM = `${N}integer-multiply`, IA = `${N}integer-add`, MT = `${N}multiplication-tables`, MMUL = `${N}multi-multiplication`, LDIV = `${N}long-division`;
const MDAS = `${N}multi-digit-add-subtract`, DEC_OPS = `${N}decimal-operations`, DEC_PROD = `${N}decimal-product`, FR_ADD = `${N}fraction-add`, FR_MUL = `${N}fraction-multiply`;
const norm = (v: unknown) => String(v).replace(/−/g, "-").replace(/\s+/g, "");
/** the steps of a problem by id: [first input, second input, value, uses or, for an arithmetic step, its competency] */
function ops(qid: string): Record<string, [unknown, unknown, unknown, string | undefined]> {
  const p = problemOf(qid)!;
  return Object.fromEntries(p.steps.map((s) => [s.id, [s.inputs[0], s.inputs[1], s.value, (s as Step & { uses?: string }).uses ?? (s.competency.startsWith(N) ? s.competency : undefined)]]));
}
const op = (qid: string, id: string) => problemOf(qid)!.steps.find((s) => s.id === id)!.op;
const ids = (qid: string) => problemOf(qid)!.steps.map((s) => s.id);
const says = (qid: string, id: string) => { const p = problemOf(qid)!; return explainStep(p, p.steps.find((s) => s.id === id)!); };
/** a step whose numbers are fractions: its two inputs and its value, to nine places */
const near = (got: unknown[], want: number[]) => want.every((w, i) => Math.abs(Number(got[i]) - w) < 1e-9);
function records(grade: number) {
  const events: LearningRecord[] = [];
  const ctx = { learnerId: "syn-arith-e", sessionId: "s1", at: "2026-11-30T09:00:00.000Z" };
  events.push(make.enrol(ctx, grade, "2026-27", boardFor("tn", grade)!) as LearningRecord);
  return learnerState("syn-arith-e", events, Date.parse("2026-11-30T09:01:00Z"), { currentSession: "s1" }).records;
}
/** every step of the problem explains itself in one line and says why */
function explained(qid: string) {
  const p = problemOf(qid)!;
  const f = FAMILIES.get(p.family)!;
  for (const s of p.steps) {
    expect(f.explain(s)).toMatch(/\S/);
    expect(f.explain(s)).not.toMatch(/undefined|NaN|\d\.\d{5}/);
    const w = f.stepWhy!(s)!;
    expect(w.length).toBeGreaterThan(0);
    expect(w[0]).toMatch(/\.$/);
  }
}
/** every step that states one of the four operations on two numbers is true */
function honest(qid: string) {
  const F: Record<string, (a: number, b: number) => number> = { multiply: (a, b) => a * b, divide: (a, b) => a / b, add: (a, b) => a + b, subtract: (a, b) => a - b };
  for (const s of problemOf(qid)!.steps) {
    const [a, b] = s.inputs;
    if (F[s.op] && s.inputs.length === 2 && typeof a === "number" && typeof b === "number" && typeof s.value === "number") expect([s.id, Math.abs(F[s.op](a, b) - s.value) < 1e-9]).toEqual([s.id, true]);
  }
}

describe("quadratics and coordinates: the signed arithmetic is its own steps (families.ts)", () => {
  test("disc: b × b is a step before the method's b²", () => {
    const q = "gen:disc:-4,-20";
    // x² − 4x − 20: b × b = (−4) × (−4) = 16; 4ac = 4 × (−20) = −80; 16 − (−80) = 96 > 0: two solutions
    expect(norm(problemOf(q)!.answer)).toBe("2");
    expect(ids(q)).toEqual(["b-times-b", "square", "four-q", "discriminant", "count"]);
    const s = ops(q);
    expect([op(q, "b-times-b"), ...s["b-times-b"]]).toEqual(["multiply", -4, -4, 16, IM]);
    expect(s["four-q"]).toEqual([4, -20, -80, IM]);
    expect(s["discriminant"]).toEqual([16, -80, 96, IA]);
    expect(says(q, "b-times-b")).toBe("b × b = (−4) × (−4) = 16");
    explained(q);
    // x² + 7x + 3: 7 × 7 = 49 is a times-table fact; 4 × 3 = 12; 49 − 12 = 37 > 0
    expect(ops("gen:disc:7,3")["b-times-b"]).toEqual([7, 7, 49, MT]);
    expect(norm(problemOf("gen:disc:7,3")!.answer)).toBe("2");
    expect(auditFamily("disc").operations.filter((o) => o.state === "hidden")).toEqual([]);
  });

  test("cdist: the real differences, then each square as a product", () => {
    const q = "gen:cdist:-5,3,-2,-1";
    // (−5, 3) to (−2, −1): across (−2) − (−5) = 3; up (−1) − 3 = −4 (not 4: that is its size);
    // 3 × 3 = 9; (−4) × (−4) = 16; 9 + 16 = 25; √25 = 5
    expect(norm(problemOf(q)!.answer)).toBe("5");
    expect(ids(q)).toEqual(["across", "up", "across-squared", "up-squared", "squares", "root"]);
    const s = ops(q);
    expect([op(q, "across"), ...s["across"]]).toEqual(["subtract", -2, -5, 3, IA]);
    expect([op(q, "up"), ...s["up"]]).toEqual(["subtract", -1, 3, -4, IA]);
    expect([op(q, "across-squared"), ...s["across-squared"]]).toEqual(["multiply", 3, 3, 9, MT]);
    expect([op(q, "up-squared"), ...s["up-squared"]]).toEqual(["multiply", -4, -4, 16, IM]);
    expect(s["squares"].slice(0, 3)).toEqual([9, 16, 25]);
    expect(says(q, "up")).toBe("Up or down: y₂ − y₁ = −1 − 3 = −4");
    expect(says(q, "up-squared")).toBe("Up or down squared: (−4) × (−4) = 16");
    honest(q);
    explained(q);
    // (0, 0) to (3, 4): 3 − 0 = 3 and 4 − 0 = 4 are not signed arithmetic, so they record none; 9 + 16 = 25; 5
    const t = ops("gen:cdist:0,0,3,4");
    expect(t["across"]).toEqual([3, 0, 3, undefined]);
    expect(t["up"]).toEqual([4, 0, 4, undefined]);
    expect(t["up-squared"]).toEqual([4, 4, 16, MT]);
    // a Class 10 learner's recovery checks integer addition and multiplication as skills the signed problem uses
    const sup = questionSupports(q, records(10));
    expect(sup.find((x) => x.id === IA)?.type).toBe("uses");
    expect(sup.find((x) => x.id === IM)?.type).toBe("uses");
  }, 60_000);

  test("cdist: no step of any question in the pool states a calculation its numbers do not make", () => {
    for (const p of [[-6, -4, -2, -1], [-3, 6, 3, -2], [1, 5, 4, 1], [-6, 6, 6, -3]]) honest(`gen:cdist:${p}`);
    // (−3, 6) to (3, −2): 3 − (−3) = 6; (−2) − 6 = −8; 36 + 64 = 100; 10
    expect(norm(problemOf("gen:cdist:-3,6,3,-2")!.answer)).toBe("10");
    expect(ops("gen:cdist:-3,6,3,-2")["up"]).toEqual([-2, 6, -8, IA]);
    expect(ops("gen:cdist:-3,6,3,-2")["up-squared"]).toEqual([-8, -8, 64, IM]);
    expect(auditFamily("cdist").operations.filter((o) => o.state === "hidden")).toEqual([]);
  });
});

describe("a coefficient from the zeros: the product and the sign reversal are steps (fam/b08, ahzk)", () => {
  test("product of the zeros: k = a × product is the step", () => {
    const q = "gen:ahzk:1,2,-5,1";
    // 2x² + x + k, product of the zeros −5: k/2 = −5, so k = 2 × (−5) = −10
    expect(norm(problemOf(q)!.answer)).toBe("-10");
    expect(ids(q)).toEqual(["product"]);
    expect([op(q, "product"), ...ops(q)["product"]]).toEqual(["multiply", 2, -5, -10, IM]);
    expect(says(q, "product")).toBe("k = 2 × the product of the zeros = 2 × (−5) = −10");
    explained(q);
  });
  test("sum of the zeros: −k = a × sum, then the sign is reversed", () => {
    const q = "gen:ahzk:0,2,3,4";
    // 2x² + kx + 4, sum of the zeros 3: −k/2 = 3, so −k = 2 × 3 = 6 and k = (−1) × 6 = −6
    expect(norm(problemOf(q)!.answer)).toBe("-6");
    expect(ids(q)).toEqual(["sum", "k-sign"]);
    const s = ops(q);
    expect([op(q, "sum"), ...s["sum"]]).toEqual(["multiply", 2, 3, 6, undefined]);
    expect([op(q, "k-sign"), ...s["k-sign"]]).toEqual(["multiply", -1, 6, -6, IM]);
    expect(says(q, "sum")).toBe("Sum of the zeros = −k/2 = 3, so −k = 2 × 3 = 6");
    expect(says(q, "k-sign")).toBe("Change the sign: k = (−1) × 6 = −6");
    explained(q);
    // 3x² + kx + 1, sum −2: −k = 3 × (−2) = −6; k = (−1) × (−6) = 6: two different sign cases of integer multiplication
    const t = ops("gen:ahzk:0,3,-2,1");
    expect(t["sum"]).toEqual([3, -2, -6, IM]);
    expect(t["k-sign"]).toEqual([-1, -6, 6, IM]);
    expect(norm(problemOf("gen:ahzk:0,3,-2,1")!.answer)).toBe("6");
    // x² + kx + 2, sum −3: the number in front of x² is 1, so the one step is the reversal: k = (−1) × (−3) = 3
    expect(ids("gen:ahzk:0,1,-3,2")).toEqual(["sum"]);
    expect(ops("gen:ahzk:0,1,-3,2")["sum"]).toEqual([-1, -3, 3, IM]);
  });
  test("one zero given: the sum of the zeros, then k = (−1) × sum", () => {
    const q = "gen:ahzk:2,3,-4,0";
    // x² + kx − 12 with the zero 3: the other is −12 ÷ 3 = −4; sum 3 + (−4) = −1; k = (−1) × (−1) = 1
    expect(norm(problemOf(q)!.answer)).toBe("1");
    expect(ids(q)).toEqual(["other", "zsum", "k-sign", "substitute"]);
    const s = ops(q);
    expect(s["other"]).toEqual([-12, 3, -4, IM]);
    expect(s["zsum"]).toEqual([3, -4, -1, IA]);
    expect(s["k-sign"]).toEqual([-1, -1, 1, IM]);
    explained(q);
    expect(auditFamily("ahzk").operations.filter((o) => o.state === "hidden")).toEqual([]);
  });
});

describe("grouped statistics: the class width and its half are steps (fam/b14 angstep)", () => {
  test("angstep: the half class width before the class marks", () => {
    const q = "gen:angstep:0,0,0,1";
    // classes 0–5, 5–10, …: width 5 − 0 = 5, half of it 5 ÷ 2 = 2.5 (decimal division); marks 0 + 2.5 = 2.5, 5 + 2.5 = 7.5
    expect(ids(q).slice(0, 4)).toEqual(["x-h", "x-half", "x-x1", "x-x2"]);
    const s = ops(q);
    expect([op(q, "x-h"), ...s["x-h"]]).toEqual(["subtract", 5, 0, 5, undefined]);
    expect([op(q, "x-half"), ...s["x-half"]]).toEqual(["divide", 5, 2, 2.5, DEC_PROD]);
    expect(s["x-x2"]).toEqual([5, 2.5, 7.5, DEC_OPS]);
    // a class mark is written as the question writes it: 12.5, not 25/2
    expect(says(q, "x-half")).toBe("Half-width of a class: 5 ÷ 2 = 2.5");
    expect(says(q, "x-x3")).toBe("Class mark: 10 + 2.5 = 12.5");
    expect(says(q, "x-d1")).toBe("x − a: 2.5 − 12.5 = −10");
    explained(q);
    // step deviation, classes 10–20, …: the width 10 is given; half of it is 10 ÷ 2 = 5 (a times-table fact)
    const t = "gen:angstep:1,1,1,3";
    expect(ids(t).slice(0, 2)).toEqual(["x-half", "x-x1"]);
    expect(ops(t)["x-half"]).toEqual([10, 2, 5, MT]);
    expect(ops(t)["x-x1"].slice(0, 3)).toEqual([10, 5, 15]);
    expect(auditFamily("angstep").operations.filter((o) => o.state === "hidden")).toEqual([]);
  });
});

describe("combined solids: each part and the final sum are steps (fam/b13)", () => {
  test("amcombv: a cone on a hemisphere, both volumes fractions", () => {
    const q = "gen:amcombv:0,1,2,5";
    // r = 3.5 = 7/2, h = 5, π = 22/7.
    // hemisphere 2/3 × 22/7 × 7/2 × 7/2 × 7/2: 22 ÷ 2 = 11, 11 × 7 = 77, 77 × 7 = 539, over 6: 539/6
    // cone 1/3 × 22/7 × 7/2 × 7/2 × 5: 22 ÷ 2 = 11, 11 × 7 = 77, 77 × 5 = 385, over 6: 385/6
    // 539/6 + 385/6 = 924/6 = 154
    expect(norm(problemOf(q)!.answer)).toBe("154");
    // the radius is put in halves first (3.5 × 2 = 7), and each part's rule is said before its numbers are worked
    expect(ids(q)).toEqual(["x-r2", "x-hem-rule", "x-hem-c1", "x-hem-m1", "x-hem-m2", "hem", "x-cone-rule", "x-cone-c1", "x-cone-m1", "x-cone-m2", "cone", "total"]);
    expect(ops(q)["x-r2"]).toEqual([3.5, 2, 7, DEC_PROD]);
    expect(says(q, "x-hem-rule")).toBe("The rule for this part: Hemisphere 2/3 πr³");
    const s = ops(q);
    expect(s["x-hem-c1"]).toEqual([22, 2, 11, MT]);
    expect(s["x-hem-m2"]).toEqual([77, 7, 539, MMUL]);
    expect(s["x-cone-m2"]).toEqual([77, 5, 385, MMUL]);
    expect(op(q, "total")).toBe("add");
    expect(near(s["total"], [539 / 6, 385 / 6, 154])).toBe(true);
    // same-operation@1: two sixths, the same bottom: adding like fractions (fraction-add-like), not a common denominator to find
    expect(s["total"][3]).toBe("MATH.number.fraction-add-like");
    // the learner still reads fractions, not 89.8333…
    expect(says(q, "total")).toBe("Total volume: 539/6 + 385/6 = 154");
    explained(q);
    expect(questionSupports(q, records(10)).find((x) => x.id === "MATH.number.fraction-add-like")?.type).toBe("uses");
  }, 60_000);
  test("amcombv: a part that ends in a decimal is divided out; a capsule's ends are a step of their own", () => {
    const q = "gen:amcombv:3,3,20,2";
    // r = 10.5 = 21/2, H = 20. Cylinder 22/7 × 21/2 × 21/2 × 20 = 22 × 3 × 21 × 5 = 6930.
    // Hemisphere 2/3 × 22/7 × (21/2)³ = (2 × 22 × 9261)/(3 × 7 × 8) = 407484/168 = 4851/2 = 2425.5. Total 9355.5
    expect(norm(problemOf(q)!.answer)).toBe("9355.5");
    const s = ops(q);
    expect(s["x-r2"]).toEqual([10.5, 2, 21, DEC_PROD]);
    expect(s["x-hem-e"]).toEqual([4851, 2, 2425.5, DEC_PROD]);
    expect(s["total"]).toEqual([6930, 2425.5, 9355.5, DEC_OPS]);
    expect(says(q, "x-r2")).toBe("The radius in halves: 10.5 × 2 = 21");
    expect(says(q, "total")).toBe("Total volume: 6930 + 2425.5 = 9355.5");
    honest(q);
    explained(q);
    // capsule, r = 7, length 9: cylinder 22/7 × 49 × 9 = 1386; the two ends are one sphere, 4/3 × 22/7 × 343 = 4312/3;
    // 1386 + 4312/3 = 4158/3 + 4312/3 = 8470/3
    const c = "gen:amcombv:2,2,9,2";
    expect(norm(problemOf(c)!.answer)).toBe("8470/3");
    expect(ids(c)).toEqual(["x-cyl-rule", "x-cyl-m1", "x-cyl-m2", "cyl", "x-sphere-rule", "x-sphere-m1", "x-sphere-m2", "x-sphere-m3", "sphere", "total"]);
    expect(ops(c)["x-cyl-m2"]).toEqual([154, 9, 1386, MMUL]);
    expect(ops(c)["x-sphere-m3"]).toEqual([616, 7, 4312, MMUL]);
    expect(near(ops(c)["total"], [1386, 4312 / 3, 8470 / 3])).toBe(true);
    expect(says(c, "total")).toBe("Total volume: 1386 + 4312/3 = 8470/3");
    explained(c);
    expect(auditFamily("amcombv").operations.filter((o) => o.state === "hidden")).toEqual([]);
  });
  test("amcombs: π = 3.14 is a decimal product; three parts are added two at a time", () => {
    const q = "gen:amcombs:0,0,1,0,3";
    // cone r = 3, h = 4 on a hemisphere, π = 3.14. Slant height: 3 × 3 = 9, 4 × 4 = 16, 9 + 16 = 25, √25 = 5.
    // πrl = 3.14 × (3 × 5) = 3.14 × 15 = 47.1; 2πr² = 3.14 × (2 × 3 × 3) = 3.14 × 18 = 56.52; 47.1 + 56.52 = 103.62
    expect(norm(problemOf(q)!.answer)).toBe("103.62");
    expect(ids(q)).toEqual(["x-cone-rule", "x-slant-r", "x-slant-h", "x-slant-sum", "x-slant", "x-cone-m1", "x-cone-pi", "cone", "x-hem-rule", "x-hem-m1", "x-hem-m2", "x-hem-pi", "hem", "total"]);
    const s = ops(q);
    expect(s["x-slant-r"]).toEqual([3, 3, 9, MT]);
    expect(s["x-slant-h"]).toEqual([4, 4, 16, MT]);
    expect(s["x-slant-sum"].slice(0, 3)).toEqual([9, 16, 25]);
    expect([op(q, "x-slant"), s["x-slant"][0], s["x-slant"][2]]).toEqual(["root", 25, 5]);
    expect(says(q, "x-slant")).toBe("Slant height: √25 = 5");
    expect(s["x-cone-m1"]).toEqual([3, 5, 15, MT]);
    expect(s["x-cone-pi"]).toEqual([3.14, 15, 47.1, DEC_PROD]);
    expect(s["x-hem-m2"]).toEqual([6, 3, 18, MT]);
    expect(s["x-hem-pi"]).toEqual([3.14, 18, 56.52, DEC_PROD]);
    expect(s["total"]).toEqual([47.1, 56.52, 103.62, DEC_OPS]);
    expect(says(q, "x-hem-pi")).toBe("Hemisphere, × π: 3.14 × 18 = 56.52");
    explained(q);
    // cylinder r = 7, H = 9 with a cone (h = 24, slant 25) on top, π = 22/7: base 22 × 7 = 154; side 2 × 22 × 9 = 396;
    // slant 7 × 7 = 49, 24 × 24 = 576, 49 + 576 = 625, √625 = 25; cone 22 × 25 = 550; 154 + 396 = 550 (a carry);
    // 550 + 550 = 1100 (a carry)
    const t = "gen:amcombs:1,3,1,0,9";
    expect(norm(problemOf(t)!.answer)).toBe("1100");
    expect(ops(t)["x-slant-h"]).toEqual([24, 24, 576, MMUL]);
    expect(ops(t)["x-slant-sum"]).toEqual([49, 576, 625, MDAS]);
    expect(ops(t)["x-slant"][2]).toBe(25);
    // a capsule, r = 3.5, length 4: side 2 × 22/7 × 7/2 × 4 = 88; two hemispheres 2 × 2 = 4, 4 × 22/7 × 7/2 × 7/2 = 154; 242
    const c = "gen:amcombs:2,0,1,0,4";
    expect(norm(problemOf(c)!.answer)).toBe("242");
    expect(ops(c)["x-r2"]).toEqual([3.5, 2, 7, DEC_PROD]);
    expect(ops(c)["x-hem-both"]).toEqual([2, 2, 4, MT]);
    expect(ops(c)["total"]).toEqual([88, 154, 242, MDAS]);
    explained(c);
    expect(ids(t).slice(-2)).toEqual(["x-sum", "total"]);
    expect(ops(t)["x-base-m1"]).toEqual([22, 7, 154, MMUL]);
    expect(ops(t)["x-side-m2"]).toEqual([44, 9, 396, MMUL]);
    expect(ops(t)["x-cone-m1"]).toEqual([22, 25, 550, MMUL]);
    expect(ops(t)["x-sum"]).toEqual([154, 396, 550, MDAS]);
    expect(ops(t)["total"]).toEqual([550, 550, 1100, MDAS]);
    explained(t);
    expect(auditFamily("amcombs").operations.filter((o) => o.state === "hidden")).toEqual([]);
  });
  test("amcube: the sum, and the difference for a hollow, with a fraction part", () => {
    // cube of edge 7 (343) with a hemisphere of radius 3.5 on top: 343 + 539/6 = 2058/6 + 539/6 = 2597/6
    const q = "gen:amcube:0,1,7,1,0";
    expect(norm(problemOf(q)!.answer)).toBe("2597/6");
    expect(op(q, "total")).toBe("add");
    expect(near(ops(q)["total"], [343, 539 / 6, 2597 / 6])).toBe(true);
    expect(ops(q)["total"][3]).toBe(FR_ADD);
    expect(says(q, "total")).toBe("Total: 343 + 539/6 = 2597/6");
    // the same hemisphere scooped out: 343 − 539/6 = 2058/6 − 539/6 = 1519/6
    const h = "gen:amcube:2,1,7,1,0";
    expect(norm(problemOf(h)!.answer)).toBe("1519/6");
    expect(op(h, "total")).toBe("subtract");
    expect(near(ops(h)["total"], [343, 539 / 6, 1519 / 6])).toBe(true);
    expect(says(h, "total")).toBe("Total: 343 − 539/6 = 1519/6");
    // surface of the first solid: 6 × 49 = 294; the gain πr² = 22/7 × 7/2 × 7/2: 22 ÷ 2 = 11, 11 × 7 = 77, 77 ÷ 2 = 38.5;
    // 294 + 38.5 = 332.5
    const a = "gen:amcube:0,0,7,1,0";
    expect(norm(problemOf(a)!.answer)).toBe("332.5");
    expect(ops(a)["x-part-e"]).toEqual([77, 2, 38.5, DEC_PROD]);
    expect(ops(a)["total"]).toEqual([294, 38.5, 332.5, DEC_OPS]);
    for (const x of [q, h, a]) { honest(x); explained(x); }
    expect(auditFamily("amcube").operations.filter((o) => o.state === "hidden")).toEqual([]);
  });
  test("ammodel: a tank, cylinder plus dome", () => {
    const q = "gen:ammodel:2,2,6,0";
    // r = 7, H = 6: cylinder 22/7 × 49 × 6 = 924; dome 2/3 × 22/7 × 343 = 2156/3; 924 + 2156/3 = 2772/3 + 2156/3 = 4928/3
    expect(norm(problemOf(q)!.answer)).toBe("4928/3");
    expect(op(q, "total")).toBe("add");
    expect(near(ops(q)["total"], [924, 2156 / 3, 4928 / 3])).toBe(true);
    expect(ops(q)["total"][3]).toBe(FR_ADD);
    expect(says(q, "total")).toBe("Total: 924 + 2156/3 = 4928/3");
    explained(q);
    expect(auditFamily("ammodel").operations.filter((o) => o.state === "hidden")).toEqual([]);
  });
  test("amrecast: the rod's length is the division of the two numbers worked out, in lowest terms", () => {
    const q = "gen:amrecast:1,4,2,1,1";
    // sphere r = 4 into a rod r = 2: π × 2² × L = 4/3 π × 4³, L = (4 × 64)/(3 × 4) = 256/12; ÷ 4 top and bottom: 64/3
    expect(norm(problemOf(q)!.answer)).toBe("64/3");
    expect(ids(q)).toEqual(["equal", "x-a2", "x-a3", "x-top", "x-rod", "x-bot", "x-ltop", "x-lbot", "length"]);
    const s = ops(q);
    expect(s["x-top"]).toEqual([4, 64, 256, MMUL]);
    expect(s["x-rod"]).toEqual([2, 2, 4, MT]);
    expect(s["x-bot"]).toEqual([3, 4, 12, MT]);
    expect(s["x-ltop"]).toEqual([256, 4, 64, LDIV]);
    expect(s["x-lbot"]).toEqual([12, 4, 3, MT]);
    expect(op(q, "length")).toBe("divide");
    expect(near(s["length"], [256, 12, 64 / 3])).toBe(true);
    expect(s["length"][3]).toBe(FR_MUL);
    expect(says(q, "length")).toBe("Length: 256 ÷ 12 = 64/3");
    explained(q);
    // sphere r = 6 into a rod r = 4: 4 × 216 = 864; 864 ÷ 3 = 288; 4 × 4 = 16; 288 ÷ 16 = 18, the method's own step
    const t = "gen:amrecast:1,6,4,1,1";
    expect(norm(problemOf(t)!.answer)).toBe("18");
    expect(ids(t)).toEqual(["equal", "x-a2", "x-a3", "x-top", "x-third", "x-rod", "length"]);
    expect(ops(t)["x-third"]).toEqual([864, 3, 288, LDIV]);
    expect(ops(t)["length"]).toEqual([288, 16, 18, LDIV]);
    expect(says(t, "length")).toBe("Length: 288 ÷ 16 = 18");
  });
});

describe("arithmetic progressions: differences, the last term and the sum are steps (fam/b21)", () => {
  test("auapis: each difference is its own subtraction", () => {
    const q = "gen:auapis:13,-2,2,2";
    // 13, 11, 10, 10, 11: 11 − 13 = −2, 10 − 11 = −1, 10 − 10 = 0, 11 − 10 = 1: not all the same, so not an AP
    expect(problemOf(q)!.prompt).toContain("13, 11, 10, 10, 11");
    expect(ids(q)).toEqual(["diff1", "diff2", "diff3", "diff4", "diffs", "decide"]);
    const s = ops(q);
    expect([op(q, "diff1"), ...s["diff1"]]).toEqual(["subtract", 11, 13, -2, IA]);
    expect(s["diff2"]).toEqual([10, 11, -1, IA]);
    expect(s["diff3"]).toEqual([10, 10, 0, undefined]);
    expect(s["diff4"]).toEqual([11, 10, 1, undefined]);
    expect(says(q, "diff1")).toBe("2nd term − 1st term: 11 − 13 = −2");
    explained(q);
    // −6, −5, −3, 0, 4: −5 − (−6) = 1, −3 − (−5) = 2, 0 − (−3) = 3 (each takes away a negative), 4 − 0 = 4
    const t = ops("gen:auapis:-6,1,2,2");
    expect(t["diff1"]).toEqual([-5, -6, 1, IA]);
    expect(t["diff2"]).toEqual([-3, -5, 2, IA]);
    expect(t["diff3"]).toEqual([0, -3, 3, IA]);
    expect(auditFamily("auapis").operations.filter((o) => o.state === "hidden")).toEqual([]);
  });
  test("auapln: the common difference and c = a − d (negative when the first term is smaller)", () => {
    const q = "gen:auapln:0,2,6";
    // AP 2, 8, 14, 20: d = 8 − 2 = 6 = m; c = 2 − 6 = −4
    expect(norm(problemOf(q)!.answer)).toBe("(6,-4)");
    expect(ids(q)).toEqual(["common-difference", "slope", "c-value", "intercept"]);
    const s = ops(q);
    expect(s["common-difference"]).toEqual([8, 2, 6, undefined]);
    expect([op(q, "c-value"), ...s["c-value"]]).toEqual(["subtract", 2, 6, -4, IA]);
    explained(q);
    // the line y = 6x − 4: d = 6, a = 6 + (−4) = 2
    const t = "gen:auapln:1,2,6";
    expect(norm(problemOf(t)!.answer)).toBe("(2,6)");
    expect([op(t, "first-term"), ...ops(t)["first-term"]]).toEqual(["add", 6, -4, 2, IA]);
    explained(t);
    expect(auditFamily("auapln").operations.filter((o) => o.state === "hidden")).toEqual([]);
  });
  test("auaps: d, the last term and the sum, one operation at a time", () => {
    const q = "gen:auaps:7,-1,5";
    // 7, 6, 5, 4, 3: d = 6 − 7 = −1; 5 − 1 = 4 steps; 4 × (−1) = −4; l = 7 + (−4) = 3;
    // 7 + 3 = 10; 5 × 10 = 50; 50 ÷ 2 = 25 (and 7 + 6 + 5 + 4 + 3 = 25)
    expect(norm(problemOf(q)!.answer)).toBe("25");
    expect(ids(q)).toEqual(["difference", "steps", "jump", "last-term", "last", "ends", "n-times", "half", "sum"]);
    const s = ops(q);
    expect(s["difference"]).toEqual([6, 7, -1, IA]);
    expect(s["steps"].slice(0, 3)).toEqual([5, 1, 4]);
    expect(s["jump"]).toEqual([4, -1, -4, IM]);
    expect(s["last-term"]).toEqual([7, -4, 3, IA]);
    expect(s["ends"].slice(0, 3)).toEqual([7, 3, 10]);
    expect(s["n-times"]).toEqual([5, 10, 50, MT]);
    expect(s["half"]).toEqual([50, 2, 25, LDIV]);
    explained(q);
    // 12, 17, 22, …, 10 terms: d = 5; 9 × 5 = 45; l = 57; 12 + 57 = 69; 10 × 69 = 690; 690 ÷ 2 = 345
    const t = ops("gen:auaps:12,5,10");
    expect(norm(problemOf("gen:auaps:12,5,10")!.answer)).toBe("345");
    expect(t["jump"]).toEqual([9, 5, 45, MT]);
    expect(t["last-term"].slice(0, 3)).toEqual([12, 45, 57]);
    expect(t["n-times"]).toEqual([10, 69, 690, MMUL]);
    expect(t["half"]).toEqual([690, 2, 345, LDIV]);
    const sup = questionSupports(q, records(10));
    expect(sup.find((x) => x.id === IM)?.type).toBe("uses");
    expect(sup.find((x) => x.id === IA)?.type).toBe("uses");
    expect(auditFamily("auaps").operations.filter((o) => o.state === "hidden")).toEqual([]);
  }, 60_000);
});

describe("zeros by factorising: each bracket set to 0 is worked as steps (fam/b10, ajzero)", () => {
  test("the number crosses with its sign changed, then is divided by the number in front of x", () => {
    const q = "gen:ajzero:1,-7,3,8";
    // (x − 7)(3x + 8): x − 7 = 0 gives x = (−1) × (−7) = 7; 3x + 8 = 0 gives 3x = (−1) × 8 = −8, x = −8 ÷ 3 = −8/3
    expect(norm(problemOf(q)!.answer)).toBe("-8/3,7");
    expect(ids(q)).toEqual(["factor", "move1", "move2", "zero2", "zeros"]);
    const s = ops(q);
    expect([op(q, "move1"), ...s["move1"]]).toEqual(["multiply", -1, -7, 7, IM]);
    expect(s["move2"]).toEqual([-1, 8, -8, IM]);
    expect(op(q, "zero2")).toBe("divide");
    expect(near(s["zero2"], [-8, 3, -8 / 3])).toBe(true);
    expect(s["zero2"][3]).toBe(IM);
    expect(says(q, "zero2")).toBe("The second bracket: divide by the number in front of x: −8 ÷ 3 = −8/3");
    explained(q);
    // (x − 9)(x − 5): 9 and 5, each one change of sign; nothing to divide by
    expect(ids("gen:ajzero:1,-9,1,-5")).toEqual(["factor", "move1", "move2", "zeros"]);
    expect(ops("gen:ajzero:1,-9,1,-5")["move2"]).toEqual([-1, -5, 5, IM]);
    expect(auditFamily("ajzero").operations.filter((o) => o.state === "hidden")).toEqual([]);
  });
});
