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
import { CHECKS, divisionProbes, FACT_KEYS, gapCandidates, PROBE_LIMIT, QUESTION_CAP, stepGap } from "../../../packages/learning/src/step-first";

const MT = "MATH.number.multiplication-tables";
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
  // division-as-fraction@1: 13 ÷ 6 and 5 ÷ 36 (a probability) do not end: fraction division only (no decimal ends), probed with
  // the division itself written as a fraction (13/6, 5/36; not 2, not 0)
  assert.deepEqual(gap(stepGap({ ...s, inputs: [13, 6], value: 13 / 6 }, tn)), { skill: FR_MUL, key: "FR:divide", asks: [] });
  assert.deepEqual(gap(stepGap({ ...s, inputs: [5, 36], value: 5 / 36 }, tn)), { skill: FR_MUL, key: "FR:divide", asks: [] });
  assert.ok(divisionProbes(5, 36).every((id) => { const [a, b] = id.split(":")[2].split(",").map(Number); return a < b; }), "a probability is probed below 1");
  assert.equal(stepGap({ ...s, inputs: [13, 6], value: 13 / 6 }, (k) => k !== FR_MUL), null);
  assert.deepEqual(divisionProbes(13, 6).slice(0, 3), ["gen:wdivf:13,6", "gen:wdivf:14,6", "gen:wdivf:11,6"]);
  for (const id of divisionProbes(13, 6)) { const [a, b] = id.split(":")[2].split(",").map(Number); assert.ok(a % b !== 0 && !Number.isInteger((a * 1e4) / b), id); }
  // a times-table fact is probed (MT:4x7), but not doubling or × 10, and only after every other calculation, at most FACT_KEYS
  assert.deepEqual(stepGap({ op: "multiply", inputs: [4, 7], value: 28, competency: "x" }, () => true), { skill: MT, key: "MT:4x7" });
  assert.equal(stepGap({ op: "multiply", inputs: [2, 7], value: 14, competency: "x" }, () => true), null);
  assert.equal(stepGap({ op: "multiply", inputs: [10, 7], value: 70, competency: "x" }, () => true), null);
  const f = gapCandidates([3, 4, 5, 6].map((k) => ({ op: "multiply", inputs: [k, 7], value: 7 * k, competency: "x" })).concat([{ op: "subtract", inputs: [3, -4], value: 7, competency: "x" }]), () => true);
  assert.deepEqual(f.map((x) => x.key), ["IA:subtract:+-", ...["MT:3x7", "MT:4x7", "MT:5x7", "MT:6x7"].slice(0, FACT_KEYS)]);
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

test("(d) a learner with no arithmetic gap: at most PROBE_LIMIT probes and FACT_KEYS facts, then the search goes on and ends", () => {
  const qid = "gen:altria:-4,-3,3,2,2,4";
  const kid = new Kid({ id: "none", skill: DP, faulty: () => null }, { workers: WORKERS });
  const run = new LabRun("step-first-none", kid as never, { grade: 10, board: "tn" });
  run.answer(qid, "original", "year", "attempt", null, { response: "7" });
  run.recover(qid, 60);
  assert.notEqual(run.termination?.how, "max-steps");
  const leading: Row[] = [];
  for (const r of run.rows.slice(1)) { if (!r.qid || r.phase !== "investigate") break; leading.push(r); }
  // facts-after-limit@1: at most PROBE_LIMIT other calculations, then at most FACT_KEYS of the problem's times-table facts
  const facts = leading.filter((r) => question(r.qid!).competency === MT).length;
  assert.ok(leading.length - facts >= 1 && leading.length - facts <= PROBE_LIMIT && facts <= FACT_KEYS, `probes first, at most ${PROBE_LIMIT} and ${FACT_KEYS} facts (${leading.length - facts}, ${facts})`);
  assert.ok(leading.every((r) => r.right === true), "every probe right");
  // no lesson was given on a probed skill (nothing was wrong there), and step-first never asks the same calculation twice
  assert.equal(new Set(leading.map((r) => r.qid)).size, leading.length);
  // the firm cap: the whole recovery (probes, search, return and the proof after it) stays bounded
  assert.ok(asked(run.rows).length <= QUESTION_CAP + 4, `${asked(run.rows).length} questions`);
});

test("(e) 13 ÷ 6 answered 2 in a Class 10 problem: probe 13 ÷ 6 alone, fraction lesson, two fraction checks, back within 8 questions", () => {
  const qid = "gen:alfop:3,4,1,1,3,3"; // (f/g)(3) = 13/6
  assert.ok(problemOf(qid)!.steps.some((s) => s.op === "divide" && s.inputs[0] === 13 && s.inputs[1] === 6), "the problem divides 13 by 6");
  const { run, outcome } = rehearse(qid, simulationSlip(qid, slipById("halfOdd")));
  const rows = toReturn(run.rows, qid);
  assert.ok(rows.length > 1, "the problem came back");
  assert.ok(asked(rows).length <= 8, `back within 8 questions (${asked(rows).length})`);
  const probe = asked(rows).find((r) => r.qid!.startsWith("gen:wdivf:"))!;
  assert.equal(probe.qid, "gen:wdivf:13,6");
  assert.equal(probe.response, "2");
  assert.equal(probe.right, false);
  assert.deepEqual(lessons(rows).map((r) => r.active), [FR_MUL]);
  const after = asked(rows.slice(rows.indexOf(lessons(rows)[0]) + 1));
  assert.equal(after.length, CHECKS + 1);
  // the checks are fresh divisions that do not end, answered as fractions on the learner's own
  for (const r of after.slice(0, CHECKS)) {
    const m = /^gen:wdivf:(\d+),(\d+)$/.exec(r.qid!);
    assert.ok(m && !Number.isInteger((Number(m[1]) * 1e4) / Number(m[2])) && r.right === true && /\//.test(r.response ?? ""), `${r.qid} ${r.response}`);
  }
  assert.equal(after.at(-1)!.qid, qid);
  assert.equal(after.at(-1)!.right, true);
  assert.equal(outcome.failure ?? null, null);
});

test("(f) 4 × 7 recalled as 32 (the next multiple) in a Class 10 Cartesian product: the fact alone, a times-table lesson, a fresh fact, back", () => {
  const qid = "gen:aocart:4,7,0"; // n(A × B) = 4 × 7
  const { run } = rehearse(qid, slipById("nextMultiple"));
  const rows = toReturn(run.rows, qid);
  assert.ok(asked(rows).length <= 8, `back within 8 questions (${asked(rows).length})`);
  const probe = asked(rows).find((r) => r.phase === "investigate" && /^\s*\d+ × \d+ = \?/.test(r.prompt))!;
  assert.match(probe.prompt, /^(4 × 7|7 × 4) = \?/);
  assert.equal(probe.right, false);
  assert.deepEqual(lessons(rows).map((r) => r.active), [MT]);
  const after = asked(rows.slice(rows.indexOf(lessons(rows)[0]) + 1));
  assert.ok(after.length >= 2 && after.slice(0, -1).every((r) => r.right === true && /^(4 × 7|7 × 4) = \?/.test(r.prompt)), after.map((r) => r.prompt).join(" | "));
  assert.equal(after.at(-1)!.right, true);
});
