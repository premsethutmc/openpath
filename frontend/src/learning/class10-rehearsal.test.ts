/**
 * class10-rehearsal@1: the outcome classifier on hand-checked cases, the slips' own arithmetic, and the ratchet on the
 * scorecard the owner sees (content/owner/class10-rehearsal.v1.json). The scorecard is written only by
 *   node --import tsx ../packages/learning/scripts/class10-rehearsal.ts        (from frontend/)
 * which refuses a worse result unless given --accept "<reason>" (kept in the file's history).
 */
import test from "node:test";
import assert from "node:assert/strict";
import card from "../../../content/owner/class10-rehearsal.v1.json";
import { COVERAGE_COHORT, class10Syllabus, syllabusForClass, classify, rehearse, slipById, SLIPS, sampleSkill, screen, terms, work, WORKERS, type RehearsalSlip } from "../../../packages/learning/src/lab/rehearsal";
import { FIRST_SCORING, fittingSkills, HALF_ODD_GROUP, QUESTION_BUDGET, regressions, SCORING, SCORING_RULES, scoreRecovery, simulationSlip } from "../../../packages/learning/scripts/class10-rehearsal-score";
import { Kid } from "../../../packages/learning/src/lab/kid";
import { decide } from "../../../packages/learning/src/grade";
import { gradeOfQuestion } from "../../../packages/learning/src/families";
import type { Row } from "../../../packages/learning/src/lab/drive";

const f = (s: RehearsalSlip) => (op: "multiply" | "divide" | "add" | "subtract", a: number, b: number) => s.faulty(op, a, b) ?? { multiply: a * b, divide: a / b, add: a + b, subtract: a - b }[op];

test("the slips work out their own arithmetic, and nothing else", () => {
  assert.equal(f(slipById("signMul"))("multiply", 4, -20), 80);
  assert.equal(f(slipById("signMul"))("multiply", -4, -20), 80);
  assert.equal(f(slipById("subNeg"))("subtract", 16, -80), -64);
  assert.equal(f(slipById("negPlusPos"))("add", -85, 60), -145);
  assert.equal(f(slipById("negPlusPos"))("add", 85, -60), 25);
  assert.equal(f(slipById("dropCarry"))("add", 58, 67), 115); // 8 + 7 = 15: write 5, the 1 is dropped; 5 + 6 = 11
  assert.equal(f(slipById("dropCarry"))("add", 726, 396), 1012); // right 1122
  assert.equal(slipById("dropCarry").faulty("add", 41, 37), null); // no carry: no slip
  assert.equal(f(slipById("dropBorrow"))("subtract", 52, 17), 45); // 2 − 7 borrows: 12 − 7 = 5, but 5 − 1 stays 5 − 1 = 4
  assert.equal(f(slipById("halfOdd"))("divide", 7, 2), 3);
  assert.equal(f(slipById("pointDropped"))("multiply", 2, 10.5), 210);
  assert.equal(f(slipById("topsBottoms"))("add", 1 / 4, 1 / 7), 2 / 11);
  assert.equal(slipById("topsBottoms").faulty("add", 2.5, 1.5), null); // short decimals are added as decimals
  assert.deepEqual(terms("2x² − 9x + 9"), { "x²": 2, x: -9, "1": 9 });
});

test("the learner's own answer decides which slips change a problem (no app involved)", () => {
  // A = [[−3, −3], [1, −2]], B = [[4, −1], [5, 0]]: right [[−27, 3], [−6, −1]]; with the sign slip [[27, 3], [14, 1]]
  const s = screen("gen:apmmul:-3,-3,1,-2,4,-1,5,0");
  assert.equal(s.status, "ok");
  assert.equal(s.exact, "[[-27, 3], [-6, -1]]");
  assert.deepEqual(s.slipped.find((x) => x.slip === "signMul"), { slip: "signMul", text: "[[27, 3], [14, 1]]", changes: true, unfinished: false });
  // d = 3 − 1 = 2, then 1 + (5 − 1) × 2 = 9 (no negative, no carry, no decimal): no slip changes term 5 of 1, 3, 5, …
  assert.equal(screen("gen:apn:1,2,5").exact, "9");
  assert.equal(screen("gen:apn:1,2,5").slipped.some((x) => x.changes), false);
});

// hand-checked in packages/learning/src/arithmetic-recovery.test.ts: both must come out found + taught + returned
test("classifier: the matrix product with a sign slip is found, taught and solved again", () => {
  const { outcome: o } = rehearse("gen:apmmul:-3,-3,1,-2,4,-1,5,0", slipById("signMul"));
  assert.deepEqual([o.gapFound, o.gapQuestion, o.rightTeaching, o.lessons, o.returned, o.end, o.failure], [true, "gen:ajimul:-13,7", true, ["MATH.number.integer-multiply"], true, "solved_after_help", null]);
});
test("classifier: the discriminant with a negative subtracted is found, taught and solved again", () => {
  const { outcome: o } = rehearse("gen:disc:-4,-20", slipById("subNeg"));
  assert.deepEqual([o.gapFound, o.gapQuestion, o.rightTeaching, o.lessons, o.returned, o.end, o.failure], [true, "gen:aiint:35,-11,1", true, ["MATH.number.integer-add"], true, "solved_after_help", null]);
});

const row = (n: number, o: Partial<Row>): Row => ({ n, day: 0, where: "recovery", phase: "investigate", active: null, qid: null, prompt: "", slips: [], status: {}, ...o });
const Q = "gen:disc:-4,-20", IA = "MATH.number.integer-add";
const wrongAlone = (n: number) => row(n, { qid: "gen:aiint:35,-11,1", response: "24", right: false, activity: "diagnostic", hints: 0, fired: ["subNeg"], provenance: "computed" });
const lesson = (n: number, c: string) => row(n, { prompt: "LESSON chapter", active: c, phase: "chapter" });
const back = (n: number, right: boolean) => row(n, { qid: Q, response: right ? "2" : "0", right, activity: "original", phase: "return", provenance: "computed" });
const first = row(1, { qid: Q, response: "0", right: false, activity: "original", phase: "attempt", fired: ["subNeg"], provenance: "computed" });
test("classifier: each of found, taught and returned must hold on its own", () => {
  const sl = slipById("subNeg");
  assert.equal(classify([first, wrongAlone(2), lesson(3, IA), back(4, true)], Q, sl, "solved_after_help").failure, null);
  // the operation was asked, but with a hint: not "found alone"
  const helped = classify([first, { ...wrongAlone(2), hints: 1 }, lesson(3, IA), back(4, true)], Q, sl, "solved_after_help");
  assert.deepEqual([helped.gapFound, helped.rightTeaching, helped.returned], [false, true, true]);
  // a lesson on the problem's own skill as well: not the right teaching
  const extra = classify([first, wrongAlone(2), lesson(3, "MATH.algebra.quadratic-discriminant"), lesson(4, IA), back(5, true)], Q, sl, "solved_after_help");
  assert.deepEqual([extra.gapFound, extra.rightTeaching, extra.failure], [true, false, "also taught algebra.quadratic-discriminant"]);
  // a generic good end is not enough: back to the problem but wrong
  const noBack = classify([first, wrongAlone(2), lesson(3, IA), back(4, false)], Q, sl, "solved_after_help");
  assert.deepEqual([noBack.returned, noBack.failure], [false, "returned to the problem, but it was not answered right alone"]);
  // a question of another skill wrong is not the gap
  const other = classify([first, { ...wrongAlone(2), fired: [] }, lesson(3, IA), back(4, true)], Q, sl, "solved_after_help");
  assert.equal(other.failure, "checked number.integer-add, but never the slip's own operation");
});

// 19 ÷ 2 = 9.5, 15 ÷ 2 = 7.5, then 6.5 on a fresh check. The original function question
// works out to 2 ÷ 5, which has the same non-whole-quotient gap.
const ORIG = "gen:alfop:3,2,0,3,2,1", PROBE = "gen:aiddiv:95,1,2,0", CHECK = "gen:aiddiv:75,1,2,0";
const DP = "MATH.number.decimal-product", FR = "MATH.number.fraction-multiply";
const half = slipById("halfOdd");
const attempt = row(1, { qid: ORIG, activity: "original", right: false, response: "0", fired: ["halfOdd"], provenance: "computed" });
const probe = row(2, { qid: PROBE, activity: "diagnostic", right: false, response: "9", fired: ["halfOdd"], provenance: "computed" });
const proof = row(5, { qid: CHECK, activity: "check", right: true, response: "7.5", provenance: "computed" });
const retry = row(6, { qid: ORIG, activity: "original", phase: "return", right: true, response: "2/5", provenance: "computed" });
const taught = (c: string, id: string) => row(3, { active: c, prompt: `LESSON ${id}` });
const decimalLesson = taught(DP, "step:DP:divide"), fractionLesson = taught(FR, "worked_steps");
const score = (...rows: Row[]) => scoreRecovery([attempt, ...rows], ORIG, half);

test("outcome: the 19 ÷ 2 probe identifies the same gap for a decimal or a fraction lesson", () => {
  for (const m of [decimalLesson, fractionLesson, taught(FR, "step:FR:divide")]) {
    const o = score(probe, taught(IA, "worked_steps"), m, proof, retry);
    assert.deepEqual([o.passed, o.gapQuestion, o.fittingLesson, o.checkQuestion, o.questionsToReturn, o.questionsToRecovery],
      [true, PROBE, m.active, CHECK, 3, 3]);
  }
  for (const m of [taught(DP, "worked_steps"), taught(DP, "fractions"), taught(FR, "check_what_it_uses")]) {
    const o = score(probe, m, proof, retry);
    assert.equal(o.gapFound, true);
    assert.equal(o.rightTeaching, false, "a module label alone doesn't prove division was taught");
    assert.equal(o.passed, false);
  }
});

test("outcome: a lesson must be in the board's syllabus and capable of expressing the exact quotient", () => {
  assert.ok(fittingSkills(PROBE, half, "tn", 10).includes(DP));
  assert.deepEqual(fittingSkills(PROBE, half, "tn", 5), [FR]);
  const younger = scoreRecovery([attempt, probe, decimalLesson, proof, retry], ORIG, half, "tn", 5);
  assert.equal(younger.rightTeaching, false);
  const recurring = "gen:alfop:3,4,1,1,3,3"; // 13/6
  assert.ok(fittingSkills(recurring, half).includes(FR));
  assert.ok(!fittingSkills(recurring, half).includes(DP));
  assert.equal(scoreRecovery([{ ...attempt, qid: recurring }, probe, decimalLesson, proof, { ...retry, qid: recurring }], recurring, half).passed, false);
  const tooEasy = scoreRecovery([{ ...attempt, qid: recurring }, probe, fractionLesson, proof, { ...retry, qid: recurring }], recurring, half);
  assert.deepEqual([tooEasy.rightTeaching, tooEasy.checked, tooEasy.passed], [true, false, false],
    "a terminating example alone does not verify handling a recurring quotient exactly");
});

test("outcome: guessed, helped, repeated, off-skill or premature checks do not count", () => {
  for (const bad of [
    { ...proof, provenance: "memorized" as const }, { ...proof, hints: 1 }, { ...proof, solution: true },
    { ...proof, note: "nearest choice to its own answer 7" }, { ...proof, activity: "guided" },
    { ...proof, qid: PROBE }, { ...proof, qid: "gen:aidmul:57,1,14,1" },
    { ...proof, qid: "gen:aiddiv:12,0,5,1" }, // 6 ÷ 0.5 = 12, a whole-number result
  ]) {
    const o = score(probe, fractionLesson, bad, retry);
    assert.deepEqual([o.checked, o.returned, o.passed], [false, true, false]);
  }
  assert.equal(score(probe, proof, fractionLesson, retry).passed, false);
  assert.equal(score({ ...probe, fired: [] }, fractionLesson, proof, retry).gapFound, false);
  assert.equal(score(probe, fractionLesson, proof, { ...retry, hints: 1 }).returned, false);
  assert.equal(score(probe, fractionLesson, proof, { ...retry, qid: Q }).questionsToReturn, null);
  const wrongOnReturn = score(probe, fractionLesson, proof, { ...retry, right: false });
  assert.deepEqual([wrongOnReturn.questionsToRecovery, wrongOnReturn.returned, wrongOnReturn.passed], [3, false, true],
    "the benchmark scores the checked handoff and reports original-question success separately");
  assert.equal(score(probe, fractionLesson, proof, { ...proof, qid: "gen:aiddiv:65,1,2,0", right: false, fired: ["halfOdd"] }, retry).passed, false);
});

test("outcome: all questions after the mistake count, including the return; eight passes and nine is late", () => {
  const detours = Array.from({ length: QUESTION_BUDGET - 3 }, () => ({ ...proof, activity: "guided" }));
  const atEight = score(probe, fractionLesson, ...detours, proof, retry, { ...proof, qid: "gen:aiddiv:65,1,2,0" });
  // Guided attempts must neither earn a check nor make the subsequent exact same problem fresh.
  assert.equal(atEight.checked, true, "a genuinely fresh check after the return is still visible");
  assert.deepEqual([atEight.questionsToReturn, atEight.questionsToRecovery, atEight.passed, atEight.failure],
    [QUESTION_BUDGET, QUESTION_BUDGET + 1, false, `returned after more than ${QUESTION_BUDGET} questions`],
    "a return at question eight still needs its check, and the check is question nine");
  const other = detours.map((r) => ({ ...r, qid: "gen:aidmul:57,1,14,1" }));
  for (const n of [8, 9]) {
    const o = score(probe, fractionLesson, ...other, ...(n === 9 ? other.slice(0, 1) : []), proof, retry, proof);
    assert.deepEqual([o.questionsToReturn, o.questionsToRecovery, o.passed], [n, n, n === 8]);
  }
});

test("outcome: the return and the check may come in either order, and both are still required", () => {
  const CHECK2 = "gen:aiddiv:65,1,2,0", late = `returned after more than ${QUESTION_BUDGET} questions`;
  const noReturn = "did not get back to the original question after the check";
  const facts = (o: ReturnType<typeof score>) => [o.passed, o.checked, o.returned, o.questionsToReturn, o.questionsToRecovery];
  // check, then return: as before
  assert.deepEqual(facts(score(probe, fractionLesson, proof, retry)), [true, true, true, 3, 3]);
  // return and solve alone, then prove it on a fresh question: the check is the question that completes it
  const proved = score(probe, fractionLesson, retry, proof, { ...proof, qid: CHECK2 });
  assert.deepEqual(facts(proved), [true, true, true, 2, 3]);
  assert.equal(proved.checkQuestion, CHECK);

  // back at the original but wrong, or right only with help, then a passed check: not fixed
  for (const bad of [{ ...retry, right: false, fired: ["halfOdd"] }, { ...retry, hints: 1 }, { ...retry, solution: true }, { ...retry, provenance: "memorized" as const }]) {
    const o = score(probe, fractionLesson, bad, proof);
    assert.deepEqual([o.passed, o.checked, o.returned, o.failure], [false, true, false, noReturn]);
  }
  // back and right, but no fresh unaided check is ever passed
  for (const after of [[], [{ ...proof, hints: 1 }], [{ ...proof, activity: "guided" }], [{ ...proof, qid: PROBE }], [{ ...proof, qid: "gen:aidmul:57,1,14,1" }],
    [{ ...proof, right: false, fired: ["halfOdd"] }]]) {
    const o = score(probe, fractionLesson, retry, ...after);
    assert.deepEqual([o.passed, o.checked, o.returned, o.questionsToRecovery], [false, false, true, null]);
    assert.match(o.failure!, /^no fresh, unaided check/);
  }
  // a passed check, but the original never comes back
  const never = score(probe, fractionLesson, proof, { ...proof, qid: CHECK2 });
  assert.deepEqual([never.passed, never.checked, never.returned, never.questionsToReturn, never.failure], [false, true, false, null, noReturn]);
  // neither a return nor a check from before the lesson counts
  assert.equal(score(probe, retry, fractionLesson, proof).failure, noReturn);
  assert.equal(score(probe, proof, fractionLesson, retry).passed, false);

  // the budget counts every question up to the one that completes the pair: eight passes, nine is late
  const other = Array.from({ length: QUESTION_BUDGET - 3 }, () => ({ ...proof, activity: "guided", qid: "gen:aidmul:57,1,14,1" }));
  for (const n of [QUESTION_BUDGET, QUESTION_BUDGET + 1]) {
    const o = score(probe, fractionLesson, retry, ...other, ...(n > QUESTION_BUDGET ? other.slice(0, 1) : []), proof);
    assert.deepEqual([o.questionsToReturn, o.questionsToRecovery, o.passed, o.failure], [2, n, n === QUESTION_BUDGET, n === QUESTION_BUDGET ? null : late]);
  }

  // the solved original must still be the learner's latest word when the check is passed
  const relapse = { ...proof, qid: CHECK2, right: false, fired: ["halfOdd"] };
  assert.equal(score(probe, fractionLesson, retry, relapse, proof).failure, noReturn, "the slip came back after the return");
  assert.deepEqual(facts(score(probe, fractionLesson, retry, relapse, proof, retry)), [true, true, true, 2, 5]);
  assert.equal(score(probe, fractionLesson, retry, { ...retry, right: false }, proof).failure, noReturn, "the original went wrong again");
  assert.equal(score(probe, fractionLesson, retry, { ...retry, hints: 1 }, proof).failure, noReturn, "the original needed help again");
  assert.equal(score(probe, fractionLesson, retry, fractionLesson, proof).failure, noReturn, "a new lesson earns its own return and check");
});

test("outcome: a real matrix recovery passes and post-return questions do not inflate its count", () => {
  const qid = "gen:apmmul:-3,-3,1,-2,4,-1,5,0", slip = slipById("signMul");
  const { run } = rehearse(qid, slip);
  const o = scoreRecovery(run.rows, qid, slip);
  assert.equal(o.passed, true);
  assert.equal(o.questionsToRecovery, 6);
  assert.ok(run.asked().length > o.questionsToRecovery! + 1);
});

test("outcome ratchet: the new rubric is not compared to the old, but coverage and new checks still ratchet", () => {
  const before = { pairs: 162, foundAndFixed: 100, rate: 60, checked: 30 };
  const after = { pairs: 161, foundAndFixed: 50, rate: 30, checked: 20 };
  assert.deepEqual(regressions(before, after, false), ["pairs 162 → 161"]);
  assert.deepEqual(regressions(before, after, true), ["rate 60 → 30", "foundAndFixed 100 → 50", "pairs 162 → 161", "checked 30 → 20"]);
});

type Pair = (typeof card.pairs)[number] & { checked?: boolean; passed?: boolean; questionsToRecovery?: number | null; questionsToReturn?: number | null };
const currentCard = card as typeof card & {
  scoring?: string; questionBudget?: number;
  droppingTheHalf?: { label: string; learners: Pair[]; foundAndFixed: number };
};
const useOutcomeScore = currentCard.scoring === SCORING;
const fixedOf = (p: Pair) => useOutcomeScore
  ? p.gap && p.teach && p.checked && typeof p.questionsToRecovery === "number" && p.questionsToRecovery <= QUESTION_BUDGET
  : p.gap && p.teach && p.back;
test("scorecard: the summary counts what the pairs list", () => {
  const ps = card.pairs as Pair[];
  assert.equal(card.summary.pairs, ps.length);
  assert.equal(card.summary.foundAndFixed, ps.filter(fixedOf).length);
  assert.equal(card.summary.gapFound, ps.filter((p) => p.gap).length);
  assert.equal(card.summary.rightTeaching, ps.filter((p) => p.teach).length);
  assert.equal(card.summary.returned, ps.filter((p) => p.back).length);
  assert.equal(card.summary.rate, ps.length ? Math.round((1000 * card.summary.foundAndFixed) / ps.length) / 10 : 0);
  assert.equal(card.byChapter.reduce((a, c) => a + c.pairs, 0), ps.length);
  assert.equal(card.failures.reduce((a, c) => a + c.count, 0), ps.length - card.summary.foundAndFixed);
  assert.ok(ps.every((p) => SLIPS.some((s) => s.id === p.slip)));
  if (useOutcomeScore) {
    const cohort = ps.filter(p => p.slip === "halfOdd");
    assert.equal(currentCard.questionBudget, QUESTION_BUDGET);
    assert.equal(currentCard.droppingTheHalf?.label, HALF_ODD_GROUP);
    assert.deepEqual(currentCard.droppingTheHalf?.learners, cohort);
    assert.equal(currentCard.droppingTheHalf?.foundAndFixed, cohort.filter(fixedOf).length);
    assert.ok(ps.every(p => p.passed === !!fixedOf(p) && p.questionsToRecovery !== undefined && p.questionsToReturn !== undefined));
  }
});
test("scorecard ratchet: no recorded run is worse than an earlier one unless it was accepted with a reason", () => {
  const h = card.history as { pairs: number; foundAndFixed: number; rate: number; scoring?: string; cohort?: string; accepted?: string }[];
  assert.ok(h.length >= 1);
  const last = h.at(-1)!;
  assert.deepEqual([last.pairs, last.foundAndFixed, last.rate], [card.summary.pairs, card.summary.foundAndFixed, card.summary.rate], "the summary is the last recorded run");
  for (let i = 1; i < h.length; i++) {
    const worse = regressions(h[i - 1], h[i], h[i].scoring === h[i - 1].scoring && h[i].cohort === h[i - 1].cohort).length > 0;
    if (worse) assert.ok(h[i].accepted?.trim(), `run ${i + 1} is worse than run ${i} and was not accepted with a reason`);
  }
});
test("scorecard: every scoring rule in the history is named in plain words, so the owner sees where the rule changed", () => {
  const c = card as typeof card & { rules?: Record<string, string> };
  assert.equal(c.rules?.[SCORING], SCORING_RULES[SCORING], "the card describes the rule it was scored by");
  for (const h of card.history as { scoring?: string }[]) {
    const rule = h.scoring ?? FIRST_SCORING;
    assert.ok(SCORING_RULES[rule], `no plain-words description of ${rule} in SCORING_RULES`);
    assert.equal(c.rules?.[rule], SCORING_RULES[rule], `the card describes ${rule}`);
  }
});
test("scorecard: a few recorded rehearsals still come out as recorded (rerun the script when the app changes them)", () => {
  // the quickest recorded pair of each of three slips: cheap enough for every change
  const ps = card.pairs as Pair[];
  const pick: Pair[] = [];
  for (const p of [...ps].sort((a, b) => a.s - b.s)) if (!pick.some((x) => x.slip === p.slip) && pick.length < 3) pick.push(p);
  for (const p of pick) {
    const slip = slipById(p.slip);
    // The owner file is regenerated independently of source-only PRs. A recorded card is replayed
    // with the worker cohort it actually used; new cards must reproduce on the expanded roster.
    const legacyWorkers = (card as { cohort?: string }).cohort !== COVERAGE_COHORT;
    const { run, outcome: o } = rehearse(p.qid, useOutcomeScore ? simulationSlip(p.qid, slip) : slip, 60, { legacyWorkers });
    if (useOutcomeScore) {
      const scored = scoreRecovery(run.rows, p.qid, slip);
      assert.deepEqual([scored.gapFound, scored.rightTeaching, scored.checked, scored.returned, scored.questionsToRecovery, scored.questionsToReturn, scored.passed],
        [p.gap, p.teach, p.checked, p.back, p.questionsToRecovery, p.questionsToReturn, p.passed], `${p.qid} with ${p.slip}`);
      continue;
    }
    assert.deepEqual({ gap: o.gapFound, teach: o.rightTeaching, back: o.returned, end: o.end, questions: o.questions }, { gap: p.gap, teach: p.teach, back: p.back, end: p.end, questions: p.questions }, `${p.qid} with ${p.slip}: the scorecard is out of date: rerun the rehearsal script`);
  }
});

test("coverage: relations and trigonometry are worked independently, with real rather than fabricated mistakes", () => {
  const cart = "gen:aocart:4,7,0";
  assert.equal(work(cart, []).text, "28");
  assert.deepEqual(work(cart, [slipById("pairSum")]), { text: "11", fired: ["pairSum"], how: "worker" });
  const relations = screen("gen:aorel:3,2,7");
  assert.equal(relations.exact, "R is not reflexive, symmetric and not transitive");
  assert.ok(relations.slipped.some(s => s.slip === "reflexiveSome" && s.changes));
  const conjugate = screen("gen:ansecpt:9,8,1,0");
  assert.equal(conjugate.exact, "8/9");
  assert.ok(conjugate.slipped.some(s => s.slip === "trigSameConjugate" && s.text === "9/8" && s.changes));
  const table = screen("gen:antable:3,18,8,3");
  assert.equal(table.exact, "2.26");
  assert.ok(table.slipped.some(s => s.slip === "trigTablePlace" && s.text === "2.31" && s.changes));
  // Ignoring the correction in this problem changes the working but not the answer rounded to 2 dp.
  assert.equal(table.slipped.find(s => s.slip === "trigNoCorrection")?.changes, false);
  const congruence = screen("gen:amcrit:3,12,0");
  assert.deepEqual([congruence.exact, congruence.status], ["AAS", "ok"]);
  assert.ok(congruence.slipped.some(s => s.text === "ASA" && s.changes));
});

test("coverage: editing the prompt alters the independent result and an unseen shape isn't invented", () => {
  const exact = f({ ...slipById("pairSum"), faulty: () => null });
  const response = WORKERS.aocart([4, 7, 0], exact, {
    prompt: "A = {1, 2, 3, 4, 5} and B = {p, q, r}. How many ordered pairs are in A × B?",
  }, () => false);
  assert.equal(response, "15"); // parameters intentionally contradict visible operands
  assert.equal(WORKERS.antable([], exact, { prompt: "Using the picture, find cos 68°53′." }, () => false), "?");
});

test("coverage: sample is unchanged, every family has a method, and all sampled trig and relations problems admit a wrong answer", () => {
  const plan = class10Syllabus().flatMap(skill => sampleSkill(skill, 14, 2026).map(id => ({ skill, ...screen(id) })));
  const admits = (p: typeof plan[number]) => p.slipped.some(s => s.changes);
  assert.equal(plan.length, 672); // 644, then 672 with the construction families (cntri, cnscl: 9 Dec 2026)
  assert.equal(plan.filter(p => p.status === "no-worker").length, 0);
  assert.equal(plan.filter(p => p.status === "worker-disagrees").length, 0);
  assert.ok(plan.filter(p => p.status === "ok").length >= 640);
  assert.ok(plan.filter(admits).length >= 590);
  // Compare every admitted response with what the simulator actually submits to the ordinary grader.
  // A letter picked by guessing, a held answer or a changed spelling must not enter the experiment.
  for (const p of plan) for (const s of p.slipped.filter(s => s.changes)) {
    const kid = new Kid(simulationSlip(p.qid, slipById(s.slip)), { workers: WORKERS });
    const r = kid.answer(p.qid);
    assert.equal(r.provenance, "computed", p.qid);
    assert.ok(r.fired?.includes(s.slip), `${p.qid}: ${s.slip} did not fire`);
    assert.equal(decide(p.qid, r.text).evidence.answerCorrect, false, `${p.qid}: ${s.slip} did not score wrong`);
  }
  for (const [filter, size] of [
    [(p: typeof plan[number]) => p.skill.chapter === 6, 42],
    [(p: typeof plan[number]) => p.skill.skill === "MATH.algebra.relations", 14],
  ] as const) {
    const problems = plan.filter(filter);
    assert.equal(problems.length, size);
    assert.deepEqual(problems.filter(p => !admits(p)).map(p => p.qid), []);
  }
});

test("coverage: a new domain slip reaches the live recovery entry point as computed and wrong", () => {
  const id = "gen:aocart:4,7,0", slip = slipById("pairSum");
  const { run } = rehearse(id, slip, 3);
  assert.deepEqual([run.rows[0].qid, run.rows[0].response, run.rows[0].right, run.rows[0].provenance, run.rows[0].fired],
    [id, "11", false, "computed", ["pairSum"]]);
  assert.ok(run.rows.length > 1);
  assert.equal(scoreRecovery(run.rows, id, slip).passed, false, "a wrong response alone is not recovery");
});

test("lower-class rehearsals sample the enrolled class and preserve the Class 10 cohort", () => {
  assert.deepEqual(syllabusForClass(10), class10Syllabus());
  for (let grade = 1; grade <= 9; grade++) {
    const syllabus = syllabusForClass(grade);
    assert.ok(syllabus.length > 0);
    for (const skill of syllabus) {
      const ids = sampleSkill(skill, 14, 2026, grade);
      assert.ok(ids.every(id => (gradeOfQuestion(id) ?? grade) <= grade));
    }
  }
});
