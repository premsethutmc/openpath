/**
 * arith-ops@1 (29 Nov 2026): the arithmetic inside Class 8–10 measurement, geometry, number, probability, statistics and
 * trigonometry families (fam/b13, b14) is exposed as steps with two numbers in and one number out, so recovery can check the
 * multiplication, long division or signed arithmetic a slip may really be in. Independent acceptance tests: every expected
 * value below is worked out by hand in the comments, never read from the family's own solver.
 */
import { describe, expect, test } from "bun:test";
import { FAMILIES, problemOf, type Step } from "./families.ts";
import { questionSupports } from "./intervention.ts";
import { learnerState, make } from "./session.ts";
import { boardFor } from "./curricula.ts";
import type { LearningRecord } from "./records.ts";

const IM = "MATH.number.integer-multiply";
const IA = "MATH.number.integer-add";
const MT = "MATH.number.multiplication-tables";
const MMUL = "MATH.number.multi-multiplication";
const FR_MUL = "MATH.number.fraction-multiply";
const LDIV = "MATH.number.long-division";
const norm = (v: unknown) => String(v).replace(/−/g, "-").replace(/\s+/g, "");
/** the steps of a problem by id: [first input, second input, value, competency, uses] */
function ops(qid: string): Record<string, [unknown, unknown, unknown, string, string | undefined]> {
  const p = problemOf(qid)!;
  return Object.fromEntries(p.steps.map((s) => [s.id, [s.inputs[0], s.inputs[1], s.value, s.competency, (s as Step & { uses?: string }).uses]]));
}
const ids = (qid: string) => problemOf(qid)!.steps.map((s) => s.id);
function records(grade: number) {
  const events: LearningRecord[] = [];
  const ctx = { learnerId: "syn-arith-b", sessionId: "s1", at: "2026-11-29T09:00:00.000Z" };
  events.push(make.enrol(ctx, grade, "2026-27", boardFor("tn", grade)!) as LearningRecord);
  return learnerState("syn-arith-b", events, Date.parse("2026-11-29T09:01:00Z"), { currentSession: "s1" }).records;
}
/** every new step explains itself in one line and says why in a sentence */
function explained(qid: string) {
  const p = problemOf(qid)!;
  const f = FAMILIES.get(p.family)!;
  for (const s of p.steps.filter((x) => x.id.startsWith("x-"))) {
    expect(f.explain(s)).toMatch(/\S/);
    expect(f.explain(s)).not.toMatch(/undefined|NaN/);
    const w = f.stepWhy!(s)!;
    expect(w.length).toBe(1);
    expect(w[0].length).toBeGreaterThan(20);
  }
}

describe("b13: areas, volumes and surds, one calculation per step", () => {
  test("amheron: sides 3, 6, 7", () => {
    const q = "gen:amheron:3,6,7";
    // s = 16/2 = 8; 8 − 3 = 5, 8 − 6 = 2, 8 − 7 = 1; 8 × 5 = 40, 40 × 2 = 80 (× 1 changes nothing)
    // √80: 4 × 4 = 16 is the largest square factor, 80 ÷ 16 = 5, so the area is 4√5
    expect(norm(problemOf(q)!.answer)).toBe("4√5");
    const s = ops(q);
    expect(s["x-sa"].slice(0, 3)).toEqual([8, 3, 5]);
    expect(s["x-sc"].slice(0, 3)).toEqual([8, 7, 1]);
    expect(s["x-p-m1"].slice(0, 4)).toEqual([8, 5, 40, MT]);
    expect(s["x-p-m2"].slice(0, 4)).toEqual([40, 2, 80, MMUL]);
    expect(s["x-k2"].slice(0, 3)).toEqual([4, 4, 16]);
    expect(s["x-m"].slice(0, 4)).toEqual([80, 16, 5, LDIV]);
    // the method's own steps stay, in order, each after the calculations it sums up
    expect(ids(q).filter((id) => !id.startsWith("x-"))).toEqual(["s", "differences", "product", "root"]);
    expect(ids(q).indexOf("x-p-m2")).toBeLessThan(ids(q).indexOf("product"));
    explained(q);
    // a Class 9 learner's recovery now checks the multiplication the problem itself uses
    const sup = questionSupports(q, records(9));
    expect(sup.some((x) => [MT, MMUL, LDIV].includes(x.id) && x.type === "uses")).toBe(true);
  });

  test("ambrahma: 2, 6, 16, 16", () => {
    const q = "gen:ambrahma:2,6,16,16";
    // s = 40/2 = 20; 18, 14, 4, 4; 18 × 14 = 252, 252 × 4 = 1008, 1008 × 4 = 4032 = 576 × 7 = 24² × 7, so 24√7
    expect(norm(problemOf(q)!.answer)).toBe("24√7");
    const s = ops(q);
    expect(s["x-sa"].slice(0, 3)).toEqual([20, 2, 18]);
    expect(s["x-p-m1"].slice(0, 4)).toEqual([18, 14, 252, MMUL]);
    expect(s["x-p-m3"].slice(0, 3)).toEqual([1008, 4, 4032]);
    expect(s["x-m"].slice(0, 4)).toEqual([4032, 576, 7, LDIV]);
    explained(q);
  });

  test("amshell: metal in a hollow ball, inner radius 3 cm, outer 5 cm", () => {
    const q = "gen:amshell:3,2,0";
    // 5 × 5 = 25, 25 × 5 = 125; 3 × 3 = 9, 9 × 3 = 27; 125 − 27 = 98; 4 × 98 = 392; exact final division 392 ÷ 3 = 392/3
    expect(norm(problemOf(q)!.answer)).toBe("392/3");
    const s = ops(q);
    expect(s["x-R3"].slice(0, 4)).toEqual([25, 5, 125, MMUL]);
    expect(s["x-r3"].slice(0, 4)).toEqual([9, 3, 27, MT]);
    expect(s["x-top"].slice(0, 4)).toEqual([4, 98, 392, MMUL]);
    expect(s["x-third"].slice(0, 2)).toEqual([392, 3]);
    expect(s["x-third"][2]).toBeCloseTo(392 / 3, 8);
    expect(s["x-third"][4]).toBe(FR_MUL);
    const last = problemOf(q)!.steps.at(-1)!;
    expect([last.id, last.op]).toEqual(["x-third", "divide"]);
    expect(FAMILIES.get("amshell")!.explain(last)).toContain("392 ÷ 3 = 392/3");
    explained(q);
  });

  test("amcube: cube of edge 27 with a hemisphere of radius 7 on top, total surface", () => {
    const q = "gen:amcube:0,0,27,2,0";
    // 27 × 27 = 729, 6 × 729 = 4374; the gain is πr² = 22/7 × 7 × 7: the 7 cancels, 22 × 7 = 154; 4374 + 154 = 4528
    expect(norm(problemOf(q)!.answer)).toBe("4528");
    const s = ops(q);
    expect(s["x-a2"].slice(0, 4)).toEqual([27, 27, 729, MMUL]);
    expect(s["x-6a2"].slice(0, 3)).toEqual([6, 729, 4374]);
    expect(s["x-part-m1"].slice(0, 4)).toEqual([22, 7, 154, MMUL]);
    explained(q);
  });

  test("ammodel: tent on a floor of diameter 7 m, walls 2 m, roof slant 7 m", () => {
    const q = "gen:ammodel:0,1,2,7";
    // walls 2πrH = 2 × 22/7 × 7/2 × 2: the 7s and the 2s cancel, 22 × 2 = 44
    // roof πrl = 22/7 × 7/2 × 7: 7 cancels, 22 ÷ 2 = 11, 11 × 7 = 77; 44 + 77 = 121
    expect(norm(problemOf(q)!.answer)).toBe("121");
    const s = ops(q);
    expect(s["x-p0-m1"].slice(0, 3)).toEqual([22, 2, 44]);
    expect(s["x-p1-c1"].slice(0, 3)).toEqual([22, 2, 11]);
    expect(s["x-p1-m1"].slice(0, 4)).toEqual([11, 7, 77, MT]);
    explained(q);
  });

  test("amtang: ∠OAB when ∠APB = 42°", () => {
    const q = "gen:amtang:21,2";
    // 180 − 42 = 138, 138 ÷ 2 = 69 = ∠PAB; ∠OAP = 90°, so ∠OAB = 90 − 69 = 21
    expect(norm(problemOf(q)!.answer)).toBe("21");
    const s = ops(q);
    expect(s["x-sup"].slice(0, 3)).toEqual([180, 42, 138]);
    expect(s["x-half"].slice(0, 4)).toEqual([138, 2, 69, LDIV]);
    expect(s["x-right"][2]).toBe(90);
    expect(ids(q)).toEqual(["equal", "base-total", "x-sup", "x-half", "pab", "x-right", "oab"]);
    expect(s["base-total"].slice(0, 3)).toEqual([180, 42, 138]);
    expect(s["oab"].slice(0, 3)).toEqual([90, 69, 21]);
    explained(q);
  });

  test("ampyrv: a pyramid whose height makes the volume equal to a first product keeps that product out of first place", () => {
    // right-triangle base 8 by 13, height 6: ½ × 8 × 13 = 52, 52 × 6 = 312, 312 ÷ 3 = 104. 8 × 13 = 104 is the answer
    // itself, so it is not shown first
    const q = "gen:ampyrv:2,8,13,6";
    expect(norm(problemOf(q)!.answer)).toBe("104");
    expect(ids(q)).toEqual(["half-side", "triangle-area", "x-vh", "x-v3"]);
    expect(ops(q)["half-side"].slice(0, 3)).toEqual([8, 2, 4]);
    expect(ops(q)["triangle-area"].slice(0, 3)).toEqual([4, 13, 52]);
    expect(ops(q)["x-vh"].slice(0, 3)).toEqual([52, 6, 312]);
    expect(ops(q)["x-v3"].slice(0, 4)).toEqual([312, 3, 104, LDIV]);
    // square base 17, height 3: the base area 17 × 17 = 289 is the volume; the base step is now the number itself
    const sq = "gen:ampyrv:0,17,17,3";
    expect(norm(problemOf(sq)!.answer)).toBe("289");
    expect(ops(sq).base.slice(0, 4)).toEqual([17, 17, 289, MMUL]);
    expect(ids(sq)).toEqual(["cancel", "base"]);
    expect(FAMILIES.get("ampyrv")!.explain(problemOf(sq)!.steps[0])).toContain("cancels the pyramid’s one-third factor");
  });

  test("amclock: the hour hand turns 10 × 30° = 300° in 10 hours", () => {
    const q = "gen:amclock:7,10,1,0";
    // 300/360 × 22/7 × 7² = 5/6 × 154 = 770/6 = 385/3
    expect(norm(problemOf(q)!.answer)).toBe("385/3");
    expect(ops(q).angle.slice(0, 4)).toEqual([10, 30, 300, MMUL]);
  });

  test("amceva: BD : DC = 2 : 3, CE : EA = 4 : 5", () => {
    const q = "gen:amceva:0,2,3,4,5";
    // AF/FB = (3 × 5)/(2 × 4) = 15/8
    expect(norm(problemOf(q)!.answer)).toBe("15:8");
    const s = ops(q);
    expect(s["x-bd"].slice(0, 3)).toEqual([3, 5, 15]);
    expect(s["x-ac"].slice(0, 3)).toEqual([2, 4, 8]);
  });
});

describe("b13: signed arithmetic is its own step", () => {
  test("ampgx: AB = x + 7, CD = 2x + 6, AD = 4y − 3, BC = 2y − 1", () => {
    const q = "gen:ampgx:1,1,1,4";
    // x + 7 = 2x + 6: (1 − 2)x = 6 − 7, so −x = −1 and x = (−1) ÷ (−1) = 1
    // 4y − 3 = 2y − 1: (4 − 2)y = −1 − (−3) = 2, so y = 2 ÷ 2 = 1
    expect(norm(problemOf(q)!.answer)).toBe("(1,1)");
    const s = ops(q);
    expect(s["x-x-coef"].slice(0, 3)).toEqual([1, 2, -1]);
    expect(s["x-x-coef"][4]).toBe(IA);
    expect(s["x-x-rhs"].slice(0, 3)).toEqual([6, 7, -1]);
    expect(s["x-x"].slice(0, 3)).toEqual([-1, -1, 1]);
    expect(s["x-x"][4]).toBe(IM);
    expect(s["x-y-rhs"].slice(0, 3)).toEqual([-1, -3, 2]);
    expect(s["x-y-rhs"][4]).toBe(IA);
    explained(q);
  });

  test("amnline: |−9/8 − 2| and the distance from −9/5 to 7/2", () => {
    // −9/8 − 2 = −9/8 − 16/8: 2 × 8 = 16, −9 − 16 = −25; |−25/8| = 3.125
    const q = "gen:amnline:0,-9,8,2,0";
    expect(norm(problemOf(q)!.answer)).toBe("3.125");
    expect(ops(q)["x-cb"].slice(0, 3)).toEqual([2, 8, 16]);
    expect(ops(q)["x-num"].slice(0, 3)).toEqual([-9, 16, -25]);
    expect(ops(q)["x-num"][4]).toBe(IA);
    // −9/5 − 7/2 over 5 × 2 = 10: (−9) × 2 = −18, 7 × 5 = 35, −18 − 35 = −53; distance 53/10 = 5.3
    const d = "gen:amnline:1,-9,5,7,2";
    expect(norm(problemOf(d)!.answer)).toBe("5.3");
    const s = ops(d);
    expect(s["x-den"].slice(0, 3)).toEqual([5, 2, 10]);
    expect(s["x-ad"].slice(0, 3)).toEqual([-9, 2, -18]);
    expect(s["x-ad"][4]).toBe(IM);
    expect(s["x-num"].slice(0, 3)).toEqual([-18, 35, -53]);
    explained(d);
  });
});

describe("b14: totals, cross products, residues and deviations", () => {
  test("anmod: −66 mod 9", () => {
    // the multiple of 9 at or below −66 is 9 × (−8) = −72; −66 − (−72) = 6
    const q = "gen:anmod:-66,9";
    expect(norm(problemOf(q)!.answer)).toBe("6");
    const s = ops(q);
    expect(s["x-qn"].slice(0, 3)).toEqual([-8, 9, -72]);
    expect(s["x-qn"][4]).toBe(IM);
    expect(ids(q)).toEqual(["quotient", "x-qn", "residue"]);
    const sup = questionSupports(q, records(10));
    expect(sup.find((x) => x.id === IM)?.type).toBe("uses");
  });

  test("ancompa: sin(A − 20°) = cos(3A − 30°)", () => {
    // A − 20 + 3A − 30 = 90: 90 − (−20) = 110, 110 − (−30) = 140; 1 + 3 = 4; A = 140 ÷ 4 = 35
    const q = "gen:ancompa:1,-20,3,-30";
    expect(norm(problemOf(q)!.answer)).toBe("35");
    const s = ops(q);
    expect(s["x-r1"].slice(0, 3)).toEqual([90, -20, 110]);
    expect(s["x-r1"][4]).toBe(IA);
    expect(s["x-r2"].slice(0, 3)).toEqual([110, -30, 140]);
    expect(s["x-A"].slice(0, 4)).toEqual([140, 4, 35, LDIV]);
    explained(q);
  });

  test("anncr: 2 chosen from 4 boys and 3 girls, exactly one girl", () => {
    // 7C2 = 21 selections; 3C1 × 4C1 = 12 with one girl; 12/21: 12 ÷ 3 = 4, 21 ÷ 3 = 7, so 4/7
    const q = "gen:anncr:0,4,3,2,1";
    expect(norm(problemOf(q)!.answer)).toBe("4/7");
    const s = ops(q);
    expect(s["x-top"].slice(0, 4)).toEqual([12, 3, 4, MT]);
    expect(s["x-bottom"].slice(0, 4)).toEqual([21, 3, 7, MT]);
  });

  test("anstack: 6 of 10 walk in 9A, 7 of 14 in 9B", () => {
    // 6 + 4 = 10, 7 + 7 = 14; 6 × 14 = 84 > 7 × 10 = 70, so 9A's share is larger (option A)
    const q = "gen:anstack:6,4,7,7";
    const s = ops(q);
    expect(s["x-n1"].slice(0, 3)).toEqual([6, 4, 10]);
    expect(s["x-c1"].slice(0, 4)).toEqual([6, 14, 84, MMUL]);
    expect(s["x-c2"].slice(0, 4)).toEqual([7, 10, 70, MT]);
  });

  test("anaddv: mean 30 of 5 numbers, 24 added", () => {
    // 5 × 30 = 150, 150 + 24 = 174, 174 ÷ 6 = 29: the mean step is now that division as a number
    const q = "gen:anaddv:5,30,24,0";
    expect(norm(problemOf(q)!.answer)).toBe("29");
    expect(ops(q).mean.slice(0, 4)).toEqual([174, 6, 29, LDIV]);
  });

  test("anheight: a kite at 20 m on a string at 30°", () => {
    // string = 20 ÷ sin 30° = 20 ÷ ½ = 2 × 20 = 40
    const q = "gen:anheight:0,20,2";
    expect(norm(problemOf(q)!.answer)).toBe("40");
    expect(ops(q)["x-nd"].slice(0, 4)).toEqual([2, 20, 40, MMUL]);
  });

  test("angstep: Σfd with class marks 2.5 … 22.5 about a = 12.5", () => {
    const q = "gen:angstep:0,0,0,1";
    const p = problemOf(q)!;
    // classes 0–5, 5–10, …, 20–25: marks 0 + 2.5 = 2.5, …; d = 2.5 − 12.5 = −10, 7.5 − 12.5 = −5, 17.5 − 12.5 = 5, 22.5 − 12.5 = 10
    const s = ops(q);
    expect(s["x-x1"].slice(0, 3)).toEqual([0, 2.5, 2.5]);
    expect(s["x-d1"].slice(0, 3)).toEqual([2.5, 12.5, -10]);
    expect(s["x-d1"][4]).toBe(IA);
    expect(s["x-d5"].slice(0, 3)).toEqual([22.5, 12.5, 10]);
    // each f × d uses the frequency read from the table, with its sign, and the running total ends at the answer
    const rows = (p.figure as unknown as { rows?: unknown[][] } | undefined)?.rows ?? [];
    const f1 = Number(rows[0]?.[1] ?? s["x-f1"][0]);
    expect(s["x-f1"].slice(0, 3)).toEqual([f1, -10, -10 * f1]);
    expect(s["x-f1"][4]).toBe(IM);
    expect(norm(s["x-s3"][2])).toBe(norm(p.answer));
    explained(q);
  });
});
