/**
 * matrix-ops@1, question-needs@1, relevance-first@1, grade-eligible@1, sequence-audit@1, matrix-placement@1
 * (S13 audit, 29 Nov 2026). Independent acceptance tests: every expected answer below is worked out by hand in the comments,
 * never read from the production graph or the family's own solver, and no recovery destination is derived from the graph.
 */
import { describe, expect, test } from "bun:test";
import { FAMILIES, gradeOfQuestion, phasePool, problemOf } from "./families.ts";
import { graph, walkSupports } from "./graph.ts";
import { questionSupports, recovery, withinGrade } from "./intervention.ts";
import { learnerState, make } from "./session.ts";
import { boardFor } from "./curricula.ts";
import type { LearningRecord } from "./records.ts";

const IM = "MATH.number.integer-multiply";
const IA = "MATH.number.integer-add";
const MAT = "MATH.algebra.matrices";
const S13 = "gen:apmmul:-3,-3,1,-2,4,-1,5,0";
const norm = (v: unknown) => String(v).replace(/−/g, "-").replace(/\s+/g, "");

function learner(grade: number) {
  const events: LearningRecord[] = [];
  let now = Date.parse("2026-11-29T09:00:00Z");
  const ctx = () => ({ learnerId: "syn-matrix", sessionId: "s1", at: new Date((now += 60_000)).toISOString() });
  events.push(make.enrol(ctx(), grade, "2026-27", boardFor("tn", grade)!) as LearningRecord);
  const answer = (qid: string, response: string, activity: "original" | "practice" | "diagnostic" = "practice") => events.push(make.attempt(ctx(), qid, response, activity, {}) as LearningRecord);
  const state = () => learnerState("syn-matrix", events, now, { currentSession: "s1" });
  const rec = (qid: string) => { const s = state(); return recovery(qid, s.records, s.evidence, now, "s1"); };
  return { answer, state, rec };
}
const bug = (qid: string, id: string) => { const p = problemOf(qid)!; return FAMILIES.get(p.family)!.bugs(p.params).find((b) => b.id === id); };

describe("S13 acceptance (independent)", () => {
  test("T01 the original S13 answer: integer multiplication is a direct support of the problem, inverse functions is not", () => {
    // AB = [[(−3)(4) + (−3)(5), (−3)(−1) + (−3)(0)], [(1)(4) + (−2)(5), (1)(−1) + (−2)(0)]] = [[−27, 3], [−6, −1]]
    expect(norm(problemOf(S13)!.answer)).toBe("[[-27,3],[-6,-1]]");
    const sup = questionSupports(S13, learner(10).state().records);
    expect(sup.find((s) => s.id === IM)?.type).toBe("uses");
    expect(sup.find((s) => s.id === IA)?.type).toBe("uses");
    expect(sup.map((s) => s.id)).not.toContain("MATH.algebra.inverse-functions");
    expect(sup.map((s) => s.id)).not.toContain("MATH.algebra.geometric-sequences");
    // the misconception's answer [[27, 3], [14, 1]] is predicted as a prerequisite slip, with a signed-product probe
    const b = bug(S13, "sign-dropped")!;
    expect(b.kind).toBe("prerequisite");
    expect(b.competency).toBe(IM);
    expect(norm(b.predict)).toBe("[[27,3],[14,1]]");
    // (−3) × 4: the first product with exactly one negative factor
    expect(b.probe).toBe("gen:ajimul:-3,4");
  });

  test("T02 a second sign slip with other numbers is predicted, product by product", () => {
    // A = [[−2, 3], [4, −1]], B = [[5, −2], [−3, 4]]
    // right: [[−10 − 9, 4 + 12], [20 + 3, −8 − 4]] = [[−19, 16], [23, −12]]
    // one negative factor made positive: [[10 + 9, 4 + 12], [20 + 3, 8 + 4]] = [[19, 16], [23, 12]]
    const q = "gen:apmmul:-2,3,4,-1,5,-2,-3,4";
    expect(norm(problemOf(q)!.answer)).toBe("[[-19,16],[23,-12]]");
    expect(norm(bug(q, "sign-dropped")!.predict)).toBe("[[19,16],[23,12]]");
  });

  test("the slip is applied at each product, not as the absolute value of the answer", () => {
    // entry (2, 1) of S13: 1 × 4 + (−2) × 5 = 4 − 10 = −6; dropping the sign of −10 gives 4 + 10 = 14, not |−6| = 6
    expect(norm(bug(S13, "sign-dropped")!.predict)).toContain("[14,1]");
  });

  test("T03 multiplying matching entries is a matrix slip, not a sign slip", () => {
    // T02's matrices entry by entry: [[−2·5, 3·(−2)], [4·(−3), (−1)·4]] = [[−10, −6], [−12, −4]]
    const q = "gen:apmmul:-2,3,4,-1,5,-2,-3,4";
    const p = problemOf(q)!;
    const hits = FAMILIES.get(p.family)!.bugs(p.params).filter((b) => norm(b.predict) === "[[-10,-6],[-12,-4]]");
    expect(hits.map((b) => b.id)).toEqual(["entry-by-entry"]);
    expect(hits[0].competency).toBe(MAT);
  });

  test("every product and sum inside the entries is a step recovery can see", () => {
    const steps = problemOf(S13)!.steps;
    // (−3) × 4 = −12 and (−3) × 5 = −15 use the sign rule; −12 + (−15) = −27 adds negatives
    expect(steps.find((s) => s.id === "r1c1-p1")).toMatchObject({ inputs: [-3, 4], value: -12, uses: IM, competency: MAT });
    expect(steps.find((s) => s.id === "r1c1-p2")).toMatchObject({ inputs: [-3, 5], value: -15, uses: IM });
    expect(steps.find((s) => s.id === "r1c1-sum1")).toMatchObject({ inputs: [-12, -15], value: -27, uses: IA });
    // all four entries, not just S13's first
    for (const e of ["r1c1", "r1c2", "r2c1", "r2c2"]) expect(steps.filter((s) => s.id.startsWith(`${e}-`)).length).toBe(3);
  });

  test("T06 an unrelated weak skill never comes before the arithmetic the problem uses", () => {
    // discriminant of x² − 4x − 20: b² − 4ac = 16 − 4 × (−20) = 96 uses integer multiplication; make quadratics look weak
    const L = learner(10);
    for (const q of ["qd-d1", "qd-d2", "qd-d3"]) L.answer(q, "999");
    L.answer("gen:disc:-4,-20", "0", "original");
    const sup = L.rec("gen:disc:-4,-20").supports;
    const im = sup.findIndex((s) => s.id === IM);
    expect(im).toBeGreaterThanOrEqual(0);
    for (const [i, s] of sup.entries()) if (s.type !== "uses") expect(i).toBeGreaterThan(im);
  });

  test("T08 reading the order or type of a matrix sends no one to integer multiplication", () => {
    const q = phasePool("apmtype", "practice")[0];
    expect(questionSupports(q, learner(10).state().records).map((s) => s.id)).not.toContain(IM);
  });
});

describe("TN Class 10 placement (independent)", () => {
  test("T09 elementary matrix work is a Class 10 skill and its questions are open to a Class 10 learner", () => {
    expect(graph.get(MAT).gradeRange[0]).toBeLessThanOrEqual(10);
    const r = learner(10).state().records;
    for (const f of ["apmmul", "apmlin", "apmcost", "apmtype", "apmeq", "apmcon", "apmmod"]) expect(withinGrade(r, phasePool(f, "practice")[0])).toBe(true);
  });
  test("T10 advanced matrix work stays Class 12", () => {
    const r = learner(10).state().records;
    for (const f of ["apcode", "aporth", "aprot", "aqsym"]) {
      const q = phasePool(f, "practice")[0];
      expect(gradeOfQuestion(q)).toBe(12);
      expect(withinGrade(r, q)).toBe(false);
    }
    expect(graph.get("MATH.algebra.determinants").gradeRange[0]).toBe(12);
  });
  test("a Class 10 learner is not sent to a Class 12 skill through the graph", () => {
    const r = learner(10).state().records;
    for (const q of [phasePool("apmeq", "practice")[0], phasePool("apmcon", "practice")[0]])
      for (const s of questionSupports(q, r)) expect(graph.get(s.id).gradeRange[0]).toBeLessThanOrEqual(10);
  });
});

describe("sequence-order edges (independent)", () => {
  test("T11 no matrix, determinant or matrix-system support leads to inverse functions or sequences", () => {
    for (const c of [MAT, "MATH.algebra.determinants", "MATH.algebra.matrix-systems", "MATH.matrices.transpose-symmetry"]) {
      const ids = walkSupports(c, 6).map((s) => s.id);
      expect(ids).not.toContain("MATH.algebra.inverse-functions");
      expect(ids).not.toContain("MATH.algebra.geometric-sequences");
      expect(ids).not.toContain("MATH.algebra.binomial");
    }
  });
  test("linear equations in two variables do not lead to the factor theorem", () => {
    expect(walkSupports("MATH.algebra.linear-two-variables", 6).map((s) => s.id)).not.toContain("MATH.algebra.factor-theorem");
    expect(graph.supportsOf("MATH.algebra.linear-two-variables")).toContain("MATH.algebra.linear-equations");
  });
});
