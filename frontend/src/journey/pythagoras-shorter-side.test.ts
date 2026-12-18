/**
 * pythagoras-reconstruction@1 (2026-12-18): the shorter side. Every lesson that maps it shows a complete shorter-side working
 * (square the hypotenuse, square the known side, subtract the squares, square root, unit), recomputed here; a Grade 8 learner
 * is shown it before any follow-up asks for one; the delayed check asks one and is answered. The help a child opens on a
 * shorter-side question works it the same way, step by step, with its own arithmetic checked. Synthetic learners: behaviour,
 * not learning.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { question, questions, moduleFor } from "../../../packages/learning/src/content";
import { boardFor } from "../../../packages/learning/src/curricula";
import { useReviewFixture } from "../../../packages/learning/src/evidence";
import { FAMILIES, pool, problemOf } from "../../../packages/learning/src/families";
import { pageCandidates } from "../../../packages/learning/src/lesson-checks";
import { alignmentEntry, methodCompatibility } from "../../../packages/learning/src/method-alignment";
import { helpMethods, stepsHelp } from "../../../packages/learning/src/step-help";
import { teachingLesson } from "../../../packages/learning/src/teaching-contract";
import { Driver, right } from "../learning/driver";
import { falseClaims, workedProblems } from "./pythagoras-evidence";

const SKILL = "MATH.geometry.pythagoras";
const caseOf = (id: string) => { const p = problemOf(id.replace(/:(mc|w)$/, "")); return p?.family === "ahpyth" ? FAMILIES.get("ahpyth")!.teach!.caseOf!(p.params) : null; };
const wrong = (q: string) => { const p = question(q); return p.type === "choice" ? "ABCDEF".slice(0, Math.max(2, (p.options ?? []).length)).split("").find((l) => l !== p.answer)! : p.answer === "0" ? "1" : "0"; };
const FOLLOW_UP = new Set(["guided", "check", "verify", "practice", "transfer", "retention"]);

test("each lesson mapping the shorter side works one completely: subtract the squares (not the sides), root, unit; recomputed", () => {
  const m = moduleFor(SKILL)!;
  for (const s of m.strategies.filter((x) => alignmentEntry(m, x)!.methods.includes("ahpyth:shorter side"))) {
    const sc = s.screens.find((x) => x.instance && caseOf(x.instance) === "shorter side" && x.role !== "misconception")!;
    assert.ok(sc, `${s.id} has a shorter-side worked example`);
    assert.deepEqual(workedProblems(sc), [], `${s.id}: complete and true`);
    const p = problemOf(sc.instance!)!, [a, b, f] = p.params, c = Math.round(Math.hypot(a, b)), k = f === 1 ? b : a, u = f === 1 ? a : b;
    const lines = sc.math!.join(" | ");
    assert.ok(lines.includes(`${c} × ${c} = ${c * c}`) && lines.includes(`${k} × ${k} = ${k * k}`), `${s.id}: both squares`);
    assert.ok(lines.includes(`${c * c} − ${k * k} = ${u * u}`), `${s.id}: the squares are subtracted`);
    assert.ok(lines.includes(`√${u * u} = ${u}`) && lines.includes(`${u} cm`), `${s.id}: the root, with its unit`);
  }
  const sq = m.strategies.find((x) => x.id === "squares_on_sides")!;
  for (const want of ["hypotenuse", "shorter side"]) assert.ok(sq.screens.some((sc) => sc.instance && caseOf(sc.instance) === want && workedProblems(sc).length === 0 && (sc.widget as { kind?: string } | undefined)?.kind === "squares"), `squares on the sides works the ${want} on a picture of the squares`);
});

test("the help for any shorter-side or hypotenuse question: child-readable steps, every sum true, ending on the answer", () => {
  for (const p of pool("ahpyth").items) {
    for (const [i, name] of helpMethods(p.id).entries()) {
      const steps = stepsHelp(p.id, i)!;
      assert.ok(steps.length >= 3, `${p.id} ${name}`);
      for (const s of steps) {
        assert.ok(/^(First|Next|Last): [a-z]/.test(s.next) && s.next.length < 200, `${p.id} ${name}: "${s.next}" says what to do in words`);
        assert.deepEqual(falseClaims(s.shown), [], `${p.id} ${name}: ${s.shown}`);
        if (s.ask) assert.deepEqual(falseClaims(`${s.ask.lead} ${s.ask.value}`), [], `${p.id}: ${s.ask.lead} ${s.ask.value}`);
      }
      assert.ok(new RegExp(`(^|[^\\d])${p.answer}([^\\d]|$)`).test(steps.at(-1)!.shown), `${p.id} ${name} ends on ${p.answer}`);
      if (caseOf(p.id) === "shorter side" && name === "Squares and a square root") assert.ok(steps.some((s) => / − /.test(s.shown)), `${p.id}: the squares are subtracted`);
    }
  }
});

for (const board of ["cbse", "tn"] as const) {
  test(`Grade 8 ${board}: a shorter-side lesson is shown before a follow-up asks for a shorter side; the delayed check asks one`, () => {
    useReviewFixture({ items: questions.map((q) => q.id), releasedAt: "2020-01-01T00:00:00Z", all: true });
    try {
      const m = moduleFor(SKILL)!;
      const d = new Driver(`pyth-shorter-${board}`, Date.parse("2026-11-06T09:00:00Z"));
      d.enrol(8, "2026-27", boardFor(board, 8)!);
      let n = 0;
      const states = d.work(SKILL, (q, ph) => (n++ < 2 ? wrong(q) : right(q, ph)), { max: 80 });
      d.newSession(9);
      states.push(...d.work(SKILL, right, { max: 80 }));
      const taughtAt = states.findIndex((ms) => ms.phase === "chapter" && !!ms.strategy && methodCompatibility(m, ms.strategy, "gen:ahpyth:14,48,1").status === "covered");
      const askedAt = states.findIndex((ms) => FOLLOW_UP.has(ms.phase) && !!ms.question && caseOf(ms.question) === "shorter side");
      assert.ok(taughtAt >= 0, `a shorter-side lesson was shown (${states.map((s) => s.phase).join(" ")})`);
      assert.ok(askedAt > taughtAt, `the first shorter-side follow-up (${askedAt}) comes after it (${taughtAt})`);
      const retained = d.state().records.attempts.filter((a) => a.activity === "retention" && caseOf(a.questionId) === "shorter side");
      assert.ok(retained.length >= 1 && retained.every((a) => a.response === question(a.questionId).answer), "the shorter-side delayed check was asked and answered");
    } finally {
      useReviewFixture(null);
    }
  });
}

test("Grade 8 lesson page: a checked shorter-side worked example, a checked hypotenuse example, and shorter-side practice", () => {
  const m = moduleFor(SKILL)!;
  const L = teachingLesson(m, pageCandidates(m), 8);
  assert.ok(L.blocks.some((b) => b.instance && caseOf(b.instance) === "shorter side" && b.worked?.verified));
  assert.ok(L.blocks.some((b) => b.instance && caseOf(b.instance) === "hypotenuse" && b.worked?.verified));
  assert.ok(L.practice.some((id) => caseOf(id) === "shorter side"));
  // each sentence once on the page, numbers aside (as the browser showcase reads it)
  for (const g of [8, 10, null]) {
    const sentences = teachingLesson(m, pageCandidates(m), g).blocks.flatMap((b) => [...b.text, ...(b.worked && b.role !== "worked-example" ? [b.worked.verified ? "Worked example" : "The steps"] : []), ...(b.tip ? [b.tip] : [])]).flatMap((t) => t.match(/[^.?!]+[.?!]/g) ?? [t]).map((t) => t.replace(/\d+/g, "#").trim());
    assert.equal(new Set(sentences).size, sentences.length, `Grade ${g}: no sentence repeated`);
  }
});
