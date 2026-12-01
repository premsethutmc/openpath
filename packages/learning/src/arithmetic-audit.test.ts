/**
 * hidden-arithmetic@2: independent controls for the audit (arithmetic-audit.ts).
 *
 * Every expectation here is worked by hand in the comment beside it. None is read from the audit, from step-check.ts, from a
 * family's solver or from a baseline file. The synthetic families are written out in this file; where a released family is
 * used, the question is named by its id and its numbers are in the comment.
 *
 *   negative controls   things that are NOT calculations and must not be reported: labels, coincidences, restated numbers,
 *                       a written fraction, a method's constant;
 *   defect mutations    one deliberate defect at a time (a product folded into a text step, a rare branch, a sign reversal,
 *                       a wrong `needs`, a throwing sampler, a missing form) and the exact finding each must produce;
 *   the ratchet         the per-operation comparison catches deterioration inside a family that is already in the baseline.
 */
import { describe, expect, test } from "bun:test";
import { analyse, auditDef, auditFamily, baselineFamily, compare, judge, placementOf, readFigure, readText, sampleFamily, SKILL, specOf, type Baseline, type BaselineFamily, type FamilyAudit, type QSample } from "./arithmetic-audit.ts";
import { problemOf } from "./families.ts";
import type { Def } from "./family-kit.ts";

const M = "MATH.algebra.matrices";
type S = { id: string; op: string; competency: string; inputs: (number | string)[]; value: number | string };
const st = (id: string, op: string, inputs: (number | string)[], value: number | string): S => ({ id, op, competency: M, inputs, value });
/** a family written out here: only what the audit reads */
const fam = (id: string, prompt: (p: number[]) => string, solve: (p: number[]) => { steps: S[]; answer: number | string }, more: Partial<Def> = {}) =>
  ({ id, competency: M, prompt, solve, ...more }) as unknown as Def;
const hidden = (a: FamilyAudit) => a.operations.filter((o) => o.state === "hidden").map((o) => o.sig).sort();
const exposed = (a: FamilyAudit) => a.operations.filter((o) => o.state === "exposed").map((o) => o.sig).sort();

describe("the operation table (independent of step-check.ts)", () => {
  const k = (op: "multiply" | "divide" | "add" | "subtract", a: number, b: number) => { const s = specOf(op, a, b); return [s.cls, s.skill, s.key]; };
  test("signed arithmetic, by the signs of what is combined", () => {
    expect(k("multiply", -3, 9)).toEqual(["signed", SKILL.IM, "IM:multiply:1"]);
    expect(k("multiply", -11, -11)).toEqual(["signed", SKILL.IM, "IM:multiply:2"]);
    expect(k("divide", 72, -9)).toEqual(["signed", SKILL.IM, "IM:divide:1"]);
    expect(k("subtract", 16, -80)).toEqual(["signed", SKILL.IA, "IA:subtract:+-"]);
    expect(k("subtract", -17, -9)).toEqual(["signed", SKILL.IA, "IA:subtract:--"]);
    // 3 − 8 goes below zero: it is 3 + (−8)
    expect(k("subtract", 3, 8)).toEqual(["signed", SKILL.IA, "IA:add:+-"]);
    expect(k("add", -4, -4)).toEqual(["signed", SKILL.IA, "IA:add:--"]);
  });
  test("cancellation to zero and multiplication by −1 are operations, not nothing", () => {
    expect(k("add", 5, -5)).toEqual(["signed", SKILL.IA, "IA:add:+-"]);
    expect(k("multiply", -1, 7)).toEqual(["signed", SKILL.IM, "IM:multiply:1"]);
    expect(k("multiply", -1, -7)).toEqual(["signed", SKILL.IM, "IM:multiply:2"]);
  });
  test("whole numbers: facts, multi-digit work and what is too small to matter", () => {
    expect(k("multiply", 7, 8)).toEqual(["fact", SKILL.MT, "MT:7x8"]);
    expect(k("divide", 56, 7)).toEqual(["fact", SKILL.MT, "MT:7x8"]);
    expect(k("multiply", 21, 21)).toEqual(["multi-digit", SKILL.MM, "MM:2"]);
    expect(k("multiply", 6, 16)).toEqual(["multi-digit", SKILL.MM, "MM:1"]);
    expect(k("divide", 126, 7)).toEqual(["multi-digit", SKILL.LD, "LD:1"]);
    expect(k("divide", 2400, 75)).toEqual(["multi-digit", SKILL.LD, "LD:2"]);
    // 29 + 16: 9 + 6 carries. 144 − 8: 4 − 8 borrows. 40 + 30 and 36 − 25 do neither. 17 + 9 carries but is not two-digit work.
    expect(k("add", 29, 16)).toEqual(["multi-digit", SKILL.MA, "MA:add:carry"]);
    expect(k("subtract", 144, 8)).toEqual(["multi-digit", SKILL.MA, "MA:subtract:borrow"]);
    for (const [op, a, b] of [["add", 40, 30], ["subtract", 36, 25], ["add", 17, 9], ["add", 7, 2], ["multiply", 49, 1], ["divide", 36, 36], ["add", 0, 5], ["multiply", 0, 12]] as const) expect(k(op, a, b)).toEqual(["basic", null, null]);
  });
  test("decimals and fractions", () => {
    expect(k("add", 30, 2.5)).toEqual(["decimal", SKILL.DO, "DO:add"]);
    expect(k("multiply", 36, 0.5)).toEqual(["decimal", SKILL.DP, "DP:multiply"]);
    // 7 ÷ 2 = 3.5 ends; 25 ÷ 6 = 4.1666… does not
    expect(k("divide", 7, 2)).toEqual(["decimal", SKILL.DP, "DP:divide"]);
    expect(k("divide", 25, 6)).toEqual(["fraction", SKILL.FM, "FR:divide"]);
    expect(k("add", 1 / 2, 1 / 3)).toEqual(["fraction", SKILL.FA, "FR:add"]);
  });
});

describe("operands keep their sign and say what they are", () => {
  const read = (t: string) => readText(t, "prompt", "p").map((o) => [o.v, o.role, o.signCertain]);
  test("a minus between two terms is not certainly a sign; a minus after a bracket, '=' or a word is", () => {
    expect(read("3x − 5")).toEqual([[3, "quantity", true], [-5, "quantity", false]]);
    expect(read("x = −5")).toEqual([[-5, "quantity", true]]);
    expect(read("(−3) × 9")).toEqual([[-3, "quantity", true], [9, "quantity", true]]);
    expect(read("16 − (−80)")).toEqual([[16, "quantity", true], [-80, "quantity", true]]);
    expect(read("the answer is −7")).toEqual([[-7, "quantity", true]]);
  });
  test("names, positions, exponents and fractions are not quantities", () => {
    expect(read("x1 + 2.5")).toEqual([[1, "identifier", true], [2.5, "quantity", true]]);
    expect(read("row 1 of A")).toEqual([[1, "identifier", true]]);
    expect(read("x^2 + 3")).toEqual([[2, "index", true], [3, "quantity", true]]);
    expect(read("the 5th term is 12")).toEqual([[5, "index", true], [12, "quantity", true]]);
    const f = readText("3/4 of 20", "prompt", "p");
    expect(f.map((o) => [o.v, o.role, o.frac])).toEqual([[0.75, "fraction", [3, 4]], [20, "quantity", undefined]]);
    // a class interval is written with a dash, not a minus
    expect(read("40–45")).toEqual([[40, "quantity", true], [45, "quantity", true]]);
  });
  test("a table's columns carry their meaning: a Number column is labels, a frequency column is counts", () => {
    const t = readFigure({ type: "table", head: ["Number", "Container", "Cups of water it holds"], rows: [[1, "kettle", 3], [2, "pot", 8]] });
    expect(t.map((o) => [o.v, o.role])).toEqual([[1, "identifier"], [3, "quantity"], [2, "identifier"], [8, "quantity"]]);
    const g = readFigure({ type: "table", head: ["Marks", "Number of students"], rows: [["0 – 5", 3], ["5 – 10", 12]] });
    expect(g.map((o) => [o.v, o.role])).toEqual([[0, "quantity"], [5, "quantity"], [3, "count"], [5, "quantity"], [10, "quantity"], [12, "count"]]);
  });
});

describe("negative controls: what is not a calculation is not reported", () => {
  // Containers numbered 1 to 4 hold c1..c4 cups; the answer is their numbers in order of cups. No arithmetic at all.
  // The cups are chosen so that the old guess fires: 10 ÷ 5 = 2 and 8 ÷ 4 = 2 are both "container 2".
  const cups = fam("zzcups", () => "Put the containers in order from the one that holds the least to the one that holds the most. Write their numbers with commas.",
    (c) => { const order = c.map((x, i) => [x, i + 1]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).join(", "); return { steps: [st("order", "compare cups", c, order)], answer: order }; },
    { figure: ((c: number[]) => ({ type: "table", head: ["Number", "Container", "Cups of water it holds"], rows: c.map((x, i) => [i + 1, `jar ${"abcd"[i]}`, x]) })) as never });
  test("an ordering of labelled containers has no arithmetic, however the cups divide", () => {
    // 5, 10, 3, 8 → least to most: 3 (no. 3), 5 (no. 1), 8 (no. 4), 10 (no. 2) → "3, 1, 4, 2". 10 ÷ 5 = 2 is a label, not a result.
    const a = auditDef(cups, [[5, 10, 3, 8], [4, 8, 2, 6], [10, 5, 20, 15], [8, 4, 12, 2], [6, 3, 9, 12]]);
    expect(a.classification).toBe("no-arithmetic");
    expect(a.operations).toEqual([]);
    expect(a.opaque).toEqual([]);
    expect(a.candidates).toEqual([]);
    expect(a.unexplained).toEqual([]);
  });

  // The answer is the largest frequency, read from the table. In ONE question the frequencies happen to be 3, 4, 12 (3 × 4 = 12).
  const largest = fam("zzlarge", (f) => `The frequencies are ${f.join(", ")}. Which is the largest?`, (f) => ({ steps: [st("pick", "find", f, Math.max(...f))], answer: Math.max(...f) }));
  test("a relation that holds in one question only is a coincidence, not a calculation", () => {
    const a = auditDef(largest, [[3, 4, 12], [5, 9, 7], [11, 2, 6], [8, 13, 4], [6, 5, 14]]);
    expect(hidden(a)).toEqual([]);
    expect(a.classification).toBe("no-arithmetic");
  });

  test("restating a result inside an expression invents no sign change", () => {
    // (−3) × 9 = −27 is a step; the answer writes it as "x − 27". The 27 after the minus is the same −27, not (−1) × (−27).
    const f = fam("zzrest", ([a, b]) => `Simplify x + (${a}) × ${b}.`, ([a, b]) => ({ steps: [st("p", "multiply", [a, b], a * b)], answer: `x − ${-a * b}` }));
    const a = auditDef(f, [[-3, 9], [-4, 6], [-7, 8], [-2, 11]]);
    expect(hidden(a)).toEqual([]);
    expect(exposed(a)).toEqual(["p·multiply·IM:multiply:1"]);
    expect(a.classification).toBe("exposed");
  });

  test("writing a fraction is not dividing", () => {
    // "3 of the 4 parts are shaded" → 3/4. Nothing is divided.
    const f = fam("zzfrac", ([n, d]) => `${n} of the ${d} equal parts are shaded. What fraction is shaded?`, ([n, d]) => ({ steps: [st("write", "write", [n, d], `${n}/${d}`)], answer: `${n}/${d}` }));
    const a = auditDef(f, [[3, 4], [2, 5], [5, 8], [1, 3], [7, 10]]);
    expect(a.operations).toEqual([]);
    expect(a.classification).toBe("no-arithmetic");
  });

  test("a method's constant is not a calculation (the 4 in b² − 4ac)", () => {
    // four-q multiplies the constant 4 by c: 4 is in the same place of the same step in every question
    const f = fam("zzfour", ([c]) => `In x² + 3x + (${c}) = 0, find 4ac.`, ([c]) => ({ steps: [st("four-q", "multiply", [4, c], 4 * c)], answer: 4 * c }));
    const a = auditDef(f, [[-5], [-7], [-9], [-11]]);
    expect(hidden(a)).toEqual([]);
    expect(exposed(a)).toEqual(["four-q·multiply·IM:multiply:1"]);
  });

  test("the option chosen is a position, not a result", () => {
    // sides 6 and 3, 8 and 4, 10 and 5: the ratio is always 2, and the right option is always the one at position 2
    const f = fam("zzopt", ([a, b]) => `Two sides are ${a} cm and ${b} cm. Which rule shows the triangles are similar?`, () => ({ steps: [st("pick", "choose the option", ["Similar by SAS"], 2)], answer: 2 }));
    const a = auditDef(f, [[6, 3], [8, 4], [10, 5], [14, 7]]);
    expect(a.operations).toEqual([]);
    expect(a.classification).toBe("no-arithmetic");
  });

  test("a minus between two numbers is the operation, not a sign: 330 − 78 is a subtraction that borrows", () => {
    // no step at all: the answer is worked in one go. 330 − 78 = 252 (0 − 8 borrows), 512 − 67 = 445, 740 − 96 = 644, 801 − 55 = 746
    const f = fam("zzsub", ([a, b]) => `${a} − ${b} = ?`, ([a, b]) => ({ steps: [], answer: a - b }));
    const a = auditDef(f, [[330, 78], [512, 67], [740, 96], [801, 55]]);
    expect(hidden(a)).toEqual(["answer·subtract·MA:subtract:borrow"]);
    expect(a.signedHidden).toBe(false);
  });

  test("the bottom of a fraction of symbols is how the answer is written", () => {
    expect(readText("5π/4", "answer", "a").map((o) => [o.v, o.role])).toEqual([[5, "quantity"], [4, "index"]]);
    expect(readText("3/4", "answer", "a").map((o) => [o.v, o.role])).toEqual([[0.75, "fraction"]]);
  });

  test("the top or the bottom of a fraction that is given is restated, not worked out", () => {
    // 3 ÷ 3/5: the step multiplies by the bottom, 5. In every question whole ÷ fraction happens to equal that bottom
    // (3 ÷ 3/5 = 5, 2 ÷ 2/7 = 7, 4 ÷ 4/9 = 9): an identity, not a calculation.
    const f = fam("zzbot", ([w, d]) => `Work out ${w} ÷ ${w}/${d}.`, ([w, d]) => ({ steps: [st("flip", "rewrite", [`${w}/${d}`], `${d}/${w}`), st("bottoms", "note", [d], "")], answer: d }));
    const a = auditDef(f, [[3, 5], [2, 7], [4, 9], [5, 6]]);
    expect(hidden(a)).toEqual([]);
  });

  test("a quantity given only in the figure is given, not calculated", () => {
    // the frequencies are in the table, not in the words; the step restates one of them
    const f = fam("zzfig", () => "How many students scored in the first class?", (r) => ({ steps: [st("read", "read", [r[0]], r[0])], answer: r[0] }),
      { figure: ((r: number[]) => ({ type: "table", head: ["Marks", "Number of students"], rows: r.map((x, i) => [`${i * 10} – ${i * 10 + 10}`, x]) })) as never });
    const a = auditDef(f, [[14, 9, 23], [17, 6, 31], [8, 25, 12], [19, 4, 27]]);
    expect(a.operations).toEqual([]);
    expect(a.unexplained).toEqual([]);
    expect(a.classification).toBe("no-arithmetic");
  });
});

describe("defect mutations: each deliberate defect gives its exact finding", () => {
  // (ax + b) × c, then + d. Exposed: a × c, b × c and bc + d are steps. Folded: one text step does it all.
  const P = [[3, -4, 5, 2], [-6, 7, 3, -1], [4, 9, -7, 3], [7, -3, 6, 5], [-8, 5, 4, -2], [5, 6, -9, 4]];
  const lin = (folded: boolean) => fam("zzlin", ([a, b, c, d]) => `Find (${a}x + ${b}) multiplied by ${c}, then add ${d}.`, ([a, b, c, d]) => ({
    steps: [...(folded ? [] : [st("p1", "multiply", [a, c], a * c), st("p2", "multiply", [b, c], b * c), st("s", "add", [b * c, d], b * c + d)]), st("row", "multiply", [`${a}x + ${b}`, `${c}`], `${a * c}x + ${b * c + d}`)],
    answer: `${a * c}x + ${b * c + d}`,
  }));
  test("products and sums as their own steps: exposed, and nothing hidden", () => {
    const a = auditDef(lin(false), P);
    expect(a.classification).toBe("exposed");
    expect(hidden(a)).toEqual([]);
    // by hand over the six questions. Products (steps p1 and p2 are one kind, "p#"): 3 × 5, 7 × 3, 7 × 6 and 5 × 4 are facts;
    // −4 × 5, −6 × 3, 4 × (−7), 9 × (−7), −3 × 6, −8 × 4, 5 × (−9), 6 × (−9) have one negative factor; none has two.
    // Sums: −20 + 2, −63 + 3, −18 + 5, −54 + 4 (negative + positive); 21 + (−1), 20 + (−2) (positive + negative).
    expect(exposed(a)).toEqual(["p#·multiply·IM:multiply:1", "p#·multiply·MT", "s·add·IA:add:+-", "s·add·IA:add:-+"]);
  });
  test("the same arithmetic folded into one text step is not exposed, and the audit says it cannot take the step apart", () => {
    const a = auditDef(lin(true), P);
    expect(exposed(a)).toEqual([]);
    expect(["hidden", "unsupported"]).toContain(a.classification);
    expect(a.classification).not.toBe("no-arithmetic");
    expect(a.classification).not.toBe("exposed");
    // a × c is one operation of two places in the prompt, the same in all six questions: verified, hidden
    expect(hidden(a)).toContain("row·multiply·IM:multiply:1");
  });
  test("the ratchet sees the fold as lost exposure, operation by operation", () => {
    const base: Baseline = { version: "t", families: { zzlin: baselineFamily(auditDef(lin(false), P), () => 3) } };
    const r = compare(base, { zzlin: baselineFamily(auditDef(lin(true), P)) }).regressions;
    expect(r.filter((x) => x.kind === "lost-exposure").map((x) => x.detail.split(" (")[0]).sort()).toEqual(["p#·multiply·IM:multiply:1", "p#·multiply·MT", "s·add·IA:add:+-", "s·add·IA:add:-+"]);
    expect(r.some((x) => x.kind === "worse-classification" || x.kind === "new-hidden-operation" || x.kind === "lost-exposure")).toBe(true);
  });

  // A rare branch: only when c is negative does the method square b out of sight. 1 question in 12.
  const rare = fam("zzrare", ([b, c]) => `For x² + (${b})x + (${c}), find the value the method needs.`, ([b, c]) => ({
    steps: c < 0 ? [st("square", "square", [b], b * b), st("use", "note", ["b²"], "")] : [st("use", "note", ["b"], "")],
    answer: c < 0 ? b * b : b,
  }));
  test("a declared calculation in 1 question of 12 is accepted: no 50% threshold", () => {
    const params = [[-11, -2], ...Array.from({ length: 11 }, (_, i) => [-(i + 2), i + 1])];
    const a = auditDef(rare, params);
    // (−11) × (−11) = 121: two negative factors
    expect(hidden(a)).toEqual(["square·multiply·IM:multiply:2"]);
    const o = a.operations[0];
    expect(o.verified).toBe("declared");
    expect(o.occurrences).toBe(1);
    expect(o.rate).toBe(0.08); // 1 of 12, kept as a priority only
    expect(a.classification).toBe("hidden");
    expect(a.signedHidden).toBe(true);
  });

  // The product of the zeros: k = a × P, written as one "relate" step with a label beside the numbers.
  const zeros = fam("zzzero", ([a, p]) => `The product of the zeros of ${a}x² + x + k is ${p < 0 ? `−${-p}` : p}. Find k.`, ([a, p]) => ({ steps: [st("product", "relate", ["k/a", a, p], a * p)], answer: a * p }));
  test("a law of two places, verified across questions, with its signed key", () => {
    // 2 × (−5) = −10, 3 × (−6) = −18, 5 × (−2) = −10, 4 × (−7) = −28: always one negative factor
    const a = auditDef(zeros, [[2, -5], [3, -6], [5, -2], [4, -7]]);
    expect(hidden(a)).toEqual(["product·multiply·IM:multiply:1"]);
    expect(a.operations[0].verified).toBe("law");
    expect(a.operations[0].rate).toBe(1);
  });
  test("one question alone cannot verify a law: insufficient coverage, never no-arithmetic", () => {
    const a = auditDef(zeros, [[2, -5]]);
    expect(hidden(a)).toEqual([]);
    expect(a.candidates.length).toBe(1);
    expect(a.classification).toBe("insufficient-coverage");
  });

  // Sum of the zeros written straight from the numbers: a + b, where in some questions b = −a.
  const sum = fam("zzsum", ([a, b]) => `The zeros are ${a} and ${b}. Find their sum.`, ([a, b]) => ({ steps: [st("sum", "relate", ["α + β", a, b], a + b)], answer: a + b }));
  test("cancellation to zero is found: 5 + (−5) = 0 is the same hidden addition as 7 + (−3)", () => {
    const qs: QSample[] = [[5, -5], [7, -3], [4, -9], [6, -6]].map((p) => { const s = sum.solve(p); return { form: "typed", params: p, qid: `gen:zzsum:${p.join(",")}`, prompt: sum.prompt(p), steps: s.steps as never, answer: s.answer }; });
    const scans = analyse(qs);
    const zero = scans[0].operations.find((o) => o.state === "hidden")!;
    expect([zero.op, zero.a.v, zero.b.v, zero.v, zero.spec.key]).toEqual(["add", 5, -5, 0, "IA:add:+-"]);
    expect(scans[3].operations.filter((o) => o.state === "hidden").map((o) => [o.a.v, o.b.v, o.v])).toEqual([[6, -6, 0]]);
    expect(scans.every((s) => s.operations.filter((o) => o.state === "hidden").length === 1)).toBe(true);
  });

  // −b/a with a = 1: the step writes the opposite of b. Typed numbers, so the signs are certain.
  const opp = fam("zzopp", ([b]) => `In x² + (${b})x + 6, find the sum of the zeros.`, ([b]) => ({ steps: [st("sum", "relate", ["−b/a", b], -b)], answer: -b }));
  test("a sign reversal is multiplication by −1, with the key of the sign it reverses", () => {
    const a = auditDef(opp, [[5], [-7], [9], [-4]]);
    // (−1) × 5 and (−1) × 9: one negative factor. (−1) × (−7) and (−1) × (−4): two.
    expect(hidden(a)).toEqual(["sum·multiply·IM:multiply:1", "sum·multiply·IM:multiply:2"]);
    expect(a.operations.map((o) => o.occurrences)).toEqual([2, 2]);
  });

  test("an incorrect needs declaration silences nothing, and is reported both ways", () => {
    // declares "no arithmetic" (needs only the matrix skill) while multiplying signed numbers out of sight
    const lying = { ...zeros, id: "zzneeds", needs: [M] } as Def;
    const a = auditDef(lying, [[2, -5], [3, -6], [5, -2], [4, -7]]);
    expect(a.classification).toBe("hidden");
    expect(a.needs.undeclared).toEqual([SKILL.IM]);
    // declares integer addition that no question uses
    const b = auditDef({ ...zeros, id: "zzneeds2", needs: [SKILL.IA, SKILL.IM] } as Def, [[2, -5], [3, -6], [5, -2], [4, -7]]);
    expect(b.needs.undeclared).toEqual([]);
    expect(b.needs.unobserved).toEqual([SKILL.IA]);
  });

  test("a sampler that throws is an audit error, never no-arithmetic", () => {
    const boom = fam("zzboom", () => "?", () => { throw new Error("solver failed"); });
    const a = auditDef(boom, [[1], [2], [3], [4]]);
    expect(a.classification).toBe("audit-error");
    expect(a.errors.length).toBe(4);
    const c = judge(boom, sampleFamily(boom, { candidates: () => { throw new Error("no domain"); } }));
    expect(c.classification).toBe("audit-error");
    expect(c.errors[0].stage).toBe("candidates");
  });
  test("zero samples is unsupported, never no-arithmetic", () => {
    const a = judge(zeros, sampleFamily(zeros, { candidates: () => [] }));
    expect(a.classification).toBe("unsupported");
    expect(a.reasons).toContain("no candidates to sample");
  });
  test("a form that cannot be built is an audit error for the family, even when the typed form is clean", () => {
    const clean = fam("zzform", ([a, b]) => `${a} × ${b} = ?`, ([a, b]) => ({ steps: [st("p", "multiply", [a, b], a * b)], answer: a * b }), { word: (() => "") as never });
    const s = sampleFamily(clean, { candidates: () => [[-3, 9], [-4, 6], [-7, 8], [-2, 11]], build: (qid) => { if (qid.endsWith(":w")) throw new Error("word form broken"); const p = qid.split(":")[2].split(",").map(Number); const v = clean.solve(p); return { prompt: clean.prompt(p), steps: v.steps, answer: v.answer, type: "number" } as never; } });
    const a = judge(clean, s, { gradeOf: () => null });
    expect(a.errors.every((e) => e.form === "word")).toBe(true);
    expect(a.classification).toBe("audit-error");
  });

  test("every-sig@1: an operation that is a step in an unpicked question is still seen (census), and adds nothing else", () => {
    // one solution shape; each question's set of operation keys differs (the times-table fact a × b is part of the key), so the
    // picks are the first eight sets in order and the ninth question, 3 × 4 = 12 then 12 ÷ 2 = 6 (a times-table fact), is left
    // out. Its halving is a step: before every-sig@1 the audit did not see it, and a family whose other questions changed could
    // lose it as an exposure.
    const halves = fam("zzcensus", ([a, b]) => `${a} rows of ${b} chairs; half of them are red. How many red chairs?`, ([a, b]) => ({ steps: [st("p", "multiply", [a, b], a * b), st("half", "divide", [a * b, 2], (a * b) / 2)], answer: (a * b) / 2 }));
    const cs = [[12, 11], [12, 9], [11, 9], [12, 7], [11, 7], [9, 7], [12, 5], [11, 5], [3, 4]];
    const build = (qid: string) => { const p = qid.split(":")[2].split(",").map(Number); const v = halves.solve(p); return { prompt: halves.prompt(p), steps: v.steps, answer: v.answer, type: "number" } as never; };
    const s = sampleFamily(halves, { candidates: () => cs, build });
    // 132 ÷ 2, 108 ÷ 2, 84 ÷ 2, 60 ÷ 2 are long division; 99 ÷ 2, 77 ÷ 2, 63 ÷ 2, 55 ÷ 2 end in .5; only 12 ÷ 2 = 6 is a fact
    expect(s.samples.filter((q) => !q.census).map((q) => q.params.join(","))).toEqual(cs.slice(0, 8).map((p) => p.join(",")));
    expect(s.samples.filter((q) => q.census).map((q) => q.qid)).toEqual(["gen:zzcensus:3,4"]);
    expect(s.coverage.typed).toBe(8);
    const a = judge(halves, s, { gradeOf: () => null });
    expect(exposed(a)).toEqual(["half·divide·DP:divide", "half·divide·LD:1", "half·divide·MT", "p·multiply·MT"]);
    const seen = a.operations.find((o) => o.sig === "half·divide·MT")!;
    expect([seen.occurrences, seen.rate, seen.at]).toEqual([0, 0, [{ qid: "gen:zzcensus:3,4", step: "half" }]]);
    // without the census question the audit is the same in everything but that exposure: the census adds no hidden calculation,
    // opaque step, law, coverage or placement
    const b = judge(halves, { ...s, samples: s.samples.filter((q) => !q.census) }, { gradeOf: () => null });
    expect({ ...a, operations: a.operations.filter((o) => o !== seen) }).toEqual(b);
    // a shape whose picks already show every exposed operation gets no census question (it is sampled exactly as before)
    expect(sampleFamily(halves, { candidates: () => cs.slice(0, 8), build }).samples.some((q) => q.census)).toBe(false);
  });

  test("a word form that prints the result is not affected; one that does not, is", () => {
    // typed: k = a × p out of sight. Word form A prints the product in its story; word form B does not.
    const P4 = [[2, -5], [3, -6], [5, -2], [4, -7]];
    const printed = { ...zeros, id: "zzwa", word: (([a, p]: number[]) => `A debt of ${-p} rupees a day for ${a} days changes the balance by ${a * p}. What is k?`) as never } as Def;
    const silent = { ...zeros, id: "zzwb", word: (([a, p]: number[]) => `A debt of ${-p} rupees a day runs for ${a} days. What is the change, k?`) as never } as Def;
    expect(auditDef(printed, P4, ["typed", "word"]).operations[0].forms).toEqual(["typed"]);
    expect(auditDef(silent, P4, ["typed", "word"]).operations[0].forms).toEqual(["typed", "word"]);
  });
});

describe("the ratchet is per family and per operation", () => {
  const F = (h: Record<string, string>, e: Record<string, number>, c: BaselineFamily["c"] = "partly-hidden", o: string[] = []): BaselineFamily => ({ c, h, e, o });
  const base: Baseline = { version: "t", families: { fam1: F({ "row·multiply·IM:multiply:1": "t" }, { "s·add·IA:add:-+": 3, "p·multiply·MM:1": 2 }) } };
  const kinds = (now: BaselineFamily) => compare(base, { fam1: now }).regressions.map((r) => r.kind).sort();
  test("unchanged: no regression", () => {
    expect(kinds(F({ "row·multiply·IM:multiply:1": "t" }, { "s·add·IA:add:-+": 3, "p·multiply·MM:1": 2 }))).toEqual([]);
  });
  test("a family already in the baseline that hides one more operation fails (membership alone would pass)", () => {
    const now = F({ "row·multiply·IM:multiply:1": "t", "row·add·IA:add:--": "t" }, { "s·add·IA:add:-+": 3, "p·multiply·MM:1": 2 });
    // the version 1 ratchet: "is the family in the baseline?" — yes, so it passed
    expect("fam1" in base.families).toBe(true);
    expect(kinds(now)).toEqual(["new-hidden-operation"]);
  });
  test("the same hidden operation in one more form", () => {
    expect(kinds(F({ "row·multiply·IM:multiply:1": "tw" }, { "s·add·IA:add:-+": 3, "p·multiply·MM:1": 2 }))).toEqual(["more-forms-affected"]);
  });
  test("an exposed operation that is no longer a step", () => {
    expect(kinds(F({ "row·multiply·IM:multiply:1": "t" }, { "p·multiply·MM:1": 2 }))).toEqual(["lost-exposure"]);
    // moved from exposed to hidden: reported once, as lost exposure
    expect(kinds(F({ "row·multiply·IM:multiply:1": "t", "s·add·IA:add:-+": "t" }, { "p·multiply·MM:1": 2 }))).toEqual(["lost-exposure"]);
  });
  test("an exposed operation recovery can no longer follow as far", () => {
    const r = compare(base, { fam1: F({ "row·multiply·IM:multiply:1": "t" }, { "s·add·IA:add:-+": 1, "p·multiply·MM:1": 2 }) }).regressions;
    expect(r).toEqual([{ family: "fam1", kind: "lost-diagnostic-coverage", detail: "s·add·IA:add:-+: recoverable → tagged" }]);
  });
  test("a new opaque step, a worse classification, a new family that hides", () => {
    expect(kinds(F({ "row·multiply·IM:multiply:1": "t" }, { "s·add·IA:add:-+": 3, "p·multiply·MM:1": 2 }, "partly-hidden", ["decode"]))).toEqual(["new-opaque-step"]);
    expect(kinds(F({ "row·multiply·IM:multiply:1": "t" }, { "s·add·IA:add:-+": 3, "p·multiply·MM:1": 2 }, "audit-error"))).toEqual(["worse-classification"]);
    expect(compare(base, { fam1: base.families.fam1, fam2: F({ "x·multiply·MM:2": "t" }, {}, "hidden") }).regressions.map((r) => [r.family, r.kind])).toEqual([["fam2", "new-family-hides"]]);
  });
  test("unmasked@1: a family whose hidden calculations all became steps is not worse for what the audit still cannot read", () => {
    // fam1 was partly-hidden (one hidden product). The product is now a step; the audit still cannot read the rest of the family
    const shown = { "row·multiply·IM:multiply:1": 3, "s·add·IA:add:-+": 3, "p·multiply·MM:1": 2 };
    for (const c of ["unsupported", "insufficient-coverage"] as const) {
      const r = compare(base, { fam1: F({}, shown, c) });
      expect(r.regressions).toEqual([]);
      expect(r.improvements).toContain(`fam1: partly-hidden → ${c} (no verified hidden calculation is left; what remains is what the audit cannot read)`);
    }
    // still caught: a hidden calculation left, a new opaque step, a lost exposure, an audit error, and a family that was clean
    expect(kinds(F({ "row·multiply·IM:multiply:1": "t" }, { "s·add·IA:add:-+": 3, "p·multiply·MM:1": 2 }, "unsupported"))).toEqual(["worse-classification"]);
    expect(kinds(F({}, shown, "unsupported", ["decode"]))).toEqual(["new-opaque-step"]);
    expect(kinds(F({}, { "row·multiply·IM:multiply:1": 3, "p·multiply·MM:1": 2 }, "unsupported"))).toEqual(["lost-exposure"]);
    expect(kinds(F({}, shown, "audit-error"))).toEqual(["worse-classification"]);
    const clean = { version: base.version, families: { fam1: F({}, shown, "exposed") } };
    expect(compare(clean, { fam1: F({}, shown, "unsupported") }).regressions.map((r) => r.kind)).toEqual(["worse-classification"]);
  });
  test("improvements are listed, not failed", () => {
    const r = compare(base, { fam1: F({}, { "s·add·IA:add:-+": 3, "p·multiply·MM:1": 3, "row·multiply·IM:multiply:1": 3 }, "exposed") });
    expect(r.regressions).toEqual([]);
    expect(r.improvements.length).toBe(3);
  });
});

describe("released families (controls named in the audit brief)", () => {
  const sample = (qid: string): QSample => { const p = problemOf(qid)!; return { form: "typed", params: p.params, qid, prompt: p.prompt, figure: (p as { figure?: unknown }).figure, steps: p.steps as never, answer: p.answer }; };
  test("abcupord: cups 3, 8, 10, 5 in containers 1 to 4 — no division between a quantity and a label", () => {
    // gen:abcupord:4,3,1,0: kettle 3, pot 8, jug 10, bottle 5; most to least is 3, 2, 4, 1. Version 1 reported "10 ÷ 5 = 2".
    const [s] = analyse([sample("gen:abcupord:4,3,1,0")]);
    expect(s.operations).toEqual([]);
    expect(s.candidates).toEqual([]);
    expect(s.opaque).toEqual([]);
    const a = auditFamily("abcupord");
    expect(a.classification).toBe("no-arithmetic");
    expect(a.operations).toEqual([]);
    expect(a.coverage.figure).toBe(true);
    expect(a.coverage.word).toBeGreaterThan(0);
    expect(a.coverage.mc).toBeGreaterThan(0);
  });
  test("aqogive: adding frequencies is a sum; 4 × 3 = 12 among the frequencies is nothing", () => {
    // gen:aqogive:0,0,0,0: "how many scored less than 15" = 2 + 7 + 11. The step is add(2, 7, 11) = 20: 2 + 7 = 9, then 9 + 11 = 20.
    const [c] = analyse([sample("gen:aqogive:0,0,0,0")]);
    expect(c.operations.map((o) => [o.state, o.verified, o.op, o.a.v, o.b.v, o.v])).toEqual([["hidden", "declared", "add", 2, 7, 9], ["hidden", "declared", "add", 9, 11, 20]]);
    // gen:aqogive:0,0,10,1: frequencies 3, 12, 9, 5, 11 (version 1: "hides 4 × 3 = 12"). The total 40 is the running sums
    // 3 + 12, 15 + 9, 24 + 5, 29 + 11, each of which is its own step: nothing is hidden, and nothing is multiplied to make 12.
    const [t] = analyse([sample("gen:aqogive:0,0,10,1")]);
    expect(t.operations.filter((o) => o.state === "hidden")).toEqual([]);
    expect(t.operations.some((o) => o.op === "multiply" && o.v === 12)).toBe(false);
    expect(t.operations.filter((o) => o.kind === "running#").map((o) => [o.a.v, o.b.v, o.v])).toEqual([[3, 12, 15], [15, 9, 24], [24, 5, 29], [29, 11, 40]]);
  });
  test("apmmul: every product and sum of S13 is exposed, with its hand-worked key", () => {
    // A = [[−3, −3], [1, −2]], B = [[4, −1], [5, 0]]. Entry (1,1): (−3)(4) = −12, (−3)(5) = −15, −12 + (−15) = −27.
    // Entry (1,2): (−3)(−1) = 3, (−3)(0) = 0, 3 + 0 = 3. Entry (2,1): 1 × 4 = 4, (−2)(5) = −10, 4 + (−10) = −6.
    // Entry (2,2): 1 × (−1) = −1, (−2)(0) = 0, −1 + 0 = −1.
    const [s] = analyse([sample("gen:apmmul:-3,-3,1,-2,4,-1,5,0")]);
    expect(s.operations.filter((o) => o.state === "hidden")).toEqual([]);
    const key = (id: string) => s.operations.find((o) => o.step === id)!.spec.key;
    expect([key("r1c1-p1"), key("r1c1-p2"), key("r1c1-sum1")]).toEqual(["IM:multiply:1", "IM:multiply:1", "IA:add:--"]);
    expect([key("r1c2-p1"), key("r2c1-p2"), key("r2c1-sum1")]).toEqual(["IM:multiply:2", "IM:multiply:1", "IA:add:+-"]);
    expect(s.operations.filter((o) => o.state === "exposed").length).toBe(12);
    expect(auditFamily("apmmul").classification).toBe("exposed");
  });
  test("disc: (−4) × (−4), 4 × (−20) and 16 − (−80) are all steps (b × b was worked out of sight until exposed@3)", () => {
    // x² − 4x − 20: b² = (−4)(−4) = 16 (two negative factors), 4ac = 4 × (−20) = −80, 16 − (−80) = 96
    const [s] = analyse([sample("gen:disc:-4,-20")]);
    expect(s.operations.filter((o) => o.state === "hidden")).toEqual([]);
    expect(s.operations.filter((o) => o.state === "exposed").map((o) => [o.step, o.op, o.a.v, o.b.v, o.v, o.spec.key])).toEqual([["b-times-b", "multiply", -4, -4, 16, "IM:multiply:2"], ["four-q", "multiply", 4, -20, -80, "IM:multiply:1"], ["discriminant", "subtract", 16, -80, 96, "IA:subtract:+-"]]);
    expect(auditFamily("disc").classification).toBe("exposed");
  });
  test("cdist: every step's numbers make its value, and the squares are steps (exposed@3)", () => {
    // (−5, 3) to (−2, −1): across (−2) − (−5) = 3; up (−1) − 3 = −4 (it was written as 4, which is not that subtraction);
    // 3 × 3 = 9 and (−4) × (−4) = 16 (two negative factors); 9 + 16 = 25
    const [s] = analyse([sample("gen:cdist:-5,3,-2,-1")]);
    expect(s.operations.filter((o) => o.state === "exposed").map((o) => [o.step, o.a.v, o.b.v, o.v, o.spec.key])).toEqual([["across", -2, -5, 3, "IA:subtract:--"], ["up", -1, 3, -4, "IA:add:--"], ["across-squared", 3, 3, 9, "MT:3x3"], ["up-squared", -4, -4, 16, "IM:multiply:2"], ["squares", 9, 16, 25, null]]);
    expect(auditFamily("cdist").operations.filter((o) => o.state === "hidden")).toEqual([]);
  });
  test("ahzk: k = a × (product of zeros) is a step, a signed product (it was hidden in a sentence until exposed@3)", () => {
    // gen:ahzk:1,2,-5,1: 2x² + x + k, product −5: k = 2 × (−5) = −10
    expect(problemOf("gen:ahzk:1,2,-5,1")!.answer).toBe("-10");
    const [s] = analyse([sample("gen:ahzk:1,2,-5,1")]);
    expect(s.operations.map((o) => [o.step, o.state, o.a.v, o.b.v, o.v, o.spec.key])).toEqual([["product", "exposed", 2, -5, -10, "IM:multiply:1"]]);
    expect(auditFamily("ahzk").operations.filter((o) => o.state === "hidden")).toEqual([]);
  });
  test("combined solids: the final addition of two volumes is a step, fraction or decimal work (hidden until exposed@3)", () => {
    // gen:amcombv:0,1,2,5: hemisphere 539/6 + cone 385/6 = 924/6 = 154. The step carries the values 89.8333… and 64.1666…
    const [s] = analyse([sample("gen:amcombv:0,1,2,5")]);
    const total = s.operations.find((o) => o.step === "total")!;
    // same-operation@1: two sixths added, like denominators (its own Class 4 skill), not a common denominator to find
    expect([total.state, total.op, total.v, total.spec.cls, total.spec.key, total.spec.skill]).toEqual(["exposed", "add", 154, "fraction", "FL:add", "MATH.number.fraction-add-like"]);
    expect(Math.abs(total.a.v - 539 / 6) < 1e-9 && Math.abs(total.b.v - 385 / 6) < 1e-9).toBe(true);
    const a = auditFamily("amcombv");
    expect(a.operations.filter((o) => o.state === "hidden")).toEqual([]);
    expect(a.operations.filter((o) => o.kind === "total").map((o) => o.cls).sort()).toEqual(expect.arrayContaining(["decimal", "fraction"]));
  });
  test("effective placement is reported apart from the introduction class: apcode and aqsym are Class 12 questions", () => {
    for (const f of ["apcode", "aqsym"]) {
      const a = auditFamily(f);
      expect(a.placement.introduced).toBe(10);
      expect(a.placement.effective).toEqual([12, 12]);
      expect(a.placement.differs).toBe(true);
    }
    // and a family placed where it is introduced
    expect(auditFamily("apmmul").placement).toEqual({ introduced: 10, effective: [10, 10], differs: false });
    // the rule itself, with a stubbed grade: questions placed in 12 for a competency introduced in 10
    expect(placementOf({ id: "x", competency: M }, ["q1", "q2"], (q) => (q === "q1" ? 12 : null))).toEqual({ introduced: 10, effective: [10, 12], differs: true });
  });
});
