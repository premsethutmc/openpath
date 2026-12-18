import { teachingScopeFor } from "./teaching-presentation";
import { internalTopicDemonstration, topicReferral } from "./explanation-review";
import { alignmentActive, alignmentEntry, followupCompatible, methodCompatibility, qualifiedFollowup } from "./method-alignment";
import { taughtExposureKeys } from "./teaching-exposure";
/**
 * The unified learning module (Explore → Strategy → Chapter → Practise → Verify) and prerequisite recovery.
 *
 *   Explore    1 to 3 diagnostic questions (diagnostic.ts)
 *   Strategy   chosen from the diagnosis AND from what the learner already shows: a strategy's "needs" are quick probe
 *              questions (for 7 × 8: is 7 × 7 known? 7 × 5 and 7 × 3? 7 × 2?). A strategy built on something the
 *              learner showed comes first; one built on something they missed comes last.
 *   Chapter    the module's mini-chapter and the strategy's own screens (one small step)
 *   Practise   one guided question (hints; assisted), then one fresh check alone: english-core's planRule decides
 *              (teach → guided → reassess; a failed block changes strategy; strategies used up → a person)
 *   Verify     practice and transfer questions alone; a delayed check RETENTION_DAYS after independent success
 *
 * Recovery from an original problem walks the "supports" graph (cycle-safe, at most RECOVERY_DEPTH levels in one
 * session), assesses the supporting skills that are not already shown, teaches the one that is missing, and goes back to
 * the original problem. A success after help is recorded as help, never as independent work.
 */
import { PLANNER_POLICY_DRAFT, planRule, type PlannerDecision, type PlannerPolicy } from "../../english-core/src/planner";
import { rateOf, type InterventionSummary, type MisconceptionRecord, type RuleState } from "../../english-core/src/rule-evidence";
import { poolFamilies, moduleFor, question, type Module, type Strategy } from "./content";
import { diagnose, type Diagnosis } from "./diagnostic";
import { DAY, evidenceFor, independentAttempt, nativeItem, questionSteps, rightAnswer, type SkillEvidence } from "./evidence";
import { exposureKey, FAMILIES, gradeOfQuestion, parseProblem, phaseOf as phaseOfQ, phasePool, problemKeyOf, problemOf, type Phase } from "./families";
import { graph, walkSupports } from "./graph";
import { learnerVector } from "./learner-vector";
import { quarantined } from "./question-status";
import { modulePhasePool } from "./library";
import { discriminatingProbe, familyOf, hypothesesFor, investigateContext, investigation, investigationTrigger, openHypothesis, teachingMatchesMisconception } from "./hypotheses";
import { claimWording, NEUTRAL_CLAIM, nextFromReasoning, probeReading, reason, withTail, type Reasoning } from "./reasoning";
import { alignedPractice, teachingEligibility, type TeachingEligibility } from "./teaching-contract";
import { contentEligibility, isMisconceptionSpecific, teachingMode, type ContentEligibility } from "./explanation-review";
import { evidenceBasis, type EvidenceBasis } from "./misconception-evidence";
import type { Attempt, LearnerRecords } from "./records";
import { connectedSkill, connectionConfig } from "./skill-connections";
import { classifyQuestionWith } from "./subskill-projection";
import { keyboardOffered, writtenTask } from "./written";
import { stepsHelp } from "./step-help";
import { IA, IM, MT, keysOf, opKey, STEP_CHECK, stepCheck, stepCheckContext, type StepCheckDeps, promptStep } from "./step-check";
import { isolatedRecallKey, shownMultiplicationFacts, verifiedArithmeticSupport, carryProbe, gapCandidates, QUESTION_CAP, signProbeKey, stepFirst, taughtBefore } from "./step-first";
import { blocksTransfer, heldByTeaching, presentedProblems, unitOfQuestion, unitOfStrategy, unitStates, type SkillUnit, type UnitState } from "./skill-units";

/** The shared planner's draft policy with this engine's block size (one guided question, one fresh check, no contrast). */
export const MODULE_POLICY: PlannerPolicy = { ...PLANNER_POLICY_DRAFT, guidedItems: 1, reassessItems: 1, reassessPassMin: 1, reassessContrastItems: 0, version: `${PLANNER_POLICY_DRAFT.version}+learning-module@1` };
export const RECOVERY_DEPTH = 2;
/** deeper-support@1: how many more levels recovery may go below a support she is failing */
export const DEEPER_LEVELS = 2;

const of = (m: Module) => (a: Attempt) => question(a.questionId).competency === m.competency;
/** level@1: the learner's grade (their current enrolment), and whether a question is within it: a problem from a
 * later grade is never asked (it is reached in that grade); one from an earlier grade may be (recovery, review). */
const gradeOf = (records: LearnerRecords) => records.enrolments.at(-1)?.grade ?? null;
export const withinGrade = (records: LearnerRecords, qid: string) => {
  const g = gradeOf(records);
  const q = g === null ? null : gradeOfQuestion(qid);
  return records.readinessRoute?.includes(question(qid).competency) || g === null || q === null || q <= g;
};
/** grade-order@1: a learner meets questions of their own grade before those of an earlier grade. 0: on the learner's grade (or a
 *  question with no grade); 1: below it. Below-grade questions stay available (recovery, review), only later; on a readiness
 *  route (prerequisites on purpose) nothing is reordered. */
export const gradeRank = (records: LearnerRecords) => (qid: string): number => {
  const g = gradeOf(records);
  if (g === null) return 0;
  const q = gradeOfQuestion(qid);
  return q !== null && q < g && !records.readinessRoute?.includes(question(qid).competency) ? 1 : 0;
};
/** The ids in grade order for this learner (stable: the given order within each rank). */
export const gradeFirst = (records: LearnerRecords, ids: readonly string[]): string[] => {
  const r = gradeRank(records);
  return ids.map((id, i) => [r(id), i, id] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
};
/** The diagnosis of a module for this learner: on-grade exploratory questions are asked first (grade-order@1). */
export const learnerDiagnosis = (m: Module, records: LearnerRecords) => diagnose(m, records.attempts, gradeRank(records));
/** The learner's first attempt at this problem, in either answer format (one exposure). */
const answered = (records: LearnerRecords, qid: string) => records.attempts.find((a) => exposureKey(a.questionId) === exposureKey(qid)) ?? (records.pending?.some((p) => p.questionId === qid) ? ({ questionId: qid } as unknown as Attempt) : null);
/**
 * depth@1: the next question of a phase from the module's family pool that this learner has never seen (in either
 * format). null when the pool has no unseen question left: the module then says so; nothing is repeated as evidence.
 */
export function fromPool(m: Module, phase: Phase, records: LearnerRecords): string | null {
  if (!m.pool) return null;
  const seen = new Set(records.attempts.map((a) => exposureKey(a.questionId)));
  // pools@1: from every family of the competency in turn
  const id = gradeFirst(records, modulePhasePool(m, phase)).find((id) => !seen.has(exposureKey(id)) && withinGrade(records, id)) ?? null;
  return id && phase === "check" ? situationFirst(m, id, records) : id;
}

/**
 * prereq-after-own@1 (ON by default since 2026-11-12; usePrerequisiteAfterOwn(false) restores the earlier order). The shipped order is: teach the skill itself first. When every
 * explanation of the skill has been tried and it is still wrong, the module paused for a person and the skills it builds on were
 * never checked, so a learner whose real gap is one step below stayed stuck. With the switch on:
 *   1. before such a pause, the module opens the existing recovery on the learner's latest wrong question of this skill, and the
 *      recovery (which no longer stops at "explanations have not clicked" for the problem's OWN skill) walks the skills it builds on
 *      exactly as it already does for an unsure diagnosis: the first one not shown is checked and, if needed, taught in its module;
 *      The skills below are checked most doubtful first (learner-vector@1), not in the graph's order.
 *   2. once a skill it builds on has been TAUGHT (a lesson, not just a right answer), this skill's explanations may be given once
 *      more: they were tried while that piece was missing. Only a lesson reopens them, so the loop is finite.
 * Nothing changes while no unshown, teachable skill is below: the module pauses for a person as before.
 */
const PREREQ = globalThis as { __openpathPrereqAfterOwn?: boolean; __openpathProveRepair?: boolean };
export function usePrerequisiteAfterOwn(on: boolean) { PREREQ.__openpathPrereqAfterOwn = on; }
export const prerequisiteAfterOwn = () => PREREQ.__openpathPrereqAfterOwn ?? true;

/**
 * prove-repair@1 (Class 10 recovery audit, fix 4): a problem that came out only after help (a lesson, a hint or the worked
 * solution between the first try and the retry) is not taken as proof the gap is repaired; the child may remember it, or be lucky. Before recovery ends, the child answers alone, in order:
 *   1. a new question of the same kind (the problem's own family, never asked before), then
 *   2. a new question of the same skill in another form (another of the skill's families; if it has none, a second new one).
 * Both right: the recovery ends as before ("solved after help"), now with the repair shown on new work.
 * Two of these wrong: the repair is not shown yet, and recovery stops for a person (nothing is counted as solved). They are
 * asked as "investigate" questions with the context prove:<problem>, so they count as ordinary answers on the skill.
 */
export function useProveRepair(on: boolean) { PREREQ.__openpathProveRepair = on; }
export const proveRepair = () => (PREREQ as { __openpathProveRepair?: boolean }).__openpathProveRepair ?? true;
export const proveContext = (original: string) => `prove:${original}`;
/** step-first@1 (step-first.ts; ON by default): after a problem's first wrong try, the exact calculations its steps perform are
 *  probed one question each before the prerequisite search; a wrong probe is that skill's gap, taught alone and checked. */
export function useStepFirst(on: boolean) { (PREREQ as { __openpathStepFirst?: boolean }).__openpathStepFirst = on; }
/** right-run@1: questions on the skills below a problem, all right alone since its first try, after which the search below stops */
export const RIGHT_RUN = 4;
export const rightRunOn = () => (PREREQ as { __openpathRightRun?: boolean }).__openpathRightRun ?? true;
export const stepFirstOn = () => (PREREQ as { __openpathStepFirst?: boolean }).__openpathStepFirst ?? true;
const PROVE_WRONG = 2;
/** The same supports, most doubtful first by the learner vector; equal doubt keeps the graph's order. */
/**
 * relevance-first@1: doubt orders supports only within one relevance tier, never across them. A skill the problem's own steps
 * use comes before what the competency graph names, and a direct support before a deeper one: a skill is checked because the
 * problem needs it, and only then because the learner may be weak in it (a low estimate on an unrelated skill never jumps
 * ahead of the arithmetic inside the problem).
 */
function byDoubt<T extends { id: string; type?: string; depth?: number }>(supports: T[], records: LearnerRecords): T[] {
  const vector = learnerVector(records);
  const doubt = (id: string) => vector.get(graph.evidenceTarget(id))?.estimate ?? 0.5;
  const tier = (s: T) => (s.type === "uses" ? 0 : s.depth ?? 1);
  return supports.map((s, i) => ({ s, i, t: tier(s), d: doubt(s.id) })).sort((x, y) => x.t - y.t || x.d - y.d || x.i - y.i).map((x) => x.s);
}
/** When a lesson on a skill this one builds on was last given (null: never, or the switch is off). */
function reopenedAt(competency: string, records: LearnerRecords): string | null {
  if (!prerequisiteAfterOwn()) return null;
  const own = graph.evidenceTarget(competency);
  const below = new Set(walkSupports(competency, RECOVERY_DEPTH).map((x) => graph.evidenceTarget(x.id)).filter((id) => id !== own));
  return records.teaching.filter((t) => below.has(graph.evidenceTarget(t.competency))).map((t) => t.at).sort().at(-1) ?? null;
}
/**
 * easier-first@1: for a child who is struggling (the walk-through rung), the same skill with less to hold in the head: the fresh
 * question with the fewest working steps, then the smallest numbers. Only the walk-through and the first check alone after it use
 * it; after a right answer alone the ordinary order (and its harder questions) comes back.
 */
const easeCache = new Map<string, number>();
export function ease(id: string): number {
  const hit = easeCache.get(id);
  if (hit !== undefined) return hit;
  const steps = stepsHelp(id)?.length ?? 9;
  const prompt = (() => { try { return question(id).prompt; } catch { return ""; } })();
  const digits = (prompt.match(/\d/g) ?? []).length;
  const v = steps * 100 + digits;
  easeCache.set(id, v);
  return v;
}
let easierOn = true;
/** easier-first@1 can be switched off to compare (simulations, tests); on by default */
export const useEasierFirst = (on: boolean) => { easierOn = on; };
function easiest(m: Module, phase: Phase, records: LearnerRecords, ok: (id: string) => boolean = () => true): string | null {
  if (!m.pool) return null;
  if (!easierOn) { const seen0 = new Set([...records.attempts, ...records.unresolved].map((a) => exposureKey(a.questionId))); return gradeFirst(records, modulePhasePool(m, phase)).find((id) => !seen0.has(exposureKey(id)) && withinGrade(records, id) && ok(id)) ?? null; }
  const seen = new Set([...records.attempts, ...records.unresolved].map((a) => exposureKey(a.questionId)));
  const open = gradeFirst(records, modulePhasePool(m, phase)).filter((id) => !seen.has(exposureKey(id)) && withinGrade(records, id) && ok(id)).slice(0, 200);
  return open.reduce<string | null>((best, id) => (best === null || ease(id) < ease(best) ? id : best), null);
}
/** together@1: the last rung before a person. When every explanation has been tried and the answers alone are still wrong, the
 *  product does not stop: it works one fresh question WITH the learner, step by step (the typed step help, opened for them, each
 *  step theirs to type), then asks one like it alone. A walk-through is practice with help (activity "guided", context "together"):
 *  it is never evidence. Bounded: TOGETHER.all in one opening of the skill, TOGETHER.sitting in one sitting; after that the
 *  product stops for the day, or for a person. Null: nothing left for this rung. */
export const TOGETHER = { all: 4, sitting: 2, context: "together" } as const;
let togetherOn = true;
/** Tests about the stop itself (hand-over, re-entry) turn the rung off, as they do prereq-after-own@1. */
export const useTogether = (on: boolean) => { togetherOn = on; };
function workTogether(m: Module, competency: string, records: LearnerRecords, session: string): Pick<ModuleState, "phase" | "question" | "activity" | "context" | "why" | "reason"> | "tomorrow" | null {
  if (!togetherOn || !m.pool) return null;
  const since = reopenedAt(competency, records) ?? "";
  const mine = records.attempts.filter((a) => of(m)(a) && a.at > since);
  const walked = mine.filter((a) => a.context === TOGETHER.context);
  const last = walked.at(-1);
  const alone = last ? mine.filter((a) => a.at > last.at && independentAttempt(a)) : [];
  // after a walk-through: one like it alone; right, and the next is alone too (the ordinary checks take over once it shows)
  if (last && (!alone.length || rightAnswer(alone.at(-1)!))) {
    // easier-first@1: the first one alone after a walk-through is the easiest fresh check; after a right one, the ordinary order
    const q = (!alone.length ? easiest(m, "check", records) : null) ?? fromPool(m, "check", records);
    if (q) return { phase: "check", question: q, why: `together@1: alone after walk-through ${walked.length}`, reason: alone.length ? "Right on your own. One more, to be sure." : "We did that one together. Now one like it on your own." };
  }
  if (walked.length >= TOGETHER.all) return null;
  if (walked.filter((a) => a.session === session).length >= TOGETHER.sitting) return "tomorrow";
  const q = easiest(m, "practice", records, (id) => keyboardOffered(id) && (stepsHelp(id)?.length ?? 0) >= 2);
  if (!q) return null;
  return { phase: "guided", question: q, activity: "guided", context: TOGETHER.context, why: `together@1: walk-through ${walked.length + 1} of ${TOGETHER.all}`, reason: "Let's do this one together, one step at a time. You type each step." };
}
const TOMORROW = "That is enough of this one for today. It comes back next time, and we will do it together again. Carry on with something else.";
/** The learner's latest wrong, unsolved question of this skill whose recovery would now go to a skill it builds on. */
function gapBelow(competency: string, records: LearnerRecords, evidence: ((id: string) => SkillEvidence) | undefined, now: number, session: string): { original: string; reason: string } | null {
  if (!prerequisiteAfterOwn() || !evidence) return null;
  const own = graph.evidenceTarget(competency);
  // together@1: the skills below were looked at before the first walk-through; answers from then on do not reopen them
  const walked = records.attempts.find((a) => a.context === TOGETHER.context && graph.evidenceTarget(question(a.questionId).competency) === own)?.at;
  const wrong = [...records.attempts].reverse().filter((a) => !rightAnswer(a) && graph.evidenceTarget(question(a.questionId).competency) === own && (!walked || a.at < walked)).map((a) => a.questionId);
  for (const id of [...new Set(wrong)].slice(0, 3)) {
    const r = recovery(id, records, evidence, now, session);
    // return-after-repair@1: a skill below was taught and has come right since: the problem is owed its return, on the Recovery screen
    // step-first@1: so is a probe of one of the problem's own calculations, the first thing the recovery does there
    if (r.phase === "support" || (r.phase === "return" && r.returningFrom) || (r.phase === "teach" && r.active && graph.evidenceTarget(r.active) !== own) || (r.phase === "investigate" && r.context === stepCheckContext(id) && !!r.active && graph.evidenceTarget(r.active) !== own)) return { original: id, reason: r.reason };
  }
  return null;
}

/** eligible@1: how many fresh validated questions one visit may add after a delayed check that could not count. */
export const ELIGIBLE_MAX = 4;
/**
 * eligible@1 (machine-validation@1): the shared record verifies a skill only from answers to VALIDATED questions (educator-
 * released or machine-validated). A delayed check passed on this surface can include questions that are not validated (an
 * everyday-wording form, a family not certified yet), and then the skill would stay "shown on your own" for ever with nothing
 * more to do. When the delayed check has passed, the shared record has demonstrated the skill but not verified it, one fresh
 * validated question at a time is offered (at most ELIGIBLE_MAX in a visit), so the same visit can supply the answers that
 * count. Nothing is offered when no fresh validated question is left, and nothing changes while content is provisional.
 */
function eligibleCheck(m: Module, ev: SkillEvidence, records: LearnerRecords, session: string): string | null {
  if (!m.pool || ev.retention !== "passed" || ev.engine !== "demonstrated") return null;
  const validated = (id: string) => nativeItem(question(id)).evidence_status === "validated";
  const mine = records.attempts.filter((a) => question(a.questionId).competency === m.competency);
  const passedAt = mine.filter((a) => a.activity === "retention").at(-1)?.at ?? "";
  const asked = mine.filter((a) => a.session === session && a.at > passedAt && a.activity !== "retention" && validated(a.questionId)).length;
  if (asked >= ELIGIBLE_MAX) return null;
  const seen = new Set(records.attempts.map((a) => exposureKey(a.questionId)));
  return gradeFirst(records, [...modulePhasePool(m, "retention"), ...modulePhasePool(m, "check")]).find((id) => !seen.has(exposureKey(id)) && withinGrade(records, id) && keyboardOffered(id) && validated(id)) ?? null;
}

/**
 * contexts@1 (grade7-split@1): the shared record demonstrates a skill only from answers in at least two kinds of question
 * (a typed question and a situation, say), and answers given in the session that taught it do not count. A module whose
 * pool is a single family offers mostly one kind, so a learner taught it could answer fresh checks right for ever and never
 * demonstrate it. Here, when this learner was taught the skill and has not answered a situation question on it since, a
 * fresh check is offered in its situation (word) form. Modules drawing on several families are unchanged.
 */
function situationFirst(m: Module, id: string, records: LearnerRecords): string {
  if (poolFamilies(m).length !== 1) return id;
  const last = records.teaching.filter((t) => t.competency === m.competency).sort((a, b) => a.at.localeCompare(b.at)).at(-1);
  if (!last) return id;
  // answers in the teaching session itself do not count towards demonstrating: look at later sessions only
  const since = records.attempts.filter((a) => of(m)(a) && a.at > last.at && a.session !== last.session);
  if (since.some((a) => a.questionId.endsWith(":w"))) return id;
  const w = `${id.replace(/:mc$/, "")}:w`;
  try {
    return question(w) && !quarantined(w) ? w : id;
  } catch {
    return id;
  }
}

/** A constrained request for a fresh evidence opportunity. The existing selector owns
 * all safety, grade and exposure checks; callers only narrow the required skill. */
export function questionForRequirement(m: Module, phase: "check" | "retention", records: LearnerRecords, accepts: (id: string) => boolean, placement: "enrolment" | "readiness" = "enrolment"): string | null {
  const seen = new Set([...records.attempts, ...records.unresolved, ...records.pending].map((a) => exposureKey(a.questionId)));
  for (const key of taughtExposureKeys(records)) seen.add(key);
  // operation-worked@1: a one-step lesson's example, practice and check are kept for after that lesson, never used to find the step
  for (const s of m.strategies) if (OPERATION_ONLY.has(s.id)) for (const id of [s.guided, s.check, ...s.screens.map((x) => x.instance ?? "")]) if (id) seen.add(exposureKey(id));
  const candidates = [...modulePhasePool(m, phase), ...(phase === "retention" ? m.retention : [...m.diagnostics, ...m.practice, ...m.strategies.map((s) => s.check)])];
  return (placement === "readiness" ? candidates : gradeFirst(records, candidates)).find((id) => !quarantined(id) && !seen.has(exposureKey(id)) && (placement === "readiness" || withinGrade(records, id))
    && question(id).competency === m.competency && accepts(id)) ?? null;
}

/**
 * skill-scope@1: a skill-scoped explanation is for the learner's CURRENT skill only. The current skill is read from trusted
 * provenance, never from question family or wording: the competency's versioned skill mapping classifies the question of the
 * learner's latest wrong answer in this module (a recorded attempt). null when the competency has no mapping, there is no
 * such answer, or its question is unmapped (ambiguous): then no skill is assumed.
 */
export function currentSkill(m: Module, records: LearnerRecords): string | null {
  const config = connectionConfig(m.competency);
  if (!config) return null;
  const last = records.attempts.filter((a) => of(m)(a) && !rightAnswer(a)).at(-1);
  return last ? connectedSkill(config, last.questionId) : null;
}
/**
 * Whether a strategy may be offered for this learner's current skill (skill-scope@1). Explanations without a skill scope
 * (generic and hand-written lessons) are unchanged. A skill-scoped general explanation is offered on its own skill, or, when
 * no current skill is known, as safe general teaching. A skill-scoped misconception fix is offered only when the current
 * skill is its skill AND the misconception was recorded on that skill: an investigated finding whose original question the
 * mapping classifies as that skill. With missing or ambiguous provenance the fix abstains (general teaching remains).
 */
export function scopeAllows(m: Module, s: Strategy, records: LearnerRecords, skill: string | null = currentSkill(m, records)): boolean {
  const target = s.scope?.subSkill;
  const config = target ? connectionConfig(m.competency) : null;
  if (!target || !config) return true;
  if (!isMisconceptionSpecific(s)) return skill === null || skill === target;
  if (skill !== target) return false;
  return hypothesesFor(m.competency, records).some((h) => (h.status === "established" || h.status === "resolved" || h.status === "contested")
    && h.claim?.explanation === s.addresses && connectedSkill(config, h.scope.question) === target);
}

/**
 * review-scope@1: the lesson behind "Review a supported lesson". It follows skill-scope@1: the skill is that of the question the
 * learner is looking at (the one just answered, or the one on screen) when the competency's mapping classifies it, else the
 * current skill. Only eligible explanations that skill allows; one written for that very skill first, then general ones, then
 * the rest in module order; a misconception fix only after the general explanations. A question the mapping places outside
 * every skill gets general explanations only (none: no review is offered). Without a mapping: module order, as before.
 */
export function reviewStrategy(m: Module, records: LearnerRecords, qid?: string | null): Strategy | null {
  const config = connectionConfig(m.competency);
  const eligible = (s: Strategy) => teachingEligibility(m, s).eligible && contentEligibility(m, s, { competency: m.competency, usage: "lesson" }).eligible;
  if (!config) return m.strategies.find(eligible) ?? null;
  const skill = (qid ? connectedSkill(config, qid) : null) ?? currentSkill(m, records);
  // a question of this competency that the mapping places outside every skill (a family it leaves unmapped, e.g. digit-card
  // place value in missing numbers) gets no lesson written for another skill: general explanations only
  const outside = !!qid && qid.startsWith("gen:") && question(qid).competency === m.competency && classifyQuestionWith(config, qid).kind !== "mapped";
  const own = (s: Strategy) => (skill && s.scope?.subSkill === skill ? 0 : s.scope?.subSkill ? 2 : 1);
  return m.strategies
    .filter((s) => eligible(s) && scopeAllows(m, s, records, skill) && !(outside && s.scope?.subSkill))
    .sort((a, b) => own(a) - own(b) || Number(isMisconceptionSpecific(a)) - Number(isMisconceptionSpecific(b)) || m.strategies.indexOf(a) - m.strategies.indexOf(b))[0] ?? null;
}

/** Strategies in the order to try: the diagnosis's kind first, then by what the probes show the learner can build on. */
const OPERATION_ONLY = new Set(["column_addition", "subtract_negative"]);
export function orderStrategies(m: Module, d: Diagnosis, records: LearnerRecords, misconceptionEvidence: Evidence = establishedIds(m.competency, records), stepKey?: string): Strategy[] {
  const kind = d.result === "conceptual" || d.result === "insufficient_evidence" ? "conceptual" : d.result === "procedural" || d.result === "transfer" ? "procedural" : d.result === "recall" ? "recall" : d.result === "prerequisite" ? "prerequisite" : null;
  const needState = (s: Strategy) => {
    const res = s.needs.map((id) => answered(records, id));
    if (res.some((a) => a && !rightAnswer(a))) return 2; // builds on something the learner missed
    if (res.every((a) => a && rightAnswer(a))) return 0; // builds on what the learner showed
    return 1;
  };
  // misconception-evidence@1: an eligible misconception-specific explanation is about a misconception established for this learner (the
  // gate refuses it otherwise), so it comes first: the evidence justifies it more than the diagnosis kind does
  const specific = (s: Strategy) => Number(!isMisconceptionSpecific(s));
  // in a module whose explanations are about different kinds of question (its families), one about the kind the learner last got wrong
  // comes first: its worked example and recheck are that kind (Workstream A3: linear equations, two steps / both sides / bracket)
  const lastWrong = records.attempts.filter((a) => of(m)(a) && !rightAnswer(a)).at(-1);
  const wrongFamily = lastWrong ? problemOf(lastWrong.questionId.replace(/:(mc|w)$/, ""))?.family ?? null : null;
  const relevant = (s: Strategy) => Number(!!wrongFamily && problemOf(s.check.replace(/:(mc|w)$/, ""))?.family !== wrongFamily);
  // a general explanation of another kind is not offered while there is one of the kind the learner got wrong (all tried: a person)
  // (only among explanations this learner's current skill allows: one scoped to another skill does not hide a general one)
  const skill = currentSkill(m, records);
  const operationPrefix: Record<string, string> = {
    "MATH.number.decimal-product": "DP:", "MATH.number.multi-multiplication": "MM:", "MATH.number.integer-multiply": "IM:",
    "MATH.number.integer-add": "IA:", "MATH.number.multi-digit-add-subtract": "MA:",
  };
  const prefix = operationPrefix[m.competency];
  if (!stepKey && prefix) {
    // operation-key@2: the step comes from this sitting's unaided wrong answers in the module, latest first. An answer that names no
    // step of this kind (a doubling-and-halving check) or several of them (a compound check: which one went wrong is not known) is
    // passed over; the latest answer with exactly one decides. So the step confirmed before the first explanation survives a failed
    // check after it: a prerequisite reminder or another operation's card is not offered for it.
    const deps = stepDeps(records);
    const wrongs = records.attempts.filter((a) => of(m)(a) && !rightAnswer(a) && independentAttempt(a)).reverse();
    const sitting = wrongs[0]?.session;
    for (const a of wrongs) {
      if (a.session !== sitting) break;
      const keys = [...keysOf(a.questionId, deps)].filter(key => key.startsWith(prefix));
      if (keys.length === 1) { stepKey = keys[0]; break; }
    }
  }
  const inScope = m.strategies.filter(x => scopeAllows(m, x, records, skill));
  // add-sign-ops@1: in the addition and signed-addition skills a key only narrows the choice when some explanation fits it;
  // with none it may use (no worked column addition; the worked subtraction of a negative is only for an established
  // misconception) the module's choice stands rather than the learner being referred with no explanation at all
  if (stepKey && /^(IA|MA):/.test(stepKey) && !inScope.some(x => fitsArithmeticStep(m, x, stepKey!) && teachable(m, x, misconceptionEvidence))) stepKey = undefined;
  // operation-worked@1: a lesson written for one step (column_addition, subtract_negative) is offered only when that step went wrong
  const operationOnly = (x: Strategy) => OPERATION_ONLY.has(x.id) && !(stepKey && fitsArithmeticStep(m, x, stepKey));
  const allowed = inScope.filter(x => (!stepKey || fitsArithmeticStep(m, x, stepKey)) && !operationOnly(x));
  // grade-order@1: an explanation whose own check is above the learner's grade (a later grade's kind of question) is not offered
  // while one within the grade is; with none within the grade, nothing is removed
  const onTopic = (s: Strategy) => (!!stepKey && s.id === "partial_products" && stepKey.startsWith("MM:")) || !wrongFamily || isMisconceptionSpecific(s) || !relevant(s) || !allowed.some((x) => !isMisconceptionSpecific(x) && !relevant(x));
  const usable = allowed.filter((s) => teachable(m, s, misconceptionEvidence) && onTopic(s));
  const inGrade = usable.filter((s) => withinGrade(records, s.check));
  // operation-first@1: a lesson written for exactly the step that went wrong (the worked subtraction of a negative, the worked column
  // addition) comes before a general one that also shows it (the tokens lesson works subtractions of negatives too)
  const forStep = (s: Strategy) => Number(!(OPERATION_ONLY.has(s.id) && !!stepKey && fitsArithmeticStep(m, s, stepKey)));
  // method-first@1 (pythagoras-reconstruction): where the module's lessons carry method maps, one that teaches the method of the
  // question last got wrong comes before one that does not (a triple-rule slip gets "Spot a triple", not the shorter-side lesson)
  const teachesIt = (s: Strategy) => Number(!(lastWrong && alignmentEntry(m, s) && methodCompatibility(m, s, lastWrong.questionId).status === "covered"));
  return (inGrade.length ? inGrade : usable).sort((a, b) => specific(a) - specific(b) || forStep(a) - forStep(b) || relevant(a) - relevant(b) || teachesIt(a) - teachesIt(b) || Number(a.kind !== kind) - Number(b.kind !== kind) || needState(a) - needState(b) || m.strategies.indexOf(a) - m.strategies.indexOf(b));
}
/** The operations explicitly explained in the worked method. An inverse
 * representation can fit: the fraction lesson writes eight thirds as 8 ÷ 3.
 * A module title, a practice question, or a prerequisite reminder alone
 * does not tell a learner how to carry out an operation. */
export function fitsArithmeticStep(m: Module, s: Strategy, key: string): boolean {
  if (m.competency === "MATH.number.decimal-product") {
    const family = s.screens.find(screen => screen.instance)?.instance?.split(":")[1];
    if (key === "DP:divide") return family === "aiddiv";
    if (key === "DP:multiply") return family === "aidmul";
  }
  // The common-mistake card mentions a product in the question but its
  // explanation corrects only the sign of the quotient.
  if (m.competency === "MATH.number.integer-multiply" && key.startsWith("IM:multiply:") && s.id === "spot_the_mistake")
    return false;
  if (m.competency === "MATH.number.multi-multiplication" && key.startsWith("MM:"))
    return s.screens.some(screen => !!screen.instance);
  // A failed column addition is not taught by a worked subtraction (502 − 303), nor the reverse: the worked
  // method must carry out the operation the learner got wrong.
  if (m.competency === "MATH.number.multi-digit-add-subtract" && key.startsWith("MA:")) {
    const op = key.split(":")[1];
    return s.screens.some(screen => screen.instance && problemOf(screen.instance)?.steps.some(step => step.op === op));
  }
  // Signed addition has three different steps: subtracting a negative (16 − (−80)), adding numbers of different
  // signs ((−85) + 60) and adding numbers of the same sign ((−17) + (−7)). The worked example must be the same kind.
  if (m.competency === IA && key.startsWith("IA:")) {
    const kind = (k: string | null) => !k ? null : k.startsWith("IA:subtract:") ? "subtract-negative" : k[7] === k[8] ? "same-signs" : "different-signs";
    return s.screens.some(screen => {
      if (!screen.instance) return false;
      const step = promptStep(question(screen.instance).prompt, IA);
      return !!step && kind(opKey(step)) === kind(key);
    });
  }
  if (m.competency === "MATH.number.fraction-add" && key === "FR:subtract")
    return s.screens.some(screen => screen.instance && problemOf(screen.instance)?.steps.some(step => step.op === "subtract"));
  return true;
}
/** teaching gate (adaptive-loop repair): an explanation whose sections fail the teaching contract is never chosen as an
 *  intervention. One that was not machine-checked (hand-written modules) may be used, and says so; none is "verified". */
export const failsChecks = (m: Module, s: Strategy) => { const e = teachingEligibility(m, s); return s.scope !== undefined ? !e.eligible : e.checked && !e.eligible; };
export const teachingStatus = (m: Module, s: Strategy): TeachingEligibility["review"] => teachingEligibility(m, s).review;
/** content-safety gate (explanation-review@1, misconception-evidence@1): an explanation is used as an intervention only
 *  when it also passes the content review for the current teaching mode, is for this skill, and, when it is about a
 *  particular misconception, that misconception is established for this learner. A refusal is never replaced by other
 *  content: the engine chooses another eligible explanation or pauses. */
type Evidence = boolean | readonly string[];
/** The misconceptions established for this learner in this skill (learner-hypothesis@1), by diagnosis id. */
export const establishedIds = (competency: string, records: LearnerRecords) => hypothesesFor(competency, records).filter((h) => h.status === "established").map((h) => h.claim?.explanation).filter((x): x is string => !!x);
export const contentReviewOf = (m: Module, s: Strategy, misconceptionEvidence: Evidence): ContentEligibility => contentEligibility(m, s, { competency: m.competency, misconceptionEvidence, usage: "intervention" });
/**
 * TEST FIXTURE ONLY (useUnteachableFixture): skills treated as having no explanation that passes the teaching checks. The
 * deep-recovery research tests need a skill with no teachable lesson; they used MATH.number.integers while its lesson really
 * failed the checks. With that lesson repaired, they name the skill here instead. Never set by the app.
 */
const UNTEACHABLE = globalThis as { __openpathUnteachable?: Set<string> };
export function useUnteachableFixture(skills: string[] | null) { UNTEACHABLE.__openpathUnteachable = skills ? new Set(skills) : undefined; }
export const teachable = (m: Module, s: Strategy, misconceptionEvidence: Evidence) => !UNTEACHABLE.__openpathUnteachable?.has(m.competency) && !failsChecks(m, s) && contentReviewOf(m, s, misconceptionEvidence).eligible;
const NO_EXPLANATION = () => teachingMode() === "supervised-evaluation"
  ? "OpenPath has no educator-approved explanation for this yet, so it will not teach this one for now. Carry on, and go through it with a teacher or parent."
  : "OpenPath has no checked explanation for this yet, so it will not teach this one for now. Carry on, and go through it with a teacher or parent.";
/** The next probe to ask before choosing: the first unknown need of the best strategy that could still be chosen. */
export function nextProbe(m: Module, d: Diagnosis, records: LearnerRecords): string | null {
  for (const s of orderStrategies(m, d, records)) {
    const res = s.needs.map((id) => ({ id, a: answered(records, id) }));
    if (res.some((x) => x.a && !rightAnswer(x.a))) continue;
    const unknown = res.find((x) => !x.a);
    if (unknown) return unknown.id;
    return null; // this strategy's needs are all shown: choose it
  }
  return null;
}

function ruleStateFor(m: Module, d: Diagnosis, records: LearnerRecords): RuleState {
  const mine = records.attempts.filter(of(m));
  const taught = records.teaching.filter((t) => t.competency === m.competency);
  const ivs: InterventionSummary[] = taught.map((t, i) => {
    const st = m.strategies.find((s) => s.id === t.strategy)!;
    const until = taught[i + 1]?.at ?? "9999";
    const within = (id: string) => mine.find((a) => a.questionId === id && a.at >= t.at && a.at < until) ?? null;
    // guided-fresh@1: the block's guided practice is its own guided question, or the fresh one asked in its place
    const g = within(st.guided) ?? mine.find((a) => a.at >= t.at && a.at < until && a.activity === "guided") ?? null;
    // teaching-history@1: the block's check alone is its own check question, or (when that question had already been
    // seen elsewhere) the fresh question asked in its place: the first answer alone labelled "check" in the block
    const c = within(st.check) ?? mine.find((a) => a.at >= t.at && a.at < until && a.activity === "check" && a.n === 1 && a.questionId !== st.guided && !a.context) ?? null;
    const clean = c && independentAttempt(c) && qualifiedFollowup(c, records) ? c : null;
    return {
      id: `${m.competency}:${t.strategy}:${t.at}`,
      at: t.at,
      strategy: t.strategy,
      content: m.competency,
      during: { right: g && rightAnswer(g) ? 1 : 0, total: g ? 1 : 0, hints: g?.hints ?? 0, items: 1, rightFirstTry: g && rightAnswer(g) && !g.hints ? 1 : 0, rightWithHelp: g && rightAnswer(g) && g.hints ? 1 : 0 },
      independentAfter: { right: clean && rightAnswer(clean) ? 1 : 0, total: clean ? 1 : 0, newWordRight: clean && rightAnswer(clean) ? 1 : 0, newWordTotal: clean ? 1 : 0, contrastRight: 0, contrastTotal: 0, lastAt: clean?.at ?? null },
    };
  });
  const passedAt = ivs.filter((b) => b.independentAfter.newWordRight).at(-1)?.independentAfter.lastAt ?? "";
  const blockItems = new Set(m.strategies.flatMap((s) => [s.guided, s.check]));
  const obs = mine.filter((a) => independentAttempt(a) && !blockItems.has(a.questionId));
  const errors = obs.filter((a) => !rightAnswer(a) && a.at > passedAt);
  // a confident, non-secure diagnosis is treated like an active misconception: teach now (one wrong answer alone is not)
  const active = d.result && d.result !== "secure" && d.result !== "insufficient_evidence" && !passedAt;
  const misconceptions: MisconceptionRecord[] = active ? [{ rule: m.competency, tag: d.result!, state: "active", errors: d.asked.filter((x) => !x.right).map((x) => x.questionId), practiceErrors: [], recurrences: 0, sinceLastError: { correctNewWords: 0, sessions: 0, contrastsCorrect: 0 }, history: [] }] : [];
  const right = obs.filter(rightAnswer).length;
  return {
    rule: m.competency, capability: graph.evidenceTarget(m.competency), name: m.title, requiredFromBand: 1,
    status: errors.length >= 2 ? "weak" : errors.length === 1 ? "emerging" : "insufficient_evidence",
    reasons: [], current: rateOf(right, obs.length), allTime: rateOf(right, obs.length), contrast: { right: 0, total: 0, lastCorrect: null }, practice: { right: 0, total: 0 },
    assisted: { right: 0, total: 0, hints: 0 }, unknown: { right: 0, total: 0 }, succeedsWithHelp: false, interventions: ivs,
    lastEvidenceAt: mine.at(-1)?.at ?? null, evidenceBasis: { validated: 0, candidate: 0, provisional: obs.length }, repeats: 0, slips: 0, inconsistent: false, transferGap: false,
    retention: { state: "not_checked", checks: [] }, history: { firstEmergingAt: null, firstDemonstratedAt: null, firstVerifiedAt: null, lastVerifiedAt: null, statusChanges: [] }, misconceptions,
  };
}

export type ModulePhase = "recover" | "explore" | "strategy" | "chapter" | "guided" | "check" | "verify" | "retention" | "done" | "pause" | "unavailable" | "waiting" | "reentry";
export interface ModuleState {
  /** Present only for the explicitly selected foundation policy. */
  requirementsMet?: boolean;
  competency: string;
  phase: ModulePhase;
  question: string | null;
  strategy: Strategy | null;
  diagnosis: Diagnosis | null;
  decision: PlannerDecision | null;
  /** What the learner is told about this step. */
  reason: string;
  /** How the answer is recorded (from the list the question came from: a check alone is an assessment). */
  activity?: import("./records").LearningActivity;
  /** Recorded with the answer: investigate:<question> for an investigation question (investigation-trigger@1). */
  context?: string;
  /** Why this question is asked, when it is an investigation or a resolution probe (for reports; not learner-facing). */
  why?: string;
  /** phase "recover": the wrong answer whose investigation (diagnostic@2, the same as from Practice) runs first. */
  original?: string;
  /** phase "chapter": what the explanation's quality is known to be (machine check). */
  teachingReview?: TeachingEligibility["review"];
  /** phase "chapter": the content-safety decision for the explanation shown (explanation-review@1), with its label. */
  contentReview?: ContentEligibility;
  /** phase "chapter": what the learner's evidence shows (misconception-evidence@1). */
  basis?: EvidenceBasis;
  /** handover@1: phase "pause" or "reentry": when and how this competency opens again after a hand-over to a person */
  handover?: HandoverState;
  /** retention-display@1: the delayed check's exact opening instant when it is scheduled (shown with date, time and time zone) */
  retentionOpensAt?: string;
}

// ---------------------------------------------------------------- handover@1 (Workstream H1): a bounded way back after a pause
/**
 * A pause (pause@1: "go through it with a teacher or parent") is derived from the records, so it used to last until the records changed —
 * and a paused module asks nothing, so they never did (S2: 191/300 journeys stalled). handover@1 gives every pause an explicit, bounded way
 * back, decided from the records alone (deterministic, replayable, nothing new is written by the engine):
 *   since      the pause began at the learner's last record for this competency (attempt or teaching); nothing changes while paused
 *   reentry    one fresh question ALONE (activity "diagnostic", context "reentry:<competency>"), graded by the trusted grader like any
 *              other answer: no credit, mastery or status is given by re-entry itself, and nothing earlier is erased
 *   opens      (a) an educator's acknowledgement recorded by the server after the pause began (records.acknowledgements; never a learner
 *              record), or (b) self-service: REENTRY_DAYS after the pause began, at most SELF_REENTRY_LIMIT times per competency
 *   bounded    each re-entry answer either moves the module on (the ordinary rules decide) or starts a new pause; after the self-service
 *              re-entries are used, only an educator acknowledgement opens one more ("needs-teacher"): no infinite loop
 *   elsewhere  the competencies the learner can carry on with meanwhile (graph neighbours with a module), for the planner and the message
 */
export const HANDOVER_POLICY = "handover@1" as const;
export const REENTRY_DAYS = 2;
export const SELF_REENTRY_LIMIT = 2;
/** the configured policy (one switch, kept on globalThis like the teaching mode; recorded in every HandoverState for replay) */
const HG = globalThis as { __openpathHandoverPolicy?: { reentryDays: number; selfLimit: number } };
export const handoverPolicy = () => HG.__openpathHandoverPolicy ?? { reentryDays: REENTRY_DAYS, selfLimit: SELF_REENTRY_LIMIT };
/** set the re-entry interval (days, > 0) and the self-service limit (>= 0); returns the previous policy */
export function setHandoverPolicy(p: { reentryDays: number; selfLimit: number }) {
  const prev = handoverPolicy();
  if (!(p.reentryDays > 0) || !Number.isInteger(p.selfLimit) || p.selfLimit < 0) throw new Error("handover@1: reentryDays > 0 and an integer selfLimit >= 0");
  HG.__openpathHandoverPolicy = { reentryDays: p.reentryDays, selfLimit: p.selfLimit };
  return prev;
}
export interface HandoverState {
  policy: typeof HANDOVER_POLICY;
  /** the interval and limit this state was computed with */
  config: { reentryDays: number; selfLimit: number };
  since: string | null;
  /** re-entry questions answered so far for this competency, and how each was opened */
  reentries: { at: string; openedBy: "self" | "educator" }[];
  selfReentriesLeft: number;
  /** when self-service re-entry opens (exact instant; shown with date, time and time zone) */
  eligibleAt: string | null;
  /** an educator acknowledgement recorded after the pause began and not yet used by a re-entry */
  acknowledgement: { id: string; at: string } | null;
  route: "wait" | "reentry-self" | "reentry-acknowledged" | "needs-teacher" | "no-fresh-question";
  continueWith: string[];
}
export const reentryContext = (competency: string) => `reentry:${competency}`;
let leadsToMemo: Map<string, string[]> | null = null;
const leadsTo = () => { if (!leadsToMemo) { leadsToMemo = new Map(); for (const c of graph.competencies) for (const s of graph.supportsOf(c.id)) leadsToMemo.set(s, [...(leadsToMemo.get(s) ?? []), c.id]); } return leadsToMemo; };
const own = (competency: string) => (x: { competency: string }) => x.competency === competency || graph.evidenceTarget(x.competency) === competency;
export const ACK_VALID_DAYS = 14;
/** whether the competency was paused (or waiting for re-entry) at instant `at`, from the records before it only (no acknowledgements) */
function pausedAt(competency: string, records: LearnerRecords, at: number): boolean {
  const before = <T extends { at: string }>(xs: T[]) => xs.filter((x) => Date.parse(x.at) < at);
  const r: LearnerRecords = { ...records, attempts: before(records.attempts), teaching: before(records.teaching), unresolved: before(records.unresolved), pending: before(records.pending), skips: before(records.skips), acknowledgements: [] };
  const ev = evidenceFor("handover-replay", r, at);
  const ms = moduleState(competency, r, ev.get(competency), at, "", null, ev.get);
  return ms.phase === "pause" || ms.phase === "reentry";
}
export function handoverState(competency: string, records: LearnerRecords, now: number, o: { reentryDays?: number; selfLimit?: number } = {}): HandoverState {
  const days = o.reentryDays ?? handoverPolicy().reentryDays, limit = o.selfLimit ?? handoverPolicy().selfLimit;
  const t = (x: { at: string }) => Date.parse(x.at);
  const ctx = reentryContext(competency);
  const inComp = (qid: string) => { try { return own(competency)({ competency: question(qid).competency }); } catch { return false; } };
  const mine = [...records.attempts.filter(own(competency)), ...records.unresolved.filter((u) => inComp(u.questionId)), ...records.teaching.filter(own(competency))];
  const sinceMs = mine.length ? Math.max(...mine.map(t)) : null;
  // an acknowledgement counts only if the competency WAS paused when the server recorded it (replayed from the records before it: an
  // acknowledgement from before a pause, or for a pause long resolved, opens nothing), and for ACK_VALID_DAYS after it.
  // A server-linked recovery resolution already certifies the research stop, which ordinary module replay cannot see.
  const acks = (records.acknowledgements ?? []).filter((a) => a.competency === competency && a.by === "educator" && t(a) <= now && (!!a.recoveryEpisode || pausedAt(competency, records, t(a))));
  // re-entry uses: every answer to a re-entry question, readable (an attempt) or not (an unresolved submission): both use the re-entry
  const uses = [...records.attempts.filter((x) => x.context === ctx), ...records.unresolved.filter((u) => u.context === ctx)].sort((x, y) => t(x) - t(y) || (x.id < y.id ? -1 : 1));
  // each use was opened by an acknowledgement only if one was in effect then: recorded after the previous use (or ever, for the first),
  // before this use, within its validity, and not used already; otherwise it used a self-service re-entry
  const used = new Set<string>(); const reentries: HandoverState["reentries"] = [];
  let prev = -Infinity;
  for (const u of uses) {
    const ack = acks.find((k) => !used.has(k.id) && t(k) > prev && t(k) < t(u) && t(u) - t(k) <= ACK_VALID_DAYS * DAY);
    if (ack) used.add(ack.id);
    reentries.push({ at: u.at, openedBy: ack ? "educator" : "self" });
    prev = t(u);
  }
  const selfLeft = Math.max(0, limit - reentries.filter((r) => r.openedBy === "self").length);
  // an acknowledgement opens the module now if recorded after the last re-entry use, not used, and still valid; later answers elsewhere in
  // the competency do not cancel it
  const open = acks.find((k) => !used.has(k.id) && t(k) > prev && now - t(k) <= ACK_VALID_DAYS * DAY) ?? null;
  const eligibleMs = sinceMs === null ? null : sinceMs + days * DAY;
  const route: HandoverState["route"] = open ? "reentry-acknowledged" : selfLeft <= 0 ? "needs-teacher" : eligibleMs !== null && now >= eligibleMs ? "reentry-self" : "wait";
  // what the learner can carry on with meanwhile: the skills this one builds on (direct supports) and the ones it leads to (direct)
  const near = [...(graph.byId.get(competency) ? graph.supportsOf(competency) : []), ...leadsTo().get(competency) ?? []];
  const continueWith = [...new Set(near)].filter((c) => c !== competency && !!moduleFor(c)).sort();
  return { policy: HANDOVER_POLICY, config: { reentryDays: days, selfLimit: limit }, since: sinceMs === null ? null : new Date(sinceMs).toISOString(), reentries, selfReentriesLeft: selfLeft, eligibleAt: eligibleMs === null ? null : new Date(eligibleMs).toISOString(), acknowledgement: open ? { id: open.id, at: open.at } : null, route, continueWith };
}
/** a fresh check question from the pool that was never answered, readable or not (fromPool already skips answered ones) */
function freshFromPool(m: Module, records: LearnerRecords, tried: (id: string) => boolean): string | null {
  const q = fromPool(m, "check", records);
  if (!q || !tried(q)) return q;
  const seen = new Set([...records.attempts.map((a) => exposureKey(a.questionId)), ...records.unresolved.map((u) => exposureKey(u.questionId))]);
  return phasePool(familyOfPool(q), "check").find((id) => !seen.has(exposureKey(id)) && withinGrade(records, id)) ?? null;
}
const moduleHasFamily = (m: Module, fam: string) => [...m.diagnostics, ...m.practice, ...m.transfer, ...m.retention, ...m.strategies.flatMap((x) => [x.guided, x.check])].some((id) => problemOf(id.replace(/:(mc|w)$/, ""))?.family === fam);
const familyOfPool = (q: string) => problemOf(q.replace(/:(mc|w)$/, ""))!.family;
function withHandover(ms: ModuleState, m: Module, records: LearnerRecords, now: number): ModuleState {
  const h = handoverState(ms.competency, records, now);
  if (h.route === "reentry-self" || h.route === "reentry-acknowledged") {
    // a fresh question alone, never one seen before: the module's own diagnostic questions not yet answered, else a fresh check question
    const tried = (id: string) => !!answered(records, id) || records.unresolved.some((u) => exposureKey(u.questionId) === exposureKey(id));
    // the recheck is of the kind that went wrong: the family of the learner's latest wrong answer alone in this competency, when the
    // module has fresh questions of it; else the module's own unanswered diagnostic questions, else a fresh check question
    const lastWrong = records.attempts.filter((a) => own(ms.competency)(a) && independentAttempt(a) && !rightAnswer(a)).sort((x, y) => Date.parse(y.at) - Date.parse(x.at))[0];
    const fam = lastWrong ? problemOf(lastWrong.questionId.replace(/:(mc|w)$/, ""))?.family : undefined;
    // same-skill@1 (#112): where the competency has a skill mapping, the recheck is of the latest wrong answer's own skill, not another skill
    // of the same family (10 × □ wrong was rechecked on 18 − □), and never a problem already met in another form (problemKeyOf)
    const config = connectionConfig(ms.competency);
    const skill = config && lastWrong ? connectedSkill(config, lastWrong.questionId) : null;
    const met = presentedProblems(records, moduleFor);
    const ofSkill = fam && skill ? phasePool(fam, "check").find((id) => !tried(id) && !met.has(problemKeyOf(id)) && withinGrade(records, id) && keyboardOffered(id) && connectedSkill(config!, id) === skill && moduleHasFamily(m, fam)) ?? null : null;
    const strictFresh = !!records.acknowledgements?.some(a => a.id === h.acknowledgement?.id && a.recoveryEpisode);
    const ofKind = ofSkill ?? (fam ? phasePool(fam, "check").find((id) => !tried(id) && (!strictFresh || !met.has(problemKeyOf(id))) && withinGrade(records, id) && moduleHasFamily(m, fam)) ?? null : null);
    const candidate = ofKind ?? m.diagnostics.find((id) => !tried(id) && (!strictFresh || !met.has(problemKeyOf(id))) && withinGrade(records, id)) ?? freshFromPool(m, records, tried);
    const q = strictFresh && candidate && met.has(problemKeyOf(candidate)) ? questionForRequirement(m, "check", records, id => !met.has(problemKeyOf(id)) && keyboardOffered(id) && withinGrade(records, id)) : candidate;
    if (q) return { ...ms, phase: "reentry", question: q, activity: "diagnostic", context: reentryContext(ms.competency), handover: h,
      reason: h.route === "reentry-acknowledged"
        ? "Your teacher has looked at this with you. One question on your own now, to see where you are. Your earlier answers stay in your record."
        : "Welcome back. One question on your own first, to see where you are now. Your earlier answers stay in your record, and this one counts only as what it is." };
    return { ...ms, handover: { ...h, route: "no-fresh-question" }, reason: `${ms.reason} There is no fresh question left here to try this again on your own, so it cannot reopen here, even after a teacher has helped: go through it with a teacher, and carry on with other skills.` };
  }
  const tail = h.route === "needs-teacher"
    ? " You have tried it again on your own already. It opens again once a teacher has gone through it with you; other skills carry on meanwhile."
    : " It opens again for a fresh question on your own after a short break (the time is shown with this skill); other skills carry on meanwhile.";
  return { ...ms, handover: h, reason: ms.reason + tail };
}

/** What an earlier diagnosis (diagnostic@2, in recovery) established about this skill, so it is not asked again. */
export interface Established {
  kind: "conceptual" | "procedural" | "recall" | "prerequisite";
  says: string;
  /** The diagnosis id (misconception-evidence@1: a misconception-specific explanation must be about this one). */
  id?: string;
  /** step-check@1: when the exact step's gap was first seen (explanations since then are not given twice) */
  since?: string;
  /** confirm-step@1: a fresh question of this skill on the problem's exact step, asked on its own before the finding is taught */
  confirm?: string;
  /** Original problem for a matched own-topic lesson. Eligibility is rechecked in the module. */
  topicQuestion?: string;
}
/** bounded-input@1 (Milestone 2): an answer that cannot be read is never marked and never an attempt (approved policy P1), so on its own it never
 *  moves the module on. After UNREADABLE_LIMIT unreadable answers to the question the module would ask next, the module does not ask it again:
 *  it stops for a person (pause@1). No credit either way, no misconception, no mastery; it lifts only when the records change what is asked. */
export const UNREADABLE_LIMIT = 2;
/** bounded-retry@1 (Milestone 2): a wrong answer may be retried on the same question at most RETRY_LIMIT times (the first retry plain, the
 *  next with a hint, in the app); then the learner moves to another question. A retry is never independent evidence (attempt n > 1). */
export const RETRY_LIMIT = 2;
export const retriesLeft = (records: LearnerRecords, qid: string) =>
  Math.max(0, 1 + RETRY_LIMIT - records.attempts.filter((a) => exposureKey(a.questionId) === exposureKey(qid)).length);
export const unreadableCount = (records: LearnerRecords, qid: string) => records.unresolved.filter((u) => exposureKey(u.questionId) === exposureKey(qid)).length;
export function moduleState(competency: string, records: LearnerRecords, ev: SkillEvidence, now: number, session: string, established?: Established | null, evidence?: (id: string) => SkillEvidence): ModuleState {
  const ms0 = withSchedule(moduleStep(competency, records, ev, now, session, established, evidence), ev);
  const m = moduleFor(competency);
  // handover@1: every pause gets its bounded way back
  const ms = m && (ms0.phase === "pause" || ((records.acknowledgements ?? []).some(a => a.competency === competency && a.recoveryEpisode) && handoverState(competency, records, now).route === "reentry-acknowledged")) ? withHandover(ms0, m, records, now) : ms0;
  if (!m || !ms.question || ms.phase === "reentry") return ms;
  const q = ms.question;
  const unread = unreadableCount(records, q);
  if (unread >= UNREADABLE_LIMIT)
    return withHandover({ ...ms, phase: "pause", question: null, why: `bounded-input@1: ${unread} unreadable answers to ${q}`,
      reason: "Your answers to this question could not be read, so they were not marked: nothing was counted for or against you. This needs a person: go through it with a teacher or parent." }, m, records, now);
  const fromCheckPool = !!m.pool && q.startsWith("gen:") && ![...m.practice, ...m.transfer].includes(q) && phaseOfQ(q) === "check";
  const activity = ms.phase === "explore" ? "diagnostic" : ms.phase === "strategy" ? "probe" : ms.phase === "guided" ? "guided" : ms.phase === "check" ? "check" : ms.phase === "retention" ? "retention" : m.transfer.includes(q) ? "transfer" : m.strategies.some((s) => s.check === q) || fromCheckPool ? "check" : "practice";
  const latest = records.teaching.filter(t=>t.competency===competency).at(-1);
  const taught = latest && m.strategies.find(s=>s.id===latest.strategy);
  if (taught && alignmentActive(m,taught,records) && !["diagnostic","probe"].includes(activity) && !followupCompatible(m,taught,q,records)) {
    // method-gap-lesson@1 (pythagoras-reconstruction): the question needs a method no lesson given here has taught. Where another
    // lesson of this module teaches it (its method map says so) and has not been given yet, that lesson comes next: teaching
    // first, not a run of checks on a method the question does not use. Its own guided question and check follow as for any lesson.
    const gap=gapLesson(m,q,records);
    if(gap)return {...ms,phase:"chapter",question:null,activity:undefined,strategy:gap,teachingReview:teachingStatus(m,gap),why:`method-gap-lesson@1: ${q} needs ${gap.id}`,reason:"The next question uses a method not explained yet. Here it is, then one on your own."};
    const replacement=blockCheck(m,taught,records);
    if(replacement)return {...ms,phase:"check",activity:"check",question:replacement,strategy:taught,reason:"One fresh question using the method explained. Other methods still need their own teaching or established evidence."};
    return withHandover({...ms,phase:"pause",question:null,reason:"No fresh question is supported by this explanation and your established methods. This teaching gap is not mastery; ask a teacher for the missing method."},m,records,now);
  }
  return { ...ms, activity };
}
/** method-gap-lesson@1: a lesson of the module not given yet whose current method map covers the question (never a
 *  prerequisite or a misconception lesson, never one outside the learner's skill scope). */
function gapLesson(m: Module, q: string, records: LearnerRecords): Strategy | null {
  const given = new Set(records.teaching.filter((t) => t.competency === m.competency).map((t) => t.strategy));
  return m.strategies.find((s) => !given.has(s.id) && s.kind !== "prerequisite" && !isMisconceptionSpecific(s) && !s.requiresEducatorApproval && scopeAllows(m, s, records)
    && methodCompatibility(m, s, q).status === "covered") ?? null;
}
/** retention-display@1: a scheduled delayed check carries its exact opening instant (the same instant the evidence uses to open it) */
const withSchedule = (ms: ModuleState, ev: SkillEvidence): ModuleState => (ev.retention === "scheduled" && ev.retentionDueAt ? { ...ms, retentionOpensAt: ev.retentionDueAt } : ms);
function moduleStep(competency: string, records: LearnerRecords, ev: SkillEvidence, now: number, session: string, established?: Established | null, evidence?: (id: string) => SkillEvidence): ModuleState {
  const m = moduleFor(competency);
  const base = { competency, question: null, strategy: null, diagnosis: null, decision: null } as const;
  if (!m) return { ...base, phase: "unavailable", reason: "No questions for this skill yet." };
  // written@1: a written answer is with an educator; nothing here moves on until it is marked (other skills can)
  // an educator-marked module waits for its mark; a module answered automatically carries on (written@2)
  // (#112 evidence-1) a delayed check that is due is not held back by a written answer waiting for its mark: it is auto-marked
  if (!m?.pool && ev.retention !== "due" && records.pending?.some((p) => graph.evidenceTarget(p.competency) === competency)) return { ...base, phase: "waiting", reason: "Your written answer is with an educator. You will see the mark and their feedback under “Written work”; carry on with other skills meanwhile." };
  // a misunderstanding already established elsewhere (diagnostic@2, on a problem the learner was stuck on) replaces the
  // exploratory questions here: it is not asked again; strategy probes and teaching follow as usual
  const asked = learnerDiagnosis(m, records);
  // findings@1: a misunderstanding diagnostic@2 established on this module's own questions (from the learner's records:
  // the first answer and the investigation answers) is taught here until a fresh answer alone after teaching is right.
  // It needs two matching answers (reason()); one slip, or an uncertain investigation, establishes nothing. It replaces
  // an inconclusive own diagnosis only, and it does not change the evidence or the status: it decides what to teach.
  // learner-hypothesis@1 (hypotheses.ts): the same hypotheses every entry path reads; one seen in this skill keeps its
  // kind, one about this skill (seen in a skill that builds on it) is mapped as an established finding passed in is
  const own = established ? null : openHypothesis(competency, records);
  const open = !!own;
  const inconclusive = !asked.result || asked.result === "insufficient_evidence" || asked.result === "secure";
  const asEstablished = (k: Established["kind"]): Diagnosis["result"] => (k === "conceptual" ? "conceptual" : k === "procedural" ? "procedural" : "recall");
  const d: Diagnosis = established && !asked.result ? { ...asked, next: null, result: asEstablished(established.kind), confidence: asked.confidence }
    : open && inconclusive ? { ...asked, next: null, result: own!.scope.observedIn === competency ? own!.claim!.kind : asEstablished(own!.claim!.kind), confidence: asked.confidence }
    : asked;
  // resolution-probe@1: once taught (and not shown again since), an open hypothesis seen in this skill is resolved only
  // by a question that discriminates it; when none is left, it stays open and the module carries on as usual
  // resolution-probe@2: a finding recovery passes in (established, with its id) is the same open hypothesis, seen in this
  // skill: it is resolved the same way, by a discriminating question alone after teaching. Otherwise right answers to
  // questions the misunderstanding gets right anyway (2 × 3 + 4 worked left to right) would show the skill on its own
  const held = own ?? (established?.id ? hypothesesFor(competency, records).filter((h) => h.status === "established" && h.claim?.explanation === established.id).at(-1) ?? null : null);
  const here = !!own && own.scope.observedIn === competency;
  const heldHere = !!held && held.scope.observedIn === competency;
  // claim-teaching@1: the open claim is named in a lesson's introduction only when that lesson addresses it
  const claimTaughtBy = (s: Strategy) => !!own?.claim && teachingMatchesMisconception(s, own.scope.question, own.claim.explanation, competency, own.scope.about);
  const resProbe = heldHere && held!.probeDue ? discriminatingProbe(held!, records) : null;
  const hold = !!held && (held.teachingDue || !!resProbe);
  const shown = (ev.status === "independent" || ev.status === "transfer" || ev.status === "verified") && !hold;
  // together@1: every stop "for a person" on wrong answers first tries the walk-through rung
  const orTogether = (stop: ModuleState): ModuleState => { const w = workTogether(m, competency, records, session); return !w ? stop : w === "tomorrow" ? { ...stop, why: "together@1: stopped for today", reason: `${stop.reason} ${TOMORROW}` } : { ...stop, strategy: null, ...w }; };
  // grade8-fix-platform: a question the learner was taught (solved on a lesson they were shown) is served only as a last resort,
  // when no fresh question of the list is left
  const taught = taughtExposureKeys(records);
  // freshness@2 (pythagoras-reconstruction): a listed question whose problem was already answered in another form (the same
  // triangle asked for another side) is not asked again; only families that declare a problemKey are affected
  const metProblems = new Set(records.attempts.map((a) => problemKeyOf(a.questionId)));
  const unanswered = (ids: string[]) => {
    const open = gradeFirst(records, ids.filter((id) => keyboardOffered(id) && !answered(records, id) && !metProblems.has(problemKeyOf(id)) && withinGrade(records, id)));
    return open.find((id) => !taught.has(exposureKey(id))) ?? open[0] ?? null;
  };
  // skill-units@1: skills taught here with a scoped explanation (exterior angle, vertically opposite angles, two dice, ...)
  const units = unitsOf(m, records);
  // no transfer question while a taught skill is not rechecked, or a skill's latest answer alone is wrong
  // transfer-hold@1 (#110): also while an open misunderstanding is still to be taught or resolved, or a mapped skill's latest answer
  // alone is wrong and not yet rechecked right (answers on the competency's other skills never clear it)
  const tr = units.some(blocksTransfer) || hold || weakSkill(m, records) ? [] : m.transfer;
  // step-check@1: recovery found that the exact step a problem uses from this skill came out wrong twice on its own (est. id
  // "step:…"), even though the skill is shown on the whole: teach it, a different explanation each time since the gap was seen;
  // with none left, a person. The recheck on that step is recovery's (step-check.ts).
  // confirm-step@1: a finding recovery could not pin on this skill (the answers fit more than one cause) is first checked here on
  // the problem's own step, on its own; whatever that answer shows, the finding is then taught as before
  if (established?.confirm && !answered(records, established.confirm)) return { ...base, phase: "verify", question: established.confirm, diagnosis: d, reason: "Your answers can come about in more than one way. First one question on this step on its own." };
  if (established?.topicQuestion && established.id) {
    const evidence = confirmedTopicEvidence(m, established.topicQuestion, established.id, records);
    const strategy = evidence && topicLesson(m, established.topicQuestion, established.id, records, evidence);
    if (!strategy) return { ...base, phase: "pause", diagnosis: d, reason: topicReferral };
    return { ...base, phase: "chapter", diagnosis: d, strategy, teachingReview: teachingStatus(m, strategy),
      contentReview: contentReviewOf(m, strategy, evidence), reason: "Here is how to work this kind of question. Then try two new ones on your own." };
  }
  if (established?.id?.startsWith(STEP_CHECK)) {
    const since = established.since ?? "";
    // step-check-delivered@2: an explanation already given in the sitting the step went wrong in counts as given, even when it came
    // before the step was pinned down (the same lesson is not offered again as "a different explanation")
    const sitting = records.attempts.find((a) => a.at === since)?.session;
    const delivered = (x: Strategy) => records.teaching.some((t) => t.competency === competency && t.strategy === x.id && (t.at >= since || (!!sitting && t.session === sitting)));
    const key = established.id.slice(STEP_CHECK.length);
    const s = orderStrategies(m, d, records, [], key).find(x => !delivered(x));
    if (s) return { ...base, phase: "chapter", strategy: s, teachingReview: teachingStatus(m, s), contentReview: contentReviewOf(m, s, []), basis: evidenceBasis(competency, records, { evidence: ev, diagnosis: d }), diagnosis: d, reason: withTail(established.says, "Here is a way to rebuild it, then one on your own.") };
    return { ...base, phase: "pause", diagnosis: d, reason: "Every explanation of this step has been tried, and it still does not come out on your own. Go through it with a teacher or parent; it will come back." };
  }
  // step-check@1: a skill held because a problem of it went wrong alone on a step from another skill opens that problem's recovery
  // (which checks the exact step), unless the recovery has already finished or stopped for a person
  if (evidence && !established && ev.stepHeld) {
    const r = recovery(ev.stepHeld.original, records, evidence, now, session);
    if (!["escalate", "solved", "solved_on_retry", "solved_after_help", "attempt"].includes(r.phase)) return { ...base, phase: "recover", original: ev.stepHeld.original, diagnosis: d, reason: r.reason };
    // cover@1: otherwise a fresh question (typed, alone) that uses that exact step: of this skill first, else of the skill the step
    // belongs to; at most three since the problem went wrong, then a person
    const sd = stepDeps(records);
    const key = ev.stepHeld.key;
    // counted from the first wrong answer on this step since it last came out right, so each new wrong (which becomes the held
    // problem) does not restart the count
    const withKey = records.attempts.filter((a) => keysOf(a.questionId, sd).has(key));
    const lastRight = withKey.filter((a) => rightAnswer(a) && independentAttempt(a) && !a.questionId.endsWith(":mc") && question(a.questionId).type !== "choice").at(-1)?.at ?? "";
    const wrongAt = withKey.find((a) => a.at > lastRight && !rightAnswer(a))?.at ?? records.attempts.find((a) => a.questionId === ev.stepHeld!.original)?.at ?? "";
    const tried = records.attempts.filter((a) => a.at > wrongAt && keysOf(a.questionId, sd).has(key)).length + records.unresolved.filter((u) => u.at > wrongAt && keysOf(u.questionId, sd).has(key)).length;
    const owner = key.startsWith("IM:") ? "MATH.number.integer-multiply" : key.startsWith("IA:") ? "MATH.number.integer-add" : key.startsWith("MT:") ? "MATH.number.multiplication-tables" : null;
    const pick = [...sd.candidates(competency), ...(owner ? sd.candidates(owner) : [])].find((id) => keysOf(id, sd).has(key) && sd.askable(id) && !id.endsWith(":mc") && question(id).type !== "choice");
    if (tried < 3 && pick) return { ...base, phase: "verify", question: pick, diagnosis: d, reason: "A step in an earlier problem came out wrong. Now a question with that step, on your own." };
    if (tried >= 3) return orTogether({ ...base, phase: "pause", diagnosis: d, reason: "A step this skill uses still does not come out on your own. Go through it with a teacher or parent; it will come back." });
  }
  // own-fact@1: a skill held over one of its own facts known wrong (7 × 8 = 54, other facts right). Once taught since that answer,
  // the recheck is a fresh question on that exact fact, alone (right answers on other facts never clear it); still wrong after a
  // lesson: an explanation not yet given, then a person. Before any lesson the module's own diagnosis and teaching run as usual.
  if (!established && ev.factHeld) {
    const tgt = (c: string) => (graph.byId.has(c) ? graph.evidenceTarget(c) : c);
    const lessons = records.teaching.filter((t) => tgt(t.competency) === competency);
    const last = lessons.at(-1);
    // together@1 takes over a stop once; after a walk-through its checks on other facts would never end (they cannot show the skill
    // while the fact is held), so the stop is then for a person
    const walked = records.attempts.some((a) => a.context === TOGETHER.context && a.at > ev.factHeld!.at && of(m)(a));
    const stop = (x: ModuleState) => (walked ? x : orTogether(x));
    if (last && last.at > ev.factHeld.at) {
      const sd = stepDeps(records);
      const onKey = sd.candidates(competency).filter((id) => sd.askable(id) && keysOf(id, sd).has(ev.factHeld!.key));
      // typed (a pick can be a lucky guess), and asking the fact rather than stating it ("7 × 8 = 56. What is 14 × 8?" gives it away)
      const fact = /^MT:(\d+)x(\d+)$/.exec(ev.factHeld.key);
      const states = (id: string) => !!fact && new RegExp(`\\b(?:${fact[1]} × ${fact[2]}|${fact[2]} × ${fact[1]}) = ${Number(fact[1]) * Number(fact[2])}\\b`).test(question(id).prompt);
      const q = onKey.find((id) => !id.endsWith(":mc") && question(id).type !== "choice" && !states(id)) ?? null;
      if (q) return { ...base, phase: "verify", question: q, diagnosis: d, reason: "One fact here came out wrong on your own. Now that fact again, on your own." };
      return stop({ ...base, phase: "pause", diagnosis: d, reason: "One fact here still does not come out on your own, and there is no new question on it left to try. Go through it with a teacher or parent." });
    }
    if (last) {
      const given = new Set(lessons.map((t) => t.strategy));
      const s = orderStrategies(m, d, records, []).find((x) => !given.has(x.id) && teachable(m, x, []) && scopeAllows(m, x, records));
      if (s) return { ...base, phase: "chapter", strategy: s, teachingReview: teachingStatus(m, s), contentReview: contentReviewOf(m, s, []), basis: evidenceBasis(competency, records, { evidence: ev, diagnosis: d }), diagnosis: d, reason: "One fact here still came out wrong after the explanation. Here is a different way to see it, then that fact on your own." };
      return stop({ ...base, phase: "pause", diagnosis: d, reason: "Every explanation has been tried, and one fact here still does not come out on your own. Go through it with a teacher or parent; it will come back." });
    }
  }
  if (ev.retention === "due") {
    // a skill taught here is part of the delayed check: one of its own delayed questions first (a pass on other skills is not
    // evidence that it lasted)
    const since = ev.retentionDueAt ?? "";
    for (const u of units.filter((x) => x.taughtAt)) {
      if (records.attempts.some((a) => a.activity === "retention" && a.at >= since && independentAttempt(a) && u.unit.accepts(a.questionId))) continue;
      const presented = presentedProblems(records, moduleFor);
      const fresh = (id: string) => u.unit.accepts(id) && keyboardOffered(id) && !presented.has(problemKeyOf(id));
      const q = unanswered(m.retention.filter(fresh)) ?? questionForRequirement(m, "retention", records, fresh);
      if (q) return { ...base, phase: "retention", question: q, diagnosis: d, reason: "A delayed check, a week after you first showed this: does it last?" };
    }
    // the delayed check: the module's own questions, then fresh ones from the pool's delayed-check part
    const r = unanswered(m.retention) ?? fromPool(m, "retention", records);
    if (r) return { ...base, phase: "retention", question: r, diagnosis: d, reason: "A delayed check, a week after you first showed this: does it last?" };
  }
  // skill-units@1 (#109): after a failed delayed check on a taught skill, recovery is on that skill: a fresh question on it alone
  // first. If that one is wrong too, relapse@1 (#110, below) gives the skill's general explanation once, then a fresh recheck.
  if (ev.retention === "failed") {
    const failedAt = ev.retentionHistory.at(-1)?.failedAt;
    const failed = failedAt ? records.attempts.find((a) => a.at === failedAt && a.activity === "retention") : undefined;
    const u = failed ? units.find((x) => x.taughtAt && x.unit.accepts(failed.questionId)) : undefined;
    if (u && !records.attempts.some((a) => a.at > failed!.at && a.activity !== "retention" && independentAttempt(a) && u.unit.accepts(a.questionId))) {
      const q = unitCheck(m, u.unit, records);
      if (q) return { ...base, phase: "verify", question: q, diagnosis: d, reason: "The delayed check on this skill did not come out. First, a fresh question on it on your own." };
      return { ...base, phase: "pause", diagnosis: d, reason: NO_UNIT_CHECK };
    }
  }
  // investigation-trigger@1: a significant or repeated error in practice or verification is investigated (bounded)
  const inv = pendingInvestigation(m, records, session);
  if (inv) return { ...base, phase: "explore", question: inv.question, diagnosis: d, context: investigateContext(inv.original), why: inv.why, reason: "One more question to understand your last answer." };
  // relapse@1: a delayed-check answer on a taught skill was wrong and nothing on that skill has been right alone since. One wrong
  // answer is not a misconception: the skill's GENERAL explanation (no misconception claimed) is given once, then a fresh question
  // of that skill alone; with none left, or still wrong after it, the module pauses here and the learner carries on elsewhere
  // (a learning-goal pathway has its own scoped recovery for this, foundation-runtime / withFoundation: it is left to it)
  const lapse = records.pathway?.active && records.readinessRoute?.includes(competency) ? null : relapse(m, records);
  if (lapse) {
    // a general explanation of the skill not given before comes first (a different way in), then one already given
    const before = (x: Strategy) => records.teaching.some((t) => t.competency === competency && t.strategy === x.id && t.at <= lapse.at);
    const lapseQ = problemOf((records.attempts.find((a) => a.at === lapse.at && a.activity === "retention")?.questionId ?? "").replace(/:(mc|w)$/, ""));
    const covers = (x: Strategy) => x.scope?.subSkill === lapse.skill || (!x.scope?.subSkill && !!x.scope && !!lapseQ && unitOfStrategy(m, x)?.accepts(lapseQ.id) === true);
    const general = m.strategies.filter((x) => covers(x) && !isMisconceptionSpecific(x) && teachable(m, x, [])).sort((a, b) => Number(before(a)) - Number(before(b)));
    const given = records.teaching.filter((t) => t.competency === competency && t.at > lapse.at && general.some((x) => x.id === t.strategy)).at(-1);
    if (!given) {
      const st = general[0];
      if (st) return { ...base, phase: "chapter", strategy: st, teachingReview: teachingStatus(m, st), contentReview: contentReviewOf(m, st, []), basis: evidenceBasis(competency, records, { evidence: ev, diagnosis: d }), diagnosis: d, reason: "The delayed check on this kind of question went wrong, so here is the method again, then one on your own." };
    } else {
      const st = general.find((x) => x.id === given.strategy)!;
      const after = records.attempts.some((a) => a.at > given.at && independentAttempt(a) && connectedSkill(connectionConfig(competency)!, a.questionId) === lapse.skill);
      const q = after ? null : blockCheck(m, st, records);
      if (q) return { ...base, phase: "check", question: q, strategy: st, diagnosis: d, reason: "Now one of this kind on your own, with no hints." };
      return { ...base, phase: "pause", diagnosis: d, why: after ? `relapse@1: ${lapse.skill} still wrong after its explanation` : `relapse@1: no fresh ${lapse.skill} question left`, reason: after ? "This kind of question has not clicked yet, even after the explanation. Carry on with other skills, and go through it with a teacher or parent." : "There is no new question of this kind left to check on your own yet. Carry on with other skills meanwhile." };
    }
  }
  // the misunderstanding showed again after this skill's teaching: a different explanation (all tried: a person)
  // claim-teaching@1: "showed again after teaching" means after teaching that ADDRESSED this misunderstanding (the
  // hypothesis's own relevant-teaching record), not after any lesson in the skill: a lesson for another form of the skill
  // (e.g. "The box was multiplied" while the open claim is added-both on n − □) leaves the claim untaught, not exhausted
  if (here && own!.teachingDue && own!.teaching.lastAt) {
    const ro = reopenedAt(competency, records);
    const delivered = (x: Strategy) => records.teaching.some((t) => t.competency === competency && t.strategy === x.id && (!ro || t.at > ro));
    const s = orderStrategies(m, d, records, [own!.claim!.explanation]).find((x) => !delivered(x));
    if (!s) {
      const gap = gapBelow(competency, records, evidence, now, session);
      if (gap) return { ...base, phase: "recover", original: gap.original, diagnosis: d, reason: gap.reason };
      return { ...base, phase: "pause", diagnosis: d, reason: "Every explanation here has been tried. Carry on, and go through this with a teacher or parent; it will come back." };
    }
    return { ...base, phase: "chapter", strategy: s, teachingReview: teachingStatus(m, s), contentReview: contentReviewOf(m, s, [own!.claim!.explanation]), basis: evidenceBasis(competency, records, { evidence: ev, diagnosis: d }), diagnosis: d, reason: `${claimWording(own!.scope.question, own!.claim!.explanation, own!.claim!.says)} It showed again after the last explanation, so here is a different one.` };
  }
  // explore-once@1: an exploratory question already answered (in either format) is never served again. The diagnosis counts
  // only independent answers, so one answered with help (e.g. after reviewing this lesson in the same session) stays
  // "unasked" there; asking it again would repeat it for ever. The next unanswered one is asked instead, or none.
  const exploreNext = d.next && !answered(records, d.next) ? d.next : d.next ? gradeFirst(records, m.diagnostics).find((id) => !answered(records, id) && withinGrade(records, id)) ?? null : null;
  if (exploreNext && !shown) return { ...base, phase: "explore", question: exploreNext, diagnosis: d, reason: "A short check to find the right starting point." };
  // adaptive-loop repair: a gap the exploratory questions show is investigated exactly as from Practice (diagnostic@2 on the
  // wrong answer, then the supporting skill it points to), before this module's own explanations. Only with the learner's
  // whole evidence (not inside a recovery that is already running), and only for a wrong answer OpenPath can reason about.
  if (evidence && !established && !shown && d.result && d.result !== "secure" && d.result !== "insufficient_evidence") {
    const wrong = d.asked.filter((x) => !x.right).map((x) => x.questionId).find((id) => { const f = familyOf(id); return !!f && !!reason(f, [{ questionId: f, response: records.attempts.find((a) => a.questionId === id)!.response }])?.explanations.some((e) => e.id !== "secure" && e.id !== "unexplained"); });
    if (wrong) {
      const r = recovery(wrong, records, evidence, now, session);
      const again = records.attempts.filter((a) => a.questionId === wrong).length;
      // scoped-teaching-priority@1: when recovery would send the learner to a prerequisite module, but this module
      // has a scoped skill unit that covers the wrong answer (its own teaching for that question kind), prefer the
      // module's own teaching path. The prerequisite bugs are correct (a carrying error rests on place value), but the
      // module's carrying-specific explanations should be tried before routing away. §16.5
      // (return-after-repair@1: the same when recovery would only come back from a prerequisite that was repaired meanwhile)
      const ownUnit = (r.phase === "support" || (r.phase === "return" && r.returningFrom) || (r.phase === "teach" && r.active !== competency)) ? unitOfQuestion(m, wrong) : null;
      if (r.phase === "investigate" || ((r.phase === "support" || r.phase === "teach" || (r.phase === "return" && again < 2)) && !ownUnit))
        return { ...base, phase: "recover", original: wrong, diagnosis: d, reason: r.reason };
      if (r.phase === "escalate") return { ...base, phase: "pause", diagnosis: d, reason: r.reason };
      if (r.phase === "solved_after_help" || r.phase === "solved_on_retry") {
        // what was missing has been worked on: the skill itself is now checked on a new question alone, not taught again
        const more = unanswered([...m.practice, ...tr, ...m.strategies.map((s) => s.check)]) ?? fromPool(m, "check", records);
        if (more) return { ...base, phase: "verify", question: more, diagnosis: d, reason: "What was missing has been worked on. Now a new question on your own." };
      }
    }
  }
  // sub-skill difficulty (Workstream A3; misconception-evidence@1 "repeated-difficulty" within one kind of question): in a module whose
  // explanations are about different kinds of question, two or more answers alone wrong on one kind, none right alone since, is taught
  // with that kind's general explanation once (through the gate), then rechecked alone on a fresh question of that kind; still wrong
  // after it: a person. The learner's evidence is not changed (a competency is shown or not by the shared engine); only what is taught.
  // (#112 evidence-2) also when the status is held below "shown" only by that kind's own answers (evidence familyHeld)
  const gap = (shown || (!!ev.familyHeld && !hold)) && !established ? subSkillGap(m, records) : null;
  if (gap) {
    const basis0 = evidenceBasis(competency, records, { evidence: ev, diagnosis: d });
    const kindOf = (st: Strategy) => problemOf(st.check.replace(/:(mc|w)$/, ""))?.family;
    // same-skill@1 (#112): a family can hold several mapped skills (adfcmp: same bottom AND same top). The gap's lesson is for the skills its
    // wrong answers are on: a lesson scoped to another skill of the family is not offered (was: wrong on same-bottom comparisons, taught
    // "Same top number: more parts are smaller parts", because the latest wrong answer was an unmapped hand-written question)
    const gapConfig = connectionConfig(competency);
    const gapSkills = new Set(gapConfig ? records.attempts.filter((a) => of(m)(a) && independentAttempt(a) && !rightAnswer(a) && a.at >= gap.since && problemOf(a.questionId.replace(/:(mc|w)$/, ""))?.family === gap.family).map((a) => connectedSkill(gapConfig, a.questionId)).filter((x): x is string => !!x) : []);
    const forGap = m.strategies.filter((st) => !isMisconceptionSpecific(st) && kindOf(st) === gap.family && (!gapSkills.size || !st.scope?.subSkill || gapSkills.has(st.scope.subSkill)));
    const taught = records.teaching.filter((t) => t.competency === competency && t.at > gap.since && forGap.some((st) => st.id === t.strategy));
    if (!taught.length) {
      const st = forGap.find((x) => teachable(m, x, basis0.established) && scopeAllows(m, x, records));
      if (st) return { ...base, phase: "chapter", strategy: st, teachingReview: teachingStatus(m, st), contentReview: contentReviewOf(m, st, basis0.established), basis: basis0, diagnosis: d, reason: "Questions of this kind have gone wrong a few times on your own, so here is how to solve them, then one on your own." };
    } else {
      const st = forGap.find((x) => x.id === taught.at(-1)!.strategy)!;
      // the recheck is of the same kind: the explanation's own check if not yet seen, else a fresh check question of that kind
      const seen = new Set(records.attempts.map((x) => exposureKey(x.questionId)));
      // (and never close to the worked example just shown: not the same answer, not two of its numbers the same)
      const shownEx = st.screens.flatMap((sc) => (sc.instance ? [problemOf(sc.instance)] : [])).filter((p): p is NonNullable<typeof p> => !!p && p.family === gap.family);
      const close = (id: string) => { const p = problemOf(id.replace(/:(mc|w)$/, "")); return !p || shownEx.some((e) => e.answer === p.answer || e.params.filter((v, i) => v === p.params[i]).length >= 2); };
      // same-skill@1 + freshness@2: an explanation scoped to one skill of the family (two dice: "the total is exactly k") is rechecked
      // inside that scope, never on another skill of the same family ("k or more"), and never on a problem already met relabelled
      const unit = unitOfStrategy(m, st);
      const q = unit ? unitCheck(m, unit, records, st) : (keyboardOffered(st.check) && !answered(records, st.check) && withinGrade(records, st.check) ? st.check : null) ?? phasePool(gap.family, "check").find((id) => !seen.has(exposureKey(id)) && withinGrade(records, id) && !close(id)) ?? null;
      const sameKind = (id: string) => (unit ? unit.accepts(id) : kindOf(st) === problemOf(id.replace(/:(mc|w)$/, ""))?.family);
      if (q && !records.attempts.some((a) => a.at > taught.at(-1)!.at && sameKind(a.questionId) && independentAttempt(a))) return { ...base, phase: "check", question: q, strategy: st, diagnosis: d, reason: "Now one of this kind on your own, with no hints." };
      return orTogether({ ...base, phase: "pause", diagnosis: d, reason: "This kind of question has not clicked yet, even after the explanation. Carry on, and go through it with a teacher or parent." });
    }
  }
  // same-skill@1: a skill just taught is rechecked on a fresh question of that skill before anything else counts it as shown
  const unchecked = shown ? units.find((x) => x.taughtAt && !x.rechecked) : undefined;
  if (unchecked) {
    const lastSt = m.strategies.find((x) => x.id === records.teaching.filter((t) => t.competency === competency && unchecked.unit.strategies.some((y) => y.id === t.strategy)).at(-1)?.strategy) ?? null;
    const q = unitCheck(m, unchecked.unit, records, lastSt);
    if (q) return { ...base, phase: "check", question: q, strategy: lastSt, diagnosis: d, reason: "Now one new question on your own on what was just taught, with no hints." };
    return { ...base, phase: "pause", diagnosis: d, reason: NO_UNIT_CHECK };
  }
  if (shown) {
    // more questions alone: practice, the transfer question, then the checks of strategies not taught (independent
    // assessments, so the shared engine has the direct evidence it needs to demonstrate the skill)
    // while the shared record has not yet demonstrated the skill, fresh checks alone from the pool (independent
    // assessments); once it has, only the module's own practice remains (optional)
    const needsEvidence = ev.engine !== "unavailable" && ev.engineRetention === "not_demonstrated";
    // the shared engine never lets answers given straight after teaching (same visit) demonstrate a skill: more
    // questions now would add nothing, so they wait for the next visit
    const taughtThisVisit = records.teaching.some((t) => t.competency === competency && t.session === session);
    // written@2: the part an educator marks comes after the questions marked here, never before the fresh checks the
    // shared record needs (a written answer not yet written must not hold up the evidence for the skill)
    const listed = unanswered([...m.practice, ...tr, ...m.strategies.map((s) => s.check)]);
    // grade-order@1: the skill's extra written tasks (a module answered automatically) are offered only up to the learner's grade: a
    // later grade's proof (the BPT by areas, for a Grade 8 learner) is reached in that grade. A module of written tasks alone is unchanged.
    const g = gradeOf(records);
    const written = unanswered((m.written ?? []).filter((id) => g === null || (writtenTask(id)?.grade ?? 0) <= g || records.readinessRoute?.includes(competency)));
    if (!listed && needsEvidence && taughtThisVisit && m.pool)
      return { ...base, phase: "done", question: null, diagnosis: d, reason: "Shown on your own, straight after the lesson. Come back on another day: a few fresh questions then show it is yours (answers right after teaching are progress, not yet evidence)." };
    const more = listed ?? (needsEvidence ? fromPool(m, "check", records) : null) ?? eligibleCheck(m, ev, records, session) ?? written;
    // shown here, but the shared record (the engine) has not yet demonstrated it and nothing is left: say so
    const engineShort = !more && needsEvidence;
    return { ...base, phase: more ? "verify" : "done", question: more, diagnosis: d, reason: more && m.written?.includes(more) ? "Shown on your own. Now the part a computer cannot mark: write or draw it, and an educator will mark it (other skills carry on meanwhile)." : ev.status === "verified" ? "Verified: shown on your own, and again in a delayed check." : more ? "Shown on your own. More practice is optional." : engineShort ? "Shown on your own here. Your shared record needs more answers on your own before a delayed check can verify it, and this skill has no more questions yet." : ev.retentionDueAt && ev.retention === "scheduled" ? "Shown on your own. A delayed check is planned (its exact opening time is shown with this skill)." : "Shown on your own." };
  }
  if (d.result === "secure" || d.result === "insufficient_evidence") {
    // no clear gap: verify on fresh questions alone; a gap that shows there is then taught
    const rs = ruleStateFor(m, d, records);
    if (rs.status !== "weak") {
      const more = unanswered([...m.practice, ...tr, ...m.strategies.map((s) => s.check)]) ?? fromPool(m, "check", records);
      if (more) return { ...base, phase: "verify", question: more, diagnosis: d, reason: d.result === "secure" ? "You seem to know this. Now on your own, on a new question." : "Not enough to tell yet. One more question on your own." };
    }
  }
  const probe = nextProbe(m, d, records);
  if (probe && !records.teaching.some((t) => t.competency === competency)) return { ...base, phase: "strategy", question: probe, diagnosis: d, reason: "A quick question about what you already know, to choose the best way to explain." };
  const basis = evidenceBasis(competency, records, { evidence: ev, diagnosis: d, established });
  // a finding passed in by recovery (diagnostic@2) carries its diagnosis id; one without an id licenses any misconception-specific explanation
  const misEv: Evidence = established ? (established.id ? [established.id] : true) : basis.established;
  const order = orderStrategies(m, d, records, misEv);
  // prereq-after-own@1: lessons given before a skill this one builds on was taught do not count as failed approaches
  const reopened = reopenedAt(competency, records);
  const rs = ruleStateFor(m, d, reopened ? { ...records, teaching: records.teaching.filter((t) => t.competency !== competency || t.at > reopened) } : records);
  const sessionStart = records.sessions[session] ?? new Date(now).toISOString();
  const last = records.teaching.filter((t) => t.competency === competency).at(-1);
  const st = last && m.strategies.find((s) => s.id === last.strategy);
  const guided = st ? guidedItem(m, st, records) : null;
  const decision = planRule({
    rule: rs,
    strategies: order.map((s) => s.id),
    now: new Date(now).toISOString(),
    sessionStartedAt: sessionStart,
    session,
    available: { apply: m.strategies.filter((s) => teachable(m, s, misEv) && scopeAllows(m, s, records) && !answered(records, s.check)).length + (fromPool(m, "check", records) ? 1 : 0), contrast: 0, guided: guided ? 1 : 0 },
    answeredThisSession: records.attempts.filter((a) => of(m)(a) && a.at >= sessionStart && independentAttempt(a)).length,
    // guided-fresh@1: the block's guided practice is its own guided question or the fresh one asked in its place
    guidedThisBlock: st && records.attempts.some((a) => a.at >= last!.at && (a.questionId === st.guided || (a.activity === "guided" && of(m)(a)))) ? 1 : 0,
    policy: MODULE_POLICY,
  });
  const byId = (id?: string) => m.strategies.find((s) => s.id === id) ?? null;
  if (decision.action === "teach") {
    let s = byId(decision.strategy);
    // a strategy is taught once: availability is instruction DELIVERED (a teach record), not its questions having been
    // seen as practice; a strategy whose check was already answered is still taught, with a fresh check (blockCheck)
    const ro = reopenedAt(competency, records);
    const delivered = (x: Strategy) => records.teaching.some((t) => t.competency === competency && t.strategy === x.id && (!ro || t.at > ro));
    if (s && delivered(s)) s = order.find((x) => !delivered(x)) ?? null;
    const gap = s ? null : gapBelow(competency, records, evidence, now, session);
    if (gap) return { ...base, phase: "recover", original: gap.original, diagnosis: d, decision, reason: gap.reason };
    if (!s) return (order.length ? orTogether : (x: ModuleState) => x)({ ...base, phase: "pause", diagnosis: d, decision, reason: order.length ? "Every explanation here has been tried. Carry on, and go through this with a teacher or parent; it will come back." : NO_EXPLANATION() });
    const before = records.teaching.some((t) => t.competency === competency);
    return { ...base, phase: "chapter", strategy: s, teachingReview: teachingStatus(m, s), contentReview: contentReviewOf(m, s, misEv), basis, diagnosis: d, decision, reason: before && ev.retention === "failed" ? "The delayed check did not come out, so here is the topic again, explained another way, then one on your own." : before ? "That way did not lead to a right answer on your own, so here is a different explanation." : established ? withTail(established.says, "Here is a way to rebuild it.") : open && claimTaughtBy(s) ? withTail(claimWording(own!.scope.question, own!.claim!.explanation, own!.claim!.says), "Here is a way to rebuild it.") : diagnosisReason(d, s) };
  }
  if (st && alignmentActive(m, st, records) && ["guided_practice", "reassess"].includes(decision.action) && !(decision.action === "guided_practice" ? guided : blockCheck(m, st, records))) return { ...base, phase: "pause", diagnosis: d, decision, reason: "There is no fresh question supported by this explanation and your established methods. This is a teaching gap, not mastery. Ask a teacher to help with the missing method." };
  if (decision.action === "guided_practice" && st && guided) return { ...base, phase: "guided", question: guided, strategy: st, diagnosis: d, decision, reason: "Practise it once, with a hint if you want one. This counts as practice with help." };
  if (decision.action === "reassess" && st) {
    const q = blockCheck(m, st, records);
    if (q) return { ...base, phase: "check", question: q, strategy: st, diagnosis: d, decision, reason: "Now one new question on your own, with no hints." };
    if (unitOfStrategy(m, st)) return { ...base, phase: "pause", diagnosis: d, decision, reason: NO_UNIT_CHECK };
    if (!keyboardOffered(st.check)) return { ...base, phase: "pause", diagnosis: d, decision, reason: "The check for this is a drawing, which cannot be handed in with keyboard input yet. Other topics are open; go through the drawing with a teacher or parent." };
    return { ...base, phase: "pause", diagnosis: d, decision, reason: "There is no new question left to check this on your own yet. Carry on, and go through it with a teacher or parent." };
  }
  // prereq-after-own@1: before stopping for a person, look at what this skill builds on
  if (decision.action === "recommend_human" || decision.action === "content_gap") {
    const gap = gapBelow(competency, records, evidence, now, session);
    if (gap) return { ...base, phase: "recover", original: gap.original, diagnosis: d, decision, reason: gap.reason };
  }
  if ((decision.action === "recommend_human" || decision.action === "content_gap") && !order.length) return { ...base, phase: "pause", diagnosis: d, decision, reason: NO_EXPLANATION() };
  if (decision.action === "content_gap") return { ...base, phase: "pause", diagnosis: d, decision, reason: "There is no new question left to check this on your own yet. Carry on, and go through it with a teacher or parent." };
  if (decision.action === "recommend_human") return orTogether({ ...base, phase: "pause", diagnosis: d, decision, reason: "Different explanations have not clicked yet. That is not a failure: carry on, and ask a teacher or parent to go through it with you." });
  if (resProbe) return { ...base, phase: "verify", question: resProbe, diagnosis: d, decision, why: `resolution probe for ${held!.id}`, reason: "One question on your own that shows whether that misunderstanding has gone." };
  if (decision.action === "done") {
    // after-pass@1 (#112): the planner ends the visit once the block's check alone was right ("progress, not yet mastery"). When the
    // learner's answers alone on what was taught have gone wrong since that check, that message is not true and the learner was left
    // with no question and no help. One wrong since: one more fresh question of the taught kind alone. Two or more wrong since and none
    // right: a pause for a person (handover@1 gives the way back; policy C: one teaching cycle, not a loop).
    const passAt = rs.interventions.at(-1)?.independentAfter.lastAt ?? null;
    const unit = st ? unitOfStrategy(m, st) : null;
    // (coordinator) the learner's own practice and checks only: a recovery's investigation questions and original-problem retries
    // have their own bounded path (policy C: the problem is tried once more, then a person)
    const since = passAt ? records.attempts.filter((a) => of(m)(a) && independentAttempt(a) && ["practice", "check", "transfer", "retention"].includes(a.activity) && !String(a.context ?? "").startsWith("investigate:") && a.at > passAt && (!unit || unit.accepts(a.questionId))) : [];
    if (st && since.length && !rightAnswer(since.at(-1)!)) {
      const wrongSince = since.length - since.map(rightAnswer).lastIndexOf(true) - 1;
      if (wrongSince < 2) {
        const q = blockCheck(m, st, records);
        if (q) return { ...base, phase: "check", question: q, strategy: st, diagnosis: d, decision, reason: "Now one more of this kind on your own, with no hints." };
      }
      // (coordinator) no second teaching cycle here: policy C, one own-skill teaching cycle, then a person
      return orTogether({ ...base, phase: "pause", diagnosis: d, decision, why: `after-pass@1: ${wrongSince} wrong alone since the check after ${st.id}`, reason: "Right once on your own after the explanation, but not since. That is not a failure: carry on with other skills, and go through this one with a teacher or parent." });
    }
    const more = unanswered([...m.practice, ...tr]);
    return { ...base, phase: more ? "verify" : "done", question: more, diagnosis: d, decision, reason: "Right on your own after help: progress, not yet mastery. More practice on your own shows it is yours." };
  }
  // no-dead-end@1 (#112): the planner asks for more answers alone ("assess"), e.g. after a failed delayed check on a question no skill
  // mapping covers (fc-r1, "Which is larger: 2/5 or 4/5?"). The module's listed questions may all be answered: a fresh check from the
  // pool is asked then. With none left this is not "done" (was: phase "done", no question, "One more question on your own."): it pauses
  // honestly, and handover@1 gives the way back.
  const more = unanswered([...m.practice, ...tr, ...m.strategies.map((s) => s.check)]) ?? fromPool(m, "check", records);
  if (more) return { ...base, phase: "verify", question: more, diagnosis: d, decision, reason: "One more question on your own." };
  return { ...base, phase: "pause", diagnosis: d, decision, why: `no-dead-end@1: ${decision.action} with no fresh question`, reason: "There is no new question left to check this on your own yet. Carry on with other skills, and go through it with a teacher or parent." };
}

/**
 * investigation-trigger@1 in a module: the learner's latest answer alone (practice, transfer or a check) was wrong in a
 * way worth understanding (investigationTrigger: a modelled misunderstanding predicts it, or two of the last three were
 * wrong), it comes from a family diagnostic@2 can read, nothing open already explains errors here, and the reading
 * still needs a question nobody has asked. At most two investigations are begun per skill in a session.
 */
/** relapse@1: the latest delayed-check answer on a mapped skill was wrong, with no right answer alone on that skill since */
export function relapse(m: Module, records: LearnerRecords): { skill: string; at: string } | null {
  const config = connectionConfig(m.competency);
  if (!config) return null;
  const ret = records.attempts.filter((a) => of(m)(a) && a.activity === "retention" && !rightAnswer(a)).at(-1);
  const skill = ret ? connectedSkill(config, ret.questionId) : null;
  if (!ret || !skill) return null;
  const since = records.attempts.some((a) => a.at > ret.at && independentAttempt(a) && rightAnswer(a) && connectedSkill(config, a.questionId) === skill);
  return since ? null : { skill, at: ret.at };
}
/** transfer-hold@1: a mapped skill of this module whose latest independent answer (not a probe) is wrong: it has not been rechecked
 * right since. Without a skill mapping no skill is assumed (null). Answers of other skills never clear it. */
export function weakSkill(m: Module, records: LearnerRecords): string | null {
  const config = connectionConfig(m.competency);
  if (!config) return null;
  const last = new Map<string, Attempt>();
  for (const a of records.attempts) {
    if (!of(m)(a) || !independentAttempt(a) || a.activity === "probe") continue;
    const k = connectedSkill(config, a.questionId);
    if (k) last.set(k, a);
  }
  for (const [k, a] of last) if (!rightAnswer(a)) return k;
  return null;
}
function pendingInvestigation(m: Module, records: LearnerRecords, session: string): { question: string; original: string; why: string } | null {
  const alone = records.attempts.filter((a) => of(m)(a) && a.n === 1 && independentAttempt(a) && !a.context);
  const latest = alone.at(-1);
  const started = alone.filter((a) => records.attempts.some((x) => x.context === investigateContext(a.questionId)));
  const candidates = [...(latest && !rightAnswer(latest) && ["practice", "transfer", "check"].includes(latest.activity) ? [latest] : []), ...started.reverse()];
  if (!candidates.length) return null;
  if (hypothesesFor(m.competency, records).some((h) => h.status === "established" || h.status === "contested")) return null;
  const begun = new Set(records.attempts.filter((a) => a.session === session && a.context?.startsWith("investigate:") && of(m)({ questionId: a.context.slice("investigate:".length) } as Attempt)).map((a) => a.context));
  for (const c of candidates) {
    if (!familyOf(c.questionId)) continue;
    const ctx = investigateContext(c.questionId);
    const trig = investigationTrigger(c, records);
    if (!trig && !records.attempts.some((x) => x.context === ctx)) continue; // an isolated, unexplained slip
    if (!begun.has(ctx) && begun.size >= 2) continue;
    const { reasoning } = investigation(c.questionId, records);
    const next = reasoning?.status === "need_more" ? reasoning.next : null;
    if (!next || records.attempts.some((a) => exposureKey(a.questionId) === exposureKey(next))) continue;
    return { question: next, original: c.questionId, why: trig?.detail ?? "continuing an investigation" };
  }
  return null;
}

/** A kind of question (a family of a module whose explanations cover several kinds) with two or more answers alone wrong and none right alone
 *  since the first of them: { family, since } (Workstream A3). Null for a module whose explanations are all about one kind. */
export function subSkillGap(m: Module, records: LearnerRecords): { family: string; since: string } | null {
  const kinds = new Set(m.strategies.map((st) => problemOf(st.check.replace(/:(mc|w)$/, ""))?.family).filter(Boolean));
  if (kinds.size < 2) return null;
  const alone = records.attempts.filter((a) => of(m)(a) && independentAttempt(a));
  for (const f of kinds) {
    const mine = alone.filter((a) => problemOf(a.questionId.replace(/:(mc|w)$/, ""))?.family === f);
    const firstRightLast = mine.map((a) => rightAnswer(a)).lastIndexOf(true);
    const wrongSince = mine.slice(firstRightLast + 1);
    if (wrongSince.length >= 2) return { family: f!, since: wrongSince[0].at };
  }
  return null;
}
/**
 * guided-fresh@1 (#112): the guided practice question of a block. The strategy's own guided question when the learner has not met that
 * problem (in either format, or relabelled: problemKeyOf); else a fresh one of the same kind from the practice part of its family's pool:
 * inside the strategy's taught scope (skill-units@1) when it has one, else the same family and, where the competency has a skill mapping,
 * the same mapped skill. Never the strategy's own check or worked example. null when none is left (the block then goes straight to its
 * check, as before). Before this, a learner who had met the guided problem (e.g. 2x = 26 as the practice question that started the
 * recovery, then 2x = 26 "choose one" as the guided item) got no guided practice at all.
 */
export function guidedItem(m: Module, st: Strategy, records: LearnerRecords): string | null {
  const met = new Set([...records.attempts, ...records.unresolved, ...(records.pending ?? [])].map((a) => problemKeyOf(a.questionId)));
  if (followupCompatible(m, st, st.guided, records) && keyboardOffered(st.guided) && !answered(records, st.guided) && !met.has(problemKeyOf(st.guided))) return st.guided;
  const p = problemOf(st.guided.replace(/:(mc|w)$/, ""));
  if (!p) return null;
  const unit = unitOfStrategy(m, st);
  const config = connectionConfig(m.competency);
  const skill = config ? connectedSkill(config, st.guided) : null;
  const avoid = new Set([st.check, ...st.screens.map((x) => x.instance ?? ""), ...m.chapter.map((x) => x.instance ?? "")].filter(Boolean).map(problemKeyOf));
  const inScope = (id: string) => (unit ? unit.accepts(id) : !skill || connectedSkill(config!, id) === skill);
  const candidates = phasePool(p.family, "practice");
  const ordered = alignmentActive(m, st, records) ? alignedPractice({ ...m, strategies: [st] }, candidates) : candidates;
  return ordered.find((id) => !met.has(problemKeyOf(id)) && !avoid.has(problemKeyOf(id)) && !answered(records, id) && keyboardOffered(id)
    && withinGrade(records, id) && !quarantined(id) && question(id).competency === m.competency && inScope(id) && followupCompatible(m, st, id, records)) ?? null;
}
/** The guide may have printed a fact that was never a question ID. Look for another
 * typed fact in the same table before asking it as an independent check. */
function freshTableCheck(m: Module, st: Strategy, records: LearnerRecords, id: string | null): string | null {
  if (m.competency !== MT || !id) return id;
  const direct = (qid: string) => /^(\d+) × (\d+) = \?$/.exec(question(qid).prompt);
  const fact = direct(id);
  if (!fact) return id;
  const seen = new Set([...records.attempts, ...records.unresolved, ...records.pending].flatMap(a =>
    shownMultiplicationFacts(question(a.questionId).prompt)));
  for (const t of records.teaching.filter(t => t.competency === MT)) {
    const strategy = m.strategies.find(s => s.id === t.strategy);
    for (const example of [strategy?.guided, ...[...m.chapter, ...(strategy?.screens ?? [])].map(s => s.instance)])
      if (example) for (const k of shownMultiplicationFacts(question(example).prompt)) seen.add(k);
  }
  if (!seen.has(shownMultiplicationFacts(question(id).prompt)[0])) return id;
  const unit = unitOfStrategy(m, st);
  return questionForRequirement(m, "check", records, qid => {
    const next = direct(qid);
    return !!next && next[1] === fact[1] && question(qid).type !== "choice" && (!unit || unit.accepts(qid))
      && followupCompatible(m, st, qid, records) && !seen.has(shownMultiplicationFacts(question(qid).prompt)[0]);
  });
}
/** The strategy's own check when the learner has not met that problem (in any format or relabelling) and it is compatible. */
function freshOwnCheck(m: Module, st: Strategy, records: LearnerRecords): string | null {
  const met = new Set([...records.attempts, ...records.unresolved, ...(records.pending ?? [])].map((a) => problemKeyOf(a.questionId)));
  for (const key of taughtExposureKeys(records)) met.add(key);
  return keyboardOffered(st.check) && !answered(records, st.check) && withinGrade(records, st.check) && !quarantined(st.check) && !met.has(problemKeyOf(st.check)) && followupCompatible(m, st, st.check, records) ? st.check : null;
}
/** The question for a block's check alone: the strategy's own check if the learner has never seen it, else a fresh one. */
export const blockCheck = (m: Module, st: Strategy, records: LearnerRecords): string | null => {
  // operation-worked@1: a one-step lesson is checked on its own check, the same step (a different step cannot show the slip)
  if (OPERATION_ONLY.has(st.id) && keyboardOffered(st.check) && !answered(records, st.check) && withinGrade(records, st.check) && !quarantined(st.check)) return st.check;
  const unit = unitOfStrategy(m, st);
  // own-check-first@1 (pythagoras-reconstruction): the lesson's own reserved check, while it is fresh and uses the method taught,
  // before any other check from the pool
  if (alignmentActive(m, st, records) && !unit) return freshOwnCheck(m, st, records) ?? questionForRequirement(m, "check", records, id => followupCompatible(m, st, id, records));
  if (unit) return freshTableCheck(m, st, records, unitCheck(m, unit, records, st));
  const own = keyboardOffered(st.check) && !answered(records, st.check) && withinGrade(records, st.check) ? st.check : null;
  const usual = own ?? fromPool(m, "check", records);
  const check = slippedStepCheck(m, records, usual) ?? usual;
  return freshTableCheck(m, st, records, check);
};
/**
 * check-on-slipped-step@1: the check alone after a lesson is a question whose worked steps include the step the learner got wrong
 * (the same operation on the taught skill, or the same exact calculation), when one is left; else the usual check. Why: a check
 * that never uses the slipped step (an LCM sum after "HCF where the LCM was asked") comes out right whether or not the lesson
 * worked, so it cannot prove the repair. The slipped steps are read from the learner's own wrong answers alone before the lesson
 * (their questions' steps on the taught skill). The usual check is kept when it uses one of them; otherwise the first fresh check
 * question, of the same kind as the usual check or as a question the learner slipped on, that uses the most of them; none: the
 * usual check. Only the first check after the lesson: a later recheck keeps its own choice.
 */
const stepSigCache = new Map<string, string[]>();
function stepSignatures(qid: string, skill: string): string[] {
  const id = qid.replace(/:(mc|w)$/, ""), key = `${id}|${skill}`;
  let sigs = stepSigCache.get(key);
  if (!sigs) {
    const target = (c: string) => (graph.byId.has(c) ? graph.evidenceTarget(c) : c);
    let steps: ReturnType<typeof questionSteps> = [];
    try { steps = questionSteps(id); } catch { steps = []; }
    // a step is on the skill by its own competency or by the arithmetic it uses (a matrix entry's product uses integer multiplication);
    // a step that is not a calculation is told apart by what it works on ("A′ ∩ B′ (neither A nor B)" is not "A ∪ B")
    sigs = [...new Set(steps.filter((s) => target(s.competency) === skill || (!!s.uses && target(s.uses) === skill)).map((s) => opKey({ ...s, competency: skill }) ?? `${skill}|${s.op}|${s.inputs.filter((x) => typeof x === "string").map((x) => String(x).replace(/\d+/g, "#")).join(";")}`))];
    stepSigCache.set(key, sigs);
  }
  return sigs;
}
/** check-on-slipped-step@1: the taught skill's steps in the learner's wrong answers alone just before its latest lesson */
export function slippedSteps(m: Module, records: LearnerRecords): Set<string> {
  const skill = graph.byId.has(m.competency) ? graph.evidenceTarget(m.competency) : m.competency;
  const taught = records.teaching.filter((t) => t.competency === m.competency);
  const last = taught.at(-1);
  if (!last) return new Set();
  const from = taught.at(-2)?.at ?? "";
  // only for the first check after the lesson: a later recheck (after-pass@1) keeps its own choice
  // (and not after an answer that could not be read: the usual check then, so an unreadable kind is not asked again and again)
  if (records.attempts.some((a) => a.at > last.at && of(m)(a) && independentAttempt(a)) || records.unresolved.some((u) => u.at > last.at)) return new Set();
  return new Set(slippedAnswers(records, last.at, from).flatMap((a) => stepSignatures(a.questionId, skill)));
}
const slippedAnswers = (records: LearnerRecords, before: string, after: string) =>
  records.attempts.filter((a) => a.at < before && a.at > after && independentAttempt(a) && !rightAnswer(a)).slice(-3);
/** a question that uses the slipped steps (the most of them first) when `usual` uses none (null: keep `usual`). Not for times-table facts: freshTableCheck
 *  already keeps a fact check off the facts the guide showed, and a fact the guide worked through proves nothing. */
function slippedStepCheck(m: Module, records: LearnerRecords, usual: string | null, ok: (id: string) => boolean = () => true): string | null {
  if (m.competency === MT) return null;
  const slipped = slippedSteps(m, records);
  if (!slipped.size) return null;
  const skill = graph.byId.has(m.competency) ? graph.evidenceTarget(m.competency) : m.competency;
  const covers = (id: string) => stepSignatures(id, skill).filter((s) => slipped.has(s)).length;
  const seen = new Set([...records.attempts, ...records.unresolved, ...(records.pending ?? [])].map((a) => exposureKey(a.questionId)));
  for (const key of taughtExposureKeys(records)) seen.add(key);
  // the usual check already uses a slipped step: keep it
  if (usual && covers(usual) > 0) return null;
  // a kind of question the learner was just working on, or the usual check's kind: never a third kind of question
  const taught = records.teaching.filter((t) => t.competency === m.competency);
  const kindOfQ = (id: string) => problemOf(id.replace(/:(mc|w)$/, ""))?.family;
  const kinds = new Set([usual, ...slippedAnswers(records, taught.at(-1)!.at, taught.at(-2)?.at ?? "").filter((a) => stepSignatures(a.questionId, skill).some((x) => slipped.has(x))).map((a) => a.questionId)].filter((x): x is string => !!x).map(kindOfQ));
  // the usual check is already the kind of question the learner slipped on: keep it. The rule is for a check of another kind that
  // lacks the step (an LCM sum after an HCF-or-LCM word problem). Within the same kind, a harder check after every lesson only
  // lengthens the way to a person for a learner the teaching does not help (child lab S24c: 16 questions became 22).
  const slippedKinds = new Set(slippedAnswers(records, taught.at(-1)!.at, taught.at(-2)?.at ?? "").map((a) => kindOfQ(a.questionId)));
  // twice-wrong-teach@1: unless the lesson followed a problem that came out wrong twice (the same question among the slipped
  // answers) and the usual check works none of the steps slipped on: a check of another kind of question in the same family
  // (how many elements, after "how many ordered pairs") cannot show that lesson worked. Only after the skill's first explanation.
  const before = records.attempts.filter((a) => a.at < taught.at(-1)!.at && of(m)(a) && !rightAnswer(a) && !a.hints && !a.solution).slice(-3).map((a) => a.questionId);
  const onProblem = !!usual && taught.length === 1 && covers(usual) === 0 && new Set(before).size < before.length;
  if (usual && slippedKinds.has(kindOfQ(usual)) && !onProblem) return null;
  let best: string | null = null, bestScore = 0;
  if (m.pool) for (const id of gradeFirst(records, modulePhasePool(m, "check"))) {
    if (!kinds.has(kindOfQ(id)) || seen.has(exposureKey(id)) || quarantined(id) || !withinGrade(records, id) || !keyboardOffered(id) || question(id).competency !== m.competency || !ok(id)) continue;
    const score = covers(id);
    if (score > bestScore) { best = id; bestScore = score; if (score === slipped.size) break; }
  }
  return best;
}
/**
 * same-skill@1 + freshness@2: the check alone after a scoped explanation is a question inside the taught scope that is not the same
 * problem (relabelled or in another format) as anything shown or answered: the explanation's own check first, else a fresh one of the
 * scope from the module's check questions. null when none is left: the skill then waits for a person; it is never taken as shown.
 */
export function unitCheck(m: Module, unit: SkillUnit, records: LearnerRecords, st?: Strategy | null): string | null {
  const presented = presentedProblems(records, moduleFor);
  const fresh = (id: string) => (!st || followupCompatible(m, st, id, records)) && unit.accepts(id) && keyboardOffered(id) && !presented.has(problemKeyOf(id));
  // the recheck is where the error behind the teaching would still show (a discriminating question), when there is one: the
  // misconception a fix addresses, else the open (suspected) one in this competency; a question it cannot show on proves nothing
  // (#110 recheck@2) for general teaching with no established claim: an error the learner's latest wrong answer alone on this skill
  // matched (a suspicion: it chooses the question, it claims nothing)
  const target = st?.addresses ?? hypothesesFor(m.competency, records).filter((h) => h.status === "established" && h.claim).at(-1)?.claim?.explanation ?? null;
  const suspects = target ? [target] : suspectedErrors(records, unit.accepts);
  const shows = (id: string) => !suspects.length || suspects.some((b) => probeReading(id.replace(/:(mc|w)$/, ""), b).discriminates);
  const own = st && fresh(st.check) && shows(st.check) && !answered(records, st.check) && withinGrade(records, st.check) && !quarantined(st.check) ? st.check : null;
  const usual = own ?? questionForRequirement(m, "check", records, (id) => fresh(id) && shows(id)) ?? questionForRequirement(m, "check", records, fresh);
  // check-on-slipped-step@1, inside the taught scope
  return slippedStepCheck(m, records, usual, (id) => fresh(id) && shows(id)) ?? usual;
}
/** the modelled errors the learner's latest wrong answer alone (within `accepts`) matches (#110 recheck@2) */
export function suspectedErrors(records: LearnerRecords, accepts: (id: string) => boolean): string[] {
  const last = records.attempts.filter((a) => accepts(a.questionId) && !rightAnswer(a) && independentAttempt(a)).at(-1);
  const p = last && problemOf(last.questionId.replace(/:(mc|w)$/, ""));
  if (!last || !p) return [];
  const response = last.questionId.endsWith(":mc") ? null : last.response;
  return p.bugs.filter((b) => response !== null && probeReading(p.id, b.id).predicted.includes(response)).map((b) => b.id);
}
const unitsOf = (m: Module, records: LearnerRecords): UnitState[] => unitStates(m, records, { independent: independentAttempt, right: rightAnswer });
const NO_UNIT_CHECK = "There is no fresh question on this skill left to check it on your own, so it is not counted as shown. The other chapters stay open: carry on with them, and go through this one with a teacher or parent.";

/**
 * teaching-history@1: for each strategy, instruction DELIVERED (teach records) kept apart from its questions merely
 * ATTEMPTED (in any activity, e.g. as verification practice), and what the instruction achieved (the block's check
 * alone after it). Read-only; the module chooses strategies by delivery, never by exposure.
 */
export interface StrategyHistory {
  strategy: string;
  kind: Strategy["kind"];
  delivered: string[];
  guidedSeen: { at: string; activity: string } | null;
  checkSeen: { at: string; activity: string; inBlock: boolean } | null;
  effective: boolean | null;
}
export function teachingHistory(m: Module, records: LearnerRecords): StrategyHistory[] {
  const taught = records.teaching.filter((t) => t.competency === m.competency);
  const blocks = ruleStateFor(m, learnerDiagnosis(m, records), records).interventions;
  return m.strategies.map((s) => {
    const mine = taught.filter((t) => t.strategy === s.id);
    const g = answered(records, s.guided), c = answered(records, s.check);
    const blk = blocks.filter((b) => b.strategy === s.id);
    return {
      strategy: s.id, kind: s.kind, delivered: mine.map((t) => t.at),
      guidedSeen: g && g.at ? { at: g.at, activity: g.activity } : null,
      checkSeen: c && c.at ? { at: c.at, activity: c.activity, inBlock: mine.some((t) => c.at >= t.at) } : null,
      effective: blk.length ? blk.some((b) => b.independentAfter.right > 0) : null,
    };
  });
}

// (#112) a "prerequisite" diagnosis says the lesson goes to what the skill builds on: only when the chosen lesson does (kind "prerequisite");
// a lesson on the skill itself (10 × □ = 30: "The box was multiplied") gets the general line instead
const diagnosisReason = (d: Diagnosis, s?: Strategy) =>
  d.result === "prerequisite" && s && s.kind !== "prerequisite" ? "Here is a short explanation, then practice."
  // diagnosis-wording@1 (Diagnosis worker): the introduction says what comes next, never a kind of difficulty the answers have not
  // established; a lesson on the skill itself after a "prerequisite" reading is introduced plainly (Teaching worker's guard, above)
  : d.result === "conceptual" ? "We start with a picture of the idea, then practice."
  : d.result === "procedural" ? "Here is the method, one step at a time, then practice."
  : d.result === "recall" ? "Here is a way to rebuild a fact this uses from facts you know."
  : d.result === "prerequisite" ? "We check a skill this builds on first, then come back."
  : "Here is a short explanation, then practice.";

// ---------------------------------------------------------------- recovery from an original problem

export interface RecoveryState {
  /** handover@1: phase "escalate" because a supporting skill is paused: that skill's way back (shown with this recovery) */
  handover?: HandoverState;
  original: string;
  competency: string;
  phase: "attempt" | "investigate" | "trace" | "support" | "teach" | "return" | "solved" | "solved_on_retry" | "solved_after_help" | "escalate";
  /** Every relation recovery may follow (advisory). Only confirmed (mandatory) ones are explained to the learner. */
  supports: { id: string; depth: number; via: string | null; assessable: boolean; type: string }[];
  /** The supporting skill (or the problem's own skill, to teach) being worked on now. */
  active: string | null;
  /** In "investigate": the next question that best tells the explanations apart (or, step-check@1, one on the exact step). */
  question: string | null;
  /** The context to record the "investigate" answer with (default investigate:<original>; step-check@1: step-check:<original>). */
  context?: string;
  /** The diagnosis of the wrong answers (diagnostic@2), when the problem is from a supported family. */
  reasoning: Reasoning | null;
  /** What the diagnosis leads to, and why (learner-facing). */
  plan: ReturnType<typeof nextFromReasoning> | null;
  /** What was established, to pass to the module that teaches it. */
  established: Established | null;
  /** return-after-repair@1: phase "return" because this support was taught and has come out right alone since */
  returningFrom?: string;
  /** Support verified after the learner answered the returned problem correctly. */
  repaired?: string;
  reason: string;
}

export { familyOf, investigateContext, investigation } from "./hypotheses";

/**
 * question-supports@1: the supporting skills recovery may check for ONE problem. A competency-level relation says what a skill
 * usually builds on; the problem's own solution steps say what THIS problem uses (10 × □ = 30 uses multiplication facts, not
 * number patterns). A used skill counts when it is eligible here (a module to assess it; within the learner's grade or
 * readiness route) and is not the problem's own skill.
 *   - Used skills close to the problem's level (BACKGROUND_GRADES) are checked first (type "uses", depth 1), closest to the
 *     problem's topic first, then what they build on; competency-level relations the problem does not use are not followed.
 *   - A used skill learned BACKGROUND_GRADES or more grades earlier is background arithmetic (addition for a probability): when
 *     there is no closer one, the competency-level relations come first and such skills after them.
 *   - No eligible used skill: the competency-level walk, unchanged.
 * Whether a skill is already shown is decided where it is checked (recovery).
 */
export const BACKGROUND_GRADES = 3;
export function questionSupports(originalQid: string, records: LearnerRecords): RecoveryState["supports"] {
  const q = question(originalQid);
  const own = graph.evidenceTarget(q.competency);
  const walk: RecoveryState["supports"] = walkSupports(q.competency, RECOVERY_DEPTH).map((s) => ({ ...s, assessable: !!moduleFor(s.id) }));
  const grade = gradeOf(records);
  const eligible = (id: string) => !!moduleFor(id) && (grade === null || !!records.readinessRoute?.includes(id) || graph.get(id).gradeRange[0] <= grade);
  const steps = problemOf(originalQid)?.steps ?? [];
  // operation-tags@2: a step's `uses` (the integer arithmetic inside a factorising step) is a skill it uses too
  const used = [...new Set(steps.flatMap((s) => [String(s.competency ?? ""), ...((s as { uses?: string }).uses ? [(s as { uses?: string }).uses!] : [])]).filter((id) => graph.byId.has(id)).map((id) => graph.evidenceTarget(id)))].filter((id) => id !== own && eligible(id));
  // question-needs@1: a family that declares what its questions need is checked on exactly that, not on the whole skill's supports
  const needs = !used.length ? FAMILIES.get(problemOf(originalQid)?.family ?? "")?.needs : undefined;
  if (needs) used.push(...needs.filter((id) => graph.byId.has(id)).map((id) => graph.evidenceTarget(id)).filter((id) => id !== own && eligible(id)));
  // grade-eligible@1: the graph's supports pass the same grade check as the skills the steps use (a readiness route keeps its own)
  if (needs && !used.length) return [];
  if (!used.length) return walk.filter((s) => grade === null || !!records.readinessRoute?.includes(s.id) || graph.get(s.id).gradeRange[0] <= grade);
  // closest to the problem's own topic first: a used skill the competency-level relations also name, then one of the same
  // strand, then the rest in solution order (a stable sort keeps step order within each rank)
  const rank = (id: string) => (walk.some((s) => s.id === id) ? 0 : graph.get(id).strand === graph.get(own).strand ? 1 : 2);
  const background = (id: string) => graph.get(own).gradeRange[0] - graph.get(id).gradeRange[1] >= BACKGROUND_GRADES;
  const near = used.filter((id) => !background(id)).sort((a, b) => rank(a) - rank(b));
  const far = used.filter(background).sort((a, b) => rank(a) - rank(b));
  const out: RecoveryState["supports"] = [];
  const seen = new Set([own, q.competency]);
  const put = (s: RecoveryState["supports"][number]) => { if (!seen.has(s.id)) { seen.add(s.id); out.push(s); } };
  const withSupports = (ids: string[]) => {
    for (const id of ids) put({ id, depth: 1, via: q.competency, type: "uses", assessable: true });
    for (const u of ids) for (const s of walkSupports(u, RECOVERY_DEPTH - 1)) put({ ...s, depth: s.depth + 1, assessable: !!moduleFor(s.id) });
  };
  if (near.length) withSupports([...near, ...far]);
  else { for (const s of walk) put(s); withSupports(far); }
  // relevance-first@1: a skill the problem's own steps use is marked so even when the graph also names it
  return out.map((s) => (used.includes(s.id) && s.type !== "uses" ? { ...s, depth: 1, via: q.competency, type: "uses" as const, assessable: true } : s));
}

/** prove-repair@1: the next question that proves a repair, or that it is proven, or that it failed. */
function provingStep(originalQid: string, records: LearnerRecords, after: string): { ask?: string; reason: string; proven?: boolean; failed?: boolean; unread?: boolean } {
  const ctx = proveContext(originalQid);
  const mine = records.attempts.filter((a) => a.context === ctx && a.at > after);
  // bounded: three proof answers that could not be read end the asking; nothing is claimed as proven
  const unread = records.unresolved.filter((u) => u.context === ctx && u.at > after);
  if (unread.length >= 3) return { unread: true, reason: "" };
  if (mine.filter((a) => !rightAnswer(a)).length >= PROVE_WRONG) return { failed: true, reason: "" };
  const base = originalQid.replace(/:(mc|w)$/, "");
  const fam = problemOf(base)?.family ?? null;
  const familyOf = (id: string) => problemOf(id.replace(/:(mc|w)$/, ""))?.family ?? null;
  // after a wrong one, both proofs start again
  const lastWrong = mine.filter((a) => !rightAnswer(a)).at(-1)?.at ?? "";
  const right = mine.filter((a) => a.at > lastWrong && independentAttempt(a) && rightAnswer(a));
  // a problem with no family of its own (an authored one): any new question of its skill is "the same kind", a second from another
  // family is "another form"
  const sameDone = fam === null ? right.length >= 1 : right.some((a) => familyOf(a.questionId) === fam);
  const otherDone = fam === null ? new Set(right.map((a) => familyOf(a.questionId))).size >= 2 || right.length >= 2 : right.some((a) => familyOf(a.questionId) !== fam) || right.filter((a) => familyOf(a.questionId) === fam).length >= 2;
  if (sameDone && otherDone) return { proven: true, reason: "" };
  const competency = question(base).competency;
  const m = moduleFor(competency);
  const fresh = (id: string) => exposureKey(id) !== exposureKey(originalQid) && !answered(records, id) && !records.unresolved.some((u) => exposureKey(u.questionId) === exposureKey(id)) && withinGrade(records, id) && !quarantined(id) && keyboardOffered(id);
  const pools = m ? [...new Set((["practice", "check", "diagnostic"] as const).flatMap((ph) => modulePhasePool(m, ph)))] : [];
  const sameKind = fam ? pools.filter((id) => familyOf(id) === fam) : [];
  const otherKind = pools.filter((id) => familyOf(id) !== fam && question(id).competency === competency);
  // step-check@1: a proof uses the exact steps the problem needed from other skills (7 × 8 inside 126 ÷ 7) where one can
  const deps = stepDeps(records);
  // (exact-ops@1: not the shape of the problem's own calculation, a 3-digit ÷ 1-digit division: every question of the skill has one)
  const ownT = deps.targetOf(base);
  const ownShape = new Set(deps.stepsOf(base).filter((s) => (s.uses ?? deps.target(s.competency)) === ownT).map((s) => opKey({ ...s, competency: ownT })).filter((k): k is string => !!k && !/^(?:MT|IM|IA|OO):/.test(k)));
  const need = new Set([...keysOf(base, deps)].filter((k) => !ownShape.has(k)));
  const shares = (id: string) => [...keysOf(id, deps)].some((k) => need.has(k));
  const pick = (ids: string[]) => ids.find((id) => shares(id) && fresh(id)) ?? ids.find(fresh);
  if (!sameDone) {
    const q = pick(sameKind) ?? pick(otherKind);
    return q ? { ask: q, reason: "Now a new question like it, on your own: this shows the gap is really fixed." } : { proven: true, reason: "" };
  }
  const q = (unread.length >= 2 ? pick(sameKind) : null) ?? pick(otherKind) ?? pick(sameKind);
  return q ? { ask: q, reason: "One more, in a slightly different form, on your own." } : { proven: true, reason: "" };
}

/** step-check@1: the questions of a support skill a step check may ask (its own lists, then its pools), once per skill. */
const stepCandidates = new Map<string, string[]>();
export function stepDeps(records: LearnerRecords): StepCheckDeps {
  const stepsOf = questionSteps;
  const target = (c: string) => (graph.byId.has(c) ? graph.evidenceTarget(c) : c);
  const candidates = (support: string) => {
    let c = stepCandidates.get(support);
    if (!c) {
      const m = moduleFor(support);
      c = m ? [...new Set([...m.diagnostics, ...m.practice, ...m.strategies.map((x) => x.check), ...(["diagnostic", "practice", "check"] as const).flatMap((ph) => modulePhasePool(m, ph))])] : [];
      // operation-worked@1: a one-step lesson's own example, practice and check are kept for after that lesson
      const kept = new Set((m?.strategies ?? []).filter((x) => OPERATION_ONLY.has(x.id)).flatMap((x) => [x.guided, x.check, ...x.screens.map((sc) => sc.instance ?? "")]).filter(Boolean).map(exposureKey));
      if (kept.size) c = c.filter((id) => !kept.has(exposureKey(id)));
      // a quick check on one step is the step as the problem does it: the plain calculation ("7 × 8 = ?") first, then other short
      // prompts, then word problems, and last a missing number (the step turned round) (stable: otherwise in the order they would be asked)
      const long = (id: string) => { try { const p = question(id).prompt; return promptStep(p, support) ? 0 : /\?\s*[×÷+−]|[×÷+−]\s*\?/.test(p) ? 3 : p.length > 60 ? 2 : 1; } catch { return 3; } };
      c = c.map((id, i) => ({ id, i, l: long(id) })).sort((a, b) => a.l - b.l || a.i - b.i).map((x) => x.id);
      stepCandidates.set(support, c);
    }
    return c;
  };
  return { stepsOf, target, candidates, targetOf: (qid) => { try { return target(question(qid).competency); } catch { return ""; } }, askable: (id) => !answered(records, id) && !records.unresolved.some((u) => exposureKey(u.questionId) === exposureKey(id)) && withinGrade(records, id) && !quarantined(id) && keyboardOffered(id), independent: independentAttempt, right: rightAnswer };
}

/** return-after-support@1: the problem goes back once more when support work (a lesson or an answer on another question) happened
 * after its last try and bounded-retry@1 allows another try. */
export const returnAfterSupport = (records: LearnerRecords, lastTryAt: string, tries: number) =>
  tries < 1 + RETRY_LIMIT && (records.teaching.some((t) => t.at > lastTryAt) || records.attempts.some((a) => a.at > lastTryAt));

function topicLesson(m: Module, original: string, bug: string, records: LearnerRecords, evidence: readonly string[]): Strategy | undefined {
  return m.strategies.find(s => teachingMatchesMisconception(s, original, bug, m.competency, m.competency, true)
    && scopeAllows(m, s, records) && teachable(m, s, evidence)
    && (internalTopicDemonstration() || contentEligibility(m, s, { competency: m.competency, mode: "supervised-evaluation", misconceptionEvidence: evidence }).independentlyApproved));
}

/** The inverse family has a proven distinct wrong formula when its cross term is nonzero.
 * Match only that literal sequence of tokens. No numerical expression sampling is evidence. */
function topicReading(qid: string, bug: string, response?: string) {
  const ordinary = probeReading(qid, bug, response, true);
  if (ordinary.discriminates || bug !== "cross-product-sign") return ordinary;
  const p = problemOf(qid, true);
  const prediction = p?.bugs.find(b => b.id === bug)?.predict;
  if (p?.family !== "apinvf" || p.type !== "expression" || typeof prediction !== "string") return ordinary;
  const tokens = (s: string) => s.replace(/−/g, "-").match(/\d+|[^\s]/gu)?.join(" ");
  return { discriminates: true, reading: response === undefined ? null : tokens(response) === tokens(prediction) ? "predicted" : "other" };
}

function uniqueTopicBug(attempt: Attempt) {
  const matches = problemOf(attempt.questionId, true)?.bugs.filter(b => {
    const reading = topicReading(attempt.questionId, b.id, attempt.response);
    return reading.discriminates && reading.reading === "predicted";
  });
  return matches?.length === 1 ? matches[0] : undefined;
}

/** Reconstruct the same narrowly bound evidence at selection and at the learner's lesson screen. */
function confirmedTopicEvidence(m: Module, original: string, bug: string, records: LearnerRecords): string[] | null {
  const origin = problemOf(original);
  const first = records.attempts.find(a => a.questionId === original);
  const match = first && uniqueTopicBug(first);
  if (gradeOf(records) !== 10 || !origin || origin.competency !== m.competency || !first || !independentAttempt(first)
      || first.activity === "retention" || rightAnswer(first) || match?.id !== bug || match.evidence
      || (!match.teachInFamily && (match.competency !== m.competency || match.kind !== "conceptual"))) return null;
  const ctx = `topic-check:${original}`;
  const probe = records.attempts.find(a => a.at > first.at && a.context === ctx);
  if (!probe || probe.activity !== "diagnostic" || !independentAttempt(probe) || rightAnswer(probe)
      || problemOf(probe.questionId)?.family !== origin.family || uniqueTopicBug(probe)?.id !== bug
      || records.unresolved.some(u => u.context === ctx && u.at > first.at)) return null;
  const before = { ...records, attempts: records.attempts.filter(a => a.at < probe.at),
    unresolved: records.unresolved.filter(u => u.at < probe.at), pending: records.pending.filter(p => p.at < probe.at),
    teaching: records.teaching.filter(t => t.at < probe.at) };
  return presentedProblems(before, moduleFor).has(problemKeyOf(probe.questionId)) ? null : [bug];
}

/** Confirm the initial answer pattern on another problem before offering instruction. A match
 * chooses what to practise; the ordinary teaching gate still decides which lessons can be shown. */
function ownTopicRecovery(original: string, first: Attempt, records: LearnerRecords): Partial<RecoveryState> | null {
  // This route is evaluated with Class 10 learners. Earlier classes keep their established
  // diagnostic sequence until their own rehearsals have measured it.
  if (gradeOf(records) !== 10) return null;
  const pr = problemOf(original);
  if (!pr || !independentAttempt(first) || first.activity === "retention") return null;
  const bug = uniqueTopicBug(first);
  // Families with contrast requirements keep their existing investigation.
  if (!bug || bug.evidence || (!bug.teachInFamily && (bug.competency !== pr.competency || bug.kind !== "conceptual"))) return null;
  const m = moduleFor(pr.competency);
  if (!m) return null;
  const ctx = `topic-check:${original}`;
  const observations = records.attempts.filter(a => a.at > first.at && a.context === ctx);
  if (records.unresolved.some(u => u.context === ctx && u.at > first.at)) return null;
  const evidence = observations[0];
  const confirmed = evidence && confirmedTopicEvidence(m, original, bug.id, records);
  if (evidence && !confirmed) return null;
  // Check availability before spending a learner question. This predicted ID only
  // screens candidates. Showing one still requires independent confirmation.
  const lesson = topicLesson(m, original, bug.id, records, confirmed ?? [bug.id]);
  if (!lesson || records.teaching.some(t => t.competency === m.competency && t.strategy === lesson.id
      && (!evidence || t.at <= evidence.at))) return null;
  if (evidence && lesson) {
    const taught = records.teaching.find(t => t.at > evidence.at && t.competency === m.competency && t.strategy === lesson.id);
    if (!taught) return { phase: "teach", active: m.competency, established: { topicQuestion: original, kind: bug.kind, id: bug.id, says: NEUTRAL_CLAIM }, reason: "Let’s work through this kind of problem." };
    const checked = observations.filter(a => a.at > taught.at);
    if (checked.some(a => !independentAttempt(a) || !rightAnswer(a))) return null;
    if (new Set(checked.map(a => problemKeyOf(a.questionId))).size >= 2)
      return { phase: "return", active: null, returningFrom: m.competency,
        reason: checked.filter(a => question(a.questionId).type !== "choice" && topicReading(a.questionId, bug.id).discriminates).length >= 2
          ? "Both new questions came out on your own. Back to the original problem."
          : "Back to the problem. This step still needs two fresh checks." };
  }
  const seen = presentedProblems(records, moduleFor);
  const deps = stepDeps(records);
  const scope = lesson.scope && teachingScopeFor(m, lesson);
  const candidates = evidence ? [lesson.check, ...phasePool(pr.family, "check")] : phasePool(pr.family, "check");
  const next = candidates.find(id => {
    if (seen.has(problemKeyOf(id)) || !deps.askable(id)) return false;
    const problem = problemOf(familyOf(id) ?? id);
    return (!scope || (!!problem && scope.accepts(problem))) && topicReading(id, bug.id).discriminates;
  });
  return next ? { phase: "investigate", active: m.competency, question: next, context: ctx,
    reason: evidence ? "Try a fresh question on the same idea on your own." : "Try one more question on this idea before we choose what to practise." } : null;
}

export function observedTableDiagnostic(first: Attempt, records: LearnerRecords, session: string) {
  if (first.activity !== "original" || first.session !== session || !independentAttempt(first) || rightAnswer(first)) return null;
  const diagnostics = moduleFor(MT)?.diagnostics ?? [];
  const latestOriginal = records.attempts.filter(a => a.activity === "original").at(-1);
  if (latestOriginal?.questionId !== first.questionId) return null;
  const a = records.attempts.filter(a => a.session === session && a.at > first.at && diagnostics.includes(a.questionId)
    && a.activity === "diagnostic" && independentAttempt(a) && !rightAnswer(a)).at(-1);
  if (!a || records.attempts.some(b => b.activity === "original" && b.at > first.at && b.at < a.at)
    || (a.context && a.context !== stepCheckContext(first.questionId))) return null;
  // A second table diagnostic sharing a factor must come out right. Otherwise
  // there is still evidence for a broader table difficulty; keep the usual walk.
  const inputs = promptStep(question(a.questionId).prompt, MT)?.inputs ?? [];
  const contrast = records.attempts.some(b => b.session === session && b.at > first.at && b.at !== a.at &&
    b.activity === "diagnostic" && diagnostics.includes(b.questionId) && independentAttempt(b) && rightAnswer(b) &&
    (!b.context || b.context === stepCheckContext(first.questionId)) &&
    promptStep(question(b.questionId).prompt, MT)?.inputs.some(n => inputs.includes(n)));
  if (!contrast) return null;
  const key = isolatedRecallKey(a, question(a.questionId).prompt);
  if (records.attempts.some(b => b.at < a.at && b.session === session && b.questionId === a.questionId)) return null;
  const deps = stepDeps(records);
  if (!key || !keysOf(first.questionId, deps).has(key) || records.teaching.some(t => t.at > first.at && t.at < a.at && t.competency === MT)) return null;
  if (records.attempts.some(b => b.at > a.at && b.activity !== "original" && independentAttempt(b) && rightAnswer(b)
    && keysOf(b.questionId, deps).has(key))) return null;
  return { at: a.at, key };
}

export function recovery(originalQid: string, records: LearnerRecords, evidence: (id: string) => SkillEvidence, now: number, session: string): RecoveryState {
  const q = question(originalQid);
  const tries = records.attempts.filter((a) => a.questionId === originalQid);
  // prereq-after-own@1 with learner-vector@1: with the switch on, the skills this problem builds on are checked most doubtful
  // first (the learner's own answers and what answers on other skills imply), instead of in the graph's order
  const supports = prerequisiteAfterOwn() ? byDoubt(questionSupports(originalQid, records), records) : questionSupports(originalQid, records);
  const base = { original: originalQid, competency: q.competency, supports, question: null, reasoning: null, plan: null, established: null };
  if (!tries.length) return { ...base, phase: "attempt", active: null, reason: "Try the problem." };
  // assisted-first@1: a first answer right with a hint or the worked solution shown is solved with help, never "on your own"
  if (rightAnswer(tries[0])) return independentAttempt(tries[0]) ? { ...base, phase: "solved", active: null, reason: "Solved on your own." } : { ...base, phase: "solved_after_help", active: null, reason: "Solved with help (a hint or the worked solution). That counts as help, not as work on your own." };
  const solvedAt = tries.slice(1).find(rightAnswer);
  if (solvedAt) {
    const previous = tries[tries.indexOf(solvedAt) - 1];
    const lastLesson = records.teaching.filter(t => t.at > previous.at && t.at < solvedAt.at).sort((a,b) => a.at.localeCompare(b.at)).at(-1);
    const laterSupportWork = lastLesson && (records.teaching.some(t => t.at >= solvedAt.at && graph.evidenceTarget(t.competency) === graph.evidenceTarget(lastLesson.competency))
      || records.attempts.some(a => a.at > solvedAt.at && graph.evidenceTarget(a.competency) === graph.evidenceTarget(lastLesson.competency)
        && !a.hints && !a.solution && a.activity !== "guided" && !rightAnswer(a)));
    const verified = lastLesson && !laterSupportWork && solvedAt.activity === "original" && (!solvedAt.context || solvedAt.context === `recovery:${originalQid}`) && !solvedAt.hints && !solvedAt.solution && solvedAt === tries.at(-1)
      && verifiedArithmeticSupport(originalQid, lastLesson.competency, records, previous.at, lastLesson.at, arithmeticDeps(), solvedAt.at)
      ? (() => {
          const earlier = <T extends { at: string }>(xs: T[]) => xs.filter(x => x.at < solvedAt.at);
          const prior = { ...records, attempts: earlier(records.attempts), teaching: earlier(records.teaching),
            pending: earlier(records.pending), unresolved: earlier(records.unresolved), skips: earlier(records.skips) };
          const at = Date.parse(solvedAt.at);
          const route = recovery(originalQid, prior, evidenceFor("repair-replay", prior, at).get, at, solvedAt.session);
          return route.phase === "return" && route.returningFrom === lastLesson.competency ? { repaired: lastLesson.competency } : {};
        })() : {};
    // help = a hint or a shown solution on the retry, or teaching (any skill) between the first try and the retry; a plain second
    // try is not help. Either way a second try is not a first, unaided answer (evidence.ts: assisted), so neither shows the skill.
    const helped = solvedAt.hints > 0 || solvedAt.solution || records.teaching.some((t) => t.at > tries[0].at && t.at <= solvedAt.at) || records.attempts.some((a) => a.activity === "guided" && a.at > tries[0].at && a.at <= solvedAt.at);
    // a plain second try (no lesson, hint or solution between) repaired nothing, so there is nothing to prove
    if (proveRepair() && helped) {
      const p = provingStep(originalQid, records, solvedAt.at);
      if (p.ask) return { ...base, phase: "investigate", active: null, question: p.ask, context: proveContext(originalQid), reason: p.reason };
      if (p.failed) return { ...base, phase: "escalate", active: null, reason: "The problem came out after help, but new questions like it did not come out on your own yet. That is not a failure: go through it with a teacher or parent." };
      if (p.proven) return { ...base, ...verified, phase: "solved_after_help", active: null, reason: "Solved after help, and new questions like it came out on your own. The problem itself still counts as help." };
      if (p.unread) return { ...base, phase: "solved_after_help", active: null, reason: "Solved after help. The new questions to show it on your own could not be read, so nothing more is claimed: it counts as help." };
    }
    return helped
      ? { ...base, ...verified, phase: "solved_after_help", active: null, reason: "Solved after help. That counts as help, not as work on your own." }
      : { ...base, phase: "solved_on_retry", active: null, reason: "Solved on a second try, without help. A second try is practice: it does not count as solving it on your own the first time." };
  }
  // bounded-retry@1 (Milestone 2): the original problem is not sent back again and again. After the first try and RETRY_LIMIT returns, all wrong,
  // recovery stops for a person (escalate -> pause@1); the wrong answers stay recorded, nothing is counted as solved.
  if (tries.length >= 1 + RETRY_LIMIT) return { ...base, phase: "escalate", active: null, reason: "This problem has been tried several times after the extra work, and it is still not coming out. That is not a failure: go through it with a teacher or parent." };
  // branch-parity@1: before the last try (bounded-retry@1 still allows 1 + RETRY_LIMIT), a skill this problem's own steps use (the
  // integer arithmetic inside a factorising step) that nothing checked between the first try and the latest one is checked now
  const lastTry = tries[tries.length - 1];
  const lateChecks = tries.length === RETRY_LIMIT && prerequisiteAfterOwn()
    ? questionSupports(originalQid, records).filter((s) => s.type === "uses" && !!moduleFor(s.id) && !records.attempts.some((a) => a.at > tries[0].at && a.at < lastTry.at && independentAttempt(a) && graph.evidenceTarget(a.competency) === s.id))
    : [];
  // A wrong table fact already answered on its own in this episode is a diagnostic.
  // Return to the application after its lesson; repeating that fact cannot verify repair.
  const observed = observedTableDiagnostic(tries[0], records, session);
  if (observed) {
    const lesson = records.teaching.filter(t => t.competency === MT && t.at > observed.at && t.session === session).at(-1);
    if (lesson && lesson.at > lastTry.at)
      return { ...base, phase: "return", active: null, returningFrom: MT, reason: "Back to the problem. This step still needs two fresh checks." };
    if (!lesson || lastTry.response === tries[0].response) {
      const est: Established = { kind: "recall", id: STEP_CHECK + observed.key, since: observed.at, says: "A multiplication fact used in this problem came out wrong on its own." };
      const ms = moduleState(MT, records, evidence(MT), now, session, est);
      if (ms.phase === "chapter") return { ...base, phase: "support", active: MT, established: est, reason: est.says };
    }
  }
  // skill-units@1: a wrong delayed-check answer on a skill taught here goes back to that skill, not to what it builds on: its module
  // asks a fresh question on it alone (moduleStep, failed delayed check) until one is right
  // recovery-scope@1: when the initial teaching used an unscoped (prerequisite) strategy, the unit's own taughtAt is null even though
  // the module was taught. If a unit accepts the failed question and the module has any teaching record, the unit was implicitly
  // covered — route to same-skill recovery, not prerequisite support.
  if (tries[0].activity === "retention") {
    const m = moduleFor(q.competency);
    const u = m ? unitsOf(m, records).find((x) => x.taughtAt && x.unit.accepts(originalQid)) : undefined;
    // recovery-scope@1: fall back to a unit that accepts the question when the module was taught (any strategy) but the unit's own
    // taughtAt is null because the teaching used an unscoped prerequisite strategy (e.g. check_what_it_uses)
    const uFallback = !u && m ? (() => {
      const accepting = unitOfQuestion(m, originalQid);
      if (!accepting) return undefined;
      const moduleTaught = records.teaching.some((t) => t.competency === q.competency);
      return moduleTaught ? { unit: accepting, taughtAt: records.teaching.filter((t) => t.competency === q.competency).at(-1)!.at } : undefined;
    })() : undefined;
    const matched = u ?? uFallback;
    if (matched && !records.attempts.some((a) => a.at > tries[0].at && a.activity !== "retention" && independentAttempt(a) && rightAnswer(a) && matched.unit.accepts(a.questionId)))
      return { ...base, phase: "teach", active: q.competency, reason: "The delayed check on this skill did not come out. Back to this skill first: a fresh question on it on your own." };
  }
  // step-first@1: a firm cap on one recovery: QUESTION_CAP questions in this sitting since the first try (answered or unreadable;
  // per sitting, as deep recovery's own sitting budget is)
  const sitting = records.attempts.filter((a) => a.at > tries[0].at && a.session === session && a.questionId !== originalQid);
  const askedSince = sitting.length + (sitting.length ? records.unresolved.filter((u) => u.at >= sitting[0].at).length : 0);
  // past it the search for a gap stops (no more supports, probes or diagnosis); what is left is what follows "no gap found": the
  // problem once more, then its own skill taught (own-skill teaching below), then a person (bounded-retry@1)
  const capped = stepFirstOn() && askedSince >= QUESTION_CAP;
  // own-skill teaching (Milestone 2 closure, decision C): when the skills this problem builds on show no gap and the problem is still wrong after a
  // return, the problem's OWN skill is taught once (its module chooses the explanation through the teaching-eligibility gate and ends with an
  // independent check), then the problem is tried once more. Taught already since the first try, or nothing eligible to teach: escalate.
  const ownTarget = graph.evidenceTarget(q.competency);
  const ownTaught = records.teaching.some((t) => graph.evidenceTarget(t.competency) === ownTarget && t.at > tries[0].at);
  const shown = (id: string) => ["independent", "transfer", "verified"].includes(evidence(id).status);
  const resolved = (id: string, est?: Established | null) => {
    const ms0 = moduleState(id, records, evidence(id), now, session, est);
    // handover@1: a skill waiting for re-entry is handled in its own module, never inside another problem's recovery
    const ms = ms0.phase === "reentry" ? { ...ms0, phase: "pause" as const, question: null } : ms0;
    return { ms, done: shown(id) || ms.phase === "done" };
  };

  // no gap found in the skills this builds on (or the search was capped, step-first@1)
  // right-run@1: the problem's own skill explained without its module's starting-point questions (an established finding ends the
  // module's diagnosis): the skills below came out right and the problem itself is the evidence
  const OWN_NOW: Established = { kind: "procedural", says: "The skills this problem builds on came out right on your own, so here is this skill itself." };
  const OWN_TWICE: Established = { kind: "procedural", says: "This problem came out wrong twice, and nothing was found in the skills it builds on, so here is this skill itself." };
  // like-first@1: the own skill is explained at once only after an answer alone on ANOTHER question of that skill has also come
  // out wrong since the first try (one wrong answer on the problem can be a slip). None yet: one fresh question like the problem
  // (same family, same steps on this skill, same way of answering) is asked alone first; right: the explanation is not forced.
  const ownAlone = records.attempts.filter((a) => a.at > tries[0].at && a.questionId !== originalQid && independentAttempt(a) && graph.evidenceTarget(a.competency) === ownTarget);
  const likeOriginal = (id: string) => {
    const b0 = originalQid.replace(/:(mc|w)$/, ""), b = id.replace(/:(mc|w)$/, "");
    return b !== b0 && !!problemOf(b0) && problemOf(b)?.family === problemOf(b0)?.family && stepSignatures(b, ownTarget).join("|") === stepSignatures(b0, ownTarget).join("|");
  };
  const ownNow = (est: Established, reasoning: Reasoning | null, plan: RecoveryState["plan"], reason: string): RecoveryState | null => {
    if (!ownEligible()) return null;
    if (!ownAlone.some((a) => !rightAnswer(a))) {
      if (ownAlone.some((a) => likeOriginal(a.questionId))) return null;
      const sd = stepDeps(records);
      const like = sd.candidates(ownTarget).find((id) => likeOriginal(id) && sd.askable(id) && !id.endsWith(":mc") && question(id).type === q.type && question(id).competency === q.competency);
      if (like) return { ...base, reasoning, plan, established: { ...est, confirm: like }, phase: "teach", active: ownTarget, reason: "First one more question like this problem, on your own." };
    }
    return resolved(ownTarget, est).ms.phase === "chapter" ? { ...base, reasoning, plan, established: est, phase: "teach", active: ownTarget, reason } : null;
  };
  const ownEligible = () => { const m = moduleFor(ownTarget); return !!m && m.strategies.some((st) => teachable(m, st, establishedIds(ownTarget, records))); };
  // after the own skill's explanation: the module's own guided practice and independent check, then the problem once more
  const afterOwn = (reasoning: Reasoning | null, plan: RecoveryState["plan"], est: Established | null = null): RecoveryState => {
    // the module's question alone after the explanation can also come as `verify` (a fact or step retried alone): it is asked
    // once, like the check, so "after the explanation and a question on your own" is true before the problem comes back
    const lessonAt = records.teaching.filter((t) => graph.evidenceTarget(t.competency) === ownTarget).at(-1)!.at;
    const aloneSince = records.attempts.some((a) => a.at > lessonAt && a.questionId !== originalQid && independentAttempt(a) && graph.evidenceTarget(a.competency) === ownTarget);
    // the finding that brought the explanation holds until its first answer alone; after that the module decides as before
    const r = resolved(ownTarget, aloneSince ? null : est);
    // first-step-only@1: an explanation given at once (right-run@1, twice-wrong-teach@1) is an earlier first step, never a
    // shorter way to a person. When an answer alone after it is wrong, the module goes on with everything it would have done
    // without the shortcut (its starting-point questions, practice together, further explanations) before the last return.
    // Once the problem (this one or an earlier one) has come back after the own skill's first explanation since this problem's
    // first try, that explanation and its continuation were the own-skill teaching cycle: from then on the module is followed
    // exactly as without the shortcut (no second cycle on a later problem: policies C, one own-skill teaching cycle).
    const firstOwnLesson = records.teaching.find((t) => graph.evidenceTarget(t.competency) === ownTarget && t.at > tries[0].at);
    const cycleUsed = !firstOwnLesson || records.attempts.some((a) => a.activity === "original" && a.at > firstOwnLesson.at);
    const direct = !!est && !cycleUsed && records.attempts.some((a) => a.at > lessonAt && a.questionId !== originalQid && independentAttempt(a) && !rightAnswer(a) && graph.evidenceTarget(a.competency) === ownTarget);
    if (direct && !r.done && r.ms.phase !== "pause" && (r.ms.phase === "chapter" || r.ms.question)) return { ...base, reasoning, plan, phase: "teach", active: ownTarget, reason: r.ms.reason };
    if (r.ms.phase === "chapter" || ((r.ms.phase === "guided" || r.ms.phase === "check" || (r.ms.phase === "verify" && !aloneSince)) && r.ms.question)) return { ...base, reasoning, plan, established: aloneSince ? null : est, phase: "teach", active: ownTarget, reason: r.ms.reason };
    return { ...base, reasoning, plan, phase: "return", active: null, reason: "Back to the original problem, after the explanation and a question on your own." };
  };
  const noGap = (reasoning: Reasoning | null, plan: RecoveryState["plan"]): RecoveryState => {
    // no gap found in the skills this builds on
    if (tries.length >= 2) {
      // (the RETRY_LIMIT rule above escalates if the try after the explanation is wrong)
      // twice-wrong-teach@1: the problem has come out wrong twice on the learner's own and nothing was found below it: the two
      // tries are the evidence, so the own skill's module explains at once instead of asking its starting-point questions first
      // (up to six more questions that a mistake in one kind of problem often does not show in)
      const twice = rightRunOn() ? OWN_TWICE : null;
      if (ownTaught) return afterOwn(reasoning, plan, twice);
      if (!ownEligible()) return { ...base, reasoning, plan, phase: "escalate", active: null, reason: "No gap was found in the skills this problem builds on, and there is no checked explanation of this skill to offer here. Go through it with a teacher or parent." };
      const now = twice && ownNow(twice, reasoning, plan, "No gap was found in the skills this problem builds on. Here is this skill itself: an explanation, then a question on your own.");
      if (now) return now;
      const r = resolved(ownTarget);
      if (r.ms.phase === "chapter" || r.ms.question) return { ...base, reasoning, plan, phase: "teach", active: ownTarget, reason: "No gap was found in the skills this problem builds on. Here is this skill itself: an explanation, then a question on your own." };
      return { ...base, reasoning, plan, phase: "escalate", active: null, reason: "No gap was found in the skills this problem builds on, and this skill's own module has nothing more to teach here. Go through it with a teacher or parent." };
    }
    return { ...base, reasoning, plan, phase: "return", active: null, reason: plan?.kind === "unsure" ? `${plan.why} Try the problem again, or ask a teacher to look at your working.` : "Back to the original problem." };
  };
  if (capped) return noGap(null, null);
  // return-after-support@1: the problem went back after a support's explanations were used up (worked on between the two tries
  // before, and nothing on it since), and it is still wrong: stop for a person on that support, as before the return
  if (tries.length >= 2) {
    const prev = tries[tries.length - 2].at;
    const worked = (id: string, from: string, to?: string) => records.teaching.some((t) => graph.evidenceTarget(t.competency) === graph.evidenceTarget(id) && t.at > from && (!to || t.at < to)) || records.attempts.some((a) => graph.evidenceTarget(a.competency) === graph.evidenceTarget(id) && a.at > from && (!to || a.at < to));
    for (const s0 of supports) {
      if (!s0.assessable || shown(s0.id) || !worked(s0.id, prev, lastTry.at) || worked(s0.id, lastTry.at)) continue;
      const r = resolved(s0.id);
      if (r.ms.phase === "pause") return { ...base, phase: "escalate", active: s0.id, ...(r.ms.handover ? { handover: r.ms.handover } : {}), reason: `${graph.get(s0.id).name}: different explanations have not clicked yet, and the problem is still not coming out. Ask a teacher or parent.` };
    }
  }
  // the late check (branch-parity@1, above): shown skills by their exact step, others through their module, then one more try
  if (lateChecks.length) {
    for (const s0 of lateChecks) {
      if (shown(s0.id)) {
        const chk = stepCheck(originalQid, s0.id, records, tries[0].at, stepDeps(records));
        if (!chk) continue;
        const name = graph.get(s0.id).name;
        if ("question" in chk) return { ...base, phase: "investigate", active: s0.id, question: chk.question, context: stepCheckContext(originalQid), reason: `Before stopping: this problem uses a step from ${name.toLowerCase()}. One quick question on that step, on your own.` };
        const est: Established = { kind: "procedural", says: `A step this problem uses (${name.toLowerCase()}) came out wrong on its own.`, id: `${STEP_CHECK}${chk.key}`, since: chk.since };
        const ms = moduleState(s0.id, records, evidence(s0.id), now, session, est);
        if (ms.phase === "chapter") return { ...base, established: est, phase: "support", active: s0.id, reason: `${est.says} We go over it, then the problem once more.` };
        continue;
      }
      const r = resolved(s0.id);
      if (!r.done && r.ms.phase !== "pause") return { ...base, phase: "support", active: s0.id, reason: `Before stopping: this problem uses ${graph.get(s0.id).name.toLowerCase()}, which has not been checked yet. We check it, then the problem once more.` };
    }
    const taughtLate = records.teaching.some((t) => t.at > lastTry.at && lateChecks.some((s0) => graph.evidenceTarget(t.competency) === s0.id));
    if (taughtLate) return { ...base, phase: "return", active: null, reason: "Back to the problem for its last try, after the skill it uses." };
  }

  // 1. a supported problem: investigate the wrong answer, then act on what was established
  const fam = familyOf(originalQid);
  let reasoning: Reasoning | null = null;
  let plan: RecoveryState["plan"] = null;
  let ownPaused: RecoveryState | null = null;
  let diagPaused: { stop: RecoveryState; competency: string } | null = null;
  // below-before-repeat@1: once the problem's own skill has had one explanation since the first try and an answer alone on it
  // (the check, or the problem itself) is still wrong, its next explanation waits while the skills this problem builds on directly
  // get one look each: the problem's own calculations (step-first@1, before the first return), then one question alone on each
  // direct support not looked at since the first try (as one-look-below@1: one right and none wrong passes it over). A wrong
  // answer there is followed up by the supports walk exactly as it is after the last explanation (taught, deeper-support@1, a
  // person when its explanations are used up); all fine: the own skill's next explanation, as before. Why: a second and third
  // explanation of the own skill cannot help a learner whose slip is in a skill underneath, and cost six questions or more.
  let ownRepeat: RecoveryState | null = null;
  const ownLessonAt = ownTaught ? records.teaching.filter((t) => graph.evidenceTarget(t.competency) === ownTarget).at(-1)!.at : null;
  const stillWrong = !!ownLessonAt && prerequisiteAfterOwn() && records.attempts.some((a) => a.at > ownLessonAt && independentAttempt(a) && !rightAnswer(a) && graph.evidenceTarget(a.competency) === ownTarget);
  // while it waits, a direct support whose exact calculation this problem performs is looked at on that calculation (step-check@1)
  const byStep = (s0: { id: string; type?: string }) => shown(s0.id) || (!!ownRepeat && s0.type === "uses" && (() => { const sd = stepDeps(records); return sd.stepsOf(originalQid.replace(/:(mc|w)$/, "")).some((x) => (x.uses ?? sd.target(x.competency)) === s0.id && !!opKey({ ...x, competency: s0.id })); })());
  const lookedFine = (id: string) => { const since = records.attempts.filter((a) => graph.evidenceTarget(a.competency) === graph.evidenceTarget(id) && a.at > tries[0].at && independentAttempt(a)); return since.length > 0 && since.every(rightAnswer); };
  const topic = fam && tries.length === 1 ? ownTopicRecovery(originalQid, tries[0], records) : null;
  if (topic) return { ...base, phase: "investigate", active: null, reason: "", ...topic };
  function arithmeticDeps() {
    const sd = stepDeps(records);
    const taught = taughtBefore(records, graph.evidenceTarget(q.competency), (id) => graph.byId.has(id) && !!moduleFor(id));
    const original = q.type === "choice" ? problemOf(originalQid) : null;
    const choiceCarry = !!original?.options && !!carryProbe(original.answer, tries[0].response, original.steps, taught, original.options);
    return { ...sd, choiceCarry,
      choice: (id: string) => question(id).type === "choice",
      detects: (a: Attempt, id: string) => {
        const bug = uniqueTopicBug(a);
        return !!bug && familyOf(a.questionId) === familyOf(id) && topicReading(id, bug.id).discriminates;
      },
      lessonExamples: (lesson: LearnerRecords["teaching"][number]) => {
        const module = moduleFor(lesson.competency);
        const strategy = module?.strategies.find(s => s.id === lesson.strategy);
        return [strategy?.guided, ...[...(module?.chapter ?? []), ...(strategy?.screens ?? [])].map(s => s.instance)].filter((id): id is string => !!id);
      },
      prompt: (id: string) => { try { return question(id).prompt; } catch { return ""; } }, taught };
  }
  function arithmeticRecovery(matchedOnly: boolean): RecoveryState | null {
    if (!stepFirstOn() || tries.length !== 1 || tries[0].activity === "retention") return null;
    const deps = arithmeticDeps();
    const original = problemOf(originalQid);
    const steps = original?.steps ?? [];
    const sign = original && signProbeKey(original.answer, tries[0].response, steps, deps.taught, original.type);
    // A count of zero roots, for example, can follow from either a dropped product
    // sign or subtracting a negative incorrectly. Let the existing subtraction
    // diagnostic distinguish them before nominating the product.
    const competingSubtraction = !!sign && original?.bugs.some(b => b.competency === IA && String(b.predict) === tries[0].response);
    if (competingSubtraction) {
      const subtractionKeys = new Set(steps.filter(s => s.op === "subtract" && Number(s.inputs[1]) < 0)
        .map(s => opKey({ ...s, competency: IA })));
      const cleared = records.attempts.some(a => {
        if (a.at <= tries[0].at || deps.targetOf(a.questionId) !== IA || !deps.independent(a) || !deps.right(a)) return false;
        const step = promptStep(deps.prompt(a.questionId), IA);
        return step !== null && subtractionKeys.has(opKey(step));
      });
      if (!cleared) return null;
    }
    const preferred = original && (sign ? (gapCandidates(steps, deps.taught).find(c => c.key === sign) ?? { skill: IM, key: sign, size: 1, whole: false }) : carryProbe(original.answer, tries[0].response, steps, deps.taught, original.options));
    if (matchedOnly && !preferred) return null;
    const sf = stepFirst(originalQid, records, tries[0].at, deps, preferred ?? undefined, matchedOnly);
    if (sf) {
      const skill = "ask" in sf ? sf.skill : "teach" in sf ? sf.teach : "back" in sf ? sf.back : sf.stop;
      const name = graph.get(skill).name;
      if ("ask" in sf && sf.stage === "probe" && competingSubtraction)
        return { ...base, reasoning, plan, phase: "support", active: skill,
          established: { kind: "procedural", id: `${STEP_CHECK}${sf.key}`, says: NEUTRAL_CLAIM, confirm: sf.ask },
          reason: "The subtraction came out right. Check the sign of the product on its own." };
      if ("ask" in sf) return { ...base, reasoning, plan, phase: "investigate", active: skill, question: sf.ask, context: stepCheckContext(originalQid), reason: sf.stage === "probe" ? `This problem uses a step from ${name.toLowerCase()}. One quick question on that step, on your own.` : `After the explanation: a fresh question on that step, on your own.` };
      if ("back" in sf && (!sf.verified || !verifiedArithmeticSupport(originalQid, skill, records, tries[0].at,
          records.teaching.filter(t => graph.evidenceTarget(t.competency) === skill).at(-1)!.at, deps))) return { ...base, reasoning, plan, phase: "return", active: null, ...(sf.verified ? { returningFrom: skill } : {}), reason: "Back to the problem. This step still needs two fresh checks." };
      if ("back" in sf) return { ...base, reasoning, plan, phase: "return", active: null, returningFrom: skill, reason: `${name} came out on your own after the explanation. Back to the original problem.` };
      const est: Established = { kind: "procedural", says: `A step this problem uses (${name.toLowerCase()}) came out wrong on its own.`, id: `${STEP_CHECK}${sf.key}`, ...("teach" in sf ? { since: sf.since } : {}) };
      if ("teach" in sf) {
        const ms = moduleState(skill, records, evidence(skill), now, session, est);
        if (ms.phase === "chapter") return { ...base, reasoning, plan, established: est, phase: "support", active: skill, reason: `${est.says} We go over it first, then come back to the problem.` };
        return { ...base, reasoning, plan, established: est, phase: "escalate", active: skill, ...(ms.handover ? { handover: ms.handover } : {}), reason: `${name}: different explanations have not clicked yet. Ask a teacher or parent; you can still try the problem again.` };
      }
      return { ...base, reasoning, plan, established: est, phase: "escalate", active: skill, reason: `${name}: different explanations have not clicked yet. Ask a teacher or parent; you can still try the problem again.` };
    }
    return null;
  }
  if (fam) {
    reasoning = investigation(originalQid, records).reasoning;
    // A marked follow-up cannot be fresh evidence a second time. Give an unreadable submission the same bounded retry
    // as a module question, then stop this investigation without counting either submission as correct or incorrect.
    // Falling into unrelated lesson routing here would treat unreadable working as a reason to teach.
    const next = reasoning?.next;
    if (reasoning?.status === "need_more" && next && !records.attempts.some((a) => exposureKey(a.questionId) === exposureKey(next))) {
      // Keep the retry budget on this investigation across sessions, not on unrelated work that used the same question.
      const ctx = investigateContext(originalQid);
      const unread = records.unresolved.filter((u) => u.context === ctx && u.at > tries[0].at &&
        exposureKey(u.questionId) === exposureKey(next)).length;
      if (unread >= UNREADABLE_LIMIT)
        return { ...base, reasoning: { ...reasoning, status: "uncertain", next: null }, phase: "escalate", active: null,
          reason: "I couldn't read either answer to the follow-up. Neither answer was marked. Go through this problem with a teacher or parent." };
      return { ...base, reasoning, phase: "investigate", active: null, question: next, reason: "One more question to help work out what happened. Like every answer you give on your own, it is part of your record and helps OpenPath choose what comes next." };
    }
    const matched = arithmeticRecovery(true);
    if (matched) return matched;
    if (reasoning) plan = nextFromReasoning(reasoning, q.competency);
    if (plan && plan.kind !== "unsure" && plan.competency) {
      const best = reasoning!.best!;
      const est0: Established | null = best.kind === "secure" || best.kind === "unexplained" ? null : { kind: best.kind, says: claimWording(originalQid, best.id, best.says), id: best.id };
      // confirm-step@1: a finding on a skill this problem builds on that names no cause (claimWording: no contrast backs it, so
      // another skill's slip fits the same answers) is not taught before that skill's own step in this problem is seen on its own
      // once since the first try: the module asks a fresh question on that step first (step-check@1 picks it)
      const sd = est0 && plan.kind === "support" && est0.says === NEUTRAL_CLAIM ? stepDeps(records) : null;
      const chk = sd ? stepCheck(originalQid, plan.competency, records, tries[0].at, sd) : null;
      const key = chk && "question" in chk ? chk.key : null;
      // confirm-step@2: the confirm comes only before the finding is taught. Once this skill's lesson has been given since the
      // first try, a step not yet seen is a different step (−13 × (−9) after a failed −13 × 7) and cannot show the slip that
      // was found, so the lesson's own check decides, as for every finding
      const taughtSince = sd ? records.teaching.some((t) => t.competency === plan!.competency && t.at > tries[0].at) : false;
      const unseen = !!key && !taughtSince && !records.attempts.some((a) => a.at > tries[0].at && sd!.targetOf(a.questionId) === plan!.competency && independentAttempt(a) && keysOf(a.questionId, sd!).has(key));
      // typed, like every step check on its own (a choice could be picked without doing the step)
      const confirm = unseen ? sd!.candidates(plan.competency).find((id) => keysOf(id, sd!).has(key!) && sd!.askable(id) && !id.endsWith(":mc") && question(id).type !== "choice") : undefined;
      const est: Established | null = est0 && confirm ? { ...est0, confirm } : est0;
      if (plan.kind === "practise") return { ...base, reasoning, plan, phase: "return", active: null, reason: `${plan.why} Try the problem again.` };
      if (moduleFor(plan.competency)) {
        const r = resolved(plan.competency, est);
        if (!r.done) {
          const stop: RecoveryState = { ...base, reasoning, plan, established: est, phase: "escalate", active: plan.competency, ...(r.ms.handover ? { handover: r.ms.handover } : {}), reason: `${graph.get(plan.competency).name}: different explanations have not clicked yet. Ask a teacher or parent.` };
          // prereq-after-own@1: the problem's own skill has had every explanation: look at what it builds on before stopping
          if (r.ms.phase === "pause" && prerequisiteAfterOwn() && graph.evidenceTarget(plan.competency) === ownTarget) ownPaused = stop;
          // branch-parity@1: a prerequisite reached by the diagnosis whose explanations are used up goes through step 2 first
          // (deeper-support@1 below it), exactly as when the supports walk reaches it; nothing open there: stop, as before
          else if (r.ms.phase === "pause" && prerequisiteAfterOwn()) diagPaused = { stop, competency: plan.competency };
          else if (r.ms.phase === "pause") return stop;
          else {
            const next: RecoveryState = { ...base, reasoning, plan, established: est, phase: plan.kind === "teach" ? "teach" : "support", active: plan.competency, reason: plan.why };
            // below-before-repeat@1: the own skill's next explanation is kept back until the skills below have had their look
            if (stillWrong && r.ms.phase === "chapter" && graph.evidenceTarget(plan.competency) === ownTarget) ownRepeat = next;
            else return next;
          }
        }
        // Once prerequisite support is resolved, a failed return still owes the original skill's
        // teaching cycle below. A newly readable answer format must not bypass that recovery.
        if (!ownRepeat && !ownPaused && !diagPaused && (tries.length < 2 || graph.evidenceTarget(plan.competency) === ownTarget))
          return { ...base, reasoning, plan, phase: "return", active: null, reason: "Back to the original problem." };
      } else {
        // no module for it: the worked steps are the teaching, then back to the problem
        return { ...base, reasoning, plan, phase: "return", active: null, reason: `${plan.why} Look at the worked steps, then try again.` };
      }
    }
  }
  // step-first@1: after the first wrong try, when the diagnosis named nothing to act on, the exact calculations this problem's
  // steps perform, one probe each, before the search along the relations
  const arithmetic = arithmeticRecovery(false);
  if (arithmetic) return arithmetic;
  // right-run@1: the search below the problem narrows once RIGHT_RUN questions on the skills it builds on have been answered right
  // alone since the first try and none wrong (the problem's own calculations, step-first@1, are all asked first): only the skills
  // the problem's own working uses are still looked at; the wider relations (what those skills rest on, related skills) wait.
  // Nothing wrong there either: the problem's own skill is explained at once (no second try first: bounded-retry@1 keeps both
  // returns for after an explanation), with its guided practice and its check alone, and the problem comes back. Still wrong
  // there: the walk below goes on through every remaining support exactly as before. Why: a learner whose mistake is in the
  // problem's own skill answered ten to thirty questions on other skills, all right, before that skill was explained.
  const below = records.attempts.filter((a) => a.at > tries[0].at && a.questionId !== originalQid && independentAttempt(a) && graph.evidenceTarget(a.competency) !== ownTarget);
  const ownLessonSince = records.teaching.filter((t) => graph.evidenceTarget(t.competency) === ownTarget && t.at > lastTry.at).at(-1);
  const rightRun = rightRunOn() && !ownPaused && !diagPaused && !ownRepeat && (!plan || plan.kind === "unsure") && tries[0].activity !== "retention"
    && below.length >= RIGHT_RUN && below.every(rightAnswer);
  // the own skill explained on this rule, its check alone not failed: its practice and check, then the problem (no wider search first)
  const ownCycle = rightRun && !!ownLessonSince && !records.attempts.some((a) => a.at > ownLessonSince.at && independentAttempt(a) && !rightAnswer(a));
  const narrowed = rightRun && (!ownTaught || ownCycle);
  const ownFirst = (): RecoveryState | null => {
    if (!narrowed) return null;
    if (ownCycle) return afterOwn(reasoning, plan, OWN_NOW);
    const now = ownNow(OWN_NOW, reasoning, plan, "The skills this problem builds on came out right. Here is this skill itself: an explanation, then a question on your own.");
    // the question like the problem came out right (or nothing to explain): the search goes on as before
    return now;
  };
  // 2. not a supported problem, or the diagnosis is unsure: check supporting skills along the relations
  const walkList: RecoveryState["supports"] = diagPaused ? [{ id: diagPaused.competency, type: "uses", depth: 1, via: null, assessable: true }, ...supports.filter((x) => x.id !== diagPaused!.competency)] : supports;
  // return-after-repair@1 (extends return-after-support@1; the walk's counterpart of step 1's "Back to the original problem" once the
  // diagnosed skill is resolved): a support that got a lesson since the problem's only try, and has since been answered right on
  // the learner's own with nothing left open on it (shown: no step of this problem still to check, step-check@1; otherwise its
  // module is done), is the gap found and repaired: back to the problem now, before the other supports are looked at. Only for the
  // FIRST return: when the problem is still wrong after it, the walk goes through every remaining support exactly as before, and
  // the last try (bounded-retry@1) is still kept for after the own-skill lesson. A right answer there is proved by new questions
  // (prove-repair@1) and counts as "solved after help", as on every return after a lesson.
  if (tries.length === 1) {
    for (const s0 of walkList) {
      if (!s0.assessable) continue;
      const id = graph.evidenceTarget(s0.id);
      const lessonAt = records.teaching.filter((t) => graph.evidenceTarget(t.competency) === id && t.at > lastTry.at).map((t) => t.at).sort().at(-1);
      if (!lessonAt) continue;
      if (!records.attempts.some((a) => a.at > lessonAt && graph.evidenceTarget(a.competency) === id && independentAttempt(a) && rightAnswer(a))) continue;
      const open = byStep(s0) ? stepCheck(originalQid, s0.id, records, tries[0].at, stepDeps(records)) !== null : !resolved(s0.id).done;
      if (!open && !verifiedArithmeticSupport(originalQid, s0.id, records, tries[0].at, lessonAt, arithmeticDeps()))
        return { ...base, reasoning, plan, phase: "return", active: null, returningFrom: s0.id, reason: "Back to the problem. This step still needs two fresh checks." };
      if (!open) return { ...base, reasoning, plan, phase: "return", active: null, returningFrom: s0.id, reason: `${graph.get(s0.id).name} came out on your own after the explanation. Back to the original problem.` };
    }
  }
  let widened = false;
  for (const s0 of walkList) {
    if (!s0.assessable) continue;
    // right-run@1: past the skills the problem's own working uses, the own skill comes before the wider relations
    if (narrowed && !widened && s0.type !== "uses") { const own = ownFirst(); if (own) return own; widened = true; }
    // below-before-repeat@1: before the own skill's next explanation only direct supports are looked at, one right answer each
    if (ownRepeat && (lookedFine(s0.id) || !(s0.type === "uses" || s0.depth <= 1))) continue;
    if (byStep(s0)) {
      // step-check@1: shown on the whole is not enough when this problem's own step on that skill has not been seen right alone
      const chk = stepCheck(originalQid, s0.id, records, tries[0].at, stepDeps(records));
      if (!chk) continue;
      const name = graph.get(s0.id).name;
      // below-before-repeat@1: with the own skill's explanation already failed, one wrong answer alone on the step (none taught
      // since) is the gap, as a wrong probe is in step-first@1; the fresh question it would have spent is kept for the check
      const sd = ownRepeat && !shown(s0.id) && "question" in chk ? stepDeps(records) : null;
      const missed = sd ? records.attempts.filter((a) => a.at > tries[0].at && a.questionId !== originalQid && independentAttempt(a) && !rightAnswer(a) && sd.targetOf(a.questionId) === s0.id && keysOf(a.questionId, sd).has(chk.key)) : [];
      const oneWrong = missed.length > 0 && !records.teaching.some((t) => graph.evidenceTarget(t.competency) === s0.id && t.at > missed.at(-1)!.at);
      if ("question" in chk && !oneWrong) return { ...base, reasoning, plan, phase: "investigate", active: s0.id, question: chk.question, context: stepCheckContext(originalQid), reason: `This problem uses a step from ${name.toLowerCase()}. One quick question on that step, on your own.` };
      const est: Established = { kind: s0.id === "MATH.number.multiplication-tables" ? "recall" : "procedural", says: `A step this problem uses (${name.toLowerCase()}) came out wrong on its own.`, id: `${STEP_CHECK}${chk.key}`, since: "since" in chk ? chk.since : missed[0].at };
      const ms = moduleState(s0.id, records, evidence(s0.id), now, session, est);
      if (ms.phase === "chapter") return { ...base, reasoning, plan, established: est, phase: "support", active: s0.id, reason: `${est.says} We go over it first, then come back to the problem.` };
      return { ...base, reasoning, plan, established: est, phase: "escalate", active: s0.id, ...(ms.handover ? { handover: ms.handover } : {}), reason: `${name}: different explanations have not clicked yet. Ask a teacher or parent; you can still try the problem again.` };
    }
    let s = s0, r = resolved(s0.id);
    if (r.done) continue;
    // deeper-support@1: a support at the bottom of the walk that she is FAILING (two or more wrong answers on her own since this
    // problem's first try) is not taught yet when what it builds on is not shown either: up to DEEPER_LEVELS more levels down,
    // the first such skill with its own module is checked and taught first. Only below a failing skill, so a learner whose
    // supports are fine is never sent further down than before.
    const visited = new Set([s0.id, q.competency, ownTarget]);
    for (let level = 0; level < DEEPER_LEVELS + RECOVERY_DEPTH; level++) {
      const wrong = records.attempts.filter((a) => graph.evidenceTarget(a.competency) === graph.evidenceTarget(s.id) && a.at > tries[0].at && independentAttempt(a) && !rightAnswer(a)).length;
      if (wrong < 2) break;
      // one-look-below@1: below a failing support, one question answered right on her own (and none wrong) since this problem's
      // first try is enough to pass over a skill it builds on. The two wrong answers on the support are the gap showing; a
      // second question on each skill below it, all answered right, only delays its lesson. A wrong answer there is followed up
      // exactly as before, so a learner whose gap is further down is still taken down to it.
      const fineBelow = (id: string) => { const since = records.attempts.filter((a) => graph.evidenceTarget(a.competency) === graph.evidenceTarget(id) && a.at > tries[0].at && independentAttempt(a)); return since.length > 0 && since.every(rightAnswer); };
      const child = walkSupports(s.id, 1).find((c) => !visited.has(c.id) && !!moduleFor(c.id) && !shown(c.id) && !resolved(c.id).done && !fineBelow(c.id));
      if (!child || s.depth + 1 > RECOVERY_DEPTH + DEEPER_LEVELS) break;
      visited.add(child.id);
      s = { ...child, depth: s.depth + 1, via: s.id, assessable: true }; r = resolved(child.id);
    }
    // return-after-support@1: the support's explanations are used up, but work on it has been done since the problem's last try and
    // bounded-retry@1 still allows another try: back to the problem first (a right answer there is then proved by new questions,
    // prove-repair@1), and stop for a person only when it is still wrong
    if (r.ms.phase === "pause" && returnAfterSupport(records, lastTry.at, tries.length)) return { ...base, reasoning, plan, phase: "return", active: null, reason: `${graph.get(s.id).name}: different explanations have not clicked yet. Before stopping, back to the original problem once more.` };
    if (r.ms.phase === "pause") return { ...base, reasoning, plan, phase: "escalate", active: s.id, ...(r.ms.handover ? { handover: r.ms.handover } : {}), reason: `${graph.get(s.id).name}: different explanations have not clicked yet. Ask a teacher or parent; you can still try the problem again.` };
    return { ...base, reasoning, plan, phase: "support", active: s.id, reason: `${plan?.kind === "unsure" ? `${plan.why} ` : ""}${s.type === "uses" ? `This problem uses a skill that is not shown yet: ${graph.get(s.id).name}.` : s.type === "mandatory" ? `This problem rests on a skill that is not shown yet: ${graph.get(s.id).name}.` : `A related skill that is not shown yet may help: ${graph.get(s.id).name}.`} We check it first, then come back to the problem.` };
  }
  if (narrowed && !widened) { const own = ownFirst(); if (own) return own; }
  // prereq-after-own@1: nothing below it is open either: stop for a person, as before
  if (ownPaused) return ownPaused;
  if (diagPaused) return diagPaused.stop;
  // below-before-repeat@1: nothing wrong was found directly below: the own skill's next explanation
  if (ownRepeat) return ownRepeat;
  return noGap(reasoning, plan);
}

export const daysUntil = (iso: string | null, now: number) => (iso ? Math.ceil((Date.parse(iso) - now) / DAY) : null);
