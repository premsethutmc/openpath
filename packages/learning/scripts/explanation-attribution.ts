/**
 * Authorship of explanation revisions (explanation-review@1), read from git history, so that the independent AI review
 * (the OTHER AI than the author) can be recorded. Deterministic; re-run after any sync.
 *
 *   node --import tsx packages/learning/scripts/explanation-attribution.ts attribute [--ref origin/main] [--dry]
 *   … queue [--ref origin/main]      write docs/LESSON_REVIEW_QUEUE.md (Claude-authored revisions for Codex, in priority order)
 *
 * Rule (attribute):
 *  1. The introducing commit of a revision is the first commit on the first-parent history of <ref> whose registry
 *     (content/learning/explanation-review.v1.json) holds that content hash for that explanation. Content and registry
 *     always arrive together on main (`check` fails on an unregistered current revision), so this is where the content
 *     came in.
 *  2. Its change set: a merge commit's second-parent range (the pull request's commits, P1..P2); otherwise the commit
 *     itself (squash or direct). Bot commits (github-actions, "regen-commit") and merge commits are ignored.
 *  3. Claude when a commit carries a Claude trailer (Claude-Session, Co-Authored-By: Claude) and nothing marks Codex.
 *     Codex when the branch is codex/* or a subject says "(Codex)", and NO commit carries a Claude trailer.
 *     Both signals: mixed. Neither: unknown.
 *  4. Lineage: a revision that supersedes an earlier one inherits its content. It is attributed only when every earlier
 *     revision in its chain has the same author (a revision Codex changed on top of Claude's text is mixed, and so is the
 *     reverse); an unknown or mixed link leaves it unattributed.
 *  5. The recorded commit is the last commit of the change set that carries the author's signal (for Codex: the last
 *     non-bot commit). Existing authorship is never overwritten; a disagreement is reported.
 * Only current, non-approved revisions are given authorship. Nothing here approves anything.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { modules } from "../src/content";
import { latestReleases } from "../src/curricula";
import { assigned } from "../src/curriculum";
import { chapterExplanation, contentHash, explanationId, type ExplanationRegistry, type LessonAI } from "../src/explanation-review";

const root = join(import.meta.dirname, "../../..");
const REG = "content/learning/explanation-review.v1.json";
const git = (...a: string[]) => execFileSync("git", ["-C", root, ...a], { encoding: "utf8", maxBuffer: 1 << 30 });
const arg = (n: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const ref = arg("ref") ?? "origin/main";
const cmd = process.argv[2];

type Author = LessonAI | "mixed" | "unknown";
interface ChangeSet { introducedBy: string; pr: string; author: Author; commit: string | null; why: string }

/** first-parent introduction of every (id, hash) */
function introductions(): Map<string, string> {
  const commits = git("log", "--first-parent", "--reverse", "--format=%H", ref, "--", REG).trim().split("\n");
  const seen = new Map<string, string>();
  for (const c of commits) {
    const r = JSON.parse(git("show", `${c}:${REG}`)) as ExplanationRegistry;
    for (const e of r.entries) for (const v of e.revisions) { const k = `${e.id}@${v.contentHash}`; if (!seen.has(k)) seen.set(k, c); }
  }
  return seen;
}

const csCache = new Map<string, ChangeSet>();
function changeSet(c: string): ChangeSet {
  const hit = csCache.get(c); if (hit) return hit;
  const [parents, subject] = git("log", "-1", "--format=%P%x00%s", c).trim().split("\0");
  const ps = parents.split(" ");
  const pr = /^Merge pull request #(\d+) from [^/]+\/(\S+)/.exec(subject) ?? (ps.length === 1 ? /\(#(\d+)\)$()/.exec(subject) : null); // merge, or squash "(#N)"
  const range = ps.length > 1 ? [`${ps[0]}..${ps[1]}`] : ["-1", c];
  const raw = git("log", "--format=%H%x00%an%x00%P%x00%B%x1e", ...range).split("\x1e").map((x) => x.trim()).filter(Boolean);
  const own = raw.map((x) => { const [h, an, p, b] = x.split("\0"); return { h, an, merge: p.split(" ").length > 1, b }; })
    .filter((x) => !x.merge && !/\[bot\]/.test(x.an) && !/^Regenerate and re-certify \(regen-commit\)/.test(x.b)); // newest first
  const claudeMark = (b: string) => /^Claude-Session:/m.test(b) || /^Co-Authored-By:\s*Claude/im.test(b);
  const codexMark = (b: string) => /^[^\n]*\(Codex\)/.test(b);
  const branch = pr?.[2] ?? "";
  const claude = own.filter((x) => claudeMark(x.b)), codex = branch.startsWith("codex/") || own.some((x) => codexMark(x.b));
  const label = pr ? `#${pr[1]} ${branch || "squash " + c.slice(0, 8)}` : `direct ${c.slice(0, 8)}: ${subject.slice(0, 60)}`;
  let r: ChangeSet;
  if (!own.length) r = { introducedBy: c, pr: label, author: "unknown", commit: null, why: "no authored commits (bot or merge only)" };
  else if (claude.length && codex) r = { introducedBy: c, pr: label, author: "mixed", commit: null, why: "Claude trailers and Codex marking in one change set" };
  else if (claude.length) r = { introducedBy: c, pr: label, author: "Claude", commit: claude[0].h, why: `${claude.length}/${own.length} commits carry Claude trailers` };
  else if (codex) r = { introducedBy: c, pr: label, author: "Codex", commit: own[0].h, why: `${branch.startsWith("codex/") ? "codex/ branch" : "(Codex) subject"}, no Claude trailers` };
  else r = { introducedBy: c, pr: label, author: "unknown", commit: null, why: "no Claude trailer and no Codex marking" };
  csCache.set(c, r);
  return r;
}

interface Row { id: string; competency: string; strategy: string; hash: string; status: string; author: Author; commit: string | null; pr: string; why: string; title: string; screens: number }
function attributeAll(): { reg: ExplanationRegistry; rows: Row[] } {
  const reg = JSON.parse(readFileSync(join(root, REG), "utf8")) as ExplanationRegistry;
  const intro = introductions();
  const rows: Row[] = [];
  for (const m of modules) for (const s of [...m.strategies, ...(m.chapter.length ? [chapterExplanation(m)] : [])]) {
    const id = explanationId(m.competency, s.id), hash = contentHash(m.competency, s);
    const e = reg.entries.find((x) => x.id === id), cur = e?.revisions.find((x) => x.contentHash === hash);
    if (!e || !cur || cur.status === "approved" || cur.status === "blocked") continue;
    const of = (h: string): ChangeSet | null => { const c = intro.get(`${id}@${h}`); return c ? changeSet(c) : null; };
    const mine = of(hash);
    let author: Author = mine?.author ?? "unknown", why = mine ? mine.why : `not on ${ref} yet`;
    // lineage: every earlier revision in the chain must have the same author
    for (let h = cur.supersedes, guard = 0; h && author !== "unknown" && author !== "mixed" && guard < 100; guard++) {
      const prev = e.revisions.find((x) => x.contentHash === h);
      const a = prev?.authorship?.author ?? of(h)?.author ?? "unknown";
      if (a !== author) { why = `lineage: builds on ${h.slice(7, 17)} (${a})`; author = a === "unknown" ? "unknown" : "mixed"; }
      h = prev?.supersedes;
    }
    const commit = author === "Claude" || author === "Codex" ? mine!.commit : null;
    rows.push({ id, competency: m.competency, strategy: s.id, hash, status: cur.status, author, commit, pr: mine?.pr ?? "-", why, title: s.title, screens: s.screens.length });
  }
  return { reg, rows };
}

if (cmd === "attribute") {
  const { reg, rows } = attributeAll();
  let set = 0, kept = 0; const disagree: string[] = [];
  for (const r of rows) {
    const rev = reg.entries.find((e) => e.id === r.id)!.revisions.find((x) => x.contentHash === r.hash)!;
    if (rev.authorship) {
      if (r.author === "Claude" || r.author === "Codex") { if (rev.authorship.author !== r.author) disagree.push(`${r.id}: recorded ${rev.authorship.author}, history ${r.author}`); }
      kept++; continue;
    }
    if (r.author !== "Claude" && r.author !== "Codex") continue;
    rev.authorship = { author: r.author, commit: r.commit! };
    set++;
  }
  const eff = (r: Row) => reg.entries.find((e) => e.id === r.id)!.revisions.find((x) => x.contentHash === r.hash)!.authorship?.author ?? r.author;
  const count = (a: string) => rows.filter((r) => eff(r) === a).length;
  const why: Record<string, number> = {};
  for (const r of rows.filter((x) => eff(x) === "unknown" || eff(x) === "mixed")) { const k = `${r.author}: ${r.pr.startsWith("direct") ? "direct commit" : r.pr} — ${r.why.replace(/[0-9a-f]{10}/, "…")}`; why[k] = (why[k] ?? 0) + 1; }
  if (!process.argv.includes("--dry")) writeFileSync(join(root, REG), JSON.stringify(reg, null, 1) + "\n");
  console.log(JSON.stringify({ current_non_approved: rows.length, Claude: count("Claude"), Codex: count("Codex"), mixed: count("mixed"), unknown: count("unknown"), newly_set: set, already_recorded: kept, disagreements: disagree, unattributed_by_reason: why }, null, 1));
  if (process.argv.includes("--list")) for (const r of rows.filter((x) => x.author !== "Claude")) console.log(r.author, r.id, r.hash.slice(7, 19), r.pr, r.why);
} else if (cmd === "queue") {
  const reg = JSON.parse(readFileSync(join(root, REG), "utf8")) as ExplanationRegistry;
  const rehearsal = JSON.parse(readFileSync(join(root, "content/owner/class10-rehearsal.v1.json"), "utf8"));
  // the lessons a learner reaches most: Class 10 rehearsal recovery lessons, by how often recovery sends a child there
  // (the child lab names its lessons in words, not by skill id; the skills it exercises are among these)
  const uses = new Map<string, number>();
  JSON.stringify(rehearsal, (k, v) => { if (k === "lessons" && Array.isArray(v)) for (const x of v) if (typeof x === "string") uses.set(x, (uses.get(x) ?? 0) + 1); return v; });
  const first = new Map<string, number>();
  for (const r of latestReleases) for (const a of assigned(r)) if ((first.get(a.competency) ?? 99) > r.grade) first.set(a.competency, r.grade);
  const cls = (c: string) => first.get(c) ?? 99;
  const rows: (Row & { tier: number })[] = [];
  for (const m of modules) for (const s of [...m.strategies, ...(m.chapter.length ? [chapterExplanation(m)] : [])]) {
    const id = explanationId(m.competency, s.id), hash = contentHash(m.competency, s);
    const cur = reg.entries.find((x) => x.id === id)?.revisions.find((x) => x.contentHash === hash);
    if (!cur || cur.status !== "pending_review" || cur.authorship?.author !== "Claude") continue;
    const tier = uses.has(m.competency) ? 0 : 1;
    const opening = (s.screens[0]?.text ?? []).join(" ").replace(/\s+/g, " ").replace(/\|/g, "/");
    rows.push({ id, competency: m.competency, strategy: s.id, hash, status: cur.status, author: "Claude", commit: cur.authorship.commit, pr: "", why: "", title: `${s.title}: ${opening.slice(0, 40)}${opening.length > 40 ? "…" : ""}`, screens: s.screens.length, tier });
  }
  rows.sort((a, b) => a.tier - b.tier || (uses.get(b.competency) ?? 0) - (uses.get(a.competency) ?? 0) || (cls(b.competency) === 10 ? 1 : 0) - (cls(a.competency) === 10 ? 1 : 0) || cls(a.competency) - cls(b.competency) || a.id.localeCompare(b.id));
  const tierName = ["Class 10 rehearsal recovery lessons (most used first)", "All other lessons (Class 10 first, then by class)"];
  const table = (t: number) => [
    `## ${t + 1}. ${tierName[t]}: ${rows.filter((r) => r.tier === t).length}`, "",
    "| # | class | id | hash | author commit | summary |", "|---|---|---|---|---|---|",
    ...rows.filter((r) => r.tier === t).map((r) => `| ${rows.indexOf(r) + 1} | ${cls(r.competency) === 99 ? "-" : cls(r.competency)} | ${r.id} | ${r.hash.slice(7)} | ${r.commit} | ${r.title.replace(/\|/g, "/")} |`), ""];
  const lines = [
    "# Lesson review queue (for Codex)",
    "",
    "Generated by `node --import tsx packages/learning/scripts/explanation-attribution.ts queue`; do not edit by hand.",
    "After every registry sync run `attribute` (records authorship from git history) and then `queue`.",
    "",
    `Every row is a current \`pending_review\` explanation revision whose verified author is **Claude** (${rows.length} in all), so only`,
    "**Codex** may decide it. Authorship rule: header of `packages/learning/scripts/explanation-attribution.ts`. Revisions with",
    "mixed or unknown authorship are not listed: neither AI may decide them.",
    "",
    "## Review standard (each revision; no sampling)",
    "",
    "1. Read the rendered content: every screen, worked step, the guided question and the independent check question with their answers.",
    "2. Recompute every arithmetic and algebra statement. One wrong number is `blocked` (unsafe), never an ordinary `revision_required`.",
    "3. It teaches the strategy's own step (its title's idea), in order, without skipping a step a child needs.",
    "4. The check is fresh (not a screen's example) and discriminating (the slip the lesson warns about gives a wrong answer).",
    "5. `teachingEligibility` passes for an approval (`decide` refuses an approval otherwise). Incomplete checks (not-checked,",
    "   worked-unverified) do not stop a `revision_required` finding; checks that confirm claim-false or result-mismatch require `blocked`.",
    "6. `--note` records what was checked (numbers recomputed, the slip the check catches) or the exact fault.",
    "",
    "## Codex-authored lessons reviewed by Claude (left pending, no decision recorded)",
    "",
    "`MATH.algebra.quadratics#both_factors` (sha256:2237f242…) and `#requested_quantity` (sha256:c107b555…), author Codex at abd64dc3.",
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
    "## Command (per row; hash column is the part after `sha256:`)",
    "",
    "```",
    "node --import tsx packages/learning/scripts/explanation-review.ts decide '<id>' --status <approved|revision_required> \\",
    "  --reviewer Codex --author Claude --author-commit <author commit> --hash sha256:<hash> --note \"<what was checked>\"",
    "```",
    "(Run from `frontend/`, prefixing the script path with `../`.)",
    "",
    ...table(0), ...table(1),
  ];
  writeFileSync(join(root, "docs/LESSON_REVIEW_QUEUE.md"), lines.join("\n"));
  console.log(`queue: ${rows.length} rows written to docs/LESSON_REVIEW_QUEUE.md`);
} else {
  console.log("usage: explanation-attribution.ts attribute [--dry] [--list] | queue");
}
