/**
 * step-first@1 (packages/learning/src/step-first.ts): after a problem's first wrong try, recovery probes the exact calculations the
 * problem's steps perform, one question each, before it walks the prerequisite graph. A wrong probe is the gap: that skill alone is
 * taught, checked twice on the same calculation, and the problem comes back.
 *
 * The learners are the Class 10 rehearsal's scripted learners (lab/rehearsal.ts): one arithmetic slip each, written as their own
 * arithmetic; a lesson on the slip's own skill repairs it (the rehearsal's stated assumption). The expected skills are fixed here by
 * hand from the slip, never read from the engine.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { problemOf } from "../../../packages/learning/src/families";
import { question } from "../../../packages/learning/src/content";
import { rehearse, slipById, WORKERS } from "../../../packages/learning/src/lab/rehearsal";
import { simulationSlip } from "../../../packages/learning/scripts/class10-rehearsal-score";
import { Kid } from "../../../packages/learning/src/lab/kid";
import { LabRun } from "../../../packages/learning/src/lab/drive";
import { CHECKS, gapCandidates, PROBE_LIMIT, QUESTION_CAP, stepGap } from "../../../packages/learning/src/step-first";

const DP = "MATH.number.decimal-product", FR_MUL = "MATH.number.fraction-multiply", MDAS = "MATH.number.multi-digit-add-subtract";
type Row = LabRun["rows"][number];
/** the rows up to and including the problem's return */
const toReturn = (rows: Row[], qid: string) => rows.slice(0, rows.findIndex((r, i) => i > 0 && r.qid === qid && r.activity === "original") + 1);
const asked = (rows: Row[]) => rows.filter((r) => r.qid);
const lessons = (rows: Row[]) => rows.filter((r) => r.prompt.startsWith("LESSON"));

const gap = (g: ReturnType<typeof stepGap>) => g && { skill: g.skill, key: g.key, asks: (g.asks ?? []).map((x) => x.skill) };
test("a division that does not come out whole is filed under what the class's syllabus teaches first", () => {
  const s = { op: "divide", inputs: [19, 2], value: 9.5, competency: "MATH.measurement.triangle-area" };
  // Tamil Nadu: fractions of whole numbers in Class 5, decimal division in Class 7: the fraction skill; either kind of division asks it
  const tn = Object.assign(() => true, { first: (k: string) => (k === DP ? 7 : 5) });
  assert.deepEqual(gap(stepGap(s, tn)), { skill: FR_MUL, key: "FR:divide", asks: [FR_MUL, DP] });
  // a syllabus that teaches decimal division first: the decimal skill
  assert.deepEqual(gap(stepGap(s, Object.assign(() => true, { first: (k: string) => (k === DP ? 5 : 6) }))), { skill: DP, key: "DP:divide", asks: [FR_MUL, DP] });
  // decimal division not yet taught: only the fraction skill, and only fraction questions ask it
  assert.deepEqual(gap(stepGap(s, (k) => k !== DP)), { skill: FR_MUL, key: "FR:divide", asks: [FR_MUL] });
  // 5 ÷ 36 does not end: it is written as the fraction itself (a probability), no division is worked
  assert.equal(stepGap({ ...s, inputs: [5, 36], value: 5 / 36 }, () => true), null);
  // nothing taught: nothing to probe; a whole quotient keeps whole-division@1 (long division)
  assert.equal(stepGap(s, () => false), null);
  assert.deepEqual(stepGap({ ...s, inputs: [155, 5], value: 31 }, () => true), { skill: "MATH.number.long-division", key: "LD:1" });
  // calculations whose result is not whole are probed first
  const c = gapCandidates([{ op: "subtract", inputs: [3, -4], value: 7, competency: "x" }, { op: "divide", inputs: [19, 2], value: 9.5, competency: "x" }], () => true);
  assert.deepEqual(c.map((x) => x.key), ["FR:divide", "IA:subtract:+-"]);
});

test("(a) 19 ÷ 2 answered 9 in a Class 10 triangle area: probe, fraction lesson (TN teaches it first), two checks, back, within 8 questions", () => {
  const qid = "gen:altria:-4,-3,3,2,2,4";
  assert.ok(problemOf(qid)!.steps.some((s) => s.op === "divide" && s.inputs[0] === 19 && s.inputs[1] === 2), "the problem halves 19");
  // the rehearsal's own learner: a lesson on either fitting skill (fractions or decimals) repairs the slip
  const { run } = rehearse(qid, simulationSlip(qid, slipById("halfOdd")));
  const rows = toReturn(run.rows, qid);
  assert.ok(rows.length > 1, "the problem came back");
  assert.ok(asked(rows).length <= 8, `back within 8 questions (${asked(rows).length})`);
  // the probe: a whole-number division that does not come out whole, answered wrong alone
  const probe = rows[1];
  const m = /^(\d+) ÷ (\d+) = \?/.exec(question(probe.qid!).prompt);
  assert.ok(m && Number(m[1]) % Number(m[2]) !== 0, `probe is a non-whole division: ${probe.prompt}`);
  assert.equal(probe.right, false);
  // one lesson, on the fraction skill only (19 ÷ 2 = 19/2); then CHECKS right on the same calculation; then the problem, right
  assert.deepEqual(lessons(rows).map((r) => r.active), [FR_MUL]);
  const after = asked(rows.slice(rows.indexOf(lessons(rows)[0]) + 1));
  assert.equal(after.length, CHECKS + 1);
  assert.ok(after.slice(0, CHECKS).every((r) => r.right === true && /÷/.test(r.prompt)));
  assert.equal(after.at(-1)!.right, true);
});

test("(b) a decimal-multiply slip in a Class 10 combined solid: probe, decimal lesson, back", () => {
  const qid = "gen:ammodel:3,3,0,5"; // a Class 10 combined solid: 4.85 × 10 written 4850
  const { run, outcome } = rehearse(qid, slipById("pointDropped"));
  const rows = toReturn(run.rows, qid);
  assert.ok(asked(rows).length <= 8);
  assert.deepEqual(lessons(rows).map((r) => r.active), [DP]);
  assert.match(rows[1].prompt, /×/);
  assert.equal(rows[1].right, false);
  assert.equal(outcome.failure, null);
});

test("(c) a regrouping slip: the right-signed probes pass, the regrouping probe fails, that skill alone is taught", () => {
  for (const [qid, slip] of [["gen:auaps:47,9,18", "dropCarry"], ["gen:anmod:213,8", "dropBorrow"]] as const) {
    const { run, outcome } = rehearse(qid, slipById(slip));
    const rows = toReturn(run.rows, qid);
    assert.ok(asked(rows).length <= 8, `${qid}: ${asked(rows).length}`);
    assert.deepEqual(lessons(rows).map((r) => r.active), [MDAS], qid);
    assert.equal(outcome.failure, null, qid);
  }
});

test("(d) a learner with no arithmetic gap: at most PROBE_LIMIT probes, then the search goes on and ends", () => {
  const qid = "gen:altria:-4,-3,3,2,2,4";
  const kid = new Kid({ id: "none", skill: DP, faulty: () => null }, { workers: WORKERS });
  const run = new LabRun("step-first-none", kid as never, { grade: 10, board: "tn" });
  run.answer(qid, "original", "year", "attempt", null, { response: "7" });
  run.recover(qid, 60);
  assert.notEqual(run.termination?.how, "max-steps");
  const leading: Row[] = [];
  for (const r of run.rows.slice(1)) { if (!r.qid || r.phase !== "investigate") break; leading.push(r); }
  assert.ok(leading.length >= 1 && leading.length <= PROBE_LIMIT, `probes first, at most ${PROBE_LIMIT} (${leading.length})`);
  assert.ok(leading.every((r) => r.right === true), "every probe right");
  // no lesson was given on a probed skill (nothing was wrong there), and step-first never asks the same calculation twice
  assert.equal(new Set(leading.map((r) => r.qid)).size, leading.length);
  // the firm cap: the whole recovery (probes, search, return and the proof after it) stays bounded
  assert.ok(asked(run.rows).length <= QUESTION_CAP + 4, `${asked(run.rows).length} questions`);
});
