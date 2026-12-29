/**
 * The test fixtures for review states (registry-fixtures.ts) and the safeguards they must not weaken. Every decision here is
 * built in memory through the production digest, authorship and eligibility functions; the committed registry is only read.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { modules, moduleFor } from "../../../packages/learning/src/content";
import {
  addressedMisconception, approvalDigest, approvalIntegrity, contentEligibility, contentHash, explanationRegistry, isMisconceptionSpecific,
  teachingMode, validateRegistry, type ExplanationRegistry, type ExplanationRevision,
} from "../../../packages/learning/src/explanation-review";
import type { Module, Strategy } from "../../../packages/learning/src/content";
import {
  current, FIXTURE_EDUCATOR, moduleTargets, recordedReview, withoutApprovals, withRegistry, withRegistryAsync, withReviewStates, type ReviewTarget,
} from "./registry-fixtures";

const COMMITTED = explanationRegistry();
const SNAPSHOT = JSON.stringify(COMMITTED);
const rev = (reg: ExplanationRegistry, t: { id: string; contentHash: string }) => reg.entries.find((e) => e.id === t.id)!.revisions.find((v) => v.contentHash === t.contentHash)!;
const rec = (reg: ExplanationRegistry, id: string) => reg.entries.find((e) => e.id === id)!;
const sup = (m: Module, s: Strategy, reg: ExplanationRegistry, evidence: boolean | string[] = true) =>
  contentEligibility(m, s, { competency: m.competency, mode: "supervised-evaluation", misconceptionEvidence: evidence, usage: "intervention" }, reg);

/** Current explanations (found, not named: none of these tests depends on which lessons are reviewed) with what a case needs. */
function find(ok: (m: Module, s: Strategy, v: ExplanationRevision) => boolean) {
  for (const m of modules) for (const s of m.strategies) {
    const t = current(m.competency, s.id, "pending"), r = COMMITTED.entries.find((e) => e.id === t.id), v = r?.revisions.find((x) => x.contentHash === t.contentHash);
    if (v && v.status !== "blocked" && ok(m, s, v)) return { m, s, t };
  }
  throw new Error("no explanation fits this control");
}
// general teaching whose authorship is verifiable and whose automatic checks pass (an independent approval can be honoured)
const general = () => find((m, s, v) => !isMisconceptionSpecific(s) && !s.requiresEducatorApproval && !!v.authorship && !v.authorshipUnresolved
  && sup(m, s, withReviewStates([current(m.competency, s.id, "independent-ai-approved")])).eligible);
// misconception-specific teaching, approvable
const specific = () => find((m, s, v) => isMisconceptionSpecific(s) && !!addressedMisconception(s) && !s.requiresEducatorApproval && !!v.authorship && !v.authorshipUnresolved
  && sup(m, s, withReviewStates([current(m.competency, s.id, "independent-ai-approved")]), [addressedMisconception(s)!]).eligible);
// a Claude-written revision whose contributing sessions are sealed and complete
const sessioned = () => find((m, s, v) => v.authorship?.author === "Claude" && !!v.contributors?.complete && v.contributors.sessions.length > 0 && !v.authorshipUnresolved
  && !isMisconceptionSpecific(s) && !s.requiresEducatorApproval && sup(m, s, withReviewStates([current(m.competency, s.id, "independent-ai-approved")])).eligible);

test("targets: missing, malformed, partial, repeated, blocked or unresolved targets are refused", () => {
  const { t } = general();
  const bad: [string, ReviewTarget[]][] = [
    ["no targets", []],
    ["not a complete id", [{ ...t, id: t.id.split("#")[0], state: "pending" }]],
    ["no such record", [{ ...t, id: `${t.id}_missing`, state: "pending" }]],
    ["a partial hash", [{ ...t, contentHash: t.contentHash.slice(0, 20), state: "pending" }]],
    ["a stale hash (no such revision)", [{ ...t, contentHash: `sha256:${"0".repeat(64)}`, state: "educator-approved" }]],
    ["the same id twice", [{ ...t, state: "pending" }, { ...t, state: "educator-approved" }]],
  ];
  for (const [name, targets] of bad) assert.throws(() => withReviewStates(targets), /registry-fixtures/, name);
  const blocked = COMMITTED.entries.flatMap((e) => e.revisions.filter((v) => v.status === "blocked").map((v) => ({ id: e.id, contentHash: v.contentHash })))[0];
  assert.ok(blocked, "the committed registry records blocked revisions");
  for (const state of ["pending", "educator-approved", "independent-ai-approved"] as const) assert.throws(() => withReviewStates([{ ...blocked, state }]), /blocked/, state);
  const unresolved = COMMITTED.entries.flatMap((e) => e.revisions.filter((v) => v.authorshipUnresolved && v.status !== "blocked").map((v) => ({ id: e.id, contentHash: v.contentHash })))[0];
  assert.ok(unresolved, "the committed registry records unresolved authorship");
  assert.throws(() => withReviewStates([{ ...unresolved, state: "independent-ai-approved" }]), /unresolved/);
  assert.equal(rev(withReviewStates([{ ...unresolved, state: "pending" }]), unresolved).authorshipUnresolved?.reason, rev(COMMITTED, unresolved).authorshipUnresolved!.reason, "unresolved lineage is kept");
});

test("fixtures never change the registry they copy, nor the committed one", () => {
  const { t } = general();
  for (const state of ["pending", "revision-required", "educator-approved", "independent-ai-approved"] as const) {
    const r = withReviewStates([{ ...t, state }]);
    assert.notEqual(r, COMMITTED);
    rev(r, t).knownIssues.push("mutated after construction");
    r.reviewers.push({ id: "x", role: "educator", addedAt: "2026-01-01T00:00:00.000Z", addedBy: "x", note: "x" });
  }
  withoutApprovals().entries.forEach((e) => e.revisions.forEach((v) => { v.status = "approved"; }));
  assert.equal(JSON.stringify(explanationRegistry()), SNAPSHOT);
  assert.equal(readFileSync(new URL("../../../content/learning/explanation-review.v1.json", import.meta.url), "utf8").includes(FIXTURE_EDUCATOR), false, "no fixture reviewer in the committed file");
  assert.equal(readFileSync(new URL("../../../content/learning/explanation-review.v1.json", import.meta.url), "utf8").includes("registry-fixtures"), false, "no fixture provenance in the committed file");
});

test("each state passes or fails the production checks as it should; educator and independent AI approvals are told apart", () => {
  const { m, s, t } = general();
  const at = (state: ReviewTarget["state"]) => withReviewStates([{ ...t, state }]);
  for (const state of ["pending", "revision-required"] as const) {
    const r = at(state);
    assert.deepEqual(validateRegistry(r, modules).filter((p) => p.includes(t.id)), [], `${state}: a valid record`);
    assert.equal(sup(m, s, r).eligible, false, `${state}: refused in supervised evaluation`);
    const d = contentEligibility(m, s, { competency: m.competency, mode: "demonstration" }, r);
    assert.deepEqual([d.eligible, d.educatorApproved, d.independentlyApproved], [true, false, false], state);
    assert.match(d.label, /^Demonstration: /);
  }
  const edu = sup(m, s, at("educator-approved")), ai = sup(m, s, at("independent-ai-approved"));
  assert.deepEqual([edu.eligible, edu.educatorApproved, edu.independentlyApproved, edu.label], [true, true, true, "Approved by an educator for supervised evaluation."]);
  assert.deepEqual([ai.eligible, ai.educatorApproved, ai.independentlyApproved], [true, false, true]);
  assert.match(ai.label, /^Approved by (Claude|Codex) after independent AI review\.$/);
  assert.notEqual(rev(at("independent-ai-approved"), t).reviewer, rev(COMMITTED, t).authorship!.author, "the other AI approves");
  withRegistry(at("independent-ai-approved"), null, () => assert.equal(recordedReview(m.competency, s.id).independentAI, true));
  withRegistry(at("educator-approved"), null, () => assert.equal(recordedReview(m.competency, s.id).educatorApproved, true));
});

test("a synthetic pending decision refuses supervised instruction even when the production revision is approved", () => {
  const { m, s, t } = general();
  const approved = withReviewStates([{ ...t, state: "independent-ai-approved" }]);
  assert.equal(sup(m, s, approved).eligible, true, "control: approved");
  for (const state of ["pending", "revision-required"] as const) assert.equal(sup(m, s, withReviewStates([{ ...t, state }], approved)).eligible, false, state);
  // and over every genuine approval actually committed today
  const live = COMMITTED.entries.flatMap((e) => e.revisions.filter((v) => v.status === "approved" && !approvalIntegrity(e, v, COMMITTED).length).map((v) => ({ e, v })));
  for (const { e, v } of live) {
    const mm = moduleFor(e.competency), ss = mm?.strategies.find((x) => x.id === e.strategy);
    if (!mm || !ss || contentHash(mm.competency, ss) !== v.contentHash) continue;
    assert.equal(sup(mm, ss, withReviewStates([{ id: e.id, contentHash: v.contentHash, state: "pending" }]), [addressedMisconception(ss) ?? ""]).eligible, false, e.id);
  }
  assert.equal(sup(m, s, withoutApprovals(approved)).eligible, false, "withoutApprovals undoes it too");
});

test("forged or incomplete approvals never reach supervised eligibility", () => {
  const { m, s, t } = general();
  const forge = (state: "educator-approved" | "independent-ai-approved", edit: (v: ExplanationRevision, r: ExplanationRegistry) => void) => {
    const r = withReviewStates([{ ...t, state }]); edit(rev(r, t), r); return sup(m, s, r);
  };
  assert.equal(forge("independent-ai-approved", () => undefined).eligible, true, "control");
  const cases: [string, "educator-approved" | "independent-ai-approved", (v: ExplanationRevision, r: ExplanationRegistry) => void][] = [
    ["forged digest", "educator-approved", (v) => { v.approvalDigest = `sha256:${"f".repeat(64)}`; }],
    ["digest of another revision", "independent-ai-approved", (v) => { v.approvalDigest = approvalDigest(t.id, { ...v, contentHash: `sha256:${"0".repeat(64)}` }); }],
    ["unauthorised reviewer", "educator-approved", (v) => { v.reviewer = "someone-else"; v.provenance.by = "someone-else"; v.approvalDigest = approvalDigest(t.id, v); }],
    ["reviewer removed from the registry", "independent-ai-approved", (v, r) => { r.reviewers = r.reviewers.filter((x) => x.id !== v.reviewer); }],
    ["the author approves its own revision", "independent-ai-approved", (v) => { v.reviewer = v.provenance.by = v.authorship!.author; v.approvalDigest = approvalDigest(t.id, v); }],
    ["missing lineage evidence", "independent-ai-approved", (v) => { delete v.authorshipEvidence; }],
    ["lineage sealed to another author", "independent-ai-approved", (v) => { v.authorshipEvidence = { ...v.authorshipEvidence!, author: v.reviewer as "Claude" | "Codex" }; }],
    ["unresolved authorship", "independent-ai-approved", (v) => { v.authorshipUnresolved = { reason: "fixture", asOf: "2026-12-19" }; }],
    ["reviewed before the reviewer was authorised", "independent-ai-approved", (v) => { v.reviewedAt = v.provenance.at = "2025-01-01T00:00:00.000Z"; v.approvalDigest = approvalDigest(t.id, v); }],
    ["blocked", "independent-ai-approved", (v) => { v.status = "blocked"; v.approvalDigest = approvalDigest(t.id, v); }],
  ];
  for (const [name, state, edit] of cases) assert.equal(forge(state, edit).eligible, false, name);
  // a stale approval: the content changed after the decision
  const r = withReviewStates([{ ...t, state: "independent-ai-approved" }]);
  const edited = { ...s, screens: s.screens.map((x, i) => (i === 0 ? { ...x, text: [...x.text, "Added after review."] } : x)) };
  const e = sup({ ...m, strategies: m.strategies.map((x) => (x.id === s.id ? edited : x)) }, edited, r);
  assert.equal(e.eligible, false); assert.ok(e.failed.includes("revision"));
});

test("a Claude session that contributed to a revision cannot approve it; another Claude session can", () => {
  const { m, s, t } = sessioned();
  const as = (session: string) => {
    const r = withReviewStates([{ ...t, state: "independent-ai-approved" }]), v = rev(r, t);
    Object.assign(v, { reviewer: "Claude", reviewerSession: session, provenance: { ...v.provenance, by: "Claude" } });
    v.approvalDigest = approvalDigest(t.id, v);
    return sup(m, s, r);
  };
  const contributor = rev(COMMITTED, t).contributors!.sessions[0];
  assert.equal(as("session_fixtureIndependent01").eligible, true, "control: an independent session");
  assert.equal(as(contributor).eligible, false, "a contributing session");
});

test("approval never licenses misconception-specific teaching without the learner's established misconception", () => {
  const { m, s, t } = specific(), about = addressedMisconception(s)!;
  for (const state of ["educator-approved", "independent-ai-approved"] as const) {
    const r = withReviewStates([{ ...t, state }]);
    assert.equal(sup(m, s, r, [about]).eligible, true, `${state}: control with evidence`);
    for (const ev of [false, true, [], ["some-other-misconception"]] as const) {
      const e = sup(m, s, r, ev as boolean | string[]);
      assert.equal(e.eligible, false, `${state}: ${JSON.stringify(ev)}`); assert.ok(e.failed.includes("misconception-evidence"));
    }
  }
});

test("scoped execution restores registry and teaching mode after success, failure, exception and asynchronous rejection", async () => {
  const reg0 = explanationRegistry(), mode0 = teachingMode(), r = withReviewStates(moduleTargets(general().m.competency, "pending"));
  const same = () => { assert.equal(explanationRegistry(), reg0); assert.equal(teachingMode(), mode0); };
  assert.equal(withRegistry(r, "supervised-evaluation", () => { assert.equal(explanationRegistry(), r); assert.equal(teachingMode(), "supervised-evaluation"); return 7; }), 7); same();
  assert.throws(() => withRegistry(r, "supervised-evaluation", () => assert.equal(1, 2))); same();
  assert.throws(() => withRegistry(r, "supervised-evaluation", () => { throw new TypeError("boom"); }), TypeError); same();
  withRegistry(r, "supervised-evaluation", () => withRegistry(null, "demonstration", () => assert.equal(explanationRegistry(), r))); same();
  assert.equal(await withRegistryAsync(r, "supervised-evaluation", async () => { await new Promise((ok) => setTimeout(ok, 5)); return explanationRegistry() === r; }), true); same();
  await assert.rejects(withRegistryAsync(r, "supervised-evaluation", async () => { await Promise.resolve(); throw new Error("async boom"); }), /async boom/); same();
  // two asynchronous scopes started together run one after the other: each sees only its own registry
  const a = withoutApprovals(), b = withReviewStates([general().t].map((x) => ({ ...x, state: "educator-approved" as const })));
  const seen: string[] = [];
  const scope = (reg: ExplanationRegistry, name: string) => withRegistryAsync(reg, "demonstration", async () => {
    seen.push(`${name}:start`); await new Promise((ok) => setTimeout(ok, 10)); assert.equal(explanationRegistry(), reg); seen.push(`${name}:end`);
  });
  await Promise.all([scope(a, "a"), scope(b, "b")]); same();
  assert.deepEqual(seen, ["a:start", "a:end", "b:start", "b:end"]);
  // a scope whose registry is swapped underneath it reports the interference and still restores
  assert.throws(() => withRegistry(r, null, () => { withRegistry(a, null, () => undefined); (globalThis as { __openpathExplanationReview?: { registry: ExplanationRegistry } }).__openpathExplanationReview!.registry = a; }), /concurrent/); same();
});

test("the real registry validator still catches corrupted production-style records", () => {
  assert.deepEqual(validateRegistry(COMMITTED, modules), [], "control: the committed registry validates");
  const { t } = general();
  const corrupt: [string, (r: ExplanationRegistry) => void][] = [
    ["status relabelled approved without a decision", (r) => { Object.assign(rev(r, t), { status: "approved", scope: ["demonstration", "supervised-evaluation"] }); }],
    ["supervised scope on a pending revision", (r) => { Object.assign(rev(r, t), { status: "pending_review", scope: ["demonstration", "supervised-evaluation"] }); }],
    ["the current revision deleted", (r) => { const e = rec(r, t.id); e.revisions = e.revisions.filter((v) => v.contentHash !== t.contentHash); }],
    ["a duplicated record", (r) => { r.entries.push(JSON.parse(JSON.stringify(rec(r, t.id)))); }],
    ["an educator approval committed with a forged digest", (r) => { const x = withReviewStates([{ ...t, state: "educator-approved" }], r); r.reviewers = x.reviewers; Object.assign(rev(r, t), rev(x, t), { approvalDigest: `sha256:${"e".repeat(64)}` }); }],
  ];
  for (const [name, edit] of corrupt) { const r: ExplanationRegistry = JSON.parse(SNAPSHOT); edit(r); assert.ok(validateRegistry(r, modules).length > 0, name); }
});

test("no app code imports the fixtures", () => {
  const root = new URL("../../../", import.meta.url).pathname, hits: string[] = [];
  const walk = (dir: string) => { for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (["node_modules", "dist", ".git", "e2e"].includes(n)) continue;
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx|mts|mjs|js)$/.test(n) && !/\.test\.|\.spec\./.test(n) && !p.endsWith("registry-fixtures.ts") && readFileSync(p, "utf8").includes("registry-fixtures")) hits.push(p.slice(root.length));
  } };
  for (const d of ["frontend/src", "frontend/scripts", "packages", "backend/family", "content"]) walk(join(root, d));
  assert.deepEqual(hits, []);
});
