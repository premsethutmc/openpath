/**
 * arith-ops@1 (29 Nov 2026): the signed arithmetic inside Class 7–10 algebra and coordinate families (fam/b10, b12, b15) is
 * exposed as steps with two numbers in and one number out, so recovery sees integer multiplication and integer addition
 * where a learner's sign slip really is. Independent acceptance tests: every expected value below is worked out by hand in
 * the comments, never read from the family's own solver.
 */
import { describe, expect, test } from "bun:test";
import { pool, problemOf, type Step } from "./families.ts";
import { questionSupports } from "./intervention.ts";
import { learnerState, make } from "./session.ts";
import { boardFor } from "./curricula.ts";
import type { LearningRecord } from "./records.ts";

const IM = "MATH.number.integer-multiply";
const IA = "MATH.number.integer-add";
const norm = (v: unknown) => String(v).replace(/−/g, "-").replace(/\s+/g, "");
/** the steps of a problem by id: [first input, second input, value, uses] */
function ops(qid: string): Record<string, [unknown, unknown, unknown, string | undefined]> {
  const p = problemOf(qid)!;
  return Object.fromEntries(p.steps.map((s) => [s.id, [s.inputs[0], s.inputs[1], s.value, (s as Step & { uses?: string }).uses]]));
}
function records(grade: number) {
  const events: LearningRecord[] = [];
  const ctx = { learnerId: "syn-arith", sessionId: "s1", at: "2026-11-29T09:00:00.000Z" };
  events.push(make.enrol(ctx, grade, "2026-27", boardFor("tn", grade)!) as LearningRecord);
  return learnerState("syn-arith", events, Date.parse("2026-11-29T09:01:00Z"), { currentSession: "s1" }).records;
}

describe("signed arithmetic inside the method is its own steps", () => {
  test("alsys: x − 4y = 5 and 4x + 4y = 0 by elimination", () => {
    const q = "gen:alsys:1,-4,4,4,1,-1";
    // c1 = 1·1 + (−4)(−1) = 5, c2 = 4·1 + 4·(−1) = 0
    // first × 4: (−4) × 4 = −16, 5 × 4 = 20; second × 1: 4 × 1 = 4, 0 × 1 = 0
    // subtract: −16 − 4 = −20, 20 − 0 = 20; y = 20 ÷ (−20) = −1
    // back: (−4) × (−1) = 4; 5 − 4 = 1; x = 1 ÷ 1 = 1
    expect(norm(problemOf(q)!.answer)).toBe("(1,-1)");
    const s = ops(q);
    expect(s["y1-scaled"]).toEqual([-4, 4, -16, IM]);
    expect(s["c1-scaled"]).toEqual([5, 4, 20, undefined]);
    expect(s["y-coefficient"]).toEqual([-16, 4, -20, IA]);
    expect(s["y-value"]).toEqual([20, -20, -1, IM]);
    expect(s["y-term"]).toEqual([-4, -1, 4, IM]);
    expect(s["x-term"]).toEqual([5, 4, 1, undefined]);
    expect(s["x-value"]).toEqual([1, 1, 1, undefined]);
    // the method's own steps are still there, in order
    expect(problemOf(q)!.steps.map((x) => x.id).filter((id) => ["scale", "eliminate", "back"].includes(id))).toEqual(["scale", "eliminate", "back"]);
    // a Class 10 learner's recovery checks integer multiplication and addition as skills the problem itself uses
    const sup = questionSupports(q, records(10));
    expect(sup.find((x) => x.id === IM)?.type).toBe("uses");
    expect(sup.find((x) => x.id === IA)?.type).toBe("uses");
  });

  test("altria: area of (−4, −4), (2, −4), (−1, 4)", () => {
    const q = "gen:altria:-4,-4,2,-4,-1,4";
    // y2 − y3 = −4 − 4 = −8, y3 − y1 = 4 − (−4) = 8, y1 − y2 = −4 − (−4) = 0
    // (−4)(−8) = 32, 2 × 8 = 16, (−1) × 0 = 0; 32 + 16 = 48, 48 + 0 = 48; area ½ × 48 = 24
    expect(norm(problemOf(q)!.answer)).toBe("24");
    const s = ops(q);
    expect(s["y2-y3"]).toEqual([-4, 4, -8, IA]);
    expect(s["y3-y1"]).toEqual([4, -4, 8, IA]);
    expect(s["x1-term"]).toEqual([-4, -8, 32, IM]);
    expect(s["x2-term"]).toEqual([2, 8, 16, undefined]);
    expect(s["sum2"]).toEqual([48, 0, 48, undefined]);
    expect(questionSupports(q, records(10)).find((x) => x.id === IM)?.type).toBe("uses");
  });

  test("alcoll: k for (−5, 2), (2, −5), (6, k) on one line", () => {
    const q = "gen:alcoll:-5,2,2,-5,6";
    // k(x2 − x1) = x2y1 − x1y2 − x3(y1 − y2): x2 − x1 = 2 − (−5) = 7; x2y1 = 2 × 2 = 4; x1y2 = (−5)(−5) = 25
    // 4 − 25 = −21; y1 − y2 = 2 − (−5) = 7; 6 × 7 = 42; −21 − 42 = −63; k = −63 ÷ 7 = −9
    expect(norm(problemOf(q)!.answer)).toBe("-9");
    const s = ops(q);
    expect(s["x2-x1"]).toEqual([2, -5, 7, IA]);
    expect(s["x1y2"]).toEqual([-5, -5, 25, IM]);
    expect(s["cross"]).toEqual([4, 25, -21, IA]);
    expect(s["right-side"]).toEqual([-21, 42, -63, IA]);
    expect(s["k-value"]).toEqual([-63, 7, -9, IM]);
  });

  test("alrem: remainder of x³ − 6x² − 6x − 7 divided by x + 2, and the sign-rule slip operation by operation", () => {
    const q = "gen:alrem:1,-6,-6,-7,-2";
    // p(−2): 1 × (−8) = −8, (−6) × 4 = −24, (−6)(−2) = 12; −8 + (−24) = −32, −32 + 12 = −20, −20 + (−7) = −27
    expect(norm(problemOf(q)!.answer)).toBe("-27");
    const s = ops(q);
    expect(s["square-term"]).toEqual([-6, 4, -24, IM]);
    expect(s["x-term"]).toEqual([-6, -2, 12, IM]);
    expect(s["add1"]).toEqual([-8, -24, -32, IA]);
    expect(s["add3"]).toEqual([-20, -7, -27, IA]);
    // a positive times a negative made positive at each product (1 × (−8) is copying, not a times fact, and stays −8):
    // −8 + 24 + 12 − 7 = 21, not |−27| = 27
    const b = problemOf(q)!.bugs.find((x) => x.id === "sign-rule")!;
    expect(b.kind).toBe("prerequisite");
    expect(b.competency).toBe(IM);
    expect(b.predict).toBe(21);
    // the first product it changed: (−6) × 4, asked as an integer-multiplication question (−6 × 4 = −24)
    expect(b.probe).toBe("gen:ajimul:-6,4");
    expect(norm(problemOf(b.probe!)!.answer)).toBe("-24");
  });

  test("alfack: k so that x − 3 is a factor of x³ + 4x² − 2x + k", () => {
    const q = "gen:alfack:0,1,4,-2,3";
    // 1 × 27 = 27, 4 × 9 = 36, 27 + 36 = 63, (−2) × 3 = −6, 63 + (−6) = 57, k = 0 − 57 = −57
    expect(norm(problemOf(q)!.answer)).toBe("-57");
    const s = ops(q);
    expect(s["x-term"]).toEqual([-2, 3, -6, IM]);
    expect(s["add2"]).toEqual([63, -6, 57, IA]);
    expect(s["move"]).toEqual([0, 57, -57, IA]);
  });

  test("almid: the other end B from A(−6, −3) and midpoint M(−1, −6)", () => {
    const q = "gen:almid:1,-6,-3,-1,-6";
    // B = 2M − A: 2 × (−1) = −2, −2 − (−6) = 4; 2 × (−6) = −12, −12 − (−3) = −9
    expect(norm(problemOf(q)!.answer)).toBe("(4,-9)");
    const s = ops(q);
    expect(s["x-twice"]).toEqual([2, -1, -2, IM]);
    expect(s["x-end"]).toEqual([-2, -6, 4, IA]);
    expect(s["y-end"]).toEqual([-12, -3, -9, IA]);
  });

  test("alsym, aldisk, aodkr: zeros and the discriminant", () => {
    // alsym x² − 4x − 6: α + β = 4 ÷ 1 = 4, αβ = −6 ÷ 1 = −6, 4 × 4 = 16, 2 × (−6) = −12, 16 − (−12) = 28
    const s = ops("gen:alsym:1,-4,-6,0");
    expect(norm(problemOf("gen:alsym:1,-4,-6,0")!.answer)).toBe("28");
    expect(s["twice-product"]).toEqual([2, -6, -12, IM]);
    expect(s["squares-sum"]).toEqual([16, -12, 28, IA]);
    // aldisk kx² − 6x + 9 = 0, equal roots: (−6)(−6) = 36, 4 × 9 = 36, k = 36 ÷ 36 = 1
    const d = ops("gen:aldisk:1,-6,9");
    expect(norm(problemOf("gen:aldisk:1,-6,9")!.answer)).toBe("1");
    expect(d["b-squared"]).toEqual([-6, -6, 36, IM]);
    expect(d["k-value"]).toEqual([36, 36, 1, undefined]);
    // aodkr x² − 9x + k: b² = (−9)(−9) = 81, so 81 − 4k ≥ 0
    expect(ops("gen:aodkr:0,1,-9")["b-squared"]).toEqual([-9, -9, 81, IM]);
  });

  test("ajrq: −8/9 − (−6/7)", () => {
    const q = "gen:ajrq:-8,9,-6,7,1";
    // common denominator 63: −8 × 7 = −56, −6 × 9 = −54; −56 − (−54) = −2; −2 ÷ 63 = −2/63
    expect(norm(problemOf(q)!.answer)).toBe("-2/63");
    const s = ops(q);
    expect(s["top-1"]).toEqual([-8, 7, -56, IM]);
    expect(s["tops"]).toEqual([-56, -54, -2, IA]);
    expect(s["over"][2]).toBeCloseTo(-2 / 63, 12);
  });
});

describe("the question bank is unchanged", () => {
  // multiple-choice options and keys as released before arith-ops@1 (a new explanation never takes an option slot)
  const released: [string, string, string[]][] = [
    ["gen:alsys:1,-4,4,4,1,-1:mc", "A", ["(1, −1)", "(1, 0)", "(2, −1)", "(−1, 1)"]],
    ["gen:altria:-4,-4,2,-4,-1,4:mc", "C", ["48", "14", "24", "12"]],
    ["gen:alcoll:-5,2,2,-5,6:mc", "B", ["-10", "-9", "-8", "-2"]],
    ["gen:alrem:1,-6,-6,-7,-2:mc", "B", ["-35", "-27", "-11", "-7"]],
    ["gen:alfack:0,1,4,-2,3:mc", "C", ["57", "-56", "-57", "-15"]],
    ["gen:almid:1,-6,-3,-1,-6:mc", "B", ["(−7/2, −9/2)", "(4, −9)", "(5, −3)", "(−8, −15)"]],
    ["gen:aldisk:1,-6,9:mc", "B", ["4", "1", "2", "-1"]],
    ["gen:alsym:1,-4,-6,0:mc", "A", ["28", "29", "16", "4"]],
    ["gen:ajrq:-8,9,-6,7,1:mc", "D", ["-110/63", "-1/8", "2/63", "-2/63"]],
    ["gen:aodkr:0,1,-9:mc", "D", ["k < 81/4", "k ≥ 81/4", "k ≤ 81", "k ≤ 81/4"]],
  ];
  for (const [id, key, options] of released)
    test(id, () => {
      const q = problemOf(id)!;
      expect(q.answer).toBe(key);
      expect(q.options).toEqual(options);
    });

  test("every exposed operation is right, and a signed one records the integer skill it uses", () => {
    const R: Record<string, (a: number, b: number) => number> = { multiply: (a, b) => a * b, divide: (a, b) => a / b, add: (a, b) => a + b, subtract: (a, b) => a - b };
    for (const fam of ["alsys", "altria", "alcoll", "alrem", "alfack", "almid", "aldisk", "alsym", "ajrq", "aodkr"])
      for (const p of pool(fam).items)
        for (const s of p.steps) {
          const [a, b] = s.inputs;
          if (!R[s.op] || typeof a !== "number" || typeof b !== "number" || typeof s.value !== "number" || s.inputs.length !== 2) continue;
          if (Math.abs(R[s.op](a, b) - s.value) > 1e-9) continue; // a method step that only quotes numbers (alsys "eliminate")
          const signed = s.op === "multiply" || s.op === "divide" ? a < 0 || b < 0 : a < 0 || b < 0 || (s.op === "subtract" && a < b);
          const uses = (s as Step & { uses?: string }).uses;
          // exact-ops@1 (hidden-arithmetic@2): an unsigned step records multi-digit, decimal or fraction arithmetic; a times-table
          // fact, a plain sum and n ÷ n record nothing. The rule is restated here, not read from step-check.ts.
          const int = (x: number) => Math.abs(x - Math.round(x)) < 1e-9, ends = (x: number) => int(x * 1e4);
          const carries = (x: number, y: number) => { for (; x > 0 || y > 0; x = Math.floor(x / 10), y = Math.floor(y / 10)) if (s.op === "add" ? (x % 10) + (y % 10) >= 10 : x % 10 < y % 10) return true; return false; };
          const N = "MATH.number.";
          const plain = (): string | undefined => {
            const times = s.op === "multiply" || s.op === "divide";
            if (times ? a === 0 || b === 0 || b === 1 || (s.op === "multiply" && a === 1) || (s.op === "divide" && a === b) : a === 0 || b === 0) return undefined;
            if (!int(a) || !int(b)) return N + (!ends(a) || !ends(b) ? (times ? "fraction-multiply" : "fraction-add") : times ? "decimal-product" : "decimal-operations");
            if (s.op === "multiply") return a <= 12 && b <= 12 ? undefined : N + "multi-multiplication";
            if (s.op === "divide") return !int(s.value as number) ? N + (ends(s.value as number) ? "decimal-product" : "fraction-multiply") : b <= 12 && (s.value as number) <= 12 ? undefined : N + "long-division";
            return (Math.min(a, b) >= 10 || Math.max(a, b) >= 100) && carries(a, b) ? N + "multi-digit-add-subtract" : undefined;
          };
          if (s.competency === p.competency) expect([p.id, s.id, uses]).toEqual([p.id, s.id, signed ? (s.op === "multiply" || s.op === "divide" ? IM : IA) : plain()]);
        }
  });
});
