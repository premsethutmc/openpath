/**
 * line-ops@1, division-ops@1, zero-ops@1, inequation-ops@1 (29 Nov 2026): the arithmetic that families in b01–b08 and
 * b17–b20 used to hide inside one coarse step is now its own step with two numbers in and one out, so recovery can see a
 * sign or table slip. Independent acceptance tests: every expected value is worked out by hand in the comments, never read
 * from the family's own solver.
 */
import { describe, expect, test } from "bun:test";
import { FAMILIES, problemOf } from "./families.ts";
import { questionSupports } from "./intervention.ts";
import { learnerState, make } from "./session.ts";
import { boardFor } from "./curricula.ts";
import type { LearningRecord } from "./records.ts";

const IM = "MATH.number.integer-multiply";
const IA = "MATH.number.integer-add";
const MT = "MATH.number.multiplication-tables";
const MMUL = "MATH.number.multi-multiplication";
const norm = (v: unknown) => String(v).replace(/−/g, "-").replace(/\s+/g, "");
const step = (qid: string, id: string) => problemOf(qid)!.steps.find((s) => s.id === id)!;
const bug = (qid: string, id: string) => problemOf(qid)!.bugs.find((b) => b.id === id);
const raw = (qid: string, id: string) => { const p = problemOf(qid)!; return FAMILIES.get(p.family)!.bugs(p.params).find((b) => b.id === id); };
const records = (grade: number) => {
  const events: LearningRecord[] = [];
  const ctx = { learnerId: "syn-ops", sessionId: "s1", at: "2026-11-29T09:00:00.000Z" };
  events.push(make.enrol(ctx, grade, "2026-27", boardFor("tn", grade)!) as LearningRecord);
  return learnerState("syn-ops", events, Date.parse("2026-11-29T09:30:00Z"), { currentSession: "s1" }).records;
};

describe("straight lines (b19)", () => {
  test("asline: rise and run with a negative A are integer additions, and the slip is applied difference by difference", () => {
    // A(−6, −6), B(−1, −3): rise = −3 − (−6) = 3, run = −1 − (−6) = 5, m = 3/5, c = −6 − (3/5)(−6) = −6 + 18/5 = −12/5
    const q = "gen:asline:-6,-6,-1,-3";
    expect(norm(problemOf(q)!.answer)).toBe("(3/5)x-12/5");
    expect(step(q, "op-rise")).toMatchObject({ op: "subtract", inputs: [-3, -6], value: 3, uses: IA });
    expect(step(q, "op-run")).toMatchObject({ op: "subtract", inputs: [-1, -6], value: 5, uses: IA });
    // −6 taken away as 6: rise = −3 − 6 = −9, run = −1 − 6 = −7, m = 9/7, c = −6 − (9/7)(−6) = −6 + 54/7 = 12/7
    const b = bug(q, "subtract-negative")!;
    expect(b.kind).toBe("prerequisite");
    expect(b.competency).toBe(IA);
    expect(norm(b.predict)).toBe(norm(["(9/7)x + 12/7"]));
    expect(b.probe).toBe("gen:aiint:-3,-6,1");
    // the probe is a real question on exactly that subtraction: −3 − (−6) = 3
    expect(norm(problemOf(b.probe!)!.answer)).toBe(norm(3));
  });

  test("asline: a whole-number slope shows m·x₁ (a signed product) and y₁ − m·x₁", () => {
    // A(−3, 6), B(6, −3): rise = −3 − 6 = −9, run = 6 − (−3) = 9, m = −1; m·x₁ = (−1)(−3) = 3; c = 6 − 3 = 3
    const q = "gen:asline:-3,6,6,-3";
    expect(norm(problemOf(q)!.answer)).toBe("-x+3");
    expect(step(q, "op-rise")).toMatchObject({ inputs: [-3, 6], value: -9, uses: IA });
    expect(step(q, "op-m-x1")).toMatchObject({ op: "multiply", inputs: [-1, -3], value: 3, uses: IM });
    expect(step(q, "op-c")).toMatchObject({ op: "subtract", inputs: [6, 3], value: 3 });
  });

  test("ascoll: the run from A to C and k are steps too; the slip runs through all three differences", () => {
    // A(−5, −5), B(−4, −3), C(5, k): rise 2, run 1, m = 2; run to C = 5 − (−5) = 10; rise to C = 2 × 10 = 20; k = −5 + 20 = 15
    const q = "gen:ascoll:-5,-5,-4,-3,5";
    expect(norm(problemOf(q)!.answer)).toBe("15");
    expect(step(q, "op-run-c")).toMatchObject({ inputs: [5, -5], value: 10, uses: IA });
    expect(step(q, "op-k")).toMatchObject({ op: "add", inputs: [-5, 20], value: 15, uses: IA });
    // slipped: rise = −3 − 5 = −8, run = −4 − 5 = −9, m = 8/9; run to C = 5 − 5 = 0; k = −5 + 0 = −5
    expect(norm(bug(q, "subtract-negative")!.predict)).toBe(norm(["−5"]));
  });

  test("asperpd: ax₀ + by₀ + c one operation at a time; the sign slip is in the product, not |answer|", () => {
    // (3, −2) and 2x + 5y + 8 = 0: 2 × 3 = 6, 5 × (−2) = −10, 6 + (−10) = −4, −4 + 8 = 4; a² + b² = 4 + 25 = 29; d = 4/√29 = 4√29/29
    const q = "gen:asperpd:2,5,8,3,-2";
    expect(norm(problemOf(q)!.answer)).toBe("4√29/29");
    expect(step(q, "op-by0")).toMatchObject({ op: "multiply", inputs: [5, -2], value: -10, uses: IM });
    expect(step(q, "op-axby")).toMatchObject({ op: "add", inputs: [6, -10], value: -4, uses: IA });
    expect(step(q, "op-axbyc")).toMatchObject({ op: "add", inputs: [-4, 8], value: 4, uses: IA });
    // 5 × (−2) made +10: 6 + 10 + 8 = 24, so 24/√29 = 24√29/29 (the absolute value of the right answer would still be 4√29/29)
    const b = bug(q, "sign-rule")!;
    expect(b.competency).toBe(IM);
    expect(norm(b.predict)).toBe(norm(["24√29/29"]));
    expect(b.probe).toBe("gen:ajimul:5,-2");
    expect(norm(problemOf(b.probe!)!.answer)).toBe(norm(-10));
  });

  test("aspar: the products of both tests are signed steps", () => {
    // 3x − y − 3 = 0 and x + y − 4 = 0: a₂b₁ = 1 × (−1) = −1; a₁b₂ − a₂b₁ = 3 − (−1) = 4; b₁b₂ = (−1)(1) = −1; a₁a₂ + b₁b₂ = 3 + (−1) = 2
    const q = "gen:aspar:3,-1,1,1";
    expect(step(q, "op-a2b1")).toMatchObject({ inputs: [1, -1], value: -1, uses: IM });
    expect(step(q, "op-cross")).toMatchObject({ op: "subtract", inputs: [3, -1], value: 4, uses: IA });
    expect(step(q, "op-dot")).toMatchObject({ op: "add", inputs: [3, -1], value: 2, uses: IA });
    // a product with a factor 0 says nothing about the sign rule: y − 3 = 0 and −6x − 5y − 1 = 0 have a₁ = 0
    expect(problemOf("gen:aspar:0,1,-6,-5")!.steps.some((s) => s.id === "op-a1b2")).toBe(false);
  });

  test("aslineq and asgenf: point–slope and −A/B show their signed arithmetic", () => {
    // through (−2, −2) with slope −2: m·x₁ = (−2)(−2) = 4; c = −2 − 4 = −6; y = −2x − 6
    expect(norm(problemOf("gen:aslineq:0,-2,-2,-2,1")!.answer)).toBe("-2x-6");
    expect(step("gen:aslineq:0,-2,-2,-2,1", "op-m-x1")).toMatchObject({ inputs: [-2, -2], value: 4, uses: IM });
    expect(step("gen:aslineq:0,-2,-2,-2,1", "op-c")).toMatchObject({ inputs: [-2, 4], value: -6, uses: IA });
    // x − 4y − 6 = 0: slope = −1 ÷ (−4) = 1/4
    expect(step("gen:asgenf:0,1,-4,-6,0", "op-slope")).toMatchObject({ op: "divide", inputs: [-1, -4], value: 0.25, uses: IM });
  });

  test("recovery from a straight-line question now reaches the integer arithmetic it uses", () => {
    const r = records(10);
    expect(questionSupports("gen:asline:-6,-6,-1,-3", r).find((s) => s.id === IA)?.type).toBe("uses");
    expect(questionSupports("gen:asperpd:2,5,8,3,-2", r).find((s) => s.id === IM)?.type).toBe("uses");
  });
});

describe("step-deviation variance (b20)", () => {
  test("atgvar: f × u for the classes below A are signed products, Σfu is a running signed sum", () => {
    // mid-points 2.5, 7.5, 12.5, 17.5, 22.5; A = 12.5, h = 5; f = 2, 3, 10, 7, 3 (N = 25)
    // class 1: x − A = 2.5 − 12.5 = −10, u = −10 ÷ 5 = −2, fu = 2 × (−2) = −4; class 2: fu = 3 × (−1) = −3
    // Σfu = −4 + (−3) + 7 + 6 = 6; Σfu² = 8 + 3 + 7 + 12 = 30; σ² = 25 × (30/25 − (6/25)²) = 30 − 36/25 = 714/25 = 28.56
    const q = "gen:atgvar:0,0,0,39";
    expect(norm(problemOf(q)!.answer)).toBe(norm("28.56"));
    expect(step(q, "op-d1")).toMatchObject({ op: "subtract", inputs: [2.5, 12.5], value: -10, uses: IA });
    expect(step(q, "op-u1")).toMatchObject({ op: "divide", inputs: [-10, 5], value: -2, uses: IM });
    expect(step(q, "op-fu1")).toMatchObject({ op: "multiply", inputs: [2, -2], value: -4, uses: IM });
    expect(step(q, "op-sum1")).toMatchObject({ op: "add", inputs: [-4, -3], value: -7, uses: IA });
    // every f × (negative u) made positive: Σf|u| = 4 + 3 + 7 + 6 = 20; σ² = 25 × (30/25 − (20/25)²) = 30 − 16 = 14
    const b = raw(q, "sign-rule")!;
    expect(b.kind).toBe("prerequisite");
    expect(Number(b.predict)).toBeCloseTo(14, 9);
    expect(b.probe).toBe("gen:ajimul:2,-2");
  });
});

describe("b05, b07, b08", () => {
  test("aeineqz: undoing − 3 is 5 − (−3), an integer addition; the kept-sign slip solves x < 5 + (−3)", () => {
    // x − 3 < 5 over whole numbers: 5 − (−3) = 8, so x < 8: 0, 1, …, 7
    const q = "gen:aeineqz:0,1,-3,5,0";
    expect(norm(problemOf(q)!.answer)).toBe("0,1,2,3,4,5,6,7");
    expect(step(q, "move")).toMatchObject({ op: "subtract", inputs: [5, -3], value: 8, uses: IA });
    // −3 moved unchanged: x < 5 + (−3) = 2: 0, 1
    const b = bug(q, "move-keep-sign")!;
    expect(b.competency).toBe(IA);
    expect(b.predict).toEqual([0, 1]);
    expect(b.probe).toBe("gen:aiint:5,-3,1");
    expect(norm(problemOf(b.probe!)!.answer)).toBe(norm(8));
  });

  test("agediv: each divisor × quotient is a multiplication step, tagged by its size", () => {
    // 62 = 48 × 1 + 14 (no product needed), 48 = 14 × 3 + 6: 14 × 3 = 42 (multi-digit), 48 − 42 = 6; answer 6
    const q = "gen:agediv:1,62,48";
    expect(norm(problemOf(q)!.answer)).toBe(norm(6));
    expect(problemOf(q)!.steps.some((s) => s.id === "div1-bq")).toBe(false);
    expect(step(q, "div2-bq")).toMatchObject({ op: "multiply", competency: MMUL, inputs: [14, 3], value: 42 });
    expect(step(q, "div2-r")).toMatchObject({ op: "subtract", inputs: [48, 42], value: 6 });
    // 31 = 4 × 7 + 3 in Euclid(101, 66): 4 × 7 is a times-table fact
    expect(step("gen:agediv:0,101,66", "div4-bq")).toMatchObject({ competency: MT, inputs: [4, 7], value: 28 });
  });

  test("ahzk: the other zero = constant ÷ zero and the sum of the zeros are signed steps", () => {
    // sum of the zeros of 4x² + kx + 8 is −6: −k/4 = −6, so −k = 4 × (−6) = −24 and k = (−1) × (−24) = 24. The relation is
    // itself the multiplication (exposed@3; it stated k in a sentence before), so no separate k-mul step repeats it
    expect(norm(problemOf("gen:ahzk:0,4,-6,8")!.answer)).toBe(norm(24));
    expect(step("gen:ahzk:0,4,-6,8", "k-mul")).toBeUndefined();
    expect(step("gen:ahzk:0,4,-6,8", "sum")).toMatchObject({ op: "multiply", inputs: [4, -6], value: -24, uses: IM });
    // one zero of x² + kx + 30 is −6: the other is 30 ÷ (−6) = −5; sum −6 + (−5) = −11; k = 11
    const q = "gen:ahzk:2,-6,-5,0";
    expect(norm(problemOf(q)!.answer)).toBe(norm(11));
    expect(step(q, "other")).toMatchObject({ op: "divide", inputs: [30, -6], value: -5, uses: IM });
    expect(step(q, "zsum")).toMatchObject({ op: "add", inputs: [-6, -5], value: -11, uses: IA });
  });
});
