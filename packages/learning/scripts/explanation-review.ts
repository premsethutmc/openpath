/**
 * explanation-review@1 tooling: the registry of explanation reviews (content/learning/explanation-review.v1.json).
 * Every change it makes is a file change reviewed in a pull request; nothing here approves anything by itself.
 *
 *   node --import tsx packages/learning/scripts/explanation-review.ts status
 *   … sync                      register every explanation's current revision; a changed explanation gets a new revision
 *                               (pending_review, superseding the last one): the earlier decision no longer applies
 *   … screen <matrix.json>      record AI screening (Milestone 2 closure matrix) on revisions that only the registry has
 *                               touched: ready → pending_review, revision → revision_required, demo → demo_only,
 *                               unsafe → blocked. Screening is never an approval.
 *   … decide <id> --status <approved|revision_required|demo_only|blocked> --reviewer <authorised id> --note "<what was checked>"
 *                               an independent AI decision adds --author, --author-commit and --hash; it is refused unless
 *                               verifiedAuthorship() accepts the revision with git history traced again ([--ref HEAD]). Only
 *                               approved needs passing teaching checks; revision_required/demo_only may be recorded on content whose
 *                               checks are incomplete; content the checks confirm wrong (claim-false, result-mismatch) is refused
 *                               unless --status blocked. List reviewers in
 *                               "reviewers" (added by a reviewed change from the product owner, never by this tool).
 *                               Claude deciding a Claude-written revision adds --session <its own session id> (independent-session@1,
 *                               scripts/review-independence.ts): refused when that session wrote any commit of the revision's lineage.
 *                               The decision must then be committed with that session as the commit's only Claude-Session trailer.
 *   … check                     validate the registry against the content, and (full history) the Claude-session decisions
 *                               against git (exit 1 on any problem)
 *   … verify-git                only the git verification of Claude-session decisions (CI; fetches history when one exists)
 *
 * The educator-review packet is written by frontend/scripts/explanation-review-packet.mts (it needs the scenarios).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { teachingEligibility } from "../src/teaching-contract";
import { modules } from "../src/content";
import { gitIn, recordedLineages, traceLineage } from "./authorship-lineage";
import { lineageSessions, verifyIndependence } from "./review-independence";
import { addressedMisconception, approvalDigest, verifiedAuthorship, sessionId, chapterExplanation, confirmedUnsafe, contentHash, explanationBlocklist, explanationId, isMisconceptionSpecific, validateRegistry, type Blocklist, type ExplanationRegistry, type ExplanationRevision, type ReviewStatus } from "../src/explanation-review";

const root = join(import.meta.dirname, "../../..");
const file = join(root, "content/learning/explanation-review.v1.json");
const blockFile = join(import.meta.dirname, "../../../content/learning/explanation-blocklist.v1.json");
const BLOCK_NOTE = "Blocked explanation revisions (explanation-review@1). A revision listed here is refused in every teaching mode whatever the registry says. Entries are added when a revision is blocked; removing one is a deliberate, reviewed change. Correcting a blocked explanation means new content (a new revision), never unblocking the old one.";
const loadBlock = (): Blocklist => JSON.parse(readFileSync(blockFile, "utf8"));
const saveBlock = (b: Blocklist) => writeFileSync(blockFile, JSON.stringify({ ...b, note: BLOCK_NOTE }, null, 1) + "\n");
/** Every explanation of every module: its strategies and its concept section. */
const explanations = () => modules.flatMap((m) => [...m.strategies, ...(m.chapter.length ? [chapterExplanation(m)] : [])].map((s) => ({ m, s })));
const NOTE = "The explanation-review registry (explanation-review@1, packages/learning/src/explanation-review.ts), maintained with packages/learning/scripts/explanation-review.ts. One record per explanation; each decision applies to one exact content revision (sha256). Independent AI decisions require the other authorised AI and verified authorship for the exact revision; only an approval also requires passing teaching checks, and content the checks confirm wrong (claim-false, result-mismatch) is blocked. Automated screening alone is not approval.";
const load = (): ExplanationRegistry => JSON.parse(readFileSync(file, "utf8"));
const save = (r: ExplanationRegistry) => writeFileSync(file, JSON.stringify({ ...r, note: NOTE }, null, 1) + "\n");
const now = () => new Date().toISOString();
const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
const [cmd, ...rest] = process.argv.slice(2);

if (cmd === "sync") {
  const r = load();
  let added = 0, revised = 0;
  const selected = arg("competency")?.split(",");
  for (const { m, s } of explanations().filter(({m}) => !selected || selected.includes(m.competency))) {
    {
      const id = explanationId(m.competency, s.id), hash = contentHash(m.competency, s);
      let e = r.entries.find((x) => x.id === id);
      if (!e) {
        r.entries.push((e = { id, subject: "mathematics", competency: m.competency, strategy: s.id, intervention: s.kind, misconceptionSpecific: isMisconceptionSpecific(s), addresses: addressedMisconception(s), revisions: [] }));
        added++;
      }
      e.intervention = s.kind;
      e.misconceptionSpecific = isMisconceptionSpecific(s);
      e.addresses = addressedMisconception(s);
      if (e.revisions.some((x) => x.contentHash === hash)) continue;
      const last = e.revisions.at(-1);
      e.revisions.push({ contentHash: hash, status: "pending_review", provenance: { source: "registry", by: "explanation-review sync", at: now(), note: last ? `content changed: the decision on ${last.contentHash.slice(0, 19)} (${last.status}) no longer applies; review again` : "registered: not yet screened or reviewed" }, reviewerRole: "none", knownIssues: [], scope: ["demonstration"], ...(last ? { supersedes: last.contentHash } : {}) });
      if (last) revised++;
    }
  }
  r.entries.sort((a, b) => a.id.localeCompare(b.id));
  save(r);
  console.log(`sync: ${added} explanation(s) registered, ${revised} changed explanation(s) given a new revision; ${r.entries.length} records`);
} else if (cmd === "screen") {
  const rows = JSON.parse(readFileSync(rest[0], "utf8")) as { cid: string; strategy: string; classification: string; notes: string }[];
  const map: Record<string, ReviewStatus> = { "ready for supervised educational evaluation": "pending_review", "requires teaching-content revision": "revision_required", "demonstration-only": "demo_only", "mathematically unsupported or unsafe": "blocked" };
  const r = load();
  let n = 0;
  for (const row of rows) {
    const e = r.entries.find((x) => x.id === explanationId(row.cid, row.strategy));
    if (!e) throw new Error(`screen: no record for ${row.cid}#${row.strategy}`);
    const cur = e.revisions.at(-1)!;
    if (e.revisions.length !== 1 || cur.provenance.source !== "registry") continue; // screening applies to the revision it reviewed only; a later decision stands
    const status = map[row.classification];
    if (!status) throw new Error(`screen: unknown classification ${row.classification}`);
    Object.assign(cur, {
      status,
      provenance: { source: "ai-screening", by: "Milestone 2 closure audit (three independent AI reviews, machine data; errors verified by hand)", at: "2026-10-31T00:00:00.000Z", note: `screening: ${row.classification}. Not an educator review.`, ref: "docs/milestone-2/closure/03-TEACHING-CONTENT-MATRIX.md" },
      reviewerRole: "ai-reviewer",
      knownIssues: status === "pending_review" ? [] : [row.notes],
      scope: ["demonstration"],
    } satisfies Partial<ExplanationRevision>);
    if (status === "blocked") { const b = loadBlock(); if (!b.entries.some((x) => x.id === e.id && x.contentHash === cur.contentHash)) { b.entries.push({ id: e.id, contentHash: cur.contentHash, reason: row.notes, blockedAt: "2026-10-31T00:00:00.000Z", by: "Milestone 2 closure audit (AI screening, error verified by hand)" }); saveBlock(b); } }
    n++;
  }
  save(r);
  console.log(`screen: ${n} revision(s) given an AI screening classification`);
} else if (cmd === "decide") void (async () => {
  const [id] = rest;
  const status = arg("status") as ReviewStatus, reviewer = arg("reviewer"), note = arg("note");
  if (!id || !status || !reviewer || !note) throw new Error("decide <id> --status <s> --reviewer <id> --note <text>");
  if (!["approved", "revision_required", "demo_only", "blocked"].includes(status)) throw new Error(`decide: ${status} is not a review decision`);
  const r = load();
  const who = r.reviewers.find((x) => x.id === reviewer);
  if (!who) throw new Error(`decide: ${reviewer} is not authorised in this registry`);
  const e = r.entries.find((x) => x.id === id);
  const m = modules.find((x) => x.competency === e?.competency), s = e?.strategy === "chapter" && m ? chapterExplanation(m) : m?.strategies.find((x) => x.id === e?.strategy);
  if (!e || !m || !s) throw new Error(`decide: no explanation ${id}`);
  const hash = contentHash(m.competency, s);
  const cur = e.revisions.find((x) => x.contentHash === hash);
  if (!cur) throw new Error(`decide: the current revision of ${id} is not registered (run sync)`);
  if (cur.status === "blocked" || explanationBlocklist().entries.some((b) => b.id === id && b.contentHash === hash)) throw new Error(`decide: ${id} at this revision is blocked; correct the content (a new revision) instead of unblocking it`);
  const history = { ...cur };
  if (who.role === "ai-reviewer") {
    const author = arg("author"), commit = arg("author-commit");
    if (!author || !commit || arg("hash") !== hash || cur.authorship?.author !== author || cur.authorship.commit !== commit)
      throw new Error("Independent review needs the recorded authorship of this exact revision: --author, --author-commit and --hash must match it");
    const session = arg("session");
    if (session !== undefined && !sessionId(session)) throw new Error(`decide: --session ${session} is not a Claude session id (session_…)`);
    const reviewerSession = session === undefined ? undefined : sessionId(session)!;
    const lineage = recordedLineages(root).get(`${id}@${hash}`) ?? null;
    // the seals live in the report until a decision is recorded; then they are copied into the registry beside the decision
    const sealed = { ...cur, authorshipEvidence: cur.authorshipEvidence ?? lineage?.seal, contributors: cur.contributors ?? lineage?.contributors };
    const recorded = verifiedAuthorship(id, sealed, { reviewer, reviewerSession, lineage });
    if (!recorded.eligible) throw new Error(`Independent review refused: ${recorded.problems.join("; ")}`);
    // verified-authorship@1: the recorded evidence, and git history traced again now, must agree (the same contract as attribution and approval integrity)
    const { lineages } = await traceLineage(root, join(root, "frontend/node_modules"), { ref: arg("ref") ?? "HEAD", ids: new Set([id]) });
    const t = lineages.get(id);
    const traced = { author: t?.author ?? "unknown", contentHash: t?.contentHash ?? null, problems: t?.problems ?? ["no lineage at this ref"], points: (t?.points ?? []).map((p) => ({ at: p.at, to: p.to, commits: p.producers.map((x) => x.commit) })) };
    // independent-session@1: the sessions that wrote it, read again from the trailers of the traced lineage's commits
    const sessions = sealed.contributors || reviewerSession ? lineageSessions(gitIn(root), traced.points.flatMap((p) => p.commits)) : undefined;
    const v = verifiedAuthorship(id, sealed, { reviewer, reviewerSession, lineage, traced, ...(sessions ? { sessions } : {}) });
    if (!v.eligible) throw new Error(`Independent review refused: ${v.problems.join("; ")}`);
    cur.authorshipEvidence = sealed.authorshipEvidence;
    if (sealed.contributors) cur.contributors = sealed.contributors; else delete cur.contributors;
    // only a positive approval needs passing teaching checks; confirmed unsafe content is blocked, never an ordinary revision
    if (status === "approved" && !teachingEligibility(m, s).eligible) throw new Error("Automatic teaching checks failed");
    const unsafe = confirmedUnsafe(m, s);
    if (status !== "blocked" && unsafe.length) throw new Error(`Automatic teaching checks confirm unsafe content (${unsafe.join("; ")}): record --status blocked`);
    const at = now();
    delete cur.reviewerSession;
    Object.assign(cur, { status, reviewerRole: "ai-reviewer", reviewer, reviewedAt: at, ...(reviewerSession ? { reviewerSession } : {}),
      provenance: { source: "independent-ai", by: reviewer, at, note, ref: commit },
      knownIssues: status === "approved" ? [] : [note], scope: status === "approved" ? ["demonstration","supervised-evaluation"] : ["demonstration"] });
    if (reviewerSession) console.log(`decide: commit this change with the trailer "Claude-Session: https://claude.ai/code/${reviewerSession}" (and no other Claude-Session); check verifies it from git`);
  } else
  Object.assign(cur, { status, provenance: { source: "educator", by: reviewer, at: now(), note, ref: `previous: ${history.status} (${history.provenance.source})` }, reviewerRole: "educator", reviewer, reviewedAt: now(), knownIssues: status === "approved" ? [] : [note], scope: status === "approved" ? ["demonstration", "supervised-evaluation"] : ["demonstration"] });
  cur.approvalDigest = status === "approved" ? approvalDigest(id, cur) : undefined;
  save(r);
  if (status === "blocked") { const b = loadBlock(); b.entries.push({ id, contentHash: hash, reason: note, blockedAt: now(), by: reviewer }); saveBlock(b); }
  console.log(`decide: ${id} ${hash.slice(0, 19)} → ${status} by ${reviewer}`);
})();
else if (cmd === "check") {
  const reg = load(), lineages = recordedLineages(root);
  const problems = validateRegistry(reg, modules, undefined, lineages);
  if (gitIn(root)("rev-parse", "--is-shallow-repository").trim() === "false") problems.push(...verifyIndependence(root, reg, lineages).problems);
  else console.log("check: shallow repository, Claude-session decisions not verified from git (run verify-git)");
  for (const p of problems) console.log(p);
  console.log(problems.length ? `${problems.length} problem(s)` : "explanation-review registry OK");
  if (problems.length) process.exit(1);
} else if (cmd === "verify-git") {
  const v = verifyIndependence(root, load(), recordedLineages(root), { fetchIfShallow: !!process.env.CI, log: (x) => process.stderr.write(x) });
  for (const p of v.problems) console.log(p);
  console.log(v.problems.length ? `${v.problems.length} problem(s)` : `independent-session@1: ${v.decisions} Claude-session decision(s) and ${v.seals} session seal(s) verified from git`);
  if (v.problems.length) process.exit(1);
} else {
  const r = load();
  const cur = modules.flatMap((m) => [...m.strategies, ...(m.chapter.length ? [chapterExplanation(m)] : [])].map((s) => r.entries.find((e) => e.id === explanationId(m.competency, s.id))?.revisions.find((x) => x.contentHash === contentHash(m.competency, s))?.status ?? "unregistered"));
  const counts: Record<string, number> = {};
  for (const c of cur) counts[c] = (counts[c] ?? 0) + 1;
  console.log(JSON.stringify({ explanations: cur.length, current: counts, reviewers: r.reviewers.length }));
}
