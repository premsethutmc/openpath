/**
 * Child lab S24 / S24c (a child who works strictly left to right: 2 + 3 × 4 = 20).
 * own-fact@2: in order of operations, a × or ÷ written to the right of a + or − is its own exact step. Right answers on
 * questions working left to right gets right anyway ((8 + 7) × 5, 9 − 4 + 3) do not show the skill over it, and a story told
 * in words (acted out, not read as an expression) neither shows nor breaks it.
 * resolution-probe@2: a finding recovery passes in is resolved like one seen in the skill itself, by a question that tells it
 * apart, answered alone after teaching.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { learnerState, make } from "../../../packages/learning/src/session";
import type { LearningRecord } from "../../../packages/learning/src/records";
import { boardFor } from "../../../packages/learning/src/curricula";
import { question } from "../../../packages/learning/src/content";
import { moduleState, recovery } from "../../../packages/learning/src/intervention";
import { investigateContext } from "../../../packages/learning/src/hypotheses";
import { probeReading } from "../../../packages/learning/src/reasoning";

const OO = "MATH.number.order-of-operations";
const SHOWN = ["independent", "transfer", "verified"];
const BOD = "gen:agbod:0,2,3,4";
function learner(id: string) {
  let now = Date.parse("2026-11-02T09:00:00Z");
  const events: LearningRecord[] = [];
  const ctx = () => ({ learnerId: id, sessionId: "s1", at: new Date((now += 60_000)).toISOString() });
  events.push(make.enrol(ctx(), 5, "2026-27", boardFor("tn", 5)!) as LearningRecord);
  const state = () => learnerState(id, events, now, { currentSession: "s1" });
  return {
    answer: (q: string, r: string, activity = "practice", context?: string) => events.push(make.attempt(ctx(), q, r, activity as never, { hints: 0, ...(context ? { context } : {}) }) as LearningRecord),
    teach: (strategy: string) => events.push(make.teach(ctx(), OO, strategy, "test") as LearningRecord),
    state, ev: () => state().evidence(OO), now: () => now,
  };
}
const leftToRight = (q: string) => { const p = probeReading(q.replace(/:(mc|w)$/, ""), "left-to-right"); return p.discriminates ? p.predicted[0] : null; };

test("own-fact@2: answers left to right gets right anyway do not show order of operations while 2 + 3 × 4 is wrong", () => {
  const l = learner("oo-fact");
  l.answer(BOD, "20"); // left to right
  for (const q of ["gen:agbod:3,9,4,3", "gen:agbod:2,17,2,7", "gen:agbod:5,11,10,5", "gen:agbod:5,20,9,3"]) l.answer(q, question(q).answer);
  assert.ok(!SHOWN.includes(l.ev().status), l.ev().status);
  assert.equal(l.ev().factHeld?.key, "OO:before-left");
  // a story acted out does not clear it
  l.answer("gen:agbod:2,33,7,11:w", question("gen:agbod:2,33,7,11:w").answer);
  l.answer("gen:agbod:0,5,4,3:w", question("gen:agbod:0,5,4,3:w").answer);
  assert.equal(l.ev().factHeld?.key, "OO:before-left");
  // a written × after a + worked first, right alone, does
  l.answer("gen:agbod:0,30,12,3", "66");
  assert.equal(l.ev().factHeld, undefined);
  assert.ok(SHOWN.includes(l.ev().status), l.ev().status);
});

test("resolution-probe@2: after the lesson, the finding recovery passed in is checked by a question that tells it apart", () => {
  const l = learner("oo-probe");
  l.answer(BOD, "20", "original");
  let probe: string | null = null;
  for (let i = 0; i < 20 && !probe; i++) {
    const s = l.state();
    const r = recovery(BOD, s.records, s.evidence, l.now(), "s1");
    if (r.phase === "investigate" && r.question) { l.answer(r.question, leftToRight(r.question) ?? question(r.question).answer, "diagnostic", r.context ?? investigateContext(BOD)); continue; }
    assert.ok((r.phase === "teach" || r.phase === "support") && r.active === OO, `${r.phase} ${r.active}`);
    const ms = moduleState(OO, s.records, s.evidence(OO), l.now(), "s1", r.established ?? null);
    if (ms.phase === "chapter") { l.teach(ms.strategy!.id); continue; }
    assert.ok(ms.question, ms.phase);
    if (ms.why?.startsWith("resolution probe")) { probe = ms.question!; break; }
    // the child still works left to right: right only where that comes out right anyway
    l.answer(ms.question!, leftToRight(ms.question!) ?? question(ms.question!).answer, ms.activity ?? "practice");
    assert.ok(!SHOWN.includes(l.ev().status), `shown after ${ms.question}`);
  }
  assert.ok(probe && leftToRight(probe) !== null, `no discriminating question was asked (${probe})`);
  l.answer(probe!, leftToRight(probe!)!, "practice");
  assert.ok(!SHOWN.includes(l.ev().status), l.ev().status);
});
