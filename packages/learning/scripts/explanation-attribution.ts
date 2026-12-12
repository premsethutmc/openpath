/**
 * Authorship of explanation revisions (explanation-review@1), traced from git history, so that the independent AI review
 * (the OTHER AI than the author) can be recorded. Deterministic for a given <ref>; re-run after any sync.
 *
 *   node --import tsx packages/learning/scripts/explanation-attribution.ts attribute [--ref origin/main] [--baseline <sha>] [--jobs 2] [--dry]
 *       records lineage evidence on every current revision, marks unresolved ones, and writes the reconciliation report
 *       docs/audits/explanation-authorship.v1.json
 *   … sessions   seal the contributing Claude sessions of every lineage in the report (independent-session@1; git reads
 *                only, no re-trace; attribute does this too)
 *   … queue      write docs/LESSON_REVIEW_QUEUE.md (every decidable revision, who may decide it, in priority order)
 *
 * Rule: authorship-lineage@1 (scripts/authorship-lineage.ts): revision-specific evidence from the commits that produced
 * the content and everything it was built on; one author for the whole lineage or it is unresolved. Eligibility is the
 * one contract verifiedAuthorship() (src/explanation-review.ts), shared with `decide` and approval integrity.
 * Reconciliation of a current revision:
 *   - history gives one author and no recorded authorship: recorded, with its evidence (attributed);
 *   - same author, recorded commit produced the content: evidence added (verified);
 *   - same author, recorded commit did not produce it: the old record is kept in the report's history and the producing commit
 *     is recorded (re-attributed, reported); for an approved revision (its approval binds the old record) it is unresolved;
 *   - a different author, or mixed, unknown, conflicting or malformed lineage: authorshipUnresolved is set; a recorded
 *     authorship stays for audit and is not actionable.
 * Nothing here approves anything.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { modules } from "../src/content";
import { latestReleases } from "../src/curricula";
import { assigned } from "../src/curriculum";
import { approvalIntegrity, authorshipSeal, chapterExplanation, contentHash, explanationId, verifiedAuthorship, type ExplanationRegistry, type ExplanationRevision } from "../src/explanation-review";
import { explanationUsage } from "../src/explanation-usage";
import { AUTHORSHIP_REPORT, agree, gitIn, recordedLineages, registryChain, traceLineage, type Lineage } from "./authorship-lineage";
import { sealContributors, type ReportRecord } from "./review-independence";

const root = join(import.meta.dirname, "../../..");
const REG = "content/learning/explanation-review.v1.json";
const REPORT = AUTHORSHIP_REPORT;
const git = gitIn(root);
const arg = (n: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const ref = arg("ref") ?? "origin/main";
const cmd = process.argv[2];
const nodeModules = join(root, "frontend/node_modules");
const current = () => modules.flatMap((m) => [...m.strategies, ...(m.chapter.length ? [chapterExplanation(m)] : [])].map((s) => ({ m, s, id: explanationId(m.competency, s.id), hash: contentHash(m.competency, s) })));

/** first-parent introduction of every (id, hash) into the registry (to report delayed registry synchronisation) */
function introductions(): Map<string, string> {
  const commits = git("log", "--first-parent", "--reverse", "--format=%H", ref, "--", REG).trim().split("\n");
  const seen = new Map<string, string>();
  for (const c of commits) {
    const r = JSON.parse(git("show", `${c}:${REG}`)) as ExplanationRegistry;
    for (const e of r.entries) for (const v of e.revisions) { const k = `${e.id}@${v.contentHash}`; if (!seen.has(k)) seen.set(k, c); }
  }
  return seen;
}
if (cmd === "attribute") void (async () => {
  const reg = JSON.parse(readFileSync(join(root, REG), "utf8")) as ExplanationRegistry;
  const baselineSha = arg("baseline");
  const baseline = baselineSha ? JSON.parse(git("show", `${baselineSha}:${REG}`)) as ExplanationRegistry : null;
  let branches: Record<string, string> = {};
  try { branches = (JSON.parse(readFileSync(join(root, REPORT), "utf8")) as { pulls?: Record<string, string> }).pulls ?? {}; } catch { /* first run */ }
  const { head, lineages } = await traceLineage(root, nodeModules, { ref, jobs: Number(arg("jobs") ?? 2), branches });
  const intro = introductions();
  const commits: Record<string, { subject: string; signal: string; why: string }> = {};
  const records: unknown[] = [];
  const outcomes: Record<string, number> = {}, reasons: Record<string, number> = {};
  for (const { id, hash } of current()) {
    const e = reg.entries.find((x) => x.id === id), rev = e?.revisions.find((x) => x.contentHash === hash);
    if (!e || !rev || rev.status === "blocked") continue;
    const t: Lineage | undefined = lineages.get(id);
    const before = baseline?.entries.find((x) => x.id === id)?.revisions.find((x) => x.contentHash === hash)?.authorship ?? null;
    const recorded = rev.authorship ?? null;
    const problems = [...(t?.problems ?? ["no lineage at this ref"])];
    if (t && t.contentHash !== hash) problems.push("stale: the registered current hash is not the content at this ref");
    const chain = registryChain(e.revisions, hash);
    if (chain.problem) problems.push(chain.problem);
    const author = t && !problems.length && (t.author === "Claude" || t.author === "Codex") ? t.author : null;
    const points = (t?.points ?? []).map((p) => ({ at: p.at, to: p.to, commits: p.producers.map((x) => x.commit) }));
    const lineageCommits = new Set(points.flatMap((p) => p.commits));
    const lineage = { ref: head, points };
    const discrepancies: string[] = [];
    delete rev.authorshipEvidence; delete rev.authorshipUnresolved;
    let outcome: string;
    const unresolve = (reason: string) => { rev.authorshipUnresolved = { reason, asOf: head }; outcome = "unresolved"; reasons[reason.replace(/[0-9a-f]{8,}/g, "…")] = (reasons[reason.replace(/[0-9a-f]{8,}/g, "…")] ?? 0) + 1; };
    if (!author) unresolve(problems.length ? problems.join("; ") : `history gives ${t?.author ?? "no"} author`);
    else if (!recorded) { rev.authorship = { author, commit: t!.commit! }; rev.authorshipEvidence = authorshipSeal(id, hash, author, lineage); outcome = "attributed"; }
    else if (recorded.author !== author) { discrepancies.push(`recorded ${recorded.author}, history ${author}`); unresolve(`recorded ${recorded.author} conflicts with history (${author})`); }
    else if (lineageCommits.has(recorded.commit)) { rev.authorshipEvidence = authorshipSeal(id, hash, author, lineage); outcome = "verified"; }
    else if (rev.status === "approved") { discrepancies.push(`recorded commit ${recorded.commit.slice(0, 8)} did not produce this content`); unresolve(`recorded commit ${recorded.commit.slice(0, 8)} did not produce this content, and an approval is bound to it`); }
    else {
      discrepancies.push(`recorded commit ${recorded.commit.slice(0, 8)} did not produce this content; re-attributed to ${t!.commit!.slice(0, 8)}`);
      (rev.authorshipHistory ??= []).push({ ...recorded, replaced: "not a producing commit", asOf: head });
      rev.authorship = { author, commit: t!.commit! }; rev.authorshipEvidence = authorshipSeal(id, hash, author, lineage); outcome = "re-attributed";
    }
    if (t && recorded && t.author !== recorded.author && !discrepancies.length) discrepancies.push(`recorded ${recorded.author}, history ${t.author}`);
    const introAt = intro.get(`${id}@${hash}`), lastAt = t?.points.at(-1)?.at;
    if (introAt && lastAt && introAt !== lastAt) discrepancies.push(`registry recorded this revision at ${introAt.slice(0, 8)}, content changed at ${lastAt.slice(0, 8)} (delayed registry synchronisation)`);
    for (const r of t?.revisits ?? []) discrepancies.push(`content returned to an earlier revision: ${r}`);
    for (const p of t?.points ?? []) for (const x of p.producers) commits[x.commit] ??= { subject: git("log", "-1", "--format=%s", x.commit).trim().slice(0, 100), signal: x.signal, why: x.why };
    const v = verifiedAuthorship(id, rev, { lineage: rev.authorshipEvidence ? lineage : null });
    outcomes[outcome!] = (outcomes[outcome!] ?? 0) + 1;
    records.push({ id, hash, status: rev.status, current: true, recordedBefore529: before, recorded, recordedBy: !recorded ? null : before && before.author === recorded.author && before.commit === recorded.commit ? "before #529" : "#529",
      traced: { author: t?.author ?? "unknown", commit: t?.commit ?? null, problems }, outcome: outcome!, now: rev.authorship ?? null, verified: v.eligible, eligibleReviewer: v.reviewer, ...(rev.authorshipEvidence ? { evidence: lineage } : {}),
      registryChain: chain.chain, lineage: (t?.points ?? []).map((p) => ({ at: p.at, kind: p.kind, pr: p.pr, from: p.from, to: p.to, author: p.author, producers: p.producers.map((x) => `${x.commit}:${x.signal}`), problems: p.problems })), discrepancies });
  }
  // independent AI decisions on earlier (non-current) revisions: the same reconciliation, on the lineage up to that revision
  const cur = new Set(current().map((c) => `${c.id}@${c.hash}`));
  for (const e of reg.entries) for (const rev of e.revisions) {
    if (rev.provenance.source !== "independent-ai" || cur.has(`${e.id}@${rev.contentHash}`)) continue;
    const t = lineages.get(e.id), k = t ? t.points.findIndex((p) => p.to === rev.contentHash) : -1;
    delete rev.authorshipEvidence; delete rev.authorshipUnresolved;
    const pre = k >= 0 ? t!.points.slice(0, k + 1) : [];
    const problems = pre.flatMap((p) => p.problems);
    const author = pre.length && !problems.length ? agree(pre.map((p) => p.author)) : "unknown";
    const points = pre.map((p) => ({ at: p.at, to: p.to, commits: p.producers.map((x) => x.commit) }));
    const recorded = rev.authorship;
    let outcome = "unresolved";
    if (!pre.length) rev.authorshipUnresolved = { reason: `this revision is not in the content history of ${ref}`, asOf: head };
    else if (author !== "Claude" && author !== "Codex") rev.authorshipUnresolved = { reason: problems.length ? problems.join("; ") : `history gives ${author} author`, asOf: head };
    else if (!recorded || recorded.author !== author) rev.authorshipUnresolved = { reason: `recorded ${recorded?.author ?? "no author"} conflicts with history (${author})`, asOf: head };
    else if (!points.some((p) => p.commits.includes(recorded.commit))) rev.authorshipUnresolved = { reason: `recorded commit ${recorded.commit.slice(0, 8)} did not produce this content, and an approval is bound to it`, asOf: head };
    else { rev.authorshipEvidence = authorshipSeal(e.id, rev.contentHash, author, { ref: pre.at(-1)!.at, points }); outcome = "verified"; }
    for (const p of pre) for (const x of p.producers) commits[x.commit] ??= { subject: git("log", "-1", "--format=%s", x.commit).trim().slice(0, 100), signal: x.signal, why: x.why };
    records.push({ id: e.id, hash: rev.contentHash, status: rev.status, current: false, recorded, traced: { author, problems }, outcome, verified: verifiedAuthorship(e.id, rev, { lineage: rev.authorshipEvidence ? { ref: pre.at(-1)!.at, points } : null }).eligible, eligibleReviewer: null, ...(rev.authorshipEvidence ? { evidence: { ref: pre.at(-1)!.at, points } } : {}),
      lineage: pre.map((p) => ({ at: p.at, kind: p.kind, pr: p.pr, from: p.from, to: p.to, author: p.author, producers: p.producers.map((x) => `${x.commit}:${x.signal}`), problems: p.problems })), discrepancies: [] });
  }
  // independent AI decisions on any revision (current or not), after reconciliation
  const built = new Map((records as { id: string; hash: string; evidence?: { ref: string; points: { at: string; to: string; commits: string[] }[] } }[]).filter((x) => x.evidence).map((x) => [`${x.id}@${x.hash}`, x.evidence!]));
  const decisions = reg.entries.flatMap((e) => e.revisions.filter((r) => r.provenance.source === "independent-ai").map((r) => ({ id: e.id, hash: r.contentHash, status: r.status, reviewer: r.reviewer, author: r.authorship ?? null,
    current: current().some((c) => c.id === e.id && c.hash === r.contentHash), integrity: approvalIntegrity(e, r, reg), authorship: verifiedAuthorship(e.id, r, { reviewer: r.reviewer, lineage: built.get(`${e.id}@${r.contentHash}`) ?? null }).problems })));
  type R = { current: boolean; verified: boolean; eligibleReviewer: string | null; recordedBy?: string | null };
  const currentRecords = (records as R[]).filter((r) => r.current);
  const count = (f: (r: R) => boolean) => currentRecords.filter(f).length;
  const summary = { ref, head, baseline: baselineSha ?? null, current: currentRecords.length, verifiedClaude: count((r) => r.verified && r.eligibleReviewer === "Codex"), verifiedCodex: count((r) => r.verified && r.eligibleReviewer === "Claude"),
    unresolved: count((r) => !r.verified), outcomes, unresolvedByReason: reasons,
    recordedBefore529: count((r) => r.recordedBy === "before #529"), recordedBy529: count((r) => r.recordedBy === "#529"),
    independentDecisions: decisions.length, independentDecisionsValid: decisions.filter((d) => !d.integrity.length).length };
  // keep the app's registry small: lineage seals stay in the registry only where an independent decision is recorded (the
  // app checks those); every other seal, and re-attribution history (carried from earlier reports), live in the report
  let prevHistory = new Map<string, unknown[]>();
  try { prevHistory = new Map((JSON.parse(readFileSync(join(root, REPORT), "utf8")) as { records: { id: string; hash: string; history?: unknown[] }[] }).records.filter((x) => x.history?.length).map((x) => [`${x.id}@${x.hash}`, x.history!])); } catch { /* first run */ }
  for (const x of records as { id: string; hash: string; seal?: unknown; history?: unknown[] }[]) {
    const rev = reg.entries.find((e) => e.id === x.id)!.revisions.find((r) => r.contentHash === x.hash)!;
    const hist = [...(prevHistory.get(`${x.id}@${x.hash}`) ?? []), ...(rev.authorshipHistory ?? [])];
    if (hist.length) x.history = hist;
    delete rev.authorshipHistory;
    if (rev.authorshipEvidence) x.seal = rev.authorshipEvidence;
    if (rev.provenance.source !== "independent-ai") delete rev.authorshipEvidence;
  }
  const sealedSessions = sealContributors(git, records as ReportRecord[], reg);
  Object.assign(summary, { sessionSeals: sealedSessions.sealed, sessionSealsComplete: sealedSessions.complete });
  if (!process.argv.includes("--dry")) {
    writeFileSync(join(root, REG), JSON.stringify(reg, null, 1) + "\n");
    writeFileSync(join(root, REPORT), JSON.stringify({ schema: "explanation-authorship@1", rule: "authorship-lineage@1", contract: "verifiedAuthorship (packages/learning/src/explanation-review.ts)",
      note: "GENERATED by packages/learning/scripts/explanation-attribution.ts attribute. One row per current, non-blocked explanation revision: the recorded authorship before #529 and now, what git history gives (lineage: every first-parent change point and the commits that produced it, as commit:signal), the outcome, discrepancies, and the reviewer allowed to decide it (null: nobody).",
      summary, decisions, pulls: branches, commits, records }, null, 0).replace(/\},\{"id"/g, '},\n{"id"') + "\n");
  }
  console.log(JSON.stringify(summary, null, 1));
})();
else if (cmd === "sessions") {
  const text = readFileSync(join(root, REPORT), "utf8"), report = JSON.parse(text) as { summary: Record<string, unknown>; records: ReportRecord[] };
  const reg = JSON.parse(readFileSync(join(root, REG), "utf8")) as ExplanationRegistry;
  const n = sealContributors(git, report.records, reg);
  Object.assign(report.summary, { sessionSeals: n.sealed, sessionSealsComplete: n.complete });
  writeFileSync(join(root, REPORT), JSON.stringify(report, null, 0).replace(/\},\{"id"/g, '},\n{"id"') + "\n");
  writeFileSync(join(root, REG), JSON.stringify(reg, null, 1) + "\n");
  console.log(`sessions: ${n.sealed} lineage(s) sealed, ${n.complete} with every commit's Claude session known`);
}
else if (cmd === "queue") {
  const reg = JSON.parse(readFileSync(join(root, REG), "utf8")) as ExplanationRegistry;
  const lineages = recordedLineages(root);
  const rehearsal = JSON.parse(readFileSync(join(root, "content/owner/class10-rehearsal.v1.json"), "utf8")) as { pairs: { qid: string; slip: string; explanations?: string[] }[] };
  if (!rehearsal.pairs.every((p) => Array.isArray(p.explanations))) throw new Error("queue: the Class 10 rehearsal does not record the exact explanations shown (usage@1); regenerate it");
  const first = new Map<string, number>(), direct10 = new Set<string>();
  for (const r of latestReleases) for (const a of assigned(r)) { if ((first.get(a.competency) ?? 99) > r.grade) first.set(a.competency, r.grade); if (r.grade === 10) direct10.add(a.competency); }
  const cls = (c: string) => first.get(c) ?? 99;
  // usage@1: exact explanation revisions shown in Class 10 recovery, from the rehearsal's canonical teach records
  const usage = explanationUsage(rehearsal.pairs.map((p) => p.explanations!), new Set(current().map((c) => `${c.id}@${c.hash}`)));
  const uses = usage.current, stale = [...usage.stale.keys()], pageOnly = [...usage.pages.keys()];
  type Q = { id: string; competency: string; hash: string; author: string; commit: string; except: string[] | null; title: string; learners: number; episodes: number; tier: number };
  const rows: Q[] = [];
  let unresolved = 0;
  for (const { m, s, id, hash } of current()) {
    const cur = reg.entries.find((x) => x.id === id)?.revisions.find((x) => x.contentHash === hash);
    if (!cur || cur.status !== "pending_review") continue;
    const l = lineages.get(`${id}@${hash}`);
    const v = verifiedAuthorship(id, { ...cur, authorshipEvidence: cur.authorshipEvidence ?? l?.seal, contributors: cur.contributors ?? l?.contributors }, { lineage: l ?? null });
    if (!v.eligible || !v.author) { unresolved++; continue; }
    const u = uses.get(`${id}@${hash}`);
    const opening = (s.screens[0]?.text ?? []).join(" ").replace(/\s+/g, " ").replace(/\|/g, "/");
    rows.push({ id, competency: m.competency, hash, author: v.author, commit: cur.authorship!.commit, except: v.claudeExcept, title: `${s.title}: ${opening.slice(0, 40)}${opening.length > 40 ? "…" : ""}`, learners: u?.learners ?? 0, episodes: u?.episodes ?? 0, tier: u ? 0 : 1 });
  }
  rows.sort((a, b) => a.tier - b.tier || b.learners - a.learners || b.episodes - a.episodes || (direct10.has(b.competency) ? 1 : 0) - (direct10.has(a.competency) ? 1 : 0) || cls(a.competency) - cls(b.competency) || a.id.localeCompare(b.id));
  // independent-session@1: excluded sessions get short names, most frequent first (S1 …)
  const freq = new Map<string, number>();
  for (const r of rows) for (const x of r.except ?? []) freq.set(x, (freq.get(x) ?? 0) + 1);
  const legend = [...freq].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([x, n], i) => ({ x, n, short: `S${i + 1}` }));
  const short = new Map(legend.map((l) => [l.x, l.short]));
  const who = (r: Q) => r.author === "Codex" ? "Claude (any session)" : r.except === null ? "Codex only (a lineage commit has no Claude-Session)" : `Codex, or Claude: any session except ${r.except.map((x) => short.get(x)).join(", ")}`;
  const count = (f: (r: Q) => boolean) => rows.filter(f).length;
  const tierName = ["Explanations shown in Class 10 rehearsal recovery (exact revision; most learners first)", "All other explanations (directly assigned in Class 10 first, then by earliest class)"];
  const table = (t: number) => [
    `## ${t + 1}. ${tierName[t]}: ${rows.filter((r) => r.tier === t).length}`, "",
    `| # | Class 10 | earliest class |${t === 0 ? " learners | uses |" : ""} id | hash | author | author commit | may decide | summary |`, `|---|---|---|${t === 0 ? "---|---|" : ""}---|---|---|---|---|---|`,
    ...rows.filter((r) => r.tier === t).map((r) => `| ${rows.indexOf(r) + 1} | ${direct10.has(r.competency) ? "direct" : "-"} | ${cls(r.competency) === 99 ? "-" : cls(r.competency)} |${t === 0 ? ` ${r.learners} | ${r.episodes} |` : ""} ${r.id} | ${r.hash.slice(7)} | ${r.author} | ${r.commit} | ${who(r)} | ${r.title.replace(/\|/g, "/")} |`), ""];
  const lines = [
    "# Lesson review queue",
    "",
    "Generated by `node --import tsx packages/learning/scripts/explanation-attribution.ts queue`; do not edit by hand.",
    "After every registry sync run `attribute` (traces authorship from git history; writes docs/audits/explanation-authorship.v1.json) and then `queue`.",
    "How to review: docs/LESSON_REVIEW_GUIDE.md.",
    "",
    `Every row is a current \`pending_review\` explanation revision whose authorship is verified (\`verifiedAuthorship\`, authorship-lineage@1); ${rows.length} in all.`,
    `The writer never decides its own work. "may decide" names who may: for a revision written by **Claude** (${count((r) => r.author === "Claude")}), **Codex**, or a **Claude session that wrote`,
    `none of it** (independent-session@1: no commit of its lineage carries that session's Claude-Session trailer; ${count((r) => r.author === "Claude" && r.except !== null)} rows), or Codex only when a`,
    `lineage commit names no session (${count((r) => r.author === "Claude" && r.except === null)} rows); for a revision written by **Codex** (${count((r) => r.author === "Codex")}), any Claude session.`,
    `${unresolved} pending revisions have unresolved authorship (mixed, unknown, conflicting or malformed lineage): nobody may decide them; each is`,
    "listed with its reason in docs/audits/explanation-authorship.v1.json.",
    "",
    "Excluded Claude sessions (short name: session, rows it is excluded from):",
    "",
    ...legend.map((l) => `- ${l.short}: \`${l.x}\` (${l.n})`),
    "",
    `Priority (usage@1): the exact explanation revisions (id and content hash) that Class 10 rehearsal recovery showed, read from the canonical`,
    `teach records of ${rehearsal.pairs.length} simulated learners; one use per (learner, episode, revision). "learners" counts distinct learners, "uses" episodes.`,
    `"Class 10" says whether the skill is directly assigned in Class 10; "earliest class" is the first class that assigns it.`,
    `${stale.length} shown revision(s) are no longer current (stale hashes, not counted); ${pageOnly.length} lesson page(s) shown are not explanation revisions.`,
    "",
    "## Codex-authored lessons reviewed by Claude in #529 (left pending, no decision recorded)",
    "",
    "`MATH.algebra.quadratics#both_factors` (sha256:2237f242…) and `#requested_quantity` (sha256:c107b555…), recorded author Codex at abd64dc3.",
    "Maths recomputed and correct: (x − 1)(2x − 3) = 2x² − 5x + 3, roots 1 and 3/2; guided (3x − 1)(6x + 7) = 18x² + 15x − 7, roots 1/3 and −7/6;",
    "check (2x + 1)(2x + 3) = 4x² + 8x + 3, roots −1/2 and −3/2; ages x(x + 8) = 768 gives 24 (Vikram 32); 30² + 38² = 2344 gives 30; 27 × 33 = 891 gives 27.",
    "The checks are fresh and catch the slips (only-larger-root, other-quantity, kept-impossible-root). Neither can be approved: `teachingEligibility`",
    "is not-checked because neither declares a `scope` and their families (auqsplit, auqwp) are outside the quadratics teaching scope. With",
    "`scope: {family}` added, requested_quantity passes and both_factors reports `worked-unverified` (give its worked example as verifiable steps).",
    "No decision was recorded. Until the status-policy correction, any independent-AI decision on a revision whose teaching checks fail made",
    "`contentEligibility` report an integrity failure, so recovery could no longer show these lessons. Now only an approval needs passing checks:",
    "a `revision_required` finding on these revisions keeps them in demonstration recovery (own-topic-recovery.test.ts, review-status-policy.test.ts).",
    "For Codex: add the scopes and steps (a Codex revision), then ask Claude to review the new revision.",
    "",
    "## Commands (per row; hash column is the part after `sha256:`; the standard is in docs/LESSON_REVIEW_GUIDE.md)",
    "",
    "Claude, from a session not excluded on the row (`<session>` is your own session id, `session_…`, the one your commits' Claude-Session trailer names):",
    "",
    "```",
    "node --import tsx ../packages/learning/scripts/explanation-review.ts decide '<id>' --status <approved|revision_required> \\",
    "  --reviewer Claude --session <session> --author <author> --author-commit <author commit> --hash sha256:<hash> --note \"<what was checked>\"",
    "```",
    "",
    "Then commit the registry change with exactly one Claude-Session trailer, your own; `check` (and CI's `verify-git`) refuses the decision otherwise.",
    "",
    "Codex (Claude-written rows):",
    "",
    "```",
    "node --import tsx ../packages/learning/scripts/explanation-review.ts decide '<id>' --status <approved|revision_required> \\",
    "  --reviewer Codex --author Claude --author-commit <author commit> --hash sha256:<hash> --note \"<what was checked>\"",
    "```",
    "(Run from `frontend/`. `decide` traces the revision's lineage from git again (full, non-shallow history; the first run evaluates history",
    "once and caches it), re-reads the sessions that wrote it from the commits' trailers, and refuses unless both reproduce the recorded evidence.)",
    "",
    ...table(0), ...table(1),
  ];
  writeFileSync(join(root, "docs/LESSON_REVIEW_QUEUE.md"), lines.join("\n"));
  console.log(`queue: ${rows.length} rows (${rows.filter((r) => r.tier === 0).length} shown in Class 10 recovery); Claude-written ${count((r) => r.author === "Claude")} (independent Claude session may decide ${count((r) => r.author === "Claude" && r.except !== null)}, Codex only ${count((r) => r.author === "Claude" && r.except === null)}); Codex-written ${count((r) => r.author === "Codex")}; ${unresolved} unresolved; sessions excluded: ${legend.slice(0, 5).map((l) => `${l.x} ${l.n}`).join(", ")}; ${stale.length} stale shown hashes`);
} else {
  console.log("usage: explanation-attribution.ts attribute [--ref <ref>] [--baseline <sha>] [--dry] | queue");
}
