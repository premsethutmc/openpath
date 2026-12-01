/**
 * class10-rehearsal@1: the outcome classifier on hand-checked cases, the slips' own arithmetic, and the ratchet on the
 * scorecard the owner sees (content/owner/class10-rehearsal.v1.json). The scorecard is written only by
 *   node --import tsx ../packages/learning/scripts/class10-rehearsal.ts        (from frontend/)
 * which refuses a worse result unless given --accept "<reason>" (kept in the file's history).
 */
import test from "node:test";
import assert from "node:assert/strict";
import card from "../../../content/owner/class10-rehearsal.v1.json";
import { classify, rehearse, slipById, SLIPS, screen, terms, type RehearsalSlip } from "../../../packages/learning/src/lab/rehearsal";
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

type Pair = (typeof card.pairs)[number];
const fixedOf = (p: Pair) => p.gap && p.teach && p.back;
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
});
test("scorecard ratchet: no recorded run is worse than an earlier one unless it was accepted with a reason", () => {
  const h = card.history as { pairs: number; foundAndFixed: number; rate: number; accepted?: string }[];
  assert.ok(h.length >= 1);
  const last = h.at(-1)!;
  assert.deepEqual([last.pairs, last.foundAndFixed, last.rate], [card.summary.pairs, card.summary.foundAndFixed, card.summary.rate], "the summary is the last recorded run");
  for (let i = 1; i < h.length; i++) {
    const worse = h[i].rate < h[i - 1].rate || h[i].foundAndFixed < h[i - 1].foundAndFixed || h[i].pairs < h[i - 1].pairs;
    if (worse) assert.ok(h[i].accepted?.trim(), `run ${i + 1} is worse than run ${i} and was not accepted with a reason`);
  }
});
test("scorecard: a few recorded rehearsals still come out as recorded (rerun the script when the app changes them)", () => {
  // the quickest recorded pair of each of three slips: cheap enough for every change
  const ps = card.pairs as Pair[];
  const pick: Pair[] = [];
  for (const p of [...ps].sort((a, b) => a.s - b.s)) if (!pick.some((x) => x.slip === p.slip) && pick.length < 3) pick.push(p);
  for (const p of pick) {
    const { outcome: o } = rehearse(p.qid, slipById(p.slip));
    assert.deepEqual({ gap: o.gapFound, teach: o.rightTeaching, back: o.returned, end: o.end, questions: o.questions }, { gap: p.gap, teach: p.teach, back: p.back, end: p.end, questions: p.questions }, `${p.qid} with ${p.slip}: the scorecard is out of date: rerun the rehearsal script`);
  }
});
