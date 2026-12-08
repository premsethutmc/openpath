/** Rehearsal measurement only: neither the recovery engine nor its labels decide whether a gap was repaired. */
import { moduleFor } from "../src/content";
import { assigned } from "../src/curriculum";
import { boardFor, type BoardId } from "../src/curricula";
import { problemKeyOf } from "../src/families";
import { graph } from "../src/graph";
import type { Row } from "../src/lab/drive";
import { frac, SKILLS, target, work, type RehearsalSlip } from "../src/lab/rehearsal";

export const SCORING = "recovery-outcome@2";
/** The scoring of history runs recorded before scoring versions were named. */
export const FIRST_SCORING = "fixed-lesson@0";
/**
 * Every scoring rule a recorded run has used, in plain words for the owner. The card carries these, so the owner page
 * can say where the rule changed and a jump that comes from the rule is not read as the app getting better or worse.
 */
export const SCORING_RULES: Record<string, string> = {
  [FIRST_SCORING]: "Found and fixed: the app found the slip, taught that skill, and the learner then solved the original problem alone. No fresh check and no question limit.",
  "recovery-outcome@1": "Found and fixed: the app found the slip, taught that skill, the learner passed a fresh check without help, and only then came back to the original problem, within 8 questions.",
  "recovery-outcome@2": "Found and fixed: the app found the slip, taught that skill, and then, within 8 questions, the learner passed a fresh check without help and came back to the original problem, in either order. If the original comes back first, the learner must solve it alone before the check.",
};
export const QUESTION_BUDGET = 8;
export const HALF_ODD = "halfOdd";
export const HALF_ODD_GROUP = "Dropping the half: division that doesn't come out whole";
const FRACTIONS = ["MATH.number.fraction-multiply", "MATH.number.fraction-product"];
const DECIMALS = SKILLS.DP;
const own = (skill: string) => graph.byId.has(skill) ? graph.evidenceTarget(skill) : skill;

const syllabusCache = new Map<string, Set<string>>();
function taughtThrough(board: BoardId, grade: number) {
  const id = `${board}:${grade}`;
  const known = syllabusCache.get(id);
  if (known) return known;
  const skills = new Set<string>();
  for (let n = 1; n <= grade; n++) {
    const release = boardFor(board, n);
    if (release) for (const { competency } of assigned(release)) skills.add(own(competency));
  }
  syllabusCache.set(id, skills);
  return skills;
}

/** Replay the simulated learner's own arithmetic, not the engine's tags or its expected lesson. */
function affectedWork(qid: string, slip: RehearsalSlip) {
  let count = 0;
  const quotients: number[] = [];
  const changed = work(qid, [{ ...slip, faulty(op, a, b) {
    count++;
    const v = slip.faulty(op, a, b);
    if (op === "divide" && v !== null) quotients.push(a / b);
    return v;
  } }]);
  return { count, quotients, changed };
}

function endsExactly(value: number) {
  const f = frac(value);
  if (!f) return false;
  let d = f[1];
  for (const p of [2, 5]) while (d % p === 0) d /= p;
  return d === 1;
}

export function fittingSkills(qid: string, slip: RehearsalSlip, board: BoardId = "tn", grade = 10): string[] {
  if (slip.id !== HALF_ODD) return slip.accepts.map(own);
  const { quotients } = affectedWork(qid, slip);
  if (!quotients.length) return [];
  const taught = taughtThrough(board, grade);
  return [...FRACTIONS, ...(quotients.every(endsExactly) ? [DECIMALS] : [])].map(own).filter((skill, i, all) => taught.has(skill) && all.indexOf(skill) === i);
}

export function simulationSlip(qid: string, slip: RehearsalSlip): RehearsalSlip {
  // Keep the simulator's initial arithmetic and no-worker policy. Only allow an additional appropriate
  // competency to repair the modeled slip; the scorer still tests the lesson and its observed outcome.
  return slip.id === HALF_ODD ? { ...slip, accepts: fittingSkills(qid, slip) } : slip;
}

function usefulLesson(row: Row, skills: string[], halfOdd: boolean): boolean {
  if (row.qid || !row.active || !row.prompt.startsWith("LESSON ")) return false;
  const skill = own(row.active);
  if (!skills.includes(skill)) return false;
  if (!halfOdd) return true;
  const id = row.prompt.slice("LESSON ".length);
  // A named division strategy counts even if the module covers multiplication too. A generic multiplication
  // strategy does not: in the decimal module, even the strategy called "fractions" teaches multiplication.
  if (id === (skill === DECIMALS ? "step:DP:divide" : "step:FR:divide")) return true;
  const strategy = moduleFor(skill)?.strategies.find((s) => s.id === id && s.kind !== "prerequisite");
  if (!strategy) return false;
  return strategy.screens.some((screen) =>
    (screen.instance?.startsWith(skill === DECIMALS ? "gen:aiddiv:" : "gen:aifdiv:") ?? false)
    // The fraction-multiply worked example explicitly shows that 8 ÷ 3 is exactly 8/3.
    || (skill !== DECIMALS && screen.math?.some((line) => {
      const m = line.match(/\b(\d+)\s*÷\s*(\d+)\s*=\s*(\d+)\s*\/\s*(\d+)\b/);
      return !!m && +m[2] > 0 && +m[4] > 0 && +m[1] % +m[2] !== 0 && +m[1] * +m[4] === +m[3] * +m[2];
    })));
}

const alone = (row: Row) => row.provenance === "computed" && !row.solution && (row.hints ?? 0) === 0
  && !row.note?.startsWith("nearest choice")
  && ["diagnostic", "practice", "check", "original"].includes(row.activity ?? "");
const isOriginal = (row: Row, qid: string) => row.qid === qid && row.activity === "original";

/**
 * A recovery passes when the gap was found on the learner's own work, a fitting lesson was shown, and after that
 * lesson BOTH of these happened, in either order, within QUESTION_BUDGET questions:
 *   - a fresh question on the taught skill was answered right, alone (the check);
 *   - the original question came back.
 * Check first, then the return: the checked handoff back to the original completes it (whether the learner then
 * solves the original is reported separately as `returned`).
 * Return first, then the check ("return, then prove"): the original must have been answered right, alone, and that
 * still has to be the learner's latest word on it when the check is passed. It is cancelled by a later wrong or
 * helped attempt at the original, by the slip firing again on the skill, or by another fitting lesson.
 * `questionsToRecovery` counts every question after the first wrong answer up to and including the one that
 * completes the pair (the return in the first order, the check in the second); lesson screens are not questions.
 */
export function scoreRecovery(rows: readonly Row[], qid: string, slip: RehearsalSlip, board: BoardId = "tn", grade = 10) {
  const halfOdd = slip.id === HALF_ODD, skills = fittingSkills(qid, slip, board, grade);
  const gapLabel = halfOdd ? "division that doesn't come out whole" : slip.label;
  const original = problemKeyOf(qid);
  const needsFraction = halfOdd && affectedWork(qid, slip).quotients.some((q) => !endsExactly(q));
  const firstWrong = !!rows[0] && isOriginal(rows[0], qid) && rows[0].right === false;
  let questions = 0, gapQuestion: string | null = null, lesson: string | null = null, checkQuestion: string | null = null;
  let questionsToReturn: number | null = null, questionsToRecovery: number | null = null;
  let returned = false;
  // The question count at which the original was last answered right, alone, after the current fitting lesson.
  let solvedAt: number | null = null;
  const seen = new Set([original]);
  for (const [i, row] of rows.slice(1).entries()) {
    if (usefulLesson(row, skills, halfOdd)) {
      // Extra lessons aren't an automatic failure; a new fitting lesson must earn its own check.
      if (gapQuestion) {
        lesson = row.active;
        checkQuestion = null;
        solvedAt = null;
        const strategy = moduleFor(row.active!)?.strategies.find((s) => s.id === row.prompt.slice("LESSON ".length));
        for (const screen of strategy?.screens ?? []) if (screen.instance) seen.add(problemKeyOf(screen.instance));
      }
      continue;
    }
    if (!row.qid) continue;
    questions++;
    const key = problemKeyOf(row.qid);
    const fresh = !seen.has(key);
    seen.add(key);
    if (isOriginal(row, qid)) {
      questionsToReturn ??= questions;
      const solved = !!lesson && alone(row) && row.right === true;
      if (solved) returned = true;
      if (lesson && checkQuestion) {
        questionsToRecovery = questions;
        // A checked handoff and the child's later independent answer are separate outcomes.
        returned ||= rows.slice(i + 1).some((r) => isOriginal(r, qid) && alone(r) && r.right === true);
        break;
      }
      solvedAt = solved ? questions : null;
      continue;
    }
    if (key === original || !alone(row)) continue;
    let exactFractionCheck = false;
    if (halfOdd) {
      // An independently worked standalone division can test the same gap in either representation.
      // Don't accept another Class 10 problem, an integer quotient, or an unrelated product.
      const w = affectedWork(row.qid, slip);
      if (w.quotients.length !== 1 || (w.count !== 1 && ![...FRACTIONS, DECIMALS].includes(target(row.qid)))) continue;
      exactFractionCheck = !endsExactly(w.quotients[0]);
      const without = work(row.qid, []);
      if (w.changed.text === without.text || without.text === "?" || w.changed.text === "?") continue;
    } else if (!skills.includes(target(row.qid))) continue;
    if (!gapQuestion && row.right === false && row.fired?.includes(slip.id)) gapQuestion = row.qid;
    else if (lesson && row.right === false && row.fired?.includes(slip.id)) checkQuestion = solvedAt = null;
    else if (lesson && fresh && row.right === true && !row.fired?.includes(slip.id) && (!needsFraction || exactFractionCheck)) {
      const withSlip = affectedWork(row.qid, slip).changed, without = work(row.qid, []);
      if (withSlip.fired.includes(slip.id) && withSlip.text !== "?" && without.text !== "?"
        && withSlip.text !== without.text) checkQuestion ??= row.qid;
      // Return, then prove: the learner already solved the original alone, and this check completes the recovery.
      if (checkQuestion && solvedAt !== null) { questionsToRecovery = questions; break; }
    }
  }
  const failure = !firstWrong ? "original mistake was not marked wrong"
    : !gapQuestion ? `did not find the gap: ${gapLabel}`
    : !lesson ? `no fitting lesson for ${gapLabel}`
    : !checkQuestion ? `no fresh, unaided check of ${gapLabel} passed after the lesson`
    : questionsToRecovery === null ? "did not get back to the original question after the check"
    : questionsToRecovery > QUESTION_BUDGET ? `returned after more than ${QUESTION_BUDGET} questions`
    : null;
  return { firstWrong, gapLabel, gapFound: !!gapQuestion, gapQuestion, rightTeaching: !!lesson, fittingLesson: lesson,
    checked: !!checkQuestion, checkQuestion, returned, questionsToReturn, questionsToRecovery, passed: failure === null, failure };
}

export const measures = ["rate", "foundAndFixed", "pairs", "gapFound", "rightTeaching", "checked", "returned"] as const;
export type Measures = Partial<Record<(typeof measures)[number], number>>;
export function regressions(before: Measures, after: Measures, comparable: boolean): string[] {
  // The old metric can be higher simply because it did not require a check or an eight-question return.
  // Keep the sample-count ratchet across the migration; compare all other measures only like-for-like.
  return (comparable ? measures : ["pairs"] as const)
    .filter((k) => before[k] !== undefined && after[k] !== undefined && after[k]! < before[k]!)
    .map((k) => `${k} ${before[k]} → ${after[k]}`);
}
