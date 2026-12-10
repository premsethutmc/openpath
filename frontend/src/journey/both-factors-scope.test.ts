// MATH.algebra.quadratics#both_factors, scoped to the auqsplit family: the automatic teaching checks, the three rehearsal
// cases its diagnosis matched, tasks outside its scope, and the rule that a pending revision is never served to a real child.
import assert from "node:assert/strict";
import test from "node:test";
import { moduleFor, question } from "../../../packages/learning/src/content";
import { exposureKey, problemKeyOf, problemOf } from "../../../packages/learning/src/families";
import { teachingMatchesMisconception } from "../../../packages/learning/src/hypotheses";
import { probeReading } from "../../../packages/learning/src/reasoning";
import { familySteps, lessonBlocks, teachingEligibility, teachingLesson } from "../../../packages/learning/src/teaching-contract";
import { strategyScopeProblems, teachingScopeFor } from "../../../packages/learning/src/teaching-presentation";
import { contentEligibility, contentHash, currentRevision, explanationRegistry, internalTopicDemonstration } from "../../../packages/learning/src/explanation-review";
import { rehearse, slipById } from "../../../packages/learning/src/lab/rehearsal";

const SKILL = "MATH.algebra.quadratics", BUG = "only-larger-root", SLIP = "quadraticPlusOnly";
const module = moduleFor(SKILL)!, strategy = module.strategies.find((s) => s.id === "both_factors")!;
/** The three Class 10 rehearsal cases (seed 2026) whose diagnosis found the gap: the original and the learner's answer. */
const TARGETS = [["gen:auqsplit:1,4,3,-8", "8/3"], ["gen:auqsplit:5,-2,6,1", "2/5"], ["gen:auqsplit:4,-5,4,3", "5/4"]] as const;
const withDemo = <T>(on: boolean, run: () => T): T => {
  const before = process.env.OPENPATH_INTERNAL_TOPIC_DEMO;
  if (on) process.env.OPENPATH_INTERNAL_TOPIC_DEMO = "1"; else delete process.env.OPENPATH_INTERNAL_TOPIC_DEMO;
  try { return run(); } finally { if (before === undefined) delete process.env.OPENPATH_INTERNAL_TOPIC_DEMO; else process.env.OPENPATH_INTERNAL_TOPIC_DEMO = before; }
};

test("the lesson keeps its original text and questions and declares only the auqsplit family", () => {
  assert.deepEqual(strategy.scope, { family: "auqsplit" });
  assert.deepEqual(strategyScopeProblems(module, strategy), []);
  assert.equal(strategy.requiresEducatorApproval, true);
  assert.deepEqual(strategy.screens, [{
    role: "worked-example", instance: "gen:auqsplit:1,-1,2,-3", title: "Both factors can give a root",
    text: [
      "The equation 2x² − 5x + 3 = 0 factors as (x − 1)(2x − 3) = 0. A product is zero if either factor is zero.",
      "From x − 1 = 0 we get x = 1. From 2x − 3 = 0 we get x = 3/2. Each value makes the original product zero, so give both.",
    ],
  }]);
  assert.equal(strategy.guided, "gen:auqsplit:3,-1,6,7");
  assert.equal(strategy.check, "gen:auqsplit:2,1,2,3");
  // the shown example, the guided question and the check are three different questions with the answers the text states
  assert.equal(new Set([strategy.screens[0].instance!, strategy.guided, strategy.check].map(exposureKey)).size, 3);
  assert.equal(question(strategy.screens[0].instance!).answer, "1,3/2");
  assert.equal(question(strategy.guided).answer, "-7/6,1/3");
  assert.equal(question(strategy.check).answer, "-3/2,-1/2");
});

test("the automatic teaching contract checks the scoped revision: checked, eligible, no violations, a verified worked example", () => {
  assert.deepEqual(teachingEligibility(module, strategy), { eligible: true, checked: true, violations: [], review: "machine-checked" });
  const blocks = lessonBlocks({ ...module, chapter: [], strategies: [strategy] });
  assert.equal(blocks.length, 1);
  assert.deepEqual(blocks[0].violations, []);
  assert.deepEqual(blocks[0].exempt, []);
  assert.equal(blocks[0].worked?.verified, true);
  assert.equal(familySteps(problemOf(strategy.screens[0].instance!)!)?.worked.verified, true);
  // without its declared scope the same text has no machine-checked section, which is why the revision was held
  const { scope: _scope, ...unscoped } = strategy;
  assert.deepEqual(teachingEligibility(module, unscoped), { eligible: false, checked: false, violations: [], review: "not-checked" });
});

test("the registry holds this exact revision as pending, superseding the unscoped one, with no approval", () => {
  const hash = contentHash(SKILL, strategy);
  const current = currentRevision(module, strategy)!;
  assert.equal(current.revision.contentHash, hash);
  assert.equal(current.revision.status, "pending_review");
  assert.equal(current.revision.reviewerRole, "none");
  assert.equal(current.revision.reviewer, undefined);
  assert.equal(current.revision.approvalDigest, undefined);
  assert.deepEqual(current.revision.scope, ["demonstration"]);
  assert.equal(current.revision.supersedes, "sha256:2237f2422431965f776d0b71376415375a82192571af0cc6fbd7fa4739acb6a5");
  const record = explanationRegistry().entries.find((e) => e.id === `${SKILL}#both_factors`)!;
  assert.ok(record.revisions.every((r) => r.status !== "approved"));
});

for (const [original, wrong] of TARGETS) {
  test(`${original}: answering ${wrong} is read as the missing-root mistake and the lesson fits it`, () => {
    assert.equal(problemOf(original)!.family, "auqsplit");
    assert.equal(probeReading(original, BUG, wrong, true).reading, "predicted");
    assert.equal(probeReading(original, BUG, question(original).answer, true).reading, "correct");
    assert.equal(teachingMatchesMisconception(strategy, original, BUG, SKILL, SKILL, true), true);
    assert.equal(teachingScopeFor(module, strategy).accepts(problemOf(original)!), true);
    assert.equal(new Set([original, strategy.guided, strategy.check, strategy.screens[0].instance!].map(exposureKey)).size, 4);
    for (const fresh of [strategy.guided, strategy.check]) assert.equal(probeReading(fresh, BUG, undefined, true).discriminates, true);
  });

  test(`${original}: a real child is never shown the pending lesson and is referred to a person`, () => {
    const { run } = withDemo(false, () => { assert.equal(internalTopicDemonstration(), false); return rehearse(original, slipById(SLIP)); });
    assert.ok(run.rows.every((row) => !row.prompt.startsWith("LESSON both_factors")));
    assert.equal(run.rows.at(-1)!.phase, "escalate");
  });

  test(`${original}: in the internal Node rehearsal the lesson is followed by two fresh unaided checks, then the original`, () => {
    const { run } = withDemo(true, () => rehearse(original, slipById(SLIP)));
    const back = run.rows.findIndex((row) => row.phase === "return");
    assert.ok(back > 0);
    const before = run.rows.slice(0, back);
    const lesson = before.findIndex((row) => row.active === SKILL && row.prompt === "LESSON both_factors");
    assert.ok(lesson > 0);
    assert.equal(before[lesson - 1].right, false);
    assert.deepEqual(before.slice(lesson + 1).map((row) => row.right), [true, true]);
    const keys = before.flatMap((row) => (row.qid ? [problemKeyOf(row.qid)] : []));
    assert.equal(new Set(keys).size, keys.length);
    assert.equal(run.rows[back].qid, original);
    assert.equal(run.rows[back].right, true);
  });
}

test("the pending revision is refused for use in every teaching mode", () => {
  withDemo(false, () => {
    for (const mode of ["demonstration", "supervised-evaluation"] as const) {
      const e = contentEligibility(module, strategy, { competency: SKILL, mode });
      assert.equal(e.eligible, false, mode);
      assert.equal(e.independentlyApproved, false, mode);
      assert.deepEqual(e.failed, ["approved-for-usage"], mode);
      // a general lesson page is held to the same rule
      assert.equal(contentEligibility(module, strategy, { competency: SKILL, mode, usage: "lesson" }).eligible, false, mode);
    }
    // the quadratics lesson page a child opens has no section from the pending revision, whatever questions it is built for
    const page = teachingLesson(module, [strategy.guided, strategy.check, strategy.screens[0].instance!, ...TARGETS.map(([q]) => q)], 10);
    assert.ok(page.blocks.every((b) => b.title !== strategy.screens[0].title && b.instance !== strategy.screens[0].instance));
  });
});

// the same mistake on other tasks: the other quadratic families of this skill, and a family of another skill
for (const outside of ["gen:auqf:2,1,-2", "gen:quad:-8,12", "gen:auqwp:2,60,15,3", "gen:ajzero:3,-5,5,-9"]) {
  test(`${outside} is outside the lesson's scope`, () => {
    const problem = problemOf(outside)!, competency = question(outside).competency;
    assert.notEqual(problem.family, "auqsplit");
    assert.equal(teachingScopeFor(module, strategy).accepts(problem), false);
    assert.equal(teachingMatchesMisconception(strategy, outside, BUG, SKILL, SKILL, true), false);
    assert.equal(teachingMatchesMisconception(strategy, outside, BUG, competency, competency, true), false);
    const { run } = withDemo(true, () => rehearse(outside, slipById(SLIP)));
    assert.ok(run.rows.every((row) => row.prompt !== "LESSON both_factors"));
  });
}
