/**
 * arithmetic-check@1: one Class 10 journey, end to end, through the shipped engine (LabRun drives recovery exactly as the family
 * site does). wrong answer → a probe on the exact operation → repair → back to the original problem → a fresh unaided transfer.
 *
 * The learner (lab/kid.ts) has ONE slip: a negative number times a negative number comes out negative ((−6) × (−6) = −36). It
 * works every question with its own arithmetic; a lesson on integer multiplication repairs the slip (the harness's assumption).
 * Every expectation below is worked by hand in the comments. Which question the engine asks is the engine's choice: the test
 * records it, and checks independently (readCalculation, from the question's own prompt) that it is the same operation as the
 * step that went wrong. Two deliberately broken versions of the journey must fail the same checks.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { LabRun, freshOf, type Row } from "../../../packages/learning/src/lab/drive";
import { Kid, workOut, type KidSlip, type Worker } from "../../../packages/learning/src/lab/kid";
import { question } from "../../../packages/learning/src/content";
import { FAMILIES } from "../../../packages/learning/src/families";
import { readCalculation, sameOperation, shapeOf } from "../../../packages/learning/src/arithmetic-check";

const IM = "MATH.number.integer-multiply", EXP = "MATH.number.exponents", QD = "MATH.algebra.quadratic-discriminant";
const NEG_SQUARE: KidSlip = { id: "negSquare", skill: IM, faulty: (op, a, b) => (op === "multiply" && a < 0 && b < 0 ? -(a * b) : null) };
/** how the learner works the two families it meets, with its own arithmetic (the maths written out) */
const WORK: Record<string, Worker> = {
  // x² + bx + c: b × b − 4 × c; 2, 1 or 0 real solutions as that is positive, zero or negative
  disc: (p, f) => { const D = f("subtract", f("multiply", p[0], p[0]), f("multiply", 4, p[1])); return D > 0 ? "2" : D === 0 ? "1" : "0"; },
  // integer expressions: a quiz score (right × points + wrong × (−penalty)), a falling temperature (start + hours × (−fall)),
  // or a written calculation
  aiintx: ([m, a, b, c, e], f, q) => (m === 2 ? String(f("add", f("multiply", a, b), f("multiply", c, -e))) : m === 3 ? String(f("add", a, f("multiply", c, -b))) : String(workOut(q.prompt, f) ?? "?")),
};
// x² − 6x + 9 = 0: (−6) × (−6) = 36, 4 × 9 = 36, 36 − 36 = 0: one solution, "1".
// With the slip, (−6) × (−6) = −36 and −36 − 36 = −72 < 0: "0".
const Q = "gen:disc:-6,9";
/** the step of Q that the slip hits, as a calculation */
const STEP = { op: "multiply", a: -6, b: -6, skill: IM };

function journey(kid: Kid) {
  const run = new LabRun("syn-class10", kid as never, { grade: 10, board: "tn", watch: [QD, IM] });
  run.answer(Q, "original", "year", "attempt", null);
  const end = run.recover(Q, 60);
  return { run, end, rows: run.rows };
}
const independent = (r: Row) => !!r.qid && (r.hints ?? 0) === 0 && !r.solution && ["original", "diagnostic", "practice", "check"].includes(r.activity ?? "");
const lessons = (rows: Row[]) => rows.filter((r) => r.prompt.startsWith("LESSON")).map((r) => r.active);
const twoNegatives = (prompt: string) => /\(?[−-]\d+\)?\s*×\s*\(?[−-]\d+\)?/.test(prompt);

/** The checks the journey must pass. Each returns what is wrong (nothing: it passes). */
function checks(rows: Row[], end: { phase: string }, run: LabRun) {
  const out: string[] = [];
  // 1. wrong on the learner's own working
  if (!(rows[0].qid === Q && rows[0].response === "0" && rows[0].right === false)) out.push(`1: the first try is ${rows[0].response}`);
  // 2. a probe on the exact operation, answered alone and wrong, BEFORE any lesson
  const firstLesson = rows.findIndex((r) => r.prompt.startsWith("LESSON"));
  const probe = rows.slice(0, firstLesson < 0 ? rows.length : firstLesson).find((r) => r.qid && r.qid !== Q && readCalculation(question(r.qid).prompt) && sameOperation(STEP, question(r.qid).prompt).verdict === "same");
  if (!probe) out.push("2: no question on a product of two negatives before the lesson");
  else if (probe.right !== false || !independent(probe)) out.push(`2: the probe ${probe.qid} was not answered wrong alone`);
  // 3. repair: one lesson, on integer multiplication only, and after it a product of two negatives right alone
  if (JSON.stringify(lessons(rows)) !== JSON.stringify([IM])) out.push(`3: lessons ${JSON.stringify(lessons(rows))}`);
  const after = firstLesson < 0 ? [] : rows.slice(firstLesson + 1);
  if (!after.some((r) => r.qid && r.qid !== Q && independent(r) && r.right && twoNegatives(question(r.qid).prompt))) out.push("3: no product of two negatives right alone after the lesson");
  // 4. back to the original: right, alone
  const back = rows.find((r) => r.phase === "return" && r.qid === Q && r.right);
  if (!back || back.response !== "1" || !independent(back)) out.push("4: the original is not right alone on return");
  if (end.phase !== "solved_after_help") out.push(`4: ended ${end.phase}`);
  // 5. a fresh unaided transfer, two days later: a typed discriminant question never seen, with b negative and an answer
  //    the slip would change (b² enters with the wrong sign), answered right with no help
  const t = freshOf(run, "disc", (id) => {
    const m = /^gen:disc:(-?\d+),(-?\d+)$/.exec(id);
    if (!m || question(id).type === "choice") return false;
    const [b, c] = [Number(m[1]), Number(m[2])], count = (D: number) => (D > 0 ? 2 : D === 0 ? 1 : 0);
    return b <= -2 && count(b * b - 4 * c) !== count(-(b * b) - 4 * c);
  });
  if (!t) { out.push("5: no fresh question"); return { out, transfer: null as Row | null }; }
  if (run.rows.some((r) => r.qid?.replace(/:(mc|w)$/, "") === t)) out.push(`5: ${t} was asked before`);
  run.now += 2 * 86_400_000;
  run.answer(t, "practice", "year", "transfer", null);
  const tr = run.rows.at(-1)!;
  if (!(tr.right && independent(tr))) out.push(`5: transfer ${t} answered ${tr.response}`);
  if (tr.status[QD] !== "independent") out.push(`5: discriminant is "${tr.status[QD]}" after the transfer`);
  return { out, transfer: tr };
}

const { run, end, rows } = journey(new Kid(NEG_SQUARE, { workers: WORK }));

test("Class 10 journey: wrong → the exact operation → repair → the original → fresh unaided transfer", () => {
  const { out, transfer } = checks(rows, end, run);
  assert.deepEqual(out, []);
  // the record of this run, step by step (the fixed question order the engine chose)
  // 1 · x² − 6x + 9 = 0 answered "0" (the slip: −36 − 36 = −72)
  assert.deepEqual([rows[0].qid, rows[0].response, rows[0].right, rows[0].fired], [Q, "0", false, ["negSquare"]]);
  // 2 · another equation confirms it: x² − 2x + 1: (−2) × (−2) = 4, 4 − 4 = 0 → "1"; the slip gives −4 − 4 = −8 → "0"
  assert.deepEqual([rows[1].phase, rows[1].qid, rows[1].response, rows[1].right], ["investigate", "gen:disc:-2,1", "0", false]);
  // 3 · the exact operation alone: −13 × (−9) = 117; the slip gives −117
  assert.deepEqual([rows[2].qid, rows[2].active, rows[2].response, rows[2].right, rows[2].hints], ["gen:ajimul:-13,-9", IM, "-117", false, 0]);
  const c = readCalculation(question(rows[2].qid!).prompt)!;
  assert.equal(shapeOf(c.op, c.a, c.b), "signed multiply 2 negative");
  // 4 · the lesson is on integer multiplication (not exponents, not the discriminant)
  assert.deepEqual([rows[3].prompt.startsWith("LESSON"), rows[3].active], [true, IM]);
  // after it, on its own: (−7) × (−9) − (−15) ÷ (−3) = 63 − 5 = 58, and (−3) × (−7) − (−24) ÷ (−6) = 21 − 4 = 17
  assert.deepEqual(rows.filter((r) => r.qid === "gen:aiintx:1,-3,-7,-24,-6").map((r) => [r.response, r.right, r.hints]), [["17", true, 0]]);
  // 5 · back to the original: "1", right, no help
  const back = rows.find((r) => r.phase === "return")!;
  assert.deepEqual([back.qid, back.response, back.right, back.activity, back.hints], [Q, "1", true, "original", 0]);
  assert.equal(end.phase, "solved_after_help");
  // solved after help is not "on your own": the discriminant is still "guided" until a fresh question comes out alone
  assert.equal(back.status[QD] === "independent", false);
  // 6 · fresh, typed, unaided, two days later: x² − 12x − 20 = 0: 144 − (−80) = 224 > 0 → "2"; the slip gives −144 + 80 < 0 → "0"
  assert.deepEqual([transfer!.qid, transfer!.response, transfer!.right, transfer!.hints, transfer!.day], ["gen:disc:-12,-20", "2", true, 0, 2]);
  assert.equal(transfer!.status[QD], "independent");
});

test("broken journey: a lesson that does not repair the slip must fail the checks", () => {
  // the same learner, except that teaching changes nothing
  class Unrepaired extends Kid { taught(c: string) { this.lessons.push(c); } }
  const j = journey(new Unrepaired(NEG_SQUARE, { workers: WORK }));
  const { out } = checks(j.rows, j.end, j.run);
  assert.ok(out.some((x) => x.startsWith("3:")), out.join("; "));
  assert.ok(out.some((x) => x.startsWith("4:")), out.join("; "));
  assert.notEqual(j.end.phase, "solved_after_help");
});

test("broken journey: the slip filed under exponents (as before) teaches the wrong lesson and must fail the checks", () => {
  // disc's predicted mistake "negative-square" filed under exponents, as it was until this change
  const def = FAMILIES.get("disc")!;
  const bugs = def.bugs!;
  (def as { bugs: typeof bugs }).bugs = (p) => bugs(p).map((b) => (b.id === "negative-square" ? { ...b, competency: EXP } : b));
  try {
    const j = journey(new Kid(NEG_SQUARE, { workers: WORK }));
    const { out } = checks(j.rows, j.end, j.run);
    // the first lesson is on exponents, with positive bases only (11², 5⁴): not the slip
    assert.equal(lessons(j.rows)[0], EXP);
    assert.ok(out.some((x) => x.startsWith("3: lessons")), out.join("; "));
  } finally {
    (def as { bugs: typeof bugs }).bugs = bugs;
  }
});
