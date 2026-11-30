import { qualifiedFollowup } from "./method-alignment";
/**
 * Learner evidence through the shared engine. Every attempt becomes an event of the shared english-core ledger (the
 * same one mathematics already uses), with the same semantics:
 *   guided answers and any later attempt at a question   assisted_response (recorded, never an estimate change)
 *   hints and shown solutions                             hint events; the answer carries them (assisted@1)
 *   first, unaided answers                                evidence with provenance@1 (practice / assessment / retention)
 *   teaching blocks                                       intervention events
 * Content counts as validated in the shared content gate when it is educator-released (review.ts) or machine-validated
 * (machine-validation.ts: independently certified, unchanged, grading-certified); everything else is provisional, and
 * verification (verification@2, H-V1 to H-V4) can never be reached on it. "Verified" is taken ONLY from sharedProfile;
 * nothing here computes mastery.
 *
 * The statuses below (status@1) describe what the records show, for the tiles. They are not a mastery model.
 */
import { leafView } from "../../english-core/src/composite";
import { indexContent } from "../../english-core/src/content";
import type { AssistedResponseEvent, EvidenceEvent, HintEvent, Item } from "../../english-core/src/types";
import { sharedProfile } from "../../mathematics/src/canonical";
import type { GraphVersion } from "../../mathematics/src/prerequisites";
import { mathematicsLedger } from "../../mathematics/src/registration";
import { unifiedAuthoritative } from "./grading/mode";
import { creditOf } from "./grade";
import { canonical, isCorrect, moduleFor, question, questions, problems, type Question } from "./content";
import { graph } from "./graph";
import { problemOf } from "./families";
import { ARITHMETIC, keysOf, opKey, promptStep, writtenStep } from "./step-check";
import type { Attempt, LearnerRecords } from "./records";
import { heldByTeaching, unitStates } from "./skill-units";
import { releaseOf, setActiveRegistry, type Registry } from "./review";
import { MACHINE_VALIDATION_LABEL, machineReleaseOf } from "./machine-validation";

const EXPANSION_CAPABILITIES = graph.competencies.filter((c) => c.origin === "expansion").map((c) => ({ id: c.id, name: c.name, strand: c.id.split(".")[1] }));
export const DAY = 86_400_000;
/** The delayed check comes at least this long after independent success (the existing seven-day requirement). */
export const RETENTION_DAYS = 7;
/** Independent: at least this many distinct right first answers without help, and the latest one right. */
export const INDEPENDENT_MIN = 2;
/** guessing@1: an answer picked from given options (a choice question, or a question's multiple-choice form) */
export function chosenAnswer(qid: string): boolean {
  if (/:mc$/.test(qid)) return true;
  try { return question(qid).type === "choice"; } catch { return false; }
}
/** Questions in a delayed check (the shared verification needs at least two distinct fresh answers in that session). */
export const RETENTION_CHECK = 2;

// ---------------------------------------------------------------- the review fixture (test builds only)

// kept on globalThis so that one switch holds however the module was loaded (test runners may load it twice)
type Fixture = { items: Set<string>; releasedAt: string; all?: boolean } | null;
const G = globalThis as { __openpathLearningReviewFixture?: Fixture };
const getFixture = (): Fixture => G.__openpathLearningReviewFixture ?? null;
/**
 * TEST ONLY. Treat these questions as educator-validated and released at `releasedAt`, so that acceptance tests can show
 * what a verified (green) skill looks like. Shipped content is never reviewed; the app enables this only in a test
 * build, and says so on screen.
 */
export function useReviewFixture(f: { items: string[]; releasedAt: string; all?: boolean } | null) {
  G.__openpathLearningReviewFixture = f && { items: new Set(f.items), releasedAt: f.releasedAt, all: f.all };
}
export const reviewFixtureActive = () => getFixture() !== null;

/**
 * Use another review registry (the server's, which the app loads at start; or a test's). null goes back to the
 * repository's registry. Released content is read through review.ts releaseOf.
 */
export function useRegistry(reg: Registry | null) {
  setActiveRegistry(reg);
}
export function nativeItem(q: Question): Item & { kind: "code" } {
  const fixture = getFixture();
  // validated: a released question (review.ts releaseOf), or, in a test build only, the review fixture
  const released = releaseOf(q.id);
  // machine-validation@1: with no educator release, an independently certified, unchanged question counts as validated too
  // (a test's review fixture, when one is set, decides first, so fixture tests keep their own release time)
  const fixed = !released && (fixture?.items.has(q.id) || fixture?.all) ? fixture!.releasedAt : undefined;
  const machine = released || fixed ? undefined : machineReleaseOf(q.id);
  const releasedAt = released ?? fixed ?? machine;
  const validated = releasedAt !== undefined;
  return {
    kind: "code",
    id: `learn:${q.id}`,
    version: 1,
    family: `learn:${q.skill}@1`,
    target: graph.evidenceTarget(q.competency),
    // the evidence context (two different contexts are needed to demonstrate, as everywhere): the answer format, and
    // for the everyday-situation form of a generated problem (":w", context@2) the situation as well
    format: `typed:learning-${q.type}${q.id.endsWith(":w") ? "-situation" : ""}@1`,
    prompt: q.prompt,
    answers: [`${q.type}:${canonical(q, q.answer)}`],
    a: 1,
    b: 4,
    evidence_status: validated ? "validated" : "provisional",
    ...(validated ? { released_at: releasedAt } : {}),
    review: released ? "Educator-reviewed and released (content/learning/review.v1.json)" : machine ? MACHINE_VALIDATION_LABEL : validated ? "TEST FIXTURE: treated as reviewed for an acceptance test only" : "Original OpenPath content, provisional: not educator-reviewed.",
    explain: q.solution,
  } as Item & { kind: "code" };
}

const allQuestionIds = () => [...questions.map((q) => q.id), ...problems.flatMap((p) => [p.full.id, ...p.fragments.map((f) => f.id)])];
export const assistedAttempt = (a: Attempt) => a.activity === "guided" || a.hints > 0 || a.solution || a.n > 1;
const INDEPENDENT_ACTIVITIES = new Set(["diagnostic", "probe", "practice", "check", "transfer", "retention", "original", "challenge"]);
export const independentAttempt = (a: Attempt) => !assistedAttempt(a) && INDEPENDENT_ACTIVITIES.has(a.activity);

/** The shared ledger, replayed from the learner's records. */
export function ledgerFor(learnerId: string, records: LearnerRecords, graphVersion: GraphVersion = "1.1.0") {
  // the curriculum expansion's competencies are capabilities of the shared engine too (expansion@1)
  const ledger = mathematicsLedger(learnerId, graphVersion, EXPANSION_CAPABILITIES);
  const generated = [...new Set(records.attempts.map((a) => a.questionId).filter((id) => id.startsWith("gen:")))];
  ledger.ctx.content = indexContent({ items: [...allQuestionIds(), ...generated].map((id) => nativeItem(question(id))), passages: [], goals: [], misspellings: {} }, ledger.ctx.index);
  const items = (id: string) => {
    const it = nativeItem(question(id));
    return { id: it.id, version: it.version };
  };
  const timeline = [...records.attempts.map((a) => ({ at: a.at, a })), ...records.teaching.map((t) => ({ at: t.at, t }))].sort((x, y) => x.at.localeCompare(y.at));
  for (const e of timeline) {
    if ("t" in e && e.t) {
      ledger.apply({ kind: "intervention", id: `learn-teach:${e.t.at}:${e.t.rule}:${e.t.strategy}`, at: e.t.at, session: e.t.session, capability: graph.evidenceTarget(e.t.competency), strategy: e.t.strategy, content: `learning:${e.t.rule}` });
      continue;
    }
    const a = (e as { a: Attempt }).a;
    if (!qualifiedFollowup(a, records) && rightAnswer(a)) continue; // retain raw correctness, withhold unsupported follow-up evidence
    const q = question(a.questionId);
    const text = canonical(q, a.response);
    if (text === null) continue;
    const response = { kind: "typed" as const, text: `${q.type}:${text}` };
    const hintIds: string[] = [];
    for (let k = 0; k < a.hints + (a.solution ? 1 : 0); k++) {
      const h: HintEvent = { kind: "hint", id: `learn-hint:${a.id}:${k}`, at: a.at, session: a.session, item: items(q.id), level: k + 1, hintType: a.solution && k === a.hints ? "worked_solution" : "rule_reminder", ...(a.solution && k === a.hints ? { revealsAnswer: true as const } : {}) };
      ledger.apply(h);
      hintIds.push(h.id);
    }
    if (assistedAttempt(a)) {
      const ev: AssistedResponseEvent = { kind: "assisted_response", id: `learn:${a.id}`, at: a.at, session: a.session, item: items(q.id), response, attempt: a.n, hints: hintIds, afterFeedback: a.n > 1 };
      ledger.apply(ev);
    } else {
      const ev: EvidenceEvent = { kind: "evidence", id: `learn:${a.id}`, at: a.at, session: a.session, item: items(q.id), response, use: a.activity === "retention" ? "retention" : a.activity === "practice" ? "practice" : "assessment", provenance: { schema: "provenance@1", attempt: 1, hints: [], afterFeedback: false, policies: ["assisted@1"] } };
      ledger.apply(ev);
    }
  }
  return ledger;
}

// ---------------------------------------------------------------- what the records show, per competency (status@1)

export type Status = "not_started" | "exposure" | "guided" | "independent" | "transfer" | "review" | "verified";
/** retention@2: one delayed check and what came of it (a failure is kept; recovery opens the next check). */
export interface RetentionCycle { due: string; result: "pending" | "passed" | "failed"; failedAt: string | null; recoveredAt: string | null }
export interface SkillEvidence {
  id: string;
  status: Status;
  /** When independent success was first shown (the delayed check is due RETENTION_DAYS later). */
  independentAt: string | null;
  retention: "none" | "scheduled" | "due" | "passed" | "failed";
  retentionDueAt: string | null;
  /** retention@2: every delayed check so far, oldest first (a failed one stays failed) */
  retentionHistory: RetentionCycle[];
  /** retention-failure@1 (Milestone 2 closure, decision B): the latest delayed check failed and the skill has not been shown again on your own since.
   *  Earlier achievement stays in the record (`independentAt`, the history); current status is "review" and `verified` is false until recovery. */
  recoveryRequired: boolean;
  independent: { right: number; total: number };
  assisted: { right: number; total: number };
  attempts: string[];
  verified: boolean;
  /** (#112) the status is held below "shown on your own" only by a generator family outside every skill unit (its own answers alone
   *  are wrong and not shown): the competency is otherwise shown, so that kind's own teaching (sub-skill difficulty) still applies */
  familyHeld?: boolean;
  /** The shared engine's own status for the competency (unavailable for a micro-skill). */
  engine: string;
  /** The shared engine's retention status (verification@2 schedule). */
  engineRetention: string;
  /** step-check@1: held below "shown on your own" because a problem of this skill went wrong alone and the step it uses from
   *  another skill (that exact operation) is known wrong: the latest answer alone on it was wrong, none right since */
  stepHeld?: { original: string; key: string };
  /** own-fact@1: held below "shown on your own" because one of this skill's own exact facts (7 × 8, a product with one negative
   *  factor) was answered wrong alone before the skill was first shown, and has not been answered right alone since */
  factHeld?: { key: string; question: string; at: string };
}

const about = (id: string) => (a: Attempt) => {
  const q = question(a.questionId);
  return graph.byId.get(id)?.partOf ? q.skill === id : q.competency === id || graph.evidenceTarget(q.competency) === id;
};

export function skillEvidence(id: string, records: LearnerRecords, profileStatus: string, now: number, engineRetention = "unavailable", engineShownAt: string | null = null): SkillEvidence {
  const mine = records.attempts.filter(about(id));
  const taught = records.teaching.some((t) => t.competency === id);
  // a probe asks about what a skill builds on (7 × 5 when 7 × 8 is the question): it is evidence for its own
  // micro-skill, never for showing the whole skill on your own
  const micro = !!graph.byId.get(id)?.partOf;
  const ind = mine.filter((a) => (!rightAnswer(a) || qualifiedFollowup(a, records)) && independentAttempt(a) && (micro || a.activity !== "probe"));
  const right = rightAnswer;
  const distinctRight = new Set<string>();
  let typedRight = 0;
  let independentAt: string | null = null;
  // own-fact@1: the latest answer alone on each of this skill's own exact facts; the skill is not first shown while one is wrong
  // (a wrong answer with help also says the fact is not known; a right one with help does not show it)
  const factEvents = micro ? [] : mine.filter((a) => ind.includes(a) || (!independentAttempt(a) && rightAnswer(a) === false && a.activity !== "probe"));
  const factLast = new Map<string, Attempt>();
  let fe = 0;
  for (const a of ind) {
    while (fe < factEvents.length && factEvents[fe].at <= a.at) { const x = factEvents[fe++]; if (!(rightAnswer(x) && chosenAnswer(x.questionId))) for (const k of ownKeys(id, x.questionId)) factLast.set(k, x); }
    if (right(a) && !distinctRight.has(a.questionId)) { distinctRight.add(a.questionId); if (!chosenAnswer(a.questionId)) typedRight++; }
    // guessing@1: a right answer picked from options can be a lucky guess (one in four): with no typed right answer among
    // them, one more right answer is needed
    if (!independentAt && distinctRight.size >= INDEPENDENT_MIN + (typedRight ? 0 : 1) && right(a) && ![...factLast.values()].some((x) => !right(x))) independentAt = a.at;
  }
  // status@2: once shown, one slip does not undo it; two wrong of the last three answers on your own do (the skill
  // then comes back to the plan). Before it is shown, the latest answer on your own must be right.
  const after = independentAt ? ind.filter((a) => a.at > independentAt!) : [];
  const recentWrong = after.slice(-3).filter((a) => !right(a)).length;
  const lastInd = ind.at(-1);
  const isIndependent = !!independentAt && !!lastInd && (right(lastInd) || recentWrong < 2);
  // the delayed check: seven full days after independent success, and after the shared engine's own first
  // demonstration when it has one, so the check this surface offers is one the engine can verify (verification@3)
  // (#112) the same for the check after a recovery (the engine drops its demonstration after a failed check, and demonstrates again
  // later), except that a delayed check already answered wrong on this surface's own schedule stands: the engine demonstrating the
  // skill later never makes a failed check disappear from the history
  const dueFrom = (start: string) => {
    const own = new Date(Date.parse(start) + RETENTION_DAYS * DAY).toISOString();
    if (!engineShownAt || engineShownAt <= start || ind.some((a) => a.activity === "retention" && a.at >= own && !right(a))) return own;
    return new Date(Date.parse(engineShownAt) + RETENTION_DAYS * DAY).toISOString();
  };
  // the delayed check is the skill's retention questions (up to RETENTION_CHECK of them): any wrong fails it
  const mod = moduleFor(id);
  const need = Math.min(RETENTION_CHECK, mod?.retention.length ?? 1);
  // skill-units@1: a skill taught in this competency with a scoped explanation is part of every later delayed check: a delayed
  // pass on other skills of the competency is not retention evidence for it, and recovery after a failed check on it returns to it
  const units = mod ? unitStates(mod, records, { independent: independentAttempt, right: rightAnswer }) : [];
  const taughtUnits = units.filter((u) => u.taughtAt);
  // (#112) a generator family of the competency outside every declared skill unit (no scoped explanation, e.g. isosceles triangles in
  // triangle properties) is still a skill of its own for this rule: while its own answers alone say it is not there yet (latest wrong,
  // and fewer than two distinct right or two of its last three wrong), answers on the other skills do not show the competency on your own
  const familyOf = (qid: string) => (!micro && qid.startsWith("gen:") && !units.some((u) => u.unit.accepts(qid)) ? problemOf(qid.replace(/:(mc|w)$/, ""))?.family ?? null : null);
  const byFamily = new Map<string, Attempt[]>();
  for (const a of ind) { const f = familyOf(a.questionId); if (f) byFamily.set(f, [...(byFamily.get(f) ?? []), a]); }
  // (coordinator) never on one slip: at least two of the family's own answers alone are wrong (policy A1: an unexplained slip after the
  // skill is shown is kept as an observation and changes nothing)
  const familyNotShown = [...byFamily.values()].some((xs) => !right(xs.at(-1)!) && xs.filter((a) => !right(a)).length >= 2 && (new Set(xs.filter(right).map((a) => a.questionId)).size < 2 || xs.slice(-3).filter((a) => !right(a)).length >= 2));
  const covers = (answers: Attempt[]) => taughtUnits.every((u) => answers.some((a) => u.unit.accepts(a.questionId) && right(a)));
  // retention@2: a failed delayed check stays failed (kept in the history, never forgiven); once the skill has been
  // shown again on your own after the failure (INDEPENDENT_MIN distinct fresh questions right, alone, outside the
  // delayed check), a NEW delayed check is scheduled RETENTION_DAYS later. With no failure this is retention@1 exactly.
  const history: RetentionCycle[] = [];
  let cycleDue = independentAt ? dueFrom(independentAt) : null;
  let retention: SkillEvidence["retention"] = "none";
  while (cycleDue) {
    const dueAt = cycleDue;
    const answers = ind.filter((a) => a.activity === "retention" && a.at >= dueAt);
    const firstWrong = answers.find((a) => !right(a));
    if (!firstWrong) {
      retention = new Set(answers.map((a) => a.questionId)).size >= need && covers(answers) ? "passed" : now >= Date.parse(dueAt) ? "due" : "scheduled";
      history.push({ due: dueAt, result: retention === "passed" ? "passed" : "pending", failedAt: null, recoveredAt: null });
      break;
    }
    // recovery: distinct questions right alone after the failure, outside the delayed check
    const seen = new Set<string>();
    let recoveredAt: string | null = null;
    const failedUnit = taughtUnits.find((u) => u.unit.accepts(firstWrong.questionId)) ?? null;
    let onUnit = !failedUnit;
    for (const a of ind) if (a.at > firstWrong.at && a.activity !== "retention" && right(a)) { seen.add(a.questionId); onUnit ||= failedUnit!.unit.accepts(a.questionId); if (seen.size >= INDEPENDENT_MIN && onUnit) { recoveredAt = a.at; break; } }
    history.push({ due: dueAt, result: "failed", failedAt: firstWrong.at, recoveredAt });
    retention = "failed";
    cycleDue = recoveredAt ? dueFrom(recoveredAt) : null;
  }
  // (#112) the delayed check opens only while the competency is shown on your own here: a week "after you first showed this" is not
  // true of a learner whose own answers on one of its skills say it is not there yet (or two of the last three are wrong). The cycle
  // stays pending in the history and opens as soon as it is shown again.
  const shownNow = isIndependent && !units.some((u) => u.notShown) && !familyNotShown;
  if ((retention === "due" || retention === "scheduled") && !shownNow) retention = "none";
  const due = history.at(-1)?.due ?? null;
  const transferRight = ind.some((a) => ["transfer", "original", "challenge"].includes(a.activity) && right(a));
  const assisted = mine.filter((a) => !independentAttempt(a));
  const probed = mine.filter((a) => independentAttempt(a) && !ind.includes(a));
  // Verified on this surface: the shared engine's verification (verification@2, unchanged) AND this skill's own delayed
  // check passed at least RETENTION_DAYS (seven full days) after independent success. The engine alone allows a
  // half-day tolerance (6.5 days) and counts any later fresh answers; this surface never shows green before seven days.
  // skill-units@1: a skill taught here and not rechecked right on your own since (or wrong again) holds the competency below transfer
  const held = units.some(heldByTeaching);
  // phone d1-two-dice: a skill whose own answers alone are wrong and not yet shown keeps the competency below "shown on your own",
  // whatever the other skills' answers say (the rest of the chapter stays open)
  // (also after its lesson: teaching alone shows nothing; the dice learner read "independent" right after the explanation, with every
  // exact-total answer wrong, consolidation #112)
  // step-check@1: right answers on other problems of the skill do not show it while a problem of it went wrong alone and the exact
  // step it uses from another skill (56 ÷ 7, a product with one negative factor) has not been answered right alone since
  const stepHeld = micro ? null : heldByStep(id, ind, records, independentAt);
  const factHeld = micro ? null : heldByOwnFact(id, factEvents, independentAt);
  const unshown = units.some((u) => u.notShown) || familyNotShown || !!stepHeld || !!factHeld;
  const verified = profileStatus === "verified" && retention === "passed" && !held && !unshown;
  let status: Status = "not_started";
  if (verified) status = "verified";
  // a missed delayed check (ours), or the shared engine's own retention schedule saying a check failed or is overdue
  // (#112) the engine's "failed" / "overdue" is not a missed check while this surface's own check is due and not yet offered (a written
  // answer waiting for its mark), or scheduled again after recovery from the failure the engine is reporting; nor for a competency
  // that is not shown on your own here (it is back in learning)
  else if (retention === "failed" || ((engineRetention === "failed" || engineRetention === "overdue") && shownNow && retention !== "due" && retention !== "scheduled")) status = "review";
  else if (isIndependent && !unshown) status = transferRight && !held ? "transfer" : "independent";
  else if (assisted.some(right) || ind.some(right) || probed.some(right)) status = "guided";
  else if (mine.length || taught) status = "exposure";
  return {
    id,
    status,
    independentAt,
    retention,
    retentionDueAt: due,
    retentionHistory: history,
    recoveryRequired: retention === "failed",
    independent: { right: ind.filter(right).length, total: ind.length },
    assisted: { right: assisted.filter(right).length, total: assisted.length },
    attempts: mine.map((a) => a.id),
    ...(familyNotShown && isIndependent && !units.some((u) => u.notShown) ? { familyHeld: true } : {}),
    ...(stepHeld ? { stepHeld } : {}),
    ...(factHeld ? { factHeld } : {}),
    verified,
    engine: profileStatus,
    engineRetention,
  };
}

const stepTarget = (c: string) => (graph.byId.has(c) ? graph.evidenceTarget(c) : c);
/**
 * subtract-negative@1: a generator writes "(−28) − (−31)" as a note ("subtract (−31)" → "add 31") and then the addition (−28) + 31.
 * For evidence the step is the subtraction the child does, so subtracting a negative is a fact of its own (IA:subtract:-−) and a
 * right (−3) + 1 never clears a wrong (−28) − (−31). Only for integer addition's own questions: inside other skills' problems
 * (collecting like terms …) the step is left as the generator wrote it, so their recovery paths are unchanged.
 */
function asWorked<T extends { op: string; inputs: unknown[]; value: unknown }>(steps: T[]): T[] {
  return steps.map((s, i) => {
    const prev = steps[i - 1];
    if (s.op !== "add" || prev?.op !== "note" || s.inputs.length !== 2) return s;
    const m = /^subtract \(?([−-]?\d+)\)?$/.exec(String(prev.inputs[0] ?? ""));
    if (!m) return s;
    const b = Number(m[1].replace("−", "-"));
    return { ...s, op: "subtract", inputs: [s.inputs[0], b] };
  });
}
/** step-check@1: a question's steps (a generated problem's own; an authored plain calculation read from its prompt) */
export function questionSteps(qid: string) {
  const p = problemOf(qid);
  // a plain calculation in the prompt is a step too, as the child sees it: "35 − (−11) = ?" subtracts a negative, even where the
  // problem's own steps write it as 35 + 11
  let shown: ReturnType<typeof promptStep> = null;
  // (written-numbers@1: also when it is written with decimals or fractions, "5.7 × 1.4 = ?", "1/5 + 3/8 = ?")
  try { const q = question(qid); shown = promptStep(q.prompt, q.competency) ?? writtenStep(q.prompt, q.competency); } catch { /* not a question */ }
  if (!p) return shown ? [shown] : [];
  let own = ""; try { own = stepTarget(question(qid).competency); } catch { /* unknown */ }
  const steps = own === "MATH.number.integer-add" ? asWorked(p.steps) : p.steps;
  return shown ? [...steps, shown] : steps;
}
const stepDeps = { stepsOf: questionSteps, target: stepTarget };
const targetOf = (qid: string) => { try { return stepTarget(question(qid).competency); } catch { return ""; } };
/** step-check@1: the latest problem of this skill answered wrong alone whose support step (exact operation) is known wrong and not answered right alone since. */
/**
 * cover@1 (learned too quickly): a problem of this skill answered wrong alone before the skill was first shown also holds it while
 * a step it uses from another skill (4 × (−20) inside b² − 4ac; the sign rule inside factorising) has not been answered right
 * alone on any question since. Right answers on problems that never use that step (c > 0, no negative product) cannot show the
 * skill over it. After the skill is shown, status@2 judges a slip, as before.
 */
/** the signed numbers written in an answer ("8x − 11y" → 8, −11) */
const numbersIn = (r: string) => [...r.replace(/−/g, "-").replace(/\s+/g, "").matchAll(/(^|[+\-=(,])(-?)(\d+(?:\.\d+)?)/g)].map((m) => (m[1] === "-" !== (m[2] === "-") ? -1 : 1) * Number(m[3]));
const inAnswer = (v: unknown, r: string) => typeof v === "number" && v !== 0 && numbersIn(r).includes(v);
function heldByStep(id: string, ind: Attempt[], records: LearnerRecords, independentAt: string | null = null): { original: string; key: string } | null {
  const wrong = ind.filter((a) => a.questionId.startsWith("gen:") && !rightAnswer(a)).slice(-3).reverse();
  for (const w of wrong) {
    for (const s of questionSteps(w.questionId.replace(/:(mc|w)$/, ""))) {
      const t = (s as { uses?: string }).uses ?? stepTarget(s.competency);
      const key = t === id ? null : opKey({ ...s, competency: t });
      if (!key) continue;
      // held only while that step is KNOWN wrong: the latest answer alone on it, on a question of the support skill itself, is wrong
      // (an unchecked step holds nothing: one slip on the problem changes nothing, status@2), and no right answer alone on it since
      const on = records.attempts.filter((a) => independentAttempt(a) && keysOf(a.questionId, stepDeps).has(key) && targetOf(a.questionId) === t);
      const last = on.at(-1);
      if (last && !rightAnswer(last) && !records.attempts.some((a) => a.at > last.at && independentAttempt(a) && rightAnswer(a) && keysOf(a.questionId, stepDeps).has(key))) return { original: w.questionId, key };
      // cover@1: wrong before the skill was first shown, and that step not right alone on any question since
      // (only for a skill that is not itself arithmetic, whose own facts own-fact@1 judges; and only for a step never shown right
      // alone before that problem: a step shown right before is not what went wrong)
      const shownOn = (a: Attempt) => independentAttempt(a) && rightAnswer(a) && !chosenAnswer(a.questionId) && keysOf(a.questionId, stepDeps).has(key);
      // (nor a step whose own result is plainly in the answer: 9x + 16y for x + 8x and −8y − 8y shows the 9 came out right)
      // (sign steps only: a product or quotient with a negative, subtracting a negative, or adding to a negative, never 7 − 3. A sign
      // slip comes out right on easier problems and wrong on these; a plain fact such as 2 × 3 inside an equation is far more likely
      // fine than the cause)
      const signed = /^IM:\w+:[12]$|^IA:subtract:.-$|^IA:add:-.$/.test(key);
      if (!ARITHMETIC.has(id) && signed && !inAnswer(s.value, w.response) && (!independentAt || w.at <= independentAt) && !records.attempts.some((a) => a.at < w.at && shownOn(a)) && !records.attempts.some((a) => a.at > w.at && shownOn(a))) return { original: w.questionId, key };
    }
  }
  return null;
}
/**
 * own-fact@1: right answers on other facts do not show a skill on your own over one of its own exact facts known wrong. A fact
 * (opKey: 7 × 8, a product with one negative factor, subtracting a negative) answered wrong (alone, or even with help) before the
 * skill was first shown holds it until that fact is answered right alone again. status@2 is unchanged: a slip after the skill is shown is the
 * two-of-the-last-three rule's to judge, not this one's.
 */
/** own-fact@1 is about a skill's own exact facts and sign cases; the shape keys of exact-ops@1 (a 2 × 1-digit product, a carry)
 *  are for checking a step another skill uses, not for holding the arithmetic skill itself */
const OWN_FACT_KEY = /^(?:MT|IM|IA|OO):/;
function ownKeys(id: string, qid: string): string[] {
  const out: string[] = [];
  // own-fact@2: a story told in words (":w") is acted out, not read as a written expression: it never shows (or breaks) the order a
  // written expression is worked in
  const story = /:w$/.test(qid);
  for (const s of questionSteps(qid.replace(/:(mc|w)$/, ""))) { const t = stepTarget(s.competency); if (t !== id) continue; const key = opKey({ ...s, competency: t }); if (key && OWN_FACT_KEY.test(key) && !(story && key.startsWith("OO:"))) out.push(key); }
  return out;
}
function heldByOwnFact(id: string, events: Attempt[], independentAt: string | null): { key: string; question: string; at: string } | null {
  const last = new Map<string, Attempt>();
  // guessing@1: a right answer picked from options does not show the fact (it can be a lucky pick); a wrong one still says it is not known
  for (const a of events) if (!(rightAnswer(a) && chosenAnswer(a.questionId))) for (const key of ownKeys(id, a.questionId)) last.set(key, a);
  for (const [key, a] of last) if (!rightAnswer(a) && (!independentAt || a.at <= independentAt)) return { key, question: a.questionId, at: a.at };
  return null;
}
/** Evidence for every competency and micro-skill that has records (others are not_started). */
export function evidenceFor(learnerId: string, records: LearnerRecords, now: number, graphVersion: GraphVersion = "1.1.0") {
  const ledger = ledgerFor(learnerId, records, graphVersion);
  const at = new Date(now).toISOString();
  const cache = new Map<string, SkillEvidence>();
  const get = (id: string): SkillEvidence => {
    let e = cache.get(id);
    if (!e) {
      const c = graph.byId.get(id);
      const view = c && !c.partOf && records.attempts.some(about(id)) ? sharedProfile({ learnerId }, ledger, id, at) : null;
      const shownAt = view ? leafView(ledger.composite, ledger.ctx.index, id, at).retention.firstDemonstratedAt : null;
      e = skillEvidence(id, records, view?.status ?? "unavailable", now, view?.retention ?? "unavailable", shownAt);
      cache.set(id, e);
    }
    return e;
  };
  return { ledger, get };
}
/** stage 7 (D11): the recorded credit (the server's decision, else the assessment recorded with the attempt). Only a record with no recorded
 *  verdict at all (or an attempt not read from records, e.g. a simulation) is compared again: with the earlier comparison while the unified
 *  grader is not authoritative (shadow / legacy), so historical outcomes are never reinterpreted by the new grader before the switch. */
export const rightAnswer = (a: Attempt) => (a.credit !== undefined ? a.credit : unifiedAuthoritative() ? creditOf(a.questionId, a.response) === true : earlierCorrect(a.questionId, a.response));
const earlierCorrect = (qid: string, response: string) => { try { return isCorrect(question(qid), response); } catch { return false; } };
