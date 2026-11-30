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
import { problemOf } from "./families.ts";
import { graph } from "./graph.ts";
import { questionSupports } from "./intervention.ts";
import { DEC_OPS, DEC_PROD, FR_ADD, FR_MUL, IA, IM, LDIV, MDAS, MMUL, MT, opKey, operationSkill, STEP_KEY_LIMIT, stepCheck, type StepCheckDeps } from "./step-check.ts";
import type { Attempt, LearnerRecords } from "./records.ts";

const step = (qid: string, id: string) => problemOf(qid)!.steps.find((s) => s.id === id)! as { id: string; op: string; competency: string; uses?: string; inputs: number[]; value: number };
const S13 = "gen:apmmul:-3,-3,1,-2,4,-1,5,0";
/** the two numbers of a plain calculation prompt: "−13 × 7 = ?", "(−26) + 29 = ?", "120 ÷ 25 = ?" */
const numbersOf = (qid: string) => { const m = /\(?(−?\d+(?:\.\d+)?)\)?\s*([×÷+−])\s*\(?(−?\d+(?:\.\d+)?)\)?\s*=\s*\?/.exec(question(qid).prompt)!; return { a: Number(m[1].replace("−", "-")), op: m[2], b: Number(m[3].replace("−", "-")) }; };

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
  test("grouped statistics: decimal class marks are tagged and a support, but no question can check them yet", () => {
    const q = "gen:angstep:0,0,0,1";
    const s = stagesOf(q, "x-x2", specOf("add", 5, 2.5), 10);
    expect(s).toMatchObject({ level: 1, filedUnder: DEC_OPS, tagged: true, productionKey: "DO:add", assessable: false, supported: true });
    expect(s.stops).toBe("no askable decimal-operations question on DO:add");
    expect(questionSupports(q, referenceLearner(10).records).find((x) => x.id === DEC_OPS)?.type).toBe("uses");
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
  test("a missing diagnostic question is a lower level, not a silent skip", () => {
    // fraction quotients (35 ÷ 12 in an ogive) are tagged, but no fraction question exposes that operation: level 1
    const q = "gen:aqogive:0,0,10,1";
    expect(step(q, "q1-share")).toMatchObject({ inputs: [35, 12], uses: FR_MUL });
    const s = stagesOf(q, "q1-share", specOf("divide", 35, 12), 10);
    expect([s.level, s.tagged, s.assessable, s.question]).toEqual([1, true, false, null]);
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
