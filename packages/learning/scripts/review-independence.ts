/**
 * independent-session@1: a Claude-written explanation revision may be decided by Claude only from a session that wrote
 * none of it (owner decision, 12 Dec 2026: lesson approval must not depend on Codex; the writer still never approves its
 * own work). Everything here is read from git, never from registry text:
 *   - the revision's contributing sessions: the Claude-Session trailers of EVERY commit of its verified lineage
 *     (authorship-lineage@1: every change point's producing commits, including the source changes behind regenerated
 *     content and changes to its guided and check questions, which are part of the content hash). A lineage commit with no
 *     readable Claude-Session trailer leaves the set incomplete: no Claude session can be shown independent (Codex only).
 *   - the decision's session: the Claude-Session trailer of the commit that records the decision, found as the first
 *     commit (since the revision's last change point) that adds the approval's digest to the registry. Its distinct
 *     Claude-Session trailers must be exactly the session named on the decision.
 * Fails closed: a shallow repository, a commit that cannot be read, a decision not yet committed.
 */
import { execFileSync } from "node:child_process";
import { BOT, gitIn, type Git } from "./authorship-lineage";
import { approvalDigest, contributorsSeal, sessionId, verifiedAuthorship, type AuthorshipLineage, type AuthorshipSeal, type ExplanationRegistry, type ExplanationRevision, type SessionSeal } from "../src/explanation-review";

export const REGISTRY = "content/learning/explanation-review.v1.json";

/** The Claude sessions a commit message names in Claude-Session trailers, and trailer values that are not a session id. */
export function commitSessions(body: string): { sessions: string[]; malformed: string[] } {
  const sessions: string[] = [], malformed: string[] = [];
  for (const m of body.matchAll(/^Claude-Session:[ \t]*(.*)$/gim)) { const s = sessionId(m[1]); if (s) sessions.push(s); else malformed.push(m[1].trim()); }
  return { sessions: [...new Set(sessions)].sort(), malformed };
}

/** Commit messages, read from git in one call (throws when a commit is missing, e.g. a shallow clone). */
export function commitBodies(git: Git, commits: string[]): Map<string, string> {
  const out = new Map<string, string>();
  const uniq = [...new Set(commits)];
  for (let i = 0; i < uniq.length; i += 500) {
    const raw = git("log", "--no-walk=unsorted", "--format=%H%x00%an%x00%B%x01", ...uniq.slice(i, i + 500));
    for (const rec of raw.split("\x01")) { const [h, an, ...b] = rec.replace(/^\n/, "").split("\0"); if (h) out.set(h.trim(), `${b.join("\0")}\0${an}`); }
  }
  for (const c of uniq) if (!out.has(c)) throw new Error(`${c} cannot be read`);
  return out;
}

/** The contributing sessions of a set of lineage commits: complete only when every commit names a session and none is malformed. */
export function lineageSessions(git: Git, commits: string[], bodies = commitBodies(git, commits)): { sessions: string[]; complete: boolean; unsessioned: string[] } {
  const sessions = new Set<string>(), unsessioned: string[] = [];
  for (const c of new Set(commits)) {
    const [body] = bodies.get(c)!.split("\0");
    const s = commitSessions(body);
    s.sessions.forEach((x) => sessions.add(x));
    if (!s.sessions.length || s.malformed.length) unsessioned.push(c);
  }
  return { sessions: [...sessions].sort(), complete: !unsessioned.length, unsessioned };
}

/** A record of the reconciliation report (docs/audits/explanation-authorship.v1.json) that can carry a session seal. */
export interface ReportRecord { id: string; hash: string; evidence?: AuthorshipLineage; seal?: AuthorshipSeal; contributors?: SessionSeal }
/** Seal the contributing sessions of every report record with a lineage seal (in the report, beside that seal; `decide`
 *  copies both into the registry when it records a decision). Registry revisions that carry a lineage seal (decided ones)
 *  are sealed too. Returns counts. */
export function sealContributors(git: Git, records: ReportRecord[], reg?: ExplanationRegistry): { sealed: number; complete: number } {
  const bodies = commitBodies(git, records.flatMap((x) => x.evidence?.points.flatMap((p) => p.commits) ?? []));
  let sealed = 0, complete = 0;
  const byKey = new Map(records.map((x) => [`${x.id}@${x.hash}`, x]));
  for (const x of records) {
    delete x.contributors;
    if (!x.seal || !x.evidence) continue;
    const s = lineageSessions(git, x.evidence.points.flatMap((p) => p.commits), bodies);
    x.contributors = contributorsSeal(x.id, x.hash, x.seal, s.sessions, s.complete);
    sealed++; if (s.complete) complete++;
  }
  if (reg) for (const e of reg.entries) for (const r of e.revisions) {
    const x = byKey.get(`${e.id}@${r.contentHash}`);
    if (!r.authorshipEvidence) { delete r.contributors; continue; }
    if (x?.contributors && x.seal?.digest === r.authorshipEvidence.digest) r.contributors = x.contributors; else delete r.contributors;
  }
  return { sealed, complete };
}

/** A Claude decision on a Claude-written revision (the decisions independent-session@1 governs). */
export const sessionDecision = (r: ExplanationRevision) => r.provenance.source === "independent-ai" && r.reviewer === "Claude" && (r.authorship?.author === "Claude" || r.reviewerSession !== undefined);

/** The commit that recorded an approval: the first commit after `since` (the revision's last change point) adding its digest. */
export function decisionCommit(git: Git, digest: string, since: string | null): string | null {
  const range = since ? [`${since}..HEAD`] : ["HEAD"];
  const out = git("log", "--reverse", "--format=%H", `-S${digest}`, ...range, "--", REGISTRY).trim().split("\n").filter(Boolean);
  return out[0] ?? null;
}

/**
 * Verify from git: every contributing-session seal against the trailers of its lineage's commits, and every approved
 * Claude decision on Claude-written content against the commit that recorded it (its reviewer session is that commit's
 * only Claude-Session trailer, and no commit of the revision's lineage carries it).
 */
export function verifyIndependence(root: string, reg: ExplanationRegistry, lineages: ReadonlyMap<string, AuthorshipLineage & { seal?: AuthorshipSeal; contributors?: SessionSeal }>, o: { fetchIfShallow?: boolean; log?: (s: string) => void } = {}): { problems: string[]; decisions: number; seals: number } {
  const git = gitIn(root), problems: string[] = [];
  const decisions = reg.entries.flatMap((e) => e.revisions.filter(sessionDecision).map((r) => ({ e, r })));
  // every session seal: the registry's (decided revisions) and the report's (each with its lineage seal)
  const sealed = reg.entries.flatMap((e) => e.revisions.map((r) => {
    const l = lineages.get(`${e.id}@${r.contentHash}`);
    return { e, r: r.contributors ? r : { ...r, authorshipEvidence: r.authorshipEvidence ?? l?.seal, contributors: l?.contributors } };
  }).filter(({ r }) => r.contributors));
  if (git("rev-parse", "--is-shallow-repository").trim() !== "false") {
    if (!decisions.length) return { problems, decisions: 0, seals: 0 }; // nothing rests on history in a shallow checkout
    if (!o.fetchIfShallow) return { problems: ["shallow repository: Claude-session decisions cannot be verified (fetch the full history)"], decisions: decisions.length, seals: 0 };
    o.log?.("verify-git: fetching history to verify Claude-session decisions\n");
    execFileSync("git", ["-C", root, "fetch", "-q", "--unshallow", "origin"], { stdio: "inherit" });
  }
  const all = sealed.flatMap(({ e, r }) => lineages.get(`${e.id}@${r.contentHash}`)?.points.flatMap((p) => p.commits) ?? []);
  let bodies: Map<string, string>;
  try { bodies = commitBodies(git, all); } catch (err) { return { problems: [`independent-session@1: ${(err as Error).message}`], decisions: decisions.length, seals: 0 }; }
  for (const { e, r } of sealed) {
    const l = lineages.get(`${e.id}@${r.contentHash}`);
    if (!l) { problems.push(`${e.id} ${r.contentHash.slice(7, 19)}: contributing sessions sealed without a recorded lineage`); continue; }
    const s = lineageSessions(git, l.points.flatMap((p) => p.commits), bodies);
    for (const p of verifiedAuthorship(e.id, r, { lineage: l, sessions: s }).problems) problems.push(`${e.id} ${r.contentHash.slice(7, 19)}: ${p}`);
  }
  for (const { e, r } of decisions) {
    const at = `${e.id} ${r.contentHash.slice(7, 19)}`;
    const l = lineages.get(`${e.id}@${r.contentHash}`) ?? null;
    let s: { sessions: string[]; complete: boolean } | undefined;
    try { s = l ? lineageSessions(git, l.points.flatMap((p) => p.commits)) : undefined; } catch (err) { problems.push(`${at}: ${(err as Error).message}`); continue; }
    for (const p of verifiedAuthorship(e.id, r, { reviewer: r.reviewer, reviewerSession: r.reviewerSession, lineage: l, ...(s ? { sessions: s } : {}) }).problems) problems.push(`${at}: ${p}`);
    if (r.status !== "approved") continue; // a refusal shows less; only an approval needs its recording commit proven
    if (!r.approvalDigest || r.approvalDigest !== approvalDigest(e.id, r)) { problems.push(`${at}: approval digest does not match the decision`); continue; }
    const c = decisionCommit(git, r.approvalDigest, l?.points.at(-1)?.at ?? null);
    if (!c) { problems.push(`${at}: the decision is not recorded in a commit of this history (commit it with its Claude-Session trailer)`); continue; }
    const [body, an] = commitBodies(git, [c]).get(c)!.split("\0");
    const t = commitSessions(body);
    if (BOT(an, body)) problems.push(`${at}: the decision was recorded by a bot commit ${c.slice(0, 8)}`);
    if (t.malformed.length || t.sessions.length !== 1 || t.sessions[0] !== sessionId(r.reviewerSession))
      problems.push(`${at}: the decision commit ${c.slice(0, 8)} carries ${t.sessions.length ? `Claude-Session ${t.sessions.join(", ")}` : "no Claude-Session trailer"}${t.malformed.length ? " (and a malformed one)" : ""}, not the decision's session ${r.reviewerSession ?? "(none)"}`);
    if (s && sessionId(r.reviewerSession) && s.sessions.includes(sessionId(r.reviewerSession)!)) problems.push(`${at}: the reviewer session wrote a commit of this revision's lineage`);
  }
  return { problems, decisions: decisions.length, seals: sealed.length };
}
