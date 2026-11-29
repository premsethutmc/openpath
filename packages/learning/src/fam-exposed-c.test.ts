/**
 * arith-ops@1 (29 Nov 2026), b08, b10 and core: the arithmetic that Class 6–10 families did inside one coarse step (a
 * square in Pythagoras, a common denominator, a signed sum in a sequence rule, the HCF division of a fraction) is now its
 * own step with two numbers in and one out, so recovery can see a sign or table slip. Independent acceptance tests: every
 * expected value is worked out by hand in the comments, never read from the family's own solver.
 */
import { describe, expect, test } from "bun:test";
import { problemOf } from "./families.ts";
import { questionSupports } from "./intervention.ts";
import { learnerState, make } from "./session.ts";
import { boardFor } from "./curricula.ts";
import type { LearningRecord } from "./records.ts";

const IM = "MATH.number.integer-multiply";
const IA = "MATH.number.integer-add";
const norm = (v: unknown) => String(v).replace(/−/g, "-").replace(/\s+/g, "");
const step = (qid: string, id: string) => problemOf(qid)!.steps.find((s) => s.id === id)!;
const bug = (qid: string, id: string) => problemOf(qid)!.bugs.find((b) => b.id === id);
const records = (grade: number) => {
  const events: LearningRecord[] = [];
  const ctx = { learnerId: "syn-ops-c", sessionId: "s1", at: "2026-11-29T09:00:00.000Z" };
  events.push(make.enrol(ctx, grade, "2026-27", boardFor("tn", grade)!) as LearningRecord);
  return learnerState("syn-ops-c", events, Date.parse("2026-11-29T09:30:00Z"), { currentSession: "s1" }).records;
};

describe("b08", () => {
  test("ahnth: the number on its own is t₁ − d, a signed subtraction; the slip takes the negative step away as positive", () => {
    // t₁ = 5, tₙ₊₁ = tₙ − 3: tₙ = −3n + (5 − (−3)) = −3n + 8
    const q = "gen:ahnth:5,-3";
    expect(norm(problemOf(q)!.answer)).toBe("-3n+8");
    expect(step(q, "op-constant")).toMatchObject({ op: "subtract", inputs: [5, -3], value: 8, uses: IA });
    // 5 − (−3) done as 5 − 3 = 2: −3n + 2, as a one-item list (a written answer: the released options stay)
    const b = bug(q, "subtract-negative")!;
    expect(b.kind).toBe("prerequisite");
    expect(b.competency).toBe(IA);
    expect((b.predict as unknown as string[]).map(norm)).toEqual(["-3n+2"]);
    expect(b.probe).toBeUndefined();
    // a positive step has nothing to slip on
    expect(bug("gen:ahnth:5,3", "subtract-negative")).toBeUndefined();
  });

  test("ahexp: each term is a × n then + b; a negative a times n made positive is a prerequisite slip", () => {
    // tₙ = −4n + 5: t₁ = −4 + 5 = 1, t₂ = (−4) × 2 + 5 = −8 + 5 = −3, t₃ = −12 + 5 = −7
    const q = "gen:ahexp:0,-4,5";
    expect(norm(problemOf(q)!.answer)).toBe("(1,-3,-7)");
    expect(step(q, "op-times2")).toMatchObject({ op: "multiply", inputs: [-4, 2], value: -8, uses: IM });
    expect(step(q, "op-plus2")).toMatchObject({ op: "add", inputs: [-8, 5], value: -3, uses: IA });
    expect(step(q, "op-times3")).toMatchObject({ inputs: [-4, 3], value: -12 });
    // (−4) × 2 = 8 and (−4) × 3 = 12 (−4 × 1 is copying, not a fact): (1, 13, 17)
    const b = bug(q, "sign-rule")!;
    expect(b.kind).toBe("prerequisite");
    expect(b.competency).toBe(IM);
    expect((b.predict as unknown as string[]).map(norm)).toEqual(["(1,13,17)"]);
  });

  test("ahparx: collecting the x terms and the numbers are subtractions, the numbers' one with a negative", () => {
    // (x + 30)° = (4x − 33)°: x − 4x = 1 − 4 = −3; −33 − 30 = −63; −3x = −63, x = 21
    const q = "gen:ahparx:0,1,4,21,8";
    expect(problemOf(q)!.prompt).toContain("(x + 30)° and (4x − 33)°");
    expect(norm(problemOf(q)!.answer)).toBe("21");
    expect(step(q, "op-x-terms")).toMatchObject({ op: "subtract", inputs: [1, 4], value: -3 });
    expect(step(q, "op-numbers")).toMatchObject({ op: "subtract", inputs: [-33, 30], value: -63, uses: IA });
  });

  test("ahpyth and ahidn: the squares and the identity's parts are products and sums", () => {
    // 7² = 49, 24² = 576, 49 + 576 = 625 = 25²
    expect(norm(problemOf("gen:ahpyth:7,24,0")!.answer)).toBe("25");
    expect(step("gen:ahpyth:7,24,0", "op-square-a")).toMatchObject({ op: "multiply", inputs: [7, 7], value: 49 });
    expect(step("gen:ahpyth:7,24,0", "op-square-b")).toMatchObject({ op: "multiply", inputs: [24, 24], value: 576 });
    // 48² = (50 − 2)²: 2500, 50 × 2 = 100, 2 × 100 = 200, 2500 − 200 = 2300, + 4 = 2304
    const q = "gen:ahidn:1,5,2";
    expect(norm(problemOf(q)!.answer)).toBe("2304");
    expect(step(q, "op-a-squared")).toMatchObject({ inputs: [50, 50], value: 2500 });
    expect(step(q, "op-two-ab")).toMatchObject({ inputs: [2, 100], value: 200 });
    expect(step(q, "op-minus-two-ab")).toMatchObject({ op: "subtract", inputs: [2500, 200], value: 2300 });
    expect(step(q, "op-plus-b-squared")).toMatchObject({ op: "add", inputs: [2300, 4], value: 2304 });
  });

  test("ahfrac: the common denominator and each fraction's new number of x are steps", () => {
    // x/4 + x/6 = 5: LCM(4, 6) = 4 × 3 = 12; 12 ÷ 4 = 3, 12 ÷ 6 = 2; 3x + 2x = 60, x = 12
    const q = "gen:ahfrac:4,6,1,0";
    expect(norm(problemOf(q)!.answer)).toBe("12");
    expect(step(q, "op-lcm")).toMatchObject({ op: "multiply", inputs: [4, 3], value: 12 });
    expect(step(q, "op-part-a")).toMatchObject({ op: "divide", inputs: [12, 4], value: 3 });
    expect(step(q, "op-part-b")).toMatchObject({ op: "divide", inputs: [12, 6], value: 2 });
  });
});

describe("b10 and core", () => {
  test("ajrstd: the HCF, then top ÷ HCF (a signed division) and bottom ÷ HCF", () => {
    // −32/44: HCF 4; −32 ÷ 4 = −8, 44 ÷ 4 = 11: −8/11
    const q = "gen:ajrstd:-8,11,4,0";
    expect(norm(problemOf(q)!.answer)).toBe("-8/11");
    expect(step(q, "op-hcf")).toMatchObject({ op: "hcf", value: 4 });
    expect(step(q, "op-top")).toMatchObject({ op: "divide", inputs: [-32, 4], value: -8, uses: IM });
    expect(step(q, "op-bottom")).toMatchObject({ op: "divide", inputs: [44, 4], value: 11 });
    expect(questionSupports(q, records(7)).find((s) => s.id === IM)?.type).toBe("uses");
  });

  test("ajrline: halfway between −9/5 and −1/7 over a common denominator, doubled bottom, simplified", () => {
    // LCM 35: −9 × 7 = −63, −1 × 5 = −5, −63 + (−5) = −68; halving doubles 35 to 70; HCF(68, 70) = 2: −34/35
    const q = "gen:ajrline:1,-9,5,-1,7";
    expect(norm(problemOf(q)!.answer)).toBe("-34/35");
    expect(step(q, "op-top-1")).toMatchObject({ op: "multiply", inputs: [-9, 7], value: -63, uses: IM });
    expect(step(q, "op-tops")).toMatchObject({ op: "add", inputs: [-63, -5], value: -68, uses: IA });
    expect(step(q, "op-double")).toMatchObject({ inputs: [35, 2], value: 70 });
    expect(step(q, "op-simplify-top")).toMatchObject({ op: "divide", inputs: [-68, 2], value: -34 });
  });

  test("ajfspl: the two parts are checked by a signed product and a signed sum", () => {
    // 10x² + 7x − 12 = (2x + 3)(5x − 4): a × c = −120; parts −8 and 15: (−8) × 15 = −120, −8 + 15 = 7
    const q = "gen:ajfspl:2,3,5,-4";
    expect(norm(problemOf(q)!.answer)).toBe("(3,-4)");
    expect(step(q, "op-pair").value).toEqual([-8, 15]);
    expect(step(q, "op-check-product")).toMatchObject({ op: "multiply", inputs: [-8, 15], value: -120, uses: IM });
    expect(step(q, "op-check-sum")).toMatchObject({ op: "add", inputs: [-8, 15], value: 7, uses: IA });
  });

  test("ajzchk: α + β and αβ of −1/2 and 2/3, and c/a simplified", () => {
    // (2x + 1)(3x − 2) = 6x² − x − 2; α + β = (−1 × 3 + 2 × 2)/6 = 1/6 = −b/a; αβ = −2/6 = −1/3 = c/a
    const q = "gen:ajzchk:2,1,3,-2,0";
    expect(step(q, "op-sum-top-1")).toMatchObject({ op: "multiply", inputs: [-1, 3], value: -3, uses: IM });
    expect(step(q, "op-sum-top")).toMatchObject({ op: "add", inputs: [-3, 4], value: 1, uses: IA });
    expect(step(q, "op-product-top")).toMatchObject({ op: "multiply", inputs: [-1, 2], value: -2 });
    expect(step(q, "op-product-simplify-top")).toMatchObject({ op: "divide", inputs: [-2, 2], value: -1 });
    expect(step(q, "op-c-over-a-bottom")).toMatchObject({ op: "divide", inputs: [6, 2], value: 3 });
  });

  test("ajrcq and ajrcmp: the cross products are steps", () => {
    // −2/3 and −3/5: −2 × 5 = −10, −3 × 3 = −9, bottom 15
    const q = "gen:ajrcq:-2,3,-3,5";
    expect(step(q, "op-top-1")).toMatchObject({ op: "multiply", inputs: [-2, 5], value: -10, uses: IM });
    expect(step(q, "op-top-2")).toMatchObject({ inputs: [-3, 3], value: -9 });
    expect(step(q, "op-bottom")).toMatchObject({ inputs: [3, 5], value: 15 });
    // 3 : 4 and 5 : 8: 3 × 8 = 24, 4 × 5 = 20
    expect(step("gen:ajrcmp:3,4,5,8", "op-ad")).toMatchObject({ inputs: [3, 8], value: 24 });
    expect(step("gen:ajrcmp:3,4,5,8", "op-bc")).toMatchObject({ inputs: [4, 5], value: 20 });
  });

  test("surd: √72 = 6√2 shows 6 × 6 = 36 and 72 ÷ 36 = 2", () => {
    const q = "gen:surd:72";
    expect(problemOf(q)!.answer).toBe("6√2");
    expect(step(q, "op-square")).toMatchObject({ op: "multiply", inputs: [6, 6], value: 36 });
    expect(step(q, "op-rest")).toMatchObject({ op: "divide", inputs: [72, 36], value: 2 });
  });
});
