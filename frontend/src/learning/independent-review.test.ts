/**
 * independent-session@1 (owner decision, 12 Dec 2026): a Claude-written lesson revision may be approved by a Claude session
 * that wrote none of it, verified from git; the writer never approves its own work. Negative controls, each built here.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { moduleFor, modules } from "../../../packages/learning/src/content";
import { teachingEligibility } from "../../../packages/learning/src/teaching-contract";
import { approvalDigest, approvalIntegrity, authorshipSeal, contentEligibility, contentHash, contributorsSeal, explanationId, explanationRegistry, sessionId, verifiedAuthorship, type AuthorshipLineage, type ExplanationRegistry, type ExplanationRevision } from "../../../packages/learning/src/explanation-review";
import { gitIn, recordedLineages, traceLineage } from "../../../packages/learning/scripts/authorship-lineage";
import { commitSessions, lineageSessions, verifyIndependence, REGISTRY } from "../../../packages/learning/scripts/review-independence";

const root = join(import.meta.dirname, "../../..");
const S = { writer: "session_WRITER0001", checker: "session_CHECKER001", regen: "session_REGENSRC01", reviewer: "session_REVIEWER01", other: "session_OTHER00001" };
const trailer = (s: string) => `\n\nCo-Authored-By: Claude <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/${s}`;
const H = `sha256:${"d".repeat(64)}`, H0 = `sha256:${"c".repeat(64)}`, ID = "MATH.x#y";
const AT = "2026-12-12T00:00:00.000Z";
const reviewers = [{ id: "Claude", role: "ai-reviewer" as const, addedAt: "2026-12-06T00:00:00.000Z", addedBy: "Prem", note: "t" }, { id: "Codex", role: "ai-reviewer" as const, addedAt: "2026-12-06T00:00:00.000Z", addedBy: "Prem", note: "t" }];

function repo() {
  const dir = mkdtempSync(join(tmpdir(), "indep-"));
  const g = (...a: string[]) => execFileSync("git", ["-C", dir, ...a], { encoding: "utf8", env: { ...process.env, GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@x" } });
  g("init", "-q", "-b", "main"); g("config", "user.name", "t"); g("config", "user.email", "t@x"); g("config", "commit.gpgsign", "false");
  mkdirSync(join(dir, "content/learning"), { recursive: true });
  const commit = (msg: string, author = "Claude <noreply@anthropic.com>") => { g("add", "-A"); g("commit", "-q", "--allow-empty", "--author", author, "-m", msg); return g("rev-parse", "HEAD").trim(); };
  return { dir, g, commit };
}

/** A Claude-written revision whose lineage has: the writer's commit, a check-question change and a regenerated source change. */
function fixture() {
  const r = repo();
  const c1 = r.commit("Write the lesson" + trailer(S.writer));
  const c2 = r.commit("Change the check question" + trailer(S.checker));
  const d = r.commit("Change the source the lesson is regenerated from" + trailer(S.regen));
  const lineage: AuthorshipLineage = { ref: d, points: [{ at: c1, to: H0, commits: [c1] }, { at: d, to: H, commits: [c2, d] }] };
  const seal = authorshipSeal(ID, H, "Claude", lineage);
  const s = lineageSessions(gitIn(r.dir), [c1, c2, d]);
  const rev = (o: Partial<ExplanationRevision> = {}): ExplanationRevision => {
    const v: ExplanationRevision = { contentHash: H, status: "approved", reviewer: "Claude", reviewerRole: "ai-reviewer", reviewedAt: AT, reviewerSession: S.reviewer,
      provenance: { source: "independent-ai", by: "Claude", at: AT, note: "recomputed every step", ref: d }, knownIssues: [], scope: ["demonstration", "supervised-evaluation"],
      authorship: { author: "Claude", commit: d }, authorshipEvidence: seal, contributors: contributorsSeal(ID, H, seal, s.sessions, s.complete), ...o };
    v.approvalDigest = approvalDigest(ID, v);
    return v;
  };
  const reg = (v: ExplanationRevision): ExplanationRegistry => ({ schema: "explanation-review@1", note: "t", reviewers, entries: [{ id: ID, subject: "mathematics", competency: "MATH.x", strategy: "y", intervention: "procedural", misconceptionSpecific: false, addresses: null, revisions: [v] }] });
  /** record the decision in a commit with this message, as `decide` + commit would */
  const record = (v: ExplanationRevision, msg: string) => { writeFileSync(join(r.dir, REGISTRY), JSON.stringify(reg(v), null, 1)); return r.commit(msg); };
  const verify = (v: ExplanationRevision) => verifyIndependence(r.dir, reg(v), new Map([[`${ID}@${H}`, lineage]])).problems.join("; ");
  return { r, c1, c2, d, lineage, seal, s, rev, reg, record, verify, done: () => rmSync(r.dir, { recursive: true, force: true }) };
}

test("sessions are read from Claude-Session trailers; a commit without one leaves the set incomplete", () => {
  assert.deepEqual(commitSessions(`x${trailer(S.writer)}\nClaude-Session: ${S.other}`).sessions, [S.other, S.writer].sort());
  assert.deepEqual(commitSessions("x\n\nClaude-Session: not-a-session").malformed, ["not-a-session"]);
  assert.equal(sessionId(`https://claude.ai/code/${S.writer}`), S.writer);
  assert.equal(sessionId("session_x"), null);
  const r = repo();
  try {
    const a = r.commit("a" + trailer(S.writer)), b = r.commit("b\n\nCo-Authored-By: Claude <noreply@anthropic.com>");
    const s = lineageSessions(gitIn(r.dir), [a, b]);
    assert.deepEqual([s.sessions, s.complete, s.unsessioned], [[S.writer], false, [b]]);
  } finally { rmSync(r.dir, { recursive: true, force: true }); }
});

test("an independent Claude session may approve; the writer, a check-question or regenerated-source session may not", () => {
  const f = fixture();
  try {
    assert.deepEqual(f.s.sessions, [S.checker, S.regen, S.writer].sort());
    const ok = f.rev();
    const v = verifiedAuthorship(ID, ok, { reviewer: "Claude", reviewerSession: S.reviewer, lineage: f.lineage, sessions: f.s });
    assert.deepEqual([v.eligible, v.claudeExcept], [true, [S.checker, S.regen, S.writer].sort()], v.problems.join());
    assert.deepEqual(approvalIntegrity(f.reg(ok).entries[0], ok, f.reg(ok)), []);
    f.record(ok, "Approve" + trailer(S.reviewer));
    assert.equal(f.verify(ok), "", "decision recorded by the reviewer's own commit");
    // control: reviewer session equal to an author session
    const writer = f.rev({ reviewerSession: S.writer });
    assert.match(verifiedAuthorship(ID, writer, { reviewer: "Claude", reviewerSession: S.writer }).problems.join(), /contributed to this revision/);
    assert.match(approvalIntegrity(f.reg(writer).entries[0], writer, f.reg(writer)).join(), /contributed to this revision/);
    f.record(writer, "Approve" + trailer(S.writer));
    assert.match(f.verify(writer), /contributed to this revision|wrote a commit of this revision's lineage/);
    // control: reviewer session present only in a check-question commit / a regenerated revision's source commit
    for (const x of [S.checker, S.regen]) assert.match(verifiedAuthorship(ID, f.rev({ reviewerSession: x }), { reviewer: "Claude", reviewerSession: x, lineage: f.lineage, sessions: f.s }).problems.join(), /contributed to this revision/);
    // a Claude review of Claude-written content needs a session at all
    assert.match(verifiedAuthorship(ID, f.rev(), { reviewer: "Claude" }).problems.join(), /needs the reviewing session/);
  } finally { f.done(); }
});

test("control: the decision commit must carry exactly the decision's session (none, mismatched, extra, uncommitted)", () => {
  const f = fixture();
  try {
    const v = f.rev();
    assert.match(f.verify(v), /not recorded in a commit/, "an uncommitted decision is not valid");
    f.record(v, "Approve, no trailer");
    assert.match(f.verify(v), /carries no Claude-Session trailer/);
  } finally { f.done(); }
  const g = fixture();
  try {
    const v = g.rev();
    g.record(v, "Approve" + trailer(S.other)); // the registry claims S.reviewer; the commit carries S.other
    assert.match(g.verify(v), /carries Claude-Session session_OTHER00001, not the decision's session session_REVIEWER01/);
  } finally { g.done(); }
  const h = fixture();
  try {
    const v = h.rev();
    h.record(v, "Approve" + trailer(S.reviewer) + `\nClaude-Session: https://claude.ai/code/${S.writer}`);
    assert.match(h.verify(v), /carries Claude-Session/, "a commit naming the writer's session too is not an independent decision");
  } finally { h.done(); }
});

test("control: registry text cannot claim sessions the commits do not carry (direct JSON edit bypassing decide)", () => {
  const f = fixture();
  try {
    // drop the writer from the sealed sessions and re-seal by hand: the digest is consistent, git is not
    const forged = f.rev({ reviewerSession: S.writer, contributors: contributorsSeal(ID, H, f.seal, [S.checker, S.regen], true) });
    assert.deepEqual(approvalIntegrity(f.reg(forged).entries[0], forged, f.reg(forged)), [], "the app alone cannot tell (it has no git)");
    f.record(forged, "Approve" + trailer(S.writer));
    const p = f.verify(forged);
    assert.match(p, /not the sealed ones/);
    assert.match(p, /wrote a commit of this revision's lineage/);
    // a hand edit without any session seal, or with a tampered one, fails in the app too
    const bare = f.rev({ contributors: undefined });
    assert.match(approvalIntegrity(f.reg(bare).entries[0], bare, f.reg(bare)).join(), /sessions that wrote this revision are not established/);
    const tampered = f.rev(); tampered.contributors = { ...tampered.contributors!, sessions: [S.checker] };
    assert.match(approvalIntegrity(f.reg(tampered).entries[0], tampered, f.reg(tampered)).join(), /do not match their seal/);
    const noSession = f.rev({ reviewerSession: undefined });
    assert.match(approvalIntegrity(f.reg(noSession).entries[0], noSession, f.reg(noSession)).join(), /needs the reviewing session/);
  } finally { f.done(); }
});

test("control: unresolved authorship, a stale hash or a session-incomplete lineage leave no Claude session eligible", () => {
  const f = fixture();
  try {
    const u = f.rev({ authorshipUnresolved: { reason: "history gives mixed author", asOf: f.d } });
    assert.match(verifiedAuthorship(ID, u, { reviewer: "Claude", reviewerSession: S.reviewer }).problems.join(), /no AI may review/);
    const stale = f.rev({ contentHash: `sha256:${"e".repeat(64)}` });
    assert.match(verifiedAuthorship(ID, stale, { reviewer: "Claude", reviewerSession: S.reviewer, lineage: f.lineage }).problems.join(), /stale hash/);
    const inc = f.rev({ contributors: contributorsSeal(ID, H, f.seal, f.s.sessions, false) });
    const v = verifiedAuthorship(ID, inc, { reviewer: "Claude", reviewerSession: S.reviewer });
    assert.equal(v.claudeExcept, null);
    assert.match(v.problems.join(), /no Claude-Session trailer: only Codex/);
    assert.equal(verifiedAuthorship(ID, inc, { reviewer: "Codex" }).eligible, true, "Codex may still review it");
  } finally { f.done(); }
});

test("Codex-written content: any Claude session may approve (as before); Codex may not; Claude-written content: Codex still may", () => {
  const f = fixture();
  try {
    const seal = authorshipSeal(ID, H, "Codex", f.lineage);
    const cx = f.rev({ authorship: { author: "Codex", commit: f.d }, authorshipEvidence: seal, contributors: undefined, reviewerSession: undefined });
    assert.deepEqual(approvalIntegrity(f.reg(cx).entries[0], cx, f.reg(cx)), []);
    assert.deepEqual(verifiedAuthorship(ID, cx, { reviewer: "Claude", reviewerSession: S.writer }).problems, [], "Codex-written: no Claude session is excluded");
    assert.match(verifiedAuthorship(ID, cx, { reviewer: "Codex" }).problems.join(), /only Claude may review/);
    assert.deepEqual(verifiedAuthorship(ID, f.rev(), { reviewer: "Codex" }).problems, []);
    assert.match(verifiedAuthorship(ID, f.rev(), { reviewer: "Codex", reviewerSession: S.reviewer }).problems.join(), /Codex decision carries no Claude session/);
  } finally { f.done(); }
});

test("control: content failing the automatic teaching checks is never shown as approved, whoever reviewed it", () => {
  const m = moduleFor("MATH.number.equivalent-fractions")!, s = m.strategies.find((x) => !teachingEligibility(m, x).eligible)!;
  assert.ok(s, "a strategy that fails teachingEligibility");
  const reg = JSON.parse(JSON.stringify(explanationRegistry())) as ExplanationRegistry;
  const e = reg.entries.find((x) => x.id === explanationId(m.competency, s.id))!, v = e.revisions.find((x) => x.contentHash === contentHash(m.competency, s))!;
  const l = recordedLineages(root).get(`${e.id}@${v.contentHash}`);
  if (l?.seal && l.contributors) { v.authorshipEvidence = l.seal; v.contributors = l.contributors; v.authorship = { author: l.seal.author, commit: l.points.at(-1)!.commits.at(-1)! }; }
  Object.assign(v, { status: "approved", reviewer: "Claude", reviewerRole: "ai-reviewer", reviewedAt: AT, reviewerSession: S.reviewer, provenance: { source: "independent-ai", by: "Claude", at: AT, note: "t" }, scope: ["demonstration", "supervised-evaluation"] });
  v.approvalDigest = approvalDigest(e.id, v);
  const ce = contentEligibility(m, s, { competency: m.competency, mode: "supervised-evaluation", usage: "lesson" }, reg);
  assert.equal(ce.independentlyApproved, false);
  assert.match(ce.checks.find((c) => c.check === "integrity")!.detail, /automatic teaching checks failed/);
});

test("decide refuses a Claude session that wrote the revision, and a Claude review with no session (nothing written)", () => {
  const lineages = recordedLineages(root), reg = explanationRegistry();
  const me = "session_014AeEbTTEB8Ly4fcvgh9VDH";
  const pick = reg.entries.flatMap((e) => e.revisions.map((r) => ({ e, r, l: lineages.get(`${e.id}@${r.contentHash}`) }))).find(({ e, r, l }) => {
    const m = moduleFor(e.competency), s = e.strategy === "chapter" ? null : m?.strategies.find((x) => x.id === e.strategy);
    return r.status === "pending_review" && !r.authorshipUnresolved && l?.contributors?.sessions.includes(me) && l.seal?.author === "Claude" && m && s && contentHash(m.competency, s) === r.contentHash;
  });
  assert.ok(pick, "a pending Claude-written revision this session contributed to");
  const file = join(root, "content/learning/explanation-review.v1.json"), before = readFileSync(file, "utf8");
  const run = (extra: string[]) => spawnSync(process.execPath, ["--import", "tsx", join(root, "packages/learning/scripts/explanation-review.ts"), "decide", pick!.e.id, "--status", "approved", "--reviewer", "Claude",
    "--author", "Claude", "--author-commit", pick!.r.authorship!.commit, "--hash", pick!.r.contentHash, "--note", "self-review attempt", ...extra], { cwd: join(root, "frontend"), encoding: "utf8" });
  const self = run(["--session", `https://claude.ai/code/${me}`]);
  assert.notEqual(self.status, 0);
  assert.match(self.stderr, /contributed to this revision/);
  const none = run([]);
  assert.notEqual(none.status, 0);
  assert.match(none.stderr, /needs the reviewing session/);
  assert.equal(readFileSync(file, "utf8"), before, "nothing written");
});

test("the committed report: every session seal matches its lineage seal", () => {
  const lineages = recordedLineages(root);
  let n = 0;
  for (const [k, l] of lineages) {
    if (!l.contributors || !l.seal) continue;
    const [id, hash] = [k.slice(0, k.lastIndexOf("@")), k.slice(k.lastIndexOf("@") + 1)];
    assert.deepEqual(verifiedAuthorship(id, { contentHash: hash, authorship: { author: l.seal.author, commit: l.points.at(-1)!.commits.at(-1)! }, authorshipEvidence: l.seal, contributors: l.contributors }, {}).problems.filter((p) => /session/.test(p)), [], k);
    n++;
  }
  assert.ok(n > 1000, `${n} session seals`);
  void modules;
});

test("independent-session@1 on a traced history: check-question and regenerated-source sessions are contributors", { timeout: 300_000 }, async () => {
  const r = repo();
  try {
    mkdirSync(join(r.dir, "packages/learning/src"), { recursive: true });
    const lesson = (t: string, check: string) => writeFileSync(join(r.dir, "packages/learning/src/content.ts"), `export const modules = [{ competency: "M", title: "M", chapter: [], strategies: [{ id: "a", title: ${JSON.stringify(t)}, kind: "procedural", needs: [], screens: [{ text: [${JSON.stringify(t)}] }], guided: "", check: ${JSON.stringify(check)} }] }];\nexport const question = () => { throw new Error("none"); };\n`);
    lesson("one", "q1"); r.commit("Write" + trailer(S.writer));
    lesson("one", "q2"); r.commit("Change the check question" + trailer(S.checker));
    r.g("checkout", "-q", "-b", "fix/regen");
    writeFileSync(join(r.dir, "content/source.json"), "2"); r.commit("Change the source" + trailer(S.regen));
    lesson("two", "q2"); r.commit("Regenerate and re-certify (regen-commit)", "github-actions[bot] <b@x>");
    r.g("checkout", "-q", "main"); r.g("merge", "-q", "--no-ff", "-m", "Merge pull request #1 from o/fix/regen", "fix/regen");
    const { lineages } = await traceLineage(r.dir, join(root, "frontend/node_modules"), { ref: "main", jobs: 1 });
    const t = lineages.get("M#a")!;
    assert.equal(t.author, "Claude", t.problems.join());
    const s = lineageSessions(gitIn(r.dir), t.points.flatMap((p) => p.producers.map((x) => x.commit)));
    assert.deepEqual(s, { sessions: [S.checker, S.regen, S.writer].sort(), complete: true, unsessioned: [] });
  } finally { rmSync(r.dir, { recursive: true, force: true }); }
});
