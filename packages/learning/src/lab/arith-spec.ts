/**
 * An independent operation table for recovery tests: which skill one calculation exercises and its exact-operation key.
 * Written from the curriculum, not from step-check.ts, so a recovery test can check production against hand-worked keys.
 * (Kept from the retired hidden-arithmetic checker; the step model, step-model.ts, is now the single check of a question's steps.)
 */
// ───────────────────────────── the independent operation table ─────────────────────────────
export const SKILL = {
  IM: "MATH.number.integer-multiply",
  IA: "MATH.number.integer-add",
  MT: "MATH.number.multiplication-tables",
  MM: "MATH.number.multi-multiplication",
  LD: "MATH.number.long-division",
  MA: "MATH.number.multi-digit-add-subtract",
  DO: "MATH.number.decimal-operations",
  DP: "MATH.number.decimal-product",
  FA: "MATH.number.fraction-add",
  FM: "MATH.number.fraction-multiply",
} as const;
export type Op = "multiply" | "divide" | "add" | "subtract";
export type Cls = "signed" | "multi-digit" | "decimal" | "fraction" | "fact" | "basic";
export interface Spec { cls: Cls; skill: string | null; key: string | null }
const F: Record<Op, (a: number, b: number) => number> = { multiply: (a, b) => a * b, divide: (a, b) => a / b, add: (a, b) => a + b, subtract: (a, b) => a - b };
const r9 = (x: number) => Math.round(x * 1e9) / 1e9;
const eq = (a: number, b: number) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const isInt = (x: number) => eq(x, Math.round(x));
/** a number that ends within four decimal places (2.5, 0.125) is a decimal; one that does not (1/3) is a fraction */
const terminates = (x: number) => isInt(x * 1e4);
const digits = (x: number) => String(Math.round(Math.abs(x))).length;
/** a carry in a + b, or a borrow in a − b, written in columns (whole numbers, a ≥ b for subtraction) */
function regroups(op: "add" | "subtract", a: number, b: number): boolean {
  let x = Math.round(a), y = Math.round(b);
  while (x > 0 || y > 0) { const p = x % 10, q = y % 10; if (op === "add" ? p + q >= 10 : p < q) return true; x = Math.floor(x / 10); y = Math.floor(y / 10); }
  return false;
}
/**
 * What one operation exercises (curriculum table, independent of step-check.ts):
 *   a negative operand, or a difference below zero        integer multiply (×, ÷) / integer add (+, −); key by signs
 *   a fraction (a number that does not end, or, when     fraction multiply (×, ÷) / fraction add (+, −)
 *   `asFractions` says so, one written as a fraction:
 *   1/2 + 1/4 in a prompt is not 0.5 + 0.25)
 *   a decimal                                             decimal product (×, ÷) / decimal operations (+, −)
 *   whole × whole                                         a fact when both are at most 12, else multi-digit multiplication
 *                                                         (key: by a one-digit number, or by two digits or more)
 *   whole ÷ whole, exact                                  a fact when divisor and quotient are at most 12, else long division
 *                                                         (key: by a one-digit divisor, or by two digits or more)
 *   whole ÷ whole, not exact                              a decimal when it ends (7 ÷ 2), else a fraction (25 ÷ 6)
 *   whole ± whole with a carry or a borrow, both 10 or more (or one 100 or more)    multi-digit addition and subtraction
 *   anything else (7 + 2, 40 + 30, × 1, + 0)              basic: not a recovery target
 */
export function specOf(op: Op, a: number, b: number, asFractions = false): Spec {
  const v = F[op](a, b);
  const mul = op === "multiply" || op === "divide";
  if (!Number.isFinite(v)) return { cls: "basic", skill: null, key: null };
  if (a < 0 || b < 0 || (op === "subtract" && a < b)) {
    if (mul) return { cls: "signed", skill: SKILL.IM, key: `IM:${op}:${(a < 0 ? 1 : 0) + (b < 0 ? 1 : 0)}` };
    if (op === "subtract" && b < 0) return { cls: "signed", skill: SKILL.IA, key: `IA:subtract:${a < 0 ? "-" : "+"}-` };
    const c = op === "subtract" ? -b : b;
    return { cls: "signed", skill: SKILL.IA, key: `IA:add:${a < 0 ? "-" : "+"}${c < 0 ? "-" : "+"}` };
  }
  const identity = op === "multiply" ? a === 1 || b === 1 || a === 0 || b === 0 : op === "divide" ? b === 1 || a === 0 || a === b : a === 0 || b === 0;
  if (identity) return { cls: "basic", skill: null, key: null };
  if (![a, b].every(isInt)) {
    if (asFractions || ![a, b].every(terminates)) return { cls: "fraction", skill: mul ? SKILL.FM : SKILL.FA, key: `FR:${op}` };
    return { cls: "decimal", skill: mul ? SKILL.DP : SKILL.DO, key: `${mul ? "DP" : "DO"}:${op}` };
  }
  if (op === "multiply") return a <= 12 && b <= 12 ? { cls: "fact", skill: SKILL.MT, key: `MT:${Math.min(a, b)}x${Math.max(a, b)}` } : { cls: "multi-digit", skill: SKILL.MM, key: `MM:${Math.min(digits(a), digits(b)) === 1 ? 1 : 2}` };
  if (op === "divide") {
    if (!isInt(v)) return terminates(v) ? { cls: "decimal", skill: SKILL.DP, key: "DP:divide" } : { cls: "fraction", skill: SKILL.FM, key: "FR:divide" };
    return b <= 12 && v <= 12 ? { cls: "fact", skill: SKILL.MT, key: `MT:${Math.min(b, v)}x${Math.max(b, v)}` } : { cls: "multi-digit", skill: SKILL.LD, key: `LD:${digits(b) === 1 ? 1 : 2}` };
  }
  return (Math.min(a, b) >= 10 || Math.max(a, b) >= 100) && regroups(op, a, b) ? { cls: "multi-digit", skill: SKILL.MA, key: `MA:${op}:${op === "add" ? "carry" : "borrow"}` } : { cls: "basic", skill: null, key: null };
}

/**
 * whole-division@1: what a whole-number division with a remainder exercises, by the same table as an exact one: integer division
 * when signed; nothing to work out when the quotient is 0 (5 ÷ 7), or for ÷ 1 and n ÷ n; a fact when the divisor and the quotient
 * are at most 12 (45 ÷ 7 = 6 r 3 needs 6 × 7), else long division (key: by a one-digit divisor, or by two digits or more).
 */
export function wholeSpecOf(a: number, b: number): Spec {
  if (a < 0) return { cls: "signed", skill: SKILL.IM, key: "IM:divide:1" };
  const q = Math.floor(a / b);
  if (q === 0 || b === 1 || a === b) return { cls: "basic", skill: null, key: null };
  return b <= 12 && q <= 12 ? { cls: "fact", skill: SKILL.MT, key: `MT:${Math.min(b, q)}x${Math.max(b, q)}` } : { cls: "multi-digit", skill: SKILL.LD, key: `LD:${digits(b) === 1 ? 1 : 2}` };
}
