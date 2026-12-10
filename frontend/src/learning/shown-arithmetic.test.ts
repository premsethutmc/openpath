// shown-arithmetic@1 and running-pairs@1 (Class 10 recovery, Dec 2026): recovery can only ask about arithmetic that a
// question's own working shows as a step of two numbers. These families used to fold it into a named step ("evaluate",
// "squares", a product of four numbers), so a dropped carry, a missed tens digit or a lost decimal point inside them was
// never asked about.
import { test } from "node:test";
import assert from "node:assert/strict";
import { candidates, problemOf } from "../../../packages/learning/src/families";
import { checkStep, isArithmetic } from "../../../packages/learning/src/step-model";
import { gapCandidates, type Taught } from "../../../packages/learning/src/step-first";

const taught: Taught = Object.assign((_: string) => true, { first: (_: string) => 1 });

const keys = (qid: string) => gapCandidates(problemOf(qid)!.steps, taught).map((c) => c.key);
test("shown-arithmetic@1: the working shows the arithmetic a learner does, so recovery has a step to ask about", () => {
  const has = (qid: string, ...want: string[]) => { const k = keys(qid); for (const w of want) assert.ok(k.includes(w), `${qid}: ${w} not among ${k.join(", ")}`); };
  has("gen:alangle:7,17", "MA:subtract:borrow");
  has("gen:alangle:4,68", "MA:subtract:borrow");
  has("gen:amcone:0,8,0,2", "MM:2", "MA:add:carry", "DP:multiply");
  has("gen:amconev:0,1,0,1", "DP:multiply");
  has("gen:aicyls:5,14,0", "DP:multiply", "MM:2");
  has("gen:aorange:-2,-2,-6", "IM:multiply:2", "IM:multiply:1", "IA:add:-+");
  has("gen:alsum:1,17", "MM:2");
  has("gen:alsumr:1,4,20", "MM:2");
  has("gen:aogpsum:7,3,8", "MM:1");
  has("gen:aeeuc:1,146,103", "MM:1", "MA:subtract:borrow");
  has("gen:atsd:29,18,6,29,29,16", "MA:add:carry");
});

test("shown-arithmetic@1: every arithmetic step of these families is true and has two numbers; the question is unchanged in kind", () => {
  for (const fam of ["alangle", "amcone", "amconev", "aicyls", "aorange", "alsum", "alsumr", "aogpsum", "aeeuc", "atsd"]) {
    const all = candidates(fam), every = Math.max(1, Math.floor(all.length / 60));
    let seen = 0;
    for (let i = 0; i < all.length; i += every) {
      const p = problemOf(`gen:${fam}:${all[i].join(",")}`);
      if (!p) continue;
      seen++;
      for (const s of p.steps) {
        assert.equal(checkStep(s), null, `${p.id} ${s.id}: ${s.op}(${s.inputs.join(", ")}) = ${String(s.value)}`);
        if (isArithmetic(s.op)) assert.equal(s.inputs.length, 2, `${p.id} ${s.id}: two numbers per step`);
      }
    }
    assert.ok(seen >= 20, `${fam}: ${seen} questions checked`);
  }
});

test("running-pairs@1: a product or sum of three numbers is probed as its running calculations", () => {
  const k = gapCandidates([{ op: "multiply", inputs: [9, 5, 24], value: 1080, competency: "MATH.number.inverse-proportion" }], taught).map((c) => c.key);
  assert.ok(k.includes("MM:2"), k.join(", ")); // 45 × 24
  // a claim that is not true is left alone
  assert.deepEqual(gapCandidates([{ op: "multiply", inputs: [9, 5, 24], value: 1000, competency: "MATH.number.inverse-proportion" }], taught), []);
  assert.ok(gapCandidates([{ op: "add", inputs: [29, 18, 6], value: 53, competency: "MATH.statistics.dispersion" }], taught).some((c) => c.key === "MA:add:carry"));
});

// shown-arithmetic@2 (Class 10 recovery, Dec 2026): eight more families whose working hid a calculation in a named step, a
// product of three ratios, or π written as one factor 22/7.
test("shown-arithmetic@2: the calculation the learner does is a step recovery can ask about", () => {
  const has = (qid: string, ...want: string[]) => { const k = keys(qid); for (const w of want) assert.ok(k.includes(w), `${qid}: ${w} not among ${k.join(", ")}`); };
  has("gen:ammen:0,4,5,5,2,1", "MT:4x5");
  has("gen:alpsq:3,4,-2", "MT:4x4");
  has("gen:alpsq:1,-4,2", "MA:subtract:borrow"); // 20 − 16
  has("gen:aofclass:-3,-7,-2,2", "IM:divide:1", "IA:add:-+");
  has("gen:alfop:3,4,-4,3,-5,3", "MT:3x4");
  has("gen:ahgen:0,6,0", "MT:6x6");
  has("gen:ahgen:3,9,3", "MM:1");
  has("gen:aodom:0,6,-3", "FR:divide");
  has("gen:asparld:5,4,3,2,12", "MA:add:carry", "MT:5x5");
  has("gen:amfrust:2,4,1,1,6", "FR:divide"); // 21054 ÷ 7: π = 22/7 worked as × 22, then ÷ 7
});

test("shown-arithmetic@2: every arithmetic step is true, has two numbers and an explanation; the answer is the same", () => {
  for (const fam of ["ammen", "alpsq", "aofclass", "alfop", "ahgen", "aodom", "asparld", "amfrust"]) {
    const all = candidates(fam), every = Math.max(1, Math.floor(all.length / 60));
    let seen = 0;
    for (let i = 0; i < all.length; i += every) {
      const p = problemOf(`gen:${fam}:${all[i].join(",")}`);
      if (!p) continue;
      seen++;
      for (const s of p.steps) {
        assert.equal(checkStep(s), null, `${p.id} ${s.id}: ${s.op}(${s.inputs.join(", ")}) = ${String(s.value)}`);
        if (isArithmetic(s.op)) assert.equal(s.inputs.length, 2, `${p.id} ${s.id}: two numbers per step`);
      }
    }
    assert.ok(seen >= 20, `${fam}: ${seen} questions checked`);
  }
});
