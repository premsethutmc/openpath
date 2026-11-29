/**
 * child-lab@2: independent fixtures for the lab child. Every expected value here was worked out by hand from the slip's
 * written description, not by running the slip: if the lab's arithmetic drifts from what the slip says a child does, this
 * fails. Also held: the child never reads a question's answer, worked solution or parameters, and every learning policy
 * does what it says.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LabChild, SLIPS, type Op } from "../../../packages/learning/src/lab/slips";
import { askedCalculation, Calc, evaluate } from "../../../packages/learning/src/lab/work";

type Case = [op: Op, a: number, b: number, wrong: number | null];
const FIXTURES: Record<string, Case[]> = {
  signMul: [["mul", 4, -20, 80], ["div", -60, 4, 15], ["mul", -3, 5, 15], ["mul", -8, -8, null], ["mul", 3, 4, null], ["mul", 0, -5, null], ["add", -3, 5, null]],
  subNeg: [["sub", 16, -80, -64], ["sub", 5, -6, -1], ["sub", -28, -31, -59], ["sub", 16, 80, null], ["add", 3, -5, null]],
  fact78: [["mul", 7, 8, 54], ["mul", 8, 7, 54], ["mul", -7, 8, -54], ["div", 56, 7, 9], ["div", 56, 8, 6], ["mul", 7, 7, null], ["div", 63, 7, null]],
  tables78: [["mul", 7, 6, 40], ["mul", 8, 9, 70], ["mul", 7, 1, 5], ["div", 56, 7, 9], ["div", 42, 7, 7], ["mul", 6, 6, null], ["mul", 70, 8, null], ["div", 50, 7, null]],
  powAsMul: [["pow", 7, 2, 14], ["pow", 5, 4, 20], ["pow", 10, 2, 20], ["pow", 2, 2, null], ["pow", 6, -3, null], ["pow", 0, 3, null]],
  noCarry: [["add", 47, 38, 75], ["add", 19, 37, 46], ["add", 70, 56, 26], ["add", 23, 45, null], ["add", -3, 5, null]],
  smallerFromLarger: [["sub", 52, 27, 35], ["sub", 908, 235, 733], ["sub", 75, 23, null], ["sub", 27, 52, null]],
  // fbottom(b, d): the bottom two fractions are added over; fscale(b, L): what a top over b is multiplied by to rename it over L
  addTopsBottoms: [["fbottom", 2, 3, 5], ["fbottom", 4, 8, 12], ["fscale", 2, 5, 1], ["fscale", 3, 6, 1], ["fbottom", 5, 5, null], ["fscale", 6, 6, null], ["add", 1, 1, null], ["div", 2, 5, null]],
  keepSign: [["move", 11, 5, 16], ["move", 9, 8, 17], ["move", -17, -20, -37], ["move", 1, -2, -1], ["move", 5, 0, null], ["add", 11, 5, null], ["sub", 11, 5, null]],
  // an evaluation-order slip: no single operation changes; the worker applies it (below)
  leftToRight: [["add", 2, 3, null], ["mul", 3, 4, null], ["sub", 20, 10, null], ["div", 12, 4, null]],
};
test("fixtures: every slip in the catalogue has hand-worked cases", () => {
  assert.deepEqual(Object.keys(FIXTURES).sort(), Object.keys(SLIPS).sort());
});
for (const [id, cases] of Object.entries(FIXTURES)) {
  test(`slip ${id}: changes exactly the operations it describes`, () => {
    for (const [op, a, b, wrong] of cases) assert.equal(SLIPS[id].faulty(op, a, b), wrong, `${id}: ${a} ${op} ${b}`);
  });
}

const plain = new LabChild([], { kind: "unsuccessful" });
const val = (src: string, ch: LabChild = plain) => evaluate(src, new Calc(ch))?.v ?? null;
test("calculation: precedence, signs, powers and brackets", () => {
  assert.equal(val("−3²"), -9); // the power binds before the minus
  assert.equal(val("(−3)²"), 9);
  assert.equal(val("2^3^2"), 512); // right-associative
  assert.equal(val("6⁵ × 6⁻³"), 36);
  assert.equal(val("√256"), 16);
  assert.equal(val("(−8) × 4 − (−60) ÷ (−4)"), -47);
  assert.equal(val("10 − 4 − 3"), 3); // left-associative
  assert.equal(val("(3 + 4"), null); // an unclosed bracket is not a calculation
  assert.equal(val("2(3)"), null);
  assert.equal(val("x + 1"), null);
});
test("calculation: a child working strictly left to right (brackets still first)", () => {
  const ltr = new LabChild(["leftToRight"], { kind: "unsuccessful" });
  assert.equal(val("2 + 3 × 4", ltr), 20); // (2 + 3) × 4
  assert.equal(val("27 − 3 × 5", ltr), 120); // (27 − 3) × 5
  assert.equal(val("24 + 12 ÷ 4", ltr), 9); // 36 ÷ 4
  assert.equal(val("2 × 3 + 4", ltr), 10); // left to right is right here
  assert.equal(val("20 − 10 + 7", ltr), 17);
  assert.equal(val("(2 + 3) × 4", ltr), 20);
  assert.equal(val("11 × (10 − 5)", ltr), 55);
  assert.equal(val("2 + (3 × 4)", ltr), 14); // brackets first
  assert.equal(val("2 + 3 × 4"), 14);
});
test("calculation: the asked part of a question's words", () => {
  const cases: [string, string | null][] = [
    ["126 ÷ 7 = ?", "126 ÷ 7"], ["Work out (−8) × 4 − (−60) ÷ (−4).", "(−8) × 4 − (−60) ÷ (−4)"], ["Which equals 8 × 6?", "8 × 6"],
    ["Quick one: 7 × 7 = ?", "7 × 7"], ["8 × 8 = 64. So 8 × 9 = ?", "8 × 9"], ["7 × 6 = 7 × 5 + 7 × 1 = 35 + 7 = ?", "35 + 7"],
    ["4 + 13 = ? (You can count on from 4 on the number line.)", "4 + 13"], ["Find the value of 2⁰ + 4⁰.", "2⁰ + 4⁰"],
    ["6 × 2 = 12. Double it: 6 × 4 = ?", "6 × 4"], ["Work out 9 × 9 − (−48) ÷ 6. Choose one.", "9 × 9 − (−48) ÷ 6"],
    ["Build the 18 times table from facts you know: 18 × 7 = 10 × 7 + 8 × 7. What is 18 × 7? Choose one.", "10 × 7 + 8 × 7"],
    ["? × 7 = 56. What is the missing number?", null], ["Find x: 5x = 5.", null], ["Find x: x ÷ 2 = 12.", null], ["Solve x² − 5x + 6 = 0. Give both solutions, separated by a comma.", null],
  ];
  for (const [p, want] of cases) assert.equal(askedCalculation(p), want, p);
});

/** whole questions worked by a child with one slip; every expected answer worked out by hand */
const WORKED: [slips: string[], qid: string, text: string, fired: string[]][] = [
  [["signMul"], "gen:disc:-4,-20", "0", ["signMul"]], // 16 − 80 = −64 < 0
  [["subNeg"], "gen:disc:-4,-20", "0", ["subNeg"]], // 16 − (−80) taken as 16 + (−80) = −64
  [["powAsMul"], "gen:disc:-4,-20", "2", ["powAsMul"]], // (−4)² as −8; −8 + 80 = 72 > 0: right by luck
  [[], "gen:disc:-4,-20", "2", []],
  [["fact78"], "gen:ldiv:18,7", "19", ["fact78"]], // 12 ÷ 7 → 1 r 5; 56 ÷ 7 recalled as 9
  [["tables78"], "gen:ldiv:18,7", "21", ["tables78"]], // 7×2 = 12 fits 12 exactly → 2 r 0; 7×1 = 5 fits 6 → 1
  [[], "gen:ldiv:18,7", "18", []],
  [["noCarry"], "gen:addr:47,38", "75", ["noCarry"]],
  [["smallerFromLarger"], "gen:acsub2:52,27", "35", ["smallerFromLarger"]],
  [["addTopsBottoms"], "gen:faddu:1,2,1,3", "2/5", ["addTopsBottoms"]], // tops 1 + 1, bottoms 2 + 3
  [[], "gen:faddu:1,2,1,3", "5/6", []], // over 6: 3 + 2 sixths
  [["addTopsBottoms"], "gen:faddu:1,2,1,4", "1/3", ["addTopsBottoms"]], // 2/6, written simplest
  [[], "gen:avfas:1,5,8,2,2,7,0", "3 51/56", []], // 1 + 2 wholes; 35/56 + 16/56 = 51/56
  [["addTopsBottoms"], "gen:avfas:1,5,8,2,2,7,0", "3 7/15", ["addTopsBottoms"]], // 1 + 2 wholes; (5 + 2)/(8 + 7)
  [["addTopsBottoms"], "gen:aefword:2,3,5,8,1,1", "1/24", []], // a jug, milk poured out: taken away, which the slip does not touch
  [[], "eq-d2", "2", []], // 1/3 = □/6: 6 ÷ 3 = 2, 1 × 2
  [[], "fm-d1", "B", []], // the pieces are not equal
  [["leftToRight"], "gen:agbod:0,2,3,4", "20", ["leftToRight"]], // 2 + 3 = 5, then 5 × 4
  [[], "gen:agbod:0,2,3,4", "14", []],
  [["leftToRight"], "gen:agbod:2,17,2,7", "133", []], // (17 + 2) × 7: brackets first, right anyway
  [["leftToRight"], "gen:agbod:2,33,7,11:w", "440", []], // the story acted out: (33 + 7) chairs in each of 11 rows
  [["leftToRight"], "gen:agterm:59,0", "6", ["leftToRight"]], // (7 + 5) × 9 + (4 + 2) × 3 + 40 ÷ 4 cut at every sign: 6 pieces
  [[], "gen:agterm:59,0", "3", []],
  [["leftToRight"], "gen:agwrite:1,33,4,4", "A", ["leftToRight"]], // story 33 − 16 = 17; its own values 25, 116, 116, 33: nearest A
  [[], "gen:agwrite:1,33,4,4", "B", []], // 33 − 4 × 4 = 17
  [["tables78"], "mt-p1", "B", ["tables78"]], // 8 × 6 = 46: option B
  [[], "mt-p1", "C", []],
  [["signMul"], "gen:apmmul:-3,-3,1,-2,4,-1,5,0", "[[27, 3], [14, 1]]", ["signMul"]], // (−3)(4)+(−3)(5) = 12+15 …
  [["signMul"], "qd-d1", "-1,6", ["signMul"]], // (−6) × 1 taken as 6, (−6) + 1 = −5: (x − 6)(x + 1)
  [["signMul"], "gen:aiintx:2,13,2,5,1", "31", ["signMul"]], // 13 × 2 + 5 × (−1) taken as 26 + 5
  [["subNeg"], "gen:aitemp:-6,5,0", "-1", ["subNeg"]], // 5 − (−6) taken as 5 + (−6)
  [["fact78"], "gen:amf69:1,8,3", "9", ["fact78"]],
  [[], "gen:ajfsq:1,5,8,1", "(5, 8)", []], // 25x² + 80xy + 64y²: 5 × 5 = 25 and 8 × 8 = 64 are the largest squares that fit
  [[], "gen:ajfsq:0,10,1,1", "(10, 1)", []], // 100x² − y²: y² on its own is 1y²
  [[], "gen:ajfsq:3,7,3,0", "(7, 3)", []], // 7x² − 63: take out 7, 63 ÷ 7 = 9 = 3²
  [[], "gen:ajfcub:2,3,2,2", "6", []], // (3x + 2y + 2z)(…): the xy term is 3 × 2
  [["tables78"], "gen:ajfcub:0,2,7,0", "12", ["tables78"]], // (2x + 7)(4x² − □x + 49): 2 × 7 recalled as 12
  [["signMul"], "gen:ajfgrp:1,5,1,-2,2", "(1, 2)", ["signMul"]], // 5x² + 2x − 10x − 4, factor (5x + 2): −4 ÷ 2 taken as 2
  [[], "gen:ajfgrp:0,6,2,3,1", "(6, 2, 3)", []], // 12x²y − 18xy²: 6 is the largest number dividing 12 and 18
  [[], "gen:ajfspl:1,-3,2,5", "(-3, 5)", []], // 2x² − x − 15 = (x + □)(2x + □): −3 × 5 = −15 and 1 × 5 + (−3) × 2 = −1
  [["signMul"], "gen:ajfspl:3,-8,6,7", "(-7, 8)", ["signMul"]], // 18x² − 27x − 56: (−8) × 6 taken as 48, so no pair checks; the closest
  [[], "gen:alsplit:0,4,-5,3,-2", "-15,-8", []], // r + s = −23, rs = 120: 120 ÷ (−15) = −8 and −15 + (−8) = −23
  [["signMul"], "gen:alsplit:1,2,1,1,-3", "3,1/2", ["signMul"]], // 2x² − 5x − 3: 2 × (−3) taken as 6, 6 ÷ (−6) as 1 (sum −5), and the zero −1 ÷ 2 as 1/2
  [["keepSign"], "gen:lin:2,5,3", "8", ["keepSign"]], // 2x + 5 = 11: the + 5 moved as + 5, 2x = 16
  [[], "gen:lin:2,5,3", "3", []],
  [["keepSign"], "gen:lboth:9,7,8,2", "16/17", ["keepSign"]], // 9x + 7 = 8x + 9: 9x + 8x = 9 + 7
  [["keepSign"], "gen:lbrk:5,-4,2,1", "-37/7", ["keepSign"]], // 5(x − 4) = 2x − 17: 5x − 20; 5x + 2x = −17 + (−20)
  [[], "gen:lbrk:5,-4,2,1", "1", []],
  [["keepSign"], "gen:ahone:0,4,1", "9", ["keepSign"]], // x + 4 = 5: x = 5 + 4
  [["keepSign"], "gen:ahone:3,2,1", "2", []], // x ÷ 2 = 1: undone by multiplying, no term moved
  [[], "gen:linev:2,-10,1", "-8", []],
  [["keepSign"], "gen:aulwp:0,2,1,3", "5", ["keepSign"]], // x + (x + 1) + (x + 2) = 12: 3x = 12 + 3
  [["keepSign"], "gen:auleq:0,2,3,4", "A", []], // writing the story as 2x + 3 = 11 moves nothing
];
for (const [slips, qid, text, fired] of WORKED) {
  test(`worked: ${qid} with ${slips.join("+") || "no slip"} → ${text}`, () => {
    const r = new LabChild(slips, { kind: "unsuccessful" }).compute(qid);
    assert.equal(r.provenance, "computed", r.note);
    assert.equal(r.text, text);
    assert.deepEqual(r.fired, fired);
    // every operand points at a step before it, or at a number given in the question
    for (const s of r.steps!) for (const f of s.from) assert.ok(f === "given" || (typeof f === "number" && f < s.n), `${qid}: step ${s.n} refers forward`);
  });
}
test("a question the lab cannot work out is unsupported, never answered right for the child", () => {
  for (const qid of ["gen:apinvf:5,-2,0,1"]) { const r = plain.compute(qid); assert.equal(r.provenance, "unsupported"); assert.equal(r.text, "?"); }
});
test("the child never reads a question's answer, solution, generator or skill", () => {
  for (const f of ["slips.ts", "work.ts"]) {
    const src = readFileSync(new URL(`../../../packages/learning/src/lab/${f}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    for (const bad of [/\.answer\b/, /\.solution\b/, /problemOf/, /\.params\b/, /\.competency\b/, /\.skill\b/, /\.steps\b(?!\.)/]) assert.ok(!bad.test(src.replace(/w\.work\.steps|calc\.steps|this\.steps/g, "")), `${f} reads ${bad}`);
  }
});
test("provenance: guessed, memorized and staged answers say so", () => {
  assert.equal(new LabChild([], { kind: "immediate" }, { guesser: true }).answer("mt-d1").provenance, "guessed");
  assert.equal(new LabChild([], { kind: "immediate" }, { remembers: () => "56" }).answer("mt-d1").provenance, "memorized");
  assert.equal(new LabChild([], { kind: "immediate" }, { stage: () => "1" }).answer("mt-d1").provenance, "staged");
});
test("learning policies do what they say", () => {
  const MT = "MATH.number.multiplication-tables", DAY = 86_400_000;
  const now = (ch: LabChild) => [...ch.active.keys()];
  const im = new LabChild(["tables78"], { kind: "immediate" }); im.taught(MT, 0); assert.deepEqual(now(im), []);
  const no = new LabChild(["tables78"], { kind: "unsuccessful" }); no.taught(MT, 0); no.taught(MT, 1); assert.deepEqual(now(no), ["tables78"]);
  const de = new LabChild(["tables78"], { kind: "delayed", lessons: 2 }); de.taught(MT, 0); assert.deepEqual(now(de), ["tables78"]); de.taught(MT, 1); assert.deepEqual(now(de), []);
  const pa = new LabChild(["signMul", "subNeg"], { kind: "partial", repairs: ["signMul"] }); pa.taught("MATH.number.integer-multiply", 0); pa.taught("MATH.number.integer-add", 0); assert.deepEqual(now(pa), ["subNeg"]);
  const fo = new LabChild(["tables78"], { kind: "forgotten", afterDays: 5 }); fo.taught(MT, 0); fo.forget(4 * DAY); assert.deepEqual(now(fo), []); fo.forget(5 * DAY); assert.deepEqual(now(fo), ["tables78"]);
  const other = new LabChild(["tables78"], { kind: "immediate" }); other.taught("MATH.number.integer-add", 0); assert.deepEqual(now(other), ["tables78"]); // a lesson on another skill repairs nothing
});
