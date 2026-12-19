/**
 * explanation-review@1: the content-safety contract for EXPLANATIONS (a module's strategies: the teaching an
 * intervention shows). It extends the educator-review registry (review@2, review.ts), which locks question families and
 * whole modules, with one record per explanation, locked to an exact content revision (SHA-256 of its content).
 *
 *   record      explanation id (<competency>#<strategy>), subject, competency, intervention type, whether it is
 *               misconception-specific, and its revisions
 *   revision    content hash, review status, review provenance (who or what produced the status), reviewer role,
 *               reviewer and review date (educator decisions), known safety issues, allowed usage scope
 *
 * Statuses: approved | pending_review | revision_required | demo_only | blocked.
 *   - Every independent AI decision (approved, revision_required, demo_only, blocked) requires verified authorship of the
 *     exact revision and a reviewer who did not write it: the other AI, or (independent-session@1) a Claude session that
 *     wrote none of a Claude-written revision's lineage, named on the decision and on the commit that records it. Only a
 *     positive approval also requires the revision's teaching checks to pass. A revision_required or demo_only decision is
 *     a finding, not a clearance: it is valid when the checks are incomplete (not-checked, worked-unverified) and keeps its
 *     status-limited use (demonstration only, never supervised evaluation). When the checks confirm unsafe content
 *     (claim-false, result-mismatch: confirmedUnsafe) it is refused everywhere, and the decision to record is blocked.
 *     Historic educator decisions retain their original provenance. Screening alone grants no approval.
 *   - A decision applies to one content hash. Any edit of the content changes the hash, so the earlier decision no
 *     longer applies: the new revision must be registered (scripts/explanation-review.ts sync: pending_review) and
 *     reviewed again. A blocked revision stays blocked; restoring its content restores the block.
 *   - Content with no record for its current revision is refused in every mode (fail closed).
 *
 * Teaching modes (setTeachingMode): "demonstration" (default; the prototype app, labelled as such) may show approved,
 * pending_review, revision_required and demo_only content, always labelled as not educator-approved unless it is
 * approved; "supervised-evaluation" shows approved content only. Blocked content is refused in every mode.
 *
 * Nothing here decides WHAT to teach (intervention.ts does); it decides whether a chosen explanation may be shown.
 */
import { plainSentences } from "./plain";
import { teachingEligibility } from "./teaching-contract";
import registryData from "../../../content/learning/explanation-review.v1.json";
import blocklistData from "../../../content/learning/explanation-blocklist.v1.json";
import { question, type Module, type Strategy } from "./content";
import { sha256Hex } from "./digest";
import { problemOf } from "./families";

export const EXPLANATION_REVIEW = "explanation-review@1" as const;
export type ReviewStatus = "approved" | "pending_review" | "revision_required" | "demo_only" | "blocked";
export type TeachingMode = "demonstration" | "supervised-evaluation";
export type LessonAI = "Claude" | "Codex";
export type ProvenanceSource = "independent-ai" | "registry" | "ai-screening" | "machine-check" | "engineering" | "educator";
export interface ReviewProvenance { source: ProvenanceSource; by: string; at: string; note: string; ref?: string }
export interface ExplanationRevision {
  contentHash: string;
  status: ReviewStatus;
  provenance: ReviewProvenance;
  reviewerRole: "none" | "ai-reviewer" | "engineer" | "educator";
  /** An authorised reviewer's identifier (educator decisions only). */
  reviewer?: string;
  /** Who wrote this revision. Actionable for an independent AI decision only when verifiedAuthorship() accepts it. */
  authorship?: { author: LessonAI; commit: string };
  /** The seal of the lineage evidence for `authorship` (authorship-lineage@1, scripts/authorship-lineage.ts), written by
   *  explanation-attribution.ts; the lineage itself is in docs/audits/explanation-authorship.v1.json (not shipped to the app). */
  authorshipEvidence?: AuthorshipSeal;
  /** Set when git history does not establish one author for this revision (mixed, unknown, conflicting, malformed or
   *  unresolved lineage). A recorded `authorship` is kept for audit but is not actionable while this is set. */
  authorshipUnresolved?: { reason: string; asOf: string };
  /** independent-session@1: the Claude sessions whose commits produced this revision's lineage, sealed to its lineage
   *  evidence (written by explanation-attribution.ts from the commits' Claude-Session trailers, re-read from git by
   *  `decide` and `verify-git`). */
  contributors?: SessionSeal;
  /** The Claude session that recorded an independent decision (its id, session_…). Required when Claude reviews a
   *  Claude-written revision; it must be the Claude-Session trailer of the commit that records the decision. */
  reviewerSession?: string;
  /** Earlier authorship records replaced by an explicit, reported re-attribution (kept for audit). */
  authorshipHistory?: { author: LessonAI; commit: string; replaced: string; asOf: string }[];
  reviewedAt?: string;
  knownIssues: string[];
  scope: TeachingMode[];
  /** The content hash of the revision this one replaced. */
  supersedes?: string;
  /** sha256 over (id, contentHash, status, reviewer, reviewedAt, scope, provenance source): educator approvals only. */
  approvalDigest?: string;
}
/** One change point of a revision's lineage: the first-parent commit where its content took the hash `to`, and the commits
 *  whose own changes produced it. */
export interface LineagePoint { at: string; to: string; commits: string[] }
/** A revision's lineage: the ref it was traced at and its change points. */
export interface AuthorshipLineage { ref: string; points: LineagePoint[] }
/** What the registry carries: the rule, the author and the digest of (id, content hash, rule, author, lineage). */
export interface AuthorshipSeal { rule: typeof LINEAGE_RULE; author: LessonAI; digest: string }
export const LINEAGE_RULE = "authorship-lineage@1" as const;
/** independent-session@1: which Claude sessions wrote a revision. `complete` is false when a commit of its lineage carries
 *  no readable Claude-Session trailer (its session is unknown, so no Claude session can be shown to be independent). */
export const SESSION_RULE = "independent-session@1" as const;
export interface SessionSeal { rule: typeof SESSION_RULE; sessions: string[]; complete: boolean; digest: string }
/** A Claude session id (session_…) from a Claude-Session trailer value or a bare id; null when it is not one. */
export function sessionId(v: string | undefined | null): string | null {
  const m = /^(?:https:\/\/claude\.ai\/code\/)?(session_[A-Za-z0-9]{8,})\/?$/.exec((v ?? "").trim());
  return m ? m[1] : null;
}
export function contributorsDigest(id: string, contentHash: string, lineageDigest: string, sessions: string[], complete: boolean): string {
  return `sha256:${sha256Hex(canonicalJson({ id, contentHash, rule: SESSION_RULE, lineage: lineageDigest, sessions: [...sessions].sort(), complete }))}`;
}
/** Seal the contributing sessions of a revision to its lineage seal (the attribution tool, and test fixtures). */
export const contributorsSeal = (id: string, contentHash: string, lineage: AuthorshipSeal, sessions: string[], complete: boolean): SessionSeal =>
  ({ rule: SESSION_RULE, sessions: [...new Set(sessions)].sort(), complete, digest: contributorsDigest(id, contentHash, lineage.digest, sessions, complete) });
export interface ExplanationRecord {
  id: string;
  subject: "mathematics";
  competency: string;
  strategy: string;
  intervention: Strategy["kind"];
  misconceptionSpecific: boolean;
  /** The misconception (family diagnosis id) a misconception-specific explanation is about, when it can be read from its content. */
  addresses: string | null;
  revisions: ExplanationRevision[];
}
/** Blocked revisions, kept apart from the registry: a revision listed here is refused in every mode whatever the registry says, and
 *  leaving it takes a deliberate, separate edit of this file (reviewed in a pull request). */
export interface Blocklist { schema: "explanation-blocklist@1"; note: string; entries: { id: string; contentHash: string; reason: string; blockedAt: string; by: string }[] }
export interface AuthorisedReviewer { id: string; role: "educator" | "ai-reviewer"; addedAt: string; addedBy: string; note: string }
export interface ExplanationRegistry { schema: typeof EXPLANATION_REVIEW; note: string; reviewers: AuthorisedReviewer[]; entries: ExplanationRecord[] }

/** What each mode may show. Intervention types are the strategy kinds. */
export const MODE_POLICY: Record<TeachingMode, { statuses: ReviewStatus[]; interventions: Strategy["kind"][] }> = {
  demonstration: { statuses: ["approved", "pending_review", "revision_required", "demo_only"], interventions: ["conceptual", "procedural", "recall", "prerequisite"] },
  "supervised-evaluation": { statuses: ["approved"], interventions: ["conceptual", "procedural", "recall", "prerequisite"] },
};

// ---------------------------------------------------------------- identity and revision

/** JSON with sorted keys, so a hash does not depend on key order. */
export function canonicalJson(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v as object).sort().filter((k) => (v as Record<string, unknown>)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonicalJson((v as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(v);
}
export const explanationId = (competency: string, strategy: string) => `${competency}#${strategy}`;
/** A module's concept section (its chapter), shown before or beside its explanations, reviewed as an explanation of its own. */
export const CHAPTER = "chapter";
export const chapterExplanation = (m: Module): Strategy => ({ id: CHAPTER, title: m.title, kind: "conceptual", needs: [], screens: m.chapter, guided: m.chapterRecheck?.guided ?? "", check: m.chapterRecheck?.check ?? "" });
const questionText = (id: string) => { if (!id) return null; try { const q = question(id); return { prompt: q.prompt, answer: q.answer, options: q.options ?? null }; } catch { return null; } };
/** The content a review covers: everything the learner is shown, and the guided and independent recheck questions with their text. */
export const explanationContent = (competency: string, s: Strategy) => ({ competency, id: s.id, title: s.title, kind: s.kind, needs: s.needs, screens: s.screens, ...(s.scope !== undefined ? { scope: s.scope } : {}), ...(s.addresses !== undefined ? { addresses: s.addresses } : {}), ...(s.repairFollowups ? { repairFollowups: { ...s.repairFollowups, guidedText: questionText(s.repairFollowups.guided), checkText: questionText(s.repairFollowups.check) } } : {}), guided: s.guided, check: s.check, recheck: { guided: questionText(s.guided), check: questionText(s.check) } });
const hashCache = new Map<string, string>();
export function contentHash(competency: string, s: Strategy): string {
  const text = canonicalJson(explanationContent(competency, s));
  let h = hashCache.get(text);
  if (!h) hashCache.set(text, (h = `sha256:${sha256Hex(text)}`));
  return h;
}
/** Misconception-specific: a section that presents a particular wrong answer and why it is wrong (teaching-contract@1 role). */
export const isMisconceptionSpecific = (s: Strategy) => s.addresses !== undefined || s.screens.some((sc) => sc.role === "misconception" || (!sc.role && s.id === "spot_the_mistake"));
/** Which misconception it is about: the diagnosis of its question whose explanation the section quotes (null when it cannot be read). */
export function addressedMisconception(s: Strategy): string | null {
  if (s.addresses !== undefined) {
    if (typeof s.addresses !== "string" || !s.addresses.trim()) return null;
    const guided = problemOf(s.guided.replace(/:(mc|w)$/, ""));
    const check = problemOf(s.check.replace(/:(mc|w)$/, ""));
    const family = s.scope?.family ?? guided?.family;
    const instances = s.screens.filter(sc => sc.role === "misconception").map(sc => sc.instance ? problemOf(sc.instance.replace(/:(mc|w)$/, "")) : null);
    return instances.length > 0 && [guided, check, ...instances].every(p => p !== null && p.family === family && p.bugs.some(b => b.id === s.addresses && b.predict !== null)) ? s.addresses : null;
  }
  for (const sc of s.screens) {
    if (!(sc.role === "misconception" || (!sc.role && s.id === "spot_the_mistake")) || !sc.instance) continue;
    const b = problemOf(sc.instance)?.bugs.find((x) => !!x.says && (sc.text.includes(x.says) || sc.text.includes(plainSentences(x.says))));
    if (b) return b.id;
  }
  return null;
}
export function approvalDigest(id: string, r: Pick<ExplanationRevision, "contentHash" | "status" | "reviewer" | "reviewedAt" | "scope" | "provenance" | "authorship" | "reviewerSession">): string {
  return `sha256:${sha256Hex(canonicalJson({ id, contentHash: r.contentHash, status: r.status, reviewer: r.reviewer ?? null, reviewedAt: r.reviewedAt ?? null, scope: [...r.scope].sort(), source: r.provenance.source, ...(r.provenance.source === "independent-ai" ? { authorship: r.authorship, note: r.provenance.note, ...(r.reviewerSession !== undefined ? { reviewerSession: r.reviewerSession } : {}) } : {}) }))}`;
}

// ---------------------------------------------------------------- verified authorship (one contract)

const SHA = /^[0-9a-f]{40}$/;
export function evidenceDigest(id: string, contentHash: string, author: string, l: AuthorshipLineage): string {
  return `sha256:${sha256Hex(canonicalJson({ id, contentHash, rule: LINEAGE_RULE, author, ref: l.ref, points: l.points.map((p) => ({ at: p.at, to: p.to, commits: p.commits })) }))}`;
}
/** Seal a lineage (the attribution tool, and test fixtures). */
export const authorshipSeal = (id: string, contentHash: string, author: LessonAI, l: AuthorshipLineage): AuthorshipSeal => ({ rule: LINEAGE_RULE, author, digest: evidenceDigest(id, contentHash, author, l) });
export interface VerifiedAuthorship {
  eligible: boolean; author: LessonAI | null;
  /** The other AI (always eligible to review a verified revision). */
  reviewer: LessonAI | null;
  /** independent-session@1: Claude sessions may review this revision except these ([] = any Claude session: a Codex-written
   *  revision); null: no Claude session may (unverified authorship, or the sessions that wrote it are not established). */
  claudeExcept: string[] | null;
  problems: string[];
}
/** What git history says now (scripts/authorship-lineage.ts), for tooling that can read it. */
export interface TracedAuthorship { author: string; contentHash: string | null; points: LineagePoint[]; problems: string[] }
export interface AuthorshipCheck {
  /** The reviewer who wants to decide: the other AI, or Claude from a session that wrote none of a Claude revision. */
  reviewer?: string;
  /** The reviewing Claude session (session_… or its URL): required when Claude reviews a Claude-written revision. */
  reviewerSession?: string;
  /** The contributing sessions read again now from the Claude-Session trailers of the lineage's commits (git). */
  sessions?: { sessions: string[]; complete: boolean };
  /** The revision's recorded lineage (docs/audits/explanation-authorship.v1.json), where the caller can read it; null: looked up and absent. */
  lineage?: AuthorshipLineage | null;
  /** Git history traced again now. */
  traced?: TracedAuthorship;
}
/**
 * verified-authorship@1: the ONE eligibility contract for an independent AI decision, used by attribution, the review
 * queue, `decide`, registry validation and approval integrity. A revision's authorship is verified only when
 *   - nothing marks it unresolved, and it carries a lineage seal (authorship-lineage@1) naming the recorded author;
 *   - with its lineage (tooling, registry validation): the seal's digest matches it, it ends at this exact content hash,
 *     and the recorded commit is one of its content-producing commits;
 *   - with git history traced again (`decide`): history gives the same author and reproduces the same lineage.
 * A well-formed commit SHA and matching registry fields are not proof: without the seal the answer is no. The app
 * (approval integrity) checks the seal; the lineage behind it is checked wherever it can be read.
 */
export function verifiedAuthorship(id: string, rev: Pick<ExplanationRevision, "contentHash" | "authorship" | "authorshipEvidence" | "authorshipUnresolved" | "contributors">, o: AuthorshipCheck = {}): VerifiedAuthorship {
  const problems: string[] = [];
  const a = rev.authorship, e = rev.authorshipEvidence;
  if (rev.authorshipUnresolved) problems.push(`authorship unresolved: ${rev.authorshipUnresolved.reason}`);
  if (!a) problems.push("no recorded authorship");
  else if ((a.author !== "Claude" && a.author !== "Codex") || !SHA.test(a.commit)) problems.push("malformed authorship record");
  if (!e) problems.push("no lineage evidence for this revision");
  else {
    if (e.rule !== LINEAGE_RULE || !/^sha256:[0-9a-f]{64}$/.test(e.digest ?? "")) problems.push("lineage seal is not authorship-lineage@1");
    if (a && e.author !== a.author) problems.push(`recorded author ${a.author} conflicts with lineage author ${e.author}`);
  }
  const l = o.lineage;
  if (l === null) problems.push("no recorded lineage for this revision");
  else if (l) {
    if (!SHA.test(l.ref ?? "") || !Array.isArray(l.points) || !l.points.length || l.points.some((p) => !SHA.test(p.at) || !Array.isArray(p.commits) || !p.commits.length || p.commits.some((c) => !SHA.test(c)) || !/^sha256:[0-9a-f]{64}$/.test(p.to)))
      problems.push("malformed lineage");
    else {
      if (l.points.at(-1)!.to !== rev.contentHash) problems.push("lineage is for another revision (stale hash)");
      if (a && !l.points.some((p) => p.commits.includes(a.commit))) problems.push("recorded commit did not produce this content");
      if (new Set(l.points.map((p) => p.at)).size !== l.points.length) problems.push("malformed lineage (a change point repeats)");
      if (e && e.digest !== evidenceDigest(id, rev.contentHash, e.author, l)) problems.push("lineage does not match its seal");
    }
  }
  const t = o.traced;
  if (t) {
    if (t.problems.length) problems.push(`git history: ${t.problems.join("; ")}`);
    if (t.contentHash !== rev.contentHash) problems.push("git history: the content at this ref is not this revision");
    if (t.author !== a?.author) problems.push(`git history gives author ${t.author}, not ${a?.author ?? "none"}`);
    if (!l || canonicalJson(t.points) !== canonicalJson(l.points)) problems.push("git history does not reproduce the recorded lineage");
  }
  // independent-session@1: the contributing sessions, sealed to this revision's lineage seal
  const cs = rev.contributors;
  if (cs) {
    if (cs.rule !== SESSION_RULE || !Array.isArray(cs.sessions) || typeof cs.complete !== "boolean" || cs.sessions.some((x) => sessionId(x) !== x) || canonicalJson(cs.sessions) !== canonicalJson([...new Set(cs.sessions)].sort()))
      problems.push("malformed contributing-session seal");
    else if (!e || cs.digest !== contributorsDigest(id, rev.contentHash, e.digest, cs.sessions, cs.complete)) problems.push("contributing sessions do not match their seal");
    if (o.sessions && (canonicalJson([...new Set(o.sessions.sessions)].sort()) !== canonicalJson(cs.sessions) || o.sessions.complete !== cs.complete))
      problems.push("git history: the sessions that wrote this revision are not the sealed ones");
  } else if (o.sessions) problems.push("git history: no contributing-session seal to compare");
  const author = !problems.length && a ? a.author : null;
  const reviewer: LessonAI | null = author === "Claude" ? "Codex" : author === "Codex" ? "Claude" : null;
  const claudeExcept = author === "Codex" ? [] : author === "Claude" && cs?.complete ? [...cs.sessions] : null;
  if (o.reviewer !== undefined) {
    const s = o.reviewerSession === undefined ? undefined : sessionId(o.reviewerSession);
    if (!reviewer) problems.push("no AI may review this revision");
    else if (s === null) problems.push(`reviewer session ${o.reviewerSession} is not a Claude session id`);
    else if (o.reviewer === reviewer) { if (reviewer === "Codex" && s) problems.push("a Codex decision carries no Claude session"); }
    else if (o.reviewer === "Claude" && author === "Claude") {
      if (!s) problems.push("a Claude review of a Claude-written revision needs the reviewing session (--session)");
      else if (!claudeExcept) problems.push(cs ? "a commit of this revision's lineage has no Claude-Session trailer: only Codex may review it" : "the sessions that wrote this revision are not established: only Codex may review it");
      else if (claudeExcept.includes(s)) problems.push(`session ${s} contributed to this revision: only Codex or another Claude session may review it`);
    } else problems.push(`only ${reviewer}${author === "Claude" ? " or an independent Claude session" : ""} may review this revision`);
  }
  return { eligible: !problems.length, author, reviewer, claudeExcept, problems };
}

// ---------------------------------------------------------------- registry and mode

// the registry in use and the teaching mode live on globalThis, so that every copy of this module (ESM and CJS loads of the same file in
// one process) sees one state, as review.ts and evidence.ts do
// the app's mode is fixed at build time (frontend scripts/build.mjs defines __OPENPATH_TEACHING_MODE__); never set from the page
declare const __OPENPATH_TEACHING_MODE__: string | undefined;
// The Year build fixes __OPENPATH_TEACHING_MODE__ at compile time. Its bundle
// eliminates the Node-only rehearsal branch, including the environment lookup.
export const internalTopicDemonstration = () =>
  typeof __OPENPATH_TEACHING_MODE__ === "undefined" && typeof window === "undefined" &&
  typeof process !== "undefined" && process.release?.name === "node" &&
  process.env.OPENPATH_INTERNAL_TOPIC_DEMO === "1" && teachingMode() === "demonstration";

export const topicReferral = "Go through this problem with a teacher or parent.";
const buildMode = (): TeachingMode => (typeof __OPENPATH_TEACHING_MODE__ !== "undefined" && __OPENPATH_TEACHING_MODE__ === "supervised-evaluation" ? "supervised-evaluation" : "demonstration");
const G = globalThis as { __openpathExplanationReview?: { registry: ExplanationRegistry; index: Map<string, ExplanationRecord>; mode: TeachingMode; blocked: Set<string> } };
const state = (G.__openpathExplanationReview ??= (() => { const r = registryData as unknown as ExplanationRegistry; return { registry: r, index: new Map(r.entries.map((e) => [e.id, e])), mode: buildMode(), blocked: new Set((blocklistData as Blocklist).entries.map((b) => `${b.id}@${b.contentHash}`)) }; })());
export const explanationBlocklist = () => blocklistData as Blocklist;
const isBlocklisted = (id: string, hash: string) => state.blocked.has(`${id}@${hash}`);
export const explanationRegistry = () => state.registry;
/** Replace the registry (tests, and the review tooling); returns the previous one. */
export function setExplanationRegistry(r: ExplanationRegistry): ExplanationRegistry {
  const prev = state.registry;
  state.registry = r;
  state.index = new Map(r.entries.map((e) => [e.id, e]));
  return prev;
}
export const teachingMode = () => state.mode;
/** Set the teaching mode for this process (the app is a demonstration unless configured otherwise); returns the previous. */
export function setTeachingMode(m: TeachingMode): TeachingMode {
  if (m !== "demonstration" && m !== "supervised-evaluation") throw new Error(`${EXPLANATION_REVIEW}: unknown teaching mode ${m}`);
  const prev = state.mode;
  state.mode = m;
  return prev;
}

/** Whether an educator approval is genuine as far as the registry can tell (who, role, date, scope, digest). */
export function approvalIntegrity(rec: ExplanationRecord, rev: ExplanationRevision, reg: ExplanationRegistry = state.registry): string[] {
  const problems: string[] = [];
  if (rev.status !== "approved") {
    if (rev.scope.includes("supervised-evaluation")) problems.push("only an approved revision may be used in supervised evaluation");
    if (rev.reviewerRole === "educator" && rev.provenance.source !== "educator") problems.push("educator role without educator provenance");
    return problems;
  }
  const who = reg.reviewers.find(r => r.id === rev.reviewer);
  if (rev.provenance.source === "independent-ai") {
    const v = verifiedAuthorship(rec.id, rev, { reviewer: rev.reviewer, reviewerSession: rev.reviewerSession });
    if (!who || who.role !== "ai-reviewer" || rev.reviewerRole !== "ai-reviewer" || !v.eligible)
      problems.push(`independent review needs an authorised reviewer who did not write the revision (the other AI, or a Claude session that wrote none of it) and verified authorship${v.problems.length ? ` (${v.problems.join("; ")})` : ""}`);
    if (rev.provenance.by !== who?.id || !rev.provenance.note.trim() || rev.provenance.at !== rev.reviewedAt)
      problems.push("missing revision reviewer, date or reason");
  } else {
    if (rev.provenance.source !== "educator" || rev.reviewerRole !== "educator" || who?.role !== "educator")
      problems.push("missing authorised educator approval");
  }
  if (!rev.reviewedAt || Number.isNaN(Date.parse(rev.reviewedAt))) problems.push("no review date");
  else if (who && Date.parse(rev.reviewedAt) < Date.parse(who.addedAt)) problems.push("reviewed before the reviewer was authorised");
  if (rev.approvalDigest !== approvalDigest(rec.id, rev)) problems.push("approval digest does not match the revision");
  return problems;
}

// ---------------------------------------------------------------- eligibility

/** The teaching-check findings that confirm mathematically wrong content (a false arithmetic claim, or a worked result that is
 *  not the question's checked answer). Incomplete verification ("not-checked", "worked-unverified") is not among them. */
export const UNSAFE_VIOLATIONS = ["claim-false", "result-mismatch"] as const;
export const confirmedUnsafe = (m: Module, s: Strategy): string[] =>
  teachingEligibility(m, s).violations.filter((v) => UNSAFE_VIOLATIONS.some((u) => v.endsWith(`: ${u}`)));

export interface EligibilityCheck { check: "exists" | "record" | "revision" | "not-blocked" | "integrity" | "approved-for-usage" | "competency" | "intervention" | "misconception-evidence"; ok: boolean; detail: string }
export interface ContentEligibility {
  contract: typeof EXPLANATION_REVIEW;
  id: string;
  mode: TeachingMode;
  usage: "intervention" | "lesson";
  eligible: boolean;
  /** The status of the current revision; "unreviewed" when there is no record of it. */
  status: ReviewStatus | "unreviewed";
  /** An educator approval of this exact revision, verified. */
  independentlyApproved: boolean;
  educatorApproved: boolean;
  contentHash: string | null;
  checks: EligibilityCheck[];
  failed: EligibilityCheck["check"][];
  /** What may be said to the learner about this explanation (never "approved" unless educatorApproved). */
  label: string;
}
export interface EligibilityRequest {
  /** The skill being taught. */
  competency: string;
  mode?: TeachingMode;
  /** The misconceptions established for this learner in this skill (misconception-evidence.ts: ids), or true when one is
   *  established but its id is not known (a finding passed in by recovery). A misconception-specific explanation needs the one it
   *  addresses. Boolean-only or unresolved evidence never licenses a specific intervention. */
  misconceptionEvidence?: boolean | readonly string[];
  /** An intervention chosen for this learner, or a general lesson page (no diagnosis implied). */
  usage?: "intervention" | "lesson";
}

/**
 * Whether this explanation may be shown as teaching now. Every check is evaluated and reported; it is eligible only
 * when all pass. A refusal never substitutes other content: the caller chooses another eligible explanation or pauses.
 */
export function contentEligibility(module: Module | null | undefined, strategy: Strategy | null | undefined, req: EligibilityRequest, reg: ExplanationRegistry = state.registry): ContentEligibility {
  const m = req.mode ?? state.mode, usage = req.usage ?? "intervention";
  const checks: EligibilityCheck[] = [];
  const add = (check: EligibilityCheck["check"], ok: boolean, detail: string) => { checks.push({ check, ok, detail }); return ok; };
  const id = module && strategy ? explanationId(module.competency, strategy.id) : `${req.competency}#${strategy?.id ?? "?"}`;
  const out = (status: ContentEligibility["status"], hash: string | null, approved: boolean, aiReviewer?: string): ContentEligibility => {
    const failed = checks.filter((c) => !c.ok).map((c) => c.check);
    const eligible = !failed.length;
    const label = !eligible ? "Not shown: this explanation is not cleared for use here."
      : aiReviewer && approved ? `Approved by ${aiReviewer} after independent AI review.`
      : approved ? "Approved by an educator for supervised evaluation."
      : "Demonstration: this explanation has not been approved by an educator.";
    return { contract: EXPLANATION_REVIEW, id, mode: m, usage, eligible, status, independentlyApproved: approved && eligible, educatorApproved: !aiReviewer && approved && eligible, contentHash: hash, checks, failed, label };
  };
  const inModule = !!module && !!strategy && (strategy.id === CHAPTER ? canonicalJson(strategy.screens) === canonicalJson(module.chapter) : module.strategies.some((x) => x === strategy || x.id === strategy.id));
  const exists = inModule && strategy!.screens.length > 0 && strategy!.screens.every((sc) => sc.text.join("").trim().length > 0);
  if (!add("exists", exists, exists ? "content present" : "no such explanation, or it has no text")) return out("unreviewed", null, false);
  const hash = contentHash(module!.competency, strategy!);
  const listed = isBlocklisted(id, hash);
  const rec = reg === state.registry ? state.index.get(id) : reg.entries.find((e) => e.id === id);
  if (!add("record", !!rec, rec ? "review record found" : "no review record: unreviewed content is not shown")) return out("unreviewed", hash, false);
  const rev = rec!.revisions.find((r) => r.contentHash === hash);
  if (!add("revision", !!rev, rev ? "the review applies to this exact revision" : "the content changed since its review: the earlier decision no longer applies")) return out("unreviewed", hash, false);
  add("not-blocked", rev!.status !== "blocked" && !listed, rev!.status === "blocked" || listed ? `blocked${listed ? " (blocklist)" : ""}: ${rev!.knownIssues.join("; ") || "see the blocklist"}` : "not blocked");
  const meta = [
    rec!.competency !== module!.competency && "record competency differs from the content",
    rec!.strategy !== strategy!.id && "record strategy differs from the content",
    rec!.intervention !== strategy!.kind && "record intervention type differs from the content",
    rec!.misconceptionSpecific !== isMisconceptionSpecific(strategy!) && "record misconception flag differs from the content",
    (rec!.addresses ?? null) !== addressedMisconception(strategy!) && "record addressed misconception differs from the content",
  ].filter((x): x is string => !!x);
  if (strategy!.addresses !== undefined && addressedMisconception(strategy!) === null) meta.push("explicit misconception target is not supported by its task instances");
  const integrity = [...meta, ...approvalIntegrity(rec!, rev!, reg)];
  // Only a positive approval needs passing teaching checks. Any other independent decision (revision_required, demo_only)
  // is a finding, not a clearance: incomplete automatic verification does not invalidate it, but checks that confirm a
  // false claim or a result mismatch refuse it (that content must be blocked, not shown as an ordinary revision).
  if (rev!.provenance.source === "independent-ai") {
    if (rev!.status === "approved" && !teachingEligibility(module!, strategy!).eligible) integrity.push("automatic teaching checks failed");
    const unsafe = confirmedUnsafe(module!, strategy!);
    if (rev!.status !== "approved" && unsafe.length) integrity.push(`automatic teaching checks confirm unsafe content (${unsafe.join("; ")}): block this revision`);
  }
  add("integrity", !integrity.length, integrity.length ? integrity.join("; ") : "review metadata consistent");
  const allowed = (!strategy!.requiresEducatorApproval || rev!.status === "approved" || internalTopicDemonstration()) && MODE_POLICY[m].statuses.includes(rev!.status) && (m === "demonstration" || rev!.scope.includes(m));
  add("approved-for-usage", allowed, allowed ? `${rev!.status} may be shown in ${m}` : `${rev!.status} may not be shown in ${m}`);
  const sameSkill = req.competency === module!.competency && rec!.competency === req.competency;
  add("competency", sameSkill, sameSkill ? "explanation is for the skill being taught" : `explanation is for ${module!.competency}, not ${req.competency}`);
  add("intervention", MODE_POLICY[m].interventions.includes(strategy!.kind), `${strategy!.kind} ${MODE_POLICY[m].interventions.includes(strategy!.kind) ? "is" : "is not"} permitted in ${m}`);
  const needsEvidence = usage === "intervention" && isMisconceptionSpecific(strategy!);
  const about = needsEvidence ? addressedMisconception(strategy!) : null, ev = req.misconceptionEvidence;
  const evidenced = !needsEvidence || (!!about && Array.isArray(ev) && ev.includes(about));
  add("misconception-evidence", evidenced, !needsEvidence ? "no misconception claimed"
    : evidenced ? `established for this learner: ${about ?? "a misconception (the one addressed is not recorded)"}`
    : `about ${about ?? "a misconception"}, which is not established for this learner${Array.isArray(ev) && ev.length ? ` (established: ${ev.join(", ")})` : ""}`);
  return out(rev!.status, hash, rev!.status === "approved" && !integrity.length, rev!.provenance.source === "independent-ai" ? rev!.reviewer : undefined);
}

/** Registry validation (scripts/explanation-review.ts check; tests): structural rules every committed registry meets. */
export function validateRegistry(reg: ExplanationRegistry, modules: Module[], blocklist: Blocklist = explanationBlocklist(), lineages?: ReadonlyMap<string, AuthorshipLineage>): string[] {
  const problems: string[] = [];
  if (reg.schema !== EXPLANATION_REVIEW) problems.push(`schema ${reg.schema}`);
  const ids = new Set<string>();
  for (const e of reg.entries) {
    if (ids.has(e.id)) problems.push(`${e.id}: duplicate record`);
    ids.add(e.id);
    if (e.id !== explanationId(e.competency, e.strategy)) problems.push(`${e.id}: id does not match competency and strategy`);
    const hashes = new Set<string>();
    for (const r of e.revisions) {
      if (hashes.has(r.contentHash)) problems.push(`${e.id}: two decisions for one revision`);
      hashes.add(r.contentHash);
      if (!["approved", "pending_review", "revision_required", "demo_only", "blocked"].includes(r.status)) problems.push(`${e.id}: unknown status ${r.status}`);
      if (r.status === "blocked" && !r.knownIssues.length) problems.push(`${e.id}: blocked without a recorded issue`);
      // an independent approval whose authorship the attribution tool has marked unresolved is kept for audit and is inert
      // (contentEligibility refuses it: integrity); listed by inertApprovals, not a structural problem of the registry
      if (!(r.authorshipUnresolved && r.provenance.source === "independent-ai")) for (const p of approvalIntegrity(e, r, reg)) problems.push(`${e.id} ${r.contentHash.slice(7, 19)}: ${p}`);
      // with the recorded lineages (tooling, tests): every seal must match its lineage (verified-authorship@1)
      if (lineages && r.authorshipEvidence && !r.authorshipUnresolved)
        for (const p of verifiedAuthorship(e.id, r, { lineage: lineages.get(`${e.id}@${r.contentHash}`) ?? null }).problems) problems.push(`${e.id} ${r.contentHash.slice(7, 19)}: ${p}`);
    }
  }
  // blocked revisions and the blocklist agree, both ways
  const listed = new Set(blocklist.entries.map((b) => `${b.id}@${b.contentHash}`));
  for (const e of reg.entries) for (const r of e.revisions) if (r.status === "blocked" && !listed.has(`${e.id}@${r.contentHash}`)) problems.push(`${e.id}: blocked revision missing from the blocklist`);
  for (const b of blocklist.entries) if (!reg.entries.some((e) => e.id === b.id && e.revisions.some((r) => r.contentHash === b.contentHash && r.status === "blocked"))) problems.push(`${b.id}: blocklisted revision not recorded as blocked`);
  for (const m of modules)
    for (const s of [...m.strategies, ...(m.chapter.length ? [chapterExplanation(m)] : [])]) {
      const e = reg.entries.find((x) => x.id === explanationId(m.competency, s.id));
      if (!e) { problems.push(`${explanationId(m.competency, s.id)}: no record`); continue; }
      if (!e.revisions.some((r) => r.contentHash === contentHash(m.competency, s))) problems.push(`${e.id}: current revision not registered`);
      if (e.intervention !== s.kind) problems.push(`${e.id}: record intervention ${e.intervention}, content ${s.kind}`);
      if (e.misconceptionSpecific !== isMisconceptionSpecific(s)) problems.push(`${e.id}: record misconception flag differs from the content`);
      if ((e.addresses ?? null) !== addressedMisconception(s)) problems.push(`${e.id}: record addressed misconception differs from the content`);
    }
  return problems;
}

/** Independent AI decisions whose authorship is marked unresolved: recorded, never honoured (approvalIntegrity fails). */
export const inertApprovals = (reg: ExplanationRegistry = state.registry) =>
  reg.entries.flatMap((e) => e.revisions.filter((r) => r.authorshipUnresolved && r.provenance.source === "independent-ai").map((r) => ({ id: e.id, contentHash: r.contentHash, status: r.status, reason: r.authorshipUnresolved!.reason })));

/** The current revision's record, for display and tooling. */
export function currentRevision(m: Module, s: Strategy, reg: ExplanationRegistry = state.registry): { record: ExplanationRecord; revision: ExplanationRevision } | null {
  const record = reg.entries.find((e) => e.id === explanationId(m.competency, s.id));
  const revision = record?.revisions.find((r) => r.contentHash === contentHash(m.competency, s));
  return record && revision ? { record, revision } : null;
}
