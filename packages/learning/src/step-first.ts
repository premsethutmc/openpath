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
 *                       (19 ÷ 2 = 9.5) is "division that does not come out whole": filed under the one of fraction division
 *                       (FR:divide, fraction-multiply: 19 ÷ 2 = 19/2) and decimal division (DP:divide, decimal-product) that the
 *                       learner's syllabus teaches first, of those it has taught (Tamil Nadu: fractions, Class 5, before
 *                       decimal division, Class 7); the fraction one when both come in the same class. A result that does not end (13 ÷ 6;
 *                       3 ÷ 17, a probability) is fraction division only, probed with the division itself written as a fraction
 *                       (division-as-fraction@1, family wdivf: "13 ÷ 6 = ?", 13/6 or 2 1/6). Whole-number quotients and
 *                       remainders keep whole-division@1 (long division, LD:1 / LD:2; integer division, IM:divide:n). A
 *                       times-table fact (both numbers 3 to 12, not 10) is probed last, at most FACT_KEYS of them, with the plain
 *                       fact ("4 × 7 = ?", family mul). Only background arithmetic is probed: a skill
 *                       BACKGROUND classes or more below the problem's own (nearer arithmetic is already checked first by the
 *                       search, question-supports@1), and taught to the learner's class (the board's syllabus when the
 *                       enrolment names one).
 *   the order           calculations whose result is not a whole number (non-whole division, decimals, fractions) first, then
 *                       regrouping, then the sign rules, then multi-digit multiplication and long division, then single
 *                       facts; step order within.
 *   the probe           ONE fresh question on exactly that key (typed first, the plain calculation first, fewest other keys,
 *                       numbers closest in size to the problem's own; never the same problem as one already answered). Right: the next key. At most PROBE_LIMIT keys are probed; all right (or nothing to
 *                       probe): recovery widens to its existing search, unchanged.
 *   the gap             a probe answered wrong alone: that skill only is taught (step-check lesson: established step:<key>),
 *                       then CHECKS fresh questions on the key alone; both right: back to the problem. A check wrong: another
 *                       explanation (up to LESSONS), then a person.
 *   facts-after-limit@1  PROBE_LIMIT bounds the other calculations; the problem's times-table facts (at most FACT_KEYS) are still
 *                       asked after it. Before, a problem with four other calculations never had its facts asked, and the search
 *                       that followed took ten to thirty questions to reach the times tables, if it reached them.
 *   neighbour-fact@1    a fact answered with the multiple next to it (7 × 7 = 56) is a slip in the table, not in one fact. When the
 *                       fact is not left to ask again as a plain fact (a square has no turned-round form), the check after the
 *                       explanation is a fact next to it in the same table (7 × 8, 7 × 6), which that slip would also get wrong.
 *   slip-fit@1          the calculations whose slip, in a well-known way, would give the learner's actual wrong answer are probed
 *                       first (slipFit below); nothing fits: the usual order.
 *   decimal-quotient@1  a division of decimals whose result does not end (1 ÷ 4.5 = 2/9) is fraction division, like 13 ÷ 6: probed
 *                       and checked with the whole-number division that has the same result (2 ÷ 9), not taught as decimal division.
 * Only for the problem's first wrong answer (after the return, recovery goes on as before). A single-gap learner is back at the
 * problem within PROBE_LIMIT + CHECKS + 1 questions after the first try. The search of a whole recovery is also capped per sitting (QUESTION_CAP): past it, the problem once more, then its own skill,
 * then a person.
 */
import { ARITHMETIC_OPS, isArithmetic } from "./step-model";
import { sameAnswer, type AnswerType } from "./answer-types";
import { assigned } from "./curriculum";
import { latestReleases } from "./curricula";
import { problemKeyOf } from "./families";
import { graph } from "./graph";
import type { Attempt, LearnerRecords } from "./records";
import { DEC_OPS, DEC_PROD, ends, FR_ADD, FR_MUL, IA, identity, IM, keysOf, LDIV, MDAS, MMUL, MT, opKey, operationSkill, promptStep, stepCheckContext, writtenStep, USES, type Step, type StepCheckDeps } from "./step-check";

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

/** the order gaps are probed in: results that are not whole numbers, regrouping, the sign rules, then the long methods.
 *  Multi-digit multiplication before long division: a long division multiplies and subtracts in its own working, so a wrong
 *  long-division probe cannot tell a multiplication slip from a division one; a multiplication probe has no division in it. */
const RANK = [DEC_PROD, FR_MUL, FR_ADD, DEC_OPS, MDAS, IM, IA, MMUL, LDIV, MT];
/** times-table facts probed, at most, in one problem (the first in step order), after every other calculation: a single fact is
 *  far more often right than the cause (step-check USES), so it is asked only when nothing else was found */
export const FACT_KEYS = 2;

const nums = (s: Pick<Step, "inputs" | "value">) => (s.inputs.length === 2 && s.inputs.every((x) => typeof x === "number" && Number.isFinite(x)) && typeof s.value === "number" ? [s.inputs[0] as number, s.inputs[1] as number, s.value] : null);
const isWhole = (x: number) => Math.abs(x - Math.round(x)) <= 1e-9;

/** a times-table fact worth a probe: both numbers from 3 to 12 and neither 10 (doubling, × 10 and × 1 are not where a fact slips) */
const hardFact = ([a, b]: number[]) => [a, b].every((x) => x >= 3 && x <= 12 && x !== 10);
/** the two numbers of a fact: 7 × 8 = 56 and 56 ÷ 7 = 8 are both the fact 7 × 8 (asked as "7 × 8 = ?", family mul) */
const factOf = ([a, b, v]: number[]): [number, number] => (v === a * b ? [a, b] : [b, v]);
/** decimal-quotient@1: a division of two positive decimals (at least one not whole, both ending) whose result does not end */
function unendingDecimalDivision(s: Pick<Step, "op" | "inputs" | "value" | "fractions">): boolean {
  const n = nums(s);
  if (!n || s.op !== "divide" || s.fractions) return false;
  const [a, b, v] = n;
  return a > 0 && b > 0 && !(isWhole(a) && isWhole(b)) && ends(a) && ends(b) && !ends(v) && Math.abs(a / b - v) <= 1e-9 * Math.max(1, v);
}
/** the whole-number division with the same result, in lowest terms (1 ÷ 4.5 is 2 ÷ 9); null when it is not a small one */
function sameDivision(v: number): [number, number] | null {
  for (let q = 2; q <= 99; q++) { const p = v * q; if (Math.abs(p - Math.round(p)) <= 1e-7 && Math.round(p) >= 1 && Math.round(p) <= 9999) return [Math.round(p), q]; }
  return null;
}
/** `skill`: the skill taught for the gap; `asks`: the skills and keys whose questions probe and check it (the gap's own, and for a
 *  division that does not come out whole, both fraction and decimal division of those taught: 27 ÷ 30 is the same slip) */
export interface Gap { skill: string; key: string; asks?: { skill: string; key: string }[] }
/** a support skill taught to this learner before the problem's own skill; `first`: the class that teaches it first */
export type Taught = ((skill: string) => boolean) & { first?: (skill: string) => number | null };
/**
 * The support skill and exact-operation key of one arithmetic step, as step-first probes it (null: nothing to probe). `taught`:
 * the skill is taught to this learner before the problem's own skill.
 */
export function stepGap(s: Pick<Step, "op" | "inputs" | "value" | "competency" | "fractions">, taught: Taught): Gap | null {
  const n = nums(s);
  if (!n) return null;
  if (identity(s)) return null;
  const [a, b, v] = n;
  // division that does not come out whole: a decimal or a fraction, by what the class has been taught
  if (s.op === "divide" && a > 0 && b > 1 && isWhole(a) && isWhole(b) && !isWhole(v) && Math.abs(a / b - v) <= 1e-9 * Math.max(1, v)) {
    // division-as-fraction@1: a result that does not end (13 ÷ 6; 3 ÷ 17, a probability) is fraction work only: probed with the
    // division itself written as a fraction (wdivf, "13 ÷ 6 = ?": 13/6 or 2 1/6; "3 ÷ 17 = ?": 3/17, not 0)
    if (!ends(v)) return taught(FR_MUL) ? { skill: FR_MUL, key: "FR:divide" } : null;
    const first = (k: string) => taught.first?.(k) ?? 0;
    const skill = [FR_MUL, DEC_PROD].filter(taught).sort((x, y) => first(x) - first(y))[0];
    const key = (k: string) => (k === DEC_PROD ? "DP:divide" : "FR:divide");
    return skill ? { skill, key: key(skill), asks: [FR_MUL, DEC_PROD].filter(taught).map((k) => ({ skill: k, key: key(k) })) } : null;
  }
  // decimal-quotient@1: a division of decimals whose result does not end (1 ÷ 4.5 = 2/9) cannot be written as a decimal either:
  // it is fraction division, like 13 ÷ 6 (division-as-fraction@1), not decimal division
  if (unendingDecimalDivision(s)) return taught(FR_MUL) ? { skill: FR_MUL, key: "FR:divide" } : null;
  const skill = operationSkill(s);
  if (!skill || !(USES.has(skill) || (skill === MT && hardFact(n))) || !taught(skill)) return null;
  const key = opKey({ ...s, competency: skill } as Step);
  return key ? { skill, key } : null;
}

/** `whole`: the step divides two whole numbers (19 ÷ 2); a probe of the same shape is asked first */
export interface Candidate extends Gap { size: number; whole: boolean; ends?: boolean; at?: [number, number]; fact?: [number, number] }
const wholeDivision = (x: number[] | null) => !!x && isWhole(x[0]) && isWhole(x[1]) && !isWhole(x[2]);
/**
 * running-pairs@1: a true sum or product of three or more numbers (9 × 5 × 24) is worked two numbers at a time, left to right
 * (9 × 5 = 45, then 45 × 24), and each of those is a calculation recovery can ask about. Any other step is itself.
 */
function runningPairs<T extends Pick<Step, "op" | "inputs" | "value" | "competency" | "fractions">>(s: T): (T | Pick<Step, "op" | "inputs" | "value" | "competency" | "fractions">)[] {
  if ((s.op !== "add" && s.op !== "multiply") || s.inputs.length < 3 || typeof s.value !== "number" || !s.inputs.every((x) => typeof x === "number" && Number.isFinite(x))) return [s];
  const xs = s.inputs as number[], run = ARITHMETIC_OPS[s.op].run, out: Pick<Step, "op" | "inputs" | "value" | "competency" | "fractions">[] = [];
  let t = xs[0];
  for (let i = 1; i < xs.length; i++) { const v = Number(run([t, xs[i]]).toPrecision(12)); out.push({ op: s.op, inputs: [t, xs[i]], value: v, competency: s.competency }); t = v; }
  return Math.abs(t - s.value) <= 1e-9 * Math.max(1, Math.abs(s.value)) ? out : [s];
}
/** the distinct keys a problem's steps would be probed on, in probing order */
export function gapCandidates(steps: readonly Pick<Step, "op" | "inputs" | "value" | "competency" | "fractions">[], taught: Taught, first: readonly string[] = []): Candidate[] {
  const out: Candidate[] = [];
  for (const s of steps.flatMap(runningPairs)) {
    const g = stepGap(s, taught);
    // slip-fit@1: a fact that fits the learner's wrong answer is kept beyond FACT_KEYS
    if (!g || out.some((c) => c.key === g.key) || (g.skill === MT && !first.includes(g.key) && out.filter((c) => c.skill === MT && !first.includes(c.key)).length >= FACT_KEYS)) continue;
    const n = nums(s)!;
    // decimal-quotient@1: probed with the whole-number division that has the same result (2 ÷ 9 for 1 ÷ 4.5)
    const same = unendingDecimalDivision(s) ? sameDivision(n[2]) : null;
    out.push({ ...g, size: Math.max(Math.abs(n[0]), Math.abs(n[1])), whole: s.op === "divide" && wholeDivision(n), ends: ends(n[2]), ...(s.op === "divide" && wholeDivision(n) ? { at: [n[0], n[1]] as [number, number] } : same ? { at: same } : {}), ...(g.skill === MT ? { fact: factOf(n) } : {}) });
  }
  const rank = (c: Candidate) => { const i = RANK.indexOf(c.skill); return i < 0 ? RANK.length : i; };
  // slip-fit@1: the calculations whose slip would give the learner's wrong answer first, then the usual order
  const fit = (c: Candidate) => { const i = first.indexOf(c.key); return i < 0 ? first.length : i; };
  return out.map((c, i) => ({ c, i })).sort((x, y) => fit(x.c) - fit(y.c) || rank(x.c) - rank(y.c) || x.i - y.i).map((x) => x.c);
}

/** A unit factor normally needs no diagnostic. When the submitted value specifically
 * loses its sign, a non-unit isolated exercise can check that sign independently. */
function signedGap(step: Step, taught: Taught): Gap | null {
  const n = nums(step);
  if (n && taught(IM) && (step.op === "multiply" || step.op === "divide") &&
      identity(step) && n[2] < 0 && n.every(Number.isSafeInteger) &&
      n[2] === (step.op === "multiply" ? n[0] * n[1] : n[0] / n[1]))
    return { skill: IM, key: `IM:${step.op}:1` };
  return stepGap(step, taught);
}

/** The submitted expression differs only in the signs of numeric terms. Each change
 * must match a negative result from a declared product or quotient. This nominates
 * an isolated probe; the original answer alone is never evidence for teaching. */
export function signProbeKey(expected: string, submitted: string, steps: readonly Step[], taught: Taught, type?: AnswerType): string | null {
  if (type) {
    const equal = (a: string, b: string) => a === b || sameAnswer(type, a, b);
    if (equal(expected, submitted)) return null;
    const predictions = steps.filter(s => s.ifSignLost !== undefined && equal(s.ifSignLost, submitted)
      && (s.op === "multiply" || s.op === "divide") && typeof s.value === "number" && s.value < 0);
    const keys = new Set(predictions.map(s => signedGap(s, taught)).filter(g => g?.skill === IM).map(g => g!.key));
    if (keys.size) return keys.size === 1 ? [...keys][0] : null;
  }
  const terms = (s: string) => {
    const text = s.replace(/\s+/g, "").replace(/−/g, "-");
    if (/^\([^()]+,[^()]+\)$/.test(text)) {
      const pair = text.slice(1, -1).split(",");
      if (pair.length === 2 && pair.every(v => /^[+-]?\d+(?:\/\d+)?$/.test(v))) return pair;
    }
    const parts = text.match(/[+-]?(?:\d+(?:\.\d+)?(?:\/\d+)?(?:x[²³⁴]?)?|x[²³⁴]?)/g);
    return parts?.join("") === text ? parts : null;
  };
  const before = terms(expected), after = terms(submitted);
  if (!before || !after || before.length !== after.length) return null;
  let keys: string[] | undefined;
  for (let i = 0; i < before.length; i++) {
    if (before[i] === after[i]) continue;
    if (!before[i].startsWith("-") || before[i].slice(1) !== after[i].replace(/^\+/, "")) return null;
    const coefficient = before[i].replace(/x[²³⁴]?$/, "");
    const [n, d = 1] = (coefficient === "-" ? "-1" : coefficient).split("/").map(Number);
    const matches = steps.filter(s => s.value === n / d && (s.op === "multiply" || s.op === "divide"))
      .map(s => signedGap(s, taught)).filter(g => g?.skill === IM);
    if (!matches.length) return null;
    const matchingKeys = new Set(matches.flatMap(g => g ? [g.key] : []));
    keys = keys ? keys.filter(key => matchingKeys.has(key)) : [...matchingKeys];
  }
  return keys?.length === 1 ? keys[0] : null;
}

/** Each result omits one outgoing carry in the declared column addition. */
function missedCarries(step: Step): number[] {
  const n = nums(step);
  if (step.op !== "add" || !n || !n.every(Number.isSafeInteger) || n[0] < 0 || n[1] < 0 || n[0] + n[1] !== n[2]) return [];
  const results: number[] = [];
  let carry = 0;
  for (let place = 1; place <= Math.max(n[0], n[1]); place *= 10) {
    carry = Math.floor((Math.floor(n[0] / place) % 10 + Math.floor(n[1] / place) % 10 + carry) / 10);
    if (carry) results.push(n[2] - 10 * place);
  }
  return results;
}
type LinkedStep = Step & { id?: string; from?: (string | null)[] };

/** Resolve a letter in the served options. Only an explicitly linked final equality
 * comparison can turn an altered intermediate sum into a choice prediction. */
function carryTarget(expected: string, submitted: string, steps: readonly LinkedStep[], options?: readonly string[]) {
  const last = steps.at(-1);
  if (!last?.id || expected === submitted) return null;
  if (!options) {
    const numeric = submitted.replace(/−/g, "-");
    if (!/^-?\d+$/.test(expected) || !/^-?\d+$/.test(numeric) || last.value !== Number(expected) || Number(numeric) === last.value) return null;
    const id = last.id;
    return (values: Map<string, number>) => values.get(id) === Number(numeric);
  }
  const comparison = steps.at(-2);
  const labels = comparison?.equalityOptions;
  if (!labels || !comparison.id || comparison.op !== "compare" || comparison.inputs.length !== 2 ||
      !comparison.inputs.every(v => typeof v === "number" && Number.isFinite(v)) ||
      last.op !== "choose the option" || last.from?.[0] !== comparison.id || labels.equal === labels.unequal ||
      ![labels.equal, labels.unequal].every(label => options.filter(text => text === label).length === 1)) return null;
  const option = (letter: string) => /^[A-D]$/.test(letter) ? options[letter.charCodeAt(0) - 65] : undefined;
  const correct = comparison.inputs[0] === comparison.inputs[1] ? labels.equal : labels.unequal;
  const selected = option(submitted);
  if (option(expected) !== correct || !selected || selected === correct) return null;
  return (values: Map<string, number>) => {
    const [left, right] = comparison.inputs.map((value, k) => values.get(comparison.from?.[k] ?? "") ?? value);
    return (left === right ? labels.equal : labels.unequal) === selected;
  };
}

export function carryProbe(expected: string, submitted: string, steps: readonly LinkedStep[], taught: Taught, options?: readonly string[]): Candidate | null {
  if (!taught(MDAS)) return null;
  const matches = carryTarget(expected, submitted, steps, options);
  if (!matches) return null;
  for (const [i, s] of steps.entries()) {
    if (!s.id) continue;
    for (const changed of missedCarries(s)) {
      const values = new Map([[s.id, changed]]);
      for (const next of steps.slice(i + 1)) {
        if (!next.id || !isArithmetic(next.op) || !next.from?.some(id => id && values.has(id))) continue;
        const inputs = next.inputs.map((v, k) => values.get(next.from?.[k] ?? "") ?? v);
        if (inputs.every((v): v is number => typeof v === "number")) values.set(next.id, ARITHMETIC_OPS[next.op].run(inputs));
      }
      if (matches(values)) return { skill: MDAS, key: "MA:add:carry", size: Math.max(Number(s.inputs[0]), Number(s.inputs[1])), whole: false };
    }
  }
  return null;
}
/**
 * slip-fit@1: which of the problem's own calculations, slipped on in a well-known way, would give the learner's actual wrong
 * answer. Each two-number calculation of the working (running-pairs@1) is redone with one known slip (a carry or a borrow left
 * out, a negative number subtracted or added as if it were positive, a lost minus in a product or quotient, the next multiple in
 * the table, only the units digit multiplied, the decimal point left out, the part after a whole quotient dropped); the rest of
 * the working is then redone from that result (by the step's declared links, otherwise by its value), and the final value is
 * compared with what the learner wrote. The same slip made at every calculation it applies to is tried too. The keys of the
 * calculations that fit are probed first (step order); nothing fits, or the answer is not a number the working ends in: the
 * usual order. This only orders the probes: the original answer alone is never evidence for teaching.
 */
const cleanNumber = (x: number) => (Number.isFinite(x) ? Number(x.toPrecision(12)) : x);
const nearly = (x: number, y: number) => Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));
const scalar = (text: string): number | null => {
  const t = text.trim().replace(/−/g, "-").replace(/\s+/g, "");
  if (/^[+-]?\d+(?:\.\d+)?$/.test(t)) return Number(t);
  const m = /^([+-]?\d+)\/(\d+)$/.exec(t);
  return m && Number(m[2]) !== 0 ? Number(m[1]) / Number(m[2]) : null;
};
const places = (x: number) => { const t = String(cleanNumber(Math.abs(x))); const i = t.indexOf("."); return i < 0 || t.includes("e") ? 0 : t.length - i - 1; };
const columns = (x: number) => String(x).split("").reverse().map(Number);
type Slipped = (op: string, a: number, b: number, v: number) => number[];
/** the known slips: each gives the wrong results it predicts for one calculation (none: it does not apply) */
const KNOWN_SLIPS: Slipped[] = [
  // a carry left out: every carry, or one
  (op, a, b, v) => { if (op !== "add" || ![a, b].every((x) => Number.isSafeInteger(x) && x >= 0)) return []; const x = columns(a), y = columns(b); let all = ""; for (let i = 0; i < Math.max(x.length, y.length); i++) all = String(((x[i] ?? 0) + (y[i] ?? 0)) % 10) + all; return [Number(all), ...missedCarries({ op: "add", inputs: [a, b], value: v } as Step)].filter((r) => r !== v); },
  // a borrow left out: the smaller digit taken from the larger in every column, or one borrow not paid back
  (op, a, b, v) => { if (op !== "subtract" || ![a, b].every(Number.isSafeInteger) || b <= 0 || a <= b) return []; const x = columns(a), y = columns(b); let all = ""; const one: number[] = []; let borrow = 0; for (let i = 0; i < x.length; i++) { all = String(Math.abs(x[i] - (y[i] ?? 0))) + all; borrow = x[i] - borrow < (y[i] ?? 0) ? 1 : 0; if (borrow) one.push(v + 10 ** (i + 1)); } return [Number(all), ...one].filter((r) => r !== v); },
  // a negative number subtracted as if it were positive; a positive number taken from a negative one by sizes
  (op, a, b) => (op === "subtract" && b < 0 ? [a + b] : op === "subtract" && a < 0 && b > 0 ? [-(Math.abs(a) - b), Math.abs(a) - b] : []),
  // a negative and a positive number added by adding their sizes
  (op, a, b) => (op === "add" && a !== 0 && b !== 0 && a < 0 !== b < 0 ? [-(Math.abs(a) + Math.abs(b)), Math.abs(a) + Math.abs(b)] : []),
  // the minus lost (or gained) in a product or quotient
  (op, a, b, v) => ((op === "multiply" || op === "divide") && v !== 0 && (a < 0 || b < 0) ? [-v] : []),
  // the next multiple in the same table
  (op, a, b, v) => { const whole = [a, b, v].every(Number.isSafeInteger); if (op === "multiply" && whole && [a, b].every((x) => Math.abs(x) >= 2 && Math.abs(x) <= 12)) { const s = Math.sign(v); return [Math.abs(a) * (Math.abs(b) + 1), (Math.abs(a) + 1) * Math.abs(b), Math.abs(a) * (Math.abs(b) - 1), (Math.abs(a) - 1) * Math.abs(b)].map((r) => s * r); } return op === "divide" && whole && Math.abs(b) >= 2 && Math.abs(b) <= 12 && Math.abs(v) <= 12 ? [v + Math.sign(v), v - Math.sign(v)] : []; },
  // only the units digit of the larger number multiplied
  (op, a, b, v) => { if (op !== "multiply" || ![a, b].every(Number.isSafeInteger)) return []; const [lo, hi] = [Math.abs(a), Math.abs(b)].sort((x, y) => x - y); return hi >= 10 && lo >= 1 && hi % 10 !== 0 ? [Math.sign(v) * lo * (hi % 10)] : []; },
  // the decimal point left out of a product
  (op, a, b, v) => (op === "multiply" && places(a) + places(b) > 0 ? [cleanNumber(v * 10 ** (places(a) + places(b)))] : []),
  // the part after the whole number of a quotient dropped
  (op, _a, _b, v) => (op === "divide" && !isWhole(v) ? [Math.trunc(v)] : []),
];
export interface SlipFit { keys: string[]; fits: boolean }
/** null: the answers are not numbers, or the working does not end in the answer (nothing can be said) */
export function slipFit(expected: string, submitted: string, steps: readonly LinkedStep[], taught: Taught): SlipFit | null {
  const want = scalar(expected), got = scalar(submitted);
  if (want === null || got === null || nearly(want, got)) return null;
  const end = steps.findLastIndex((s) => typeof s.value === "number" && nearly(s.value, want));
  if (end < 0) return null;
  const numeric = (s: LinkedStep) => isArithmetic(s.op) && typeof s.value === "number" && s.inputs.length >= 2 && s.inputs.every((x) => typeof x === "number" && Number.isFinite(x));
  if (!steps.slice(0, end + 1).some(numeric)) return null;
  const keys: string[] = [];
  let fits = false;
  // redo the working with `slip` applied at calculation (step `at`, running pair `pair`), or at every calculation (`at` < 0)
  const redo = (slip: Slipped, variant: number, at: number, pair: number): { value: number | undefined; first: Pick<Step, "op" | "inputs" | "value" | "competency" | "fractions"> | null } => {
    const changed = new Map<number, number>();
    let first: Pick<Step, "op" | "inputs" | "value" | "competency" | "fractions"> | null = null;
    for (let i = 0; i <= end; i++) {
      const s = steps[i];
      if (!numeric(s)) continue;
      const inputs = (s.inputs as number[]).map((x, k) => {
        const from = s.from?.[k];
        if (s.from) { const j = from ? steps.findIndex((t) => t.id === from) : -1; return j >= 0 && changed.has(j) ? changed.get(j)! : x; }
        for (const [j, y] of changed) if (nearly(steps[j].value as number, x)) return y;
        return x;
      });
      const run = ARITHMETIC_OPS[s.op as keyof typeof ARITHMETIC_OPS].run;
      const running = (s.op === "add" || s.op === "multiply") && inputs.length >= 3;
      let t = running ? inputs[0] : NaN, value: number;
      const one = (a: number, b: number, k: number) => {
        const v = cleanNumber(run([a, b]));
        if (at >= 0 ? at !== i || pair !== k : false) return v;
        const r = slip(s.op, a, b, v);
        const w = r[at >= 0 ? variant : 0];
        if (w === undefined || nearly(w, v)) return v;
        first ??= { op: s.op, inputs: [(s.inputs as number[]).length === 2 || !running ? (s.inputs[0] as number) : a, (s.inputs as number[]).length === 2 || !running ? (s.inputs[1] as number) : b], value: v, competency: s.competency, fractions: s.fractions };
        return w;
      };
      if (running) { for (let k = 1; k < inputs.length; k++) t = one(t, inputs[k], k - 1); value = t; }
      else if (inputs.length === 2) value = one(inputs[0], inputs[1], 0);
      else value = cleanNumber(run(inputs));
      if (!nearly(value, s.value as number)) changed.set(i, value);
    }
    return { value: changed.get(end), first };
  };
  const note = (r: ReturnType<typeof redo>) => {
    if (r.value === undefined || !r.first || !nearly(r.value, got)) return;
    fits = true;
    const key = stepGap(r.first, taught)?.key;
    if (key && !keys.includes(key)) keys.push(key);
  };
  for (const slip of KNOWN_SLIPS) {
    for (let i = 0; i <= end; i++) {
      const s = steps[i];
      if (!numeric(s)) continue;
      const pairs = (s.op === "add" || s.op === "multiply") && s.inputs.length >= 3 ? s.inputs.length - 1 : 1;
      for (let k = 0; k < pairs; k++) for (let variant = 0; variant < 5; variant++) note(redo(slip, variant, i, k));
    }
    note(redo(slip, 0, -1, 0));
  }
  return { keys, fits };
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
/** Isolated arithmetic probes can check a step taught two grades earlier. The prerequisite
 * search uses its own three-grade boundary to order the broader walk. */
export const BACKGROUND = 2;
/** a support skill that is background arithmetic for the problem's own skill (by the skill graph: the problem's skill starts
 *  BACKGROUND or more classes after the support's last class) and that this learner's class has been taught (by the board's
 *  syllabus when the enrolment names one) */
export function taughtBefore(records: LearnerRecords, own: string, hasModule: (skill: string) => boolean): Taught {
  const e = records.enrolments.at(-1) ?? null;
  const cur = e?.curriculum.id ?? null, grade = e?.grade ?? null;
  const ownStart = graph.byId.has(own) ? graph.get(own).gradeRange[0] : null;
  const taught: Taught = (skill: string) => {
    if (skill === own || !hasModule(skill) || ownStart === null) return false;
    if (ownStart - graph.get(skill).gradeRange[1] < BACKGROUND) return false;
    const f = firstClass(skill, cur);
    return f !== null && (grade === null || f <= grade);
  };
  taught.first = (skill: string) => firstClass(skill, cur);
  return taught;
}

export type StepFirst =
  | { ask: string; skill: string; key: string; stage: "probe" | "check" }
  | { teach: string; key: string; since: string }
  | { back: string; key: string; verified: boolean }
  | { stop: string; key: string }
  | null;

export interface StepFirstDeps extends StepCheckDeps {
  /** a support skill taught to this learner before the problem's own skill */
  taught: Taught;
  /** a question's prompt (to prefer the plain calculation) */
  prompt?: (qid: string) => string;
  choice?: (qid: string) => boolean;
  /** A missed carry could produce the chosen option in this episode. */
  choiceCarry?: boolean;
  /** slip-fit@1: the keys of the calculations whose known slip gives the learner's wrong answer, probed first */
  fits?: readonly string[];
  detects?: (wrong: Attempt, check: string) => boolean;
  lessonExamples?: (lesson: LearnerRecords["teaching"][number]) => string[];
}

/** the fresh question to ask on a key: typed before a choice, fewest other keys, then numbers closest in size to the problem's */
const asks = (c: Gap) => c.asks ?? [{ skill: c.skill, key: c.key }];
/** a question asks this gap: of one of its skills, with that skill's key */
const asksGap = (c: Gap, d: StepFirstDeps, qid: string) => asks(c).some((x) => d.targetOf(qid) === x.skill && keysOf(qid, d).has(x.key));
/** An isolated calculation can be printed by several question families. Use its operands
 * as well as its question identity when deciding whether the child has seen it. */
function isolatedCalculation(id: string, d: StepFirstDeps) {
  const prompt = (d.prompt?.(id)?.trim() ?? "").replace(/ \(Write the answer as a fraction(?: or a mixed number)?\.\)$/, "");
  if (!/^(?:Work out )?[()−\d][()−×÷+\d./\s]*(?:=\s*\?|\.)$/.test(prompt)) return null;
  const target = d.targetOf(id);
  const skill = target === "MATH.number.addition-regroup" || target === "MATH.number.subtraction-regroup" ? MDAS : target;
  const step = promptStep(prompt, skill) ?? writtenStep(prompt, skill);
  if (!step) return null;
  const operands = [...step.inputs] as number[];
  if (step.op === "multiply" || step.op === "add") operands.sort((a, b) => a - b);
  return { step, key: opKey({ ...step, competency: skill }), identity: [step.op, ...operands].join("|") };
}
/** Includes facts given as intermediate results in a guided prompt, in either operand order. */
export function shownMultiplicationFacts(prompt: string): string[] {
  return [...prompt.matchAll(/(?<![.\d−-])(\d+) (?:×|rows of) (\d+)(?![.\d])/g)].map(m =>
    ["multiply", ...[Number(m[1]), Number(m[2])].sort((x, y) => x - y)].join("|"));
}
type Exposures = { at: string; questionId: string }[];

function arithmeticExposures(records: LearnerRecords, d: StepFirstDeps): Exposures {
  return [...records.attempts, ...records.unresolved, ...(records.pending ?? []),
    ...records.teaching.flatMap(t => (d.lessonExamples?.(t) ?? []).map(questionId => ({ at: t.at, questionId })))];
}

function freshChecks(attempts: Attempt[], exposures: Exposures, d: StepFirstDeps, accepts: (id: string, key: string) => boolean) {
  const identities = new Set<string>();
  for (const a of attempts) {
    const calc = isolatedCalculation(a.questionId, d);
    if (!calc?.key || !d.independent(a) || !accepts(a.questionId, calc.key)) continue;
    if (!d.right(a)) return false;
    if (exposures.some(old => old.at < a.at && (problemKeyOf(old.questionId) === problemKeyOf(a.questionId) ||
      isolatedCalculation(old.questionId, d)?.identity === calc.identity || shownMultiplicationFacts(d.prompt?.(old.questionId) ?? "").includes(calc.identity)))) continue;
    identities.add(calc.identity);
  }
  return identities.size >= CHECKS;
}

/** The prerequisite walk can return after support without establishing repair.
 * For a sign or a regrouping error, check the same operation on two new examples. */
/** A numerical miss on one small product does not establish an operation-wide error. */
export function isolatedRecallKey(attempt: Attempt, prompt: string): string | null {
  if (!/^\s*\d+ × \d+ = \?\s*$/.test(prompt) || !/^\d+$/.test(attempt.response.trim())) return null;
  const step = promptStep(prompt, MT);
  if (!step) return null;
  const [a, b] = step.inputs.map(Number);
  const answer = Number(attempt.response);
  if ([a,b].some(n => n < 2 || n > 12) || [a*b, a+b, a*b+a, a*b+b].includes(answer)) return null;
  return opKey(step);
}

function sensitive(wrong: Attempt, id: string, d: StepFirstDeps): boolean {
  if (id.endsWith(":mc") || d.choice?.(id) || wrong.questionId.endsWith(":mc") || d.choice?.(wrong.questionId)) return false;
  const recall = d.targetOf(wrong.questionId) === MT && isolatedRecallKey(wrong, d.prompt?.(wrong.questionId) ?? "");
  if (recall) return isolatedCalculation(id, d)?.key === recall && isolatedCalculation(id, d)?.step.op === "multiply";
  const before = isolatedCalculation(wrong.questionId, d)?.step;
  const check = isolatedCalculation(id, d)?.step;
  if (before && check && typeof before.value === "number" && typeof check.value === "number") {
    const response = wrong.response.trim().replace(/−/g, "-");
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(response)) return false;
    const observed = Number(response);
    if (before.op !== check.op) return false;
    if (d.choiceCarry && before.op === "add" && missedCarries(before).includes(observed)) {
      // Verify the same outgoing column as the independent miss. For 882 + 94
      // answered as 876, dropping a carry worth 100 must change the check.
      return missedCarries(check).includes(check.value - (before.value - observed));
    }
    if (before.value < 0 && observed === -before.value)
      return check.value < 0 && before.inputs.filter(x => Number(x) < 0).length === check.inputs.filter(x => Number(x) < 0).length;
    if (before.op === "multiply" && !before.fractions && !check.fractions) {
      const decimalProduct = (s: Step) => {
        const operands = s.inputs.map(String);
        if (operands.length !== 2 || !operands.every(x => /^\d+(?:\.\d+)?$/.test(x))) return null;
        const places = operands.map(x => x.split(".")[1]?.length ?? 0).sort((a,b) => b-a);
        const product = operands.map(x => BigInt(x.replace(".", ""))).reduce((a,b) => a*b);
        return { places, product, whole: product % (10n ** BigInt(places[0] + places[1])) === 0n };
      };
      const diagnosed = decimalProduct(before);
      if (diagnosed && diagnosed.places[0] && observed !== before.value && observed === Number(diagnosed.product)) {
        const next = decimalProduct(check);
        // A check within the observed place values can distinguish this error without
        // introducing finer decimals or a second decimal operand. Use exact divisibility
        // so a whole product such as 0.29 × 100 never becomes a check through roundoff.
        return !!next && !next.whole && next.places.every((n,i) => n <= diagnosed.places[i]);
      }
    }
    if (before.op === "multiply" && before.inputs.every(x => Number.isInteger(x) && Number(x) > 1)
        && observed === before.value + Number(before.inputs[0]))
      return check.inputs.every(x => Number.isInteger(x) && Number(x) > 1);
    if (before.op === "divide" && !Number.isInteger(before.value) && observed === Math.trunc(before.value))
      return !Number.isInteger(check.value);
  }
  return !!d.detects?.(wrong, id);
}

export function verifiedArithmeticSupport(original: string, skill: string, records: LearnerRecords, first: string, lesson: string, d: StepFirstDeps, before?: string): boolean {
  const target = d.target(skill);
  const wrong = records.attempts.filter(a => a.at >= first && a.at < lesson && d.independent(a) && !d.right(a)
    && d.targetOf(a.questionId) === target);
  const after = records.attempts.filter(a => a.at > lesson && (!before || a.at < before) && d.targetOf(a.questionId) === target);
  if (after.some(a => !a.hints && !a.solution && a.activity !== "guided" && !d.right(a))) return false;
  const exposures = arithmeticExposures(records, d);
  const identity = (id: string) => isolatedCalculation(id, d)?.identity ?? problemKeyOf(id);
  return wrong.some(w => {
    const checks = new Set<string>();
    for (const a of after) {
      if (a.questionId === original || !d.independent(a) || !d.right(a) || !sensitive(w, a.questionId, d)) continue;
      const key = identity(a.questionId);
      if (exposures.some(e => e.at < a.at && (identity(e.questionId) === key || problemKeyOf(e.questionId) === problemKeyOf(a.questionId) || shownMultiplicationFacts(d.prompt?.(e.questionId) ?? "").includes(key)))) continue;
      checks.add(key);
    }
    return checks.size >= CHECKS;
  });
}
/** a plain whole-number division in the prompt ("27 ÷ 30 = ?"): the slip itself, nothing around it */
const plainDivision = (d: StepFirstDeps, id: string) => d.stepsOf(id.replace(/:(mc|w)$/, "")).some((x) => x.op === "divide" && wholeDivision(nums(x))) && /^\s*\d+ ÷ \d+ = \?/.test(d.prompt?.(id) ?? "");
/**
 * division-as-fraction@1: the questions that ask a whole-number division whose result does not end (13 ÷ 6) on its own, written
 * as a fraction (family wdivf): the problem's own division first, then the same divisor with the dividends next to it, then the
 * divisors next to it, every one not ending either and on the same side of 1. No module's pool asks it (a fraction question writes 13/6, it does not divide).
 */
/** the numbers family wdivf asks (its reject) */
const WDIVF = { a: 9999, b: 99 };
export function divisionProbes(a: number, b: number): string[] {
  const out: string[] = [];
  // the same side of 1 as the problem's own (above it, a whole part to keep; below it, a fraction of one)
  const add = (x: number, y: number) => { if (y >= 2 && y <= WDIVF.b && x >= 1 && x <= WDIVF.a && x > y === a > b && x % y !== 0 && !ends(x / y) && !out.includes(`gen:wdivf:${x},${y}`)) out.push(`gen:wdivf:${x},${y}`); };
  add(a, b);
  for (let k = 1; k <= 12; k++) { add(a + k, b); add(a - k, b); }
  for (let k = 1; k <= 6; k++) for (const y of [b + k, b - k]) for (let x = a; x <= a + y; x++) add(x, y);
  return out.slice(0, 30);
}
/** a plain times-table fact in the prompt ("4 × 7 = ?"), not a missing number or a fact built from others */
const plainFact = (d: StepFirstDeps, id: string) => /^\s*\d+ [×÷] \d+ = \?\s*$/.test(d.prompt?.(id) ?? "");
function pick(c: Candidate, d: StepFirstDeps, avoid: string, seen: ReadonlySet<string> = new Set(), check = false, wrong?: Attempt): string | undefined {
  const found: { id: string; score: number }[] = [];
  const own = c.at && c.ends === false && c.key === "FR:divide" ? divisionProbes(c.at[0], c.at[1]) : c.fact ? [`gen:mul:${c.fact[0]},${c.fact[1]}`, `gen:mul:${c.fact[1]},${c.fact[0]}`] : [];
  // at most 60 fresh questions of each skill that asks the gap are weighed
  for (const id of [...own, ...asks(c).flatMap((x) => d.candidates(x.skill).filter((q) => keysOf(q, d).has(x.key) && d.askable(q)).slice(0, 60))]) {
    // freshness@2: never the same problem as one already answered since the first try (4 × 8 after 8 × 4 in the same family)
    if (id.replace(/:(mc|w)$/, "") === avoid || !d.askable(id) || found.some((f) => f.id === id) || seen.has(problemKeyOf(id)) || (check && seen.has(isolatedCalculation(id, d)?.identity ?? ""))) continue;
    if (check && !asks(c).some(g => g.key === isolatedCalculation(id, d)?.key)) continue;
    const ks = keysOf(id, d).size;
    const steps = d.stepsOf(id.replace(/:(mc|w)$/, ""));
    const st = steps.map(nums).filter((x): x is number[] => !!x);
    // the same shape: a whole-number division whose result ends (or does not) as the problem's did (19 ÷ 2; 13 ÷ 6)
    const shape = c.whole && !steps.some((x) => x.op === "divide" && wholeDivision(nums(x)) && ends(nums(x)![2]) === c.ends) ? 1 : 0;
    const size = st.length ? Math.max(...st.map((x) => Math.max(Math.abs(x[0]), Math.abs(x[1])))) : c.size;
    const typed = id.endsWith(":mc") ? 1 : 0;
    const plain = (c.whole && plainDivision(d, id)) || (c.skill === MT && plainFact(d, id)) ? -50 : 0;
    found.push({ id, score: (wrong && !sensitive(wrong, id, d) ? 10000 : 0) + shape * 1000 + plain + typed * 100 + (ks - 1) * 10 + Math.abs(Math.log10(Math.max(1, size)) - Math.log10(Math.max(1, c.size))) });
  }
  return found.sort((x, y) => x.score - y.score)[0]?.id;
}

/**
 * neighbour-fact@1: the wrong answer to a plain fact was a multiple next to the right one in the same table (7 × 7 = 56, which is
 * 7 × 8): the learner counted one group too many or too few. That is a slip in the table, not in one fact, so after the
 * explanation a fact next to it in the same table is a fresh check that this slip would also get wrong.
 */
function neighbouringMultiple(wrong: Attempt, d: StepFirstDeps): boolean {
  const step = isolatedCalculation(wrong.questionId, d)?.step, text = wrong.response.trim();
  if (!step || step.op !== "multiply" || !/^\d+$/.test(text)) return false;
  const [a, b] = step.inputs.map(Number);
  return [a * b + a, a * b + b, a * b - a, a * b - b].includes(Number(text)) && Number(text) !== a * b;
}
/** the plain facts next to a × b in its two tables (family mul), nearest first; both numbers 3 to 9 before the 11 and 12 times
 *  facts, never × 10 or below × 3 (hardFact) */
export function neighbourFacts([a, b]: [number, number]): string[] {
  const out: { id: string; rank: number }[] = [];
  for (const k of [1, -1, 2, -2]) for (const [x, y, moved] of [[a, b + k, b + k], [a + k, b, a + k]]) {
    if (!hardFact([x, y]) || out.some((o) => o.id === `gen:mul:${x},${y}` || o.id === `gen:mul:${y},${x}`)) continue;
    out.push({ id: `gen:mul:${x},${y}`, rank: (moved > 9 ? 10 : 0) + Math.abs(k) });
  }
  return out.map((o, i) => ({ ...o, i })).sort((p, q) => p.rank - q.rank || p.i - q.i).map((o) => o.id);
}

/** step-first@1 for one problem after its first wrong try (see the header) */
export function stepFirst(original: string, records: LearnerRecords, firstTryAt: string, d: StepFirstDeps, preferred?: Candidate, onlyPreferred = true): StepFirst {
  const base = original.replace(/:(mc|w)$/, "");
  const onlyKey = onlyPreferred ? preferred?.key : undefined;
  const normal = onlyKey ? [] : gapCandidates(d.stepsOf(base), d.taught, d.fits ?? []);
  const own = graph.byId.get(d.targetOf(original));
  const atBoundary = (skill: string) => {
    const support = graph.byId.get(skill);
    return !!own && !!support && own.gradeRange[0] - support.gradeRange[1] === BACKGROUND;
  };
  // If only one integer-product probe will be asked, a mixed-sign product can
  // expose a lost minus. Two negative factors give a positive answer even if
  // both signs are ignored. Keep other skills and explicitly nominated keys in order.
  if (atBoundary(IM)) {
    const mixed = normal.findIndex(c => c.key === "IM:multiply:1");
    const twoNegatives = normal.findIndex(c => c.key === "IM:multiply:2");
    if (twoNegatives >= 0 && mixed > twoNegatives)
      [normal[twoNegatives], normal[mixed]] = [normal[mixed], normal[twoNegatives]];
  }
  const cands = preferred ? [preferred, ...normal.filter(c => c.key !== preferred.key)] : normal;
  if (!cands.length) return null;
  const onKey = (c: Candidate) => (a: Attempt) => a.at > firstTryAt && a.questionId.replace(/:(mc|w)$/, "") !== base && d.independent(a) && asksGap(c, d, a.questionId) && (!onlyKey || isolatedCalculation(a.questionId, d)?.key === onlyKey);
  const unreadOn = (c: Candidate, after: string) => (records.unresolved ?? []).filter((u) => u.at > after && asksGap(c, d, u.questionId)).length;
  const exposures = arithmeticExposures(records, d);
  const seen = new Set(exposures.flatMap(a => [problemKeyOf(a.questionId), isolatedCalculation(a.questionId, d)?.identity ?? "", ...shownMultiplicationFacts(d.prompt?.(a.questionId) ?? "")]));
  let probed = 0;
  for (const c of cands) {
    const on = records.attempts.filter(onKey(c));
    const wrong = on.find((a) => !d.right(a));
    if (wrong && d.choiceCarry && preferred?.key === c.key && c.skill === MDAS) {
      const step = isolatedCalculation(wrong.questionId, d)?.step;
      if (!step || !/^\d+$/.test(wrong.response.trim()) || !missedCarries(step).includes(Number(wrong.response))) return null;
    }
    if (wrong && preferred?.key === c.key && c.skill === IM) {
      // An isolated wrong answer can refute the proposed sign error: e.g. 0 on
      // (−4) × 3 is different from losing the minus and answering 12.
      const calculation = promptStep(d.prompt?.(wrong.questionId) ?? "", IM);
      if (!calculation || typeof calculation.value !== "number" ||
          !/^\+?\d+(?:\.\d+)?$/.test(wrong.response.trim()) ||
          Number(wrong.response) !== -calculation.value) return null;
    }
    if (!wrong) {
      if (on.length) { probed++; continue; }
      // A right diagnostic already sampled this recently taught skill in this episode.
      // Move on without claiming repair or asking about another operation on that skill.
      if (atBoundary(c.skill) &&
          records.attempts.some(a => a.at > firstTryAt && a.context === stepCheckContext(original) &&
            a.activity === "diagnostic" && d.independent(a) && d.right(a) && d.targetOf(a.questionId) === c.skill)) continue;
      // facts-after-limit@1: PROBE_LIMIT bounds the other calculations. The problem's times-table facts (at most FACT_KEYS, one
      // short question each) are still asked after it: the search that follows costs far more questions than they do
      if (probed >= PROBE_LIMIT && c.skill !== MT) continue;
      if (unreadOn(c, firstTryAt) >= 2) continue;
      const q = pick(c, d, base, seen, !!onlyKey);
      if (!q) continue;
      return { ask: q, skill: c.skill, key: c.key, stage: "probe" };
    }
    // the gap: this skill only, taught, then checked on the key alone
    const lessons = records.teaching.filter((t) => t.at > wrong.at && d.target(t.competency) === c.skill);
    if (!lessons.length) return { teach: c.skill, key: c.key, since: wrong.at };
    const last = lessons.at(-1)!.at;
    // An isolated recall miss identifies only this commuted fact. Another product is
    // insensitive; the same product is already exposed. Leave verification open.
    if (c.skill === MT && isolatedRecallKey(wrong, d.prompt?.(wrong.questionId) ?? ""))
      return { back: c.skill, key: c.key, verified: false };
    // neighbour-fact@1: answers to the facts next to it in the same table, asked after the explanation, count with the fact's own
    const near = c.skill === MT && c.fact && neighbouringMultiple(wrong, d) ? neighbourFacts(c.fact) : [];
    const after = near.length ? records.attempts.filter((a) => a.at > last && (onKey(c)(a) || (near.includes(a.questionId) && d.independent(a)))) : on.filter((a) => a.at > last);
    if (after.some((a) => !d.right(a))) return lessons.length < LESSONS ? { teach: c.skill, key: c.key, since: wrong.at } : { stop: c.skill, key: c.key };
    if (freshChecks(after, exposures, d, (id, key) => asks(c).some(g => g.skill === d.targetOf(id) && g.key === key)))
      return { back: c.skill, key: c.key, verified: true };
    if (unreadOn(c, last) >= 2) return after.length ? { back: c.skill, key: c.key, verified: false } : { stop: c.skill, key: c.key };
    // A previously seen mathematical fact in another presentation can still be
    // practised. Exhausting that practice can route back, but cannot mark repair.
    const fresh = pick(c, d, base, seen, true, wrong), practice = after.length < CHECKS ? pick(c, d, base, seen) : undefined;
    // neighbour-fact@1: no fresh question on the fact itself, and the fact is not left to ask again as a plain fact either
    const neighbour = !fresh && after.length < CHECKS && !(practice && plainFact(d, practice))
      ? near.find((id) => d.askable(id) && !seen.has(problemKeyOf(id)) && !seen.has(isolatedCalculation(id, d)?.identity ?? "")) : undefined;
    const q = fresh ?? neighbour ?? practice;
    return q ? { ask: q, skill: c.skill, key: c.key, stage: "check" } : { back: c.skill, key: c.key, verified: false };
  }
  return null;
}
