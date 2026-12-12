/**
 * review-status-policy (follow-up to #529): an independent AI decision is not a positive approval.
 *
 * Only `approved` needs passing teaching checks. A `revision_required` or `demo_only` finding on a revision whose automatic
 * checks are incomplete (not-checked, worked-unverified) keeps the use its status allows (demonstration only); a revision
 * whose checks CONFIRM wrong mathematics (claim-false, result-mismatch) is refused everywhere and must be blocked.
 *
 * Real-content fixtures: MATH.algebra.quadratics#both_factors and #requested_quantity exactly as at the audited revision
 * 55ddba1 (fixtures/quadratics-55ddba1.json), with their registered hashes. Every review decision below is an IN-MEMORY
 * fixture: the committed registry is never written, and each test restores the registry, the mode and the environment.
 */
import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import fixture from "./fixtures/quadratics-55ddba1.json";
import { moduleFor, modules, question, type Module, type Strategy } from "../../../packages/learning/src/content";
import {
  authorshipSeal,
  addressedMisconception, approvalDigest, chapterExplanation, confirmedUnsafe, contentEligibility, contentHash, explanationBlocklist, explanationId, explanationRegistry,
  isMisconceptionSpecific, setExplanationRegistry, setTeachingMode, validateRegistry,
  type ExplanationRegistry, type ExplanationRevision, type ReviewStatus, type TeachingMode,
} from "../../../packages/learning/src/explanation-review";
import { teachingEligibility, teachingLesson } from "../../../packages/learning/src/teaching-contract";
import { failsChecks, recovery, teachable } from "../../../packages/learning/src/intervention";
import { FAMILIES, problemKeyOf } from "../../../packages/learning/src/families";
import { rehearse, slipById } from "../../../packages/learning/src/lab/rehearsal";
import { LabRun } from "../../../packages/learning/src/lab/drive";

const Q = fixture.competency;
const AT = "2026-12-11T12:00:00.000Z";
const clone = (): ExplanationRegistry => JSON.parse(JSON.stringify(explanationRegistry()));
const committedModule = () => moduleFor(Q)!;
/** The quadratics module with the two audited revisions in place (identical to main today; kept apart so a later content
 *  revision does not move these status-policy tests). */
const fxStrategies = fixture.strategies.map((f) => f.strategy as unknown as Strategy);
const fxModule = (): Module => { const m = committedModule(); return { ...m, strategies: m.strategies.map((s) => fxStrategies.find((x) => x.id === s.id) ?? s) }; };
const fx = (id: string) => fxStrategies.find((s) => s.id === id)!;
const fxRow = (id: string) => fixture.strategies.find((f) => f.strategy.id === id)!;

interface Decision { status: ReviewStatus; reviewer?: string; author?: "Claude" | "Codex"; commit?: string; scope?: TeachingMode[]; digest?: "valid" | "forged" }
/** A registry in which the revision `hash` of `id` carries an independent-AI decision (in memory only). */
function decided(id: string, hash: string, d: Decision, base: ExplanationRegistry = clone()): ExplanationRegistry {
  const e = base.entries.find((x) => x.id === id)!;
  let rev = e.revisions.find((r) => r.contentHash === hash);
  if (!rev) e.revisions.push((rev = { contentHash: hash } as ExplanationRevision));
  const reviewer = d.reviewer ?? "Claude", approved = d.status === "approved";
  // a fixture decision replaces any committed one on this revision (independent-session@1 fields included)
  for (const k of ["reviewerSession", "contributors", "authorshipUnresolved"] as const) delete (rev as Partial<ExplanationRevision>)[k];
  Object.assign(rev, {
    status: d.status, reviewerRole: "ai-reviewer", reviewer, reviewedAt: AT,
    authorship: { author: d.author ?? "Codex", commit: d.commit ?? fixture.strategies[0].authorCommit },
    provenance: { source: "independent-ai", by: reviewer, at: AT, note: "in-memory fixture (review-status-policy.test.ts); no decision is recorded", ref: d.commit ?? fixture.strategies[0].authorCommit },
    knownIssues: approved ? [] : ["fixture finding"], scope: d.scope ?? (approved ? ["demonstration", "supervised-evaluation"] : ["demonstration"]),
  } satisfies Partial<ExplanationRevision>);
  // verified-authorship@1 (#532): an approval carries the lineage seal of the revision (here a one-commit lineage of the fixture commit)
  const commit = d.commit ?? fixture.strategies[0].authorCommit;
  rev.authorshipEvidence = authorshipSeal(id, hash, d.author ?? "Codex", { ref: commit, points: [{ at: commit, to: hash, commits: [commit] }] });
  rev.approvalDigest = approved ? (d.digest === "forged" ? `sha256:${"0".repeat(64)}` : approvalDigest(id, rev)) : undefined;
  return base;
}
const fxDecided = (id: string, d: Decision, base?: ExplanationRegistry) => decided(explanationId(Q, id), fxRow(id).contentHash, d, base);

/** Run with the given mode, registry and internal-demonstration flag; restore all three after. */
function within<T>(o: { mode?: TeachingMode; reg?: ExplanationRegistry; internal?: boolean }, fn: () => T): T {
  const pm = setTeachingMode(o.mode ?? "demonstration"), pr = o.reg ? setExplanationRegistry(o.reg) : null;
  const pe = process.env.OPENPATH_INTERNAL_TOPIC_DEMO;
  if (o.internal) process.env.OPENPATH_INTERNAL_TOPIC_DEMO = "1"; else delete process.env.OPENPATH_INTERNAL_TOPIC_DEMO;
  try { return fn(); } finally {
    setTeachingMode(pm); if (pr) setExplanationRegistry(pr);
    if (pe === undefined) delete process.env.OPENPATH_INTERNAL_TOPIC_DEMO; else process.env.OPENPATH_INTERNAL_TOPIC_DEMO = pe;
  }
}
const elig = (m: Module, s: Strategy, usage: "lesson" | "intervention", mode: TeachingMode = "demonstration", ev?: readonly string[]) =>
  contentEligibility(m, s, { competency: m.competency, usage, mode, ...(ev ? { misconceptionEvidence: ev } : {}) });
/** The integrity rule before this change, for the baseline comparison: every independent-AI decision needed passing checks. */
const oldRuleRefuses = (rev: ExplanationRevision, m: Module, s: Strategy) => rev.provenance.source === "independent-ai" && !teachingEligibility(m, s).eligible;

let savedEnv: string | undefined;
before(() => { savedEnv = process.env.OPENPATH_INTERNAL_TOPIC_DEMO; });
after(() => { if (savedEnv === undefined) delete process.env.OPENPATH_INTERNAL_TOPIC_DEMO; else process.env.OPENPATH_INTERNAL_TOPIC_DEMO = savedEnv; });

// ------------------------------------------------------------------ fixtures and committed state

test("the audited fixtures keep their original content and hashes, and their checks are incomplete, not failing", () => {
  assert.equal(fixture.auditedRevision, "55ddba1cc02f94e945550fb3c538851d3251d7d5");
  for (const f of fixture.strategies) {
    const s = f.strategy as unknown as Strategy;
    assert.equal(contentHash(Q, s), f.contentHash, `${s.id}: hash of the audited content`);
    const t = teachingEligibility(fxModule(), s);
    assert.deepEqual([t.checked, t.eligible, t.review, t.violations], [false, false, "not-checked", []], `${s.id}: incomplete automatic verification`);
    assert.deepEqual(confirmedUnsafe(fxModule(), s), [], `${s.id}: nothing confirmed unsafe`);
    assert.equal(failsChecks(fxModule(), s), false, `${s.id}: the intervention gate does not refuse unchecked content`);
  }
});

test("committed independent non-approvals (#541) are valid findings on content the checks do not confirm wrong; the fixtures stay pending", () => {
  const reg = explanationRegistry();
  assert.deepEqual(validateRegistry(reg, modules), []);
  // every committed non-approval on a current revision: the guard would refuse it if its content were confirmed wrong
  for (const e of reg.entries) for (const r of e.revisions) {
    if (r.provenance.source !== "independent-ai" || r.status === "approved") continue;
    const m = moduleFor(e.competency), s = m?.strategies.find((x) => x.id === e.strategy);
    if (!m || !s || contentHash(m.competency, s) !== r.contentHash) continue;
    assert.deepEqual(confirmedUnsafe(m, s), [], `${e.id}: a ${r.status} decision on content the checks confirm wrong must be blocked`);
  }
  for (const f of fixture.strategies) {
    const r = reg.entries.find((e) => e.id === explanationId(Q, f.strategy.id))!.revisions.find((x) => x.contentHash === f.contentHash)!;
    assert.deepEqual([r.status, r.provenance.source, r.authorship], ["pending_review", "registry", { author: "Codex", commit: f.authorCommit }]);
  }
});

test("committed content has no confirmed false claim or result mismatch (the guard excludes nothing that ships)", () => {
  const unsafe = modules.flatMap((m) => [...m.strategies, ...(m.chapter.length ? [chapterExplanation(m)] : [])].flatMap((s) => confirmedUnsafe(m, s).map((v) => `${m.competency}#${s.id}: ${v}`)));
  assert.deepEqual(unsafe, []);
});

// ------------------------------------------------------------------ status policy on the real fixtures

for (const id of ["both_factors", "requested_quantity"]) {
  test(`${id}: pending_review and an independent revision_required/demo_only finding are treated alike in every mode and usage`, () => {
    const m = fxModule(), s = fx(id);
    for (const internal of [false, true])
      for (const mode of ["demonstration", "supervised-evaluation"] as const)
        for (const usage of ["lesson", "intervention"] as const) {
          const pending = within({ mode, internal }, () => elig(m, s, usage, mode));
          for (const status of ["revision_required", "demo_only"] as const) {
            const reg = fxDecided(id, { status });
            const got = within({ mode, internal, reg }, () => elig(m, s, usage, mode));
            const rev = reg.entries.find((e) => e.id === explanationId(Q, id))!.revisions.find((r) => r.contentHash === fxRow(id).contentHash)!;
            assert.ok(oldRuleRefuses(rev, m, s), "baseline: the old rule refused this decision on integrity");
            assert.ok(!got.failed.includes("integrity"), `${status} ${mode} ${usage}: ${got.checks.find((c) => c.check === "integrity")!.detail}`);
            assert.deepEqual(got.failed, pending.failed, `${status} ${mode} ${usage} internal=${internal}: same checks fail as pending_review`);
            assert.equal(got.eligible, pending.eligible);
            assert.equal(got.status, status);
            assert.equal(got.independentlyApproved, false); assert.equal(got.educatorApproved, false);
            if (got.eligible) assert.equal(got.label, "Demonstration: this explanation has not been approved by an educator.");
            if (mode === "supervised-evaluation") assert.equal(got.eligible, false, "never in supervised evaluation");
          }
          if (mode === "demonstration" && internal) assert.equal(pending.eligible, true, "the internal demonstration shows these lessons");
        }
  });
}

test("failed AI approval: an independent approval of content whose checks are incomplete stays refused everywhere", () => {
  const m = fxModule();
  for (const id of ["both_factors", "requested_quantity"]) {
    const reg = fxDecided(id, { status: "approved" });
    for (const mode of ["demonstration", "supervised-evaluation"] as const)
      for (const usage of ["lesson", "intervention"] as const) {
        const e = within({ mode, internal: true, reg }, () => elig(m, fx(id), usage, mode));
        assert.equal(e.eligible, false); assert.equal(e.independentlyApproved, false);
        assert.match(e.checks.find((c) => c.check === "integrity")!.detail, /automatic teaching checks failed/);
      }
  }
});

test("forged approved revisions are refused: wrong digest, self-review, unauthorised reviewer, educator role without provenance", () => {
  // a revision whose checks pass, so only the forgery can refuse it
  const lin = moduleFor("MATH.algebra.linear-equations")!, s = lin.strategies.find((x) => x.id === "balance")!;
  const id = explanationId(lin.competency, s.id), h = contentHash(lin.competency, s);
  assert.equal(teachingEligibility(lin, s).eligible, true);
  const genuine = decided(id, h, { status: "approved", author: "Codex", reviewer: "Claude" });
  assert.equal(within({ reg: genuine }, () => elig(lin, s, "lesson")).independentlyApproved, true, "positive control");
  const forged: [string, ExplanationRegistry][] = [
    ["forged digest", decided(id, h, { status: "approved", digest: "forged" })],
    ["self-review", decided(id, h, { status: "approved", author: "Claude", reviewer: "Claude" })],
    ["unauthorised reviewer", decided(id, h, { status: "approved", reviewer: "Mallory", author: "Codex" })],
    ["bad commit", decided(id, h, { status: "approved", commit: "abc" })],
  ];
  const edu = decided(id, h, { status: "approved" });
  Object.assign(edu.entries.find((e) => e.id === id)!.revisions.find((r) => r.contentHash === h)!, { reviewerRole: "educator" });
  forged.push(["ai provenance with educator role", edu]);
  for (const [what, reg] of forged)
    for (const mode of ["demonstration", "supervised-evaluation"] as const) {
      const e = within({ mode, reg }, () => elig(lin, s, "lesson", mode));
      assert.equal(e.independentlyApproved, false, what);
      assert.ok(e.failed.includes("integrity"), `${what} ${mode}: ${e.failed.join()}`);
      assert.ok(validateRegistry(reg, modules).length > 0, `${what}: the registry check reports it`);
    }
});

test("an unauthorised or self-reviewing non-approval grants nothing beyond pending_review", () => {
  const m = fxModule(), s = fx("requested_quantity");
  for (const d of [{ reviewer: "Mallory" }, { reviewer: "Codex", author: "Codex" as const }]) {
    const reg = fxDecided("requested_quantity", { status: "revision_required", ...d });
    for (const mode of ["demonstration", "supervised-evaluation"] as const) {
      const pending = within({ mode, internal: true }, () => elig(m, s, "lesson", mode));
      const e = within({ mode, internal: true, reg }, () => elig(m, s, "lesson", mode));
      assert.equal(e.eligible, pending.eligible); assert.equal(e.independentlyApproved, false); assert.equal(e.educatorApproved, false);
    }
  }
});

test("blocked: an independent block, a blocklisted hash and restored blocked content are refused whatever the status says", () => {
  const m = fxModule(), s = fx("both_factors");
  const blockedReg = fxDecided("both_factors", { status: "blocked" });
  for (const mode of ["demonstration", "supervised-evaluation"] as const) for (const usage of ["lesson", "intervention"] as const) {
    const e = within({ mode, internal: true, reg: blockedReg }, () => elig(m, s, usage, mode));
    assert.equal(e.eligible, false); assert.ok(e.failed.includes("not-blocked"));
  }
  // restored blocked content (a real blocklisted revision), relabelled as an independent revision_required: the blocklist refuses it
  const mt = moduleFor("MATH.number.multiplication-tables")!, d = mt.strategies.find((x) => x.id === "doubling")!;
  const old = { ...d, screens: [{ ...d.screens[0], text: ["Start from 7 × 2 = 14 and double three times: 28, then 56."] }] };
  const mod = { ...mt, strategies: mt.strategies.map((x) => (x.id === "doubling" ? old : x)) };
  const hash = contentHash(mt.competency, old), did = explanationId(mt.competency, "doubling");
  assert.ok(explanationBlocklist().entries.some((b) => b.id === did && b.contentHash === hash), "the restored content is blocklisted");
  for (const status of ["revision_required", "demo_only", "approved"] as const) {
    const reg = decided(did, hash, { status, author: "Codex" });
    for (const mode of ["demonstration", "supervised-evaluation"] as const) {
      const e = within({ mode, internal: true, reg }, () => elig(mod, old, "lesson", mode));
      assert.equal(e.eligible, false); assert.ok(e.failed.includes("not-blocked"), `${status} ${mode}`);
      within({ mode, internal: true, reg }, () => assert.ok(!teachingLesson(mod, []).blocks.some((b) => b.text.join(" ").includes("double three times"))));
    }
  }
});

test("a checked-failing scoped strategy with a revision_required finding is never an intervention and never approved", () => {
  const m = moduleFor("MATH.number.addition-regroup")!, s = m.strategies.find((x) => x.id === "worked_steps")!;
  const t = teachingEligibility(m, s);
  assert.ok(s.scope && t.checked && !t.eligible && confirmedUnsafe(m, s).length === 0, t.violations.join());
  const id = explanationId(m.competency, s.id), h = contentHash(m.competency, s);
  const rr = decided(id, h, { status: "revision_required", author: "Codex" });
  within({ reg: rr }, () => {
    assert.equal(failsChecks(m, s), true);
    assert.equal(teachable(m, s, []), false, "the intervention gate refuses it");
    const pending = within({}, () => elig(m, s, "lesson"));
    assert.deepEqual(elig(m, s, "lesson").failed, pending.failed, "lesson page: as pending_review");
    assert.equal(elig(m, s, "lesson", "supervised-evaluation").eligible, false);
  });
  const ap = decided(id, h, { status: "approved", author: "Codex" });
  assert.equal(within({ reg: ap }, () => elig(m, s, "lesson")).eligible, false, "an approval of it fails integrity");
});

/** linear-equations#balance with its worked example's own family made to state a false claim or a wrong result (in memory). */
function wrongMaths(kind: "claim-false" | "result-mismatch") {
  const lin = moduleFor("MATH.algebra.linear-equations")!, base = lin.strategies.find((x) => x.id === "balance")!;
  const s = { ...base, title: `${base.title} (${kind} fixture)` }; // a distinct revision (and a fresh check cache entry)
  const m = { ...lin, strategies: lin.strategies.map((x) => (x.id === "balance" ? s : x)) };
  const fam = FAMILIES.get("lin")!, teach = fam.teach!, real = teach.instance!;
  teach.instance = ((params: never) => {
    const i = real(params);
    return kind === "claim-false"
      ? { ...i, worked: { ...i.worked, steps: i.worked.steps.map((st) => (st.claims ? { ...st, claims: st.claims.map((c) => ({ ...c, value: c.value + 1 })) } : st)) } }
      : { ...i, worked: { ...i.worked, result: (i.worked.result as number) + 1 } };
  }) as typeof real;
  return { m, s, restore: () => { teach.instance = real; } };
}

for (const kind of ["claim-false", "result-mismatch"] as const)
  test(`wrong mathematics (${kind}) confirmed by the checks is refused even as revision_required or demo_only (it must be blocked)`, () => {
    const { m, s, restore } = wrongMaths(kind);
    try {
      assert.ok(confirmedUnsafe(m, s).some((v) => v.endsWith(kind)), teachingEligibility(m, s).violations.join());
      const id = explanationId(m.competency, s.id), h = contentHash(m.competency, s);
      for (const status of ["revision_required", "demo_only", "approved"] as const) {
        const reg = decided(id, h, { status, author: "Codex" });
        for (const mode of ["demonstration", "supervised-evaluation"] as const) for (const internal of [false, true]) {
          const e = within({ mode, internal, reg }, () => elig(m, s, "lesson", mode));
          assert.equal(e.eligible, false, `${status} ${mode}`);
          assert.ok(e.failed.includes("integrity"));
          if (status !== "approved") assert.match(e.checks.find((c) => c.check === "integrity")!.detail, /confirm unsafe content .*block this revision/);
          within({ mode, internal, reg }, () => {
            assert.equal(teachable(m, s, []), false);
            assert.ok(!teachingLesson(m, []).blocks.some((b) => b.title === s.screens[0].title), "not on the lesson page");
          });
        }
      }
    } finally { restore(); }
  });

test("supervised evaluation: a non-approved decision never carries that scope, and is never shown there", () => {
  const m = fxModule(), s = fx("both_factors");
  const scoped = fxDecided("both_factors", { status: "revision_required", scope: ["demonstration", "supervised-evaluation"] });
  const e = within({ mode: "supervised-evaluation", internal: true, reg: scoped }, () => elig(m, s, "lesson", "supervised-evaluation"));
  assert.equal(e.eligible, false);
  assert.match(e.checks.find((c) => c.check === "integrity")!.detail, /only an approved revision may be used in supervised evaluation/);
  assert.ok(validateRegistry(scoped, modules).some((p) => p.includes("only an approved revision")));
  const plain = fxDecided("both_factors", { status: "revision_required" });
  assert.equal(within({ mode: "supervised-evaluation", internal: true, reg: plain }, () => elig(m, s, "lesson", "supervised-evaluation")).eligible, false);
});

test("a stale hash: a decision on the audited revision does not apply once the content changes", () => {
  const m = fxModule(), s0 = fx("requested_quantity");
  const s = { ...s0, screens: s0.screens.map((sc, i) => (i ? sc : { ...sc, text: [...sc.text, "An edited sentence."] })) };
  const mod = { ...m, strategies: m.strategies.map((x) => (x.id === s.id ? s : x)) };
  assert.notEqual(contentHash(Q, s), fxRow("requested_quantity").contentHash);
  for (const status of ["revision_required", "approved"] as const) {
    const reg = fxDecided("requested_quantity", { status });
    const e = within({ internal: true, reg }, () => elig(mod, s, "lesson"));
    assert.equal(e.eligible, false); assert.ok(e.failed.includes("revision"), status);
  }
});

test("missing misconception evidence: a misconception-specific finding is still not an intervention without its evidence", () => {
  const pick = modules.flatMap((m) => m.strategies.map((s) => ({ m, s }))).find(({ m, s }) => isMisconceptionSpecific(s) && addressedMisconception(s) && !s.requiresEducatorApproval && teachingEligibility(m, s).eligible)!;
  assert.ok(pick, "a misconception-specific explanation exists");
  const { m, s } = pick, about = addressedMisconception(s)!;
  const reg = decided(explanationId(m.competency, s.id), contentHash(m.competency, s), { status: "revision_required", author: "Codex" });
  within({ reg }, () => {
    for (const ev of [undefined, [], ["some-other-slip"]] as (readonly string[] | undefined)[]) {
      const e = elig(m, s, "intervention", "demonstration", ev);
      assert.equal(e.eligible, false); assert.deepEqual(e.failed, ["misconception-evidence"]);
    }
    assert.equal(elig(m, s, "intervention", "demonstration", [about]).eligible, true, "positive control: with its evidence");
  });
});

// ------------------------------------------------------------------ lesson page and the recovery engine

test("general lesson page: a revision_required finding renders the same page as pending_review", () => {
  const m = fxModule(), titles = (l: ReturnType<typeof teachingLesson>) => l.blocks.map((b) => `${b.title}|${b.text.join(" ")}`);
  for (const internal of [false, true]) {
    const pending = within({ internal }, () => teachingLesson(m, m.practice));
    for (const id of ["both_factors", "requested_quantity"]) {
      const got = within({ internal, reg: fxDecided(id, { status: "revision_required" }) }, () => teachingLesson(m, m.practice));
      assert.deepEqual(titles(got), titles(pending), `${id} internal=${internal}`);
      assert.deepEqual(got.practice, pending.practice); assert.equal(got.contentLabel, pending.contentLabel);
    }
  }
  // a strategy the page does render: an independent finding on it leaves the page as it was
  const two = m.strategies.find((x) => x.id === "two_numbers")!;
  const reg = decided(explanationId(Q, two.id), contentHash(Q, two), { status: "revision_required", author: "Codex" });
  const pending = teachingLesson(m, m.practice), got = within({ reg }, () => teachingLesson(m, m.practice));
  assert.ok(pending.blocks.some((b) => b.title === two.screens[0].title), "rendered");
  assert.deepEqual(titles(got), titles(pending));
});

const JOURNEYS = [["quadraticPlusOnly", "gen:auqsplit:1,4,3,-8", "both_factors"], ["pickLargerRoot", "gen:auqwp:2,60,15,3", "requested_quantity"]] as const;
/** The current revision (the audited one today) decided in memory; recovery uses the module as it ships. */
const liveDecided = (id: string, d: Decision) => { const m = committedModule(), s = m.strategies.find((x) => x.id === id)!; return decided(explanationId(Q, id), contentHash(Q, s), d); };
const summary = (run: LabRun) => run.rows.map((r) => `${r.phase}|${r.qid ?? r.prompt}|${r.response ?? ""}|${r.right ?? ""}`);

for (const [slip, original, id] of JOURNEYS)
  test(`recovery engine: ${id} after a revision_required finding runs exactly as when pending (lesson, two fresh checks, return, proof)`, () => {
    const base = within({ internal: true }, () => rehearse(original, slipById(slip)));
    const got = within({ internal: true, reg: liveDecided(id, { status: "revision_required" }) }, () => rehearse(original, slipById(slip)));
    assert.deepEqual(summary(got.run), summary(base.run));
    assert.deepEqual(got.outcome, base.outcome);
    const before = got.run.rows.slice(0, got.run.rows.findIndex((r) => r.phase === "return"));
    const lesson = before.findIndex((r) => r.prompt === `LESSON ${id}`);
    assert.ok(lesson > 0); assert.deepEqual(before.slice(lesson + 1).map((r) => r.right), [true, true]);
    assert.equal(got.run.termination?.phase, "solved_after_help");
    // the baseline defect, reproduced with a refused independent decision (a failed approval): the lesson is lost
    const refused = within({ internal: true, reg: liveDecided(id, { status: "approved" }) }, () => rehearse(original, slipById(slip), 3));
    assert.ok(!refused.run.rows.some((r) => r.prompt === `LESSON ${id}`), "a refused decision removes the lesson from recovery");
  });

// prove-repair@1 negative controls on the real journeys: everything up to the right return is the engine's own; the proof
// answers are then scripted. Repair is established only by "solved_after_help" with the proof reason.
/** The engine's own run up to the right return (gap, lesson, two fresh checks, return), once per journey; each case continues a copy. */
const prefixes = new Map<string, LabRun>();
function prefix(slip: string, original: string, id: string): LabRun {
  let run = prefixes.get(original);
  if (!run) {
    run = within({ internal: true, reg: liveDecided(id, { status: "revision_required" }) }, () => rehearse(original, slipById(slip), 5).run);
    assert.equal(run.rows.at(-1)!.phase, "return"); assert.equal(run.rows.at(-1)!.right, true);
    prefixes.set(original, run);
  }
  return run;
}
const PROVEN = /new questions like it came out on your own/;
type Proof = { response?: string; hints?: number; solution?: boolean; activity?: string; qid?: (asked: string, run: LabRun) => string } | "stop";
/** Continue a copy of the journey's prefix, answering each proof question as `policy` says (at most `max` answers); `trail` is the
 *  recovery state after each answer. */
function proofRun(slip: string, original: string, id: string, max: number, policy: (n: number, asked: string, run: LabRun) => Proof) {
  return within({ internal: true, reg: liveDecided(id, { status: "revision_required" }) }, () => {
    const run = LabRun.restore(prefix(slip, original, id));
    const s0 = run.state();
    let r = recovery(original, s0.records, s0.evidence, run.now, run.session);
    const trail: ReturnType<typeof recovery>[] = [];
    for (let n = 0; n < max && r.phase === "investigate" && r.question && r.context === `prove:${original}`; n++) {
      const p = policy(n, r.question, run);
      if (p === "stop") break;
      const qid = p.qid ? p.qid(r.question, run) : r.question;
      run.answer(qid, p.activity ?? "diagnostic", "recovery", "prove", null, { context: r.context, ...(p.response !== undefined ? { response: p.response } : {}), hints: p.hints ?? 0, solution: p.solution });
      const st = run.state();
      trail.push((r = recovery(original, st.records, st.evidence, run.now, run.session)));
    }
    return { run, r, trail };
  });
}
const rightOf = (qid: string) => question(qid).answer;
const established = (r: ReturnType<typeof recovery>) => r.phase === "solved_after_help" && PROVEN.test(r.reason);
const proofKeys = (run: LabRun) => run.rows.filter((r) => r.phase === "prove").map((r) => problemKeyOf(r.qid!));

for (const [slip, original, id] of JOURNEYS)
  test(`prove-repair (${id}): a lesson or one fresh right answer is not repair; two fresh unaided right answers are`, () => {
    within({ internal: true, reg: liveDecided(id, { status: "revision_required" }) }, () => {
      const run = LabRun.restore(prefix(slip, original, id));
      const taught = run.events.findIndex((e) => (e as { record?: string }).record === "teach");
      assert.ok(taught > 0);
      run.events = run.events.slice(0, taught + 1);
      const st = run.state(); assert.ok(!established(recovery(original, st.records, st.evidence, run.now, run.session)), "a lesson presentation is not repair");
    });
    const ok = proofRun(slip, original, id, 4, (_, q) => ({ response: rightOf(q) }));
    assert.equal(ok.trail.length, 2);
    assert.ok(!established(ok.trail[0]), `one fresh correct answer is not repair: ${ok.trail[0].phase}`);
    assert.ok(established(ok.trail[1]), ok.trail[1].reason);
    const earlier = ok.run.rows.filter((r) => r.phase !== "prove" && r.qid).map((r) => problemKeyOf(r.qid!)), proofs = proofKeys(ok.run);
    assert.ok(proofs.every((k) => !earlier.includes(k)) && new Set(proofs).size === 2, "both proofs are fresh questions");
    assert.ok(ok.run.rows.filter((r) => r.phase === "prove").every((r) => r.activity === "diagnostic" && !r.hints && !r.solution), "unaided");
  });

const [RQ_SLIP, RQ_ORIGINAL, RQ] = JOURNEYS[1];
test("prove-repair (requested_quantity): guided success, assisted retries, unreadable or wrong answers never establish repair", () => {
  const cases: [string, (n: number, q: string) => Proof][] = [
    ["guided success", (_, q) => ({ response: rightOf(q), activity: "guided", hints: 1 })],
    ["assisted retry (hint)", (_, q) => ({ response: rightOf(q), hints: 1 })],
    ["assisted retry (worked solution)", (_, q) => ({ response: rightOf(q), solution: true })],
    ["unreadable responses", () => ({ response: "?" })],
    ["one fresh correct answer, then a wrong one", (n, q) => (n === 0 ? { response: rightOf(q) } : { response: "0" })],
  ];
  for (const [what, policy] of cases) {
    const got = proofRun(RQ_SLIP, RQ_ORIGINAL, RQ, 3, policy);
    assert.ok(got.trail.length > 0, what);
    assert.ok(!got.trail.some(established), `${what}: ${got.trail.map((r) => `${r.phase}: ${r.reason}`).join(" | ")}`);
  }
});

test("prove-repair (requested_quantity): a repeated question answered right is not a fresh proof", () => {
  for (const repeat of ["the original problem", "an earlier topic check"] as const) {
    const got = proofRun(RQ_SLIP, RQ_ORIGINAL, RQ, 3, (n, q, run) => (n === 0
      ? { qid: () => { const id = repeat === "the original problem" ? RQ_ORIGINAL : run.rows.filter((r) => r.phase === "investigate" && r.right).at(-1)!.qid!; return id; }, response: rightOf(repeat === "the original problem" ? RQ_ORIGINAL : run.rows.filter((r) => r.phase === "investigate" && r.right).at(-1)!.qid!) }
      : { response: rightOf(q) }));
    assert.equal(got.run.rows.find((r) => r.phase === "prove")!.right, true, `${repeat}: answered right`);
    assert.ok(!established(got.trail[0]) && !established(got.trail[1]), `${repeat}: the repeat plus one fresh answer is not repair`);
    assert.ok(established(got.trail[2]), `${repeat}: repair needs two fresh answers after it`);
  }
});
