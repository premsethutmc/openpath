/**
 * hidden-arithmetic@2: the connected pipeline, checked on named questions with hand-worked expectations.
 *
 * arithmeticTag → operationTagged (the step's competency or `uses`) → questionSupports → opKey → a candidate question that may be
 * asked → the step check's selection. A calculation is "recoverable" only when every link holds; each test names the link.
 * Expected skills and keys are worked in the comments from the numbers of the question, not read from step-check.ts.
 */
import { describe, expect, test } from "bun:test";
import { auditFamily, SKILL, specOf } from "./arithmetic-audit.ts";
import { coverageOf, referenceLearner, stagesOf } from "./arithmetic-pipeline.ts";
import { question } from "./content.ts";
import { explainStep, problemOf } from "./families.ts";
import { graph } from "./graph.ts";
import { questionSupports } from "./intervention.ts";
import { questionSteps } from "./evidence.ts";
import { DEC_OPS, DEC_PROD, FR_ADD, FR_MUL, IA, IM, keysOf, LDIV, MDAS, MMUL, MT, opKey, operationSkill, promptStep, STEP_KEY_LIMIT, stepCheck, writtenStep, type StepCheckDeps } from "./step-check.ts";
import type { Attempt, LearnerRecords } from "./records.ts";

const step = (qid: string, id: string) => problemOf(qid)!.steps.find((s) => s.id === id)! as { id: string; op: string; competency: string; uses?: string; inputs: number[]; value: number };
const S13 = "gen:apmmul:-3,-3,1,-2,4,-1,5,0";
/** the two numbers of a plain calculation prompt: "−13 × 7 = ?", "(−26) + 29 = ?", "120 ÷ 25 = ?" */
const numbersOf = (qid: string) => { const m = /\(?(−?\d+(?:\.\d+)?)\)?\s*([×÷+−])\s*\(?(−?\d+(?:\.\d+)?)\)?\s*=\s*\?/.exec(question(qid).prompt)!; return { a: Number(m[1].replace("−", "-")), op: m[2], b: Number(m[3].replace("−", "-")) }; };
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** top/bottom written as a decimal ends exactly when the bottom, in lowest terms, has no prime factor but 2 and 5 (school rule) */
const endsAsDecimal = (top: number, bottom: number) => { let r = bottom / gcd(top, bottom); for (const p of [2, 5]) while (r % p === 0) r /= p; return r === 1; };
/** a plain calculation with decimals or fractions, read from the question's own prompt (independently of step-check.ts):
 *  "5.7 × 1.4 = ?", "5 × 4/7 = ? (A fraction is fine.)", "1/5 + 3/8 = ?", "Work out 7.7 + 5.82." */
function plain(qid: string) {
  const prompt = question(qid.replace(/:mc$/, "")).prompt;
  const m = /^(Work out )?(\S+) ([×÷+−]) (\S+?)(?: = \?|\.(?: |$))/.exec(prompt)!;
  const read = (t: string) => { const f = /^(\d+)\/(\d+)$/.exec(t); return { v: f ? Number(f[1]) / Number(f[2]) : Number(t), frac: f ? ([Number(f[1]), Number(f[2])] as [number, number]) : null, decimal: /^\d+\.\d+$/.test(t) }; };
  const a = read(m[2]), b = read(m[4]);
  return { form: m[1] ? "Work out" : "= ?", op: m[3], a: a.v, b: b.v, aFrac: a.frac, bFrac: b.frac, fraction: !!(a.frac || b.frac), decimal: a.decimal || b.decimal };
}

describe("exact-ops@1: what a step is filed under (production, against hand-worked expectations)", () => {
  test("operationSkill beyond the sign rules and whole-number products", () => {
    // unchanged: 4 × (−20) is integer multiplication, 7 × 8 a fact, 6 × 16 multi-digit, 2400 ÷ 75 long division
    expect(operationSkill({ op: "multiply", inputs: [4, -20], value: -80 })).toBe(IM);
    expect(operationSkill({ op: "multiply", inputs: [7, 8], value: 56 })).toBe(MT);
    expect(operationSkill({ op: "multiply", inputs: [6, 16], value: 96 })).toBe(MMUL);
    expect(operationSkill({ op: "divide", inputs: [2400, 75], value: 32 })).toBe(LDIV);
    // new: 30 + 2.5 and 36 × 0.5 are decimal work; 7 ÷ 2 = 3.5 is a decimal quotient; 25 ÷ 6 does not end: a fraction
    expect(operationSkill({ op: "add", inputs: [30, 2.5], value: 32.5 })).toBe(DEC_OPS);
    expect(operationSkill({ op: "multiply", inputs: [36, 0.5], value: 18 })).toBe(DEC_PROD);
    expect(operationSkill({ op: "divide", inputs: [7, 2], value: 3.5 })).toBe(DEC_PROD);
    expect(operationSkill({ op: "divide", inputs: [25, 6], value: 25 / 6 })).toBe(FR_MUL);
    expect(operationSkill({ op: "add", inputs: [5, 25 / 6], value: 5 + 25 / 6 })).toBe(FR_ADD);
    // 29 + 16 carries, 144 − 8 borrows; 40 + 30, 36 − 25, 17 + 9 and 7 + 2 are not multi-digit work
    expect(operationSkill({ op: "add", inputs: [29, 16], value: 45 })).toBe(MDAS);
    expect(operationSkill({ op: "subtract", inputs: [144, 8], value: 136 })).toBe(MDAS);
    for (const [op, a, b] of [["add", 40, 30], ["subtract", 36, 25], ["add", 17, 9], ["add", 7, 2]] as const) expect(operationSkill({ op, inputs: [a, b], value: op === "add" ? a + b : a - b })).toBeNull();
    // a step whose value is not its operation is not arithmetic at all
    expect(operationSkill({ op: "subtract", inputs: [-1, 3], value: 4 })).toBeNull();
  });
  test("exact-operation keys for multi-digit, decimal and fraction steps", () => {
    const key = (competency: string, op: string, a: number, b: number, v: number) => opKey({ op, competency, inputs: [a, b], value: v });
    expect(key(MMUL, "multiply", 6, 16, 96)).toBe("MM:1"); // by a one-digit number
    expect(key(MMUL, "multiply", 21, 21, 441)).toBe("MM:2"); // by a two-digit number
    expect(key(LDIV, "divide", 126, 7, 18)).toBe("LD:1");
    expect(key(LDIV, "divide", 2400, 75, 32)).toBe("LD:2");
    expect(key(MDAS, "add", 29, 16, 45)).toBe("MA:add:carry");
    expect(key(MDAS, "subtract", 144, 8, 136)).toBe("MA:subtract:borrow");
    expect(key(DEC_OPS, "add", 30, 2.5, 32.5)).toBe("DO:add");
    expect(key(DEC_PROD, "divide", 7, 2, 3.5)).toBe("DP:divide");
    expect(key(FR_MUL, "divide", 25, 6, 25 / 6)).toBe("FR:divide");
    // a fact inside a long-division problem has no long-division key; 49 × 1 and 36 ÷ 36 have none
    expect(key(LDIV, "divide", 56, 7, 8)).toBeNull();
    expect(key(MMUL, "multiply", 49, 1, 49)).toBeNull();
    expect(key(LDIV, "divide", 36, 36, 1)).toBeNull();
    // the old keys are unchanged
    expect(key(IM, "multiply", 4, -20, -80)).toBe("IM:multiply:1");
    expect(key(IA, "subtract", 16, -80, 96)).toBe("IA:subtract:+-");
    expect(key(MT, "divide", 56, 7, 8)).toBe("MT:7x8");
  });
  test("production keys and the audit's independent table agree on every case above", () => {
    for (const [op, a, b] of [["multiply", 4, -20], ["subtract", 16, -80], ["multiply", 6, 16], ["multiply", 21, 21], ["divide", 126, 7], ["divide", 2400, 75], ["add", 29, 16], ["subtract", 144, 8], ["add", 30, 2.5], ["divide", 7, 2], ["divide", 25, 6]] as const) {
      const spec = specOf(op, a, b), v = op === "multiply" ? a * b : op === "divide" ? a / b : op === "add" ? a + b : a - b;
      expect([op, a, b, operationSkill({ op, inputs: [a, b], value: v }), opKey({ op, competency: spec.skill!, inputs: [a, b], value: v })]).toEqual([op, a, b, spec.skill, spec.key]);
    }
  });
  test("a step of another skill records the arithmetic it uses; a times-table fact and a same-class skill do not", () => {
    // aodkr x² + kx + 49: 4 × 49 = 196 is multi-digit multiplication inside the discriminant
    expect(step("gen:aodkr:1,1,49", "four-ac")).toMatchObject({ inputs: [4, 49], value: 196, uses: MMUL });
    // angstep: class mark 5 + 2.5 = 7.5 is decimal addition inside grouped statistics; 12 × 5 = 60 is a fact
    expect(step("gen:angstep:0,0,0,1", "x-x2")).toMatchObject({ inputs: [5, 2.5], value: 7.5, uses: DEC_OPS });
    expect(step("gen:angstep:0,0,0,1", "x-f4").uses).toBeUndefined();
    // the sign rules still come first: 6 × (−10) uses integer multiplication, not multi-digit
    expect(step("gen:angstep:0,0,0,1", "x-f1")).toMatchObject({ inputs: [6, -10], value: -60, uses: IM });
    // a Class 4 long-division question does not "use" long division: it is long division
    expect(problemOf("gen:ldiv:18,7")!.steps.every((s) => !(s as { uses?: string }).uses)).toBe(true);
  });
});

describe("written-numbers@1: a decimal or fraction calculation in a prompt is a step (hand-worked)", () => {
  const read = (prompt: string, competency: string) => { const s = writtenStep(prompt, competency)!; return s && { op: s.op, inputs: s.inputs, value: s.value, fractions: !!s.fractions, key: opKey(s) }; };
  test("decimals: the two ways the decimal questions are written", () => {
    // 5.7 × 1.4: 57 × 14 = 798, two decimal places: 7.98. Decimal multiplication.
    const m = read("5.7 × 1.4 = ?", DEC_PROD);
    expect([m.op, m.inputs, m.fractions, m.key]).toEqual(["multiply", [5.7, 1.4], false, "DP:multiply"]);
    expect(m.value as number).toBeCloseTo(7.98, 9);
    // 17.4 − 1.29 = 17.40 − 1.29 = 16.11; 7.7 + 5.82 = 13.52. Decimal subtraction and addition.
    const d = read("Work out 17.4 − 1.29.", DEC_OPS), a = read("Work out 7.7 + 5.82.", DEC_OPS);
    expect([d.op, d.inputs, d.key]).toEqual(["subtract", [17.4, 1.29], "DO:subtract"]);
    expect(d.value as number).toBeCloseTo(16.11, 9);
    expect([a.op, a.inputs, a.key]).toEqual(["add", [7.7, 5.82], "DO:add"]);
    expect(a.value as number).toBeCloseTo(13.52, 9);
    // 32.8 ÷ 8 = 4.1 and 0.04 × 1000 = 40 are decimal division and multiplication
    expect(read("32.8 ÷ 8 = ?", DEC_PROD).key).toBe("DP:divide");
    expect(read("0.04 × 1000 = ?", DEC_PROD).key).toBe("DP:multiply");
    // the multiple-choice wording of the same question reads the same
    expect(read("Work out 4.7 + 7.95. Choose one.", DEC_OPS).inputs).toEqual([4.7, 7.95]);
  });
  test("fractions: written fractions are fraction work even when they end as decimals", () => {
    // 1/5 + 3/8 = 8/40 + 15/40 = 23/40. As numbers 0.2 and 0.375 both end; the child sees fractions: fraction addition.
    const a = read("1/5 + 3/8 = ? (A fraction is fine.)", FR_ADD);
    expect([a.op, a.inputs, a.fractions, a.key]).toEqual(["add", [1 / 5, 3 / 8], true, "FR:add"]);
    expect(a.value as number).toBeCloseTo(23 / 40, 12);
    // the same two numbers written as decimals are decimal addition: no fraction key, and under the decimal skill a decimal key
    expect(opKey({ op: "add", competency: FR_ADD, inputs: [0.2, 0.375], value: 0.575 })).toBeNull();
    expect(opKey({ op: "add", competency: DEC_OPS, inputs: [0.2, 0.375], value: 0.575 })).toBe("DO:add");
    expect(operationSkill({ op: "add", inputs: [0.2, 0.375], value: 0.575, fractions: true })).toBe(FR_ADD);
    // 6 × 1/4 = 6/4: a whole number times a fraction is fraction multiplication (as numbers, 6 × 0.25 is decimal work)
    const m = read("6 × 1/4 = ? (A fraction is fine.)", FR_MUL);
    expect([m.op, m.inputs, m.value, m.fractions, m.key]).toEqual(["multiply", [6, 0.25], 1.5, true, "FR:multiply"]);
    expect(operationSkill({ op: "multiply", inputs: [6, 0.25], value: 1.5 })).toBe(DEC_PROD);
    // a mixed number: 2 8/9 − 2 1/5 = 26/9 − 11/5 = 130/45 − 99/45 = 31/45
    const s = read("2 8/9 − 2 1/5 = ? Write the answer in its simplest form, as a mixed number if it is more than 1.", FR_ADD);
    expect([s.op, s.fractions, s.key]).toEqual(["subtract", true, "FR:subtract"]);
    expect(s.inputs[0] as number).toBeCloseTo(26 / 9, 12);
    expect(s.inputs[1] as number).toBeCloseTo(11 / 5, 12);
    expect(s.value as number).toBeCloseTo(31 / 45, 12);
    // the audit's independent table says the same when told the numbers are written as fractions, and not otherwise
    expect(specOf("add", 1 / 5, 3 / 8, true)).toEqual({ cls: "fraction", skill: SKILL.FA, key: "FR:add" });
    expect(specOf("add", 1 / 5, 3 / 8)).toEqual({ cls: "decimal", skill: SKILL.DO, key: "DO:add" });
    expect(specOf("multiply", 6, 1 / 4, true)).toEqual({ cls: "fraction", skill: SKILL.FM, key: "FR:multiply" });
    expect(specOf("subtract", 26 / 9, 11 / 5, true)).toEqual({ cls: "fraction", skill: SKILL.FA, key: "FR:subtract" });
  });
  test("what is not read: whole-number prompts (promptStep's, unchanged), estimates, stories, missing numbers", () => {
    // whole and signed numbers stay with promptStep, read exactly as before; it does not read a decimal point or a fraction bar
    expect(promptStep("120 ÷ 25 = ?", DEC_PROD)).toMatchObject({ op: "divide", inputs: [120, 25], value: 4.8 });
    expect(promptStep("(−13) × 9 = ?", IM)).toMatchObject({ inputs: [-13, 9], value: -117 });
    for (const p of ["5.7 × 1.4 = ?", "5 × 4/7 = ?", "Work out 7.7 + 5.82."]) expect(promptStep(p, DEC_PROD)).toBeNull();
    for (const p of ["Estimate 1.6 × 2.6 by first rounding each number to the nearest whole number.", "A ribbon 2.6 m long is cut into pieces of 0.65 m each. How many pieces are there?", "? × 0.5 = 3", "₹10.55 + ₹19.60 = ? Give the answer in rupees.", "Work out 345 + 278.", "7 × 8 = ?", "5.5 ÷ 0 = ?"]) expect(writtenStep(p, DEC_PROD)).toBeNull();
  });
  test("the questions of the four skills now carry their own operation, and only that", () => {
    const d = { stepsOf: questionSteps, target: (c: string) => graph.evidenceTarget(c) };
    const own = (qid: string) => [...keysOf(qid, d)].filter((k) => /^(?:FR|DO|DP):/.test(k)).sort();
    expect(own("gen:agdec:77,582,0")).toEqual(["DO:add"]); // Work out 7.7 + 5.82.
    expect(own("gen:agdec:174,129,1")).toEqual(["DO:subtract"]); // Work out 17.4 − 1.29.
    expect(own("gen:aidmul:57,1,14,1")).toEqual(["DP:multiply"]); // 5.7 × 1.4 = ?
    expect(own("gen:aiddiv:48,1,25,0")).toEqual(["DP:divide"]); // 120 ÷ 25 = ? (as before)
    expect(own("gen:faddu:1,5,3,8")).toEqual(["FR:add"]); // 1/5 + 3/8 = ?
    // 5 × 4/7: the product (FR:multiply) and its last move 20 ÷ 7, which does not end (FR:divide)
    expect(own("gen:fmulw:4,7,5")).toEqual(["FR:divide", "FR:multiply"]);
    // 6 × 1/4: 6 ÷ 4 = 1.5 ends, so by its numbers alone the step is not fraction work: no FR:divide claimed
    expect(own("gen:fmulw:1,4,6")).toEqual(["FR:multiply"]);
    // 6 × 1/3 = 2: 6 ÷ 3 is a times-table fact
    expect(own("gen:fmulw:1,3,6")).toEqual(["FR:multiply"]);
    // a story has no plain calculation in its prompt: no key of its own (unchanged)
    expect(own("gen:agmeas:0,11,18,0")).toEqual([]);
  });
  test("fmulw's new step is the division its method ends on, with a child-facing sentence", () => {
    // 5 × 4/7: 5 × 4 = 20 pieces, each 1/7: 20 ÷ 7 = 20/7. Answer, prompt and the other three steps are as they were.
    const p = problemOf("gen:fmulw:4,7,5")!;
    expect(p.prompt).toBe("5 × 4/7 = ? (A fraction is fine.)");
    expect(p.answer).toBe("20/7");
    expect(p.steps.map((s) => s.id)).toEqual(["tops", "keep", "over", "result"]);
    expect(p.steps[2]).toMatchObject({ op: "divide", competency: FR_MUL, inputs: [20, 7] });
    expect(p.steps[2].value as number).toBeCloseTo(20 / 7, 12);
    expect(p.steps.map((s) => explainStep(p, s))).toEqual(["5 lots of 4 pieces: 5 × 4 = 20 pieces", "The pieces are still the same size (each is 1/7): the bottom stays 7", "20 pieces of size 1/7: 20 ÷ 7 = 20/7", "So 5 × 4/7 = 20/7"]);
  });
});

describe("the pipeline, link by link", () => {
  test("S13 (−3) × 4: tagged, keyed, assessable, a support, reachable: recoverable", () => {
    const s = stagesOf(S13, "r1c1-p1", specOf("multiply", -3, 4), 10);
    expect(s).toMatchObject({ level: 3, filedUnder: IM, tagged: true, keyed: true, keyAgrees: true, productionKey: "IM:multiply:1", assessable: true, supported: true, reachable: true, stops: "" });
    // the question it would ask is integer multiplication with exactly one negative factor (read from its own prompt)
    const n = numbersOf(s.question!);
    expect(graph.evidenceTarget(question(s.question!).competency)).toBe(IM);
    expect(n.op).toBe("×");
    expect([n.a < 0, n.b < 0].filter(Boolean).length).toBe(1);
  });
  test("S13 1 × 4 is exposed only: a plain fact inside a matrix step is not escalated, and the audit says so", () => {
    // row 2, column 1 of AB: 1 × 4 = 4. × 1 is nothing to work out.
    expect(specOf("multiply", 1, 4).cls).toBe("basic");
    // apmmul's facts (4 × 5 in other questions) are filed under matrices, not under multiplication tables
    const a = auditFamily("apmmul");
    const fact = coverageOf(a).find((c) => c.sig === "r#c#-p#·multiply·MT")!;
    expect(fact.level).toBe(0);
    expect(fact.stops).toBe("filed under algebra.matrices, not number.multiplication-tables");
  });
  test("the discriminant: (−4) × (−4), 4 × (−20) and 16 − (−80) are recoverable (b × b is a step since exposed@3)", () => {
    const q = "gen:disc:-4,-20";
    // (−4) × (−4) = 16 is the problem's first integer-multiplication step, so its key (two negative factors) is asked first
    expect(step(q, "b-times-b")).toMatchObject({ op: "multiply", inputs: [-4, -4], value: 16, competency: IM });
    const sq = stagesOf(q, "b-times-b", specOf("multiply", -4, -4), 10);
    expect(sq).toMatchObject({ level: 3, filedUnder: IM, productionKey: "IM:multiply:2", askedFirst: true });
    const m = numbersOf(sq.question!.replace(/:mc$/, ""));
    expect([m.op, m.a < 0, m.b < 0]).toEqual(["×", true, true]); // a negative number times a negative one
    // 4 × (−20) = −80 is the second key of the same skill: still reached, no longer first
    expect(stagesOf(q, "four-q", specOf("multiply", 4, -20), 10)).toMatchObject({ level: 3, productionKey: "IM:multiply:1", askedFirst: false, reachable: true });
    const d = stagesOf(q, "discriminant", specOf("subtract", 16, -80), 10);
    expect(d).toMatchObject({ level: 3, filedUnder: IA, productionKey: "IA:subtract:+-" });
    const n = numbersOf(d.question!.replace(/:mc$/, ""));
    expect([n.op, n.a > 0, n.b < 0]).toEqual(["−", true, true]); // a positive number minus a negative one
    // the method's own b² step stays after it: evaluate(−4, 2) = 16 is not two numbers in and one out under ×
    expect(step(q, "square")).toMatchObject({ op: "evaluate", inputs: [-4, 2], value: 16 });
    expect(operationSkill(step(q, "square"))).toBeNull();
    expect(problemOf(q)!.steps.map((s) => s.id)).toEqual(["b-times-b", "square", "four-q", "discriminant", "count"]);
  });
  test("grouped statistics: the third sign key of Σfd is now reached (it was cut off after two)", () => {
    // gen:angstep:0,0,0,1, integer addition steps in order: 2.5 − 12.5 (positive + negative), (−60) + (−25) (negative + negative),
    // (−85) + 60 (negative + positive). Three different keys on one support.
    const q = "gen:angstep:0,0,0,1";
    const keys = problemOf(q)!.steps.filter((s) => (s as { uses?: string }).uses === IA).map((s) => opKey({ ...s, competency: IA } as never));
    expect([...new Set(keys)]).toEqual(["IA:add:+-", "IA:add:--", "IA:add:-+"]);
    expect(STEP_KEY_LIMIT).toBeGreaterThanOrEqual(3);
    const third = stagesOf(q, "x-s2", specOf("add", -85, 60), 10);
    expect(third).toMatchObject({ level: 3, productionKey: "IA:add:-+", reachable: true });
    const n = numbersOf(third.question!);
    expect([n.op, n.a < 0, n.b > 0]).toEqual(["+", true, true]);
  });
  test("grouped statistics: a decimal class mark is checked by a decimal addition asked on its own (it stopped at level 1: no question carried the key)", () => {
    // gen:angstep:0,0,0,1, class 5–10: the class mark is 5 + 2.5 = 7.5. A whole number plus a decimal: decimal addition, key DO:add.
    // Before, "Work out 7.7 + 5.82." showed no step for its own sum (its method step holds the texts "7.70", "5.82"), so the
    // check found nothing to ask. Its prompt is now read as the step 7.7 + 5.82.
    const q = "gen:angstep:0,0,0,1";
    const s = stagesOf(q, "x-x2", specOf("add", 5, 2.5), 10);
    expect(s).toMatchObject({ level: 3, filedUnder: DEC_OPS, tagged: true, productionKey: "DO:add", keyAgrees: true, assessable: true, supported: true, reachable: true, askedFirst: true, stops: "" });
    expect(questionSupports(q, referenceLearner(10).records).find((x) => x.id === DEC_OPS)?.type).toBe("uses");
    // the question asked, read from its own prompt: a question of the decimal add-and-subtract skill, "Work out a + b." with a decimal
    const w = plain(s.question!);
    expect(graph.evidenceTarget(question(s.question!).competency)).toBe(DEC_OPS);
    expect([w.form, w.op, w.fraction, w.decimal]).toEqual(["Work out", "+", false, true]);
    // and the difference 17.5 − 12.5 = 5 in the same table (x − a for the class 15–20): decimal subtraction, a "Work out a − b."
    const d = stagesOf(q, "x-d4", specOf("subtract", 17.5, 12.5), 10);
    expect(d).toMatchObject({ level: 3, productionKey: "DO:subtract", keyAgrees: true });
    const wd = plain(d.question!);
    expect([wd.form, wd.op, wd.decimal, wd.a > wd.b]).toEqual(["Work out", "−", true, true]);
  });
  test("midpoint: halving an odd sum is decimal division, with a question on that exact operation", () => {
    // gen:almid:0,1,3,6,1: A(1, 3), B(6, 1): x = (1 + 6) ÷ 2 = 3.5
    const q = "gen:almid:0,1,3,6,1";
    expect(step(q, "x-half")).toMatchObject({ inputs: [7, 2], value: 3.5, uses: DEC_PROD });
    const s = stagesOf(q, "x-half", specOf("divide", 7, 2), 10);
    expect(s).toMatchObject({ level: 3, productionKey: "DP:divide", supported: true });
    const n = numbersOf(s.question!);
    expect(n.op).toBe("÷");
    expect(Number.isInteger(n.a / n.b)).toBe(false); // a division that does not come out whole
  });
  test("the ogive: its fraction and decimal steps are each checked by one calculation of that kind (35 ÷ 12 stopped at level 1)", () => {
    // gen:aqogive:0,0,10,1, lower quartile. n = 40; position 40 × 0.25 = 10; 10 − 3 = 7 into the class 5–10 (frequency 12, width 5);
    // 7 × 5 = 35; 35 ÷ 12 = 2.9166…; 5 + 2.9166… = 7.9166…
    const q = "gen:aqogive:0,0,10,1";
    // 35 ÷ 12 does not end (12 = 4 × 3; a 3 in the bottom never ends): a whole number divided by a whole number, written as a fraction
    expect(step(q, "q1-share")).toMatchObject({ inputs: [35, 12], uses: FR_MUL });
    const share = stagesOf(q, "q1-share", specOf("divide", 35, 12), 10);
    expect(share).toMatchObject({ level: 3, productionKey: "FR:divide", keyAgrees: true, assessable: true, supported: true, reachable: true, stops: "" });
    // The skill ("multiply fractions by whole numbers") has no question that reads "35 ÷ 12 = ?". What it has is k × a/b, whose
    // last move is that division: k × a pieces of size 1/b is (k × a) ÷ b. The question asked is a plain "k × a/b = ?" whose own
    // numbers give a division that does not end, worked here from the prompt alone.
    const m = plain(share.question!);
    expect(graph.evidenceTarget(question(share.question!).competency)).toBe(FR_MUL);
    expect([m.form, m.op, m.fraction, Number.isInteger(m.a)]).toEqual(["= ?", "×", true, true]);
    const [top, bottom] = m.bFrac!; // k × a/b: (k × top) ÷ bottom
    const pieces = m.a * top;
    expect(pieces % bottom).not.toBe(0); // not a whole number
    expect(endsAsDecimal(pieces, bottom)).toBe(false); // nor a decimal that ends: a fraction
    // and that question really has the division as a step of its own (5 × 4/7: 20 ÷ 7)
    expect(problemOf(share.question!)!.steps.find((x) => x.id === "over")).toMatchObject({ op: "divide", inputs: [pieces, bottom] });
    // 5 + 2.9166…: adding a number that does not end is fraction addition; asked as a plain "a/b + c/d = ?"
    const add = stagesOf(q, "q1-add", specOf("add", 5, 35 / 12), 10);
    // same-operation@1: 5 + 35/12 is a whole number with a fraction (no common denominator to find), its own key. No question of
    // the skill is that operation, so it stops at level 1, instead of being "assessed" by 1/5 + 3/8 as before
    expect(add).toMatchObject({ level: 1, filedUnder: FR_ADD, productionKey: "FR:add:whole", keyAgrees: true, assessable: false, stops: "no askable fraction-add question on FR:add:whole" });
    expect(add.question).toBeNull();
    // 40 × 0.25: a whole number times a decimal is decimal multiplication; asked as a plain product with a decimal in it
    expect(step(q, "q1-pos")).toMatchObject({ inputs: [40, 0.25], value: 10, uses: DEC_PROD });
    const pos = stagesOf(q, "q1-pos", specOf("multiply", 40, 0.25), 10);
    expect(pos).toMatchObject({ level: 3, productionKey: "DP:multiply", keyAgrees: true, askedFirst: true });
    const dp = plain(pos.question!);
    expect(graph.evidenceTarget(question(pos.question!).competency)).toBe(DEC_PROD);
    expect([dp.form, dp.op, dp.fraction, dp.decimal]).toEqual(["= ?", "×", false, true]);
  });
  test("a step filed under the wrong skill stops at level 0 with the reason", () => {
    // gen:disc:12,2, x² + 12x + 2: 144 − 4 × 2 = 144 − 8 = 136 is a positive subtraction that borrows; the family files it under integer addition
    const q = "gen:disc:12,2";
    expect(step(q, "discriminant")).toMatchObject({ inputs: [144, 8], value: 136, competency: IA });
    const c = stagesOf(q, "discriminant", specOf("subtract", 144, 8), 10);
    expect([c.level, c.tagged, c.stops]).toEqual([0, false, "filed under number.integer-add, not number.multi-digit-add-subtract"]);
    expect(SKILL.MA).toBe(MDAS);
  });
});

describe("the step check's key limit (unit, with a stubbed support)", () => {
  // a problem with three different keys on one support, K1, K2, K3 in step order; questions qa (K1), qb (K2), qc (K3) can be asked
  const K1 = { op: "multiply", competency: IM, inputs: [-2, 3], value: -6 }, K2 = { op: "multiply", competency: IM, inputs: [-2, -3], value: 6 }, K3 = { op: "divide", competency: IM, inputs: [6, -3], value: -2 };
  const STEPS: Record<string, (typeof K1)[]> = { orig: [K1, K2, K3], qa: [K1], qb: [K2], qc: [K3] };
  const deps = (): StepCheckDeps => ({ stepsOf: (qid) => STEPS[qid], targetOf: () => IM, target: (c) => c, candidates: () => ["qa", "qb", "qc"], askable: () => true, independent: () => true, right: (a) => a.response === "right" });
  const at = (n: number) => `2026-11-30T10:0${n}:00Z`;
  const rec = (answers: [string, string][]): LearnerRecords => ({ attempts: answers.map(([questionId, response], i) => ({ id: `a${i}`, questionId, response, at: at(i + 1) }) as unknown as Attempt), teaching: [], unresolved: [] }) as unknown as LearnerRecords;
  test("keys in step order: (−2) × 3 one negative, (−2) × (−3) two, 6 ÷ (−3) a quotient", () => {
    const d = deps();
    expect(d.stepsOf("orig").map((s) => opKey(s as never))).toEqual(["IM:multiply:1", "IM:multiply:2", "IM:divide:1"]);
  });
  test("after the first two keys come out right, the third is asked; when it is wrong twice, that is the gap", () => {
    const d = deps();
    expect(stepCheck("orig", IM, rec([]), at(0), d)).toEqual({ key: "IM:multiply:1", question: "qa" });
    expect(stepCheck("orig", IM, rec([["qa", "right"]]), at(0), d)).toEqual({ key: "IM:multiply:2", question: "qb" });
    // with the old limit of two this was null: the quotient was never checked
    expect(stepCheck("orig", IM, rec([["qa", "right"], ["qb", "right"]]), at(0), d)).toEqual({ key: "IM:divide:1", question: "qc" });
    expect(stepCheck("orig", IM, rec([["qa", "right"], ["qb", "right"], ["qc", "wrong"], ["qc", "wrong"]]), at(0), d)).toMatchObject({ key: "IM:divide:1", gap: true });
    expect(stepCheck("orig", IM, rec([["qa", "right"], ["qb", "right"], ["qc", "right"]]), at(0), d)).toBeNull();
  });
});
