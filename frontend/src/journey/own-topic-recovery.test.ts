import assert from "node:assert/strict";
import test, { before, after } from "node:test";
import { problemKeyOf, problemOf } from "../../../packages/learning/src/families";
import { rehearse, slipById } from "../../../packages/learning/src/lab/rehearsal";

// These journeys measure lesson effectiveness inside the Node rehearsal only.
const previousDemo = process.env.OPENPATH_INTERNAL_TOPIC_DEMO;
before(() => { process.env.OPENPATH_INTERNAL_TOPIC_DEMO = "1"; });
after(() => { if (previousDemo === undefined) delete process.env.OPENPATH_INTERNAL_TOPIC_DEMO; else process.env.OPENPATH_INTERNAL_TOPIC_DEMO = previousDemo; });

test("a repeated conjugate error leads to the identities lesson and two fresh unaided checks before return", () => {
  const original = "gen:ansecpt:4,1,0,0";
  const { run } = rehearse(original, slipById("trigSameConjugate"));
  const back = run.rows.findIndex(row => row.phase === "return");
  assert.ok(back > 0);
  const before = run.rows.slice(0, back);
  assert.equal(before[1].right, false);
  assert.equal(before[2].active, "MATH.trigonometry.identities");
  assert.equal(before[2].prompt, "LESSON reciprocal_pair");
  const checks = before.slice(3);
  assert.equal(checks.length, 2);
  assert.ok(checks.every(row => row.phase === "investigate" && row.right));
  const questions = before.filter(row => row.qid).map(row => problemKeyOf(row.qid!));
  assert.equal(new Set(questions).size, questions.length);
  assert.equal(run.rows[back].qid, original);
  assert.equal(run.rows[back].right, true);
});

test("a next-multiple error can resemble counting n steps, but a correct topic check returns the child to arithmetic support", () => {
  const original = "gen:apn:9,8,6";
  const { run } = rehearse(original, slipById("nextMultiple"));
  const attempts = run.events.filter(e => e.record === "attempt");
  assert.equal(attempts[0].response, "54");
  assert.equal(attempts[1].context, `topic-check:${original}`);
  assert.equal(run.rows[1].right, true);
  const back = run.rows.findIndex(row => row.phase === "return");
  assert.ok(back > 0);
  const before = run.rows.slice(0, back);
  assert.deepEqual(before.filter(row => row.prompt.startsWith("LESSON")).map(row => row.active),
    ["MATH.number.multiplication-tables"]);
  const lesson = before.findIndex(row => row.prompt.startsWith("LESSON"));
  assert.equal(before[lesson - 1].right, false);
  assert.deepEqual(before.slice(lesson + 1).map(row => row.right), [true, true]);
  assert.equal(run.rows[back].qid, original);
  assert.equal(run.rows[back].right, true);
});

for (const [slip, original, skill, strategy] of [
  ["inverseCrossSign", "gen:apinvf:-4,-3,2,-3", "MATH.algebra.inverse-functions", "worked_steps"],
  ["quadraticPlusOnly", "gen:auqsplit:1,4,3,-8", "MATH.algebra.quadratics", "both_factors"],
  ["pickLargerRoot", "gen:auqwp:2,60,15,3", "MATH.algebra.quadratics", "requested_quantity"],
  ["cartesianSwap", "gen:apcartset:3,2,-2,0,0", "MATH.sets-relations.cartesian-product", "read_ordered_pairs"],
  ["graphSign", "gen:alqline:1,-3,-3", "MATH.algebra.quadratic-graphs", "worked_steps"],
  ["unitRateInverse", "gen:prop:6,14,8", "MATH.number.proportion", "worked_steps"],
  ["remainderAsQuotient", "gen:anmod:209,9", "MATH.number.modular-arithmetic", "worked_steps"],
]) {
  test(`${slip} receives the topic lesson and answers two different checks before returning`, () => {
    const { run } = rehearse(original, slipById(slip));
    const back = run.rows.findIndex(row => row.phase === "return");
    assert.ok(back > 0);
    const before = run.rows.slice(0, back);
    const lesson = before.findIndex(row => row.active === skill && row.prompt === `LESSON ${strategy}`);
    assert.ok(lesson > 0);
    assert.equal(before[lesson - 1].right, false);
    assert.deepEqual(before.slice(lesson + 1).map(row => row.right), [true, true]);
    const keys = before.flatMap(row => row.qid ? [problemKeyOf(row.qid)] : []);
    assert.equal(new Set(keys).size, keys.length);
    assert.equal(run.rows[back].qid, original);
    assert.equal(run.rows[back].right, true);
  });
}

test("recognising a new written mistake preserves the options and keys already released", () => {
  for (const [id, key, options] of [
    ["gen:prop:2,2,3:mc", "B", ["5", "6", "7", "12"]],
    ["gen:ansecpt:2,1,1,3:mc", "B", ["1/4", "3/5", "2", "5/3"]],
    ["gen:apinvf:-5,-4,2,2:mc", "C", ["(2x + 4)/(2x + 5)", "(2x + 2)/(−5x − 4)", "(−2x − 4)/(2x + 5)", "(−5x − 4)/(2x + 2)"]],
  ] as const) {
    const problem = problemOf(id);
    assert.equal(problem?.answer, key);
    assert.deepEqual(problem?.options, options);
  }
});
