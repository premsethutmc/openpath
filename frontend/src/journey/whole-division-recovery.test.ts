/**
 * whole-division@1: recovery reads `quotient` and `remainder` steps (step-model@1) as the division they work.
 *
 * A whole-number division with a remainder (61 ÷ 60 = 1 r 1; 3,260 paise = 32 rupees 60 paise; 57 ÷ 21 leaves 15) is tagged and
 * keyed as an exact division of the same numbers would be: a fact when the divisor and the quotient are at most 12 (45 ÷ 7 = 6 r 3
 * needs 6 × 7), else long division by a one-digit divisor (LD:1) or by two digits or more (LD:2), integer division when signed. The
 * expected skills and keys below are worked by hand from the questions' own numbers, not read from step-check.ts.
 *
 * gen:aeeuc (Euclid's algorithm, Class 6) is followed through the production pipeline to "recoverable", and a slipped remainder is
 * caught by the step check. gen:addur and gen:acp2r are Class 3 families: long division is first taught in Class 4, so inside them
 * the step stays a step of the family's own skill (the same as an exact division there: a Class 3 question does not "use" Class 4
 * arithmetic, operation-tags@2) and a Class 3 learner is never asked a long-division question. Their steps are still tagged and
 * keyed, their help box checks what is typed, and the same steps in a family placed after Class 4 are checked and recovered.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { problemOf } from "../../../packages/learning/src/families";
import { question } from "../../../packages/learning/src/content";
import { stagesOf } from "../../../packages/learning/src/arithmetic-pipeline";
import { wholeSpecOf } from "../../../packages/learning/src/arithmetic-audit";
import { stepDeps } from "../../../packages/learning/src/intervention";
import { learnerState, make } from "../../../packages/learning/src/session";
import { boardFor } from "../../../packages/learning/src/curricula";
import type { LearningRecord } from "../../../packages/learning/src/records";
import { arithmeticTag, IM, keysOf, LDIV, MT, opKey, operationTagged, stepCheck } from "../../../packages/learning/src/step-check";
import { stepsHelp } from "../../../packages/learning/src/step-help";
import { judge } from "../../../packages/learning/src/step-ask";

type S = { id: string; op: string; competency: string; uses?: string; inputs: number[]; value: number };
const step = (qid: string, id: string) => problemOf(qid)!.steps.find((s) => s.id === id)! as unknown as S;
const keyOf = (s: Pick<S, "op" | "inputs" | "value">) => { const t = arithmeticTag(s); return t && opKey({ ...s, competency: t }); };

test("a quotient or remainder step is tagged and keyed as the division it works", () => {
  const cases: [string, number, number, number, string | null, string | null][] = [
    // 61 ÷ 60 = 1 r 1: a two-digit divisor → long division, LD:2 (both the quotient 1 and the remainder 1)
    ["quotient", 61, 60, 1, LDIV, "LD:2"], ["remainder", 61, 60, 1, LDIV, "LD:2"],
    // 3,260 paise ÷ 100 = 32 r 60: LD:2
    ["quotient", 3260, 100, 32, LDIV, "LD:2"], ["remainder", 3260, 100, 60, LDIV, "LD:2"],
    // 45 ÷ 7 = 6 r 3: divisor 7 and quotient 6 are at most 12 → the fact 6 × 7
    ["quotient", 45, 7, 6, MT, "MT:6x7"], ["remainder", 45, 7, 3, MT, "MT:6x7"],
    // 155 ÷ 2 = 77 r 1: a one-digit divisor, quotient over 12 → LD:1
    ["quotient", 155, 2, 77, LDIV, "LD:1"],
    // −80 ÷ 11 = −8 r 8 (the largest multiple of 11 not above −80 is −88): one negative number → integer division
    ["quotient", -80, 11, -8, IM, "IM:divide:1"],
    // 5 ÷ 7 = 0 r 5 and 9 ÷ 1: nothing to work out
    ["quotient", 5, 7, 0, null, null], ["remainder", 9, 1, 0, null, null],
    // slipped values are not the division: 61 ÷ 60 written as 2, 61 ÷ 60 leaving 0
    ["quotient", 61, 60, 2, null, null], ["remainder", 61, 60, 0, null, null],
  ];
  for (const [op, a, b, v, tag, key] of cases) assert.deepEqual([arithmeticTag({ op, inputs: [a, b], value: v }), keyOf({ op, inputs: [a, b], value: v })], [tag, key], `${a} ${op} ${b} = ${v}`);
  // the same tag and key as an exact division of the same size: 120 ÷ 60 = 2 and 121 ÷ 60 = 2 r 1; 42 ÷ 7 = 6 and 45 ÷ 7 = 6 r 3
  assert.equal(keyOf({ op: "divide", inputs: [120, 60], value: 2 }), keyOf({ op: "quotient", inputs: [121, 60], value: 2 }));
  assert.equal(keyOf({ op: "divide", inputs: [42, 7], value: 6 }), keyOf({ op: "quotient", inputs: [45, 7], value: 6 }));
  // and the audit's own table (independent of step-check.ts) says the same
  assert.deepEqual([wholeSpecOf(61, 60).key, wholeSpecOf(45, 7).key, wholeSpecOf(-80, 11).key, wholeSpecOf(5, 7).key], ["LD:2", "MT:6x7", "IM:divide:1", null]);
});

function learner(grade: number) {
  const events: LearningRecord[] = []; let now = Date.parse("2026-11-30T09:00:00Z");
  const ctx = () => ({ learnerId: `wd-${grade}`, sessionId: "s1", at: new Date((now += 60_000)).toISOString() });
  events.push(make.enrol(ctx(), grade, "2026-27", boardFor("tn", grade) ?? boardFor("cbse", grade)!) as LearningRecord);
  const answer = (qid: string, response: string, activity: "original" | "diagnostic") => { const c = ctx(); events.push(make.attempt(c, qid, response, activity, {}) as LearningRecord); return c.at; };
  const records = () => learnerState(`wd-${grade}`, events, now, { currentSession: "s1" }).records;
  return { answer, records };
}
/** the long division a question asks (its prompt's own numbers), worked by hand */
const division = (qid: string) => { const m = /(\d[\d,]*) ÷ (\d+)/.exec(question(qid).prompt)!; const a = Number(m[1].replace(/,/g, "")), b = Number(m[2]); return { a, b, q: Math.floor(a / b), r: a % b }; };
/** the learner's answer: the division worked by hand (the quotient or the remainder the question asks for), or, slipping, one too
 *  many; on a multiple-choice question, the choice that says it */
function reply(qid: string, slip: boolean): string {
  const d = division(qid), v = (/remainder\?/.test(question(qid).prompt) ? d.r : d.q) + (slip ? 1 : 0);
  const q = question(qid) as { options?: unknown[] };
  if (!q.options) return String(v);
  const i = q.options.findIndex((c) => String(c).replace(/,/g, "") === String(v));
  // no choice says the slipped value: any choice but the right one
  const k = i >= 0 ? i : q.options.findIndex((c) => String(c).replace(/,/g, "") !== String(v - 1));
  return "ABCDEFGH"[k];
}
/**
 * One wrong try on the problem, then the step check for long division on the key: it asks a long-division question with a divisor
 * of two digits or more; the learner (who slips in long division) answers it wrong, and a second one wrong: that is the gap, LD:2.
 */
function slipsInLongDivision(original: string, grade: number, steps?: S[]) {
  /** the production dependencies; `steps`: the original problem's steps as a later family would tag them */
  const depsOf = (l: ReturnType<typeof learner>) => () => { const d = stepDeps(l.records()); return steps ? { ...d, stepsOf: (id: string) => (id === original ? steps : d.stepsOf(id)) } : d; };
  const l = learner(grade);
  const firstTry = l.answer(original, "999999", "original");
  const deps = depsOf(l);
  const asked: string[] = [];
  for (let i = 0; i < 2; i++) {
    const c = stepCheck(original, LDIV, l.records(), firstTry, deps());
    assert.ok(c && "question" in c, `${original}: the step check asks a question (${JSON.stringify(c)})`);
    assert.equal(c.key, "LD:2");
    // the question is long division by a divisor of two digits or more, from its own prompt
    const d = division(c.question);
    assert.ok(d.b >= 10 && d.q > 0, `${c.question}: ${question(c.question).prompt}`);
    asked.push(c.question);
    l.answer(c.question, reply(c.question, true), "diagnostic"); // the slip: one too many
  }
  assert.notEqual(asked[0], asked[1]);
  const gap = stepCheck(original, LDIV, l.records(), firstTry, deps());
  assert.ok(gap && "gap" in gap && gap.key === "LD:2", `${original}: two wrong long divisions are the gap (${JSON.stringify(gap)})`);
  // a learner who gets the long division right is not taught it: the step is skipped
  const r = learner(grade), t = r.answer(original, "999999", "original");
  const c = stepCheck(original, LDIV, r.records(), t, depsOf(r)());
  assert.ok(c && "question" in c);
  r.answer(c.question, reply(c.question, false), "diagnostic");
  assert.equal(stepCheck(original, LDIV, r.records(), t, depsOf(r)()), null);
}

test("gen:aeeuc: 57 ÷ 21 leaves 15 is long division (LD:2), recoverable, and a slip there is found", () => {
  const Q = "gen:aeeuc:0,57,21";
  // 57 = 21 × 2 + 15: the first division's remainder, a two-digit divisor
  const s = step(Q, "first");
  assert.deepEqual([s.op, s.inputs, s.value, s.uses ?? s.competency], ["remainder", [57, 21], 15, LDIV]);
  const st = stagesOf(Q, "first", wholeSpecOf(57, 21), 6);
  assert.deepEqual([st.level, st.tagged, st.productionKey, st.assessable, st.supported, st.reachable, st.askedFirst], [3, true, "LD:2", true, true, true, true]);
  assert.ok(keysOf(st.question!, stepDeps(learner(6).records())).has("LD:2"));
  slipsInLongDivision(Q, 6);
});

test("gen:addur and gen:acp2r: the quotient step is long division (LD:2); inside a Class 3 family it stays the family's own, as an exact division does", () => {
  // 220 seconds = 3 minutes 40 seconds: 220 ÷ 60 = 3 r 40; 410 paise = ₹4.10: 410 ÷ 100 = 4 r 10
  for (const [Q, id, a, b, v, own] of [["gen:addur:2,3", "minutes", 220, 60, 3, "MATH.measurement.time-unit-conversion"], ["gen:acp2r:4,2", "rupees", 410, 100, 4, "MATH.measurement.money-decimals"]] as const) {
    const s = step(Q, id);
    assert.deepEqual([s.op, s.inputs, s.value], ["quotient", [a, b], v]);
    assert.deepEqual([arithmeticTag(s), keyOf(s)], [LDIV, "LD:2"]);
    // Class 3: long division (Class 4) is not "used" by it, so the step is the family's own and no long-division question is asked
    const st = stagesOf(Q, id, wholeSpecOf(a, b), 3);
    assert.deepEqual([st.level, st.filedUnder], [0, own]);
    // the same step in a family placed after Class 4 records the long division it uses, and the step check reads it to the gap
    const later = operationTagged(problemOf(Q)!.steps as unknown as S[], own, () => true);
    assert.equal(later.find((x) => x.id === id)!.uses, LDIV);
    slipsInLongDivision(Q, 5, later);
  }
});

test("the step-help box takes the right quotient or remainder and refuses a slipped one", () => {
  for (const [Q, lead, right, wrong] of [
    ["gen:addur:2,3", "How many whole 60s are in 220?", "3", "4"],
    ["gen:acp2r:4,2", "How many whole 100s are in 410?", "4", "41"],
    ["gen:aeeuc:0,57,21", "57 ÷ 21 leaves remainder", "15", "36"],
  ] as const) {
    const box = stepsHelp(Q)!.find((h) => h.ask?.lead === lead)?.ask;
    assert.ok(box, `${Q}: a box at "${lead}"`);
    // as the coach checks it (StepCoach: the step's own value is what the entry completes)
    const entry = { lead: box.lead, lhs: box.value, value: box.value };
    assert.equal(box.value, right);
    assert.deepEqual([judge(entry, right), judge(entry, wrong), judge(entry, "")], [true, false, false], Q);
  }
});
