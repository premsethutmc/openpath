/**
 * arithmetic-check@1: the regression suite of the independent arithmetic check and of the three corrected generators (pct, cdist, disc).
 *
 * Independence. Nothing expected here is computed by what is tested:
 *   - detector fixtures (D01–D15) are hand-written questions (literal prompts, steps and answers) read with a literal
 *     picture of recovery (VIEW); the expected classes and operations are written out;
 *   - generator fixtures are the steps a person writes for the given numbers, as literals, tags included;
 *   - declared steps are re-computed from their own two inputs by `arith` below (four lines), not by the family's solver
 *     and not by the detector.
 * Mutations. Six deliberately defective generators (wrong sign, wrong divisor, hidden square, reversed dependency, wrong
 * grade override, omitted declaration) are run through the SAME checks the real generators pass; each must make its
 * check fail. A check that a mutant cannot fail is not a check.
 * Ratchet. The whole registry against content/learning/arithmetic-check-baseline.v1.json: no new defect anywhere,
 * including in a family that is already listed.
 */
import test from "node:test";
import assert from "node:assert/strict";
import baseline from "../../../content/learning/arithmetic-check-baseline.v1.json";
import { FAMILIES } from "../../../packages/learning/src/families";
import { operationTagged } from "../../../packages/learning/src/step-check";
import type { Def, Step } from "../../../packages/learning/src/family-kit";
import { auditAll, auditDef, auditFamily, baselineOf, compare, defectKeys, figureNumbers, judge, placedGrade, readNumbers, VERSION, type Baseline, type Cls, type FamilyReport, type RecoveryView, type Sample } from "../../../packages/learning/src/arithmetic-check";

const IA = "MATH.number.integer-add", IM = "MATH.number.integer-multiply", MT = "MATH.number.multiplication-tables", MMUL = "MATH.number.multi-multiplication", LDIV = "MATH.number.long-division";
const OWN = "MATH.test.own-skill";
/** A literal picture of recovery: where each arithmetic skill starts, and which exact-step questions exist. */
const VIEW: RecoveryView = {
  target: (c) => c,
  assessable: (s) => s !== LDIV,
  startGrade: (s) => ({ [IA]: 6, [IM]: 7, [MT]: 3, [MMUL]: 4, [LDIV]: 4 })[s] ?? null,
  keyQuestion: (_s, key) => (key === "MT:7x8" || key === "IA:subtract:+-" || key === "IM:multiply:1" ? `q(${key})` : null),
};
type S = Sample["steps"][number];
const st = (id: string, op: string, inputs: (number | string)[], value: unknown, competency = OWN, uses?: string): S => ({ id, op, competency, inputs, value: value as never, ...(uses ? { uses } : {}) });
const q = (params: number[], prompt: string, steps: S[], answer: unknown, more: Partial<Sample> = {}): Sample => ({ params, prompt, steps, answer: answer as never, grade: 8, ...more });
const DEF = { id: "zzfix", competency: OWN } as Pick<Def, "id" | "competency" | "needs">;
const run = (qs: Sample[], def = DEF, failed = 0) => judge(def, qs, VIEW, failed);
const rows = (r: FamilyReport, ...cls: Cls[]) => r.branches.flatMap((b) => b.rows.filter((x) => !cls.length || cls.includes(x.cls)));
const brief = (r: FamilyReport, ...cls: Cls[]) => rows(r, ...cls).map((x) => `${x.cls} ${x.step}: ${x.operation}`);
/** one operation of two numbers, computed here */
const arith = (op: string, a: number, b: number) => (op === "multiply" ? a * b : op === "divide" ? a / b : op === "add" ? a + b : op === "subtract" ? a - b : NaN);

// =========================================================================================== detector fixtures
test("D01 signed values: −27 is a new number although 27 is written in the question", () => {
  // @1 compared sizes: 27 in the prompt made the −27 of the step "known", and (−3) × 9 was never seen
  const r = run([[-3, 9, 27], [-4, 7, 28], [-6, 5, 30]].map(([a, b, c]) => q([a, b], `Multiply the row [${a}] by ${b}. The size of the entry is ${c}.`, [st("row", "evaluate", [], `[${a * b}]`)], `[${a * b}]`)));
  assert.deepEqual(brief(r), ["confirmed-hidden row: (−3) × 9 = (−27)"]);
  assert.equal(rows(r)[0].tag, IM);
  assert.deepEqual(rows(r)[0].operands, [{ v: -3, from: "prompt#0" }, { v: 9, from: "prompt#1" }]);
  assert.equal(r.verdict, "hidden");
});

test("D02 origin-aware minus: a written subtraction is not a negative number, and restating its term is not new", () => {
  // "9 − 5" is 9 take away 5 (no signed arithmetic, recovery has no check); @1 read "− 5" as −5 and reported 9 + (−5), integer-add
  const sub = run([[9, 5], [12, 4], [20, 7]].map(([a, b]) => q([a, b], `Simplify 3x + ${a} − 2x − ${b}.`, [st("collect", "simplify", [], `x + ${a - b}`)], `x + ${a - b}`)));
  assert.deepEqual(brief(sub), ["hidden-unsupported collect: 9 − 5 = 4"]);
  assert.equal(rows(sub)[0].tag, null);
  assert.equal(sub.verdict, "no-arithmetic");
  // "x − 27" restates the 27 of the prompt, whichever way its sign is read
  const same = run([[27], [14], [31]].map(([c]) => q([c], `Take ${c} from x.`, [st("write", "rewrite", [], `x − ${c}`)], `x − ${c}`)));
  assert.deepEqual(brief(same), []);
  // the term of "x² − 7x" is read as −7 only when nothing else makes the number: here −14 = 2 × (−7)
  const term = run([[7, 2], [5, 3], [9, 4]].map(([b, k]) => q([b, k], `Multiply x² − ${b}x by ${k}.`, [st("scale", "expand", [], `${k}x² + (−${b * k})x`)], "")));
  assert.deepEqual(brief(term), ["confirmed-hidden scale: (−7) × 2 = (−14)"]);
});

test("D03 causal: a later step that produces the number does not excuse the earlier step that already used it", () => {
  // @1 put the values of ALL declared steps into "known" before reading any step
  const r = run([[6, 7, 3], [8, 9, 5], [4, 12, 7]].map(([a, b, c]) => q([a, b, c], `Find ${a} lots of ${b}, then add ${c}.`, [st("line", "simplify", [], `${a * b} + ${c}`), st("product", "multiply", [a, b], a * b, MT)], a * b + c)));
  assert.deepEqual(brief(r, "confirmed-hidden"), ["confirmed-hidden line: 6 × 7 = 42"]);
  assert.equal(r.verdict, "partly-hidden");
});

test("D04 reversed dependency: a step handed a number that only a later step produces", () => {
  const r = run([[6, 7, 3], [8, 9, 5], [4, 12, 7]].map(([a, b, c]) => q([a, b, c], `Find ${a} lots of ${b}, then add ${c}.`, [st("total", "add", [a * b, c], a * b + c), st("product", "multiply", [a, b], a * b, MT)], a * b + c)));
  assert.deepEqual(brief(r, "reversed-dependency"), ["reversed-dependency total: 42 is used here, and only a later step produces it"]);
  // the same steps in the right order: nothing
  const ok = run([[6, 7, 3], [8, 9, 5], [4, 12, 7]].map(([a, b, c]) => q([a, b, c], `Find ${a} lots of ${b}, then add ${c}.`, [st("product", "multiply", [a, b], a * b, MT), st("total", "add", [a * b, c], a * b + c)], a * b + c)));
  assert.deepEqual(brief(ok, "reversed-dependency", "confirmed-hidden", "suspected"), []);
});

test("D05 labels are not quantities: a class, a question number, an ordinal, a week, a declared year", () => {
  assert.deepEqual(readNumbers("Class 5, Question 3: on the 2nd day of week 4 there were 40 books in 2019.", "p", [2019]).map((n) => [n.v, n.kind]), [[5, "label"], [3, "label"], [2, "label"], [4, "label"], [40, "quantity"], [2019, "label"]]);
  // 15 = 5 × 3, 24 = 4 × 6, 14 = 7 × 2 by the SAME construction (class × question number): labels are never operands
  const r = run([[5, 3], [4, 6], [7, 2]].map(([c, n]) => q([c, n], `Class ${c}, Question ${n}: a shelf has 40 books. How many rows are there?`, [st("rows", "evaluate", [], c * n)], c * n)));
  assert.deepEqual(brief(r), []);
  assert.equal(r.branches[0].unexplained, 3);
});

test("D06 choices are not quantities: an answer menu, an option letter, the value of a deciding step", () => {
  assert.deepEqual(readNumbers("How many real solutions does x² + 5x + 6 = 0 have? (0, 1 or 2)", "p").map((n) => [n.v, n.kind]), [[5, "quantity"], [6, "quantity"], [0, "quantity"], [0, "choice"], [1, "choice"], [2, "choice"]]);
  // the count of solutions (2) is a decision, the answer restates it, and 2 = 1 + 1 from the menu is not arithmetic
  const r = run([[5, 6, 1], [7, 10, 9], [9, 20, 1]].map(([b, c, d]) => q([b, c], `How many real solutions does x² + ${b}x + ${c} = 0 have? (0, 1 or 2)`, [st("square", "multiply", [b, b], b * b, MT), st("four-c", "multiply", [4, c], 4 * c, MT), st("discriminant", "subtract", [b * b, 4 * c], d, IA), st("count", "compare", [d], 2)], "2")));
  assert.deepEqual(brief(r, "confirmed-hidden", "suspected", "hidden-unsupported"), []);
  const letter = run([[3, 4], [5, 6], [7, 8]].map(([a, b]) => q([a, b], `Which is larger, ${a} or ${b}?`, [st("pick", "choose the option", [b], 1)], "B")));
  assert.deepEqual(brief(letter), []);
});

test("D07 counts and readings: believed, unless the step's own two inputs make the value in every question", () => {
  // a count that happens to equal a product of two numbers of the prompt is suspected at most
  const counted = run([[3, 4], [5, 6], [2, 9]].map(([a, b]) => q([a, b], `There are ${a} trays with ${b} cups on each. Count the cups in the picture.`, [st("cups", "count", ["the cups"], a * b)], a * b)));
  assert.deepEqual(brief(counted), ["suspected cups: 3 × 4 = 12"]);
  assert.equal(counted.verdict, "no-arithmetic");
  // count(3, 4) → 12 is 3 × 4 whatever the step is called
  const product = run([[3, 4], [5, 6], [2, 9]].map(([a, b]) => q([a, b], "How many cups are there in the picture?", [st("cups", "count", [a, b], a * b)], a * b, { figure: { type: "array", rows: a, cols: b } })));
  assert.deepEqual(brief(product), ["confirmed-hidden cups: 3 × 4 = 12"]);
});

test("D08 numerals: one number with its separators, a fraction as one value, the same value in another form", () => {
  assert.deepEqual(readNumbers("Which sign goes in the box: 1,22,281 ☐ 1,22,081? A town had 7,545 people.", "p").map((n) => n.v), [122281, 122081, 7545]);
  assert.deepEqual(readNumbers("(4, 30) and x1 + 2.5 and x^2", "p").map((n) => n.v), [4, 30, 2.5]);
  const f = readNumbers("3/4 of 20", "p");
  assert.deepEqual(f.map((n) => [n.v, n.kind]), [[0.75, "quantity"], [3, "part"], [4, "part"], [20, "quantity"]]);
  // 2/4 for 1/2, 50% for 0.5, and 3/4 written from a 3 and a 4 in play: restatements, not calculations
  const r = run([
    q([1], "Write 1/2 with the denominator 4.", [st("same", "rewrite", [], "2/4")], "2/4"),
    q([2], "Write 0.5 as a percentage.", [st("percent", "convert", [], "50%")], "50%"),
    q([3], "3 of the 4 equal parts are shaded. What fraction is shaded?", [st("name", "evaluate", [], "3/4")], "3/4"),
  ]);
  assert.deepEqual(brief(r), []);
  assert.deepEqual(r.branches.map((b) => b.unexplained), [0, 0, 0]);
});

test("D09 zero, one and rationals are numbers: 5 + (−5) = 0, (−4) + 5 = 1, 0.3 × 0.2 = 0.06", () => {
  // @1 never looked at a number smaller than 2, and dropped every quotient that is not whole
  const zero = run([[5], [8], [12]].map(([a]) => q([a], "Work out the sum in the step.", [st("sum", "evaluate", [`${a} + (−${a})`], 0)], 0)));
  assert.deepEqual(brief(zero), ["confirmed-hidden sum: 5 + (−5) = 0"]);
  const one = run([[-4, 5], [-7, 8], [-11, 12]].map(([a, b]) => q([a, b], `Start at ${a} and move ${b} to the right.`, [st("move", "evaluate", [], "1")], 1)));
  assert.deepEqual(brief(one), ["confirmed-hidden move: (−4) + 5 = 1"]);
  assert.equal(rows(one)[0].tag, IA);
  const rational = run([[0.3, 0.2, 0.06], [0.5, 0.4, 0.2], [1.5, 0.2, 0.3]].map(([a, b, v]) => q([a, b], `A strip is ${a} m by ${b} m.`, [st("area", "evaluate", [], v)], v)));
  assert.deepEqual(brief(rational), ["hidden-unsupported area: 0.3 × 0.2 = 0.06"]);
  // a 0 or 1 the question does not write (the coefficient of x², "+ 0") is not a number from nowhere
  const implied = run([[4], [6], [9]].map(([a]) => q([a], `Solve x² − ${a * a} = 0.`, [st("coefficients", "note", [1, 0, -a * a], "a = 1, b = 0")], "")));
  assert.deepEqual(brief(implied), []);
});

test("D10 pictures and tables: their data is given data, with its own provenance; their labels are labels", () => {
  const fig = { type: "pictograph", labels: ["Class 1", "Class 2"], counts: [8, 6], key: 1 };
  assert.deepEqual(figureNumbers(fig).map((n) => [n.v, n.kind, n.slot]), [[1, "label", "figure.labels[0]#0"], [2, "label", "figure.labels[1]#0"], [8, "quantity", "figure.counts[0]"], [6, "quantity", "figure.counts[1]"], [1, "quantity", "figure.key"]]);
  const r = run([[8, 6], [9, 4], [12, 7]].map(([a, b]) => q([a, b], "How many more mangoes than bananas are there?", [st("read", "read", ["mangoes"], a), st("more", "evaluate", [], a - b)], a - b, { figure: { type: "pictograph", labels: ["mangoes", "bananas"], counts: [a, b] } })));
  // reading 8 off the picture is not arithmetic; 8 − 6 is, and its operands are the picture's
  assert.deepEqual(brief(r), ["hidden-unsupported more: 8 − 6 = 2"]);
  assert.deepEqual(rows(r)[0].operands.map((o) => o.from), ["figure.counts[0]", "figure.counts[1]"]);
  // a big table is read from; two arbitrary cells are not operands (7 = 9 − 2 in every calendar)
  const cal = [[1, 2, 3, 4, 5, 6, 7], [8, 9, 10, 11, 12, 13, 14], [15, 16, 17, 18, 19, 20, 21]];
  const big = run([[4], [5], [6]].map(([d]) => q([d], `Start at ${d} and move down one row.`, [st("rule", "evaluate", ["down"], 7)], d + 7, { figure: { type: "table", head: ["Mon", "Tue"], rows: cal } })));
  assert.deepEqual(brief(big, "confirmed-hidden", "suspected"), []);
});

test("D11 every distinct finding of a step is kept", () => {
  // @1 kept the first finding of a step and stopped
  const r = run([[-3, 9, 4], [-5, 7, 6], [-2, 8, 9]].map(([a, b, c]) => q([a, b, c], `Multiply the row [${a}] by the column [${b}, ${c}].`, [st("row", "evaluate", [], `[${a * b}, ${a * c}]`)], "")));
  assert.deepEqual(brief(r), ["confirmed-hidden row: (−3) × 9 = (−27)", "confirmed-hidden row: (−3) × 4 = (−12)"]);
  assert.deepEqual(r.hiddenSteps, ["row"]);
  assert.equal(defectKeys(r).length, 2);
});

test("D12 a branch is judged on its own questions: a rare branch is not outvoted", () => {
  // 12 plain questions and 3 with an extra step that hides a signed product: @1 needed half of all questions
  const plain = Array.from({ length: 12 }, (_, i) => q([i + 2, 3], `Find ${i + 2} lots of 3.`, [st("product", "multiply", [i + 2, 3], (i + 2) * 3, MT)], (i + 2) * 3));
  const rare = [[-3, 9], [-4, 7], [-6, 5]].map(([a, b]) => q([a, b], `Find ${a} lots of ${b}.`, [st("signs", "note", ["one negative"], "negative"), st("entry", "evaluate", [], `${a * b}`)], a * b));
  const r = run([...plain, ...rare]);
  assert.equal(r.branches.length, 2);
  assert.deepEqual(r.branches.map((b) => [b.n, b.rows.map((x) => x.cls)]), [[12, ["checkable"]], [3, ["confirmed-hidden"]]]);
  assert.equal(r.verdict, "partly-hidden");
});

test("D13 unknown is not clean: no samples, a failed candidate, or no branch with enough questions", () => {
  assert.equal(run([]).verdict, "unknown");
  assert.equal(run([]).note, "no question could be sampled");
  const three = [[6, 7], [8, 9], [4, 12]].map(([a, b]) => q([a, b], `Find ${a} lots of ${b}.`, [st("product", "multiply", [a, b], a * b, MT)], a * b));
  assert.equal(run(three).verdict, "exposed");
  assert.equal(run(three, DEF, 1).verdict, "unknown");
  assert.equal(run(three, DEF, 1).note, "1 candidate could not be built");
  // two questions: the product is seen, nothing can be confirmed, and the family is not called clean
  const two = run([[-3, 9], [-4, 7]].map(([a, b]) => q([a, b], `Multiply the row [${a}] by ${b}.`, [st("row", "evaluate", [], `[${a * b}]`)], "")));
  assert.equal(two.verdict, "unknown");
  assert.deepEqual(two.hiddenSteps, []);
  assert.equal(two.branches[0].sufficient, false);
});

test("D14 declared needs are checked against the arithmetic the questions do, both ways", () => {
  const signed = [[-3, 9], [-4, 7], [-6, 5]].map(([a, b]) => q([a, b], `Find ${a} lots of ${b}.`, [st("product", "multiply", [a, b], a * b, IM)], a * b));
  assert.deepEqual(run(signed, { ...DEF, needs: [] }).contradictions, [`declares needs with no arithmetic, but its steps name ${IM} (recovery then ignores the declared needs)`]);
  const hiddenOnly = [[-3, 9, 27], [-4, 7, 28], [-6, 5, 30]].map(([a, b]) => q([a, b], `Multiply the row [${a}] by ${b}.`, [st("row", "evaluate", [], `[${a * b}]`)], ""));
  assert.deepEqual(run(hiddenOnly, { ...DEF, needs: ["MATH.geometry.shapes"] }).contradictions, [`declares needs with no arithmetic, but its questions do ${IM}`]);
  // @1 returned "no-arithmetic" for any family with needs and never looked
  assert.equal(run(hiddenOnly, { ...DEF, needs: [] }).verdict, "hidden");
  const none = [[1], [2], [3]].map(([a]) => q([a], `Name shape ${a}.`, [st("name", "classify", ["sides"], "square")], "square"));
  assert.deepEqual(run(none, { ...DEF, needs: [IA] }).contradictions, [`declares it needs ${IA}, but no sampled question does that arithmetic`]);
  assert.deepEqual(run(signed, { ...DEF, needs: [IM] }).contradictions, []);
});

test("D15 placement and exposure: valid, tagged and reachable are three different things", () => {
  const steps = (a: number, b: number): S[] => [
    st("fact", "multiply", [7, 8], 56, MT), // a fact with an exact-step question
    st("big", "multiply", [a, 23], a * 23, MMUL), // a skill with no exact-step key
    st("signed", "subtract", [b, -a], b + a, IA), // subtracting a negative
    st("plain", "multiply", [a, b], a * b), // correct, would be a fact, but names only the family's own skill
    st("named", "multiply", [-a, b], -a * b, OWN, IM), // the family's own step that records the integer product it uses
    st("sum", "add", [a, b], a + b), // a plain positive sum: recovery has no check
    st("long", "divide", [a * 23, 23], a, LDIV), // a skill with no module in VIEW
    st("three", "add", [a, b, 5], a + b + 5), // correct, but three numbers in one step
  ];
  const at = (grade: number) => run([[6, 9], [4, 7], [8, 5]].map(([a, b]) => q([a, b], `Use ${a} and ${b}.`, steps(a, b), "", { grade })));
  const cls = (r: FamilyReport) => Object.fromEntries(rows(r).map((x) => [x.step, x.cls]));
  assert.deepEqual(cls(at(8)), { fact: "checkable", big: "checkable", signed: "checkable", plain: "exposed-untagged", named: "checkable", sum: "exposed-no-check", long: "tagged-unreachable", three: "exposed-not-binary" });
  assert.deepEqual(Object.fromEntries(rows(at(8), "checkable").map((x) => [x.step, x.diagnostic])), { fact: "exact-step MT:7x8 (q(MT:7x8))", big: "whole-skill", signed: "exact-step IA:subtract:+- (q(IA:subtract:+-))", named: "exact-step IM:multiply:1 (q(IM:multiply:1))" });
  // the same steps in a question placed in Class 5: integer arithmetic (Classes 6 and 7) is not reachable there
  assert.deepEqual(cls(at(5)), { fact: "checkable", big: "checkable", signed: "tagged-unreachable", plain: "exposed-untagged", named: "tagged-unreachable", sum: "exposed-no-check", long: "tagged-unreachable", three: "exposed-not-binary" });
  assert.equal(rows(at(5), "tagged-unreachable").find((x) => x.step === "signed")!.note, `${IA} starts in class 6; the question is placed in class 5`);
  assert.equal(at(8).verdict, "exposed");
  // a declared step whose value is not its operation is reported with the value its inputs give
  const bad = run([[6, 9], [4, 7], [8, 5]].map(([a, b]) => q([a, b], `Use ${a} and ${b}.`, [st("wrong", "multiply", [a, b], a * b + 1, MT)], "")));
  assert.deepEqual(rows(bad).map((x) => [x.cls, x.expected, x.declared]), [["invalid-declared", 54, 55]]);
});

// =========================================================================================== generator fixtures
/** A step as a person writes it: id, operation, the two numbers, the result, the arithmetic skill recovery is told. */
type Line = [id: string, op: string, inputs: number[], value: number, skill: string];
const EXP = "MATH.number.exponents", ROOT = "MATH.number.square-roots", DISC = "MATH.algebra.quadratic-discriminant";
const FIXTURES: Record<string, { params: number[]; answer: number; steps: Line[] }[]> = {
  pct: [
    // 35% of 80: 5% is 80 ÷ 20 = 4; 35% is 35 ÷ 5 = 7 lots; 7 × 4 = 28
    { params: [35, 80], answer: 28, steps: [["one", "divide", [80, 20], 4, LDIV], ["lots", "divide", [35, 5], 7, MT], ["scale", "multiply", [7, 4], 28, MT]] },
    // 40% of 60: 10% is 60 ÷ 10 = 6; 40 ÷ 10 = 4 lots; 4 × 6 = 24
    { params: [40, 60], answer: 24, steps: [["one", "divide", [60, 10], 6, MT], ["lots", "divide", [40, 10], 4, MT], ["scale", "multiply", [4, 6], 24, MT]] },
    // 10% of 80 is one lot: 80 ÷ 10 = 8
    { params: [10, 80], answer: 8, steps: [["one", "divide", [80, 10], 8, MT]] },
    // 5% of 200 is one lot: 200 ÷ 20 = 10 (a divisor above 12 is long division, not a table fact)
    { params: [5, 200], answer: 10, steps: [["one", "divide", [200, 20], 10, LDIV]] },
    // 65% of 320: 320 ÷ 20 = 16; 65 ÷ 5 = 13; 13 × 16 = 208
    { params: [65, 320], answer: 208, steps: [["one", "divide", [320, 20], 16, LDIV], ["lots", "divide", [65, 5], 13, LDIV], ["scale", "multiply", [13, 16], 208, MMUL]] },
  ],
  cdist: [
    // (−2, −1) to (1, 3): 1 − (−2) = 3, 3 − (−1) = 4, 9 + 16 = 25, √25 = 5
    { params: [-2, -1, 1, 3], answer: 5, steps: [["across", "subtract", [1, -2], 3, IA], ["up", "subtract", [3, -1], 4, IA], ["across-squared", "multiply", [3, 3], 9, MT], ["up-squared", "multiply", [4, 4], 16, MT], ["squares", "add", [9, 16], 25, EXP], ["root", "evaluate", [25], 5, ROOT]] },
    // (1, 3) to (4, −1): the up difference is −4, and (−4) × (−4) = 16
    { params: [1, 3, 4, -1], answer: 5, steps: [["across", "subtract", [4, 1], 3, "MATH.coordinate.distance"], ["up", "subtract", [-1, 3], -4, IA], ["across-squared", "multiply", [3, 3], 9, MT], ["up-squared", "multiply", [-4, -4], 16, IM], ["squares", "add", [9, 16], 25, EXP], ["root", "evaluate", [25], 5, ROOT]] },
    // (−6, 1) to (2, −5): 8 and −6, 64 + 36 = 100, √100 = 10
    { params: [-6, 1, 2, -5], answer: 10, steps: [["across", "subtract", [2, -6], 8, IA], ["up", "subtract", [-5, 1], -6, IA], ["across-squared", "multiply", [8, 8], 64, MT], ["up-squared", "multiply", [-6, -6], 36, IM], ["squares", "add", [64, 36], 100, EXP], ["root", "evaluate", [100], 10, ROOT]] },
  ],
  disc: [
    // x² + 5x + 6: 25 − 24 = 1, positive, two solutions
    { params: [5, 6], answer: 2, steps: [["b-times-b", "multiply", [5, 5], 25, MT], ["square", "evaluate", [5, 2], 25, EXP], ["four-q", "multiply", [4, 6], 24, MT], ["discriminant", "subtract", [25, 24], 1, IA], ["count", "compare", [1], 2, DISC]] },
    // x² − 4x + 4: (−4) × (−4) = 16, 16 − 16 = 0, one solution
    { params: [-4, 4], answer: 1, steps: [["b-times-b", "multiply", [-4, -4], 16, IM], ["square", "evaluate", [-4, 2], 16, EXP], ["four-q", "multiply", [4, 4], 16, MT], ["discriminant", "subtract", [16, 16], 0, IA], ["count", "compare", [0], 1, DISC]] },
    // x² + 2x + 5: 4 − 20 = −16, negative, no real solution
    { params: [2, 5], answer: 0, steps: [["b-times-b", "multiply", [2, 2], 4, MT], ["square", "evaluate", [2, 2], 4, EXP], ["four-q", "multiply", [4, 5], 20, MT], ["discriminant", "subtract", [4, 20], -16, IA], ["count", "compare", [-16], 0, DISC]] },
    // x² − 3x − 10: 9 − (−40) = 49, two solutions
    { params: [-3, -10], answer: 2, steps: [["b-times-b", "multiply", [-3, -3], 9, IM], ["square", "evaluate", [-3, 2], 9, EXP], ["four-q", "multiply", [4, -10], -40, IM], ["discriminant", "subtract", [9, -40], 49, IA], ["count", "compare", [49], 2, DISC]] },
  ],
};
/** the class each family's questions are placed in, read off the curriculum by hand */
const PLACED: Record<string, number> = { pct: 5, cdist: 9, disc: 10 };
const PARAMS: Record<string, number[][]> = {
  pct: [[35, 80], [40, 60], [65, 320], [15, 240], [70, 200], [45, 120], [90, 40], [55, 360]],
  cdist: [[-2, -1, 1, 3], [1, 3, 4, -1], [-6, 1, 2, -5], [-3, -2, 0, 2], [0, 5, 3, 1], [-5, -6, 0, 6], [2, -3, 5, 1], [-4, 4, 4, -2]],
  disc: [[5, 6], [-3, -10], [7, 10], [-9, 8], [6, -7], [-11, 10], [8, 12], [-5, -14]],
};

/** for the generators: every arithmetic skill has a module (as in the product); the start classes are VIEW's */
const SCHOOL: RecoveryView = { ...VIEW, assessable: () => true };
/** The checks a generator must pass. Each returns what is wrong (nothing: the check passes). */
const CHECKS = {
  /** its steps for the fixture numbers are the ones written out by hand */
  fixtures(def: Def): string[] {
    const out: string[] = [];
    for (const f of FIXTURES[def.id]) {
      const s = def.solve(f.params);
      const got = operationTagged(s.steps, def.competency).map((x: Step) => [x.id, x.op, x.inputs, x.value, x.uses ?? x.competency]);
      if (s.answer !== f.answer) out.push(`${def.id}(${f.params}): answer ${s.answer}, expected ${f.answer}`);
      if (JSON.stringify(got) !== JSON.stringify(f.steps)) out.push(`${def.id}(${f.params}): steps ${JSON.stringify(got)}, expected ${JSON.stringify(f.steps)}`);
    }
    return out;
  },
  /** every step that declares one operation of two numbers has the value its own inputs give (computed by `arith`) */
  declared(def: Def): string[] {
    const out: string[] = [];
    for (const p of PARAMS[def.id])
      for (const s of def.solve(p).steps) {
        if (!["multiply", "divide", "add", "subtract"].includes(s.op)) continue;
        const nums = s.inputs.length === 2 && s.inputs.every((x) => typeof x === "number") && typeof s.value === "number";
        if (!nums) out.push(`${def.id}(${p}) ${s.id}: ${s.op} of ${JSON.stringify(s.inputs)} is not one operation of two numbers`);
        else if (Math.abs(arith(s.op, s.inputs[0] as number, s.inputs[1] as number) - (s.value as number)) > 1e-9) out.push(`${def.id}(${p}) ${s.id}: ${s.inputs[0]} ${s.op} ${s.inputs[1]} is ${arith(s.op, s.inputs[0] as number, s.inputs[1] as number)}, not ${s.value}`);
      }
    return out;
  },
  /** the audit confirms no hidden or reversed operation, no invalid step, and every multiplication, division and signed step is
   *  one recovery is told about (a suspicion is by definition not a finding, and does not fail a generator) */
  audit(def: Def): string[] {
    const r = auditDef(def, PARAMS[def.id], SCHOOL, () => PLACED[def.id]);
    const bad = rows(r, "confirmed-hidden", "hidden-unsupported", "invalid-declared", "reversed-dependency", "exposed-untagged", "exposed-not-binary").map((x) => `${def.id} ${x.cls} ${x.step}: ${x.operation}`);
    return [...bad, ...(r.verdict === "exposed" ? [] : [`${def.id}: verdict ${r.verdict}`])];
  },
  /** its questions are placed in the class written above, and every arithmetic skill its steps name is reachable there */
  placement(def: Def): string[] {
    const p = PARAMS[def.id][0];
    const g = def.grade ? def.grade(p) : placedGrade(def, p);
    const r = auditDef(def, PARAMS[def.id], SCHOOL, () => g);
    return [...(g === PLACED[def.id] ? [] : [`${def.id}: placed in class ${g}, expected ${PLACED[def.id]}`]), ...rows(r, "tagged-unreachable").map((x) => `${def.id} ${x.step}: ${x.note}`)];
  },
};
const real = (id: string) => FAMILIES.get(id)!;

for (const id of ["pct", "cdist", "disc"])
  test(`${id}: hand-written steps, valid declared steps, a clean audit, the right class`, () => {
    for (const [name, check] of Object.entries(CHECKS)) assert.deepEqual(check(real(id)), [], `${id} fails "${name}"`);
  });

test("pct: the unit is not the divisor; every equation is true as written", () => {
  for (const p of PARAMS.pct) {
    const [pc, n] = p, steps = real("pct").solve(p).steps, one = steps[0];
    // 10% is a tenth (÷ 10), 5% is a twentieth (÷ 20): the divisor is 100 ÷ unit
    const unit = pc % 10 === 0 ? 10 : 5;
    assert.deepEqual([one.op, one.inputs, one.value], ["divide", [n, 100 / unit], (n * unit) / 100]);
    assert.equal(real("pct").solve(p).answer, (pc * n) / 100);
  }
  assert.equal(real("pct").explain({ id: "one", op: "divide", competency: MT, inputs: [80, 20], value: 4 }), "5% of 80 is 80 ÷ 20 = 4");
  assert.equal(real("pct").explain({ id: "lots", op: "divide", competency: MT, inputs: [35, 5], value: 7 }), "35% is 35 ÷ 5 = 7 lots of 5%");
});

test("cdist (fixed on main in #424): differences keep their sign in both directions; both squares are products", () => {
  // the registered questions always have x1 < x2; the up difference takes both signs
  const signs = new Set<string>();
  for (const p of PARAMS.cdist) {
    const s = Object.fromEntries(real("cdist").solve(p).steps.map((x) => [x.id, x]));
    assert.equal(s.across.value, p[2] - p[0]);
    assert.equal(s.up.value, p[3] - p[1]);
    assert.deepEqual([s["across-squared"].inputs, s["up-squared"].inputs], [[p[2] - p[0], p[2] - p[0]], [p[3] - p[1], p[3] - p[1]]]);
    signs.add(Math.sign(s.up.value as number) < 0 ? "down" : "up");
  }
  assert.deepEqual([...signs].sort(), ["down", "up"]);
});

test("disc (fixed on main in #424): b × b is a signed product, in the positive, zero and negative cases", () => {
  const cases: [number[], number, number][] = [[[5, 6], 1, 2], [[-7, 10], 9, 2], [[-4, 4], 0, 1], [[6, 9], 0, 1], [[2, 5], -16, 0], [[-3, 7], -19, 0]];
  for (const [p, d, n] of cases) {
    const s = real("disc").solve(p);
    assert.deepEqual([s.steps[0].id, s.steps[0].op, s.steps[0].inputs, s.steps[0].value], ["b-times-b", "multiply", [p[0], p[0]], p[0] * p[0]]);
    assert.equal(s.steps.find((x) => x.id === "discriminant")!.value, d);
    assert.equal(s.answer, n);
  }
  // the registered family is sampled in all three cases, each with enough questions to be judged
  const r = auditFamily("disc");
  assert.deepEqual(r.branches.map((b) => [b.key.split(":")[0], b.sufficient]).sort(), [["none", true], ["one", true], ["two", true]]);
  assert.deepEqual(brief(r, "confirmed-hidden", "suspected", "hidden-unsupported", "invalid-declared"), []);
});

// =========================================================================================== mutations
const step = (id: string, op: string, competency: string, inputs: number[], value: number): Step => ({ id, op, competency, inputs, value });
const MUTANTS: { name: string; of: string; fails: (keyof typeof CHECKS)[]; solve: (p: number[]) => { steps: Step[]; answer: number } }[] = [
  {
    // the differences lose their sign (the defect at 43569c5): −1 − 3 declared as 4
    name: "wrong sign", of: "cdist", fails: ["fixtures", "declared", "audit"],
    solve: ([x1, y1, x2, y2]) => { const dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1); return { steps: [step("across", "subtract", IA, [x2, x1], dx), step("up", "subtract", IA, [y2, y1], dy), step("across-squared", "multiply", MT, [dx, dx], dx * dx), step("up-squared", "multiply", MT, [dy, dy], dy * dy), step("squares", "add", EXP, [dx * dx, dy * dy], dx * dx + dy * dy), step("root", "evaluate", ROOT, [dx * dx + dy * dy], Math.hypot(dx, dy))], answer: Math.hypot(dx, dy) }; },
  },
  {
    // the percentage unit written where the divisor belongs (the defect at 43569c5): 80 ÷ 5 declared as 4
    name: "wrong divisor", of: "pct", fails: ["fixtures", "declared", "audit"],
    solve: ([p, n]) => { const unit = p % 10 === 0 ? 10 : 5, per = (n * unit) / 100, lots = p / unit; return { steps: [step("one", "divide", MT, [n, unit], per), ...(lots !== 1 ? [step("lots", "divide", MT, [p, unit], lots), step("scale", "multiply", MT, [lots, per], lots * per)] : [])], answer: lots * per }; },
  },
  {
    // b² worked out inside an "evaluate" step (the defect at 43569c5)
    name: "hidden square", of: "disc", fails: ["fixtures", "audit"],
    solve: ([p, qq]) => { const d = p * p - 4 * qq; return { steps: [step("square", "evaluate", EXP, [p, 2], p * p), step("four-q", "multiply", MT, [4, qq], 4 * qq), step("discriminant", "subtract", IA, [p * p, 4 * qq], d), step("count", "compare", DISC, [d], d > 0 ? 2 : d === 0 ? 1 : 0)], answer: d > 0 ? 2 : d === 0 ? 1 : 0 }; },
  },
  {
    // the squares are added before the steps that make them
    name: "reversed dependency", of: "cdist", fails: ["fixtures", "audit"],
    solve: ([x1, y1, x2, y2]) => { const dx = x2 - x1, dy = y2 - y1; return { steps: [step("across", "subtract", IA, [x2, x1], dx), step("up", "subtract", IA, [y2, y1], dy), step("squares", "add", EXP, [dx * dx, dy * dy], dx * dx + dy * dy), step("across-squared", "multiply", MT, [dx, dx], dx * dx), step("up-squared", "multiply", MT, [dy, dy], dy * dy), step("root", "evaluate", ROOT, [dx * dx + dy * dy], Math.hypot(dx, dy))], answer: Math.hypot(dx, dy) }; },
  },
  {
    // (the grade override is on the Def, below) the steps are the real ones
    name: "incorrect grade override", of: "cdist", fails: ["placement"],
    solve: (p) => real("cdist").solve(p) as { steps: Step[]; answer: number },
  },
  {
    // the square of the across difference is no longer declared: 9 appears in "squares" from nowhere
    name: "omitted arithmetic declaration", of: "cdist", fails: ["fixtures", "audit"],
    solve: ([x1, y1, x2, y2]) => { const dx = x2 - x1, dy = y2 - y1; return { steps: [step("across", "subtract", IA, [x2, x1], dx), step("up", "subtract", IA, [y2, y1], dy), step("up-squared", "multiply", MT, [dy, dy], dy * dy), step("squares", "add", EXP, [dx * dx, dy * dy], dx * dx + dy * dy), step("root", "evaluate", ROOT, [dx * dx + dy * dy], Math.hypot(dx, dy))], answer: Math.hypot(dx, dy) }; },
  },
];
for (const m of MUTANTS)
  test(`mutation "${m.name}" (${m.of}) fails ${m.fails.join(", ")}`, () => {
    const def: Def = { ...real(m.of), solve: m.solve, ...(m.name === "incorrect grade override" ? { grade: () => 4 } : {}) };
    // the answer is unchanged in every mutant: only a check of the STEPS can catch it
    for (const p of PARAMS[m.of]) assert.equal(def.solve(p).answer, real(m.of).solve(p).answer);
    for (const [name, check] of Object.entries(CHECKS)) {
      const failures = check(def);
      if (m.fails.includes(name as keyof typeof CHECKS)) assert.notEqual(failures.length, 0, `"${m.name}" must fail "${name}"`);
    }
  });
test("mutations: each defect is reported as what it is", () => {
  const audit = (name: string) => { const m = MUTANTS.find((x) => x.name === name)!; return auditDef({ ...real(m.of), solve: m.solve }, PARAMS[m.of], SCHOOL, () => PLACED[m.of]); };
  assert.deepEqual([...new Set(rows(audit("wrong sign"), "invalid-declared").map((x) => x.step))], ["up"]);
  assert.match(rows(audit("wrong sign"), "invalid-declared")[0].note!, /declares (.*) − (.*) = \d+; it is \(−\d+\)/);
  assert.deepEqual([...new Set(rows(audit("wrong divisor"), "invalid-declared").map((x) => x.step))], ["one"]);
  // main's disc keeps square as evaluate(b, 2) AFTER b × b; without the product step, b² = b × b is hidden in it
    assert.deepEqual(rows(audit("hidden square"), "confirmed-hidden").map((x) => [x.step, x.op, x.operands.map((o) => o.from)]).slice(0, 1), [["square", "multiply", ["step:square.in0#0", "step:square.in0#0"]]]);
  assert.deepEqual([...new Set(rows(audit("reversed dependency"), "reversed-dependency").map((x) => x.step))], ["squares"]);
  assert.deepEqual(rows(audit("omitted arithmetic declaration"), "confirmed-hidden").map((x) => [x.step, x.construction]), [["squares", "multiply(step:across.out#0, step:across.out#0)"]]);
  const low = auditDef({ ...real("cdist"), grade: () => 4 }, PARAMS.cdist, SCHOOL);
  assert.ok(rows(low, "tagged-unreachable").some((x) => x.note === `${IA} starts in class 6; the question is placed in class 4`));
});

// =========================================================================================== the ratchet
const BASE = baseline as unknown as Baseline;
let ALL: FamilyReport[] | null = null;
const all = () => (ALL ??= auditAll());
const RERUN = "cd frontend && node --import tsx ../packages/learning/scripts/arithmetic-check.ts";

test("ratchet: no family has a defect the baseline does not record, and the baseline is current", { timeout: 600_000 }, () => {
  assert.equal(BASE.version, VERSION);
  const rs = all();
  assert.equal(rs.length, FAMILIES.size);
  const { worse, stale } = compare(BASE, rs);
  assert.deepEqual(worse, [], `${VERSION}: new defects. A hidden operation becomes a step of its own (two numbers in, one out, tagged as the arithmetic it is); a declared step must equal its operation; a step may only use numbers produced before it:\n${worse.join("\n")}`);
  assert.deepEqual(stale, [], `${VERSION}: these recorded defects are gone. Lower the baseline: \`${RERUN}\`, and commit content/learning/arithmetic-check-baseline.v1.json, arithmetic-check-branches.v1.json and docs/audits/ARITHMETIC_CHECK.md:\n${stale.join("\n")}`);
  assert.deepEqual(baselineOf(rs).counts, BASE.counts);
});

test("ratchet: pct, cdist and disc have no recorded defect and none today", { timeout: 600_000 }, () => {
  for (const id of ["pct", "cdist", "disc"]) {
    assert.equal(BASE.families[id], undefined, `${id} is in the baseline`);
    assert.deepEqual(defectKeys(all().find((r) => r.id === id)!), []);
  }
});

test("ratchet: a family already in the baseline cannot get worse and stay inside it", { timeout: 600_000 }, () => {
  // @1 compared only whether a family was listed: a listed family could hide more arithmetic and still pass.
  // Take real listed families and give each one more hidden product; the comparison must name the family.
  const listed = Object.keys(BASE.families).filter((id) => BASE.families[id].verdict === "partly-hidden" || BASE.families[id].verdict === "hidden").slice(0, 5);
  assert.equal(listed.length, 5);
  for (const id of listed) {
    const before = all().find((r) => r.id === id)!;
    const extra: Sample[] = [[-3, 9], [-4, 7], [-6, 5]].map(([a, b]) => q([a, b], `Multiply the row [${a}] by ${b}.`, [st("zz-added", "evaluate", [], `[${a * b}]`, before.competency)], ""));
    // the family's own report, plus one more branch that hides a signed product
    const worseNow: FamilyReport = { ...before, branches: [...before.branches, ...judge({ id, competency: before.competency }, extra, VIEW).branches] };
    const { worse } = compare(BASE, all().map((r) => (r.id === id ? worseNow : r)));
    assert.deepEqual(worse, [`${id}: confirmed-hidden zz-added multiply(prompt#0, prompt#1)`]);
  }
  // an invalid step and a contradiction in a listed family are caught the same way
  const id = listed[0], before = all().find((r) => r.id === id)!;
  const { worse } = compare(BASE, all().map((r) => (r.id === id ? { ...before, contradictions: [...before.contradictions, "declares needs with no arithmetic, but its questions do X"] } : r)));
  assert.equal(worse.length, 1);
  // and a defect that disappears must leave the baseline
  const { stale } = compare(BASE, all().map((r) => (r.id === id ? { ...before, branches: [], contradictions: [], verdict: "no-arithmetic" as const } : r)));
  assert.deepEqual(stale, BASE.families[id].defects.map((k) => `${id}: ${k}`));
});

test("every invalid declared step in the registry is a recorded one (62 families at 43569c5 declared at least one)", { timeout: 600_000 }, () => {
  const now = all().flatMap((r) => defectKeys(r).filter((k) => k.startsWith("invalid-declared")).map((k) => `${r.id}: ${k}`));
  const recorded = new Set(Object.entries(BASE.families).flatMap(([id, f]) => f.defects.filter((k) => k.startsWith("invalid-declared")).map((k) => `${id}: ${k}`)));
  assert.deepEqual(now.filter((k) => !recorded.has(k)), []);
});
