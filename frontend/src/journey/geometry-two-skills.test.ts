/**
 * Two geometry skills taught inside their existing template modules (G5 / PR #95 finding: a learner reached transfer without
 * being taught or rechecked on the exterior-angle or vertically-opposite misconception):
 *   MATH.geometry.triangle-properties · triangle-properties.exterior-angle@1 (ahext)  → exterior_angle, exterior_via_third
 *   MATH.geometry.angle-pairs         · angle-pairs.opposite@2 (afcross mode 0)       → vertically_opposite, crossed_pencils
 * Text from the TP-GEO-01 / TP-GEO-02 review candidates (feat/math-teaching-content@4e655e73); pending educator review.
 * Synthetic learners only; the engine chooses what to ask and what to teach.
 *
 * The six blocker reproducers of #107 (transfer gate ×2, competency status ×2, post-teaching recheck scope, vertically-opposite
 * retention) were `todo` there; the integration (skill-units@1, same-skill@1, freshness@2, contrast-wording@1) makes them pass.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { moduleFor, question } from "../../../packages/learning/src/content";
import { exposureKey, FAMILIES, pool, problemOf } from "../../../packages/learning/src/families";
import { isMisconceptionSpecific } from "../../../packages/learning/src/explanation-review";
import { reviewStrategy, teachable, unitCheck } from "../../../packages/learning/src/intervention";
import { NEUTRAL_CLAIM } from "../../../packages/learning/src/reasoning";
import { hypotheses } from "../../../packages/learning/src/hypotheses";
import { teacherEvidence } from "../../../packages/learning/src/teacher-evidence";
import { connectedSkill, connectionConfig, strategyConnects } from "../../../packages/learning/src/skill-connections";
import { misconception, learners } from "./learners";
import { runScenario, type Run } from "./scenarios";
import { SliceSession } from "./session";
import { useMachineValidation } from "../../../packages/learning/src/machine-validation";
import { START_CROSS, START_EXT } from "./geometry-journeys";
import { recordedReview } from "./registry-fixtures";

const TRI = "MATH.geometry.triangle-properties", PAIRS = "MATH.geometry.angle-pairs";
const SKILLS = [
  { competency: TRI, skill: "triangle-properties.exterior-angle@1", family: "ahext", start: START_EXT, bugs: ["third-interior", "adjacent-interior", "exterior-as-interior"], first: "exterior_angle", strategies: ["exterior_angle", "exterior_via_third"], widget: "triangle" },
  { competency: PAIRS, skill: "angle-pairs.opposite@2", family: "afcross", start: START_CROSS, bugs: ["opposite-as-linear"], first: "vertically_opposite", strategies: ["vertically_opposite", "crossed_pencils"], widget: "angle" },
] as const;
const at = Date.parse("2026-11-04T09:00:00Z");
const base = (id: string) => id.replace(/:(mc|w)$/, "");
const skillOf = (c: string, id: string) => connectedSkill(connectionConfig(c)!, id);
const registry = () => (JSON.parse(readFileSync(new URL("../../../content/learning/explanation-review.v1.json", import.meta.url), "utf8")).entries as { competency: string; strategy: string; revisions: { status: string }[] }[]);

for (const S of SKILLS) test(`${S.skill}: general skill-scoped teaching exists, is eligible without misconception evidence, and is pending review`, () => {
  const m = moduleFor(S.competency)!, config = connectionConfig(S.competency)!;
  const scoped = m.strategies.filter((s) => s.scope?.subSkill === S.skill);
  assert.deepEqual(scoped.map((s) => s.id), [...S.strategies]);
  for (const s of scoped) {
    assert.equal(isMisconceptionSpecific(s), false, `${s.id} is general teaching, not a misconception fix`);
    assert.ok(teachable(m, s, []), `${s.id} needs no misconception evidence`);
    assert.ok(strategyConnects(config, S.skill, s), `${s.id} connects to ${S.skill}`);
    for (const id of [...s.screens.map((x) => x.instance!), s.guided, s.check]) assert.equal(skillOf(S.competency, id), S.skill, `${s.id}: ${id}`);
    assert.ok(s.screens.every((x) => (x.widget as { type?: string } | undefined)?.type === S.widget), `${s.id}: the existing visuals@2 picture`);
    const recs = registry().filter((r) => r.competency === S.competency && r.strategy === s.id);
    assert.equal(recs.length, 1); recordedReview(S.competency, s.id); // the exact current revision is registered, whatever reviewers decided
  }
  // scope-from-config@1: template strategies whose family maps to a subSkill without parameter constraints
  // also receive scope; blueprint-authored strategies always have scope (set in the blueprint itself)
  const unscoped = m.strategies.filter((s) => !s.scope);
  assert.ok(unscoped.every((s) => s.kind === "prerequisite" || s.kind === "procedural"), "unscoped strategies are prerequisite or template-generated procedural");
  // "Review a supported lesson" on a question of this skill opens this skill's lesson, not the main family's
  const q = pool(S.family).items.map((p) => p.id).find((id) => skillOf(S.competency, id) === S.skill)!;
  assert.equal(reviewStrategy(m, { attempts: [], unresolved: [], pending: [] } as never, q)?.id, S.first);
});

test("missing contrast checks: no misconception fix is published for these skills, because the families declare no contrast evidence", () => {
  // misconception-evidence: the families' modelled conceptual errors carry no `evidence.correctContrasts`, so two matching
  // answers cannot be told apart from a repeated slip or misreading. Only general teaching is added; TP-GEO-01/02's fix_*
  // screens stay unpublished until contrasts are declared (reported as a gap).
  for (const [fam, ids] of [["ahext", ["third-interior", "adjacent-interior", "exterior-as-interior"]], ["afcross", ["opposite-as-linear", "neighbour-equal"]]] as const) {
    const items = pool(fam).items.slice(0, 50);
    for (const id of ids) assert.ok(items.every((p) => p.bugs.filter((b) => b.id === id).every((b) => !b.evidence)), `${fam} ${id}: no contrast declared`);
  }
  for (const c of [TRI, PAIRS]) assert.ok(!moduleFor(c)!.strategies.some((s) => s.addresses), `${c}: no misconception-specific explanation`);
});

/** wrong answer → investigation → teaching → guided → fresh same-skill check → save and reload, through the app's recovery */
for (const S of SKILLS) test(`${S.skill}: a wrong answer leads to this skill's teaching, a fresh question on the same skill, and survives a reload`, () => {
  const original = base(S.start);
  const L = new SliceSession(`geo2-${S.family}`, S.competency, at);
  let taught = false;
  const answer = (id: string) => (!taught ? misconception(id, new Set(S.bugs)) : null) ?? question(id).answer;
  assert.equal(L.submit(original, answer(original), "practice").credit, false, "the misconception's wrong answer");
  const seen = new Set([exposureKey(original)]);
  // one wrong answer is not a diagnosis: the engine asks one more question on the same skill first
  let r = L.recover(original);
  assert.equal(r.phase, "investigate", r.reason);
  assert.equal(skillOf(S.competency, r.question!), S.skill); assert.ok(!seen.has(exposureKey(r.question!)));
  seen.add(exposureKey(r.question!));
  L.submit(r.question!, answer(r.question!), "diagnostic", { context: `investigate:${original}` });
  r = L.recover(original);
  assert.equal(r.phase, "teach", r.reason);
  const lesson = L.next(S.competency, { inRecovery: true });
  assert.equal(lesson.phase, "chapter"); assert.equal(lesson.strategy!.id, S.first, "this skill's general explanation");
  { const rec = recordedReview(S.competency, lesson.strategy!.id); assert.equal(lesson.contentReview?.status, rec.status); assert.equal(lesson.contentReview?.educatorApproved, rec.educatorApproved); }
  L.taught(lesson); taught = true;
  const g = L.next(S.competency, { inRecovery: true });
  assert.equal(g.phase, "guided"); assert.equal(skillOf(S.competency, g.question!), S.skill);
  seen.add(exposureKey(g.question!));
  assert.equal(L.submit(g.question!, answer(g.question!), "guided").credit, true);
  const c = L.next(S.competency, { inRecovery: true });
  assert.equal(c.phase, "check", c.reason);
  assert.equal(skillOf(S.competency, c.question!), S.skill, "the fresh question is on the same skill");
  assert.ok(!seen.has(exposureKey(c.question!)), "and has not been seen");
  // save and reload: the saved records alone (JSON round trip) give the same next step
  const reloaded = new SliceSession(L.learnerId, S.competency, L.now);
  reloaded.events.push(...JSON.parse(JSON.stringify(L.events)));
  Object.assign(reloaded.decisions, JSON.parse(JSON.stringify(L.decisions)));
  reloaded.session = L.session;
  const c2 = reloaded.next(S.competency, { inRecovery: true });
  assert.deepEqual([c2.phase, c2.question, c2.strategy?.id], [c.phase, c.question, c.strategy?.id], "the same fresh question after reload");
  assert.equal(reloaded.submit(c2.question!, answer(c2.question!), "check").credit, true);
});

const flows = new Map<string, Run>();
const flow = (S: (typeof SKILLS)[number], untilTaught: number, bugs: readonly string[] = S.bugs) => {
  const key = `${S.skill}:${untilTaught}:${bugs.join("+")}`;
  if (!flows.has(key)) flows.set(key, runScenario({ id: `geo2-${S.family}-${untilTaught}-${bugs.length}`, category: 2, start: S.start, learner: () => learners.misconception([...bugs], untilTaught), later: [8], expect: {} }));
  return flows.get(key)!;
};
/** the saved records in order: teaching events and answers (the app's own records) */
type Step = { kind: "teach"; strategy: string } | { kind: "attempt"; q: string; activity: string; right: boolean };
const timeline = (r: Run): Step[] => r.f.session.events.flatMap((e): Step[] => {
  const x = e as { record?: string; strategy?: string; questionId?: string; activity?: string; response?: string };
  if (x.record === "teach") return [{ kind: "teach", strategy: x.strategy! }];
  if (x.record === "attempt" && x.questionId!.startsWith("gen:")) return [{ kind: "attempt", q: x.questionId!, activity: x.activity!, right: String(question(x.questionId!).answer) === x.response }];
  return [];
});
const taughtIn = (r: Run) => timeline(r).flatMap((s) => (s.kind === "teach" ? [s.strategy] : []));
/** the first answer on the learner's own (not guided) after the first teaching */
const afterTeaching = (r: Run) => { const t = timeline(r); const i = t.findIndex((s) => s.kind === "teach"); return { before: t.slice(0, i), next: t.slice(i + 1).find((s): s is Extract<Step, { kind: "attempt" }> => s.kind === "attempt" && s.activity !== "guided") }; };

for (const S of SKILLS) test(`${S.skill}: in the app's module flow the misconception is taught with this skill's explanation`, () => {
  assert.deepEqual(taughtIn(flow(S, 1)), [S.first]);
});

test("triangle-properties.exterior-angle@1: a later delayed (retention) question on the same skill is selected", () => {
  const r = flow(SKILLS[0], 1);
  const ret = r.actions.filter((a) => a.activity === "retention").map((a) => a.q);
  assert.ok(ret.some((q) => skillOf(TRI, q) === SKILLS[0].skill), `retention asked: ${ret}`);
});

test("angle-pairs.opposite@2: a later delayed (retention) question on the same skill is selected (from the existing retention partition)", () => {
  const r = flow(SKILLS[1], 1);
  const ret = r.actions.filter((a) => a.activity === "retention").map((a) => a.q);
  assert.ok(ret.some((q) => skillOf(PAIRS, q) === SKILLS[1].skill), `retention asked: ${ret}`);
});

for (const S of SKILLS) test(`${S.skill}: the first question on the learner's own after teaching is a fresh question on the taught skill`, () => {
  const { before, next } = afterTeaching(flow(S, 1));
  assert.ok(next, "a question follows the teaching");
  assert.equal(skillOf(S.competency, next!.q), S.skill, next!.q);
  assert.ok(!before.some((s) => s.kind === "attempt" && exposureKey(s.q) === exposureKey(next!.q)), "fresh");
  assert.equal(next!.right, true);
});

/**
 * Transfer gate (the PR #95 finding). BLOCKED for integration: both need the shared engine (intervention.ts moduleState order of
 * practice → transfer → checks, owned by the integration worker; and the competency evidence status, which reads competency-level
 * answers, not the mapped skills). Reproducer: `runScenario` with START_EXT / START_CROSS and learners.misconception([...], n).
 */
for (const S of SKILLS) test(`${S.skill}: no transfer question while the skill's latest independent answer is wrong and not rechecked`, () => {
  // from the first wrong answer on the skill until the first right answer on it on the learner's own AFTER teaching
  const t = timeline(flow(S, 1));
  const wrongAt = t.findIndex((s) => s.kind === "attempt" && !s.right && skillOf(S.competency, s.q) === S.skill);
  const taughtAt = t.findIndex((s) => s.kind === "teach");
  const okAt = t.findIndex((s, k) => k > taughtAt && s.kind === "attempt" && s.right && s.activity !== "guided" && skillOf(S.competency, s.q) === S.skill);
  assert.ok(wrongAt >= 0 && taughtAt > wrongAt && okAt > taughtAt);
  const served = t.slice(wrongAt + 1, okAt).flatMap((s) => (s.kind === "attempt" && s.activity === "transfer" ? [s.q] : []));
  assert.deepEqual(served, [], "transfer questions served while the skill was weak");
});
for (const S of SKILLS) test(`${S.skill}: a learner who never learns the skill does not reach transfer`, () => {
  // PR #95 G-03 / G-06: the learner makes the first modelled error wherever it applies and never learns
  const r = flow(S, Infinity, [S.bugs[0]]);
  assert.equal(r.f.ended?.phase, "pause", "the skill pauses after its explanations were tried");
  const status = r.f.session.state().evidence(S.competency).status;
  assert.ok(!["transfer", "verified"].includes(status), `competency status ${status}`);
});

test("the shown pictures are the existing renderer's data (exterior angle with vertices; crossing lines labelled θ and ?)", () => {
  const ext = moduleFor(TRI)!.strategies.find((s) => s.id === "exterior_angle")!.screens[0];
  assert.deepEqual(ext.widget, FAMILIES.get("ahext")!.teach!.visual!(problemOf(ext.instance!)!.params));
  const opp = moduleFor(PAIRS)!.strategies.find((s) => s.id === "vertically_opposite")!.screens[0];
  assert.deepEqual(opp.widget, { type: "angle", deg: 128, cross: true, labels: ["128°", "", "?", ""] });
});

/** the run's saved records up to (not including) its first delayed-check answer, as a fresh session at that moment */
function beforeRetention(S: (typeof SKILLS)[number]) {
  const r = flow(S, 1);
  const evs = r.f.session.events;
  const i = evs.findIndex((e) => (e as { record?: string; activity?: string }).record === "attempt" && (e as { activity?: string }).activity === "retention");
  assert.ok(i > 0, "the run reached a delayed check");
  const at = Date.parse((evs[i] as { at: string }).at);
  const L = SliceSession.fromEvents(r.f.session.learnerId, S.competency, evs.slice(0, i), at, (evs[i] as { sessionId: string }).sessionId);
  return L;
}
const wrongFor = (S: (typeof SKILLS)[number], id: string) => misconception(id, new Set(S.bugs)) ?? (id.endsWith(":mc") ? ["A", "B", "C", "D"].find((x) => x !== String(question(id).answer))! : "1");

for (const S of SKILLS) test(`${S.skill}: a delayed pass on the competency's other skills is not retention evidence for the taught skill`, () => {
  // This checks the delayed-check order on this surface's own seven-day schedule, i.e. with the shared engine holding the content
  // as provisional. With machine-validation@1 on, the engine demonstrates the skill itself and the next delayed check is dated from
  // that demonstration (verification@3), so the taught skill's own question comes a week later, not in this visit. "Verified" still
  // needs the taught skill's own delayed answer in both cases (evidence.ts covers()).
  useMachineValidation(false);
  try { otherSkillsAreNotRetention(S); } finally { useMachineValidation(true); }
});
function otherSkillsAreNotRetention(S: (typeof SKILLS)[number]) {
  const L = beforeRetention(S);
  const m = moduleFor(S.competency)!;
  assert.equal(L.state().evidence(S.competency).retention, "due");
  const n = L.next(S.competency);
  assert.equal(n.phase, "retention"); assert.equal(skillOf(S.competency, n.question!), S.skill, `the delayed check starts with the taught skill: ${n.question}`);
  // answer only other skills' delayed questions, all right
  const others = [...m.retention, ...pool(S.family).items.map((p) => p.id), ...m.pools!.flatMap((x) => pool(x.family).items.map((p) => p.id))]
    .filter((id) => skillOf(S.competency, id) !== S.skill && question(id).competency === S.competency).slice(0, 3);
  for (const id of others) L.submit(id, question(id).answer, "retention");
  const ev = L.state().evidence(S.competency);
  assert.notEqual(ev.retention, "passed", `other skills alone: ${others.join(" ")}`);
  assert.ok(!["verified"].includes(ev.status));
  // the taught skill's own delayed question, right: now it can pass
  const own = L.next(S.competency);
  assert.equal(own.phase, "retention"); assert.equal(skillOf(S.competency, own.question!), S.skill);
  L.submit(own.question!, question(own.question!).answer, "retention");
  assert.equal(L.state().evidence(S.competency).retention, "passed");
}

for (const S of SKILLS) test(`${S.skill}: a wrong delayed answer on the taught skill recovers on that skill (a fresh question on it alone)`, () => {
  const L = beforeRetention(S);
  const n = L.next(S.competency);
  assert.equal(skillOf(S.competency, n.question!), S.skill);
  assert.equal(L.submit(n.question!, wrongFor(S, n.question!), "retention").credit, false);
  const rc = L.recover(n.question!);
  assert.equal(rc.phase, "teach"); assert.equal(rc.active, S.competency, rc.reason);
  const seen = new Set(L.state().records.attempts.map((a) => exposureKey(a.questionId)));
  const v = L.next(S.competency, { inRecovery: true });
  assert.ok(v.question, v.reason);
  assert.equal(skillOf(S.competency, v.question!), S.skill, `recovery question ${v.question}`);
  assert.ok(!seen.has(exposureKey(v.question!)), "fresh");
  L.submit(v.question!, question(v.question!).answer, v.activity === "check" ? "check" : "practice");
  const v2 = L.next(S.competency);
  L.submit(v2.question!, question(v2.question!).answer, v2.activity === "check" ? "check" : v2.activity === "retention" ? "retention" : "practice");
  // the failed delayed check stays failed; recovered on the taught skill alone, a new delayed check is planned
  assert.deepEqual(L.state().evidence(S.competency).retentionHistory.map((c) => c.result), ["failed", "pending"]);
});

test("contrast-wording@1: two matching answers without contrast evidence are not told to the learner as what happened", () => {
  for (const S of SKILLS) {
    const original = base(S.start);
    const L = new SliceSession(`geo2-words-${S.family}`, S.competency, at);
    L.submit(original, misconception(original, new Set(S.bugs))!, "practice");
    let r = L.recover(original);
    L.submit(r.question!, misconception(r.question!, new Set(S.bugs)) ?? question(r.question!).answer, "diagnostic", { context: `investigate:${original}` });
    r = L.recover(original);
    assert.equal(r.phase, "teach");
    assert.equal(r.reason, NEUTRAL_CLAIM, r.reason);
    const lesson = L.next(S.competency, { inRecovery: true });
    assert.ok(lesson.reason.startsWith(NEUTRAL_CLAIM), lesson.reason);
    assert.ok(!isMisconceptionSpecific(lesson.strategy!), "general teaching");
    const says = pool(S.family).items.flatMap((p) => p.bugs.map((b) => b.says));
    assert.ok(!says.some((x) => lesson.reason.includes(x) || r.reason.includes(x)), "no modelled error is stated as fact");
    // the educator view still names it, as a possibility
    assert.ok(hypotheses(L.state().selectionRecords).some((x) => x.status === "established"));
    const te = teacherEvidence(S.competency, L.state().records, L.state().evidence(S.competency));
    assert.ok(te.statements.some((x) => x.kind === "hypothesis" && /^Possible misunderstanding \(not a confirmed fact\)/.test(x.text)), JSON.stringify(te.statements.filter((x) => x.kind === "hypothesis")));
  }
});

test("same-skill@1: with no fresh question left on the taught skill there is no check, and the skill is not taken as shown", () => {
  const m = moduleFor(PAIRS)!, st = m.strategies.find((s) => s.id === "vertically_opposite")!;
  const only = st.check;
  const unit = { key: "only", strategies: [st], accepts: (id: string) => exposureKey(id) === exposureKey(only) };
  const L = new SliceSession("geo2-none", PAIRS, at);
  assert.equal(unitCheck(m, unit, L.state().records, st), only);
  L.submit(only, question(only).answer, "check");
  assert.equal(unitCheck(m, unit, L.state().records, st), null);
});
