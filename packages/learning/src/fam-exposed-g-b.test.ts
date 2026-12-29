/**
 * slip-visibility@1 (20 Dec 2026): the arithmetic a rehearsal slip changes is written out as its own steps (two numbers in, one
 * number out) in asaddp, asadd3, asline (fam/b19), atgvar (fam/b20) and aocart (fam/b15), so step-first recovery can see it.
 * Independent acceptance tests: every expected value below is worked out by hand in the comments, never read from the family's
 * own solver. The method's own steps stay, in order, and the answers are unchanged.
 */
import { describe, expect, test } from "bun:test";
import { problemOf, type Step } from "./families.ts";
import { visibility } from "../scripts/slip-visibility";

const M = "MATH.number.";
const IM = `${M}integer-multiply`, IA = `${M}integer-add`, MT = `${M}multiplication-tables`, FA = `${M}fraction-add`, FM = `${M}fraction-multiply`, DP = `${M}decimal-product`;
const norm = (v: unknown) => String(v).replace(/−/g, "-").replace(/\s+/g, "");
type X = Step & { uses?: string; fractions?: boolean };
/** a step by id: [first input, second input, value (rounded to 1e-9), uses ?? competency] */
function ops(qid: string): Record<string, [unknown, unknown, unknown, string]> {
  const r = (v: unknown) => (typeof v === "number" ? Math.round(v * 1e9) / 1e9 : v);
  return Object.fromEntries(problemOf(qid)!.steps.map((s) => [s.id, [r(s.inputs[0]), r(s.inputs[1]), r(s.value), (s as X).uses ?? s.competency]]));
}
const ids = (qid: string) => problemOf(qid)!.steps.map((s) => s.id);
const method = (qid: string) => ids(qid).filter((id) => !id.startsWith("op-"));
const r9 = (x: number) => Math.round(x * 1e9) / 1e9;

describe("hidden arithmetic is its own steps", () => {
  test("asaddp: P(A) = 8/13, P(B) = 7/13, P(A ∩ B) = 4/13; find P(A ∪ B)", () => {
    const q = "gen:asaddp:13,8,7,4,0";
    // 8/13 + 7/13 = 15/13 (a fraction sum: fraction-add); 15/13 − 4/13 = 11/13
    expect(norm(problemOf(q)!.answer)).toBe("11/13");
    const s = ops(q);
    expect(s["op-both"]).toEqual([r9(8 / 13), r9(7 / 13), r9(15 / 13), FA]);
    expect(s["op-add"]).toEqual([r9(15 / 13), r9(4 / 13), r9(11 / 13), FA]);
    expect(problemOf(q)!.steps.filter((x) => x.id.startsWith("op-")).every((x) => (x as X).fractions === true)).toBe(true);
    // each twin comes just before the method step it works out; the method's steps are unchanged, in order
    expect(ids(q)).toEqual(["op-both", "both", "op-add", "add"]);
    expect(s.both).toEqual(["8/13", "7/13", "15/13", "MATH.probability.events"]);
  });

  test("asadd3: exactly one of A, B, C (regions 1, 1, 1, 0, 0, 3)", () => {
    const q = "gen:asadd3:1,1,1,0,0,3,2";
    // r7 = 1 + (1 + 1) mod 3 = 3, r0 = 2 + (1 + 0) mod 5 = 3; N = 3 + 1 + 1 + 1 + 0 + 0 + 3 + 3 = 12
    // P(A) = (1 + 0 + 0 + 3)/12 = 1/3, P(B) = (1 + 0 + 3 + 3)/12 = 7/12, P(C) = (1 + 0 + 3 + 3)/12 = 7/12
    // P(A∩B) = 3/12 = 1/4, P(B∩C) = 6/12 = 1/2, P(A∩C) = 1/4, P(A∩B∩C) = 1/4
    // 1/3 + 7/12 = 11/12; 11/12 + 7/12 = 3/2; 1/4 + 1/2 = 3/4; 3/4 + 1/4 = 1; 2 × 1 = 2; 3/2 − 2 = −1/2;
    // 2 × 1/4 = 1/2; 1/2 + 1/4 = 3/4; −1/2 + 3/4 = 1/4 (= r1 + r2 + r3 = 3 out of 12)
    expect(norm(problemOf(q)!.answer)).toBe("1/4");
    const s = ops(q);
    expect(s["op-singles1"]).toEqual([r9(1 / 3), r9(7 / 12), r9(11 / 12), FA]);
    expect(s["op-singles"]).toEqual([r9(11 / 12), r9(7 / 12), 1.5, FA]);
    expect(s["op-pair-sum1"]).toEqual([0.25, 0.5, 0.75, FA]);
    expect(s["op-pair-sum"]).toEqual([0.75, 0.25, 1, FA]);
    expect(s["op-less-pairs"]).toEqual([1.5, 2, -0.5, IA]);
    expect(s["op-triple2"]).toEqual([2, 0.25, 0.5, FM]);
    expect(s["op-triple3"]).toEqual([0.5, 0.25, 0.75, FA]);
    expect(s["op-exactly-one"]).toEqual([-0.5, 0.75, 0.25, IA]);
    expect(method(q)).toEqual(["singles1", "singles", "pair-sum1", "pair-sum", "pairs2", "less-pairs", "triple2", "triple3", "exactly-one"]);
    // the everyday (counts) form is unchanged: no fraction twins
    expect(problemOf(`${q}:w`)!.steps.some((x) => x.id.startsWith("op-"))).toBe(false);
  });

  test("asline: through A(−6, 1) and B(−2, −1)", () => {
    const q = "gen:asline:-6,1,-2,-1";
    // rise −1 − 1 = −2; run −2 − (−6) = 4; m = −2 ÷ 4 = −1/2 (a quotient with one negative number)
    // m·x₁ = (−1/2)(−6) = 3; c = 1 − 3 = −2; y = −(1/2)x − 2
    expect(norm(problemOf(q)!.answer)).toBe("-(1/2)x-2");
    const s = ops(q);
    expect(s["op-m"]).toEqual([-2, 4, -0.5, IM]);
    expect(s["op-rise"]).toEqual([-1, 1, -2, IA]);
    expect(s["op-run"]).toEqual([-2, -6, 4, IA]);
    expect(s["op-m-x1"]).toEqual([-0.5, -6, 3, IM]);
    expect(ids(q)).toEqual(["op-rise", "op-run", "op-m", "slope", "op-m-x1", "op-c", "intercept", "equation"]);
  });

  test("asline: through A(−6, −6) and B(−1, −3): a slope that is not whole", () => {
    const q = "gen:asline:-6,-6,-1,-3";
    // rise −3 − (−6) = 3; run −1 − (−6) = 5; m = 3 ÷ 5 = 0.6 (a quotient that is not whole); c = −6 − (3/5)(−6) = −12/5
    expect(norm(problemOf(q)!.answer)).toBe("(3/5)x-12/5");
    expect(ops(q)["op-m"]).toEqual([3, 5, 0.6, DP]);
    expect(method(q)).toEqual(["slope", "intercept", "equation"]);
  });

  test("atgvar: variance by step deviation, classes 0–5 … 20–25 with frequencies 2, 3, 10, 7, 3", () => {
    const q = "gen:atgvar:0,0,0,39";
    // the frequencies are the question's own table (what the learner reads), not the solver's working
    expect((problemOf(q)!.figure as unknown as { rows: string[][] }).rows).toEqual([["0–5", "2"], ["5–10", "3"], ["10–15", "10"], ["15–20", "7"], ["20–25", "3"]]);
    // mid-points: 0 + 5 = 5, ÷ 2 = 2.5; 5 + 10 = 15 → 7.5; 10 + 15 = 25 → 12.5 (= A); 15 + 20 = 35 → 17.5; 20 + 25 = 45 → 22.5
    // h = 5, u = −2, −1, 0, 1, 2; u² = 4, 1, 1, 4; fu² = 2 × 4 = 8, 3 × 1 = 3, 7 × 1 = 7, 3 × 4 = 12; Σfu² = 30
    // Σfu = −4 − 3 + 7 + 6 = 6; N = 25; h² = 5 × 5 = 25
    // σ² = h²[Σfu²/N − (Σfu/N)²] = (30 × 25 − 6 × 6) × 5² / 25² = 714 × 1 / (5 × 5) = 714/25 = 28.56
    expect(norm(problemOf(q)!.answer)).toBe("28.56");
    const s = ops(q);
    expect(s["op-ends1"]).toEqual([0, 5, 5, "MATH.statistics.dispersion"]);
    expect(s["op-mid1"]).toEqual([5, 2, 2.5, DP]);
    expect(s["op-ends3"]).toEqual([10, 15, 25, "MATH.statistics.dispersion"]);
    expect(s["op-mid3"]).toEqual([25, 2, 12.5, DP]);
    expect(s["op-mid5"]).toEqual([45, 2, 22.5, DP]);
    // whole-number facts tagged with their skill
    expect(s["fu2-0"]).toEqual([2, 4, 8, MT]);
    expect(s["fu2-4"]).toEqual([3, 4, 12, MT]);
    expect(s["width-square"]).toEqual([5, 5, 25, MT]);
    expect(s["variance-second"]).toEqual([6, 6, 36, MT]);
    expect(s["variance-denominator"]).toEqual([5, 5, 25, MT]);
    expect(s["variance-first"]).toEqual([30, 25, 750, `${M}multi-multiplication`]);
    expect(s.variance).toEqual([714, 25, 28.56, DP]);
    // the mid-points come first; the method's steps are still there in order
    expect(ids(q).slice(0, 10)).toEqual(["op-ends1", "op-mid1", "op-ends2", "op-mid2", "op-ends3", "op-mid3", "op-ends4", "op-mid4", "op-ends5", "op-mid5"]);
    const want = ["op-d1", "op-u1", "op-fu1", "op-sum3", "u-square-0", "fu2-0", "fu2-sum-3", "width-square", "frequency-sum-4", "variance-first", "variance-second", "variance-difference", "variance"];
    expect(ids(q).filter((id) => want.includes(id))).toEqual(want);
  });

  test("aocart: n(A) = 3, n(B) = 7, and n(A × B) = 24 with n(A) = 4", () => {
    // 3 × 7 = 21 ordered pairs, a times-table fact
    expect(norm(problemOf("gen:aocart:3,7,0")!.answer)).toBe("21");
    expect(ops("gen:aocart:3,7,0").pairs).toEqual([3, 7, 21, MT]);
    // 24 ÷ 4 = 6 elements of B, the fact 4 × 6
    expect(norm(problemOf("gen:aocart:4,6,2")!.answer)).toBe("6");
    expect(ops("gen:aocart:4,6,2").pairs).toEqual([24, 4, 6, MT]);
    // relations with n(A) = 3, n(B) = 4: 3 × 4 = 12 pairs, then 2¹² = 4096; the subsets step is still there, after it
    expect(norm(problemOf("gen:aocart:3,4,1")!.answer)).toBe("4096");
    expect(ops("gen:aocart:3,4,1").pairs).toEqual([3, 4, 12, MT]);
    expect(ids("gen:aocart:3,4,1")).toEqual(["pairs", "subsets"]);
  });
});

describe("slip visibility stays at what was reached", () => {
  // asaddp: the misses are all "A but not B" (q = 3), where the method (and the answer) never adds P(A) + P(B)
  const floor: Record<string, number> = { asaddp: 0.74, asadd3: 0.96, asline: 0.84, atgvar: 0.89, aocart: 1 };
  for (const [fam, min] of Object.entries(floor))
    test(fam, () => {
      const r = visibility(fam, 60, "legacy");
      expect(r.changed).toBeGreaterThan(0);
      expect(r.errors).toEqual([]);
      expect(r.visible / r.changed).toBeGreaterThanOrEqual(min);
    }, 60_000);
});
