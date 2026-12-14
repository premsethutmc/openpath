/**
 * The rewritten sets lessons (revise-batch3a) are taught screens, not machine-checked worked examples: nothing else
 * compares a line such as "A ∪ B = {3, 4, 6, 8, 9, 12}" with the question it is about. This test does, independently
 * of the family's own solver: it rebuilds U, A and B from the question's numbers (U = 1..n, A the multiples of a, B the
 * multiples of b) and recomputes every set a screen writes out.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { moduleFor } from "../../../packages/learning/src/content";
import { exposureKey, problemOf } from "../../../packages/learning/src/families";
import { teachingEligibility } from "../../../packages/learning/src/teaching-contract";

const SETS = "MATH.algebra.sets";
const truthFor = (n: number, a: number, b: number): Record<string, number[]> => {
  const U = Array.from({ length: n }, (_, i) => i + 1);
  const A = U.filter((x) => x % a === 0), B = U.filter((x) => x % b === 0);
  const inA = (x: number) => A.includes(x), inB = (x: number) => B.includes(x);
  return {
    "A": A, "B": B,
    "A ∪ B": U.filter((x) => inA(x) || inB(x)), "A ∩ B": U.filter((x) => inA(x) && inB(x)),
    "A − B": U.filter((x) => inA(x) && !inB(x)), "B − A": U.filter((x) => inB(x) && !inA(x)),
    "(A ∪ B)′": U.filter((x) => !inA(x) && !inB(x)), "A′": U.filter((x) => !inA(x)), "B′": U.filter((x) => !inB(x)),
    "Both": U.filter((x) => inA(x) && inB(x)), "A only": U.filter((x) => inA(x) && !inB(x)),
    "B only": U.filter((x) => inB(x) && !inA(x)), "no and no": U.filter((x) => !inA(x) && !inB(x)),
  };
};
const numbers = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean).map(Number);
/** The sets a line writes out: "X = {…}" (several on one line, separated by commas; "A ∩ B = the middle = {12}" is A ∩ B)
 * or "Both: 12". [] if it writes none. */
function written(line: string): { name: string; members: number[] }[] {
  const braces = [...line.matchAll(/([^,{}=]+?)(?: = [^,{}=]+?)* = \{([^}]*)\}/g)].map((m) => ({ name: m[1]!.trim(), members: numbers(m[2]!) }));
  if (braces.length) return braces;
  const listed = /^(Both|A only|B only|no and no): ([\d, ]+)$/.exec(line);
  return listed ? [{ name: listed[1]!, members: numbers(listed[2]!) }] : [];
}
/** The faults of one screen's lines against its own question: [] when every written set is right. */
function faults(instance: string, math: readonly string[]): string[] {
  const p = problemOf(instance)!;
  const [n, a, b] = p.params as number[];
  const truth = truthFor(n!, a!, b!);
  return math.flatMap((line) => written(line).flatMap(({ name, members }) =>
    !truth[name] ? [`${instance}: "${line}" names a set this test cannot recompute (${name})`]
      : truth[name]!.join(",") !== members.join(",") ? [`${instance}: "${line}" should be {${truth[name]!.join(", ")}}`] : []));
}

test("sets: every set a rewritten lesson writes out is the set its own question gives (recomputed from U, A and B)", () => {
  const m = moduleFor(SETS)!;
  let checked = 0;
  for (const s of m.strategies.filter((x) => ["worked_steps", "venn", "table"].includes(x.id))) {
    assert.deepEqual(teachingEligibility(m, s).violations, [], `${s.id}: automatic teaching checks`);
    let statesAnswer = false;
    for (const sc of s.screens) {
      assert.ok(sc.instance, `${s.id}: "${sc.title}" names its question`);
      assert.deepEqual(faults(sc.instance!, sc.math ?? []), [], `${s.id}: "${sc.title}"`);
      checked += (sc.math ?? []).flatMap(written).length;
      const p = problemOf(sc.instance!)!;
      const asked = String(p.steps.at(-1)!.inputs[0]);
      statesAnswer ||= (sc.math ?? []).flatMap(written).some((w) => w.name === asked && w.members.join(",") === p.answer);
    }
    assert.ok(statesAnswer, `${s.id}: one screen works its question through to the answer`);
    // the guided and check questions are not a screen's example, and their answers are the recomputed sets
    const shown = new Set(s.screens.map((sc) => exposureKey(sc.instance!)));
    for (const id of [s.guided, s.check]) {
      assert.ok(!shown.has(exposureKey(id)), `${s.id}: ${id} is not a shown example`);
      const p = problemOf(id.replace(/:(mc|w)$/, ""))!;
      const [n, a, b] = p.params as number[];
      assert.equal(p.answer, truthFor(n!, a!, b!)[String(p.steps.at(-1)!.inputs[0])]!.join(","), `${s.id}: ${id}`);
    }
    assert.notEqual(exposureKey(s.guided), exposureKey(s.check), `${s.id}: guided and check differ`);
  }
  assert.ok(checked >= 15, `the lessons write out at least 15 sets (${checked}), so this is not an empty check`);
});

test("control: a wrong member, a missing member and an unknown set name are each caught", () => {
  const id = "gen:aosetop:13,3,4,0"; // U = 1..13, A multiples of 3, B multiples of 4
  assert.deepEqual(faults(id, ["A = {3, 6, 9, 12}, B = {4, 8, 12}", "A ∪ B = {3, 4, 6, 8, 9, 12}", "Both: 12"]), []);
  assert.equal(faults(id, ["A ∪ B = {3, 4, 6, 8, 9, 12, 13}"]).length, 1);
  assert.equal(faults(id, ["A ∩ B = {}"]).length, 1);
  assert.equal(faults(id, ["A − B = {3, 6, 9, 12}"]).length, 1, "the lesson's own named slip (keeping 12)");
  assert.equal(faults(id, ["A △ B = {3, 4, 6, 8, 9}"]).length, 1);
});
