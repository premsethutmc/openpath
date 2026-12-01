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
