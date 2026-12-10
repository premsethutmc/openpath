/**
 * Three rules of step-first@1 recovery (packages/learning/src/step-first.ts), found by replaying the Class 10
 * rehearsal's times-table and division learners that were handed to a person or came back too late:
 *
 *   facts-after-limit@1   the problem's times-table facts (at most FACT_KEYS) are still asked after PROBE_LIMIT other calculations;
 *   neighbour-fact@1      a fact answered with the multiple next to it (7 × 7 = 56) is checked, after the explanation, on the facts
 *                         next to it in the same table when the fact itself is not left to ask as a plain fact;
 *   decimal-quotient@1    a division of decimals whose result does not end (1 ÷ 4.5 = 2/9) is fraction division, probed with the
 *                         whole-number division that has the same result;
 *
 * The learners are the rehearsal's scripted learners (lab/rehearsal.ts, lab/kid.ts): one slip each, written as their own
 * arithmetic. The expected skills and questions are fixed here by hand, never read from the engine.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { question } from "../../../packages/learning/src/content";
import { problemOf } from "../../../packages/learning/src/families";
import { rehearse, slipById, WORKERS } from "../../../packages/learning/src/lab/rehearsal";
import { scoreRecovery, simulationSlip } from "../../../packages/learning/scripts/class10-rehearsal-score";
import { Kid } from "../../../packages/learning/src/lab/kid";
import { LabRun } from "../../../packages/learning/src/lab/drive";
import { FACT_KEYS, gapCandidates, neighbourFacts, PROBE_LIMIT, stepGap } from "../../../packages/learning/src/step-first";

const MT = "MATH.number.multiplication-tables", DP = "MATH.number.decimal-product", FR_MUL = "MATH.number.fraction-multiply";
type Row = LabRun["rows"][number];
const toReturn = (rows: Row[], qid: string) => rows.slice(0, rows.findIndex((r, i) => i > 0 && r.qid === qid && r.activity === "original") + 1);
const asked = (rows: Row[]) => rows.filter((r) => r.qid);
const lessons = (rows: Row[]) => rows.filter((r) => r.prompt.startsWith("LESSON"));
const skill = (r: Row) => question(r.qid!).competency;
const plainFact = (r: Row) => /^\s*(\d+) × (\d+) = \?\s*$/.exec(question(r.qid!).prompt)?.slice(1).map(Number) ?? null;

test("facts-after-limit@1: four other calculations come out right, and the problem's times-table fact is still asked", () => {
  const qid = "gen:alquad:3,2,3,1,3,3,4,1"; // the area of a quadrilateral from its vertices: one of its products is 3 × 3
  assert.ok(problemOf(qid)!.steps.some((s) => s.op === "multiply" && s.inputs[0] === 3 && s.inputs[1] === 3), "the problem multiplies 3 by 3");
  const slip = slipById("nextMultiple"); // 3 × 3 = 12
  const { run } = rehearse(qid, slip);
  const rows = toReturn(run.rows, qid);
  assert.ok(rows.length > 1, "the problem came back");
  const probes = asked(rows).slice(1);
  // the first PROBE_LIMIT probes are other calculations, all right; the next one is the fact, wrong on its own
  assert.ok(probes.slice(0, PROBE_LIMIT).every((r) => r.right === true && skill(r) !== MT), "four other calculations first");
  const fact = probes[PROBE_LIMIT];
  assert.equal(skill(fact), MT);
  assert.deepEqual(plainFact(fact), [3, 3]);
  assert.equal(fact.right, false);
  assert.deepEqual(lessons(rows).map((r) => r.active), [MT], "only the times tables are taught");
  assert.ok(asked(rows).length - 1 <= 8, `back within 8 questions after the first try (${asked(rows).length - 1})`);
  assert.equal(scoreRecovery(run.rows, qid, slip).failure, null);
});

test("facts-after-limit@1: a learner with no gap is asked at most PROBE_LIMIT other calculations and FACT_KEYS facts", () => {
  const qid = "gen:alquad:3,2,3,1,3,3,4,1";
  const kid = new Kid({ id: "none", skill: DP, faulty: () => null }, { workers: WORKERS });
  const run = new LabRun("facts-after-limit-none", kid as never, { grade: 10, board: "tn" });
  run.answer(qid, "original", "year", "attempt", null, { response: "7" });
  run.recover(qid, 60);
  assert.notEqual(run.termination?.how, "max-steps");
  const leading: Row[] = [];
  for (const r of run.rows.slice(1)) { if (!r.qid || r.phase !== "investigate") break; leading.push(r); }
  const first = leading.findIndex((r) => skill(r) === MT);
  assert.ok(first >= 1 && first <= PROBE_LIMIT, `at most ${PROBE_LIMIT} other calculations before the first fact (${first})`);
  const facts = leading.slice(first).findIndex((r) => skill(r) !== MT);
  assert.ok((facts < 0 ? leading.length - first : facts) <= FACT_KEYS, "at most FACT_KEYS facts");
  assert.ok(leading.every((r) => r.right === true), "every probe right");
  assert.equal(lessons(run.rows).filter((r) => r.active === MT).length, 0, "no times-table lesson without a wrong fact");
});

test("neighbour-fact@1: the facts next to a fact in its tables, nearest first, never × 10 and never below × 3", () => {
  assert.deepEqual(neighbourFacts([7, 7]), ["gen:mul:7,8", "gen:mul:7,6", "gen:mul:7,9", "gen:mul:7,5"]);
  assert.deepEqual(neighbourFacts([3, 4]), ["gen:mul:3,5", "gen:mul:4,4", "gen:mul:3,3", "gen:mul:3,6", "gen:mul:5,4"]);
  // the 11 and 12 times facts come after those within 3 to 9; × 10 is never asked
  assert.deepEqual(neighbourFacts([11, 11]), ["gen:mul:11,9", "gen:mul:11,12"]);
  for (const f of [[3, 3], [9, 9], [11, 9], [12, 12], [4, 9]] as [number, number][])
    for (const id of neighbourFacts(f)) { const [a, b] = id.split(":")[2].split(",").map(Number); assert.ok([a, b].every((x) => x >= 3 && x <= 12 && x !== 10), `${f}: ${id}`); assert.ok(a === f[0] || b === f[1], `${f}: ${id} is in one of its tables`); }
});

test("neighbour-fact@1: 7 × 7 answered 56 (the next multiple): after the explanation, fresh facts of the 7 times table, then back", () => {
  const qid = "gen:alsym:1,-7,4,0"; // α² + β² from the sum and product of the zeros: (−7)² uses 7 × 7
  const slip = slipById("nextMultiple");
  const { run } = rehearse(qid, slip);
  const rows = toReturn(run.rows, qid);
  assert.ok(rows.length > 1, "the problem came back");
  const probe = asked(rows)[1];
  assert.deepEqual(plainFact(probe), [7, 7]);
  assert.equal(probe.response, "56");
  assert.deepEqual(lessons(rows).map((r) => r.active), [MT], "one times-table explanation, no second one");
  const checks = asked(rows).slice(2, -1);
  assert.equal(checks.length, 2);
  for (const c of checks) {
    const f = plainFact(c);
    assert.ok(f && f.includes(7) && f.join() !== "7,7", `a plain fact of the 7 times table other than 7 × 7: ${c.qid}`);
    assert.equal(c.right, true);
    assert.equal(c.provenance, "computed");
  }
  assert.equal(rows.at(-1)!.right, true, "the problem comes out on its return");
  assert.equal(scoreRecovery(run.rows, qid, slip).failure, null);
});

test("neighbour-fact@1 control: one fact known wrong (7 × 7 = 50, not a neighbouring multiple) is not checked on other facts", () => {
  const qid = "gen:alsym:1,-7,4,0";
  const kid = new Kid({ id: "fact77", skill: MT, faulty: (op, a, b) => (op === "multiply" && Math.abs(a) === 7 && Math.abs(b) === 7 ? 50 : null) }, { workers: WORKERS });
  const run = new LabRun("neighbour-fact-control", kid as never, { grade: 10, board: "tn" });
  run.answer(qid, "original", "year", "attempt", null);
  run.recover(qid, 60);
  const rows = toReturn(run.rows, qid);
  assert.ok(rows.length > 1, "the problem came back");
  assert.deepEqual(plainFact(asked(rows)[1]), [7, 7]);
  const after = asked(rows).slice(2, -1);
  assert.ok(after.every((r) => { const f = plainFact(r); return !f || f.join() === "7,7"; }), `no other plain fact is asked as a check: ${after.map((r) => r.qid).join(" ")}`);
});

test("decimal-quotient@1: a division of decimals that does not end is fraction division, probed as the same whole-number division", () => {
  const tn = Object.assign(() => true, { first: (k: string) => (k === DP ? 7 : 5) });
  const s = { op: "divide", inputs: [1, 4.5], value: 1 / 4.5, competency: "MATH.trigonometry.identities" };
  assert.deepEqual(stepGap(s, tn), { skill: FR_MUL, key: "FR:divide" });
  assert.deepEqual(gapCandidates([s], tn).map((c) => ({ key: c.key, at: c.at })), [{ key: "FR:divide", at: [2, 9] }]);
  // fractions not taught yet: nothing to probe (a decimal cannot write 2/9)
  assert.equal(stepGap(s, (k) => k !== FR_MUL), null);
  // a division of decimals that ends stays decimal division
  assert.deepEqual(stepGap({ ...s, inputs: [1482.25, 7], value: 211.75 }, tn), { skill: DP, key: "DP:divide" });
  assert.deepEqual(stepGap({ ...s, inputs: [3.78, 1.4], value: 2.7 }, tn), { skill: DP, key: "DP:divide" });
});

test("decimal-quotient@1: 1 ÷ 4.5 answered 0 inside a Class 10 identity: a fraction lesson and fraction checks, back within 8 questions", () => {
  const qid = "gen:ansecpt:9,2,1,1"; // cosec θ + cot θ = 9/2: cosec θ − cot θ = 1 ÷ 9/2 = 2/9
  assert.ok(problemOf(qid)!.steps.some((s) => s.op === "divide" && s.inputs[0] === 1 && s.inputs[1] === 4.5), "the problem divides 1 by 4.5");
  const slip = slipById("halfOdd");
  const { run } = rehearse(qid, simulationSlip(qid, slip));
  const rows = toReturn(run.rows, qid);
  assert.ok(rows.length > 1, "the problem came back");
  assert.deepEqual(lessons(rows).map((r) => r.active), [FR_MUL]);
  const between = asked(rows).slice(1, -1);
  assert.ok(between.every((r) => /^gen:wdivf:/.test(r.qid!)), `every probe and check is a whole-number division written as a fraction: ${between.map((r) => r.qid).join(" ")}`);
  assert.equal(between[0].right, false);
  assert.ok(between.slice(1).every((r) => r.right === true));
  assert.ok(asked(rows).length - 1 <= 8);
  assert.equal(scoreRecovery(run.rows, qid, slip).failure, null);
});
