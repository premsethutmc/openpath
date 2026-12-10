import assert from "node:assert/strict";
import test from "node:test";
import { foundationsOf } from "../../../packages/learning/src/foundations";
import { problemOf, whyStep } from "../../../packages/learning/src/families";

test("the contradiction uses odd prime multiplicity; a repeated factor permits a counterexample", () => {
  for (const [n, expected] of [[6, "2"], [12, "3"], [18, "2"]] as const) {
    const problem = problemOf(`gen:airrn:0,${n}`)!;
    assert.match(problem.prompt, /smallest prime.*odd number of times/);
    assert.equal(problem.answer, expected);
  }
  assert.equal(problemOf("gen:airrn:1,6"), null);
  for (const [m, least] of [[4, 2], [12, 6], [16, 4]]) {
    const problem = problemOf(`gen:airrn:1,${m}`)!;
    assert.equal(problem.answer, String(least));
    assert.doesNotMatch(problem.prompt, /because .*not prime/);
    assert.match(whyStep(problem, problem.steps.at(-1)!)!.join(" "), /required number of copies/);
    for (let a = 1; a <= least; a++) {
      assert.equal(a * a % m === 0 && a % m !== 0, a === least);
    }
  }
});

test("all signed surds in the word form are expressions, including the 82 negative values", () => {
  let total = 0, negative = 0;
  for (const p of [2, 3, 5, 7]) for (let s = 1; s <= 6; s++) for (const t of [-5, -4, -3, -2, 2, 3, 4, 5]) {
    const id = `gen:airrs:1,${p},${s},${t}`;
    const ordinary = problemOf(id)!;
    const word = problemOf(id + ":w")!;
    assert.match(word.prompt, /value of/);
    assert.doesNotMatch(word.prompt, /length|tile/i);
    assert.deepEqual(word.options, ordinary.options);
    assert.equal(word.answer, ordinary.answer);
    total++;
    if (s + t * Math.sqrt(p) < 0) negative++;
  }
  assert.equal(total, 192);
  assert.equal(negative, 82);
});

test("choosing 3 for √18 explains why only 2 gives a parity contradiction", () => {
  const lesson = foundationsOf("MATH.number.irrationality-proofs").find(f => f.lesson)!;
  const question = lesson.rounds!.flat().find(q => q.question.includes("√18"))!;
  assert.deepEqual(question.options, ["2", "3", "9", "18"]);
  assert.equal(question.options[question.answer], "2");
  const feedback = question.wrong[question.options.indexOf("3")];
  assert.match(feedback, /exponent of 3 on the right is 2 plus an even exponent.*stays even/);
  assert.match(feedback, /exponent of 2 is 1 plus an even exponent.*odd.*impossible in a²/);
});
