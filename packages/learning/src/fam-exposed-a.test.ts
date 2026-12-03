/**
 * arith-ops@2 (29 Nov 2026): the hidden arithmetic of Class 8–10 families in fam/b05, b12, b15 and b16 is exposed as steps
 * with two numbers in and one number out, so recovery can check the integer multiplication or addition behind a slip.
 * Independent acceptance tests: every expected value is worked out by hand in the comments, never read from the solver.
 * Signed steps carry `uses` (operationTagged, through problemOf).
 */
import { describe, expect, test } from "bun:test";
import { problemOf, FAMILIES, type Step } from "./families.ts";
import { checkFamily, SAMPLE } from "./step-model-audit.ts";
// the step model (step-model.ts) is the one check of a family's steps: none wrong, opaque or of the wrong arity
const stepsHold = (f: string) => expect([f, checkFamily(f, SAMPLE).counts]).toEqual([f, {}]);

const IM = "MATH.number.integer-multiply";
const IA = "MATH.number.integer-add";
// exact-ops@1 (hidden-arithmetic@2): a multi-digit product, a long division and a decimal quotient inside the method record their skill too
const MMUL = "MATH.number.multi-multiplication", LDIV = "MATH.number.long-division", DECP = "MATH.number.decimal-product";
const norm = (v: unknown) => String(v).replace(/−/g, "-").replace(/\s+/g, "");
/** the steps of a problem by id: [first input, second input, value, uses] */
function ops(qid: string): Record<string, [unknown, unknown, unknown, string | undefined]> {
  const p = problemOf(qid)!;
  return Object.fromEntries(p.steps.map((s) => [s.id, [s.inputs[0], s.inputs[1], s.value, (s as Step & { uses?: string }).uses]]));
}
const ids = (qid: string) => problemOf(qid)!.steps.map((s) => s.id);
function bug(fam: string, params: number[], id: string) {
  return FAMILIES.get(fam)!.bugs(params).find((b) => b.id === id);
}

describe("polynomials: products, divisions and sums are their own steps", () => {
  test("alpmul: (2x − 3)(x² − 4x + 5), and the sign-rule slip at each product", () => {
    const q = "gen:alpmul:2,-3,1,-4,5";
    // 2 × 1 = 2, 2 × (−4) = −8, 2 × 5 = 10; (−3) × 1 = −3, (−3)(−4) = 12, (−3) × 5 = −15
    // x²: −8 + (−3) = −11; x: 10 + 12 = 22  →  (2, −11, 22, −15)
    expect(norm(problemOf(q)!.answer)).toBe("(2,-11,22,-15)");
    const s = ops(q);
    expect(s["ax-d"]).toEqual([2, -4, -8, IM]);
    expect(s["b-d"]).toEqual([-3, -4, 12, IM]);
    expect(s["b-e"]).toEqual([-3, 5, -15, IM]);
    expect(s["x2-terms"]).toEqual([-8, -3, -11, IA]);
    expect(s["x-terms"]).toEqual([10, 12, 22, undefined]);
    expect(ids(q).filter((x) => ["first", "second", "collect"].includes(x))).toEqual(["first", "second", "collect"]);
    // slip: 2 × (−4) → 8 and (−3) × 5 → 15 ((−3) × 1 is copying, not a times fact): x² 8 + (−3) = 5 → (2, 5, 22, 15).
    // The three own explanations already fill the options, so the prediction is a plain value.
    const b = bug("alpmul", [2, -3, 1, -4, 5], "sign-rule")!;
    expect(b.kind).toBe("prerequisite");
    expect(norm(b.predict)).toBe("(2,5,22,15)");
    expect(b.probe).toBeUndefined();
  });

  test("alpdiv: x³ − 5x² + 10x − 3 ÷ (x − 2) by synthetic division", () => {
    const q = "gen:alpdiv:1,2,-3,4,5";
    // (x − 2)(x² − 3x + 4) + 5 = x³ − 5x² + 10x − 3. Bring 1; 2 × 1 = 2, −5 + 2 = −3; 2 × (−3) = −6, 10 + (−6) = 4;
    // 2 × 4 = 8, −3 + 8 = 5 (remainder)
    expect(norm(problemOf(q)!.answer)).toBe("x²-3x+4");
    const s = ops(q);
    expect(s["add1"]).toEqual([-5, 2, -3, IA]);
    expect(s["times2"]).toEqual([2, -3, -6, IM]);
    expect(s["add2"]).toEqual([10, -6, 4, IA]);
    expect(s["add3"]).toEqual([-3, 8, 5, IA]);
    // slip: 2 × (−3) → 6, 10 + 6 = 16, 2 × 16 = 32 → x² − 3x + 16; only two own explanations, so a one-item list
    const b = bug("alpdiv", [1, 2, -3, 4, 5], "sign-rule")!;
    expect(Array.isArray(b.predict) && norm((b.predict as unknown[])[0])).toBe("x²-3x+16");
  });

  test("aladd: (3x² − 6x − 1) − (−5x + 2), and taking away a negative slipped", () => {
    const q = "gen:aladd:1,0";
    expect(problemOf(q)!.prompt).toContain("(3x² − 6x − 1) − (−5x + 2)");
    // x: −6 − (−5) = −1; numbers: −1 − 2 = −3; the x³ and x² terms are copied (a 0 in them)
    expect(norm(problemOf(q)!.answer)).toBe("(0,3,-1,-3)");
    const s = ops(q);
    expect(s["x-terms"]).toEqual([-6, -5, -1, IA]);
    expect(s["numbers"]).toEqual([-1, 2, -3, IA]);
    expect(s["x2-terms"]).toBeUndefined();
    // slip: −6 − (−5) done as −6 + (−5) = −11 → (0, 3, −11, −3), as a one-item list (one own explanation)
    const b = bug("aladd", [1, 0], "subtract-negative")!;
    expect(b.competency).toBe(IA);
    expect(norm((b.predict as unknown[])[0])).toBe("(0,3,-11,-3)");
  });

  test("almono: (6x³ − 12x² + 15x) ÷ 3x", () => {
    const s = ops("gen:almono:3,1,2,-4,5,0");
    // 6 ÷ 3 = 2, (−12) ÷ 3 = −4, 15 ÷ 3 = 5
    expect(s["x2-coefficient"]).toEqual([6, 3, 2, undefined]);
    expect(s["x-coefficient"]).toEqual([-12, 3, -4, IM]);
    expect(s["number-term"]).toEqual([15, 3, 5, undefined]);
  });

  test("alldiv: (2x³ + x² − 8x + 7) ÷ (2x − 3)", () => {
    const q = "gen:alldiv:0,2,-3,1,2,-1,4";
    // 2 ÷ 2 = 1; (−3) × 1 = −3, 1 − (−3) = 4, 4 ÷ 2 = 2; (−3) × 2 = −6, −8 − (−6) = −2, −2 ÷ 2 = −1;
    // (−3)(−1) = 3, 7 − 3 = 4  →  (1, 2, −1, 4)
    expect(norm(problemOf(q)!.answer)).toBe("(1,2,-1,4)");
    const s = ops(q);
    expect(s["times2"]).toEqual([-3, 1, -3, IM]);
    expect(s["left2"]).toEqual([1, -3, 4, IA]);
    expect(s["left3"]).toEqual([-8, -6, -2, IA]);
    expect(s["times4"]).toEqual([-3, -1, 3, IM]);
    expect(s["left4"]).toEqual([7, 3, 4, undefined]);
    expect(s["second"]).toEqual([4, 2, 2, undefined]);
    const b = bug("alldiv", [0, 2, -3, 1, 2, -1, 4], "subtract-negative")!;
    expect(b.kind).toBe("prerequisite");
    expect(Array.isArray(b.predict)).toBe(true);
  });

  test("alpsq: the square root of (2x² − 3x + 4)²", () => {
    // (2x² − 3x + 4)² = 4x⁴ − 12x³ + 25x² − 24x + 16: 2 × 2 = 4, (−12) ÷ 4 = −3; 2 × (−3) = −6, (−24) ÷ (−6) = 4
    const s = ops("gen:alpsq:2,-3,4");
    expect(s["twice-first"]).toEqual([2, 2, 4, undefined]);
    expect(s["x-coefficient"]).toEqual([-12, 4, -3, IM]);
    expect(s["twice-x"]).toEqual([2, -3, -6, IM]);
    expect(s["number-term"]).toEqual([-24, -6, 4, IM]);
  });

  test("alcompx: f(x) = −5x + 4, g(x) = 3x − 2", () => {
    const q = "gen:alcompx:-5,4,3,-2";
    // −5(3x − 2) + 4: (−5) × 3 = −15, (−5)(−2) = 10, 10 + 4 = 14 → −15x + 14
    expect(norm(problemOf(q)!.answer)).toBe("-15x+14");
    const s = ops(q);
    expect(s["x-term"]).toEqual([-5, 3, -15, IM]);
    expect(s["a-times-d"]).toEqual([-5, -2, 10, IM]);
    expect(s["number-term"]).toEqual([10, 4, 14, undefined]);
    // slip: (−5) × 3 → 15 → 15x + 14 (own explanations fill the options: a plain value)
    expect(norm(bug("alcompx", [-5, 4, 3, -2], "sign-rule")!.predict)).toBe("15x+14");
  });
});

describe("factor theorem, factorising and rational expressions", () => {
  test("alrem: (−2)² and (−2)³ are products", () => {
    const s = ops("gen:alrem:1,-6,-6,-7,-2");
    // (−2)(−2) = 4; 4 × (−2) = −8
    expect(s["power1"]).toEqual([-2, -2, 4, IM]);
    expect(s["power2"]).toEqual([4, -2, -8, IM]);
  });

  test("alcub: x³ − 2x² − 11x + 12 = (x + 3)(x − 1)(x − 4)", () => {
    const q = "gen:alcub:-3,1,4";
    // synthetic by −3: (−3) × 1 = −3, −2 + (−3) = −5; (−3)(−5) = 15, −11 + 15 = 4; (−3) × 4 = −12, 12 + (−12) = 0
    // quotient x² − 5x + 4: (−1)(−4) = 4, −1 + (−4) = −5
    const s = ops(q);
    expect(s["add1"]).toEqual([-2, -3, -5, IA]);
    expect(s["times2"]).toEqual([-3, -5, 15, IM]);
    expect(s["add3"]).toEqual([12, -12, 0, IA]);
    expect(s["pair-product1"]).toEqual([-1, -4, 4, IM]);
    expect(s["pair-sum1"]).toEqual([-1, -4, -5, IA]);
    expect(ids(q)[0]).toBe("try");
  });

  test("allcm: x² − 8x + 12 and x² + x − 6", () => {
    const s = ops("gen:allcm:-2,-6,3");
    // (x − 2)(x − 6): (−2)(−6) = 12, −2 + (−6) = −8; (x − 2)(x + 3): (−2) × 3 = −6, −2 + 3 = 1
    expect(s["pair-product1"]).toEqual([-2, -6, 12, IM]);
    expect(s["pair-sum1"]).toEqual([-2, -6, -8, IA]);
    expect(s["pair-product2"]).toEqual([-2, 3, -6, IM]);
    expect(s["pair-sum2"]).toEqual([-2, 3, 1, IA]);
  });

  test("alratl: (x − 2)(x + 3) over (x − 2)(x − 5)", () => {
    const s = ops("gen:alratl:-2,3,-5");
    // (−2) × 3 = −6, −2 + 3 = 1; (−2)(−5) = 10, −2 + (−5) = −7
    expect(s["pair-product1"]).toEqual([-2, 3, -6, IM]);
    expect(s["pair-product2"]).toEqual([-2, -5, 10, IM]);
    expect(s["pair-sum2"]).toEqual([-2, -5, -7, IA]);
  });

  test("alsplit: 6x² + 13x − 5 = (3x − 1)(2x + 5)", () => {
    const q = "gen:alsplit:1,3,-1,2,5";
    // split 13x into 15x and −2x: 15 × (−2) = −30 = 6 × (−5), 15 + (−2) = 13
    // 6x² + 15x = 3x(2x + 5): 6 ÷ 3 = 2, 15 ÷ 3 = 5;  −2x − 5 = −1(2x + 5): (−2) ÷ (−1) = 2, (−5) ÷ (−1) = 5
    const s = ops(q);
    expect(s["split-product"]).toEqual([15, -2, -30, IM]);
    expect(s["split-sum"]).toEqual([15, -2, 13, IA]);
    expect(s["first-pair-x"]).toEqual([6, 3, 2, undefined]);
    expect(s["first-pair-number"]).toEqual([15, 3, 5, undefined]);
    expect(s["second-pair-x"]).toEqual([-2, -1, 2, IM]);
    expect(s["second-pair-number"]).toEqual([-5, -1, 5, IM]);
  });

  test("algcd3: (x − 2)(x + 3)(x − 1) and (x − 2)(x + 3)(x + 4)", () => {
    const s = ops("gen:algcd3:0,-2,3,-1,4");
    // −2 + 3 = 1, 1 + (−1) = 0; (−2) × 3 = −6, (−6)(−1) = 6
    expect(s["two-sum1"]).toEqual([-2, 3, 1, IA]);
    expect(s["x2-coefficient1"]).toEqual([1, -1, 0, IA]);
    expect(s["two-product1"]).toEqual([-2, 3, -6, IM]);
    expect(s["number-term1"]).toEqual([-6, -1, 6, IM]);
  });

  test("alglp: LCM = (x⁴ + 5x³ − 4x² − 44x − 48) ÷ (x + 2)", () => {
    const q = "gen:alglp:1,2,-3,4";
    // (x + 2)²(x − 3)(x + 4) = (x² + 4x + 4)(x² + x − 12) = x⁴ + 5x³ − 4x² − 44x − 48; synthetic by −2:
    // (−2) × 1 = −2, 5 + (−2) = 3; (−2) × 3 = −6, −4 + (−6) = −10; (−2)(−10) = 20, −44 + 20 = −24; (−2)(−24) = 48, −48 + 48 = 0
    expect(norm(problemOf(q)!.answer)).toBe("x³+3x²-10x-24");
    const s = ops(q);
    expect(s["add2"]).toEqual([-4, -6, -10, IA]);
    expect(s["times3"]).toEqual([-2, -10, 20, IM]);
    expect(s["add4"]).toEqual([-48, 48, 0, IA]);
  });

  test("alrop: 4/(x − 2) − 1/(x + 3)", () => {
    const q = "gen:alrop:3,-2,3,4,1";
    // 4(x + 3) − 1(x − 2): 4 × 3 = 12, 1 × (−2) = −2; x: 4 − 1 = 3; numbers: 12 − (−2) = 14
    expect(norm(problemOf(q)!.answer)).toBe("(3,14)");
    const s = ops(q);
    expect(s["c-times-b"]).toEqual([4, 3, 12, undefined]);
    expect(s["d-times-a"]).toEqual([1, -2, -2, IM]);
    expect(s["number-term"]).toEqual([12, -2, 14, IA]);
  });
});

describe("systems, coordinates, circles, series", () => {
  test("alsysw: 2 pens + 3 notebooks = ₹40, 1 pen + 4 notebooks = ₹45", () => {
    const q = "gen:alsysw:2,3,1,4,5,2";
    // 3 × 1 = 3, 40 × 1 = 40; 4 × 2 = 8, 45 × 2 = 90; 3 − 8 = −5, 40 − 90 = −50; (−50) ÷ (−5) = 10
    // 3 × 10 = 30, 40 − 30 = 10, 10 ÷ 2 = 5  →  (5, 10)
    expect(norm(problemOf(q)!.answer)).toBe("(5,10)");
    const s = ops(q);
    expect(s["y-coefficient"]).toEqual([3, 8, -5, IA]);
    expect(s["right-side"]).toEqual([40, 90, -50, IA]);
    expect(s["y-value"]).toEqual([-50, -5, 10, IM]);
    expect(s["x-value"]).toEqual([10, 2, 5, undefined]);
    expect(ids(q)[0]).toBe("model");
  });

  test("alkcase: k for no solution when the second equation is 4 times the first", () => {
    // 2x − 3y = 5 and 8x + ky = 21: k = 4 × (−3) = −12
    expect(ops("gen:alkcase:0,2,-3,5,4,1")["k-value"]).toEqual([4, -3, -12, IM]);
  });

  test("aldist: A(−3, 2), B(1, −5)", () => {
    const s = ops("gen:aldist:-3,2,1,-5");
    // across 1 − (−3) = 4, up −5 − 2 = −7; 4 × 4 = 16, (−7)(−7) = 49; 16 + 49 = 65
    expect(s["across-squared"]).toEqual([4, 4, 16, undefined]);
    expect(s["up-squared"]).toEqual([-7, -7, 49, IM]);
    expect(norm(problemOf("gen:aldist:-3,2,1,-5")!.answer)).toBe("√65");
  });

  test("alchord: radius 6, 5 from the centre", () => {
    const s = ops("gen:alchord:0,6,5");
    // 6 × 6 = 36, 5 × 5 = 25, 36 − 25 = 11: half chord √11, chord 2√11
    expect(s["radius-squared"]).toEqual([6, 6, 36, undefined]);
    expect(s["other-squared"]).toEqual([5, 5, 25, undefined]);
    expect(s["difference"]).toEqual([36, 25, 11, undefined]);
  });

  test("alsump: 1² + 4² + 7² + … (8 terms of (3k − 2)²)", () => {
    const q = "gen:alsump:1,8,3,-2";
    // 8 + 1 = 9, 8 × 9 = 72, 72 ÷ 2 = 36; 2 × 8 = 16, 16 + 1 = 17, 72 × 17 = 1224, 1224 ÷ 6 = 204
    // 9 × 204 = 1836, (−12) × 36 = −432, 1836 + (−432) = 1404, 4 × 8 = 32, 1404 + 32 = 1436
    // by hand: 1 + 16 + 49 + 100 + 169 + 256 + 361 + 484 = 1436
    expect(norm(problemOf(q)!.answer)).toBe("1436");
    const s = ops(q);
    expect(s["sum-k"]).toEqual([72, 2, 36, LDIV]);
    expect(s["sum-k2"]).toEqual([1224, 6, 204, LDIV]);
    expect(s["middle-part"]).toEqual([-12, 36, -432, IM]);
    expect(s["partial"]).toEqual([1836, -432, 1404, IA]);
    expect(s["total"]).toEqual([1404, 32, 1436, undefined]);
    // exposed@4: the general term (3k − 2)² = 9k² − 12k + 4 is worked first: 4 − 1 = 3 = a, 1 − 3 = −2 = b, 3 × 3 = 9,
    // (−2) × (−2) = 4, 2 × 3 = 6, 6 × (−2) = −12 (fam-exposed-f.test.ts)
    expect(ids(q).slice(0, 7)).toEqual(["find-a", "find-b", "a-squared", "b-squared", "two-a", "two-ab", "general"]);
    expect([s["b-squared"][2], s["two-ab"][2]]).toEqual([4, -12]);
  });
});

describe("surds, discriminant, matrices", () => {
  test("aerat: 5/(√7 + 3)", () => {
    const q = "gen:aerat:1,5,7,3,0";
    // × (√7 − 3): bottom 7 − 3 × 3 = 7 − 9 = −2; top 5√7 + 5 × (−3) = 5√7 − 15; divide by −1: (−5√7 + 15)/2
    const s = ops(q);
    expect(s["c-squared"]).toEqual([3, 3, 9, undefined]);
    expect(s["denominator"]).toEqual([7, 9, -2, IA]);
    expect(s["number-top"]).toEqual([5, -3, -15, IM]);
    expect(s["simplify-number"]).toEqual([-15, -1, 15, IM]);
    expect(s["simplify-bottom"]).toEqual([-2, -1, 2, IM]);
    expect(ids(q).at(-1)).toBe("conjugate");
  });

  test("aodk: 5x² − 16x + k = 0 with equal roots", () => {
    const q = "gen:aodk:1,5,16";
    // (−16)(−16) = 256, 4 × 5 = 20, 256 − 20k = 0: k = 256/20, cut down by 4: 64/5
    expect(norm(problemOf(q)!.answer)).toBe("64/5");
    const s = ops(q);
    expect(s["b-squared"]).toEqual([-16, -16, 256, IM]);
    expect(s["four-a"]).toEqual([4, 5, 20, undefined]);
    expect(s["k-top"]).toEqual([256, 4, 64, LDIV]);
    expect(s["k-bottom"]).toEqual([20, 4, 5, undefined]);
    expect(ids(q).slice(0, 2)).toEqual(["rule", "disc"]);
  });

  test("aodkr: x² + kx + 49 with real roots, and x² − 9x + k", () => {
    const s = ops("gen:aodkr:1,1,49");
    // k² − 4 × 1 × 49 ≥ 0: 4 × 1 = 4, 4 × 49 = 196
    expect(s["four-a"]).toEqual([4, 1, 4, undefined]);
    expect(s["four-ac"]).toEqual([4, 49, 196, MMUL]);
    // 81 − 4k ≥ 0: the end point 81 ÷ 4 = 20.25
    expect(ops("gen:aodkr:0,1,-9")["end-point"]).toEqual([81, 4, 20.25, DECP]);
  });

  test("apmcon: aᵢⱼ = |i − 3j|/2 for a 2 × 2 matrix", () => {
    const q = "gen:apmcon:2,2,5,0";
    // a11: 1 − 3 = −2 → 1; a12: 1 − 6 = −5 → 5/2; a21: 2 − 3 = −1 → 1/2; a22: 2 − 6 = −4 → 2
    expect(norm(problemOf(q)!.answer)).toBe("[[1,5/2],[1/2,2]]");
    const s = ops(q);
    expect(s["triple-12"]).toEqual([3, 2, 6, undefined]);
    expect(s["diff-12"]).toEqual([1, 6, -5, IA]);
    expect(s["diff-22"]).toEqual([2, 6, -4, IA]);
    expect(ids(q).at(-1)).toBe("entries");
  });

  test("apmeq: 2x − y = 7 and x + 2y = −4", () => {
    const q = "gen:apmeq:1,2,-3,0";
    // 2 × 7 = 14, 14 + (−4) = 10 (= 5x), 10 ÷ 5 = 2; 2 × 2 = 4, 4 − 7 = −3  →  (2, −3)
    expect(norm(problemOf(q)!.answer)).toBe("(2,-3)");
    const s = ops(q);
    expect(s["double-first"]).toEqual([2, 7, 14, undefined]);
    expect(s["add-equations"]).toEqual([14, -4, 10, IA]);
    expect(s["x-value"]).toEqual([10, 5, 2, undefined]);
    expect(s["y-value"]).toEqual([4, 7, -3, IA]);
  });
});

test("every family of this sweep now exposes its arithmetic (hidden-arithmetic@1)", () => {
  const fams = "aladd alchord alcompx alcub aldist algcd3 alglp alkcase allcm alldiv almono alpdiv alpmul alpsq alratl alratx alrem alrop alsplit alsump alsysw aerat aodk aodkr apmcon apmeq".split(" ");
  for (const f of fams) stepsHold(f);
});
