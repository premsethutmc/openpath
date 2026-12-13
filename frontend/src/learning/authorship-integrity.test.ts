/**
 * verified-authorship@1 and authorship-lineage@1: independent negative controls for the authorship and review-integrity
 * defects found in #529 (changeset-wide author inference, retained conflicting attribution, a commit SHA taken as proof,
 * inexact recovery usage). Each control is built here, independently of the committed registry's state.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { moduleFor } from "../../../packages/learning/src/content";
import { approvalDigest, approvalIntegrity, authorshipSeal, validateRegistry, type AuthorshipLineage, contentEligibility, contentHash, explanationId, explanationRegistry, verifiedAuthorship, type ExplanationRegistry, type ExplanationRevision } from "../../../packages/learning/src/explanation-review";
import { make } from "../../../packages/learning/src/session";
import { explanationUsage, historicalExplanationUsage, shownExplanations } from "../../../packages/learning/src/explanation-usage";
import { agree, commitSignal, recordedLineages, registryChain, squashSignal, traceLineage } from "../../../packages/learning/scripts/authorship-lineage";
import { modules } from "../../../packages/learning/src/content";

const root = join(import.meta.dirname, "../../..");
const A = "a".repeat(40), B = "b".repeat(40), C = "c".repeat(40), H = `sha256:${"d".repeat(64)}`, H2 = `sha256:${"e".repeat(64)}`;
const rev = (o: Partial<ExplanationRevision> = {}): ExplanationRevision => ({ contentHash: H, status: "pending_review", provenance: { source: "registry", by: "t", at: "2026-12-01T00:00:00.000Z", note: "fixture" }, reviewerRole: "none", knownIssues: [], scope: ["demonstration"], ...o });
const ID = "MATH.x#y";
const L = (): AuthorshipLineage => ({ ref: C, points: [{ at: B, to: H, commits: [A] }] });
const good = () => rev({ authorship: { author: "Claude", commit: A }, authorshipEvidence: authorshipSeal(ID, H, "Claude", L()) });

test("the contract accepts only lineage-verified authorship, and only the other AI as reviewer", () => {
  const v = verifiedAuthorship(ID, good(), { reviewer: "Codex", lineage: L() });
  assert.deepEqual([v.eligible, v.author, v.reviewer], [true, "Claude", "Codex"]);
  assert.equal(verifiedAuthorship(ID, good(), { reviewer: "Claude", lineage: L() }).eligible, false, "an AI never reviews its own revision");
  assert.equal(verifiedAuthorship(ID, good(), { lineage: null }).eligible, false, "a seal whose lineage is missing is refused where lineages can be read");
});

test("control: a valid-looking commit SHA and matching registry fields are not proof (no evidence)", () => {
  const r = rev({ authorship: { author: "Claude", commit: A } });
  assert.equal(verifiedAuthorship(ID, r, { reviewer: "Codex" }).eligible, false);
  assert.match(verifiedAuthorship(ID, r).problems.join(), /no lineage evidence/);
});

test("control: an unrelated commit SHA (did not produce the content) is refused", () => {
  const r = good(); r.authorship!.commit = "f".repeat(40);
  assert.match(verifiedAuthorship(ID, r, { lineage: L() }).problems.join(), /did not produce this content/);
});

test("control: retained conflicting attribution is not actionable", () => {
  const r = good(); r.authorshipEvidence = authorshipSeal(ID, H, "Codex", L());
  assert.match(verifiedAuthorship(ID, r).problems.join(), /conflicts with lineage author/);
  const u = good(); u.authorshipUnresolved = { reason: "recorded Claude conflicts with history (mixed)", asOf: C };
  assert.equal(verifiedAuthorship(ID, u, { reviewer: "Codex" }).eligible, false, "an unresolved mark wins over a well-formed record");
});

test("control: stale hashes (evidence for another revision) are refused", () => {
  const r = good(); r.contentHash = H2;
  assert.match(verifiedAuthorship(ID, r, { lineage: L() }).problems.join(), /stale hash/);
});

test("control: malformed lineage is refused (empty, bad commit, repeated change point, tampered digest, cyclic registry chain)", () => {
  const bad: ((l: AuthorshipLineage, r: ExplanationRevision) => void)[] = [
    (l) => { l.points = []; },
    (l) => { l.points[0].at = "HEAD"; },
    (l) => { l.points.unshift({ at: B, to: H2, commits: [A] }); },
    (l) => { l.points[0].commits.push(C); },
    (_, r) => { (r.authorshipEvidence as { rule: string }).rule = "authorship@0"; },
  ];
  for (const f of bad) { const r = good(), l = L(); f(l, r); assert.equal(verifiedAuthorship(ID, r, { lineage: l }).eligible, false); }
  assert.match(registryChain([{ contentHash: H, supersedes: H2 }, { contentHash: H2, supersedes: H }], H).problem ?? "", /cyclic/);
  assert.match(registryChain([{ contentHash: H, supersedes: H2 }], H).problem ?? "", /does not hold/);
});

test("control: git history traced again must reproduce the evidence", () => {
  const points = L().points, lineage = L();
  assert.equal(verifiedAuthorship(ID, good(), { lineage, traced: { author: "Claude", contentHash: H, points, problems: [] } }).eligible, true);
  assert.equal(verifiedAuthorship(ID, good(), { lineage, traced: { author: "mixed", contentHash: H, points, problems: [] } }).eligible, false);
  assert.equal(verifiedAuthorship(ID, good(), { lineage, traced: { author: "Claude", contentHash: H, points: [{ at: B, to: H, commits: [C] }], problems: [] } }).eligible, false);
  assert.equal(verifiedAuthorship(ID, good(), { lineage, traced: { author: "Claude", contentHash: H2, points, problems: [] } }).eligible, false);
});

test("control: a hand-written independent approval without evidence fails integrity, so it is never shown as approved", () => {
  const reg = JSON.parse(JSON.stringify(explanationRegistry())) as ExplanationRegistry;
  const m = moduleFor("MATH.trigonometry.identities")!, s = m.strategies.find((x) => x.id === "reciprocal_pair")!;
  const e = reg.entries.find((x) => x.id === explanationId(m.competency, s.id))!, v = e.revisions.find((x) => x.contentHash === contentHash(m.competency, s))!;
  const at = "2026-12-07T00:00:00.000Z";
  Object.assign(v, { status: "approved", reviewer: "Codex", reviewerRole: "ai-reviewer", reviewedAt: at, authorship: { author: "Claude", commit: A }, provenance: { source: "independent-ai", by: "Codex", at, note: "fixture" }, scope: ["demonstration", "supervised-evaluation"] });
  delete v.authorshipEvidence; delete v.authorshipUnresolved;
  v.approvalDigest = approvalDigest(e.id, v);
  assert.match(approvalIntegrity(e, v, reg).join(), /verified authorship/);
  const ce = contentEligibility(m, s, { competency: m.competency, mode: "supervised-evaluation", usage: "lesson" }, reg);
  assert.equal(ce.independentlyApproved, false);
});

test("control: the decide command refuses an independent decision on unverified authorship (direct bypass)", () => {
  const reg = explanationRegistry();
  const pick = reg.entries.flatMap((e) => e.revisions.map((r) => ({ e, r }))).find(({ e, r }) => r.status === "pending_review" && r.authorship && r.authorshipUnresolved && moduleFor(e.competency) && contentHash(e.competency, e.strategy === "chapter" ? { id: "chapter", title: moduleFor(e.competency)!.title, kind: "conceptual", needs: [], screens: moduleFor(e.competency)!.chapter, guided: "", check: "" } : moduleFor(e.competency)!.strategies.find((s) => s.id === e.strategy)!) === r.contentHash);
  assert.ok(pick, "the committed registry has a current revision whose recorded authorship is unresolved");
  const file = join(root, "content/learning/explanation-review.v1.json"), before = readFileSync(file, "utf8");
  const run = spawnSync(process.execPath, ["--import", "tsx", join(root, "packages/learning/scripts/explanation-review.ts"), "decide", pick!.e.id, "--status", "approved", "--reviewer", pick!.r.authorship!.author === "Claude" ? "Codex" : "Claude",
    "--author", pick!.r.authorship!.author, "--author-commit", pick!.r.authorship!.commit, "--hash", pick!.r.contentHash, "--note", "bypass attempt"], { cwd: join(root, "frontend"), encoding: "utf8" });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /Independent review refused: authorship unresolved/);
  assert.equal(readFileSync(file, "utf8"), before, "nothing written");
});

test("the committed registry: every seal matches its recorded lineage, and an unresolved revision is never actionable", () => {
  const lineages = recordedLineages(root);
  assert.ok(lineages.size > 0, "the reconciliation report records lineages");
  assert.deepEqual(validateRegistry(explanationRegistry(), modules, undefined, lineages), []);
  for (const e of explanationRegistry().entries) for (const r of e.revisions) if (r.authorshipUnresolved) assert.equal(verifiedAuthorship(e.id, r, { lineage: lineages.get(`${e.id}@${r.contentHash}`) ?? null }).eligible, false);
});

test("signals are per commit: mixed, unmarked, codex branch, squash segments", () => {
  assert.equal(commitSignal("Fix\n\nClaude-Session: x", "fix/a", true).signal, "Claude");
  assert.equal(commitSignal("Fix (Codex)\n\nClaude-Session: x", "fix/a", true).signal, "mixed");
  assert.equal(commitSignal("Fix", "fix/a", true).signal, "unknown", "an unmarked commit beside Claude commits is not Claude's");
  assert.equal(commitSignal("Fix", "codex/a", false).signal, "Codex");
  assert.equal(commitSignal("Fix", "codex/a", true).signal, "unknown", "a codex/ branch with Claude commits does not make unmarked commits Codex's");
  assert.equal(squashSignal("T (#9)\n\n* a\n\nClaude-Session: x\n\n* b\n\nplain").signal, "unknown");
  assert.equal(squashSignal("T (#9)\n\n* a\n\nClaude-Session: x\n\n* b\n\nCo-Authored-By: Claude <x>").signal, "Claude");
  assert.deepEqual([agree(["Claude", "Codex"]), agree(["Claude", "unknown"]), agree([])], ["mixed", "unknown", "unknown"]);
});

test("control: duplicated usage telemetry counts once per learner and episode; stale hashes and lesson pages are kept apart", () => {
  const x = `MATH.a#s@${H}`, old = `MATH.a#s@${H2}`;
  const ev = [{ record: "teach", explanation: x }, { record: "teach", explanation: x }, { record: "attempt" }, { record: "teach", explanation: x, episode: "e2" }, { record: "teach", competency: "MATH.a", strategy: "lesson" }];
  const shown = shownExplanations(ev);
  assert.deepEqual(shown, [x, x, "MATH.a#lesson@none"]);
  const u = explanationUsage([shown, [x], [old]], new Set([x]));
  assert.deepEqual(u.current.get(x), { learners: 2, episodes: 3 });
  assert.deepEqual(u.stale.get(old), { learners: 1, episodes: 1 });
  assert.equal(u.pages.size, 1);
});

test("historical demand unions learners by full explanation ID but preserves each revision's episode counts", () => {
  const id = "MATH.a#steps", other = "MATH.a#visual";
  const old = `${id}@${H}`, current = `${id}@${H2}`, separate = `${other}@${H}`;
  const shown = [[old, old, current, separate], [old], [current, current]];
  const exact = explanationUsage(shown, new Set([current, separate]));
  const { demand, diagnostics } = historicalExplanationUsage(shown, new Set([old, current, separate]), new Set([id, other]));
  const d = demand.get(id)!;
  assert.equal(d.learners, 3, "a learner observed on two revisions must not count twice");
  assert.equal(d.revisionEpisodes, 6);
  assert.deepEqual(d.revisions.get(H), exact.stale.get(old));
  assert.deepEqual(d.revisions.get(H2), exact.current.get(current));
  assert.equal(demand.get(other)!.learners, 1, "no transfer within the same competency");
  assert.equal(diagnostics.size, 0);
});

test("historical demand excludes malformed, unknown, retired and page-only observations", () => {
  const id = "MATH.a#steps";
  const known = `${id}@${H}`, unknown = `${id}@${H2}`;
  const retired = `MATH.a#retired@${H2}`, malformed = `${known}\n`, page = `${id}@none`;
  const { demand, diagnostics } = historicalExplanationUsage(
    [[known, retired, retired, unknown, malformed, page], [retired, unknown]],
    new Set([known, retired]), new Set([id]),
  );
  assert.deepEqual([...demand.keys()], [id]);
  assert.equal(demand.get(id)!.revisionEpisodes, 1);
  assert.equal(diagnostics.get(unknown)?.reason, "unknown-revision", "hash belongs to a different strategy");
  assert.equal(diagnostics.get(malformed)?.reason, "malformed-reference");
  assert.equal(diagnostics.get(page)?.reason, "lesson-page");
  assert.deepEqual(diagnostics.get(retired), { reason: "retired-explanation", learners: 2, episodes: 3 });
});

test("the canonical teach record names the exact explanation revision shown", () => {
  const m = moduleFor("MATH.number.integer-multiply")!, s = m.strategies[0];
  const r = make.teach({ learnerId: "l", sessionId: "s", at: "2026-12-01T00:00:00.000Z" }, m.competency, s.id, "recovery") as { explanation?: string };
  assert.equal(r.explanation, `${explanationId(m.competency, s.id)}@${contentHash(m.competency, s)}`);
});

// ── authorship-lineage@1 on a synthetic history ──
function repo() {
  const dir = mkdtempSync(join(tmpdir(), "lineage-"));
  const g = (...a: string[]) => execFileSync("git", ["-C", dir, ...a], { encoding: "utf8", env: { ...process.env, GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@x" } });
  g("init", "-q", "-b", "main"); g("config", "user.name", "t"); g("config", "user.email", "t@x"); g("config", "commit.gpgsign", "false");
  mkdirSync(join(dir, "packages/learning/src"), { recursive: true }); mkdirSync(join(dir, "content"), { recursive: true });
  const lessons: Record<string, string> = {};
  const write = (o: Record<string, string>) => { Object.assign(lessons, o); writeFileSync(join(dir, "packages/learning/src/content.ts"), `export const modules = [{ competency: "M", title: "M", chapter: [], strategies: ${JSON.stringify(Object.entries(lessons).map(([id, t]) => ({ id, title: t, kind: "procedural", needs: [], screens: [{ text: [t] }], guided: "", check: "" })))} }];\nexport const question = () => { throw new Error("none"); };\n`); };
  const commit = (msg: string, author = "Claude <noreply@anthropic.com>") => { g("add", "-A"); g("commit", "-q", "--allow-empty", "--author", author, "-m", msg); return g("rev-parse", "HEAD").trim(); };
  return { dir, g, write, commit, source: (t: string) => writeFileSync(join(dir, "content/source.json"), JSON.stringify(t)) };
}
const CL = "\n\nClaude-Session: https://claude.ai/code/x", HUMAN = "premsethutmc <p@x>", BOTA = "github-actions[bot] <b@x>";

test("authorship-lineage@1: revision-specific producers, false ancestors, regeneration, squash and mixed commits", { timeout: 300_000 }, async () => {
  const r = repo();
  try {
    r.write({ claude: "c1", unmarked: "u1", mixed: "m1", squash: "s1", regenUnmarked: "r1" }); r.commit("Create lessons" + CL);
    r.write({ ancestor: "a1" }); r.commit("Add a lesson", HUMAN); // unmarked direct commit: a false Claude ancestor if trusted
    // PR #1 (fix/one): a Claude commit, an unmarked commit and a mixed commit, each changing a different lesson
    r.g("checkout", "-q", "-b", "fix/one");
    r.write({ claude: "c2", ancestor: "a2" }); r.commit("Claude edit" + CL);
    r.write({ unmarked: "u2" }); r.commit("Hand edit", HUMAN);
    r.write({ mixed: "m2" }); r.commit("Edit (Codex)" + CL);
    r.g("checkout", "-q", "main"); r.g("merge", "-q", "--no-ff", "-m", "Merge pull request #1 from o/fix/one", "fix/one");
    // PR #2 (codex/regen): a Codex source change, regenerated by the bot into a new lesson
    r.g("checkout", "-q", "-b", "codex/regen");
    r.source("v2"); r.commit("Change the source", HUMAN);
    r.write({ regen: "g1" }); r.commit("Regenerate and re-certify (regen-commit)", BOTA);
    r.g("checkout", "-q", "main"); r.g("merge", "-q", "--no-ff", "-m", "Merge pull request #2 from o/codex/regen", "codex/regen");
    // PR #3 (fix/regen2): an unmarked source change regenerated by the bot beside Claude commits
    r.g("checkout", "-q", "-b", "fix/regen2");
    r.source("v3"); r.commit("Tweak the source", HUMAN);
    r.write({ regenUnmarked: "r2" }); r.commit("Regenerate and re-certify (regen-commit)", BOTA);
    r.write({}); r.commit("Docs" + CL);
    r.g("checkout", "-q", "main"); r.g("merge", "-q", "--no-ff", "-m", "Merge pull request #3 from o/fix/regen2", "fix/regen2");
    // squash (#9): one Claude and one unmarked squashed commit
    r.write({ squash: "s2" }); r.commit("Squashed (#9)\n\n* first\n\nClaude-Session: x\n\n* second\n\nplain", HUMAN);
    const { lineages } = await traceLineage(r.dir, join(root, "frontend/node_modules"), { ref: "main", jobs: 1 });
    const a = (id: string) => lineages.get(`M#${id}`)!.author;
    assert.equal(a("claude"), "Claude", "a Claude commit in a mixed pull request still produces a Claude revision");
    assert.equal(a("unmarked"), "unknown", "an unmarked commit's change is not credited to the pull request's Claude commits");
    assert.equal(a("mixed"), "mixed");
    assert.equal(a("ancestor"), "unknown", "a Claude change on top of unmarked content inherits the unmarked ancestor");
    assert.equal(a("regen"), "Codex", "a regenerated revision is credited to the source change it was built from");
    assert.equal(a("regenUnmarked"), "unknown", "a regenerated revision whose source change is unmarked is unresolved");
    assert.equal(a("squash"), "unknown", "squashed commits that disagree leave the squash unresolved");
    const cl = lineages.get("M#claude")!;
    assert.equal(cl.points.length, 2);
    assert.ok(cl.commit && cl.points[1].producers.map((p) => p.commit).includes(cl.commit));
  } finally { rmSync(r.dir, { recursive: true, force: true }); }
});

test("authorship-lineage@1 fails closed on a shallow repository", async () => {
  const r = repo();
  try {
    r.write({ a: "1" }); r.commit("one" + CL); r.write({ a: "2" }); r.commit("two" + CL);
    const shallow = mkdtempSync(join(tmpdir(), "lineage-shallow-"));
    execFileSync("git", ["clone", "-q", "--depth", "1", `file://${r.dir}`, shallow]);
    await assert.rejects(traceLineage(shallow, join(root, "frontend/node_modules"), { ref: "HEAD" }), /shallow/);
    rmSync(shallow, { recursive: true, force: true });
  } finally { rmSync(r.dir, { recursive: true, force: true }); }
});
