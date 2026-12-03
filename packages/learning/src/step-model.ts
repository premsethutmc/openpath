/**
 * step-model@1: the working of a question is the source of its numbers, not a description written beside them.
 *
 * A step whose `op` is one of the arithmetic operations below is a claim: "these numbers, this operation, this result". The
 * claim must be exactly true. `checkStep` evaluates it from the step's own inputs; a step that says add(0, 5) = 2.5, or
 * multiply("Σfx") = 340, is a broken step model however right the final answer is, because diagnosis reads the steps.
 *
 * Every other `op` (differentiate, factorise, read, count, compare …) is a named operation: it claims no arithmetic, so it is
 * not evaluated here. Arithmetic inside a named operation must be shown as arithmetic steps of its own, or recovery cannot
 * see it (the matrix product's entry steps are the model: `matrixProductSteps` in family-kit.ts).
 *
 * `stepModel(competency)` builds steps whose values are worked out from their inputs, so they cannot disagree. An operand may be
 * a number or the result of an earlier step; the step records which (`from`), so the dependency chain is explicit.
 *
 * The contract is enforced by frontend/src/learning/step-model.test.ts: families listed in STEP_MODEL_FAMILIES are checked
 * on every candidate and must be clean; every other family may not get worse than content/learning/step-model-baseline.v1.json.
 * The plan and the migration order are in docs/MATH_STEP_MODEL.md.
 */
import type { Step, Value } from "./family-kit";
import { arithmeticTag, LDIV, MT } from "./step-check";

export const VERSION = "step-model@1";

/** The arithmetic operations a step can claim, and how each is worked out. */
export const ARITHMETIC_OPS = {
  /** a + b + … (two or more numbers) */
  add: { min: 2, max: Infinity, run: (x: number[]) => x.reduce((a, b) => a + b) },
  /** a − b − … (left to right) */
  subtract: { min: 2, max: Infinity, run: (x: number[]) => x.reduce((a, b) => a - b) },
  /** a × b × … */
  multiply: { min: 2, max: Infinity, run: (x: number[]) => x.reduce((a, b) => a * b) },
  /** a ÷ b, exactly (2.5, not 2) */
  divide: { min: 2, max: 2, run: ([a, b]: number[]) => a / b },
  /** the whole-number quotient of a ÷ b (Euclid's algorithm, long division with a remainder, how many full boxes) */
  quotient: { min: 2, max: 2, run: ([a, b]: number[]) => Math.floor(a / b) },
  /** what is left over from a ÷ b, from 0 up to b − 1 */
  remainder: { min: 2, max: 2, run: ([a, b]: number[]) => ((a % b) + b) % b },
  /** a to the power b */
  power: { min: 2, max: 2, run: ([a, b]: number[]) => a ** b },
} as const;
export type ArithmeticOp = keyof typeof ARITHMETIC_OPS;
export const isArithmetic = (op: string): op is ArithmeticOp => Object.prototype.hasOwnProperty.call(ARITHMETIC_OPS, op);

/** A number written in a step: a number, or text that is only a number ("−3", "2.5", "7/4"). Anything else: NaN. */
export function numberOf(v: unknown): number {
  if (typeof v === "number") return v;
  if (typeof v !== "string") return NaN;
  const t = v.trim().replace(/−/g, "-");
  if (/^-?\d+(?:\.\d+)?$/.test(t)) return Number(t);
  const m = /^(-?\d+)\/(\d+)$/.exec(t);
  return m && Number(m[2]) !== 0 ? Number(m[1]) / Number(m[2]) : NaN;
}

const same = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

export type Violation =
  /** no operands, or an operand that is not a number ("Σfx", "row 1 of A"): the operation cannot be checked, and recovery
   *  cannot see it */
  | "opaque"
  /** too few or too many operands for the operation (one number "added") */
  | "arity"
  /** the result is not that operation of the operands: add(0, 5) = 2.5 */
  | "wrong";

/** What is wrong with one step's claim, or null if the step is a named operation or its arithmetic is exactly true. */
export function checkStep(s: Pick<Step, "op" | "inputs" | "value">): Violation | null {
  if (!isArithmetic(s.op)) return null;
  const spec = ARITHMETIC_OPS[s.op];
  const xs = s.inputs.map(numberOf);
  const v = numberOf(s.value);
  if (!xs.length || xs.some((x) => !Number.isFinite(x)) || !Number.isFinite(v)) return "opaque";
  if (xs.length < spec.min || xs.length > spec.max) return "arity";
  if ((s.op === "quotient" || s.op === "remainder") && (!xs.every(Number.isInteger) || xs[1] <= 0)) return "wrong";
  return same(spec.run(xs), v) ? null : "wrong";
}

/** Every broken claim in a list of steps. */
export function checkSteps(steps: readonly Pick<Step, "id" | "op" | "inputs" | "value">[]): { id: string; violation: Violation; step: string }[] {
  const out: { id: string; violation: Violation; step: string }[] = [];
  for (const s of steps) {
    const v = checkStep(s);
    if (v) out.push({ id: s.id, violation: v, step: `${s.op}(${s.inputs.join(", ")}) = ${String(s.value)}` });
  }
  return out;
}

/** The result of a step, usable as an operand of a later step. */
export interface Ref { readonly id: string; readonly value: number }
export type Operand = number | Ref;
export interface StepOptions { competency?: string; uses?: string; justification?: Step["justification"] }

const valueOf = (x: Operand) => (typeof x === "number" ? x : x.value);
/** Round away floating-point noise (0.1 + 0.2), keeping every digit a family can mean. */
const clean = (x: number) => (Number.isFinite(x) ? Number(x.toPrecision(12)) : x);

/**
 * The step model: steps built from operations, each value worked out from its operands.
 *
 *   const r = stepModel(GM);
 *   const sum = r.add("mark-sum", lo, hi);
 *   const mark = r.divide("mark", sum, 2);   // 2.5, with from: ["mark-sum", null]
 *   return { steps: r.steps, answer: mark.value };
 */
export class StepModel {
  readonly steps: Step[] = [];
  readonly competency: string;
  constructor(competency: string) { this.competency = competency; }

  /** An arithmetic step. Throws if the operation cannot be worked out (a family bug, caught by its tests). */
  op(id: string, op: ArithmeticOp, operands: Operand[], o: StepOptions = {}): Ref {
    const spec = ARITHMETIC_OPS[op];
    if (operands.length < spec.min || operands.length > spec.max) throw new Error(`step-model: ${op} takes ${spec.min}${spec.max === spec.min ? "" : "+"} operands (${id})`);
    const inputs = operands.map(valueOf);
    const value = clean(spec.run(inputs));
    if (!Number.isFinite(value)) throw new Error(`step-model: ${op}(${inputs.join(", ")}) is not a number (${id})`);
    const from = operands.map((x) => (typeof x === "number" ? null : x.id));
    const s: Step = { id, op, competency: o.competency ?? this.competency, inputs, value };
    if (from.some((f) => f !== null)) s.from = from;
    if (o.uses) s.uses = o.uses;
    if (o.justification) s.justification = o.justification;
    this.steps.push(s);
    return { id, value };
  }
  /** derived@1: a sum (or product) of several numbers as running totals, two per step: id1, id2, … (or part1, …), then id. */
  running(id: string, op: "add" | "multiply", xs: Operand[], o: StepOptions & { part?: string } = {}): Ref {
    if (xs.length < 2) throw new Error(`step-model: a running ${op} needs two or more numbers (${id})`);
    let t = xs[0];
    for (let i = 1; i < xs.length; i++) t = this.op(i === xs.length - 1 ? id : `${o.part ?? id}${i}`, op, [t, xs[i]], o);
    return t as Ref;
  }
  add(id: string, ...xs: Operand[]): Ref { return this.op(id, "add", xs); }
  subtract(id: string, a: Operand, ...bs: Operand[]): Ref { return this.op(id, "subtract", [a, ...bs]); }
  multiply(id: string, ...xs: Operand[]): Ref { return this.op(id, "multiply", xs); }
  divide(id: string, a: Operand, b: Operand): Ref { return this.op(id, "divide", [a, b]); }
  quotient(id: string, a: Operand, b: Operand): Ref { return this.op(id, "quotient", [a, b]); }
  remainder(id: string, a: Operand, b: Operand): Ref { return this.op(id, "remainder", [a, b]); }
  power(id: string, a: Operand, b: Operand): Ref { return this.op(id, "power", [a, b]); }

  /** A named (non-arithmetic) step: read, compare, differentiate … Its value is the family's own; it claims no arithmetic. */
  named(id: string, op: string, inputs: (Operand | string)[], value: Value, o: StepOptions = {}): void {
    if (isArithmetic(op)) throw new Error(`step-model: ${op} is arithmetic; use op() so its value is worked out (${id})`);
    const s: Step = { id, op, competency: o.competency ?? this.competency, inputs: inputs.map((x) => (typeof x === "object" ? x.value : x)), value };
    if (o.uses) s.uses = o.uses;
    if (o.justification) s.justification = o.justification;
    this.steps.push(s);
  }
}
export const stepModel = (competency: string) => new StepModel(competency);

function orderAvoiding(xs: readonly number[], op: "add" | "multiply", avoid: number): readonly number[] {
  const bad = (ys: readonly number[]) => { let t = ys[0]; for (let i = 1; i < ys.length - 1; i++) { t = clean(ARITHMETIC_OPS[op].run([t, ys[i]])); if (same(t, avoid)) return true; } return false; };
  if (!bad(xs)) return xs;
  const perms = (ys: readonly number[]): number[][] => (ys.length <= 1 ? [[...ys]] : ys.flatMap((y, i) => perms([...ys.slice(0, i), ...ys.slice(i + 1)]).map((r) => [y, ...r])));
  return xs.length <= 6 ? perms(xs).find((ys) => !bad(ys)) ?? xs : xs;
}

/**
 * derived@1: a sum (or product) of several numbers as running totals, two numbers per step, so recovery can check each one:
 * 3 + 4 + 5 is `id1` = 3 + 4 = 7, then `id` = 7 + 5 = 12. The last step keeps the id the one-step sum had; the ones before it
 * are id1, id2, … (or `${o.part}1`, … when id1 is taken), which a family's explain and stepWhy name. Two numbers give one step.
 */
export function runningSteps(id: string, op: "add" | "multiply", competency: string, xs: readonly number[], o: Omit<StepOptions, "competency"> & { part?: string; avoid?: number } = {}): Step[] {
  if (xs.length < 2) throw new Error(`step-model: a running ${op} needs two or more numbers (${id})`);
  // `avoid` (the answer): take the numbers in an order where no running total before the last one is already the answer, so
  // the working does not say it early
  if (o.avoid !== undefined && xs.length > 2) xs = orderAvoiding(xs, op, o.avoid);
  const out: Step[] = [];
  let t = xs[0];
  for (let i = 1; i < xs.length; i++) {
    const v = clean(ARITHMETIC_OPS[op].run([t, xs[i]]));
    const s: Step = { id: i === xs.length - 1 ? id : `${o.part ?? id}${i}`, op, competency, inputs: [t, xs[i]], value: v };
    if (o.uses) s.uses = o.uses;
    out.push(s);
    t = v;
  }
  return out;
}

/**
 * division-filed@1: the skill a whole-number division step (quotient, remainder or an exact divide of a ÷ b) is filed under, so
 * recovery follows the division it really works (whole-division@1 in step-check.ts). A times-table fact (divisor and quotient at
 * most 12) is filed under the times tables: a fact filed under another skill is never escalated (step-check USES). A larger or a
 * signed division is filed under long division only when `longDivision` says the family's class comes after the class that teaches
 * it (operation-tags@1 then files it as long division or integer division by its numbers); otherwise, and for a division with
 * nothing to work out (5 ÷ 7, ÷ 1), it stays under `own`. The class rule is not bent: a Class 3 family keeps 308 ÷ 60.
 */
export function divisionFiled(own: string, a: number, b: number, longDivision = false): string {
  if (![a, b].every(Number.isInteger) || b <= 1) return own;
  const t = arithmeticTag({ op: "quotient", inputs: [a, b], value: Math.floor(a / b) });
  return t === MT ? MT : t && longDivision ? LDIV : own;
}
