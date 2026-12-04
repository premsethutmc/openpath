/**
 * step-first@1: when a problem goes wrong, recovery first asks about the exact calculations the problem's own steps perform, one
 * probe each, before it walks the skill's prerequisite graph.
 *
 * Why. Recovery was built before the step model (step-model.ts). A Class 10 child who works a triangle's area to 19 ÷ 2 and writes
 * 9 was walked through the Class 10 skill's prerequisites (integers, distance, square roots …) and, in rehearsal, was never asked
 * a division that does not come out whole; some were asked 47 questions before a person was called. Every family now carries its
 * arithmetic as steps with true numbers, so recovery can see which calculations a problem needs.
 *
 *   the gap of a step   `stepGap` files each arithmetic step under the support skill its numbers exercise (operationSkill,
 *                       exact-ops@1) with its exact-operation key (opKey). A whole-number division that does not come out whole
 *                       (19 ÷ 2 = 9.5) is "division that does not come out whole": a decimal (DP:divide, decimal-product) when the
 *                       learner's class has been taught decimal division, otherwise a fraction (FR:divide, fraction-multiply)
 *                       when that has been taught. A result that does not end (5 ÷ 36, a probability) is written as the
 *                       fraction itself, so no division is worked and nothing is probed. Whole-number quotients and
 *                       remainders keep whole-division@1 (long division, LD:1 / LD:2; integer division, IM:divide:n). A single
 *                       times-table fact is not probed (step-check USES). Only background arithmetic is probed: a skill
 *                       BACKGROUND classes or more below the problem's own (nearer arithmetic is already checked first by the
 *                       search, question-supports@1), and taught to the learner's class (the board's syllabus when the
 *                       enrolment names one).
 *   the order           calculations whose result is not a whole number (non-whole division, decimals, fractions) first, then
 *                       regrouping, then the sign rules, then long division and multi-digit multiplication; step order within.
 *   the probe           ONE fresh question on exactly that key (typed first, fewest other keys, numbers closest in size to the
 *                       problem's own). Right: the next key. At most PROBE_LIMIT keys are probed; all right (or nothing to
 *                       probe): recovery widens to its existing search, unchanged.
 *   the gap             a probe answered wrong alone: that skill only is taught (step-check lesson: established step:<key>),
 *                       then CHECKS fresh questions on the key alone; both right: back to the problem. A check wrong: another
 *                       explanation (up to LESSONS), then a person.
 * Only for the problem's first wrong answer (after the return, recovery goes on as before). A single-gap learner is back at the
 * problem within PROBE_LIMIT + CHECKS + 1 questions after the first try. The search of a whole recovery is also capped per sitting (QUESTION_CAP): past it, the problem once more, then its own skill,
 * then a person.
 */
import { assigned } from "./curriculum";
import { latestReleases } from "./curricula";
import { graph } from "./graph";
import type { Attempt, LearnerRecords } from "./records";
import { DEC_OPS, DEC_PROD, ends, FR_ADD, FR_MUL, IA, identity, IM, keysOf, LDIV, MDAS, MMUL, opKey, operationSkill, USES, type Step, type StepCheckDeps } from "./step-check";

export const VERSION = "step-first@1";
/** keys probed, at most, before recovery widens to its search */
export const PROBE_LIMIT = 4;
/** fresh questions on the key, right alone after the lesson, before the problem comes back */
export const CHECKS = 2;
/** explanations of the gap before a person */
export const LESSONS = 2;
/** questions in one sitting of a recovery (after the first try, before the problem is solved) before the search for a gap stops:
 *  then the problem once more, its own skill, a person. Above deep recovery's own sitting budget (40), so that one decides first. */
export const QUESTION_CAP = 45;

/** the order gaps are probed in: results that are not whole numbers, regrouping, the sign rules, then the long methods */
const RANK = [DEC_PROD, FR_MUL, FR_ADD, DEC_OPS, MDAS, IM, IA, LDIV, MMUL];

const nums = (s: Pick<Step, "inputs" | "value">) => (s.inputs.length === 2 && s.inputs.every((x) => typeof x === "number" && Number.isFinite(x)) && typeof s.value === "number" ? [s.inputs[0] as number, s.inputs[1] as number, s.value] : null);
const isWhole = (x: number) => Math.abs(x - Math.round(x)) <= 1e-9;

export interface Gap { skill: string; key: string }
/**
 * The support skill and exact-operation key of one arithmetic step, as step-first probes it (null: nothing to probe). `taught`:
 * the skill is taught to this learner before the problem's own skill.
 */
export function stepGap(s: Pick<Step, "op" | "inputs" | "value" | "competency" | "fractions">, taught: (skill: string) => boolean): Gap | null {
  const n = nums(s);
  if (!n) return null;
  if (identity(s)) return null;
  const [a, b, v] = n;
  // division that does not come out whole: a decimal or a fraction, by what the class has been taught
  if (s.op === "divide" && a > 0 && b > 1 && isWhole(a) && isWhole(b) && !isWhole(v) && Math.abs(a / b - v) <= 1e-9 * Math.max(1, v)) {
    // a result that does not end (5 ÷ 36) is written as the fraction itself: no division is worked, nothing to probe
    if (!ends(v)) return null;
    const skill = [DEC_PROD, FR_MUL].find(taught);
    return skill ? { skill, key: skill === DEC_PROD ? "DP:divide" : "FR:divide" } : null;
  }
  const skill = operationSkill(s);
  if (!skill || !USES.has(skill) || !taught(skill)) return null;
  const key = opKey({ ...s, competency: skill } as Step);
  return key ? { skill, key } : null;
}

/** `whole`: the step divides two whole numbers (19 ÷ 2); a probe of the same shape is asked first */
export interface Candidate extends Gap { size: number; whole: boolean }
const wholeDivision = (x: number[] | null) => !!x && isWhole(x[0]) && isWhole(x[1]) && !isWhole(x[2]);
/** the distinct keys a problem's steps would be probed on, in probing order */
export function gapCandidates(steps: readonly Pick<Step, "op" | "inputs" | "value" | "competency" | "fractions">[], taught: (skill: string) => boolean): Candidate[] {
  const out: Candidate[] = [];
  for (const s of steps) {
    const g = stepGap(s, taught);
    if (!g || out.some((c) => c.key === g.key)) continue;
    const n = nums(s)!;
    out.push({ ...g, size: Math.max(Math.abs(n[0]), Math.abs(n[1])), whole: s.op === "divide" && wholeDivision(n) });
  }
  const rank = (c: Candidate) => { const i = RANK.indexOf(c.skill); return i < 0 ? RANK.length : i; };
  return out.map((c, i) => ({ c, i })).sort((x, y) => rank(x.c) - rank(y.c) || x.i - y.i).map((x) => x.c);
}

/** the first class a skill is taught in: the learner's board syllabus (by the enrolment's curriculum) when it lists the skill,
 *  else the skill graph's own grade range */
const firstCache = new Map<string, number | null>();
export function firstClass(skill: string, curriculumId: string | null): number | null {
  const stem = curriculumId?.replace(/-grade-\d+$/, "") ?? "";
  const k = `${stem}|${skill}`;
  if (!firstCache.has(k)) {
    const grades = stem ? latestReleases.filter((r) => r.id.startsWith(`${stem}-grade-`) && assigned(r).some((x) => graph.byId.has(x.competency) && graph.evidenceTarget(x.competency) === skill)).map((r) => r.grade) : [];
    firstCache.set(k, grades.length ? Math.min(...grades) : graph.byId.has(skill) ? graph.get(skill).gradeRange[0] : null);
  }
  return firstCache.get(k)!;
}
/** BACKGROUND_GRADES in intervention.ts (question-supports@1): arithmetic learned this many classes before the problem's skill is
 *  background. Nearer arithmetic is already checked first by the search (a used skill near the problem's level, step-check@1). */
export const BACKGROUND = 3;
/** a support skill that is background arithmetic for the problem's own skill (by the skill graph: the problem's skill starts
 *  BACKGROUND or more classes after the support's last class) and that this learner's class has been taught (by the board's
 *  syllabus when the enrolment names one) */
export function taughtBefore(records: LearnerRecords, own: string, hasModule: (skill: string) => boolean) {
  const e = records.enrolments.at(-1) ?? null;
  const cur = e?.curriculum.id ?? null, grade = e?.grade ?? null;
  const ownStart = graph.byId.has(own) ? graph.get(own).gradeRange[0] : null;
  return (skill: string) => {
    if (skill === own || !hasModule(skill) || ownStart === null) return false;
    if (ownStart - graph.get(skill).gradeRange[1] < BACKGROUND) return false;
    const f = firstClass(skill, cur);
    return f !== null && (grade === null || f <= grade);
  };
}

export type StepFirst =
  | { ask: string; skill: string; key: string; stage: "probe" | "check" }
  | { teach: string; key: string; since: string }
  | { back: string; key: string }
  | { stop: string; key: string }
  | null;

export interface StepFirstDeps extends StepCheckDeps {
  /** a support skill taught to this learner before the problem's own skill */
  taught: (skill: string) => boolean;
}

/** the fresh question to ask on a key: typed before a choice, fewest other keys, then numbers closest in size to the problem's */
function pick(c: Candidate, d: StepFirstDeps, avoid: string): string | undefined {
  const found: { id: string; score: number }[] = [];
  for (const id of d.candidates(c.skill)) {
    if (id.replace(/:(mc|w)$/, "") === avoid || !keysOf(id, d).has(c.key) || !d.askable(id)) continue;
    const ks = keysOf(id, d).size;
    const steps = d.stepsOf(id.replace(/:(mc|w)$/, ""));
    const st = steps.map(nums).filter((x): x is number[] => !!x);
    const shape = c.whole && !steps.some((x) => x.op === "divide" && wholeDivision(nums(x))) ? 1 : 0;
    const size = st.length ? Math.max(...st.map((x) => Math.max(Math.abs(x[0]), Math.abs(x[1])))) : c.size;
    const typed = id.endsWith(":mc") ? 1 : 0;
    found.push({ id, score: shape * 1000 + typed * 100 + (ks - 1) * 10 + Math.abs(Math.log10(Math.max(1, size)) - Math.log10(Math.max(1, c.size))) });
    if (found.length >= 60) break;
  }
  return found.sort((x, y) => x.score - y.score)[0]?.id;
}

/** step-first@1 for one problem after its first wrong try (see the header) */
export function stepFirst(original: string, records: LearnerRecords, firstTryAt: string, d: StepFirstDeps): StepFirst {
  const base = original.replace(/:(mc|w)$/, "");
  const cands = gapCandidates(d.stepsOf(base), d.taught);
  if (!cands.length) return null;
  const onKey = (c: Candidate) => (a: Attempt) => a.at > firstTryAt && a.questionId.replace(/:(mc|w)$/, "") !== base && d.independent(a) && d.targetOf(a.questionId) === c.skill && keysOf(a.questionId, d).has(c.key);
  const unreadOn = (c: Candidate, after: string) => (records.unresolved ?? []).filter((u) => u.at > after && d.targetOf(u.questionId) === c.skill && keysOf(u.questionId, d).has(c.key)).length;
  let probed = 0;
  for (const c of cands) {
    const on = records.attempts.filter(onKey(c));
    const wrong = on.find((a) => !d.right(a));
    if (!wrong) {
      if (on.length) { probed++; continue; }
      if (probed >= PROBE_LIMIT) return null;
      if (unreadOn(c, firstTryAt) >= 2) continue;
      const q = pick(c, d, base);
      if (!q) continue;
      return { ask: q, skill: c.skill, key: c.key, stage: "probe" };
    }
    // the gap: this skill only, taught, then checked on the key alone
    const lessons = records.teaching.filter((t) => t.at > wrong.at && d.target(t.competency) === c.skill);
    if (!lessons.length) return { teach: c.skill, key: c.key, since: wrong.at };
    const last = lessons.at(-1)!.at;
    const after = on.filter((a) => a.at > last);
    if (after.some((a) => !d.right(a))) return lessons.length < LESSONS ? { teach: c.skill, key: c.key, since: wrong.at } : { stop: c.skill, key: c.key };
    if (after.length >= CHECKS) return { back: c.skill, key: c.key };
    if (unreadOn(c, last) >= 2) return after.length ? { back: c.skill, key: c.key } : { stop: c.skill, key: c.key };
    const q = pick(c, d, base);
    return q ? { ask: q, skill: c.skill, key: c.key, stage: "check" } : { back: c.skill, key: c.key };
  }
  return null;
}
