/**
 * exposed@4 (1 Dec 2026): the next Class 10 families of the work list (the retired hidden-arithmetic audit) show their verified
 * hidden calculations as steps with two numbers in and one number out, so recovery can find the arithmetic slip under a wrong
 * answer. Independent acceptance tests: every expected value below is worked out by hand in the comments, never read from the
 * family's own solver.
 */
import { describe, expect, test } from "bun:test";
import { checkFamily, SAMPLE } from "./step-model-audit.ts";
import { FAMILIES, explainStep, problemOf, type Step } from "./families.ts";
// the step model (step-model.ts) is the one check of a family's steps: none wrong, opaque or of the wrong arity
const stepsHold = (f: string) => expect([f, checkFamily(f, SAMPLE).counts]).toEqual([f, {}]);

const N = "MATH.number.";
const IM = `${N}integer-multiply`, IA = `${N}integer-add`, LDIV = `${N}long-division`, DEC_PROD = `${N}decimal-product`, FR_MUL = `${N}fraction-multiply`;
const norm = (v: unknown) => String(v).replace(/−/g, "-").replace(/\s+/g, "");
/** the steps of a problem by id: [first input, second input, value, uses or, for an arithmetic step, its competency] */
function ops(qid: string): Record<string, [unknown, unknown, unknown, string | undefined]> {
  const p = problemOf(qid)!;
  return Object.fromEntries(p.steps.map((s) => [s.id, [s.inputs[0], s.inputs[1], s.value, (s as Step & { uses?: string }).uses ?? (s.competency.startsWith(N) ? s.competency : undefined)]]));
}
const op = (qid: string, id: string) => problemOf(qid)!.steps.find((s) => s.id === id)!.op;
const ids = (qid: string) => problemOf(qid)!.steps.map((s) => s.id);
const says = (qid: string, id: string) => { const p = problemOf(qid)!; return explainStep(p, p.steps.find((s) => s.id === id)!); };
const bug = (qid: string, id: string) => problemOf(qid)!.bugs.find((b) => b.id === id);
/** a fraction's value to nine places */
const near = (got: unknown, want: number) => Math.abs(Number(got) - want) < 1e-9;
/** every step of the problem explains itself in one line and says why */
function explained(qid: string) {
  const p = problemOf(qid)!;
  const f = FAMILIES.get(p.family)!;
  for (const s of p.steps) {
    expect(f.explain(s)).toMatch(/\S/);
    expect(f.explain(s)).not.toMatch(/undefined|NaN|\d\.\d{5}/);
    const w = f.stepWhy!(s)!;
    expect([s.id, w.length > 0]).toEqual([s.id, true]);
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

describe("signed arithmetic: the last division and the sign rules are their own steps", () => {
  test("almeth: x = r ÷ k after the method's equation; both divisions of cross-multiplication", () => {
    // 3x + y = −15 and 4x − 3y = −20 by substitution: y = −15 − 3x; 4x − 3(−15 − 3x) = −20; 4x + 45 + 9x = −20; 13x = −65;
    // x = (−65) ÷ 13 = −5 (then y = −15 + 15 = 0)
    const q = "gen:almeth:0,3,1,4,-3,-5,0";
    expect(ids(q)).toEqual(["method", "x-value", "solve"]);
    expect(problemOf(q)!.steps[0].value).toBe("13x = −65");
    expect([op(q, "x-value"), ...ops(q)["x-value"]]).toEqual(["divide", -65, 13, -5, IM]);
    expect(says(q, "x-value")).toBe("x = −65 ÷ 13 = −5");
    explained(q);
    honest(q);
    // 3x − 2y + 9 = 0 and 4x − 3y + 13 = 0: b₁c₂ − b₂c₁ = (−2)(13) − (−3)(9) = −26 + 27 = 1; c₁a₂ − c₂a₁ = 9 × 4 − 13 × 3 = −3;
    // a₁b₂ − a₂b₁ = 3(−3) − 4(−2) = −1. x = 1 ÷ (−1) = −1, y = (−3) ÷ (−1) = 3
    const c = "gen:almeth:2,3,-2,4,-3,-1,3";
    expect(ids(c)).toEqual(["method", "x-value", "y-value", "solve"]);
    expect(ops(c)["x-value"]).toEqual([1, -1, -1, IM]);
    expect(ops(c)["y-value"]).toEqual([-3, -1, 3, IM]);
    expect(says(c, "y-value")).toBe("y = −3 ÷ (−1) = 3");
    explained(c);
    // 4x + y = 23 (× 3) and 2x + 3y = 19: 12x + 3y = 69, take away: 10x = 50, x = 50 ÷ 10 = 5 (a times-table fact)
    expect(ops("gen:almeth:1,4,1,2,3,5,3")["x-value"]).toEqual([50, 10, 5, undefined]);
    stepsHold("almeth");
  });

  test("aodk: the condition writes (−b)², b × b is the step after it; b² ÷ 4a is worked before it is cut down", () => {
    // 5x² − 16x + k = 0, equal roots: (−16)² − 4 × 5 × k = 0; (−16) × (−16) = 256; 4 × 5 = 20; k = 256 ÷ 20 = 64/5;
    // the biggest number dividing 256 and 20 is 4: 256 ÷ 4 = 64, 20 ÷ 4 = 5
    const q = "gen:aodk:1,5,16";
    expect(norm(problemOf(q)!.answer)).toBe("64/5");
    expect(ids(q)).toEqual(["rule", "disc", "b-squared", "four-a", "k-value", "k-hcf", "k-top", "k-bottom", "solve"]);
    expect(problemOf(q)!.steps[1].value).toBe("(−16)² − 20k = 0");
    const s = ops(q);
    expect(s["b-squared"]).toEqual([-16, -16, 256, IM]);
    expect(s["k-value"]).toEqual([256, 20, 12.8, DEC_PROD]);
    expect(s["k-hcf"].slice(0, 3)).toEqual([256, 20, 4]);
    expect(s["k-top"]).toEqual([256, 4, 64, LDIV]);
    expect(s["k-bottom"]).toEqual([20, 4, 5, undefined]);
    expect(says(q, "k-value")).toBe("k = b² ÷ 4a: 256 ÷ 20 = 64/5");
    explained(q);
    honest(q);
    // the sign slip in b × b: −256 − 20k = 0 gives k = −256/20 = −64/5 (16 is past the integer-multiplication questions: no probe)
    expect([near(bug(q, "b-squared-sign")!.predict, -12.8), bug(q, "b-squared-sign")!.kind, bug(q, "b-squared-sign")!.probe]).toEqual([true, "prerequisite", undefined]);
    // 3x² − 2x + k = 0: (−2) × (−2) = 4, 4 × 3 = 12, k = 4 ÷ 12 = 1/3; the slip gives −4 − 12k = 0, k = −1/3, checked with (−2) × (−2)
    const t = "gen:aodk:1,3,2";
    expect(ops(t)["b-squared"]).toEqual([-2, -2, 4, IM]);
    expect(ops(t)["k-value"].slice(0, 2)).toEqual([4, 12]);
    expect([near(ops(t)["k-value"][2], 1 / 3), ops(t)["k-value"][3]]).toEqual([true, FR_MUL]);
    expect([near(bug(t, "b-squared-sign")!.predict, -1 / 3), bug(t, "b-squared-sign")!.probe]).toEqual([true, "gen:ajimul:-2,-2"]);
    expect(norm(problemOf("gen:ajimul:-2,-2")!.answer)).toBe("4");
    // 4x² − kx + 16 = 0 (k is the x coefficient): k² − 4 × 4 × 16 = 0, no b × b to work, and no sign slip to predict
    expect(ids("gen:aodk:0,4,16")).toEqual(["rule", "disc", "four-a", "four-ac", "solve"]);
    expect(bug("gen:aodk:0,4,16", "b-squared-sign")).toBeUndefined();
    stepsHold("aodk");
  });

  test("alsump: a and b read from the series, then a × a, b × b, 2 × a × b before the general term", () => {
    // 1² + 3² + 5² + …: the numbers squared go up by 3 − 1 = 2 = a; the first is a + b, so b = 1 − 2 = −1. (2k − 1)² =
    // 4k² − 4k + 1: 2 × 2 = 4, (−1) × (−1) = 1, 2 × 2 = 4, 4 × (−1) = −4. Σk² = 55, Σk = 15 for n = 5: 4 × 55 − 4 × 15 + 5 = 165
    // (1 + 9 + 25 + 49 + 81 = 165)
    const q = "gen:alsump:1,5,2,-1";
    expect(norm(problemOf(q)!.answer)).toBe("165");
    expect(ids(q).slice(0, 7)).toEqual(["find-a", "find-b", "a-squared", "b-squared", "two-a", "two-ab", "general"]);
    const s = ops(q);
    expect(s["find-a"]).toEqual([3, 1, 2, undefined]);
    expect(s["find-b"]).toEqual([1, 2, -1, IA]);
    expect(s["a-squared"]).toEqual([2, 2, 4, undefined]);
    expect(s["b-squared"]).toEqual([-1, -1, 1, IM]);
    expect(s["two-ab"]).toEqual([4, -1, -4, IM]);
    expect(problemOf(q)!.steps[6].value).toBe("4k² − 4k + 1");
    expect(says(q, "b-squared")).toBe("Square the constant b: −1 × (−1) = 1");
    explained(q);
    honest(q);
    // Σ k(k + a) has no square to expand: no new steps
    expect(ids("gen:alsump:0,5,2,0")[0]).toBe("general");
    stepsHold("alsump");
  });

  test("alquad: the shoelace sum one product, difference and running total at a time", () => {
    // A(−1, −2), B(3, −3), C(4, 4), D(−2, 4): (−1)(−3) = 3, 3 × (−2) = −6, 3 − (−6) = 9; 3 × 4 = 12, 4 × (−3) = −12, 12 − (−12) = 24;
    // 4 × 4 = 16, (−2) × 4 = −8, 16 − (−8) = 24; (−2)(−2) = 4, (−1) × 4 = −4, 4 − (−4) = 8. 9 + 24 = 33, + 24 = 57, + 8 = 65;
    // area = 65 ÷ 2 = 32.5
    const q = "gen:alquad:1,2,3,3,4,4,2,4";
    expect(norm(problemOf(q)!.answer)).toBe("32.5");
    const s = ops(q);
    expect(s["down1"]).toEqual([-1, -3, 3, IM]);
    expect(s["up1"]).toEqual([3, -2, -6, IM]);
    expect(s["term1"]).toEqual([3, -6, 9, IA]);
    expect(s["term2"]).toEqual([12, -12, 24, IA]);
    expect(s["up3"]).toEqual([-2, 4, -8, IM]);
    expect(s["down4"]).toEqual([-2, -2, 4, IM]);
    expect(s["term4"]).toEqual([4, -4, 8, IA]);
    expect([s["total2"][2], s["total3"][2], s["total4"][2]]).toEqual([33, 57, 65]);
    expect(ids(q).slice(-2)).toEqual(["sum", "half"]);
    expect(problemOf(q)!.steps.at(-2)!.inputs).toEqual([-1, -2, 3, -3, 4, 4, -2, 4]);
    expect(says(q, "up1")).toBe("x₂ × y₁: 3 × (−2) = −6");
    explained(q);
    honest(q);
    stepsHold("alquad");
  });

  test("auqsplit: what each pair takes out, then each bracket set to 0", () => {
    // 6x² − 19x + 15: a × c = 90, the two numbers −10 and −9. 6x² − 10x − 9x + 15: the first pair's common factor is 2 (2x):
    // 6 ÷ 2 = 3, (−10) ÷ 2 = −5, so 2x(3x − 5); the second pair gives the same bracket: (−9) ÷ 3 = −3, so −3(3x − 5).
    // (2x − 3)(3x − 5) = 0: (−1) × (−3) = 3, 3 ÷ 2 = 3/2; (−1) × (−5) = 5, 5 ÷ 3 = 5/3
    const q = "gen:auqsplit:2,-3,3,-5";
    expect(norm(problemOf(q)!.answer)).toBe("3/2,5/3");
    expect(ids(q)).toEqual(["a-times-c", "product", "check-product", "check-sum", "first-factor", "bracket-x", "bracket-number", "second-factor", "factor", "move1", "zero1", "move2", "zero2", "roots"]);
    const s = ops(q);
    expect(s["first-factor"].slice(0, 3)).toEqual([6, -10, 2]);
    expect(s["bracket-x"]).toEqual([6, 2, 3, `${N}multiplication-tables`]);
    expect(s["bracket-number"]).toEqual([-10, 2, -5, IM]);
    expect(s["second-factor"]).toEqual([-9, 3, -3, IM]);
    expect(s["move1"]).toEqual([-1, -3, 3, IM]);
    expect(s["zero1"]).toEqual([3, 2, 1.5, DEC_PROD]);
    expect(s["move2"]).toEqual([-1, -5, 5, IM]);
    expect(s["zero2"].slice(0, 2)).toEqual([5, 3]);
    expect([near(s["zero2"][2], 5 / 3), s["zero2"][3]]).toEqual([true, FR_MUL]);
    explained(q);
    honest(q);
    // the sign slip in (−9) ÷ 3: +3 outside the bracket gives (2x + 3)(3x − 5), roots −3/2 and 5/3
    const b = bug(q, "group-sign")!;
    expect([b.kind, b.competency, near((b.predict as number[])[0], -1.5), near((b.predict as number[])[1], 5 / 3)]).toEqual(["prerequisite", IM, true, true]);
    // 2x² − 15x − 27 = (x − 9)(2x + 3): x(2x + 3) needs no division; −18x − 27 = −9(2x + 3): (−18) ÷ 2 = −9. x − 9 = 0: (−1) × (−9) = 9
    // (no division by 1); 2x + 3 = 0: (−1) × 3 = −3, (−3) ÷ 2 = −3/2
    const t = "gen:auqsplit:1,-9,2,3";
    expect(ids(t)).toEqual(["a-times-c", "product", "check-product", "check-sum", "second-factor", "factor", "move1", "move2", "zero2", "roots"]);
    expect(ops(t)["second-factor"]).toEqual([-18, 2, -9, IM]);
    expect(ops(t)["move1"]).toEqual([-1, -9, 9, IM]);
    expect(ops(t)["zero2"]).toEqual([-3, 2, -1.5, IM]);
    stepsHold("auqsplit");
  });
});

const MDAS = `${N}multi-digit-add-subtract`, MMUL = `${N}multi-multiplication`, DEC_OPS = `${N}decimal-operations`, FR_ADD = `${N}fraction-add`;

describe("multi-digit and decimal work: sums, differences and divisions on numbers", () => {
  test("aqogive: the class width from its limits; the operations the sample used to miss are still seen (census)", () => {
    // frequencies 3, 12, 9, 5, 11 in classes of 20 from 0: n = 40, 3n/4 = 40 × 0.75 = 30; running totals 15, 24, 29, 40; 30 is in
    // 80–100: 30 − 29 = 1 into it; width 100 − 80 = 20; 1 × 20 = 20; 20 ÷ 11 = 20/11; Q3 = 80 + 20/11 = 900/11
    const q = "gen:aqogive:2,0,10,3";
    expect((problemOf(q) as unknown as { figure: { rows: unknown[] } }).figure.rows).toEqual([["0 – 20", 3], ["20 – 40", 12], ["40 – 60", 9], ["60 – 80", 5], ["80 – 100", 11]]);
    expect(norm(problemOf(q)!.answer)).toBe("900/11");
    const s = ops(q);
    expect(s["q3-into"]).toEqual([30, 29, 1, MDAS]);
    expect([op(q, "q3-h"), ...s["q3-h"]]).toEqual(["subtract", 100, 80, 20, MDAS]);
    expect(ids(q).indexOf("q3-h")).toBe(ids(q).indexOf("q3-width") - 1);
    expect(says(q, "q3-h")).toBe("The class width (upper limit − lower limit): 100 − 80 = 20");
    explained(q);
    honest(q);
    stepsHold("aqogive");
  });

  test("amsimang: 180° take away one known angle, then the other", () => {
    // ∠A = 30°, ∠B = 55°: 180 − 30 = 150, 150 − 55 = 95 (borrow from the tens)
    const q = "gen:amsimang:0,30,55";
    expect(norm(problemOf(q)!.answer)).toBe("95");
    expect(ids(q)).toEqual(["match", "x-rest", "x-third", "angle"]);
    expect(ops(q)["x-rest"]).toEqual([180, 30, 150, undefined]);
    expect(ops(q)["x-third"]).toEqual([150, 55, 95, MDAS]);
    explained(q);
    // ∠P = 30°, ∠R = 180 − 30 − 55 = 95°: ∠Q = 180 − 30 − 95 = 55
    expect(ops("gen:amsimang:2,30,55")["x-third"]).toEqual([150, 95, 55, MDAS]);
    stepsHold("amsimang");
  });

  test("amtang: subtract the two right angles and ∠APB, including when the answer is 90°", () => {
    // ∠APB = 34°: 360 − 90 = 270, 270 − 90 = 180, 180 − 34 = 146 (each borrows)
    const q = "gen:amtang:17,0";
    expect(norm(problemOf(q)!.answer)).toBe("146");
    const expectedOrder = ["right", "right-total", "after-right", "x-q1", "x-q2", "x-q3", "quad"];
    expect(ids(q)).toEqual(expectedOrder);
    expect(op(q, "right-total")).toBe("add");
    expect(op(q, "after-right")).toBe("subtract");
    expect(op(q, "quad")).toBe("subtract");
    expect([ops(q)["right-total"], ops(q)["after-right"], ops(q)["quad"]]).toEqual([[90, 90, 180, MDAS], [360, 180, 180, MDAS], [180, 34, 146, MDAS]]);
    expect([ops(q)["x-q1"], ops(q)["x-q2"], ops(q)["x-q3"]]).toEqual([[360, 90, 270, MDAS], [270, 90, 180, MDAS], [180, 34, 146, MDAS]]);
    explained(q);
    // ∠APB = 90°: ∠AOB = 90° too. "Take 90 from 360" names 90, but a two-figure answer gives nothing away (cue-guard@2), so the
    // steps stay: 360 − 90 = 270, 270 − 90 = 180, 180 − 90 = 90
    expect(ids("gen:amtang:45,0")).toEqual(expectedOrder);
    expect(ops("gen:amtang:45,0")["x-q3"]).toEqual([180, 90, 90, MDAS]);
    stepsHold("amtang");
  });

  test("amtquad: the perimeter two sides at a time, half of it, then s − BC; AB + CD for a quadrilateral", () => {
    // 17 + 19 = 36, 36 + 18 = 54, 54 ÷ 2 = 27, 27 − 19 = 8
    const q = "gen:amtquad:1,17,19,18";
    expect(norm(problemOf(q)!.answer)).toBe("8");
    expect(ids(q)).toEqual(["x-p1", "x-p2", "s", "af"]);
    const s = ops(q);
    expect(s["x-p1"]).toEqual([17, 19, 36, MDAS]);
    expect(s["x-p2"]).toEqual([36, 18, 54, MDAS]);
    expect([op(q, "s"), ...s["s"].slice(0, 3)]).toEqual(["divide", 54, 2, 27]);
    expect([op(q, "af"), ...s["af"]]).toEqual(["subtract", 27, 19, 8, MDAS]);
    expect(says(q, "s")).toBe("Semi-perimeter s = perimeter ÷ 2: 54 ÷ 2 = 27");
    explained(q);
    honest(q);
    // AB = 12, BC = 15, CD = 17: 12 + 17 = 29, 29 − 15 = 14
    expect(ops("gen:amtquad:0,12,15,17")["x-opp"]).toEqual([12, 17, 29, undefined]);
    expect(ops("gen:amtquad:0,12,15,17")["da"]).toEqual([29, 15, 14, undefined]);
    stepsHold("amtquad");
  });

  test("ancomps: the two angles are checked to add up to 90°", () => {
    // 5(cos²42° + cos²48°): 42 + 48 = 90 (carry), so cos 48° = sin 42° and the bracket is 1: 5
    const q = "gen:ancomps:3,42,5,1";
    expect(norm(problemOf(q)!.answer)).toBe("5");
    expect(ids(q)[0]).toBe("x-sum");
    expect(ops(q)["x-sum"]).toEqual([42, 48, 90, MDAS]);
    explained(q);
    stepsHold("ancomps");
  });

  test("antable: the extra minutes, the mean difference as a decimal, and the correction", () => {
    // tan 10°50′: the 48′ column gives 0.1908; 50 − 48 = 2 extra minutes; the mean difference for 2′ is 6 in the fourth place:
    // 6 ÷ 10 000 = 0.0006; 0.1908 + 0.0006 = 0.1914
    const q = "gen:antable:2,10,8,2";
    expect(norm(problemOf(q)!.answer)).toBe("0.1914");
    expect(ids(q)).toEqual(["column", "units", "x-extra", "x-md", "x-read", "mean-difference"]);
    expect(says(q, "units")).toContain("fourth decimal place");
    const s = ops(q);
    expect(s["x-extra"]).toEqual([50, 48, 2, MDAS]);
    expect(s["x-md"].slice(0, 2)).toEqual([6, 10000]);
    expect([near(s["x-md"][2], 0.0006), s["x-md"][3]]).toEqual([true, DEC_PROD]);
    expect(s["x-read"]).toEqual([0.1908, 0.0006, 0.1914, DEC_OPS]);
    expect(says(q, "x-read")).toBe("Correct the value read: 0.1908 + 0.0006 = 0.1914");
    explained(q);
    // cos 68°41′: 0.3649 at 36′; 41 − 36 = 5; 14 in the fourth place is 0.0014, taken away because a cosine falls: 0.3635
    const c = ops("gen:antable:1,68,6,5");
    expect([c["x-extra"], [op("gen:antable:1,68,6,5", "x-read"), ...c["x-read"].slice(0, 3)]]).toEqual([[41, 36, 5, MDAS], ["subtract", 0.3649, 0.0014, 0.3635]]);
    stepsHold("antable");
  });

  test("angmode: the class width from the modal class's limits, then the mode formula one operation at a time", () => {
    // modal class 45–50 (f₁ = 20), the class before 18, the class after 14: 50 − 45 = 5; 20 − 18 = 2; 2 × 20 = 40; 40 − 18 = 22;
    // 22 − 14 = 8; 2 ÷ 8 = 0.25; 0.25 × 5 = 1.25; 45 + 1.25 = 46.25
    const q = "gen:angmode:3,0,14";
    const rows = (problemOf(q) as unknown as { figure: { rows: [string, number][] } }).figure.rows;
    const at = rows.findIndex((r) => /^45\D+50$/.test(String(r[0])));
    expect([rows[at - 1][1], rows[at][1], rows[at + 1][1]]).toEqual([18, 20, 14]);
    expect(norm(problemOf(q)!.answer)).toBe("46.25");
    const s = ops(q);
    expect(s["x-h"]).toEqual([50, 45, 5, MDAS]); // 0 − 5 borrows from the tens
    expect(s["x-top"]).toEqual([20, 18, 2, MDAS]);
    expect(s["x-less0"]).toEqual([40, 18, 22, MDAS]);
    expect(s["x-bot"]).toEqual([22, 14, 8, MDAS]);
    expect(s["x-share"]).toEqual([2, 8, 0.25, DEC_PROD]);
    expect(s["x-part"]).toEqual([0.25, 5, 1.25, DEC_PROD]);
    expect(s["x-mode"]).toEqual([45, 1.25, 46.25, DEC_OPS]);
    expect(ids(q).at(-1)).toBe("formula");
    // the three frequencies are read from the table first (a reading, not a calculation)
    expect([op(q, "x-freqs"), problemOf(q)!.steps.find((x) => x.id === "x-freqs")!.value]).toEqual(["read", [18, 20, 14]]);
    expect(says(q, "x-freqs")).toBe("Around the modal class 45–50: f₀ = 18, f₁ = 20, f₂ = 14");
    explained(q);
    honest(q);
    stepsHold("angmode");
  });

  test("auqwp: the numbers of the quadratic are worked before it is written", () => {
    // differ by 6, squares add to 146: x² + (x + 6)² = 146; 2 × 6 = 12, 6 × 6 = 36, 146 − 36 = 110: 2x² + 12x − 110 = 0, x = 5
    const q = "gen:auqwp:3,5,6,1";
    expect(norm(problemOf(q)!.answer)).toBe("5");
    expect(ids(q).slice(0, 4)).toEqual(["two-s", "s-squared", "constant", "form"]);
    expect(ops(q)["constant"]).toEqual([146, 36, 110, undefined]);
    explained(q);
    // 120 km, 20 km/h faster saves 3 hours: 120/x − 120/(x + 20) = 3; × x(x + 20): 120 × 20 = 3x(x + 20); 3 × 20 = 60, 120 × 20 = 2400
    const t = "gen:auqwp:2,20,20,3";
    expect(ops(t)["t-times-s"].slice(0, 3)).toEqual([3, 20, 60]);
    expect(ops(t)["d-times-s"]).toEqual([120, 20, 2400, MMUL]);
    expect(says(t, "d-times-s")).toBe("Distance × extra speed: 120 × 20 = 2400");
    stepsHold("auqwp");
  });

  test("anidsimp: the factor in front multiplies the number the identities leave", () => {
    // 2[(sin θ + cos θ)² + (sin θ − cos θ)²] = 2 × 2 = 4
    const q = "gen:anidsimp:13,2";
    expect([op(q, "factor"), ...ops(q)["factor"].slice(0, 3)]).toEqual(["multiply", 2, 2, 4]);
    explained(q);
    stepsHold("anidsimp");
  });

  test("amctan: r1 + r2 and r1 − r2; for a length, the leg, both squares and their difference", () => {
    // radii 18 and 13, centres 15 apart: 18 + 13 = 31 (carry), 18 − 13 = 5; 5 < 15 < 31: the circles cross, 2 common tangents
    const q = "gen:amctan:0,18,13,15";
    expect(norm(problemOf(q)!.answer)).toBe("2");
    expect(ops(q)["x-sum"]).toEqual([18, 13, 31, MDAS]);
    expect(ops(q)["x-diff"]).toEqual([18, 13, 5, undefined]);
    explained(q);
    // direct, radii 6 and 1, d = 13: 6 − 1 = 5; 13 × 13 = 169; 5 × 5 = 25; 169 − 25 = 144; √144 = 12
    const d = ops("gen:amctan:1,6,1,13");
    expect([d["x-diff"][2], d["x-d2"].slice(0, 3), d["x-t2"][2], d["x-left"].slice(0, 3)]).toEqual([5, [13, 13, 169], 25, [169, 25, 144]]);
    expect(norm(problemOf("gen:amctan:1,6,1,13")!.answer)).toBe("12");
    // transverse, radii 16 and 14, d = 34: 16 + 14 = 30 (carry); 34 × 34 = 1156; 30 × 30 = 900; 1156 − 900 = 256; √256 = 16. The
    // answer is a radius, but a two-figure answer in "16 + 14" gives nothing away (cue-guard@2): the steps stay
    expect(norm(problemOf("gen:amctan:2,16,14,34")!.answer)).toBe("16");
    const t = ops("gen:amctan:2,16,14,34");
    expect([t["x-sum"], t["x-d2"][2], t["x-t2"][2], t["x-left"].slice(0, 3)]).toEqual([[16, 14, 30, MDAS], 1156, 900, [1156, 900, 256]]);
    stepsHold("amctan");
  });

  test("aqgst: CGST is the division by 2", () => {
    // ₹300 less 20% = ₹240; GST 18%: 240 × 18 = 4320, ÷ 100 = 43.2; CGST 43.2 ÷ 2 = 21.6
    const q = "gen:aqgst:3,4,2,1";
    expect(norm(problemOf(q)!.answer)).toBe("21.6");
    expect(ids(q)).toEqual(["discount", "rate-times-price", "per-hundred", "tax", "half"]);
    expect([op(q, "half"), ...ops(q)["half"]]).toEqual(["divide", 43.2, 2, 21.6, DEC_PROD]);
    expect(says(q, "half")).toBe("CGST is half of the GST: ₹43.20 ÷ 2 = ₹21.60");
    explained(q);
    honest(q);
    // ₹700 less 20% = ₹560; 5%: 2800, 28; 28 ÷ 2 = 14
    expect(ops("gen:aqgst:7,4,0,1")["half"].slice(0, 3)).toEqual([28, 2, 14]);
    stepsHold("aqgst");
  });

  test("angmean: the mean is the division Σfx ÷ Σf on numbers", () => {
    // Σfx = 945, Σf = 35: 945 ÷ 35 = 27 (35 × 27 = 945)
    const q = "gen:angmean:0,1,139";
    expect([op(q, "mean"), ...ops(q)["mean"]]).toEqual(["divide", 945, 35, 27, LDIV]);
    // Σfx = 2070, Σf = 50: 2070 ÷ 50 = 41.4
    expect(ops("gen:angmean:3,0,7")["mean"].slice(0, 3)).toEqual([2070, 50, 41.4]);
    expect(says(q, "mean")).toBe("Mean = 945 ÷ 35 = 27");
    stepsHold("angmean");
  });
});

describe("fractions and decimals written in the question: the calculation on them is a step", () => {
  test("ancomp: the known probabilities added, then taken from 1", () => {
    // P(win) = 1/19, P(draw) = 10/19: 1/19 + 10/19 = 11/19; P(loss) = 1 − 11/19 = 8/19
    const q = "gen:ancomp:1,1,10,19";
    expect(norm(problemOf(q)!.answer)).toBe("8/19");
    const s = ops(q);
    expect([near(s["known"][0], 1 / 19), near(s["known"][1], 10 / 19), near(s["known"][2], 11 / 19)]).toEqual([true, true, true]);
    expect([s["complement"][0], near(s["complement"][1], 11 / 19), near(s["complement"][2], 8 / 19), s["complement"][3]]).toEqual([1, true, true, FR_ADD]);
    expect(says(q, "known")).toBe("1/19 + 10/19 = 11/19");
    expect(says(q, "complement")).toBe("P(the rest) = 1 − 11/19: the probabilities of all the outcomes add up to 1");
    explained(q);
    honest(q);
    // P(E) = 3/8: 1 − 3/8 = 5/8 (0.625 as a number, so it is filed under decimals: a step carries numbers)
    expect(ops("gen:ancomp:0,3,0,8")["complement"]).toEqual([1, 0.375, 0.625, DEC_OPS]);
    stepsHold("ancomp");
  });

  test("anunion: P(A) + P(B), then P(A and B) taken away", () => {
    // 6/11 + 6/11 = 12/11; 12/11 − 2/11 = 10/11
    const q = "gen:anunion:6,6,2,11";
    expect(norm(problemOf(q)!.answer)).toBe("10/11");
    const s = ops(q);
    expect([near(s["add"][2], 12 / 11), near(s["overlap"][0], 12 / 11), near(s["overlap"][1], 2 / 11), near(s["overlap"][2], 10 / 11), s["overlap"][3]]).toEqual([true, true, true, true, FR_ADD]);
    expect(says(q, "add")).toBe("P(A) + P(B) = 6/11 + 6/11");
    explained(q);
    honest(q);
    stepsHold("anunion");
  });

  test("amsim: the scale factor and the products by it, as the decimals the question writes", () => {
    // AB = 3, PQ = 2.25: 2.25 ÷ 3 = 0.75; QR = 4 × 0.75 = 3
    const q = "gen:amsim:1,3,2,0";
    expect(norm(problemOf(q)!.answer)).toBe("3");
    expect(ops(q)["scale"]).toEqual([2.25, 3, 0.75, DEC_PROD]);
    expect(ops(q)["side"]).toEqual([4, 0.75, 3, DEC_PROD]);
    expect(says(q, "scale")).toBe("Scale factor PQ ÷ AB: 2.25 ÷ 3 = 0.75");
    // PQ = 1.8: 1.8 ÷ 3 = 0.6; perimeter 3 + 4 + 5 = 12; 12 × 0.6 = 7.2
    const p = "gen:amsim:1,3,3,2";
    expect(ops(p)["perim-scaled"]).toEqual([12, 0.6, 7.2, DEC_PROD]);
    expect(says(p, "perim-scaled")).toBe("Perimeters scale by the same factor: perimeter of ΔPQR: 12 × 0.6 = 7.2");
    explained(q);
    honest(p);
    stepsHold("amsim");
  });

  test("amalt: the length times the second ratio number, then divided by the first", () => {
    // ratio 4 : 1, altitude 11: 11 × 1 = 11, 11 ÷ 4 = 2.75
    const q = "gen:amalt:0,4,1,11";
    expect(norm(problemOf(q)!.answer)).toBe("2.75");
    expect(ids(q)).toEqual(["scale", "x-times", "answer"]);
    expect([op(q, "answer"), ...ops(q)["answer"]]).toEqual(["divide", 11, 4, 2.75, DEC_PROD]);
    // ratio 7 : 6, altitude 22: 22 × 6 = 132, 132 ÷ 7 = 132/7
    const t = "gen:amalt:0,7,6,22";
    expect(ops(t)["x-times"].slice(0, 3)).toEqual([22, 6, 132]);
    expect([ops(t)["answer"][0], ops(t)["answer"][1], near(ops(t)["answer"][2], 132 / 7), ops(t)["answer"][3]]).toEqual([132, 7, true, FR_MUL]);
    expect(says(t, "answer")).toBe("Divide by the first number of the ratio: 132 ÷ 7 = 132/7");
    explained(q);
    stepsHold("amalt");
  });

  test("ambpt: AB = AD + DB, the cross-multiplied product, then the division", () => {
    // AD = 4, DB = 6, BC = 12: AB = 4 + 6 = 10; DE = 12 × 4 ÷ 10: 48 ÷ 10 = 4.8
    const q = "gen:ambpt:1,4,6,12";
    expect(norm(problemOf(q)!.answer)).toBe("4.8");
    expect(ids(q)).toEqual(["ratio", "x-ab", "x-times", "x"]);
    expect([ops(q)["x-ab"][2], ops(q)["x-times"].slice(0, 3), ops(q)["x"]]).toEqual([10, [12, 4, 48], [48, 10, 4.8, DEC_PROD]]);
    // AD = 1, DB = 8, AE = 8: 1/8 = 8/EC, EC = 8 × 8 ÷ 1 = 64
    expect(ops("gen:ambpt:0,1,8,8")["x-times"].slice(0, 3)).toEqual([8, 8, 64]);
    expect(says(q, "x")).toBe("Divide by AB: 48 ÷ 10 = 4.8");
    explained(q);
    stepsHold("ambpt");
  });

  test("amsarea and amrecast: steps that take a short answer, or one the question prints, are kept (cue-guard@2)", () => {
    // areas 200 and 512, side 5: 200 ÷ 8 = 25 and 512 ÷ 8 = 64 (sides 5 : 8); 5 ÷ 5 = 1, 1 × 8 = 8. The common factor 8 is also the
    // answer; "8" gives nothing away, so the divisions stay (they were left out, and 5 × 5 = 25 was hidden)
    const q = "gen:amsarea:1,5,8,8";
    expect(norm(problemOf(q)!.answer)).toBe("8");
    expect(ids(q).slice(0, 2)).toEqual(["x-am", "x-an"]);
    expect([ops(q)["x-am"].slice(0, 3), ops(q)["x-an"].slice(0, 3)]).toEqual([[200, 8, 25], [512, 8, 64]]);
    stepsHold("amsarea");
    // cylinder r 4, h 16 into cones r 2, h 12: 4 × 4 = 16, 16 × 16 = 256, 3 × 256 = 768; 2 × 2 = 4, 4 × 12 = 48; 768 ÷ 48 = 16
    const c = "gen:amrecast:2,4,16,2,12";
    expect(norm(problemOf(c)!.answer)).toBe("16");
    expect(ops(c)["x-a2b"].slice(0, 3)).toEqual([16, 16, 256]);
    // r 10, h 8 into cones r 2, h 6: 100 cones, and r² = 100 would be named by "multiply 100 by 8": r²h is worked as
    // 10 × 8 = 80, 10 × 80 = 800; 3 × 800 = 2400; 2 × 2 = 4, 4 × 6 = 24; 2400 ÷ 24 = 100
    const h = "gen:amrecast:2,10,8,2,6";
    expect(norm(problemOf(h)!.answer)).toBe("100");
    expect(ids(h)).toEqual(["equal", "cylinder-radius-times-height", "cylinder-volume-factor", "triple-cylinder", "cone-square", "cone-volume-factor",
      "x-ah", "x-rah", "x-top", "x-c2", "x-bot", "x-q", "count"]);
    expect(ops(h)["cylinder-volume-factor"].slice(0, 3)).toEqual([10, 80, 800]);
    expect([ops(h)["x-rah"].slice(0, 3), ops(h)["x-q"].slice(0, 3)]).toEqual([[10, 80, 800], [2400, 24, 100]]);
    // a sphere of radius 12 drawn into a rod of radius 4: 4 × 12³ ÷ (3 × 16) = 144 = 12²: 4 × 12 = 48, 48 × 12 = 576,
    // 576 × 12 = 6912; 6912 ÷ 3 = 2304; 4 × 4 = 16; 2304 ÷ 16 = 144
    const r = "gen:amrecast:1,12,4,1,1";
    expect(norm(problemOf(r)!.answer)).toBe("144");
    expect(ids(r)).toEqual(["equal", "sphere-numerator-first", "sphere-numerator-middle", "sphere-numerator-last", "cylinder-square", "cylinder-denominator",
      "x-4a", "x-4a2", "x-top", "x-third", "x-rod", "length"]);
    expect(ops(r)["sphere-numerator-last"].slice(0, 3)).toEqual([576, 12, 6912]);
    expect(ops(r)["length"].slice(0, 3)).toEqual([2304, 16, 144]);
    // the guard still works where the cue would give the answer away: r 5, h 10 into cones r 1, h 3 makes 3 × 25 × 10 ÷ 3 = 250
    // cones, and "multiply 3 by 250" would print 250, which the question does not: that step is left out
    expect(norm(problemOf("gen:amrecast:2,5,10,1,3")!.answer)).toBe("250");
    expect(ids("gen:amrecast:2,5,10,1,3")).not.toContain("x-top");
    for (const x of [q, c, h, r]) { explained(x); honest(x); }
    stepsHold("amrecast");
  });
});

describe("the last Class 10 group of this round", () => {
  test("alform: 2 × u, u × u − v, and the x coefficient as (−1) × sum", () => {
    // zeros −3 + √5 and −3 − √5: sum 2 × (−3) = −6; product (−3) × (−3) = 9, 9 − 5 = 4; x coefficient (−1) × (−6) = 6: x² + 6x + 4
    const q = "gen:alform:0,-3,5";
    expect(norm(problemOf(q)!.answer)).toBe("x²+6x+4");
    expect(ids(q)).toEqual(["two-u", "u-squared", "u2-minus-v", "sum", "product", "b-coefficient", "form"]);
    const s = ops(q);
    expect([s["two-u"], s["u-squared"], s["u2-minus-v"], s["b-coefficient"]]).toEqual([[2, -3, -6, IM], [-3, -3, 9, IM], [9, 5, 4, undefined], [-1, -6, 6, IM]]);
    expect(problemOf(q)!.steps.find((x) => x.id === "sum")!.inputs).toEqual([]);
    explained(q);
    honest(q);
    // sum 1 and product −4: (−1) × 1 = −1: x² − x − 4
    expect(ops("gen:alform:1,1,-4")["b-coefficient"]).toEqual([-1, 1, -1, IM]);
    stepsHold("alform");
  });

  test("ansecpt: 1 ÷ the given fraction; the two equations added (or taken away) and halved", () => {
    // cosec θ + cot θ = 3/2: cosec θ − cot θ = 1 ÷ 3/2 = 2/3; cosec θ = (3/2 + 2/3) ÷ 2 = 13/6 ÷ 2 = 13/12;
    // cot θ = (3/2 − 2/3) ÷ 2 = 5/6 ÷ 2 = 5/12
    const q = "gen:ansecpt:3,2,1,1";
    expect(norm(problemOf(q)!.answer)).toBe("13/12");
    const s = ops(q);
    expect([s["x-recip"][0], s["x-recip"][1], near(s["x-recip"][2], 2 / 3)]).toEqual([1, 1.5, true]);
    expect([near(s["x-both"][2], 13 / 6), near(s["x-halve"][2], 13 / 12)]).toEqual([true, true]);
    expect(says(q, "x-recip")).toBe("1 ÷ the given value: 1 ÷ 3/2 = 2/3");
    expect(says("gen:ansecpt:3,2,1,2", "x-halve")).toBe("Halve: 5/6 ÷ 2 = 5/12");
    explained(q);
    honest(q);
    stepsHold("ansecpt");
  });

  test("ambptc: each ratio is the division the comparison quotes", () => {
    // AD = 1, DB = 8, AE = 3, EC = 25: 1 ÷ 8 = 0.125, 3 ÷ 25 = 0.12: not equal, DE is not parallel to BC
    const q = "gen:ambptc:0,1,8,3,2";
    expect(ids(q)).toEqual(["x-r1", "x-r2", "ratios", "pick"]);
    expect([ops(q)["x-r1"], ops(q)["x-r2"]]).toEqual([[1, 8, 0.125, DEC_PROD], [3, 25, 0.12, DEC_PROD]]);
    // AD = 5, DB = 3, AE = 10, EC = 6: 5 ÷ 3 = 5/3 and 10 ÷ 6 = 5/3: equal
    expect(says("gen:ambptc:0,5,3,1,0", "x-r2")).toBe("The second ratio: 10 ÷ 6 = 5/3");
    explained(q);
    stepsHold("ambptc");
  });
});
