/**
 * step-check@1: recovery checks the exact operation a problem's step uses, not only the whole skill it belongs to.
 *
 *   operation tags   An arithmetic step (two numbers in, one number out) is tagged by the operation it really performs:
 *                    a product or quotient with a negative number is integer multiplication, a sum or difference with a
 *                    negative number (or a difference below zero) is integer addition, a product of two numbers up to 12
 *                    is a multiplication fact, a larger one is multi-digit multiplication, a whole-number quotient of two
 *                    numbers up to 12 is a fact, a larger one is long division. (4 × (−20) in b² − 4ac is not a times-table fact.)
 *                    A quotient or remainder step (61 ÷ 60 = 1 r 1) is tagged and keyed as that division (whole-division@1).
 *                    Only steps already tagged with one of these arithmetic skills are retagged.
 *   operation keys   Within a support skill, the exact thing a step needs: the fact 7 × 8 (from 56 ÷ 7 too), or "a product
 *                    with one negative factor", or "subtracting a negative number".
 *   the check        When a problem is wrong and a skill it uses is already shown on the whole, that skill is skipped only
 *                    if the learner's latest answer alone on the step's own key (after the problem's first try) is right.
 *                    Otherwise one fresh question of that skill on that key is asked; two wrong on it alone (since the
 *                    problem's first try, or since the last lesson on the skill) is a gap: the skill is taught (another
 *                    explanation each time), then checked again on the key. A key no question can check is skipped, as before.
 */
import type { Attempt, LearnerRecords } from "./records";

export const IM = "MATH.number.integer-multiply";
export const IA = "MATH.number.integer-add";
export const MT = "MATH.number.multiplication-tables";
export const MMUL = "MATH.number.multi-multiplication";
export const LDIV = "MATH.number.long-division";
export const OO = "MATH.number.order-of-operations";
// exact-ops@1: the other arithmetic a step can really perform (hidden-arithmetic@2, item 10)
export const MDAS = "MATH.number.multi-digit-add-subtract";
export const DEC_OPS = "MATH.number.decimal-operations";
export const DEC_PROD = "MATH.number.decimal-product";
export const FR_ADD = "MATH.number.fraction-add";
export const FR_MUL = "MATH.number.fraction-multiply";
/** the skills a step of another skill may record in `uses`: the sign rules (operation-tags@2) and, exact-ops@1, multi-digit
 *  multiplication and division, addition and subtraction that regroup, decimals and fractions. A single times-table fact inside
 *  another skill's step is not escalated (it is far more often right than the cause). */
export const USES = new Set([IM, IA, MMUL, LDIV, MDAS, DEC_OPS, DEC_PROD, FR_ADD, FR_MUL]);
/** The arithmetic competencies whose step tags are set by the operation (operation-tags@1). */
export const ARITHMETIC = new Set([IM, IA, MT, MMUL, LDIV]);
export const STEP_CHECK = "step:";
export const stepCheckContext = (original: string) => `step-check:${original}`;

export type Step = {
  ifSignLost?: string;
  equalityOptions?: { equal: string; unequal: string };
  op: string; competency: string; inputs: readonly unknown[]; value: unknown; uses?: string;
  /** written-fractions@1: the numbers are written as fractions ("1/2 + 1/4", "6 × 3/4"), so the step is fraction work even though,
   *  as numbers, they end (0.5, 0.25). Only a calculation read from a prompt sets it: a step carries numbers, and 0.5 alone cannot
   *  say whether the child saw 1/2 or 0.5. */
  fractions?: boolean;
};
const nums = (s: Pick<Step, "inputs" | "value">): [number, number, number] | null =>
  s.inputs.length === 2 && s.inputs.every((x) => typeof x === "number" && Number.isFinite(x)) && typeof s.value === "number" ? [s.inputs[0] as number, s.inputs[1] as number, s.value] : null;
const RESULT: Record<string, (a: number, b: number) => number> = { multiply: (a, b) => a * b, divide: (a, b) => a / b, add: (a, b) => a + b, subtract: (a, b) => a - b };
/**
 * whole-division@1: a whole-number division with a remainder (step-model `quotient`, `remainder`: 61 ÷ 60 is 1 r 1, 3,260 paise
 * are 32 rupees and 60 paise) is the same work as an exact division of those numbers: the same skill (a fact when the divisor and
 * the quotient are at most 12, else long division; integer division when signed) and the same exact-operation key, so the exact
 * division questions that check that key (MT:6x7 from 45 ÷ 7 = 6 r 3, LD:2 from 457 ÷ 60) can be asked about it. A remainder is
 * the same division's work. Only whole numbers, a divisor above 0 and a true value; a quotient of 0 (5 ÷ 7: 0 r 5) and ÷ 1 are
 * nothing to work out.
 */
const WHOLE: Record<string, (a: number, b: number) => number> = { quotient: (a, b) => Math.floor(a / b), remainder: (a, b) => ((a % b) + b) % b };
/** the quotient of a true, non-trivial whole-number division step (null: not one) */
function wholeQuotient(s: Pick<Step, "op" | "inputs" | "value">): number | null {
  const n = nums(s), f = WHOLE[s.op];
  if (!n || !f || !n.every(Number.isInteger) || n[1] <= 0 || f(n[0], n[1]) !== n[2]) return null;
  const q = Math.floor(n[0] / n[1]);
  return q === 0 || n[1] === 1 ? null : q;
}

/** operation-tags@1: the competency this arithmetic step exercises, from its operation and its numbers (null: not arithmetic). */
export function arithmeticTag(s: Pick<Step, "op" | "inputs" | "value">): string | null {
  if (WHOLE[s.op]) {
    const q = wholeQuotient(s);
    if (q === null) return null;
    const [a, b] = s.inputs as number[];
    return a < 0 ? IM : b <= 12 && q <= 12 ? MT : LDIV;
  }
  const n = nums(s), f = RESULT[s.op];
  if (!n || !f || Math.abs(f(n[0], n[1]) - n[2]) > 1e-9) return null;
  const [a, b, v] = n;
  if (s.op === "multiply" || s.op === "divide") {
    if (a < 0 || b < 0) return IM;
    if (![a, b, v].every(Number.isInteger)) return null;
    if (s.op === "multiply") return a <= 12 && b <= 12 ? MT : MMUL;
    return b >= 1 && b <= 12 && v <= 12 ? MT : LDIV;
  }
  return a < 0 || b < 0 || (s.op === "subtract" && a < b) ? IA : null;
}
const whole = (x: number) => Math.abs(x - Math.round(x)) <= 1e-9;
/** a number that ends within four decimal places is a decimal (2.5); one that does not is a fraction (1/3) */
export const ends = (x: number) => whole(x * 1e4);
const places = (x: number) => String(Math.round(Math.abs(x))).length;
/** a carry (a + b) or a borrow (a − b, a ≥ b) when the whole numbers are written in columns */
function regroup(op: string, a: number, b: number): boolean {
  for (let x = Math.round(a), y = Math.round(b); x > 0 || y > 0; x = Math.floor(x / 10), y = Math.floor(y / 10)) if (op === "add" ? (x % 10) + (y % 10) >= 10 : x % 10 < y % 10) return true;
  return false;
}
/** × 1, × 0, ÷ 1, 0 ÷ n, n ÷ n, + 0, − 0: nothing to work out, whatever the size of the other number (49 × 1 is not multi-digit work) */
export function identity(s: Pick<Step, "op" | "inputs">): boolean {
  const [a, b] = s.inputs as number[];
  return s.op === "multiply" ? a === 0 || b === 0 || a === 1 || b === 1 : s.op === "divide" || WHOLE[s.op] ? b === 1 || a === 0 || a === b : a === 0 || b === 0;
}
/**
 * exact-ops@1: the arithmetic skill a step's operation exercises, wider than operation-tags@1. The sign rules and whole-number
 * products and quotients are arithmeticTag's, unchanged. Beyond them: an operand that does not end (1/3) is fraction work, one
 * that ends (2.5) is decimal work (× and ÷: the product skills; + and −: the adding skills), unless the step says its numbers are
 * written as fractions (1/2 + 1/4 is fraction work, 0.5 + 0.25 is decimal work); a whole-number quotient that is not
 * whole is a decimal (7 ÷ 2) or a fraction (25 ÷ 6); a whole-number sum or difference that regroups, with both numbers of two
 * digits or one of three, is multi-digit addition and subtraction. Anything else (7 + 2, 40 + 30, × 1) is null.
 */
export function operationSkill(s: Pick<Step, "op" | "inputs" | "value" | "fractions">): string | null {
  const t = arithmeticTag(s);
  if (t) return t;
  const n = nums(s), f = RESULT[s.op];
  if (!n || !f || Math.abs(f(n[0], n[1]) - n[2]) > 1e-9 * Math.max(1, Math.abs(n[2]))) return null;
  const [a, b, v] = n;
  if (a < 0 || b < 0) return null;
  const product = s.op === "multiply" || s.op === "divide";
  if (product ? a === 0 || b === 0 || b === 1 || (s.op === "multiply" && a === 1) : a === 0 || b === 0) return null;
  if (!whole(a) || !whole(b)) return s.fractions || !ends(a) || !ends(b) ? (product ? FR_MUL : FR_ADD) : product ? DEC_PROD : DEC_OPS;
  if (s.op === "divide") return whole(v) ? null : ends(v) ? DEC_PROD : FR_MUL;
  if (product) return null;
  return (Math.min(a, b) >= 10 || Math.max(a, b) >= 100) && regroup(s.op, a, b) ? MDAS : null;
}
/**
 * operation-tags@1: a step tagged with an arithmetic competency carries the competency of the operation it really performs.
 * Steps tagged with an arithmetic family's own skill keep their tag (a times-table family's own facts stay facts). In any other
 * skill, a signed step keeps the skill's tag and records the integer arithmetic it uses in `uses` (operation-tags@2).
 */
export function operationTagged<T extends Step>(steps: T[], own: string, earlier: (skill: string) => boolean = () => false): T[] {
  return steps.map((s) => {
    if (ARITHMETIC.has(s.competency)) {
      if (s.competency === own) return s;
      const t = arithmeticTag(s);
      return !t || t === s.competency || t === own ? s : { ...s, competency: t };
    }
    // operation-tags@2: a signed product, quotient, sum or difference inside a non-arithmetic skill (the sign rule inside
    // factorising: 72 ÷ (−9), −17 − (−9)) stays a step of that skill and also records the integer arithmetic it uses
    if (s.competency === own && !ARITHMETIC.has(own)) {
      const t = arithmeticTag(s);
      if (t === IM || t === IA) return { ...s, uses: t };
      // exact-ops@1: the same for multi-digit, decimal and fraction arithmetic, when that skill is taught in an earlier class than
      // this one (`earlier`: a Class 2 addition question does not "use" Class 4 arithmetic; it is that arithmetic)
      const u = identity(s) ? null : operationSkill(s);
      return u && u !== own && USES.has(u) && earlier(u) ? { ...s, uses: u } : s;
    }
    return s;
  });
}
/** step-check@1: the exact thing a step needs within its (arithmetic) skill. */
export function opKey(s: Step): string | null {
  // own-fact@2: in order of operations, a × or ÷ written to the right of a + or − and worked before it (2 + 3 × 4) is one exact
  // step of its own: working left to right gets it wrong, and right answers on questions that never need it ((2 + 3) × 4,
  // 9 − 4 + 3, where left to right comes out right anyway) do not show it
  if (s.competency === OO && (s as { id?: string }).id === "first" && (s.op === "multiply" || s.op === "divide")) return "OO:before-left";
  const n = nums(s);
  if (!n || !(RESULT[s.op] || WHOLE[s.op])) return null;
  const [a, b] = n;
  // whole-division@1: a quotient or remainder step is keyed as the division it works (45 ÷ 7 = 6 r 3 needs the fact 6 × 7)
  const wq = WHOLE[s.op] ? wholeQuotient(s) : null;
  if (WHOLE[s.op] && wq === null) return null;
  const v = wq ?? n[2], op = wq === null ? s.op : "divide";
  if (s.competency === MT && (op === "multiply" || op === "divide")) { const [x, y] = op === "multiply" ? [a, b] : [b, v]; return `MT:${Math.min(x, y)}x${Math.max(x, y)}`; }
  if (s.competency === IM && (op === "multiply" || op === "divide")) return `IM:${op}:${(a < 0 ? 1 : 0) + (b < 0 ? 1 : 0)}`;
  // subtracting a negative is its own step (16 − (−80)); any other a − b is the same step as a + (−b), which is how integer-add's
  // own problems write it in their steps ("(−4) − 35" is (−4) + (−35))
  if (s.competency === IA && s.op === "subtract" && b < 0) return `IA:subtract:${a < 0 ? "-" : "+"}-`;
  if (s.competency === IA && (s.op === "add" || s.op === "subtract")) { const c = s.op === "subtract" ? -b : b; return `IA:add:${a < 0 ? "-" : "+"}${c < 0 ? "-" : "+"}`; }
  // exact-ops@1: the shape of the calculation within the other arithmetic skills. Only for the operation the skill is about, on
  // numbers that are that kind of work (operationSkill), so a times-table fact inside a long-division problem has no key here.
  if (s.competency === MMUL || s.competency === LDIV || s.competency === MDAS || s.competency === DEC_OPS || s.competency === DEC_PROD || s.competency === FR_ADD || s.competency === FR_MUL) {
    if ((wq === null ? operationSkill(s) : arithmeticTag(s)) !== s.competency || identity(s)) return null;
    // by a one-digit number, or by a number of two digits or more: the two procedures a learner is taught
    if (s.competency === MMUL) return `MM:${Math.min(places(a), places(b)) === 1 ? 1 : 2}`;
    if (s.competency === LDIV) return `LD:${places(b) === 1 ? 1 : 2}`;
    if (s.competency === MDAS) return `MA:${s.op}:${s.op === "add" ? "carry" : "borrow"}`;
    if (s.competency === DEC_OPS) return `DO:${s.op}`;
    if (s.competency === DEC_PROD) return `DP:${s.op}`;
    return `FR:${s.op}`;
  }
  return null;
}
/** A plain calculation in a prompt ("7 × 8 = ?", "(−13) × 9 = ?", "56 ÷ 7 = ?", "(−23) − (−22) = ?") read as one step of the question's skill. */
export function promptStep(prompt: string, competency: string): Step | null {
  const m = /^\s*\(?(−?\d+)\)?\s*([×÷+−])\s*\(?(−?\d+)\)?\s*=\s*\?/.exec(prompt);
  if (!m) return null;
  const a = Number(m[1].replace("−", "-")), b = Number(m[3].replace("−", "-"));
  const op = m[2] === "×" ? "multiply" : m[2] === "÷" ? "divide" : m[2] === "+" ? "add" : "subtract";
  return { op, competency, inputs: [a, b], value: RESULT[op](a, b) };
}
/**
 * written-numbers@1: the same for a prompt whose numbers are decimals or fractions, in the two ways the decimal and fraction
 * questions are written: "5.7 × 1.4 = ?", "0.04 × 1000 = ?", "1/5 + 3/8 = ?", "5 × 4/7 = ?", "1/2 + 1 1/9 = ?" and
 * "Work out 17.4 − 1.29." Without it a decimal or a fraction question shows no step for its own calculation (its method steps
 * work in whole numbers: the digits, then the decimal places; a common denominator, then the tops), so recovery had nothing to
 * ask on that operation alone. A calculation with a written fraction is marked `fractions` (1/2 + 1/4 is fraction addition, not
 * 0.5 + 0.25). Kept apart from promptStep, which is also how the step check ranks its questions: a whole-number prompt
 * ("120 ÷ 25 = ?" for a step 7 ÷ 2) is still asked before one written with a decimal point ("32.8 ÷ 8 = ?").
 */
const WRITTEN = String.raw`(\d+ \d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)`;
const WRITTEN_PROMPT = [new RegExp(String.raw`^\s*${WRITTEN}\s*([×÷+−])\s*${WRITTEN}\s*=\s*\?`), new RegExp(String.raw`^\s*Work out ${WRITTEN} ([×÷+−]) ${WRITTEN}\.`)];
/** "1 1/9" → 10/9, "4/7", "1.29", "25" */
const written = (t: string): number => { const m = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(t); return m ? Number(m[1] ?? 0) + Number(m[2]) / Number(m[3]) : Number(t); };
const OPS: Record<string, string> = { "×": "multiply", "÷": "divide", "+": "add", "−": "subtract" };
export function writtenStep(prompt: string, competency: string): Step | null {
  for (const re of WRITTEN_PROMPT) {
    const w = re.exec(prompt);
    // two whole numbers are promptStep's, in its one form: "Work out 345 + 278." is read no differently from before
    if (!w || !/[./]/.test(w[1] + w[3])) continue;
    const a = written(w[1]), b = written(w[3]), op = OPS[w[2]], value = RESULT[op](a, b);
    if (!Number.isFinite(value)) return null;
    return { op, competency, inputs: [a, b], value, ...(w[1].includes("/") || w[3].includes("/") ? { fractions: true } : {}) };
  }
  return null;
}

export interface StepCheckDeps {
  /** the question's arithmetic steps (generated problems: their steps; authored: a plain calculation in the prompt) */
  stepsOf: (qid: string) => Step[];
  /** the skill a question is evidence for */
  targetOf: (qid: string) => string;
  /** the evidence target of a competency */
  target: (competency: string) => string;
  /** the support skill's own questions a check may ask, in the order they would be asked */
  candidates: (support: string) => readonly string[];
  /** a question may be asked now (fresh in either format, within the learner's grade, not quarantined) */
  askable: (qid: string) => boolean;
  independent: (a: Attempt) => boolean;
  right: (a: Attempt) => boolean;
}
const keyCache = new Map<string, Set<string>>();
export function keysOf(qid: string, d: Pick<StepCheckDeps, "stepsOf" | "target">): Set<string> {
  const id = qid.replace(/:(mc|w)$/, "");
  let k = keyCache.get(id);
  if (!k) { k = new Set(d.stepsOf(id).map((s) => opKey({ ...s, competency: s.uses ?? d.target(s.competency) })).filter((x): x is string => !!x)); keyCache.set(id, k); }
  return k;
}
/** how many of a support's distinct operation keys one problem's step check looks at, in step order. It was 2: a matrix product
 *  that adds (−, +), (+, −) and then (−, −) never had its third sum checked (hidden-arithmetic@2 found 4,814 questions in 49
 *  families with more than two keys on one support). Four covers every sign key of a skill but one, and is still bounded. */
export const STEP_KEY_LIMIT = 4;
export type StepCheck = { key: string; question: string } | { key: string; gap: true; since: string } | null;
/**
 * step-check@1 for one support of one problem. null: nothing to check (no key, every key's latest answer alone is right, or no
 * question can check it). A question: ask it (fresh, on the key). A gap: two answers alone on the key wrong since the problem's
 * first try or since the last lesson on the support (or one, with no fresh question left to ask): teach the support.
 */
export function stepCheck(original: string, support: string, records: LearnerRecords, firstTryAt: string, d: StepCheckDeps): StepCheck {
  const keys = [...new Set(d.stepsOf(original.replace(/:(mc|w)$/, "")).filter((s) => (s.uses ?? d.target(s.competency)) === support).map((s) => opKey({ ...s, competency: support })).filter((x): x is string => !!x))].slice(0, STEP_KEY_LIMIT);
  if (!keys.length) return null;
  const lessonAt = records.teaching.filter((t) => d.target(t.competency) === support).map((t) => t.at).sort().at(-1) ?? "";
  for (const key of keys) {
    const on = records.attempts.filter((a) => a.at > firstTryAt && a.questionId !== original && d.independent(a) && d.targetOf(a.questionId) === support && keysOf(a.questionId, d).has(key));
    const latest = on.at(-1);
    if (latest && d.right(latest)) continue;
    const since = lessonAt > firstTryAt ? lessonAt : firstTryAt;
    const wrong = on.filter((a) => a.at > since && !d.right(a));
    if (wrong.length >= 2) return { key, gap: true, since: on.find((a) => !d.right(a))!.at };
    // bounded: three questions on the step (answered or unreadable) since then and none right is enough asking
    const unread = (records.unresolved ?? []).filter((u) => u.at > since && d.targetOf(u.questionId) === support && keysOf(u.questionId, d).has(key)).length;
    const asked = on.filter((a) => a.at > since).length + unread;
    const q = asked < 3 ? d.candidates(support).find((id) => keysOf(id, d).has(key) && d.askable(id)) : undefined;
    if (q) return { key, question: q };
    if (wrong.length) return { key, gap: true, since: on.find((a) => !d.right(a))!.at };
  }
  return null;
}

/**
 * step-skill@1: the skill of a plain whole-number sum or difference inside another skill's working, by its numbers. A sum
 * is plain addition (7 + 6, 40 + 30), and multi-digit addition when it carries (operationSkill: 39 + 8); a difference that
 * does not borrow is plain subtraction. Anything else (a decimal, a negative number or result, a difference that borrows)
 * stays a step of `own`. Recovery can then check that arithmetic on its own. Only the label: the step is unchanged.
 */
export function plainStepSkill(op: "add" | "subtract", own: string, a: number, b: number): string {
  if (![a, b].every((x) => Number.isInteger(x) && x >= 0) || (op === "subtract" && a < b)) return own;
  const multi = operationSkill({ op, inputs: [a, b], value: op === "add" ? a + b : a - b }) === MDAS;
  return op === "add" ? (multi ? MDAS : "MATH.number.addition") : multi ? own : "MATH.number.subtraction";
}
/**
 * step-skill@2: as plainStepSkill, and where the working regroups it names that skill: a whole-number difference that
 * borrows with both numbers of two digits or one of three (120 − 87) is multi-digit subtraction; a smaller sum that
 * carries or difference that borrows, past 20 (45 + 9, 15 + 7, 54 − 9), is Class 2 addition or subtraction with regrouping.
 * Within 20 (8 + 5, 14 − 9) it is a plain fact, and plainStepSkill's label stays.
 */
export function wholeStepSkill(op: "add" | "subtract", own: string, a: number, b: number): string {
  const plain = plainStepSkill(op, own, a, b);
  if (![a, b].every((x) => Number.isInteger(x) && x >= 0) || (op === "subtract" && a < b) || plain === MDAS) return plain;
  if (operationSkill({ op, inputs: [a, b], value: op === "add" ? a + b : a - b }) === MDAS) return MDAS;
  if ((op === "add" ? a + b : a) > 20 && regroup(op, a, b)) return op === "add" ? "MATH.number.addition-regroup" : "MATH.number.subtraction-regroup";
  return plain;
}
/**
 * step-skill@3: the skill of one plain calculation inside another skill's working, for all four operations. A sum or a
 * difference is wholeStepSkill's; a whole-number product or exact quotient is a times-table fact, multi-digit
 * multiplication or long division by its numbers (arithmeticTag). × 1, ÷ 1 and the like, signed numbers, decimals and a
 * quotient that is not whole stay a step of `own`. Only the label: the step is unchanged.
 */
export function workedStepSkill(op: "add" | "subtract" | "multiply" | "divide", own: string, a: number, b: number): string {
  if (op === "add" || op === "subtract") return wholeStepSkill(op, own, a, b);
  if (![a, b].every((x) => Number.isInteger(x) && x >= 0) || identity({ op, inputs: [a, b] })) return own;
  const t = arithmeticTag({ op, inputs: [a, b], value: op === "multiply" ? a * b : a / b });
  return t === MT || t === MMUL || t === LDIV ? t : own;
}
