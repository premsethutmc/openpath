// Test-only review states. Tests about how review status gates teaching (refused in supervised evaluation, labelled as
// demonstration, a bounded pause when nothing is eligible) must not depend on which real lessons happen to be unreviewed,
// approved or sent back today: reviews keep landing. They run on in-memory copies built here, through the production
// digest, authorship and eligibility functions. The committed registry is validated untouched in content-safety.test.ts
// test 0. Nothing here is ever written to disk or imported by app code (registry-fixtures.test.ts checks both).
import {
  approvalDigest, approvalIntegrity, authorshipSeal, chapterExplanation, CHAPTER, contentHash, contributorsSeal, explanationId, explanationRegistry, setExplanationRegistry,
  setTeachingMode, teachingMode, type ExplanationRegistry, type ExplanationRevision, type TeachingMode,
} from "../../../packages/learning/src/explanation-review";
import { moduleFor } from "../../../packages/learning/src/content";
import { after, before } from "node:test";

const copy = (r: ExplanationRegistry): ExplanationRegistry => JSON.parse(JSON.stringify(r)) as ExplanationRegistry;
const at = (v: ExplanationRevision) => v.provenance.at;
const prov = (note: string, at: string) => ({ source: "registry" as const, by: "registry-fixtures.ts (in memory only)", at, note });

/** A copy of the registry with every effective approval undone (back to pending_review, demonstration scope). Inert approvals
 *  (authorship unresolved: they grant nothing; content-safety tests examine them) are kept as they are. Never written anywhere. */
export function withoutApprovals(reg: ExplanationRegistry = explanationRegistry()): ExplanationRegistry {
  const r = copy(reg);
  for (const e of r.entries)
    for (const v of e.revisions) if (v.status === "approved" && !v.authorshipUnresolved) toPending(v, "approval undone for a test of unapproved content");
  return r;
}

function strip(v: ExplanationRevision) {
  const x = v as unknown as Record<string, unknown>;
  for (const k of ["reviewer", "reviewedAt", "approvalDigest", "reviewerSession"]) delete x[k];
}
function toPending(v: ExplanationRevision, note: string) {
  strip(v);
  Object.assign(v, { status: "pending_review", reviewerRole: "none", scope: ["demonstration"], knownIssues: [], provenance: prov(note, at(v)) });
}

// ---------------------------------------------------------------- targeted review states

export type FixtureState = "pending" | "revision-required" | "educator-approved" | "independent-ai-approved";
/** One exact revision: the complete explanation id (competency#strategy) and its full content hash. */
export interface ReviewTarget { id: string; contentHash: string; state: FixtureState }
export const FIXTURE_EDUCATOR = "test-fixture-educator";
export const FIXTURE_DATE = "2026-06-01T00:00:00.000Z";
const HASH = /^sha256:[0-9a-f]{64}$/;
const ID = /^[^#\s]+#[^#\s]+$/;

/** The target for the revision the app currently loads for competency#strategy (its hash recomputed from the content). */
export function current(competency: string, strategy: string, state: FixtureState): ReviewTarget {
  const m = moduleFor(competency);
  if (!m) throw new Error(`registry-fixtures: no module ${competency}`);
  const s = strategy === CHAPTER ? (m.chapter.length ? chapterExplanation(m) : undefined) : m.strategies.find((x) => x.id === strategy);
  if (!s) throw new Error(`registry-fixtures: ${competency} has no explanation ${strategy}`);
  return { id: explanationId(competency, strategy), contentHash: contentHash(competency, s), state };
}

/**
 * A copy of `reg` in which each target revision has the requested review state, built so that the production integrity
 * checks accept it (approval digest, authorised reviewer, verified authorship seal). Refuses: a malformed, missing, repeated
 * or ambiguous target; a blocked revision (blocked content stays blocked); an independent AI approval of a revision whose
 * authorship is unresolved or unrecorded (unresolved lineage stays unresolved). Negative controls that need any other state
 * construct it by hand on a copy. `reg` itself is never changed.
 */
export function withReviewStates(targets: readonly ReviewTarget[], reg: ExplanationRegistry = explanationRegistry()): ExplanationRegistry {
  if (!targets.length) throw new Error("registry-fixtures: no targets");
  const r = copy(reg), seen = new Set<string>();
  for (const t of targets) {
    if (!ID.test(t.id)) throw new Error(`registry-fixtures: ${t.id} is not a complete explanation id (competency#strategy)`);
    if (!HASH.test(t.contentHash)) throw new Error(`registry-fixtures: ${t.id}: ${t.contentHash} is not a full content hash`);
    if (seen.has(t.id)) throw new Error(`registry-fixtures: ${t.id} is targeted twice (ambiguous)`);
    seen.add(t.id);
    const recs = r.entries.filter((e) => e.id === t.id);
    if (recs.length !== 1) throw new Error(`registry-fixtures: ${t.id}: ${recs.length ? "more than one record (ambiguous)" : "no such record"}`);
    const revs = recs[0].revisions.filter((v) => v.contentHash === t.contentHash);
    if (revs.length !== 1) throw new Error(`registry-fixtures: ${t.id}@${t.contentHash.slice(7, 19)}: ${revs.length ? "more than one revision (ambiguous)" : "no such revision"}`);
    const v = revs[0];
    if (v.status === "blocked") throw new Error(`registry-fixtures: ${t.id}: the revision is blocked and stays blocked`);
    apply(r, t.id, v, t.state);
  }
  return r;
}

function apply(r: ExplanationRegistry, id: string, v: ExplanationRevision, state: FixtureState) {
  if (state === "pending") return toPending(v, "fixture: pending review");
  if (state === "revision-required") {
    strip(v);
    Object.assign(v, { status: "revision_required", reviewerRole: "ai-reviewer", scope: ["demonstration"], knownIssues: ["fixture: sent back"], provenance: { ...prov("fixture: revision required", at(v)), source: "ai-screening" } });
    return;
  }
  if (state === "educator-approved") {
    if (!r.reviewers.some((x) => x.id === FIXTURE_EDUCATOR))
      r.reviewers.push({ id: FIXTURE_EDUCATOR, role: "educator", addedAt: "2026-01-01T00:00:00.000Z", addedBy: "registry-fixtures.ts (in memory only)", note: "test fixture, never committed" });
    strip(v);
    Object.assign(v, { status: "approved", reviewerRole: "educator", reviewer: FIXTURE_EDUCATOR, reviewedAt: FIXTURE_DATE, knownIssues: [], scope: ["demonstration", "supervised-evaluation"], provenance: { source: "educator", by: FIXTURE_EDUCATOR, at: FIXTURE_DATE, note: "fixture" } });
    v.approvalDigest = approvalDigest(id, v);
    return;
  }
  // independent-ai-approved: the other AI approves; the recorded author is sealed to a synthetic lineage that ends at this
  // exact hash and contains the recorded commit (what a verified attribution records). Unresolved authorship is refused.
  if (v.authorshipUnresolved) throw new Error(`registry-fixtures: ${id}: authorship is unresolved (${v.authorshipUnresolved.reason}); not approved by a fixture`);
  if (!v.authorship) throw new Error(`registry-fixtures: ${id}: no recorded authorship; an independent AI approval needs one`);
  const reviewer = v.authorship.author === "Claude" ? "Codex" : "Claude";
  const who = r.reviewers.find((x) => x.id === reviewer && x.role === "ai-reviewer");
  if (!who) throw new Error(`registry-fixtures: ${reviewer} is not an authorised AI reviewer in this registry`);
  const date = who.addedAt; // the earliest date the production check accepts for this reviewer
  const lineage = { ref: "c".repeat(40), points: [{ at: "b".repeat(40), to: v.contentHash, commits: [v.authorship.commit] }] };
  v.authorshipEvidence = authorshipSeal(id, v.contentHash, v.authorship.author, lineage);
  if (v.contributors) v.contributors = contributorsSeal(id, v.contentHash, v.authorshipEvidence, v.contributors.sessions, v.contributors.complete);
  strip(v);
  Object.assign(v, { status: "approved", reviewerRole: "ai-reviewer", reviewer, reviewedAt: date, knownIssues: [], scope: ["demonstration", "supervised-evaluation"], provenance: { source: "independent-ai", by: reviewer, at: date, note: "fixture: independent AI approval" } });
  v.approvalDigest = approvalDigest(id, v);
}

// ---------------------------------------------------------------- scoped execution

let asyncTail: Promise<unknown> = Promise.resolve();

function enter(mode: TeachingMode | null, reg: ExplanationRegistry | null) {
  const before = { reg: explanationRegistry(), mode: teachingMode() };
  if (reg) setExplanationRegistry(reg);
  if (mode) setTeachingMode(mode);
  const installed = explanationRegistry();
  return () => {
    const interleaved = explanationRegistry() !== installed;
    setExplanationRegistry(before.reg);
    setTeachingMode(before.mode);
    if (interleaved) throw new Error("registry-fixtures: the registry was replaced by someone else inside a scope (concurrent fixture use)");
  };
}

/** Run fn with this registry (null: unchanged) and teaching mode (null: unchanged); both are restored however fn ends.
 *  A synchronous scope cannot interleave with anything, so it may also be used inside an asynchronous one. */
export function withRegistry<T>(reg: ExplanationRegistry | null, mode: TeachingMode | null, fn: () => T): T {
  const exit = enter(mode, reg);
  let ok = false;
  try { const out = fn(); ok = true; return out; } finally { if (ok) exit(); else try { exit(); } catch { /* fn's own error wins */ } }
}

/** For a whole test file: install the registry made by `make` before its first test and restore the registry and teaching
 *  mode after its last, through node:test hooks (so a filtered or reordered run sees the same state, and nothing is
 *  installed merely by importing the file). */
export function installForFile(make: () => ExplanationRegistry): void {
  let prev: { reg: ExplanationRegistry; mode: TeachingMode } | null = null;
  before(() => { prev = { reg: explanationRegistry(), mode: teachingMode() }; setExplanationRegistry(make()); });
  after(() => { if (prev) { setExplanationRegistry(prev.reg); setTeachingMode(prev.mode); } });
}

/** The asynchronous form. Scopes run one at a time (a second waits for the first), so shared state is never mutated
 *  concurrently; both are restored after resolution or rejection. */
export function withRegistryAsync<T>(reg: ExplanationRegistry | null, mode: TeachingMode | null, fn: () => Promise<T>): Promise<T> {
  const run = async () => {
    const exit = enter(mode, reg);
    try { const out = await fn(); exit(); return out; }
    catch (e) { try { exit(); } catch { /* fn's own error wins */ } throw e; }
  };
  const p = asyncTail.then(run, run);
  asyncTail = p.catch(() => undefined);
  return p;
}

// ---------------------------------------------------------------- reading what is recorded

/** Every explanation of a module (its strategies and concept section) as targets for its current revisions. */
export function moduleTargets(competency: string, state: FixtureState): ReviewTarget[] {
  const m = moduleFor(competency);
  if (!m) throw new Error(`registry-fixtures: no module ${competency}`);
  return [...m.strategies.map((s) => s.id), ...(m.chapter.length ? [CHAPTER] : [])].map((s) => current(competency, s, state));
}

/** What the registry in use records for the revision the app loads now for competency#strategy: its status, and whether it
 *  is a genuine (integrity-checked) educator or independent AI approval. Throws when that exact revision is not registered. */
export function recordedReview(competency: string, strategy: string, reg: ExplanationRegistry = explanationRegistry()) {
  const t = current(competency, strategy, "pending");
  const e = reg.entries.find((x) => x.id === t.id), v = e?.revisions.find((x) => x.contentHash === t.contentHash);
  if (!e || !v) throw new Error(`registry-fixtures: ${t.id}@${t.contentHash.slice(7, 19)} (the current revision) is not registered`);
  const genuine = v.status === "approved" && !approvalIntegrity(e, v, reg).length;
  return { status: v.status, educatorApproved: genuine && v.provenance.source === "educator", independentAI: genuine && v.provenance.source === "independent-ai" };
}
