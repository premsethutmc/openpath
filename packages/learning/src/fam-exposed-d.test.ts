/**
 * arith-ops@1 (29 Nov 2026): the arithmetic inside Class 6–10 families of fam/b07, b09, b11, b21, b22 and b29 is exposed
 * as steps with two numbers in and one number out, so recovery sees the times-table fact, the multi-digit product, the
 * division or the sign rule a slip really is in. Independent acceptance tests: every expected value below is worked out by
 * hand in the comments, never read from the family's own solver.
 */
import { describe, expect, test } from "bun:test";
import { FAMILIES, problemOf, type Step } from "./families.ts";
import { questionSupports } from "./intervention.ts";
import { learnerState, make } from "./session.ts";
import { boardFor } from "./curricula.ts";
import type { LearningRecord } from "./records.ts";
import { checkFamily, SAMPLE } from "./step-model-audit.ts";
// the step model (step-model.ts) is the one check of a family's steps: none wrong, opaque or of the wrong arity
const stepsHold = (f: string) => expect([f, checkFamily(f, SAMPLE).counts]).toEqual([f, {}]);

const IM = "MATH.number.integer-multiply";
const IA = "MATH.number.integer-add";
const MT = "MATH.number.multiplication-tables";
const MMUL = "MATH.number.multi-multiplication";
const LDIV = "MATH.number.long-division";
const norm = (v: unknown) => String(v).replace(/−/g, "-").replace(/\s+/g, "");
/** the steps of a problem by id: [op, first input, second input, value, competency, uses] */
function ops(qid: string): Record<string, [string, unknown, unknown, unknown, string, string | undefined]> {
  const p = problemOf(qid)!;
  return Object.fromEntries(p.steps.map((s) => [s.id, [s.op, s.inputs[0], s.inputs[1], s.value, s.competency, (s as Step & { uses?: string }).uses]]));
}
const ids = (qid: string) => problemOf(qid)!.steps.map((s) => s.id);
function records(grade: number) {
  const events: LearningRecord[] = [];
  const ctx = { learnerId: "syn-arith-d", sessionId: "s1", at: "2026-11-29T09:00:00.000Z" };
  events.push(make.enrol(ctx, grade, "2026-27", boardFor("tn", grade)!) as LearningRecord);
  return learnerState("syn-arith-d", events, Date.parse("2026-11-29T09:01:00Z"), { currentSession: "s1" }).records;
}

describe("signed arithmetic in Class 10 algebra and coordinates is its own steps (fam/b21)", () => {
  test("auapc: k + 8, k and 2k − 4 in AP", () => {
    const q = "gen:auapc:-4,1,1,2,8,0";
    // 2b = a + c: 2 × 1 = 2 (k's), 2 × 0 = 0; ends: 1 + 2 = 3 k's, 8 + (−4) = 4
    // numbers: 4 − 0 = 4; k's: 2 − 3 = −1; k = 4 ÷ (−1) = −4
    expect(norm(problemOf(q)!.answer)).toBe("-4");
    const s = ops(q);
    expect(s["ends-number"].slice(1, 4)).toEqual([8, -4, 4]);
    expect(s["ends-number"][5]).toBe(IA);
    expect(s["k-coefficient"].slice(1, 4)).toEqual([2, 3, -1]);
    expect(s["k-value"].slice(1, 4)).toEqual([4, -1, -4]);
    expect(s["k-value"][5]).toBe(IM);
    // The AP condition is followed by the arithmetic that collects terms and solves for k.
    expect(ids(q)).toEqual(["condition", "twice-k", "twice-number", "ends-k", "ends-number", "number-side", "k-coefficient", "k-value"]);
    expect(s["twice-k"].slice(0, 4)).toEqual(["multiply", 2, 1, 2]);
    expect(s["twice-number"].slice(0, 4)).toEqual(["multiply", 2, 0, 0]);
    expect(s["ends-k"].slice(0, 4)).toEqual(["add", 1, 2, 3]);
    expect(s["number-side"].slice(0, 4)).toEqual(["subtract", 4, 0, 4]);
    expect(s["k-value"][0]).toBe("divide");
  });

  test("auapk: the 5th term from the end of 20, 16, 12, … (30 terms)", () => {
    const q = "gen:auapk:1,20,-4,30,5";
    // d = 16 − 20 = −4; last term l = 20 + 29 × (−4) = −96
    // 5th from the end: 5 − 1 = 4 steps back; 4 × (−4) = −16; −96 − (−16) = −80 (taking away a negative)
    expect(norm(problemOf(q)!.answer)).toBe("-80");
    const s = ops(q);
    expect(s["difference"].slice(1, 4)).toEqual([16, 20, -4]);
    expect(s["back-by"].slice(1, 4)).toEqual([4, -4, -16]);
    expect(s["back-by"][5]).toBe(IM);
    expect(s["term-back"].slice(1, 4)).toEqual([-96, -16, -80]);
    expect(s["term-back"][5]).toBe(IA);
    // a Class 10 learner's recovery checks integer multiplication and addition as skills this problem uses
    const sup = questionSupports(q, records(10));
    expect(sup.find((x) => x.id === IM)?.type).toBe("uses");
    expect(sup.find((x) => x.id === IA)?.type).toBe("uses");
  }, 60_000);

  test("auqcs: x² − 7x + 8 by completing the square", () => {
    const q = "gen:auqcs:-7,8";
    // h = −7 ÷ 2 = −7/2; b² = (−7) × (−7) = 49; 4c = 4 × 8 = 32; 32 − 49 = −17, so k = −17/4
    expect(norm(problemOf(q)!.answer)).toBe("(-7/2,-17/4)");
    const s = ops(q);
    expect(s["half-b"].slice(1, 4)).toEqual([-7, 2, -3.5]);
    expect(s["b-squared"].slice(1, 4)).toEqual([-7, -7, 49]);
    expect(s["b-squared"][5]).toBe(IM);
    expect(s["four-c"].slice(1, 5)).toEqual([4, 8, 32, MT]);
    expect(s["k-top"].slice(1, 4)).toEqual([32, 49, -17]);
  });

  test("auqcs: the sign slip is predicted operation by operation, as a prerequisite to check", () => {
    // x² − 10x − 15: h = −10 ÷ 2 = −5; 100; 4 × (−15) = −60; −60 − 100 = −160, k = −40
    // a learner who makes negative × positive positive: h = 5, 4 × (−15) = 60, 60 − 100 = −40, k = −10
    const p = [-10, -15];
    expect(norm(problemOf("gen:auqcs:-10,-15")!.answer)).toBe("(-5,-40)");
    const b = FAMILIES.get("auqcs")!.bugs(p).find((x) => x.id === "sign-rule")!;
    expect(b.kind).toBe("prerequisite");
    expect(b.competency).toBe(IM);
    expect(norm(b.predict)).toBe("(5,-10)");
    expect(b.probe).toBeUndefined();
  });

  test("auqsplit: 4x² + 21x − 18 = 0", () => {
    const q = "gen:auqsplit:1,6,4,-3";
    // a × c = 4 × (−18) = −72; the two numbers −3 and 24: (−3) × 24 = −72 and −3 + 24 = 21
    const s = ops(q);
    expect(s["a-times-c"].slice(1, 4)).toEqual([4, -18, -72]);
    expect(s["a-times-c"][5]).toBe(IM);
    expect(s["check-product"].slice(1, 4)).toEqual([-3, 24, -72]);
    expect(s["check-sum"].slice(1, 4)).toEqual([-3, 24, 21]);
    expect(s["check-sum"][5]).toBe(IA);
  });

  test("ausec: (−4, 6) and (6, 11) divided 3 : 2", () => {
    const q = "gen:ausec:-4,6,2,1,3,2";
    // 3 + 2 = 5; x: 3 × 6 = 18, 2 × (−4) = −8, 18 + (−8) = 10, 10 ÷ 5 = 2; y: 33 + 12 = 45, 45 ÷ 5 = 9
    expect(norm(problemOf(q)!.answer)).toBe("(2,9)");
    const s = ops(q);
    expect(s["x-n"].slice(1, 4)).toEqual([2, -4, -8]);
    expect(s["x-n"][5]).toBe(IM);
    expect(s["x-sum"].slice(1, 4)).toEqual([18, -8, 10]);
    expect(s["x-value"].slice(1, 4)).toEqual([10, 5, 2]);
    // 3 × 11 is still a times-table fact (both numbers up to 12)
    expect(s["y-m"].slice(1, 5)).toEqual([3, 11, 33, MT]);
  });
});

describe("multi-digit products, fraction products and divisions are their own steps (fam/b07, b09, b11, b22, b29)", () => {
  test("aifdiv: 2/3 ÷ 4/5 = 2/3 × 5/4", () => {
    // tops 2 × 5 = 10, bottoms 3 × 4 = 12, HCF 2: 10 ÷ 2 = 5, 12 ÷ 2 = 6, so 5/6
    const q = "gen:aifdiv:2,3,4,5";
    expect(norm(problemOf(q)!.answer)).toBe("5/6");
    const s = ops(q);
    expect(s["tops"].slice(1, 5)).toEqual([2, 5, 10, MT]);
    expect(s["bottoms"].slice(1, 5)).toEqual([3, 4, 12, MT]);
    expect(s["simplify-top"].slice(1, 4)).toEqual([10, 2, 5]);
    expect(s["simplify-bottom"].slice(1, 4)).toEqual([12, 2, 6]);
  });

  test("aisector: area of a 90° sector of radius 14 cm", () => {
    // whole circle 22/7 × 14 × 14 = 616; 616 × 90 = 55440; 55440 ÷ 360 = 154
    const q = "gen:aisector:2,4,1";
    expect(norm(problemOf(q)!.answer)).toBe("154");
    const s = ops(q);
    expect(s["area-times"].slice(1, 5)).toEqual([616, 90, 55440, MMUL]);
    expect(s["area-share"].slice(1, 5)).toEqual([55440, 360, 154, LDIV]);
  });

  test("airing: a 4 m path round a 5 m garden", () => {
    // R = 5 + 4 = 9; 9 × 9 = 81; 5 × 5 = 25; 81 − 25 = 56; 3.14 × 56 = 175.84
    const q = "gen:airing:5,4";
    expect(norm(problemOf(q)!.answer)).toBe("175.84");
    const s = ops(q);
    expect(s["outer-square"].slice(1, 5)).toEqual([9, 9, 81, MT]);
    expect(s["inner-square"].slice(1, 5)).toEqual([5, 5, 25, MT]);
  });

  test("akfmean: value × frequency and the running count", () => {
    // table 1: 4, 2: 9, 3: 3, 4: 7, 5: 5 → 4, 18, 9, 28, 25 (sum 84); 4 + 9 = 13, + 3 = 16, + 7 = 23, + 5 = 28; 84 ÷ 28 = 3
    const q = "gen:akfmean:2";
    expect(norm(problemOf(q)!.answer)).toBe("3");
    const s = ops(q);
    expect(s["fx2"].slice(1, 5)).toEqual([2, 9, 18, MT]);
    expect(s["fx4"].slice(1, 4)).toEqual([4, 7, 28]);
    expect(s["count4"].slice(1, 4)).toEqual([23, 5, 28]);
  });

  test("agediv: every quotient is a step; the last, exact division is a fact", () => {
    // 101 = 66 × 1 + 35, 66 = 35 × 1 + 31, 35 = 31 × 1 + 4, 31 = 4 × 7 + 3, 4 = 3 × 1 + 1, 3 = 1 × 3 + 0: 6 divisions
    const q = "gen:agediv:0,101,66";
    expect(norm(problemOf(q)!.answer)).toBe("6");
    const s = ops(q);
    expect(s["div4-q"].slice(0, 4)).toEqual(["quotient", 31, 4, 7]);
    expect(s["div6-q"].slice(0, 5)).toEqual(["divide", 3, 1, 3, MT]);
  });

  test("aqgst: the price before 12% GST from ₹1344", () => {
    // 100% + 12% = 112%; 1% = 1344 ÷ 112 = 12; 100% = 12 × 100 = 1200
    const q = "gen:aqgst:12,0,1,2";
    expect(norm(problemOf(q)!.answer)).toBe("1200");
    const s = ops(q);
    expect(s["one-percent"].slice(1, 5)).toEqual([1344, 112, 12, LDIV]);
    expect(s["hundred-percent"].slice(1, 5)).toEqual([12, 100, 1200, MMUL]);
    // a plan comes first, so the help does not open with the answer
    expect(ids(q)[0]).toBe("plan");
  });

  test("aqrd: ₹100 a month for 6 months at 9%", () => {
    // deposited 100 × 6 = 600; interest 100 × 21 × 9 / 1200 = 15.75; maturity 615.75
    const q = "gen:aqrd:1,0,9,1";
    expect(norm(problemOf(q)!.answer)).toBe("615.75");
    expect(ops(q)["deposited"].slice(1, 5)).toEqual([100, 6, 600, MMUL]);
  });

  test("avfmed: running totals and the middle position", () => {
    // frequencies 1, 4, 3, 3, 2: 1 + 4 = 5, + 3 = 8, + 3 = 11, + 2 = 13; 13 + 1 = 14, half of 14 = 7th value
    const q = "gen:avfmed:0,1,4,3,3,2";
    const s = ops(q);
    expect(s["running4"].slice(1, 4)).toEqual([11, 2, 13]);
    expect(s["plus-one"].slice(1, 4)).toEqual([13, 1, 14]);
    expect(s["half"].slice(1, 4)).toEqual([14, 0.5, 7]);
  });

  test("aksqb and akthink: squares and the number part's division", () => {
    // 21 × 21 = 441, 20 × 20 = 400, 441 − 400 = 41, 41 − 1 = 40
    expect(norm(problemOf("gen:aksqb:20")!.answer)).toBe("40");
    expect(ops("gen:aksqb:20")["bigger"].slice(1, 5)).toEqual([21, 21, 441, MMUL]);
    // 6n + 22, ÷ 2: 22 ÷ 2 = 11
    expect(ops("gen:akthink:2,3,11,2")["share"].slice(1, 4)).toEqual([22, 2, 11]);
  });

  test("the families listed no longer hide arithmetic (aqogive keeps reading its picture's numbers)", () => {
    for (const f of ["aicylv", "aifdiv", "aifword", "aihollow", "airatio", "airhomb", "airing", "aisector", "aisplit", "aiwdiv", "aiwiper", "akfmean", "akodd", "aksqb", "aksqe", "akthink", "agediv", "agfta", "agpfrac", "agtree", "auapc", "auapk", "auqcs", "auqsplit", "ausec", "avfmed", "avpmiss", "aqgst", "aqrd"])
      stepsHold(f);
  }, 60_000);
});
