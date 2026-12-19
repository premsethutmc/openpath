/**
 * Workstream A2: end-to-end content-safety tests (explanation-review@1, misconception-evidence@1) through the integrated components
 * (real grader, records, evidence, adaptive engine, teaching gate and registry; only learner actions scripted).
 *
 * Approvals used here are IN-MEMORY TEST FIXTURES (reviewer "test-fixture-educator", never written to the registry). The tests run on the
 * committed registry with its real approvals undone (registry-fixtures.ts), so they do not depend on which skills have been reviewed;
 * test 0 validates the committed registry itself. Each test restores the registry and the teaching mode.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { moduleFor, question, type Module, type Strategy } from "../../../packages/learning/src/content";
import {
  addressedMisconception, approvalDigest, approvalIntegrity, authorshipSeal, chapterExplanation, contentEligibility, contentHash, explanationBlocklist, explanationId, explanationRegistry, isMisconceptionSpecific, setExplanationRegistry, setTeachingMode, teachingMode, validateRegistry,
  type ExplanationRegistry, type TeachingMode,
} from "../../../packages/learning/src/explanation-review";
import { modules } from "../../../packages/learning/src/content";
import { teachingLesson } from "../../../packages/learning/src/teaching-contract";
import { moduleState, recovery } from "../../../packages/learning/src/intervention";
import { LabRun } from "../../../packages/learning/src/lab/drive";
import { LabChild } from "../../../packages/learning/src/lab/slips";
import { problemKeyOf } from "../../../packages/learning/src/families";
import { rehearse, slipById } from "../../../packages/learning/src/lab/rehearsal";
import { learners, right, wrong } from "./learners";
import { runScenario, SCENARIOS, type Scenario } from "./scenarios";
import { SliceSession } from "./session";
import { withoutApprovals } from "./registry-fixtures";

const COMMITTED = explanationRegistry();
setExplanationRegistry(withoutApprovals(COMMITTED));

const LIN = "gen:lin:2,17,11";
const LINC = question(LIN).competency;
const FIX = "test-fixture-educator";
const sc = (id: string) => SCENARIOS.find((s) => s.id === id)!;
const teaches = (r: ReturnType<typeof runScenario>) => r.f.session.events.filter((e) => (e as { record?: string }).record === "teach") as unknown as { competency: string; strategy: string; at: string }[];
const reviews = (r: ReturnType<typeof runScenario>) => r.f.session.trace.filter((t) => t.component === "explanation-review.contentEligibility").map((t) => ({ ...(t.input as { strategy: string; mode: TeachingMode }), ...(t.output as { eligible: boolean; status: string; educatorApproved: boolean; label: string; misconceptionEvidence: boolean; basis: string }) }));
const strat = (m: Module, id: string) => m.strategies.find((s) => s.id === id)!;
const clone = (): ExplanationRegistry => JSON.parse(JSON.stringify(explanationRegistry()));

/** A registry in which a test-fixture educator approved the CURRENT revision of the given explanations. */
function approved(pick: (m: Module, s: Strategy) => boolean, edit?: (r: ExplanationRegistry) => void): ExplanationRegistry {
  const r = clone();
  r.reviewers = [{ id: FIX, role: "educator", addedAt: "2026-01-01T00:00:00.000Z", addedBy: "content-safety.test.ts (in memory only)", note: "test fixture, never committed" }];
  for (const m of modules)
    for (const s of [...m.strategies, ...(m.chapter.length ? [chapterExplanation(m)] : [])]) {
      if (!pick(m, s)) continue;
      const e = r.entries.find((x) => x.id === explanationId(m.competency, s.id))!;
      const cur = e.revisions.find((x) => x.contentHash === contentHash(m.competency, s))!;
      if (cur.status === "blocked") continue;
      Object.assign(cur, { status: "approved", provenance: { source: "educator", by: FIX, at: "2026-06-01T00:00:00.000Z", note: "fixture" }, reviewerRole: "educator", reviewer: FIX, reviewedAt: "2026-06-01T00:00:00.000Z", knownIssues: [], scope: ["demonstration", "supervised-evaluation"] });
      cur.approvalDigest = approvalDigest(e.id, cur);
    }
  edit?.(r);
  return r;
}
function within<T>(mode: TeachingMode, reg: ExplanationRegistry | null, fn: () => T): T {
  const pm = setTeachingMode(mode), pr = reg ? setExplanationRegistry(reg) : null;
  try { return fn(); } finally { setTeachingMode(pm); if (pr) setExplanationRegistry(pr); }
}
const lin = () => moduleFor(LINC)!;
const allLin = (m: Module) => m.competency === LINC;

test("0 the committed registry covers every explanation and validates independent decisions", () => {
  const reg = COMMITTED;
  assert.deepEqual(validateRegistry(reg, modules), []);
  assert.deepEqual(reg.reviewers.map(r => [r.id, r.role]), [["Claude","ai-reviewer"],["Codex","ai-reviewer"]]);
  // every committed approval is an independent decision: the other AI, or a Claude session that wrote none of the revision
  // (independent-session@1), checked by approvalIntegrity (verified authorship, reviewer session, digest). Inert approvals
  // (authorship unresolved) are kept for audit and grant nothing; they are tested below.
  for (const e of reg.entries) for (const r of e.revisions.filter((x) => x.status === "approved" && !x.authorshipUnresolved)) {
    assert.equal(r.provenance.source, "independent-ai", e.id);
    assert.deepEqual(approvalIntegrity(e, r, reg), [], e.id);
    if (r.reviewer === r.authorship?.author) assert.ok(r.reviewerSession, `${e.id}: a same-AI approval names its independent session`);
  }
  assert.equal(teachingMode(), "demonstration");
  const current = new Set(modules.flatMap((m) => [...m.strategies.map((s) => explanationId(m.competency, s.id)), ...(m.chapter.length ? [explanationId(m.competency, "chapter")] : [])]));
  assert.equal(reg.entries.filter((e) => current.has(e.id)).length, current.size, "every explanation and every concept section");
  // records of retired explanations stay as history (A3 replaced three linear-equations explanations); none of them can be shown
  for (const e of reg.entries.filter((x) => !current.has(x.id))) assert.ok(!moduleFor(e.competency)?.strategies.some((s) => s.id === e.strategy), e.id);
  assert.equal(explanationBlocklist().entries.length, 4, "the four known-invalid revisions are on the blocklist");
});

test("1 an approved explanation is shown when every eligibility condition passes", () => {
  const r = within("supervised-evaluation", approved(allLin), () => runScenario(sc("2a")));
  const t = teaches(r);
  assert.ok(t.length >= 1, "taught");
  const rv = reviews(r);
  assert.ok(rv.length && rv.every((x) => x.eligible && x.educatorApproved && x.status === "approved" && /Approved by an educator/.test(x.label)), JSON.stringify(rv));
});

test("2 a pending explanation is refused in supervised mode (and shown, labelled, in demonstration)", () => {
  const m = lin(), s = strat(m, "two_steps");
  const sup = contentEligibility(m, s, { competency: m.competency, mode: "supervised-evaluation" });
  assert.equal(sup.eligible, false);
  assert.ok(sup.failed.includes("approved-for-usage"), sup.failed.join());
  const demo = contentEligibility(m, s, { competency: m.competency, mode: "demonstration" });
  assert.equal(demo.eligible, true);
  assert.equal(demo.educatorApproved, false);
  assert.match(demo.label, /not been approved by an educator/);
});

test("3 a blocked explanation is refused in every mode, as intervention and on the lesson page, even if 'approved' alongside", () => {
  const m = moduleFor("MATH.number.multiplication-tables")!;
  const old = { ...strat(m, "doubling"), screens: [{ ...strat(m, "doubling").screens[0], text: ["Start from 7 × 2 = 14 and double three times: 28, then 56."] }] };
  const mod = { ...m, strategies: m.strategies.map((s) => (s.id === "doubling" ? old : s)) };
  for (const mode of ["demonstration", "supervised-evaluation"] as const) {
    const e = contentEligibility(mod, old, { competency: m.competency, mode });
    assert.equal(e.status, "blocked", "the earlier, wrong revision is recorded as blocked");
    assert.equal(e.eligible, false);
    assert.ok(e.failed.includes("not-blocked"));
    within(mode, null, () => assert.ok(!teachingLesson(mod, []).blocks.some((b) => b.text.join(" ").includes("double three times")), "not on the lesson page"));
  }
  // every one of the four known-invalid revisions is blocked, and none is the current content
  const blocked = explanationRegistry().entries.flatMap((e) => e.revisions.filter((r) => r.status === "blocked").map((r) => ({ e, r })));
  assert.equal(blocked.length, 4);
  // a blocked revision is never the current content; a strategy retired from its module (replaced by skill-scoped teaching) is not served at all
  for (const { e, r } of blocked) { const mm = moduleFor(e.competency)!; for (const x of mm.strategies) assert.notEqual(contentHash(mm.competency, x), r.contentHash, `${e.id}: no served strategy is the blocked revision`); }
  // relabelling the blocked revision in the registry does not unblock it: the blocklist still refuses it
  const reg = clone();
  Object.assign(reg.entries.find((x) => x.id === explanationId(m.competency, "doubling"))!.revisions.find((r) => r.status === "blocked")!, { status: "pending_review", knownIssues: [] });
  const e2 = contentEligibility(mod, old, { competency: m.competency, mode: "demonstration" }, reg);
  assert.equal(e2.eligible, false);
  assert.ok(e2.failed.includes("not-blocked"), e2.failed.join());
  assert.ok(validateRegistry(reg, modules).some((p) => p.includes("blocklisted revision not recorded as blocked")));
});

test("3b the concept section is gated like an explanation: refused in supervised mode until approved", () => {
  const m = lin();
  within("supervised-evaluation", null, () => {
    assert.equal(contentEligibility(m, chapterExplanation(m), { competency: m.competency, usage: "lesson" }).eligible, false);
    assert.equal(teachingLesson(m, []).blocks.length, 0, "nothing unapproved on the lesson page");
  });
  within("supervised-evaluation", approved(allLin), () => {
    const l = teachingLesson(m, []);
    assert.ok(l.blocks.length > 0);
    assert.equal(l.contentLabel, "Approved by an educator for supervised evaluation.");
  });
  assert.match(teachingLesson(m, []).contentLabel, /^Demonstration/);
});

test("4 modified content is refused when its approval no longer matches the content", () => {
  const reg = approved(allLin);
  const m = lin(), s = strat(m, "two_steps");
  const edited = { ...s, screens: s.screens.map((x, i) => (i === 0 ? { ...x, text: [...x.text, "An extra sentence added after review."] } : x)) };
  const mod = { ...m, strategies: m.strategies.map((x) => (x.id === s.id ? edited : x)) };
  for (const mode of ["demonstration", "supervised-evaluation"] as const) {
    assert.equal(contentEligibility(m, s, { competency: m.competency, mode }, reg).eligible, true, `unchanged: eligible in ${mode}`);
    const e = contentEligibility(mod, edited, { competency: m.competency, mode }, reg);
    assert.equal(e.eligible, false);
    assert.ok(e.failed.includes("revision"), e.failed.join());
    assert.equal(e.educatorApproved, false);
  }
});

test("5 a missing explanation is handled safely (no substitute, structured result)", () => {
  const m = lin();
  for (const [mod, s] of [[m, undefined], [null, strat(m, "two_steps")], [m, { ...strat(m, "two_steps"), id: "not_in_module" }], [m, { ...strat(m, "two_steps"), screens: [] }]] as const) {
    const e = contentEligibility(mod as Module | null, s as Strategy | undefined, { competency: m.competency });
    assert.equal(e.eligible, false);
    assert.deepEqual(e.failed, ["exists"]);
    assert.equal(e.status, "unreviewed");
  }
});

test("6 an explanation for another skill is refused", () => {
  const m = lin(), s = strat(m, "two_steps");
  const e = contentEligibility(m, s, { competency: "MATH.number.integer-add" });
  assert.equal(e.eligible, false);
  assert.ok(e.failed.includes("competency"));
  const reg = clone();
  reg.entries.find((x) => x.id === explanationId(m.competency, s.id))!.competency = "MATH.number.integer-add";
  assert.ok(contentEligibility(m, s, { competency: m.competency }, reg).failed.includes("integrity"), "a record re-pointed at another skill is refused");
});

test("7 an unverified misconception never triggers misconception-specific teaching; an established one does", () => {
  for (const id of ["4a", "4c", "5b", "4f", "2b", "2c", "5a", "5c", "2a", "3h"]) {
    const r = runScenario(sc(id));
    for (const x of reviews(r)) {
      const m = moduleFor(teaches(r)[0]?.competency ?? LINC);
      const s = m?.strategies.find((y) => y.id === x.strategy);
      if (s && isMisconceptionSpecific(s)) assert.ok(x.misconceptionEvidence, `${id}: ${x.strategy} taught without an established misconception (${x.basis})`);
    }
    if (["4a", "4c", "5b"].includes(id)) assert.ok(!teaches(r).some((t) => { const mm = moduleFor(t.competency); const st = mm?.strategies.find((y) => y.id === t.strategy); return !!st && isMisconceptionSpecific(st); }), `${id}: no misconception-specific explanation without evidence`);
  }
  assert.ok(teaches(runScenario(sc("2a"))).some((t) => t.strategy === "fix_finish"), "control: established forgot-divide is taught with its own explanation");
  const m = lin(), s = strat(m, "fix_finish");
  const about = addressedMisconception(s);
  assert.ok(about, "the misconception it is about is read from its content");
  assert.ok(contentEligibility(m, s, { competency: m.competency, misconceptionEvidence: false }).failed.includes("misconception-evidence"));
  assert.ok(contentEligibility(m, s, { competency: m.competency, misconceptionEvidence: ["some-other-misconception"] }).failed.includes("misconception-evidence"), "a different established misconception does not license it");
  assert.equal(contentEligibility(m, s, { competency: m.competency, misconceptionEvidence: [about!] }).eligible, true);
  assert.ok(contentEligibility(m, s, { competency: m.competency, usage: "lesson" }).eligible, "a general lesson page claims no diagnosis");
});

test("8 an approved general explanation is used when no misconception is established", () => {
  const r = within("supervised-evaluation", approved(allLin), () => runScenario(sc("4a")));
  const t = teaches(r);
  assert.ok(t.length >= 1, "taught");
  for (const x of t) assert.ok(!isMisconceptionSpecific(strat(lin(), x.strategy)), `general: ${x.strategy}`);
  assert.ok(reviews(r).every((x) => x.educatorApproved && !x.misconceptionEvidence));
});

test("9 no eligible explanation: a bounded pause, no teaching, no mastery", () => {
  for (const id of ["2a", "4a", "5b"]) {
    const r = within("supervised-evaluation", null, () => runScenario(sc(id)));
    assert.equal(teaches(r).length, 0, `${id}: nothing taught`);
    assert.ok(r.terminated, `${id}: the run ends`);
    assert.equal(r.f.ended?.phase, "pause", `${id}: ${r.f.ended?.phase}`);
    const ev = r.f.session.state().evidence(r.f.session.competency);
    assert.ok(!["independent", "transfer", "verified"].includes(ev.status), `${id}: no mastery (${ev.status})`);
    const pauses = r.f.session.trace.filter((t) => t.component === "intervention.moduleState" && (t.output as { phase: string }).phase === "pause").map((t) => (t.output as { reason: string }).reason);
    assert.ok(pauses.some((p) => /educator-approved explanation|teacher or parent/.test(p)), pauses.join(" | "));
  }
});

test("10 a failed delayed check still requires recovery under the content gate (supervised, nothing approved)", () => {
  within("supervised-evaluation", null, () => {
    const r = runScenario({ id: "cs10", category: 6, start: LIN, learner: () => learners.strong(), expect: {} } as Scenario);
    r.f.later(8);
    assert.equal(r.f.currentPhase, "retention");
    r.f.on({ type: "answer_submitted", value: wrong(r.f.currentQuestion!), timestamp: 0 });
    const st = r.f.session.state(), ev = st.evidence(r.f.session.competency);
    assert.equal(ev.recoveryRequired, true);
    assert.equal(ev.verified, false);
    const ms = moduleState(r.f.session.competency, st.records, ev, r.f.session.now, r.f.session.session, null, st.evidence);
    assert.notEqual(ms.phase, "done");
    assert.ok(ms.phase !== "chapter", "no unapproved teaching");
  });
});

test("11 teaching displayed is not success: only a right answer alone after it counts", () => {
  const r = runScenario(sc("5b"));
  assert.ok(teaches(r).length >= 1, "taught");
  const st = r.f.session.state(), ev = st.evidence(r.f.session.competency);
  assert.ok(!["independent", "transfer", "verified"].includes(ev.status), `never right alone: ${ev.status}`);
  const after = st.records.attempts.filter((a) => a.at > teaches(r)[0].at && a.activity === "check");
  assert.ok(after.length >= 1 && after.every((a) => a.credit === false), "the recheck after teaching was asked and stayed wrong");
});

test("12 a restart preserves evidence, the recovery requirement and the content decision", () => {
  const r = runScenario({ id: "cs12", category: 6, start: LIN, learner: () => learners.strong(), expect: {} } as Scenario);
  r.f.later(8);
  r.f.on({ type: "answer_submitted", value: wrong(r.f.currentQuestion!), timestamp: 0 });
  const s0 = r.f.session, ev0 = s0.state().evidence(s0.competency);
  const restored = SliceSession.fromEvents(s0.learnerId, s0.competency, JSON.parse(JSON.stringify(s0.events)), s0.now, s0.session);
  const ev1 = restored.state().evidence(s0.competency);
  for (const k of ["status", "verified", "recoveryRequired", "independentAt", "retention"] as const) assert.deepEqual(ev1[k], ev0[k], k);
  assert.deepEqual(ev1.retentionHistory, ev0.retentionHistory);
  const st0 = s0.state(), st1 = restored.state();
  const ms0 = moduleState(s0.competency, st0.records, ev0, s0.now, s0.session, null, st0.evidence), ms1 = moduleState(s0.competency, st1.records, ev1, s0.now, s0.session, null, st1.evidence);
  assert.deepEqual([ms1.phase, ms1.question, ms1.strategy?.id ?? null, ms1.contentReview?.status ?? null], [ms0.phase, ms0.question, ms0.strategy?.id ?? null, ms0.contentReview?.status ?? null], "the next step after restart is the same");
});

test("13 demonstration teaching cannot promote content into approved instruction", () => {
  const before = JSON.stringify(explanationRegistry());
  const r = runScenario(sc("2a"));
  assert.ok(teaches(r).length >= 1);
  assert.equal(JSON.stringify(explanationRegistry()), before, "the registry is unchanged by use");
  for (const x of reviews(r)) { assert.equal(x.educatorApproved, false); assert.match(x.label, /^Demonstration/); }
  for (const t of teaches(r)) { const m = moduleFor(t.competency)!; assert.equal(contentEligibility(m, strat(m, t.strategy), { competency: m.competency, mode: "supervised-evaluation", misconceptionEvidence: true }).eligible, false, `${t.strategy} still not usable in supervised evaluation`); }
});

test("14 forged or altered review metadata cannot bypass eligibility", () => {
  const m = lin(), s = strat(m, "two_steps"), id = explanationId(m.competency, s.id), h = contentHash(m.competency, s);
  const rev = (r: ExplanationRegistry) => r.entries.find((x) => x.id === id)!.revisions.find((x) => x.contentHash === h)!;
  const forgeries: [string, (r: ExplanationRegistry) => void][] = [
    ["approved by AI screening", (r) => { const v = rev(r); v.provenance = { ...v.provenance, source: "ai-screening" }; v.approvalDigest = approvalDigest(id, v); }],
    ["approved by an unlisted reviewer", (r) => { const v = rev(r); v.reviewer = "someone-else"; v.provenance.by = "someone-else"; v.approvalDigest = approvalDigest(id, v); }],
    ["reviewer listed without the educator role", (r) => { (r.reviewers[0] as { role: string }).role = "engineer"; }],
    ["digest left from another revision", (r) => { rev(r).approvalDigest = approvalDigest(id, { ...rev(r), contentHash: "sha256:0" }); }],
    ["no digest", (r) => { delete rev(r).approvalDigest; }],
    ["reviewed before the reviewer was authorised", (r) => { const v = rev(r); v.reviewedAt = "2025-01-01T00:00:00.000Z"; v.approvalDigest = approvalDigest(id, v); }],
    ["intervention type altered", (r) => { r.entries.find((x) => x.id === id)!.intervention = "recall"; }],
    ["misconception flag cleared", (r) => { const sm = r.entries.find((x) => x.id === explanationId(m.competency, "fix_finish"))!; sm.misconceptionSpecific = false; }],
    ["addressed misconception altered", (r) => { r.entries.find((x) => x.id === id)!.addresses = "forgot-divide"; }],
    ["supervised scope on a pending revision", (r) => { const v = rev(r); Object.assign(v, { status: "pending_review", reviewer: undefined, reviewerRole: "none", provenance: { source: "registry", by: "x", at: "2026-01-01", note: "" }, approvalDigest: undefined, scope: ["demonstration", "supervised-evaluation"] }); }],
    ["blocked revision relabelled approved without an educator", (r) => { const v = rev(r); Object.assign(v, { status: "approved", reviewerRole: "ai-reviewer", reviewer: undefined, approvalDigest: undefined }); }],
  ];
  for (const [name, forge] of forgeries) {
    const reg = approved(allLin, forge);
    const target = name === "misconception flag cleared" ? strat(m, "fix_finish") : s;
    const e = contentEligibility(m, target, { competency: m.competency, mode: "supervised-evaluation", misconceptionEvidence: true }, reg);
    assert.equal(e.eligible, false, `${name}: refused in supervised evaluation`);
    assert.equal(e.educatorApproved, false, name);
    assert.ok(validateRegistry(reg, modules).length > 0, `${name}: the registry check reports it`);
    // and end to end: the engine teaches nothing from the forged record
    const r = within("supervised-evaluation", reg, () => runScenario(sc("4a")));
    assert.ok(!teaches(r).some((t) => t.strategy === target.id), `${name}: not taught`);
  }
});

for (const mode of ["demonstration", "supervised-evaluation"] as const) test(`Class 10 topic recovery requires the matching educator-approved revision in ${mode}`, () => {
  const simulate = () => rehearse("gen:ansecpt:4,1,0,0", slipById("trigSameConjugate")).run;
  const paused = within(mode, null, simulate);
  assert.equal(paused.rows[1].qid, "gen:ansecpt:3,2,1,3", "first diagnostic on released main");
  assert.ok(!paused.events.some(e => e.record === "attempt" && e.context?.startsWith("topic-check:")));
  const allowed = within(mode, approved((m, s) => m.competency === "MATH.trigonometry.identities" && s.id === "reciprocal_pair"), simulate);
  const lesson = allowed.rows.findIndex(row => row.prompt === "LESSON reciprocal_pair");
  assert.ok(lesson > 0);
  assert.deepEqual(allowed.rows.slice(lesson + 1, lesson + 4).map(row => [row.phase, row.right]),
    [["investigate", true], ["investigate", true], ["return", true]]);
});

test("an independent AI approval is revision-bound and labelled as AI review", () => {
  const m = moduleFor("MATH.trigonometry.identities")!;
  const s = strat(m, "reciprocal_pair");
  const reg = clone();
  const e = reg.entries.find(e => e.id === explanationId(m.competency,s.id))!;
  const v = e.revisions.find(v => v.contentHash === contentHash(m.competency,s))!;
  const date = "2026-12-07T00:00:00.000Z";
  Object.assign(v, { status: "approved", reviewer: "Codex", reviewerRole: "ai-reviewer", reviewedAt: date,
    authorship: { author: "Claude", commit: "a".repeat(40) }, provenance: { source: "independent-ai", by: "Codex", at: date, note: "Synthetic fixture only" },
    scope: ["demonstration", "supervised-evaluation"] });
  delete v.authorshipUnresolved; delete v.authorshipEvidence;
  v.approvalDigest = approvalDigest(e.id,v);
  // a well-formed commit and matching fields are not proof: without lineage evidence the approval is not genuine
  assert.equal(contentEligibility(m,s,{ competency:m.competency,mode:"supervised-evaluation",usage:"lesson" },reg).eligible,false);
  const lineage = { ref: "c".repeat(40), points: [{ at: "b".repeat(40), to: v.contentHash, commits: ["a".repeat(40)] }] };
  v.authorshipEvidence = authorshipSeal(e.id, v.contentHash, "Claude", lineage);
  const read = () => contentEligibility(m,s,{ competency:m.competency,mode:"supervised-evaluation",usage:"lesson" },reg);
  assert.equal(read().independentlyApproved,true);
  assert.equal(read().educatorApproved,false);
  assert.match(read().label,/Codex.*AI review/);
  const run = within("demonstration", reg, () => rehearse("gen:ansecpt:4,1,0,0", slipById("trigSameConjugate")).run);
  const lesson = run.rows.findIndex(row => row.prompt === "LESSON reciprocal_pair");
  assert.ok(lesson > 0);
  assert.deepEqual(run.rows.slice(lesson + 1, lesson + 4).map(row => [row.phase, row.right]),
    [["investigate", true], ["investigate", true], ["return", true]]);
  v.authorship!.author = "Codex";
  v.approvalDigest = approvalDigest(e.id,v);
  assert.equal(read().eligible,false);
  v.authorshipEvidence = authorshipSeal(e.id, v.contentHash, "Codex", lineage);
  assert.equal(read().eligible,false, "Codex may not approve its own revision, even with verified authorship");
});

test("an already-tried topic revision takes the same first live action as a missing revision", () => {
  const original = "gen:ansecpt:4,1,0,0";
  const skill = question(original).competency;
  const simulate = () => {
    const run = new LabRun("prior-topic", new LabChild([], { kind: "immediate" }), { grade: 10, board: "tn" });
    run.teach(skill, "reciprocal_pair", "earlier visit");
    run.answer(original, "original", "year", "attempt", null, { response: "4" });
    run.recover(original);
    return run.rows.map(r => [r.phase, r.qid ?? r.prompt, r.right]);
  };
  const plain = within("demonstration", null, simulate);
  const tried = within("demonstration", approved((m, s) => m.competency === skill && s.id === "reciprocal_pair"), simulate);
  assert.deepEqual(tried, plain);
  assert.equal(tried[2][1], "gen:ansecpt:3,2,1,3");
});

const SWAPPED = "MATH.trigonometry.ratios";
const SWAPPED_STRATEGY = "label_legs_from_theta";

function swappedLegRevision(reg: ExplanationRegistry) {
  const e = reg.entries.find(x => x.id === explanationId(SWAPPED, SWAPPED_STRATEGY))!;
  const v = e.revisions.find(x => x.contentHash === contentHash(SWAPPED, strat(moduleFor(SWAPPED)!, SWAPPED_STRATEGY)))!;
  return { e, v };
}

/** Synthetic independent review in memory only; never changes the committed registry. */
function swappedLegApproval() {
  const reg = clone(), { e, v } = swappedLegRevision(reg);
  const at = "2026-12-19T12:00:00Z";
  Object.assign(v, {
    status: "approved", reviewer: "Claude", reviewerRole: "ai-reviewer", reviewedAt: at,
    provenance: { source: "independent-ai", by: "Claude", at, note: "In-memory fixture", ref: v.authorship!.commit },
    scope: ["demonstration", "supervised-evaluation"],
  });
  v.approvalDigest = approvalDigest(e.id, v);
  assert.deepEqual(approvalIntegrity(e, v, reg), []);
  return reg;
}

test("swapped-leg attribution is corrected without carrying over the former approval", () => {
  const reg = explanationRegistry(), { e, v } = swappedLegRevision(reg);
  assert.equal(v.authorship?.commit, "c93605c8603cfe8b51be70a83df885948cc5cf9f");
  assert.ok(v.authorshipHistory?.some(h => h.commit === "903bf620645a744e0782afc974b08e3be83eb476"));
  if (v.status === "approved") {
    assert.deepEqual(approvalIntegrity(e, v, reg), []);
    assert.notEqual(v.reviewedAt, "2026-12-06T06:52:50Z");
  } else {
    assert.equal(v.status, "pending_review");
    assert.equal(v.approvalDigest, undefined);
    const { run } = rehearse("gen:anratio:2,6,7,0", slipById("trigSwapLegs"));
    assert.equal(run.rows.findIndex(r => r.prompt === "LESSON label_legs_from_theta"), -1);
  }
});

test("with a synthetic independent approval the swapped-leg lesson verifies two fresh tangent problems", () => {
  const original = "gen:anratio:2,6,7,0";
  const { run } = within("demonstration", swappedLegApproval(), () => rehearse(original, slipById("trigSwapLegs")));
  const taught = run.rows.findIndex(r => r.prompt === "LESSON label_legs_from_theta");
  assert.ok(taught > 0);
  const checks = run.rows.slice(taught + 1, taught + 3);
  assert.ok(checks.every(r => r.phase === "investigate" && r.right && !r.hints && r.qid?.startsWith("gen:anratio:2,")));
  assert.equal(new Set(checks.map(r => problemKeyOf(r.qid!))).size, 2);
  assert.equal(run.rows[taught + 3].qid, original);
  assert.equal(run.rows[taught + 3].right, true);
});

test("topic lesson delivery reconstructs the confirmed finding for this original", () => {
  const original = "gen:ansecpt:4,1,0,0";
  const competency = question(original).competency;
  within("supervised-evaluation", approved((m, s) => m.competency === competency && s.id === "reciprocal_pair"), () => {
    const { run } = rehearse(original, slipById("trigSameConjugate"), 1);
    const { records, evidence } = run.state();
    const selection = recovery(original, records, evidence, run.now, run.session);
    assert.equal(selection.phase, "teach");
    const finding = selection.established!;
    assert.equal(finding.topicQuestion, original);
    const deliver = (source: typeof records, claim = finding) =>
      moduleState(competency, source, evidence(competency), run.now, run.session, claim);
    const delivered = deliver(records);
    assert.equal(delivered.strategy?.id, "reciprocal_pair");
    assert.equal(delivered.contentReview?.eligible, true);
    const [first, probe] = records.attempts;
    assert.equal(records.attempts.length, 2);
    for (const invalid of [
      { ...probe, response: "?" },
      { ...probe, context: "topic-check:some-other-question" },
      { ...probe, questionId: original, response: first.response },
      { ...probe, hints: 1 },
    ]) {
      assert.equal(deliver({ ...records, attempts: [first, invalid] }).phase, "pause");
    }
    assert.equal(deliver({ ...records, attempts: [first, { ...probe, at: first.at, context: "practice" }, probe] }).phase, "pause");
    assert.equal(deliver(records, { ...finding, id: "opposite-adjacent-swapped" }).phase, "pause");
  });
});
