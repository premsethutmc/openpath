/**
 * pythagoras-reconstruction@1 (2026-12-18, after independent review #587 and the 2026-11-10 audit): every Pythagoras lesson maps
 * exactly the methods it demonstrates with a complete, recomputed worked example, and is followed only by questions on them.
 *
 *   method                     taught (worked) by                         assessed by
 *   ahpyth:hypotenuse          chapter, squares_on_sides, prerequisite    chapter check; squares guided; prerequisite; follow-ups
 *   ahpyth:shorter side        chapter, worked_steps, squares, mistake,   worked_steps guided + check; squares check; mistake guided
 *                              prerequisite                               + check; prerequisite check; follow-ups
 *   triple-scale:*             triples (3-4-5, 5-12-13, 8-15-17, 7-24-25) triples guided + check (multiples of those triples only)
 *   pythagoras-converse        chapter, triples (a yes and a no)          ahconv practice, transfer, delayed check
 *   triple-rule-2m             chapter, triples (2m given, not m)         ahgen 2m practice
 *   triple-rule-mn             chapter, triples (m = 4, n = 3)            ahgen m,n transfer
 *
 * A method map, a title or a formula is never taken as teaching: pythagoras-evidence.ts recomputes the working. The method gate
 * is unchanged: a question needing a method no lesson given has taught is never asked after it (a lesson that teaches it comes
 * first, method-gap-lesson@1). Synthetic learners show behaviour, not learning. Lessons stay pending independent review.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { question, questions, moduleFor } from "../../../packages/learning/src/content";
import { boardFor } from "../../../packages/learning/src/curricula";
import { useReviewFixture } from "../../../packages/learning/src/evidence";
import { pool, problemKeyOf } from "../../../packages/learning/src/families";
import { alignmentEntry, alignmentHash, followupCompatible, methodCompatibility, methodRequirements } from "../../../packages/learning/src/method-alignment";
import { scaledTriple } from "../../../packages/learning/src/pythagoras-triples";
import { problemOf } from "../../../packages/learning/src/families";
import { make } from "../../../packages/learning/src/session";
import { teachingEligibility } from "../../../packages/learning/src/teaching-contract";
import { addressedMisconception } from "../../../packages/learning/src/explanation-review";
import { Driver, right } from "../learning/driver";
import { coveredBy, freshnessProblems, undemonstrated, workedProblems } from "./pythagoras-evidence";

const SKILL = "MATH.geometry.pythagoras";
const MAP: Record<string, string[]> = {
  worked_steps: ["ahpyth:shorter side"],
  squares_on_sides: ["ahpyth:hypotenuse", "ahpyth:shorter side"],
  triples: ["triple-scale:hypotenuse", "triple-scale:shorter side", "pythagoras-converse", "triple-rule-2m", "triple-rule-mn"],
  spot_the_mistake: ["ahpyth:shorter side"],
  check_what_it_uses: ["ahpyth:hypotenuse", "ahpyth:shorter side"],
};
const FOLLOW_UP = new Set(["guided", "check", "verify", "practice", "transfer", "retention", "reentry"]);
const wrong = (q: string) => { const p = question(q); return p.type === "choice" ? "ABCDEF".slice(0, Math.max(2, (p.options ?? []).length)).split("").find((l) => l !== p.answer)! : p.answer === "0" ? "1" : "0"; };

test("every Pythagoras lesson has a current map (no unmapped bypass), pending review, naming exactly what it demonstrates", () => {
  const m = moduleFor(SKILL)!;
  assert.deepEqual(m.strategies.map((s) => s.id).sort(), Object.keys(MAP).sort(), "the five lessons keep their identities");
  for (const s of m.strategies) {
    const e = alignmentEntry(m, s)!;
    assert.ok(e, `${s.id} has a method map`);
    assert.equal(e.contentHash, alignmentHash(s), `${s.id}: the map is for this exact revision`);
    assert.equal(e.status, "engineering-mapping-pending-educator-review", `${s.id}: not approved by mapping`);
    assert.deepEqual([...e.methods].sort(), [...MAP[s.id]].sort(), `${s.id} maps ${MAP[s.id]}`);
    assert.deepEqual(undemonstrated(e.methods, s), [], `${s.id}: each mapped method has a recomputed worked example`);
    for (const sc of s.screens) if (sc.role !== "misconception" && sc.role !== "prerequisite") assert.deepEqual(workedProblems(sc), [], `${s.id} / ${sc.title}`);
    // a lesson that fails the teaching checks is never given by the engine, whatever its map says
    assert.deepEqual(teachingEligibility(m, s).violations, [], `${s.id} passes the teaching checks`);
    assert.equal(teachingEligibility(m, s).eligible, true, `${s.id} can be taught`);
  }
});

test("worked_steps stays on the shorter side: it declares nothing it does not teach, and a hypotenuse or converse is refused after it", () => {
  const m = moduleFor(SKILL)!, ws = m.strategies.find((x) => x.id === "worked_steps")!;
  assert.ok(ws.screens.every((sc) => !sc.instance || (methodRequirements(sc.instance) ?? []).includes("ahpyth:shorter side")));
  const hyp = pool("ahpyth").items.map((p) => p.id).find((id) => (methodRequirements(id) ?? []).includes("ahpyth:hypotenuse"))!;
  for (const id of [hyp, "gen:ahconv:2,0,0,0", "gen:ahgen:0,5,0", "gen:ahgen:3,9,5"]) assert.equal(methodCompatibility(m, ws, id).status, "incompatible", id);
  const d = new Driver("pyth-gate", Date.parse("2026-11-06T09:00:00Z"));
  d.enrol(8, "2026-27", boardFor("cbse", 8)!);
  d.events.push(make.teach(d.ctx(), SKILL, "worked_steps", "test"));
  assert.equal(followupCompatible(m, ws, hyp, d.state().records), false);
  assert.equal(followupCompatible(m, ws, "gen:ahconv:2,0,0,0", d.state().records), false, "the converse is not taught by worked_steps");
  // taught-union@1: once "Spot a triple" has also been given, the converse it taught may follow either lesson
  d.events.push(make.teach(d.ctx(), SKILL, "triples", "test"));
  d.events.push(make.teach(d.ctx(), SKILL, "worked_steps", "test"));
  assert.equal(followupCompatible(m, ws, "gen:ahconv:2,0,0,0", d.state().records), true);
  assert.equal(followupCompatible(m, ws, hyp, d.state().records), scaledTriple(problemOf(hyp)!.params[0], problemOf(hyp)!.params[1]) !== null);
});

test("triple recognition without a general fallback covers only multiples of the four taught triples", () => {
  const m = moduleFor(SKILL)!, tr = m.strategies.find((x) => x.id === "triples")!;
  const items = pool("ahpyth").items.map((p) => p.id);
  for (const id of items) {
    const p = problemOf(id)!, scaled = scaledTriple(p.params[0], p.params[1]) !== null;
    assert.equal(methodCompatibility(m, tr, id).status, scaled ? "covered" : "incompatible", id);
  }
  for (const id of [tr.guided, tr.check]) { const p = problemOf(id)!; assert.ok(scaledTriple(p.params[0], p.params[1]), `${id} is a multiple of a taught triple`); }
  assert.notEqual(question(tr.guided).answer === "", true);
  assert.ok(problemOf(tr.guided)!.params[2] !== 0 && problemOf(tr.check)!.params[2] === 0, "scaling is assessed for a shorter side and for a hypotenuse");
});

test("each lesson's guided and check questions use what it taught, are fresh, and are never a triangle it showed or the module asks elsewhere", () => {
  const m = moduleFor(SKILL)!;
  for (const s of m.strategies) {
    for (const id of [s.guided, s.check]) assert.ok(coveredBy(MAP[s.id], id), `${s.id}: ${id} is covered by what it taught`);
    assert.deepEqual(freshnessProblems(m, s), [], s.id);
  }
  const rc = m.chapterRecheck!;
  assert.ok(rc && problemKeyOf(rc.guided) !== problemKeyOf(rc.check), "the chapter has its own guided and check questions");
  assert.deepEqual(freshnessProblems(m, { id: "chapter", title: m.title, kind: "conceptual", needs: [], screens: m.chapter, guided: rc.guided, check: rc.check }), []);
  const all = m.strategies.flatMap((s) => [s.guided, s.check]).concat(rc.guided, rc.check);
  assert.equal(new Set(all.map(problemKeyOf)).size, all.length, "no two lessons share a guided or check problem");
});

test("the misconception lesson's questions tell the slip from the right working", () => {
  const m = moduleFor(SKILL)!, s = m.strategies.find((x) => x.id === "spot_the_mistake")!;
  assert.equal(addressedMisconception(s), "subtracted-sides");
  for (const id of [s.guided, s.check]) {
    const q = question(id), slip = problemOf(id)!.bugs.find((b) => b.id === "subtracted-sides");
    assert.ok(slip && slip.predict !== null && String(slip.predict) !== q.answer, `${id}: subtracting the sides gives ${slip?.predict}, not ${q.answer}`);
  }
  const text = s.screens.flatMap((sc) => [...sc.text, ...(sc.math ?? [])]).join(" ");
  assert.match(text, /45 − 27 = 18/, "the incorrect reasoning is shown");
  assert.match(text, /1053/, "its consequence is shown: the squares do not add up");
  assert.ok(s.screens.some((sc) => sc.role === "worked-example" && workedProblems(sc).length === 0), "the complete correct working follows");
});

for (const board of ["cbse", "tn"] as const) {
  test(`Grade 8 ${board}: every method is taught by a lesson before any follow-up asks it; both triple rules and the converse are asked`, () => {
    useReviewFixture({ items: questions.map((q) => q.id), releasedAt: "2020-01-01T00:00:00Z", all: true });
    try {
      const m = moduleFor(SKILL)!;
      const d = new Driver(`pyth-methods-${board}`, Date.parse("2026-11-06T09:00:00Z"));
      d.enrol(8, "2026-27", boardFor(board, 8)!);
      let n = 0;
      const states = d.work(SKILL, (q, ph) => (n++ < 2 ? wrong(q) : right(q, ph)), { max: 80 });
      for (let k = 0; k < 3 && d.state().evidence(SKILL).status !== "verified"; k++) { d.newSession(9); states.push(...d.work(SKILL, right, { max: 80 })); }
      const taught: string[] = [], asked = new Set<string>(), seen = new Set<string>();
      for (const ms of states) {
        if (ms.phase === "chapter" && ms.strategy) taught.push(...alignmentEntry(m, ms.strategy)!.methods);
        if (!ms.question || !FOLLOW_UP.has(ms.phase)) continue;
        for (const x of methodRequirements(ms.question) ?? []) asked.add(x);
        assert.ok(coveredBy(taught, ms.question), `${ms.question} (${methodRequirements(ms.question)}) only after a lesson teaching it (taught: ${[...new Set(taught)]})`);
        assert.ok(!seen.has(problemKeyOf(ms.question)) || ms.phase === "reentry", `${ms.question} is not asked twice`);
        seen.add(problemKeyOf(ms.question));
      }
      for (const x of ["ahpyth:hypotenuse", "ahpyth:shorter side", "pythagoras-converse", "triple-rule-2m", "triple-rule-mn"]) assert.ok(asked.has(x), `${x} is assessed (${[...asked]})`);
      assert.ok(d.state().records.attempts.some((a) => a.activity === "retention"), "a delayed check was asked and answered");
      assert.equal(d.state().evidence(SKILL).status, "verified");
      assert.ok(!states.some((ms) => ms.phase === "pause"), "no method-gap stop");
      assert.ok(states.filter((ms) => ms.phase === "check").length <= 4, "no run of checks on a method the next question does not use");
    } finally {
      useReviewFixture(null);
    }
  });
}
