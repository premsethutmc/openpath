/**
 * slip-visibility@1 (20 Dec 2026): families whose solutions hid the arithmetic where Class 10 rehearsal learners slipped
 * (apcarteq, alsysx, algcd) now show it, one operation per step. Every expected value is worked out by hand in the comments,
 * never read from the family's solver. The answers do not change.
 */
import { describe, expect, test } from "bun:test";
import { problemOf, type Step } from "./families.ts";
import { visibility } from "../scripts/slip-visibility.ts";

const IM = "MATH.number.integer-multiply";
const IA = "MATH.number.integer-add";
const norm = (v: unknown) => String(v).replace(/−/g, "-").replace(/\s+/g, "");
const ops = (qid: string): Record<string, [unknown, unknown, unknown, string | undefined]> =>
  Object.fromEntries(problemOf(qid)!.steps.map((s) => [s.id, [s.inputs[0], s.inputs[1], s.value, (s as Step & { uses?: string }).uses]]));
const ids = (qid: string) => problemOf(qid)!.steps.map((s) => s.id);

describe("apcarteq: equal ordered pairs", () => {
  test("(x/3 + 3, y − 1/3) = (1, −16/3)", () => {
    const q = "gen:apcarteq:0,-6,-5,5";
    // x/3 + 3 = 1 → x/3 = 1 − 3 = −2 → x = 3 × (−2) = −6; y − 1/3 = −16/3 → y = −16/3 − (−1/3) = −15/3 = −5
    expect(norm(problemOf(q)!.answer)).toBe("(-6,-5)");
    const s = ops(q);
    expect(s["x-part"]).toEqual([1, 3, -2, IA]);
    expect(s["scale-x"]).toEqual([3, -2, -6, IM]);
    // a fraction step is written as fractions: not read as integer arithmetic
    expect(s["y-value"]).toEqual(["−16/3", "−1/3", -5, undefined]);
    expect(ids(q).filter((id) => ["equate", "scale-x", "solve"].includes(id))).toEqual(["equate", "scale-x", "solve"]);
  });
  test("(x + y, x − y) = (1, 9)", () => {
    const q = "gen:apcarteq:1,5,-4,0";
    // add: 1 + 9 = 10 = 2x → x = 10 ÷ 2 = 5; y = 1 − 5 = −4
    expect(norm(problemOf(q)!.answer)).toBe("(5,-4)");
    const s = ops(q);
    expect(s["add-equations"]).toEqual([1, 9, 10, undefined]);
    expect(s["x-value"]).toEqual([10, 2, 5, undefined]);
    expect(s["y-value"]).toEqual([1, 5, -4, IA]);
  });
  test("(2x + y, x − 3y) = (−4, −16)", () => {
    const q = "gen:apcarteq:2,-4,4,0";
    // 3 × (2x + y) = 3 × (−4) = −12: 6x + 3y = −12; add x − 3y = −16: 7x = −12 + (−16) = −28; x = −28 ÷ 7 = −4
    // 2x = 2 × (−4) = −8; y = −4 − (−8) = 4
    expect(norm(problemOf(q)!.answer)).toBe("(-4,4)");
    const s = ops(q);
    expect(s["scale-first"]).toEqual([-4, 3, -12, IM]);
    expect(s["add-equations"]).toEqual([-12, -16, -28, IA]);
    expect(s["x-value"]).toEqual([-28, 7, -4, IM]);
    expect(s["x-term"]).toEqual([2, -4, -8, IM]);
    expect(s["y-value"]).toEqual([-4, -8, 4, IA]);
    expect(ids(q)[0]).toBe("equate");
    expect(ids(q).at(-1)).toBe("solve");
  });
});

describe("alsysx: pairs of equations from a story", () => {
  test("ages: x + y = 36 and x − 3 = 5(y − 3)", () => {
    const q = "gen:alsysx:0,8,5,3";
    // x = 5y − 15 + 3; 5y − 12 + y = 36 → 6y = 36 + 15 − 3 = 48 → y = 8; x = 36 − 8 = 28
    expect(norm(problemOf(q)!.answer)).toBe("(28,8)");
    const s = ops(q);
    expect(s["ages-vw"]).toEqual([5, 3, 15, undefined]);
    expect(s["ages-sum"]![2]).toBe(51);
    expect(s["ages-top"]).toEqual([51, 3, 48, undefined]);
    expect(s["ages-times"]).toEqual([5, 1, 6, undefined]);
    expect(s["ages-y"]).toEqual([48, 6, 8, undefined]);
    expect(s["ages-x"]).toEqual([36, 8, 28, undefined]);
    expect(ids(q)[0]).toBe("model");
    expect(ids(q).at(-1)).toBe("solve");
  });
  test("digits: x + y = 6 and (10y + x) − (10x + y) = −36", () => {
    const q = "gen:alsysx:1,5,1,1";
    // 9(y − x) = −36 → y − x = −36 ÷ 9 = −4; 6 + (−4) = 2 = 2y → y = 1; 6 − (−4) = 10 = 2x → x = 5
    expect(norm(problemOf(q)!.answer)).toBe("(5,1)");
    const s = ops(q);
    expect(s["undo-difference"]).toEqual([-36, 9, -4, IM]);
    expect(s["add-equations"]).toEqual([6, -4, 2, IA]);
    expect(s["y-value"]).toEqual([2, 2, 1, undefined]);
    expect(s["subtract-equations"]).toEqual([6, -4, 10, IA]);
    expect(s["x-value"]).toEqual([10, 2, 5, undefined]);
  });
  test("boat: 1(x + y) = 15 and 2(x − y) = 14", () => {
    const q = "gen:alsysx:2,11,4,1";
    // x + y = 15 ÷ 1 = 15; x − y = 14 ÷ 2 = 7; 15 + 7 = 22 → x = 11; 15 − 7 = 8 → y = 4
    expect(norm(problemOf(q)!.answer)).toBe("(11,4)");
    const s = ops(q);
    expect(s["undo-sum"]).toEqual([15, 1, 15, undefined]);
    expect(s["undo-difference"]).toEqual([14, 2, 7, undefined]);
    expect(s["add-equations"]).toEqual([15, 7, 22, undefined]);
    expect(s["x-value"]).toEqual([22, 2, 11, undefined]);
    expect(s["subtract-equations"]).toEqual([15, 7, 8, undefined]);
    expect(s["y-value"]).toEqual([8, 2, 4, undefined]);
  });
  test("garden: x − y = 11 and 2(x + y) = 34", () => {
    const q = "gen:alsysx:3,3,11,1";
    // x + y = 34 ÷ 2 = 17; 17 + 11 = 28 → x = 14; 17 − 11 = 6 → y = 3
    expect(norm(problemOf(q)!.answer)).toBe("(14,3)");
    const s = ops(q);
    expect(s["undo-sum"]![2]).toBe(17);
    expect(s["add-equations"]).toEqual([17, 11, 28, undefined]);
    expect(s["x-value"]![2]).toBe(14);
    expect(s["subtract-equations"]).toEqual([17, 11, 6, undefined]);
    expect(s["y-value"]).toEqual([6, 2, 3, undefined]);
  });
});

describe("algcd: GCD of two quadratics", () => {
  test("x² − 6x + 8 and x² + 2x − 8", () => {
    const q = "gen:algcd:-2,-4,4";
    // (x − 2)(x − 4): (−2) × (−4) = 8, (−2) + (−4) = −6; (x − 2)(x + 4): (−2) × 4 = −8, (−2) + 4 = 2; common x − 2
    expect(norm(problemOf(q)!.answer)).toBe("x-2");
    const s = ops(q);
    expect(s["pair-product1"]).toEqual([-2, -4, 8, IM]);
    expect(s["pair-sum1"]).toEqual([-2, -4, -6, IA]);
    expect(s["pair-product2"]).toEqual([-2, 4, -8, IM]);
    expect(s["pair-sum2"]).toEqual([-2, 4, 2, IA]);
    expect(ids(q).filter((id) => ["factor1", "factor2", "common"].includes(id))).toEqual(["factor1", "factor2", "common"]);
    // each factorisation's checks come before it
    expect(ids(q).indexOf("pair-sum1")).toBeLessThan(ids(q).indexOf("factor1"));
    expect(ids(q).indexOf("pair-sum2")).toBeLessThan(ids(q).indexOf("factor2"));
  });
});

describe("visibility does not fall back", () => {
  // the share of operations a rehearsal slip changes whose recovery key the solution shows (scripts/slip-visibility.ts).
  // apcarteq: the rest are a Gauss–Jordan worker's halving steps and fraction products, not this method's steps.
  // algcd: the rest are a quadratic-formula worker's discriminant steps; the method factorises by product and sum.
  test.each([["alsysx", 1], ["apcarteq", 0.25], ["algcd", 0.24]] as const)("%s", (fam, at) => {
    const v = visibility(fam, 40, "legacy");
    expect(v.changed).toBeGreaterThan(0);
    expect(v.errors).toEqual([]);
    expect(v.visible / v.changed).toBeGreaterThanOrEqual(at);
  });
});
