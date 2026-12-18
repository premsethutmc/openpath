/**
 * The two "spot the mistake" lessons of #571 (trigonometric values, direct proportion): the check must offer the answer the
 * taught mistake gives. Expected values are worked out here from the mathematics (Math.sin/cos/tan, plain arithmetic),
 * never from the families' own solve or bugs; the questions come from the production generator as a learner gets them.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { answerFeedback, MIXUP_NOTE } from "../../../packages/learning/src/answer-feedback";
import { misconceptionOf, moduleFor, question } from "../../../packages/learning/src/content";
import { inPool, phaseOf, problemKeyOf, problemOf } from "../../../packages/learning/src/families";
import { creditOf } from "../../../packages/learning/src/grade";
import type { LearnerRecords } from "../../../packages/learning/src/records";
import { presentedProblems } from "../../../packages/learning/src/skill-units";

const TRIG = "MATH.trigonometry.ratios", PROP = "MATH.number.proportion";
const lesson = (c: string) => moduleFor(c)!.strategies.find((s) => s.id === "spot_the_mistake")!;
const same = (a: number, b: number) => Math.abs(a - b) < 1e-10;
const LETTERS = ["A", "B", "C", "D"];

/** the value of a printed option: whole numbers, + − /, brackets and surds such as 2√3 */
function read(text: string): number {
  const js = text.replace(/−/g, "-").replace(/(\d|\))(?=[√(])/g, "$1*").replace(/√(\d+)/g, "Math.sqrt($1)");
  assert.match(js, /^(?:Math\.sqrt\(|[\d\s+\-*/().])+$/, text);
  return Function(`return (${js})`)() as number;
}
/** the printed trigonometry question worked with a given tan 60° (the true one, or the mistake) */
function work(prompt: string, tan60 = Math.tan(Math.PI / 3)): number {
  const m = /value of (sin|cos|tan)(²?)\s?(\d+)° ([+−]?)\s?(sin|cos|tan)(²?)\s?(\d+)°/.exec(prompt);
  assert.ok(m, prompt);
  const term = (f: string, sq: string, deg: string) => {
    const v = f === "tan" && deg === "60" ? tan60 : Math[f as "sin" | "cos" | "tan"]((Number(deg) * Math.PI) / 180);
    return sq ? v * v : v;
  };
  const a = term(m[1], m[2], m[3]), b = term(m[5], m[6], m[7]);
  return m[4] === "+" ? a + b : m[4] === "−" ? a - b : a * b;
}
const TAN30 = Math.tan(Math.PI / 6);
const has = (id: string, v: number) => question(id).options!.filter((o) => same(read(o), v)).length;
const letterOf = (id: string, v: number) => LETTERS[question(id).options!.findIndex((o) => same(read(o), v))];
const distinct = (id: string) => {
  const v = question(id).options!.map(read);
  return v.every((x, i) => v.every((y, j) => i === j || !same(x, y)));
};
const instances = (c: string) => {
  const m = moduleFor(c)!;
  return [...m.chapter.map((x) => x.instance), ...m.strategies.flatMap((s) => [...s.screens.map((x) => x.instance), s.guided, s.check]),
    ...m.diagnostics, ...m.practice, ...m.transfer, ...m.retention].filter((x): x is string => !!x);
};

test("trigonometry: using tan 30° for tan 60° gives exactly one option of the check, marked as that mix-up", () => {
  const id = lesson(TRIG).check, q = question(id);
  assert.equal(id, "gen:anstd:2,3,2,2,4:mc");
  assert.ok(inPool(id) && phaseOf(id) === "check", "released, and kept for checks");
  const right = work(q.prompt), slip = work(q.prompt, TAN30);
  assert.ok(same(right, 2) && same(slip, -2 / 3));
  assert.equal(has(id, right), 1);
  assert.equal(has(id, slip), 1);
  assert.ok(distinct(id), "no two options are equal in value");
  assert.equal(q.answer, letterOf(id, right));
  const chosen = letterOf(id, slip);
  assert.equal(creditOf(id, q.answer), true);
  assert.equal(creditOf(id, chosen), false);
  assert.equal(misconceptionOf(q, chosen)?.id, "sin-cos-swapped");
  assert.equal(answerFeedback(q, chosen)?.note, MIXUP_NOTE);
  assert.equal(answerFeedback(q, q.answer), null);
});

test("negative control: the check of #571 (sin 60° + tan 60°) does not offer the taught mistake's answer", () => {
  const id = "gen:anstd:0,3,2,3,0:mc", q = question(id);
  assert.ok(same(work(q.prompt), read("3√3/2")) && same(work(q.prompt, TAN30), read("5√3/6")));
  assert.equal(has(id, work(q.prompt)), 1);
  assert.equal(has(id, work(q.prompt, TAN30)), 0);
  assert.equal(has(id, read("(3 + 2√3)/6")), 1, "only the two-part mix-up was offered");
});

test("trigonometry: the check is a new problem in this skill, whatever its label, order or equal form", () => {
  const s = lesson(TRIG), others = instances(TRIG).filter((x) => x !== s.check && x.startsWith("gen:anstd:"));
  assert.ok(others.length > 15);
  // each problem in its typed form, so a story or a multiple-choice form is compared as the sum it asks
  const value = (id: string) => Math.abs(work(question(id.replace(/:(mc|w)$/, "")).prompt));
  const met = (id: string, list: string[]) => list.filter((x) => same(value(x), value(id)));
  assert.deepEqual(met(s.check, others), []);
  // controls: sin 45° + tan 60° is the transfer question, and equals the practice question cos 45° + tan 60°
  const rejected = met("gen:anstd:0,2,2,3,0:mc", others);
  assert.ok(rejected.includes("gen:anstd:1,2,2,3,0"), "an equal expression is not fresh");
  assert.ok(rejected.some((x) => problemKeyOf(x) === "gen:anstd:0,2,2,3,0"), "another answer format is not fresh");
  assert.ok(met("gen:anstd:2,3,0,2,0:mc", others).length, "the same sum in the other order is not fresh");
});

test("a check already met in another answer format counts as met", () => {
  for (const c of [TRIG, PROP]) {
    const check = lesson(c).check, typed = check.replace(/:mc$/, "");
    const records = (ids: string[]) => ({ attempts: ids.map((questionId) => ({ questionId })), unresolved: [], pending: [], teaching: [] }) as unknown as LearnerRecords;
    assert.ok(!presentedProblems(records([]), moduleFor).has(problemKeyOf(check)));
    assert.ok(presentedProblems(records([typed]), moduleFor).has(problemKeyOf(check)));
  }
});

test("trigonometry: a tan 60° below 1 is called a possible mistake, not a certain one", () => {
  const t = lesson(TRIG).screens.flatMap((x) => x.text).join(" ");
  assert.match(t, /you may have used tan 30° by mistake/);
  assert.doesNotMatch(t, /you have used tan 30°/);
});

test("direct proportion: the adding mistake's answer is in every question of the lesson, and the check offers it once", () => {
  const s = lesson(PROP);
  assert.deepEqual([s.screens[0].instance, s.guided, s.check], ["gen:prop:8,13,11", "gen:prop:5,5,10", "gen:prop:2,12,3:mc"]);
  for (const [id, right, slip] of [["gen:prop:8,13,11", 143, 107], ["gen:prop:5,5,10", 50, 30], ["gen:prop:2,12,3:mc", 36, 25]] as const) {
    const q = question(id), [n, cost, more] = q.prompt.match(/\d+/g)!.map(Number);
    assert.equal((cost / n) * more, right, id);
    assert.equal(cost + (more - n), slip, id);
    const say = (v: number) => (q.options ? letterOf(id, v) : String(v));
    assert.equal(q.answer, say(right), id);
    assert.equal(creditOf(id, say(slip)), false, id);
    assert.equal(misconceptionOf(q, say(slip))?.id, "additive", id);
  }
  const check = question(s.check);
  assert.deepEqual(check.options!.map(Number).sort((a, b) => a - b), [25, 36, 37, 72]);
  assert.ok(distinct(s.check));
  // total × old ÷ new (an inverse price) is kept for diagnosis only: 24 × 2 ÷ 3 = 16 takes no option
  assert.equal(has(s.check, 16), 0);
  assert.ok(!problemOf(s.check)!.bugs.some((b) => b.id === "inverse-price"));
  const key = (id: string) => { const [n, cost, more] = question(id).prompt.match(/\d+/g)!.map(Number); return `${n},${cost},${more}`; };
  const others = instances(PROP).filter((x) => x !== s.check && /^gen:prop:/.test(x));
  assert.ok(!others.map(key).includes(key(s.check)), "the check is a new problem in this skill");
});
