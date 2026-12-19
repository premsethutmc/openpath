import type {StudyTime,StudyAdvice,StudySummary} from "./study-session";
/**
 * A learner's My Learning Year records: kind "learning_record" in the existing (append-only) mathematics record of the
 * same OpenPath account and learner. Everything else (year, curriculum, tiles, statuses, plan) is derived from them.
 */
import type { CurriculumRelease } from "./curriculum";
import { isQuestion } from "./content";
import { creditOf } from "./grade";
import { quarantined } from "./question-status";
import { exposureKey } from "./families";
import { isWritten, MARKED_NOT, MARKED_RIGHT, type WrittenMark } from "./written";

export type LearningActivity = "diagnostic" | "probe" | "guided" | "check" | "practice" | "transfer" | "retention" | "original" | "challenge";
interface Base {
  kind: "learning_record";
  id: string;
  at: string;
  learnerId: string;
  sessionId: string;
}
/** assessment@1: what the authoritative assessment decided, kept apart (a correct answer is not method mastery; unresolved is not incorrect) */
export interface AttemptAssessment {
  policy: "assessment@1";
  answerCorrect: boolean | null;
  methodExamined: boolean;
  derivationVerified: boolean;
  firstError: null | { transition: number; from: string; to: string; kind: string; explanation: string };
  clarificationRequired: boolean;
  aiFallbackUsed: boolean;
  unresolved: boolean;
  source: "kernel" | "legacy" | "educator" | "held" | "disagreement" | "parser" | "verifier" | "infrastructure";
}
export type LearningRecord =
  | (Base & { record: "enrol"; grade: number; academicYear: string; curriculum: { id: string; version: string; hash: string } })
  | (Base & { record: "foundation_pathway"; policy: "mathematics-pathway@1"; target: string; active: boolean })
  | (Base & { record: "goal"; pathway: string; targetYear?: number; active: boolean })
  | (Base & { record: "curriculum"; release: CurriculumRelease })
  | (Base & { record: "attempt"; questionId: string; response: string; activity: LearningActivity; hints: number; solution: boolean; competency: string; context?: string; working?: string[]; assessment?: AttemptAssessment; decision?: ServerDecision; /** timing@1: about how long the question was on screen before this answer, in ms (absent on older records and after a long pause) */ ms?: number })
  // episode (research, deep-recovery@0): the recovery episode that delivered this lesson; absent on every older record
  | (Base & { record: "teach"; rule: string; strategy: string; competency: string; methodAlignment?: string; episode?: string; /** the exact explanation shown: "<id>@sha256:<hash>" (usage@1) */ explanation?: string })
  | (Base & { record: "topic_session"; academicYear: string; stage: "diagnostic" | "plan"; target: string; minutes?: 15 | 30 | 60; curriculum: { id: string; version: string; hash: string } })
  | (Base & { record: "study_session"; planId:string; revision:number; phase:"start"|"active"|"ended"; time:StudyTime; advice?:StudyAdvice; summary?:StudySummary })
  | (Base & { record: "skip"; target: string })
  // understanding@1: one finished round of a start-here idea's own questions (foundations@1): how many were asked and how many
  // were right at the first choice. What the learner DID on the idea behind a skill; never an attempt, never mastery evidence.
  | (Base & { record: "understand"; policy: "understanding@1"; competency: string; concept: string; round: number; asked: number; firstTry: number })
  // why-taps@1: the learner asked for the reason of a worked step (step = its number from 0, or -1 for "Break it down", all
  // steps). Not an attempt and not evidence: it shows which explanations children need, so the step can be written better.
  | (Base & { record: "why"; policy: "why-taps@1"; competency: string; screen: string; step: number })
  // own-numbers@1: the learner changed the numbers of an explanation (vary.ts) to their own, e.g. "a=10,b=4". What the child
  // explored, for the parent and for choosing examples later; never an attempt and never evidence of the skill.
  | (Base & { record: "explore"; policy: "own-numbers@1"; competency: string; screen: string; values: string });

/** grading-decision@1 as the SERVER recorded it (stage 7). Only the server adds it (a browser that sends one is refused), so it is the
 *  recorded, authoritative verdict replay reads (D11); a later superseding decision (a regrade) is merged in by the loader. */
export interface ServerDecision { schema: "grading-decision@1"; decisionId: string; decidedBy: "server"; verdict: "correct" | "incorrect" | "unresolved" | "pending-educator"; reason: string; supersedes?: string; [k: string]: unknown }
const serverVerdict = (r: { decision?: ServerDecision }) => (r.decision && r.decision.schema === "grading-decision@1" && r.decision.decidedBy === "server" ? r.decision.verdict : null);
/** the events with the server's superseding decisions (GET .../events "decisions": attempt id -> decision) put in place of the recorded one */
export function withDecisions<E extends { kind: string }>(events: readonly E[], latest: Record<string, ServerDecision> | undefined): E[] {
  if (!latest || !Object.keys(latest).length) return [...events];
  return events.map((e) => { const r = e as unknown as { record?: string; id?: string }; return r.record === "attempt" && r.id && latest[r.id] ? ({ ...e, decision: latest[r.id] } as E) : e; });
}

export interface Attempt {
  id: string;
  at: string;
  session: string;
  questionId: string;
  response: string;
  activity: LearningActivity;
  hints: number;
  solution: boolean;
  competency: string;
  /** Which attempt at this question (1 = first). Only a first, unaided attempt can be independent evidence. */
  n: number;
  /** timing@1: about how long the question was on screen before this answer, in ms. Never part of how the answer counts. */
  ms?: number;
  context?: string;
  /** The learner's written working, line by line (working@1); never part of how the answer counts. */
  working?: string[];
  /** written@1: the learner's written answer and the educator's mark (the response is then the mark, never the text). */
  written?: { text: string; mark: WrittenMark };
  /** the answer credit as RECORDED (stage 7, D11): the server's decision, or the educator's mark. Absent only for a record saved before the
   *  server recorded decisions; evidence.ts then compares it again (decision 3: historical records are not reconstructed yet). */
  credit?: boolean;
  /** evidence@1 (pass-through): the assessment@1 evidence recorded with the answer (source, method examined, first invalid
   *  transition). Read-only context for diagnosis and reports; credit and evidence never read it. */
  assessment?: AttemptAssessment;
}
/** A written answer waiting for an educator's mark: kept, shown, and not evidence of anything. */
export interface PendingWritten {
  id: string;
  at: string;
  questionId: string;
  text: string;
  competency: string;
}
export interface LearnerRecords {
  /** Explicit, append-only opt-in; absent for every historical/default learner. */
  /** Derived by the validated planner, never accepted from an event. */
  readinessRoute?: readonly string[];
  pathway?: { policy: "mathematics-pathway@1"; target: string; active: boolean };
  enrolments: { at: string; grade: number; academicYear: string; curriculum: { id: string; version: string; hash: string } }[];
  goals: Map<string, { pathway: string; targetYear?: number; since: string }>;
  curricula: Map<string, CurriculumRelease>;
  attempts: Attempt[];
  teaching: { at: string; rule: string; strategy: string; competency: string; session: string; methodAlignment?: string; episode?: string; explanation?: string }[];
  skips: { at: string; target: string }[];
  /** understanding@1: finished start-here rounds, oldest first. Shown to the parent; used to offer the idea again. Not evidence of a skill. */
  understanding: { at: string; competency: string; concept: string; round: number; asked: number; firstTry: number }[];
  sessions: Record<string, string>;
  /** written@1: written answers not yet marked. */
  pending: PendingWritten[];
  /** assessment@1: submissions the assessment could not decide. They are not attempts: no credit either way, no effect on mastery or on the attempt number. */
  unresolved: { id: string; at: string; questionId: string; context?: string; assessment: AttemptAssessment }[];  /** handover@1: an educator's acknowledgement of a hand-over, as the SERVER returns it (an educator account with the parent's share; Django
   *  HandoverAcknowledgement, append-only). Never read from learner events: a learner record cannot carry one. */
  acknowledgements?: HandoverAcknowledgement[];
}
/** handover@1: one educator acknowledgement of a paused competency (server data; the reviewer is shown by role only) */
export interface HandoverAcknowledgement { id: string; at: string; competency: string; by: "educator"; recoveryEpisode?: string }

export function readRecords(learnerId: string, events: readonly { kind: string }[], marks: readonly WrittenMark[] = [], acknowledgements: readonly HandoverAcknowledgement[] = []): LearnerRecords {
  // handover@1: only well-formed server acknowledgements, oldest first (deterministic)
  const acks = acknowledgements.filter((x) => !!x && typeof x.id === "string" && typeof x.competency === "string" && x.by === "educator" && !Number.isNaN(Date.parse(x.at)))
    .map((x) => ({ id: x.id, at: x.at, competency: x.competency, by: "educator" as const, ...(typeof x.recoveryEpisode === "string" ? { recoveryEpisode: x.recoveryEpisode } : {}) })).sort((x, y) => Date.parse(x.at) - Date.parse(y.at) || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  const out: LearnerRecords = { enrolments: [], goals: new Map(), curricula: new Map(), attempts: [], teaching: [], skips: [], understanding: [], sessions: {}, pending: [], unresolved: [], acknowledgements: acks };
  const markOf = new Map(marks.map((m) => [m.attemptId, m]));
  const seen = new Set<string>();
  const count = new Map<string, number>();
  for (const raw of events) {
    if (raw.kind !== "learning_record") continue;
    const r = raw as LearningRecord;
    if (seen.has(r.id) || r.learnerId !== learnerId || !Number.isFinite(Date.parse(r.at))) continue;
    seen.add(r.id);
    out.sessions[r.sessionId] ??= r.at;
    if (r.record === "enrol") out.enrolments.push({ at: r.at, grade: r.grade, academicYear: r.academicYear, curriculum: r.curriculum });
    else if (r.record === "foundation_pathway" && r.policy === "mathematics-pathway@1" && typeof r.target === "string" && typeof r.active === "boolean") out.pathway = { policy: r.policy, target: r.target, active: r.active };
    else if (r.record === "goal") {
      if (r.active) out.goals.set(r.pathway, { pathway: r.pathway, targetYear: r.targetYear, since: r.at });
      else out.goals.delete(r.pathway);
    } else if (r.record === "curriculum") out.curricula.set(`${r.release.id}@${r.release.version}#${r.release.hash}`, r.release);
    else if (r.record === "attempt" && isWritten(r.questionId) && !markOf.has(r.id)) out.pending.push({ id: r.id, at: r.at, questionId: r.questionId, text: r.response, competency: r.competency });
    // "unresolved" is honoured only where the deterministic decision itself cannot decide (a record claiming it for a decidable answer is just an
    // attempt, so a wrong answer cannot be parked as "unresolved"). Approved policy P1 (2026-10-29, D16): every undecided submission sits
    // outside the attempts, however many are sent; abuse is limited by the server's request throttle, not by assessment.
    // question-status@1: an answer to a quarantined question is kept, but is never an attempt or mastery evidence, however many are sent
    else if (r.record === "attempt" && isQuestion(r.questionId) && serverVerdict(r) === "unresolved") out.unresolved.push({ id: r.id, at: r.at, questionId: r.questionId, ...(typeof r.context === "string" ? { context: r.context } : {}), assessment: r.assessment as AttemptAssessment });
    else if (r.record === "attempt" && quarantined(r.questionId)) out.unresolved.push({ id: r.id, at: r.at, questionId: r.questionId, ...(typeof r.context === "string" ? { context: r.context } : {}), assessment: r.assessment as AttemptAssessment });
    else if (r.record === "attempt" && isQuestion(r.questionId) && serverVerdict(r) === null && r.assessment?.unresolved === true && (r.assessment.source === "infrastructure" || creditOf(r.questionId, r.response) === null)) out.unresolved.push({ id: r.id, at: r.at, questionId: r.questionId, ...(typeof r.context === "string" ? { context: r.context } : {}), assessment: r.assessment });
    else if (r.record === "attempt" && isQuestion(r.questionId)) {
      // the same problem in another answer format is the same exposure: a second sight is never fresh evidence
      const key = exposureKey(r.questionId);
      const n = (count.get(key) ?? 0) + 1;
      count.set(key, n);
      const mark = isWritten(r.questionId) ? markOf.get(r.id) : undefined;
      // a marked written answer enters the engine as the educator's mark, never as the learner's own text
      const response = mark ? (mark.verdict === "correct" ? MARKED_RIGHT : MARKED_NOT) : r.response;
      out.attempts.push({ id: r.id, at: r.at, session: r.sessionId, questionId: r.questionId, response, activity: r.activity, hints: r.hints, solution: r.solution || (r.activity === "guided" && out.teaching.some((t) => t.rule === "foundation-lesson-review@1" && t.session === r.sessionId && t.competency === r.competency && Date.parse(t.at) <= Date.parse(r.at))), competency: r.competency, n, context: r.context, ...(r.working ? { working: r.working } : {}), ...(mark ? { written: { text: r.response, mark } } : {}), ...(mark ? { credit: mark.verdict === "correct" } : serverVerdict(r) === "correct" || serverVerdict(r) === "incorrect" ? { credit: serverVerdict(r) === "correct" } : {}) , ...(r.assessment ? { assessment: r.assessment } : {}), ...(typeof r.ms === "number" && r.ms > 0 && r.ms <= 600_000 ? { ms: r.ms } : {}) });
    } else if (r.record === "teach") out.teaching.push({ at: r.at, rule: r.rule, strategy: r.strategy, competency: r.competency, session: r.sessionId, ...(r.methodAlignment ? { methodAlignment: r.methodAlignment } : {}), ...(r.episode !== undefined ? { episode: r.episode } : {}), ...(r.explanation ? { explanation: r.explanation } : {}) });
    else if (r.record === "skip") out.skips.push({ at: r.at, target: r.target });
    else if (r.record === "understand") { if (r.policy === "understanding@1" && typeof r.competency === "string" && typeof r.concept === "string" && [r.round, r.asked, r.firstTry].every((n) => Number.isInteger(n) && n >= 0) && r.asked >= 1 && r.firstTry <= r.asked) out.understanding.push({ at: r.at, competency: r.competency, concept: r.concept, round: r.round, asked: r.asked, firstTry: r.firstTry }); }
  }
  return out;
}

export const currentEnrolment = (r: LearnerRecords) => r.enrolments.at(-1) ?? null;
