/**
 * hidden-arithmetic@2: which calculations a question family performs, and which of them recovery can see.
 *
 * hidden-arithmetic@1 guessed: any number two numbers "in play" could make was called a hidden calculation when the guess
 * came up in half the samples. That invented arithmetic (a cups column divided by a container's label), missed arithmetic
 * that happens rarely or is declared away by `needs`, compared numbers without their signs, and filed families it could not
 * sample under "no arithmetic". This version accepts a hidden calculation only when it is verified, and says so when it
 * cannot tell.
 *
 *   operands      Every number keeps its sign, where it came from (prompt, figure, a step's input or value, the answer) and
 *                 what it is: an identifier (container 2, row 1, x1), an index (an exponent, "5th"), a count, a fraction, a
 *                 quantity or a calculated result. Identifiers are never operands. A minus written between two terms
 *                 ("3x − 5") is not certainly a sign, and is never the evidence for a sign operation.
 *   operations    One operation is two operands, an operator and a result.
 *                   exposed    a step with two numbers in and one number out whose value is that operation;
 *                   declared   a step that names the operation and gives its numbers, but not in that form (a sum of five
 *                              frequencies, a square, a product with a label beside it): verified by working it out;
 *                   law        a new number that the SAME operation of the SAME places (this step's first and second input)
 *                              makes in every sampled question of that branch, with at least two different sets of numbers:
 *                              verified by having no counter-example, not by how often it happens ("law2": two operations of
 *                              three different inputs of the one step, with at least three different sets of numbers);
 *                   opaque     a step that names an arithmetic operation and produces new numbers the audit cannot derive
 *                              ("row 1 of A" × "columns of B" → "[−27, 3]"): arithmetic happens, the operations are unknown.
 *                 A relation seen in one question only, or one that fails in another question of the branch, is a
 *                 coincidence candidate: reported with its rate, never counted. There is no frequency threshold.
 *   classes       The independent table below (`specOf`) says which skill an operation exercises and its exact-operation key.
 *                 It is written from the curriculum, not from step-check.ts, so the two can disagree and the audit reports it.
 *   branches      A family's candidates are grouped by the shape of their solution (step ids, operations, how many numbers
 *                 each carries) and, inside a shape, by the operation keys used. Every shape is sampled (rare ones included),
 *                 in the typed form, and the word and multiple-choice forms of the same parameters are built too.
 *   classification  audit-error (sampling or building threw), unsupported (nothing to sample, or new numbers the audit cannot
 *                 derive), insufficient-coverage (too few samples, shapes left out, only unverified candidates), then
 *                 hidden / partly-hidden / exposed / no-arithmetic. Zero samples or an exception is never "no arithmetic".
 *                 A verified hidden calculation is reported whatever the coverage.
 */
import { candidates, FAMILIES, gradeOfQuestion, problemOf } from "./families";
import { graph } from "./graph";
import type { Def, Value } from "./family-kit";

export const VERSION = "hidden-arithmetic@2";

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
export const SYM: Record<Op, string> = { multiply: "×", divide: "÷", add: "+", subtract: "−" };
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

// ───────────────────────────── operands ─────────────────────────────
export type Role = "identifier" | "index" | "count" | "fraction" | "quantity" | "result";
export type Source = "prompt" | "figure" | "input" | "value" | "answer";
export interface Operand {
  /** the number, with its sign */
  v: number;
  role: Role;
  src: Source;
  /** where: "prompt#2", "figure r1c3", "four-q in1", "row1 value#0", "answer#1" */
  at: string;
  /** false when the minus was written between two terms ("3x − 5"): the number may be 5 */
  signCertain: boolean;
  /** a written fraction a/b */
  frac?: [number, number];
  /** where the number first appeared, when it is a copy (provenance) */
  from?: string;
}
const LABEL = /(?:\b(?:row|column|col|container|step|option|figure|fig|table|box|bag|jar|team|player|question|entry|position|rank|page|house|room|lane|stage|card|bus|train|platform|shelf|no)\.?|#|\bQ)\s*$/i;
const UNARY_BEFORE = /[([{,=:;×÷+−\-/<>≤≥|→]$/;
/** The numbers written in a text, each with its sign, its role and whether the sign is certain. */
export function readText(t: string, src: Source, at: string): Operand[] {
  const out: Operand[] = [];
  const re = /([−-]\s?)?(\d+(?:\.\d+)?)(?:\/(\d+))?/g;
  let m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(t))) {
    const before = t.slice(0, m.index), prev = before.at(-1) ?? "", prevSolid = before.trimEnd().at(-1) ?? "";
    const after = t.slice(m.index + m[0].length);
    const place = `${at}#${k++}`;
    const n = Number(m[2]) / (m[3] ? Number(m[3]) : 1);
    if (!Number.isFinite(n)) continue;
    // a digit glued to a letter is a name (x1, Q3); after ^ it is an exponent; "5th" is a position
    if (!m[1] && /[A-Za-z_]/.test(prev)) { out.push({ v: n, role: "identifier", src, at: place, signCertain: true }); continue; }
    if (!m[1] && prev === "^") { out.push({ v: n, role: "index", src, at: place, signCertain: true }); continue; }
    // the bottom of a fraction of symbols (π/6, x/4) is part of how the answer is written, not a number worked out
    if (!m[1] && prev === "/" && !/\d/.test(before.at(-2) ?? "")) { out.push({ v: n, role: "index", src, at: place, signCertain: true }); continue; }
    if (!m[3] && /^(?:st|nd|rd|th)\b/.test(after)) { out.push({ v: n, role: "index", src, at: place, signCertain: true }); continue; }
    if (!m[1] && LABEL.test(before)) { out.push({ v: n, role: "identifier", src, at: place, signCertain: true }); continue; }
    let neg = false, certain = true;
    if (m[1]) {
      neg = true;
      const spaceBefore = /\s$/.test(before), spaceAfter = /\s$/.test(m[1]);
      const operandBefore = prevSolid !== "" && !UNARY_BEFORE.test(prevSolid);
      // "3x − 5", "3x−5", "8 − 5": a minus between two terms. "is −5", "(−5", "= −5", "16 − −80": a sign.
      certain = !(operandBefore && (spaceAfter || !spaceBefore));
    }
    out.push({ v: neg ? -n : n, role: m[3] ? "fraction" : "quantity", src, at: place, signCertain: certain, ...(m[3] ? { frac: [Number(m[2]) * (neg ? -1 : 1), Number(m[3])] as [number, number] } : {}) });
  }
  return out;
}
/** The numbers in any value: a number, a list, a text. Typed numbers are certain of their sign. */
export function readValue(v: unknown, src: Source, at: string): Operand[] {
  if (typeof v === "number") return Number.isFinite(v) ? [{ v, role: src === "value" ? "result" : "quantity", src, at, signCertain: true }] : [];
  if (Array.isArray(v)) return v.flatMap((x, i) => readValue(x, src, `${at}[${i}]`));
  if (typeof v === "string") return readText(v, src, at).map((o) => (src === "value" && o.role === "quantity" ? { ...o, role: "result" as Role } : o));
  return [];
}
const ID_HEAD = /^(?:number|no\.?|s\.? ?no\.?|sl\.? ?no\.?|#|id|label|rank|position|roll(?: no\.?)?)$/i;
const COUNT_HEAD = /number of|frequency|count|tally|how many|\bf\b/i;
const SKIP_KEYS = /^(?:type|kind|id|ids|name|names|color|colour|unit|units|style|shape)$/;
/** Structured figure data: a table's columns carry roles from their headings (a "Number" column is identifiers). */
export function readFigure(fig: unknown): Operand[] {
  if (!fig || typeof fig !== "object") return [];
  const f = fig as Record<string, unknown>;
  if (f.type === "table" && Array.isArray(f.rows)) {
    const head = Array.isArray(f.head) ? (f.head as unknown[]).map(String) : [];
    return (f.rows as unknown[]).flatMap((row, r) => (Array.isArray(row) ? row : []).flatMap((cell, c) => {
      const role: Role = ID_HEAD.test(head[c]?.trim() ?? "") ? "identifier" : COUNT_HEAD.test(head[c] ?? "") ? "count" : "quantity";
      return readValue(cell, "figure", `figure r${r + 1}c${c + 1}`).map((o) => (o.role === "quantity" || role === "identifier" ? { ...o, role } : o));
    }));
  }
  const walk = (x: unknown, path: string): Operand[] => {
    if (typeof x === "number" || typeof x === "string") return readValue(x, "figure", `figure ${path}`);
    if (Array.isArray(x)) return x.flatMap((y, i) => walk(y, `${path}[${i}]`));
    if (x && typeof x === "object") return Object.entries(x as Record<string, unknown>).flatMap(([k, y]) => (SKIP_KEYS.test(k) ? [] : walk(y, path ? `${path}.${k}` : k)));
    return [];
  };
  return walk(fig, "");
}

// ───────────────────────────── samples and operations ─────────────────────────────
export type Form = "typed" | "word" | "mc";
export interface StepLike { id: string; op: string; competency?: string; uses?: string; inputs: readonly unknown[]; value: unknown }
export interface QSample { form: Form; params: number[]; qid: string; prompt: string; figure?: unknown; steps: StepLike[]; answer: Value | unknown;
  /** every-sig@1: a question sampled only so that every operation that is a step is seen (census): it adds exposed operations,
   *  never hidden ones, opaque steps, laws or coverage */
  census?: boolean }
export type Verified = "step" | "declared" | "law" | "law2";
export interface Operation {
  state: "exposed" | "hidden";
  verified: Verified;
  /** the step it belongs to (exact id), and its kind (digits folded) */
  step: string; kind: string;
  op: Op; a: Operand; b: Operand; v: number;
  spec: Spec;
  /** whole-division@1: a quotient or remainder step, the division a ÷ b in whole numbers (`v` is the step's value) */
  whole?: "quotient" | "remainder";
  qid: string;
  /** the index of the step in the question, −1 for the answer */
  stepIndex: number;
}
export interface Finding { kind: string; step: string; qid: string; n: number; why: string }
export interface SampleScan {
  qid: string; form: Form;
  operations: Operation[];
  /** steps that name arithmetic and produce numbers the audit cannot derive */
  opaque: Finding[];
  /** a relation seen in the only question of its shape: it cannot be verified, and is not counted */
  candidates: Finding[];
  /** a relation in one question that fails in another question of the same shape: a coincidence, not counted */
  refuted: Finding[];
  /** new numbers no verified operation explains, in steps that do not name arithmetic */
  unexplained: Finding[];
}
const fold = (id: string) => id.replace(/\d+/g, "#");
const STRENGTH: Record<Verified, number> = { step: 3, declared: 2, law: 1, law2: 0 };
const w = (x: number) => (x < 0 ? `(−${r9(-x)})` : String(r9(x)));
const wo = (o: Operand) => (o.frac && eq(o.frac[0] / o.frac[1], o.v) ? (o.v < 0 ? `(−${-o.frac[0]}/${o.frac[1]})` : `${o.frac[0]}/${o.frac[1]}`) : w(o.v));
export const say = (o: Pick<Operation, "op" | "a" | "b" | "v" | "whole">) => (o.whole ? `${wo(o.a)} ${SYM[o.op]} ${wo(o.b)} = ${w(Math.floor(o.a.v / o.b.v))} r ${w(o.a.v - Math.floor(o.a.v / o.b.v) * o.b.v)} (the ${o.whole})` : `${wo(o.a)} ${SYM[o.op]} ${wo(o.b)} = ${w(o.v)}`);
const ADD = /^(?:add|sum|total|plus|cumulate|accumulate)$/i, SUB = /^(?:subtract|difference|minus|take away)$/i, MUL = /^(?:multiply|product|times|scale|multiply-add)$/i, DIV = /^(?:divide|quotient|share|ratio)$/i;
const namedOp = (op: string): Op | null => (ADD.test(op) ? "add" : SUB.test(op) ? "subtract" : MUL.test(op) ? "multiply" : DIV.test(op) ? "divide" : null);
const NAMES_ARITHMETIC = /^(?:add|sum|total|plus|cumulate|accumulate|subtract|difference|minus|multiply|product|times|scale|multiply-add|divide|quotient|share|square|cube|half|halve|double|negate|average|mean|percentage|dot|cross|evaluate|substitute|combine|expand|simplify|interpolate)$/i;
/** operations whose new numbers are looked up, counted or chosen, not calculated */
const NOT_ARITHMETIC = /^(?:read|count|tally|recall|note|classify|compare|choose|sort|order|pick|identify|match|draw|round|root|measure|estimate|list|place|model|decide|check|test|find the repeating part|sign|write|rewrite|name|label|spot|look)\b/i;
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const exposedOp = (s: StepLike): Op | null => {
  if (s.inputs.length !== 2 || !s.inputs.every(isNum) || !isNum(s.value)) return null;
  if (wholeOf(s)) return "divide";
  const f = F[s.op as Op];
  return f && eq(f(s.inputs[0] as number, s.inputs[1] as number), s.value) ? (s.op as Op) : null;
};
/**
 * whole-division@1: a step-model `quotient` or `remainder` step (61 ÷ 60 = 1 r 1) is the division a ÷ b, worked in whole numbers:
 * exposed as that division, with the spec of the whole-number division (wholeSpecOf). Whole numbers, a divisor above 0, a true value.
 */
const WHOLE = { quotient: (a: number, b: number) => Math.floor(a / b), remainder: (a: number, b: number) => ((a % b) + b) % b } as const;
function wholeOf(s: StepLike): "quotient" | "remainder" | null {
  const f = WHOLE[s.op as keyof typeof WHOLE];
  if (!f || s.inputs.length !== 2 || !s.inputs.every(isNum) || !isNum(s.value)) return null;
  const [a, b] = s.inputs as number[];
  return [a, b, s.value].every(Number.isInteger) && b > 0 && f(a, b) === s.value ? (s.op as "quotient" | "remainder") : null;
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
/** the operation and spec of a step that is one exposed operation */
const stepSpec = (t: StepLike): { op: Op; spec: Spec } | null => {
  const e = exposedOp(t);
  if (!e) return null;
  const [a, b] = t.inputs as number[];
  return { op: e, spec: wholeOf(t) ? wholeSpecOf(a, b) : specOf(e, a, b) };
};
interface Slot { key: string; o: Operand; step: number; part: "given" | "input" | "value" | "answer" }
interface Laid { q: QSample; slots: Slot[]; givens: Operand[]; exposed: Set<number>; declared: Map<number, Operation[]>; ops: Operation[] }
const mk = (state: Operation["state"], verified: Verified, q: QSample, i: number, op: Op, a: Operand, b: Operand): Operation =>
  ({ state, verified, step: i < 0 ? "answer" : q.steps[i].id, kind: i < 0 ? "answer" : fold(q.steps[i].id), op, a, b, v: F[op](a.v, b.v), spec: specOf(op, a.v, b.v), qid: q.qid, stepIndex: i });
const made = (v: number, at: string): Operand => ({ v, role: "result", src: "value", at, signCertain: true });

/** A step that names its operation and gives its numbers, though not as two in and one out: the chain it works out. */
function declaredOf(q: QSample, i: number): Operation[] | null {
  const s = q.steps[i];
  const ins = s.inputs.map((x, j) => (isNum(x) ? ({ v: x, role: "quantity", src: "input", at: `${s.id} in${j + 1}`, signCertain: true } as Operand) : null));
  const numsIn = ins.filter((x): x is Operand => !!x);
  if (!isNum(s.value)) return null;
  const chain = (op: Op, xs: Operand[]): Operation[] | null => {
    if (xs.length < 2) return null;
    const out: Operation[] = [];
    let acc = xs[0];
    for (const x of xs.slice(1)) { const o = mk("hidden", "declared", q, i, op, acc, x); out.push(o); acc = made(o.v, `${s.id} running`); }
    return eq(acc.v, s.value as number) ? out : null;
  };
  const op = namedOp(s.op);
  if (op && numsIn.length >= 2 && !(numsIn.length === 2 && s.inputs.length === 2)) { const c = chain(op, numsIn); if (c) return c; }
  if (op && numsIn.length === 2 && s.inputs.length > 2) { const c = chain(op, numsIn); if (c) return c; }
  const one = numsIn[0];
  if (/^(?:square)$/i.test(s.op) && numsIn.length === 1) return chain("multiply", [one, one]);
  if (/^(?:evaluate|power|square)$/i.test(s.op) && numsIn.length === 2 && s.inputs.length === 2 && numsIn[1].v === 2 && eq(one.v * one.v, s.value)) return [mk("hidden", "declared", q, i, "multiply", one, one)];
  if (/^(?:cube)$/i.test(s.op) && numsIn.length === 1) return chain("multiply", [one, one, one]);
  if (/^(?:half|halve)$/i.test(s.op) && numsIn.length === 1 && eq(one.v / 2, s.value)) return [mk("hidden", "declared", q, i, "divide", one, { v: 2, role: "quantity", src: "input", at: `${s.id} (half)`, signCertain: true })];
  if (/^(?:double)$/i.test(s.op) && numsIn.length === 1 && eq(one.v * 2, s.value)) return [mk("hidden", "declared", q, i, "multiply", one, { v: 2, role: "quantity", src: "input", at: `${s.id} (double)`, signCertain: true })];
  if (/^(?:negate|opposite)$/i.test(s.op) && numsIn.length === 1 && eq(-one.v, s.value)) return [mk("hidden", "declared", q, i, "multiply", { v: -1, role: "quantity", src: "input", at: `${s.id} (−1)`, signCertain: true }, one)];
  return null;
}
function lay(q: QSample): Laid {
  const givens = [...readText(q.prompt, "prompt", "prompt"), ...readFigure(q.figure)];
  const slots: Slot[] = givens.map((o, k) => ({ key: `g${k}`, o, step: -1, part: "given" as const }));
  const exposed = new Set<number>(), declared = new Map<number, Operation[]>(), ops: Operation[] = [];
  const ids = new Set(givens.filter((o) => o.role === "identifier").map((o) => o.v));
  q.steps.forEach((s, i) => {
    const e = exposedOp(s);
    const ins = s.inputs.flatMap((x, j) => readValue(x, "input", `${s.id} in${j + 1}`));
    const vals = readValue(s.value, "value", `${s.id} value`);
    // an ordering or a choice of the labelled things (containers 1, 4, 2, 3) is identifiers, not quantities
    const labels = (xs: Operand[]) => xs.length >= 2 && ids.size >= 2 && xs.every((o) => ids.has(o.v)) && new Set(xs.map((o) => o.v)).size === xs.length;
    // the option chosen (its position) is a label too
    const vs = (!e && typeof s.value !== "number" && labels(vals)) || /^choose/i.test(s.op) ? vals.map((o) => ({ ...o, role: "identifier" as Role })) : /^(?:count|count on|tally)$/i.test(s.op) ? vals.map((o) => ({ ...o, role: "count" as Role })) : vals;
    ins.forEach((o, k) => slots.push({ key: `s${i}i${k}`, o, step: i, part: "input" }));
    vs.forEach((o, k) => slots.push({ key: `s${i}v${k}`, o, step: i, part: "value" }));
    if (e) { exposed.add(i); const wh = wholeOf(s), o = mk("exposed", "step", q, i, e, ins[0], ins[1]); ops.push(wh ? { ...o, whole: wh, v: s.value as number, spec: wholeSpecOf(ins[0].v, ins[1].v) } : o); }
    else { const d = declaredOf(q, i); if (d) declared.set(i, d); }
  });
  // provenance: a step's input is a copy of a given or of an earlier step's value, or it is a result no step shows
  for (const t of slots) {
    if (t.part !== "input" || t.o.src !== "input" || t.o.role === "identifier" || t.o.role === "index") continue;
    const src = slots.find((s) => (s.part === "given" || s.step < t.step) && s.o.role !== "index" && eq(s.o.v, t.o.v) && (s.o.role !== "identifier" || !slots.some((x) => (x.part === "given" || x.step < t.step) && x.o.role !== "identifier" && x.o.role !== "index" && eq(x.o.v, t.o.v))));
    if (src) { t.o.role = src.part === "value" ? "result" : src.o.role === "identifier" ? "identifier" : src.o.role; t.o.from = src.o.at; }
    else if (typeof q.steps[t.step].inputs.find((x) => isNum(x) && eq(x, t.o.v)) === "number") t.o.role = "result";
  }
  const ans = readValue(q.answer, "answer", "answer");
  const all = ans.length >= 2 && ids.size >= 2 && ans.every((o) => ids.has(o.v));
  ans.forEach((o, k) => slots.push({ key: `a${k}`, o: all ? { ...o, role: "identifier" } : o, step: q.steps.length, part: "answer" }));
  return { q, slots, givens, exposed, declared, ops };
}
const shapeOf = (L: Laid) => {
  const per = new Map<string, number>();
  for (const s of L.slots) if (s.part !== "given") { const k = `${s.step}${s.part[0]}`; per.set(k, (per.get(k) ?? 0) + 1); }
  return `${L.q.form}|${L.q.steps.map((s, i) => `${s.id}:${s.op}:${per.get(`${i}i`) ?? 0}>${per.get(`${i}v`) ?? 0}${L.exposed.has(i) ? "!" : ""}`).join("|")}|a${per.get(`${L.q.steps.length}a`) ?? 0}`;
};
/** the same number; or, for a written fraction already there (3/5), its top or its bottom restated */
const same = (x: Operand, y: Operand) => eq(x.v, y.v) || ((!x.signCertain || !y.signCertain) && eq(Math.abs(x.v), Math.abs(y.v))) || (!!x.frac && !y.frac && (eq(Math.abs(x.frac[0]), Math.abs(y.v)) || eq(x.frac[1], Math.abs(y.v))));
/** what a target may be made from: the givens and everything in earlier steps; a step's value also from its own inputs */
const mayUse = (t: Slot, s: Slot) => s.part === "given" || s.step < t.step || (t.part === "value" && s.step === t.step && s.part === "input");
const trivial = (op: Op, a: number, b: number) => (op === "multiply" ? a === 1 || b === 1 || a === 0 || b === 0 : op === "divide" ? b === 1 || a === 0 : a === 0 || b === 0);
const OPS: Op[] = ["multiply", "divide", "add", "subtract"];

/**
 * The operations in a set of sampled questions. Questions are grouped by shape; a law is accepted only inside a shape, when it
 * holds in every question of the shape and at least two of them use different numbers.
 */
export function analyse(samples: QSample[]): SampleScan[] {
  const laid = samples.map(lay);
  const scans = new Map<Laid, SampleScan>(laid.map((L) => [L, { qid: L.q.qid, form: L.q.form, operations: [...L.ops], opaque: [], candidates: [], refuted: [], unexplained: [] }]));
  // a method's constant (the 4 in 4ac, 0.25 for a quartile, 2 for a half): the same number in the same place of the same step in
  // every question that has the step, across at least two questions
  const places = new Map<string, Set<number>>(), placeN = new Map<string, number>();
  for (const L of laid) for (const s of L.slots) if (s.part === "input") { const k = `${L.q.form}|${L.q.steps[s.step].id}|${s.key.replace(/^s\d+/, "")}`; places.set(k, (places.get(k) ?? new Set()).add(r9(s.o.v))); placeN.set(k, (placeN.get(k) ?? 0) + 1); }
  const constant = (L: Laid, s: Slot) => { if (s.part !== "input") return false; const k = `${L.q.form}|${L.q.steps[s.step].id}|${s.key.replace(/^s\d+/, "")}`; return places.get(k)!.size === 1 && placeN.get(k)! >= 2; };
  const groups = new Map<string, Laid[]>();
  for (const L of laid) { const k = shapeOf(L); groups.set(k, [...(groups.get(k) ?? []), L]); }
  for (const G of groups.values()) {
    const first = G[0];
    let budget2 = 10;
    const sameGivens = G.every((L) => L.givens.length === first.givens.length);
    const slot = (L: Laid, key: string) => L.slots.find((s) => s.key === key)!;
    const usable = (t: Slot) => first.slots.filter((s) => mayUse(t, s) && s.o.role !== "identifier" && (s.part !== "given" || sameGivens));
    // a declared step explains its own value
    for (const L of G) for (const [, d] of L.declared) scans.get(L)!.operations.push(...d);
    for (const t of first.slots) {
      // labels, positions and counts are read or counted, not calculated
      if (t.part === "given" || t.o.role === "identifier" || t.o.role === "index" || t.o.role === "count") continue;
      if (t.part === "value" && (first.exposed.has(t.step) || first.declared.has(t.step))) continue;
      const tOf = (L: Laid) => slot(L, t.key);
      // restated in every question: a copy of a number already there
      const copied = (L: Laid) => { const T = tOf(L); return L.slots.some((s) => mayUse(T, s) && same(s.o, T.o)) || (T.part === "input" && [...L.declared.values()].flat().some((o) => eq(o.v, T.o.v))); };
      if (G.every(copied) || G.every((L) => constant(L, tOf(L)))) continue;
      const stepOp = t.step < first.q.steps.length ? first.q.steps[t.step].op : "answer";
      const stepId = t.step < first.q.steps.length ? first.q.steps[t.step].id : "answer";
      const idx = t.step < first.q.steps.length ? t.step : -1;
      const pool = usable(t).sort((x, y) => y.step - x.step).slice(0, 48);
      // a number after a minus written between two terms ("330 − 78", "3x − 5") is used as the plain number it is: the minus is the
      // operation, never a sign, so 330 − 78 is a subtraction that borrows and not "330 + (−78)"
      const vals = (o: Operand) => (o.signCertain ? [o.v] : [Math.abs(o.v)]);
      const holds = (L: Laid, op: Op, ka: string, kb: string) => { const T = tOf(L).o, A = slot(L, ka).o, B = slot(L, kb).o; return vals(A).some((a) => vals(B).some((b) => eq(F[op](a, b), T.v))); };
      // one operation of two places, the same in every question of the shape
      let law: { op: Op; ka: string; kb: string } | null = null;
      search: for (const A of pool) for (const B of pool) for (const op of OPS) {
        if ((op === "multiply" || op === "add") && A.key > B.key) continue;
        // a − a and a ÷ a are always 0 and 1: no evidence of a calculation
        if (A.key === B.key && (op === "subtract" || op === "divide")) continue;
        // writing a fraction is not dividing: 3/4 is not "3 ÷ 4"
        if (op === "divide" && G.every((L) => { const fr = tOf(L).o.frac; return !!fr && eq(Math.abs(fr[0]), Math.abs(slot(L, A.key).o.v)) && eq(fr[1], Math.abs(slot(L, B.key).o.v)); })) continue;
        if (A.o.role === "index" && op !== "multiply") continue;
        if (B.o.role === "index" && op !== "multiply") continue;
        if (!G.every((L) => holds(L, op, A.key, B.key))) continue;
        // not an identity (× 1, + 0) and not one set of numbers repeated: at least two different, non-trivial instances
        const inst = new Set(G.filter((L) => !trivial(op, slot(L, A.key).o.v, slot(L, B.key).o.v)).map((L) => `${r9(slot(L, A.key).o.v)},${r9(slot(L, B.key).o.v)}`));
        if (inst.size >= 2) { law = { op, ka: A.key, kb: B.key }; break search; }
      }
      if (law) {
        for (const L of G) {
          const T = tOf(L).o, A0 = slot(L, law.ka).o, B0 = slot(L, law.kb).o;
          // the signs that make the law true here (a minus between two terms is read as the law needs it)
          const pick = vals(A0).flatMap((a) => vals(B0).map((b) => [a, b] as const)).find(([a, b]) => eq(F[law!.op](a, b), T.v))!;
          // a number added to itself is doubled: 2 × a
          const o = law.op === "add" && law.ka === law.kb ? mk("hidden", "law", L.q, idx, "multiply", { v: 2, role: "quantity", src: "input", at: "(doubled)", signCertain: true }, { ...A0, v: pick[0] }) : mk("hidden", "law", L.q, idx, law.op, { ...A0, v: pick[0] }, { ...B0, v: pick[1] });
          if (!trivial(o.op, o.a.v, o.b.v)) scans.get(L)!.operations.push(o);
        }
        continue;
      }
      // a sign reversal the same in every question: (−1) × a
      const neg = pool.find((A) => A.o.signCertain && t.o.signCertain && G.every((L) => { const a = slot(L, A.key).o, T = tOf(L).o; return a.signCertain && T.signCertain && eq(-a.v, T.v); }) && new Set(G.map((L) => r9(slot(L, A.key).o.v))).size >= 2 && G.some((L) => slot(L, A.key).o.v !== 0));
      if (neg) { for (const L of G) { const a = slot(L, neg.key).o; if (a.v !== 0) scans.get(L)!.operations.push(mk("hidden", "law", L.q, idx, "multiply", { v: -1, role: "quantity", src: "input", at: "(−1)", signCertain: true }, a)); } continue; }
      // two operations of three places: (a ∘ b) ∘ c, of three DIFFERENT inputs of this very step. Not wider: every number in a
      // question comes from a few parameters, so across steps many identities hold that nobody calculates (the two ends of a
      // cylinder are its curved surface × r ÷ h); a hand review of a wider search found 4 of 11 such "laws" misattributed.
      const near = pool.filter((s) => s.step === t.step && s.part === "input").slice(0, 12);
      let law2: { o1: Op; o2: Op; ka: string; kb: string; kc: string; left: boolean } | null = null;
      if (G.length >= 3 && budget2-- > 0) search2: for (const A of near) for (const B of near) for (const C of near) for (const o1 of OPS) for (const o2 of OPS) for (const left of [true, false]) {
        if (A.key === B.key || A.key === C.key || B.key === C.key) continue;
        const f = (L: Laid) => { const a = slot(L, A.key).o.v, b = slot(L, B.key).o.v, c = slot(L, C.key).o.v; const inner = F[o1](a, b); return { a, b, c, inner, out: left ? F[o2](inner, c) : F[o2](c, inner) }; };
        if (!G.every((L) => { const r = f(L); return Number.isFinite(r.out) && eq(r.out, tOf(L).o.v); })) continue;
        if (![A, B, C].every((s) => s.o.signCertain && s.o.role !== "index")) continue;
        const inst = new Set(G.filter((L) => { const r = f(L); return !trivial(o1, r.a, r.b) && !(left ? trivial(o2, r.inner, r.c) : trivial(o2, r.c, r.inner)); }).map((L) => { const r = f(L); return `${r9(r.a)},${r9(r.b)},${r9(r.c)}`; }));
        if (inst.size >= 3) { law2 = { o1, o2, ka: A.key, kb: B.key, kc: C.key, left }; break search2; }
      }
      if (law2) {
        for (const L of G) {
          const A = slot(L, law2.ka).o, B = slot(L, law2.kb).o, C = slot(L, law2.kc).o;
          const in1 = mk("hidden", "law2", L.q, idx, law2.o1, A, B), mid = made(in1.v, `${stepId} (not shown)`);
          const out = law2.left ? mk("hidden", "law2", L.q, idx, law2.o2, mid, C) : mk("hidden", "law2", L.q, idx, law2.o2, C, mid);
          for (const o of [in1, out]) if (!trivial(o.op, o.a.v, o.b.v)) scans.get(L)!.operations.push(o);
        }
        continue;
      }
      // not derived: say which kind of unknown it is, per question where the number is new
      for (const L of G) {
        if (copied(L) || constant(L, tOf(L))) continue;
        const T = tOf(L);
        const f: Finding = { kind: fold(stepId), step: stepId, qid: L.q.qid, n: T.o.v, why: "" };
        const once = L.slots.filter((s) => mayUse(T, s) && s.o.role !== "identifier" && s.o.role !== "index");
        let seen = "";
        for (const A of once) { for (const B of once) { for (const op of OPS) if (!trivial(op, A.o.v, B.o.v) && eq(F[op](A.o.v, B.o.v), T.o.v) && Math.abs(T.o.v) >= 2) { seen = `${w(A.o.v)} ${SYM[op]} ${w(B.o.v)} = ${w(T.o.v)}`; break; } if (seen) break; } if (seen) break; }
        const varied = new Set(G.map((X) => r9(tOf(X).o.v))).size >= 2;
        if (seen && varied) scans.get(L)!.refuted.push({ ...f, why: `${seen} here, but not in the other questions of this shape` });
        else if (seen) scans.get(L)!.candidates.push({ ...f, why: `${seen}, in ${G.length < 2 ? "the only question of this shape" : "questions that all use the same numbers"}: cannot be verified` });
        if (NAMES_ARITHMETIC.test(stepOp) && !NOT_ARITHMETIC.test(stepOp) && (Math.abs(T.o.v) >= 2 || !isInt(T.o.v))) scans.get(L)!.opaque.push({ ...f, why: `step "${stepOp}" makes ${w(T.o.v)} from numbers the audit cannot trace` });
        else if (!NOT_ARITHMETIC.test(stepOp) && !(Math.abs(T.o.v) <= 1) && !once.some((A) => eq(T.o.v * T.o.v, A.o.v))) scans.get(L)!.unexplained.push({ ...f, why: `${w(T.o.v)} in "${stepOp}" is new and no single verified calculation makes it` });
      }
    }
  }
  // a calculation shown as its own step somewhere in the question is not hidden where it is used again
  for (const s of scans.values()) {
    const shown = s.operations.filter((o) => o.state === "exposed");
    const again = (h: Operation) => shown.some((e) => e.op === h.op && eq(e.v, h.v) && ((eq(e.a.v, h.a.v) && eq(e.b.v, h.b.v)) || ((h.op === "add" || h.op === "multiply") && eq(e.a.v, h.b.v) && eq(e.b.v, h.a.v))));
    const seen = new Set<string>();
    s.operations = s.operations.filter((o) => { if (o.state === "exposed") return true; if (again(o)) return false; const k = `${o.step}|${o.op}|${r9(o.a.v)}|${r9(o.b.v)}`; if (seen.has(k)) return false; seen.add(k); return true; });
  }
  return laid.map((L) => scans.get(L)!);
}

// ───────────────────────────── a family ─────────────────────────────
export type Classification = "audit-error" | "unsupported" | "insufficient-coverage" | "hidden" | "partly-hidden" | "exposed" | "no-arithmetic";
export interface OpSummary {
  /** kind of step · operator · exact-operation key (or class) */
  sig: string;
  state: "exposed" | "hidden";
  verified: Verified;
  kind: string; op: Op; cls: Cls; skill: string | null; key: string | null;
  /** typed questions it occurs in, of the typed questions sampled: prioritisation only */
  occurrences: number; rate: number;
  /** forms of the question in which it occurs and its result is not printed */
  forms: Form[];
  example: string; exampleQid: string;
  /** up to two typed questions and the step in each, for the pipeline check */
  at: { qid: string; step: string }[];
  operands: { a: string; b: string };
}
export interface Placement {
  /** the class the competency is introduced in (graph) */
  introduced: number | null;
  /** the classes the generated questions are actually placed in (their own grade, else the introduction class) */
  effective: [number, number] | null;
  differs: boolean;
}
export interface AuditError { stage: "candidates" | "solve" | "build" | "analyse"; form?: Form; params?: string; message: string }
export interface FamilyAudit {
  id: string; competency: string;
  classification: Classification;
  /** why, when the classification is not a verdict; or what limits a verdict */
  reasons: string[];
  placement: Placement;
  coverage: { candidates: number; scanned: number; shapes: number; shapesSampled: number; share: number; typed: number; word: number; mc: number; figure: boolean };
  operations: OpSummary[];
  opaque: { kind: string; count: number; example: string }[];
  candidates: { kind: string; count: number; example: string }[];
  refuted: { kind: string; count: number; example: string }[];
  unexplained: { kind: string; count: number; example: string }[];
  /** question-needs@1 against what the questions really do */
  needs: { declared: string[] | null; observed: string[]; undeclared: string[]; unobserved: string[] };
  errors: AuditError[];
  signedHidden: boolean;
}
export interface Sampled { samples: QSample[]; errors: AuditError[]; coverage: FamilyAudit["coverage"] }
const SCAN = 600, MAX_SHAPES = 14, PER_SHAPE = 5, MIN_TYPED = 4;
const ARITHMETIC_SKILL = new Set<string>(Object.values(SKILL));
const msg = (e: unknown) => String((e as Error)?.message ?? e).slice(0, 160);
const spread = <T,>(xs: T[], k: number): T[] => (xs.length <= k ? xs : Array.from({ length: k }, (_, i) => xs[Math.floor(((i + 0.5) * xs.length) / k)]));

/** A family's sampled questions: every solution shape, the operation keys inside each, and the word and choice forms. */
export function sampleFamily(def: Def, o: { candidates?: () => number[][]; build?: (qid: string) => ReturnType<typeof problemOf> } = {}): Sampled {
  const errors: AuditError[] = [];
  const coverage = { candidates: 0, scanned: 0, shapes: 0, shapesSampled: 0, share: 0, typed: 0, word: 0, mc: 0, figure: !!def.figure };
  let cs: number[][] = [];
  try { cs = (o.candidates ?? (() => candidates(def.id)))(); } catch (e) { errors.push({ stage: "candidates", message: msg(e) }); return { samples: [], errors, coverage }; }
  coverage.candidates = cs.length;
  const scanned = spread(cs, SCAN);
  coverage.scanned = scanned.length;
  const shapes = new Map<string, { p: number[]; ops: string; sigs: string[] }[]>();
  for (const p of scanned) {
    try {
      const s = def.solve(p);
      const count = (x: unknown) => readValue(x, "value", "").length;
      const shape = `${s.steps.map((t) => `${t.id}:${t.op}:${t.inputs.map((x) => (isNum(x) ? "n" : count(x))).join("")}>${isNum(t.value) ? "n" : count(t.value)}`).join("|")}|${count(s.answer)}`;
      const ops = [...new Set(s.steps.map((t) => stepSpec(t)?.spec.key ?? "").filter(Boolean))].sort().join(",");
      // every-sig@1: the exposed operations this question has, as the ratchet names them (kind of step · operator · key)
      const sigs = [...new Set(s.steps.flatMap((t) => { const x = stepSpec(t), k = x?.spec.key; return x && k ? [`${fold(t.id)}·${x.op}·${k}`] : []; }))];
      shapes.set(shape, [...(shapes.get(shape) ?? []), { p, ops, sigs }]);
    } catch (e) { if (errors.length < 5) errors.push({ stage: "solve", params: p.join(","), message: msg(e) }); }
  }
  coverage.shapes = shapes.size;
  const ordered = [...shapes.values()].sort((a, b) => b.length - a.length);
  // every shape when there are few; otherwise the commonest and the rarest (a rare branch is where arithmetic hides)
  const chosen = ordered.length <= MAX_SHAPES ? ordered : [...ordered.slice(0, MAX_SHAPES - 4), ...ordered.slice(-4)];
  coverage.shapesSampled = chosen.length;
  coverage.share = scanned.length ? Math.round((chosen.reduce((n, g) => n + g.length, 0) / scanned.length) * 1000) / 1000 : 0;
  const build = o.build ?? problemOf;
  const samples: QSample[] = [];
  const one = (p: number[], form: Form, census = false) => {
    const qid = `gen:${def.id}:${p.join(",")}${form === "mc" ? ":mc" : form === "word" ? ":w" : ""}`;
    try {
      const pr = build(qid);
      if (!pr) { errors.push({ stage: "build", form, params: p.join(","), message: "the question could not be built" }); return; }
      const answer = pr.type === "choice" && pr.options ? pr.options["ABCD".indexOf(pr.answer as string)] ?? pr.answer : pr.answer;
      samples.push({ form, params: p, qid, prompt: pr.prompt, figure: (pr as { figure?: unknown }).figure, steps: pr.steps as StepLike[], answer, ...(census ? { census } : {}) });
      if (!census) coverage[form]++;
    } catch (e) { errors.push({ stage: "build", form, params: p.join(","), message: msg(e) }); }
  };
  for (const g of chosen) {
    // inside a shape, one question for each set of operation keys first, then an even spread
    const byOps = new Map<string, number[][]>();
    for (const x of g) byOps.set(x.ops, [...(byOps.get(x.ops) ?? []), x.p]);
    const picks: number[][] = [];
    const lists = [...byOps.values()].map((xs) => spread(xs, PER_SHAPE));
    for (let i = 0; picks.length < Math.max(PER_SHAPE, Math.min(lists.length, PER_SHAPE + 3)) && lists.some((l) => l[i]); i++) for (const l of lists) if (l[i] && picks.length < PER_SHAPE + 3) picks.push(l[i]);
    // every-sig@1: the picks above take one question per SET of operation keys, so a shape with many steps (and many sets) can
    // leave out a question with an operation that is still a step (a halving that is a times-table fact in a few questions
    // only). Then a family that gained a step lost an exposure it still has. When an exposed operation of the shape is not in
    // any pick, the typed question that has the most of the missing ones is added as a census question, until every one is
    // seen. A census question only adds the exposed operations it shows (judge): the search for hidden calculations, opaque
    // steps and laws runs on the picks above, exactly as before, so no family's findings change because it was censused.
    const have = new Set(picks.flatMap((p) => g.find((x) => x.p === p)!.sigs));
    const extra: number[][] = [];
    for (;;) {
      let best: (typeof g)[number] | null = null, gain = 0;
      for (const x of g) { const n = x.sigs.filter((k) => !have.has(k)).length; if (n > gain) { best = x; gain = n; } }
      if (!best) break;
      best.sigs.forEach((k) => have.add(k));
      extra.push(best.p);
    }
    picks.forEach((p, i) => {
      one(p, "typed");
      if (i < 2 && def.word) one(p, "word");
      if (i < 2 && def.mc && def.type !== "set" && def.type !== "choice") one(p, "mc");
    });
    extra.forEach((p) => one(p, "typed", true));
  }
  return { samples, errors, coverage };
}
const gradeIntro = (c: string) => { try { return graph.get(c).gradeRange[0]; } catch { return null; } };
export function placementOf(def: Pick<Def, "id" | "competency">, qids: string[], gradeOf: (qid: string) => number | null = gradeOfQuestion): Placement {
  const introduced = gradeIntro(def.competency);
  const gs = qids.map((q) => { try { return gradeOf(q); } catch { return null; } }).map((g) => g ?? introduced).filter((g): g is number => g !== null);
  const effective = gs.length ? ([Math.min(...gs), Math.max(...gs)] as [number, number]) : introduced === null ? null : ([introduced, introduced] as [number, number]);
  return { introduced, effective, differs: !!effective && (effective[0] !== introduced || effective[1] !== introduced) };
}

/** The audit of one family from its sampled questions. */
export function judge(def: Pick<Def, "id" | "competency" | "needs">, sampled: Sampled, o: { gradeOf?: (qid: string) => number | null } = {}): FamilyAudit {
  const errors = [...sampled.errors];
  let scans: SampleScan[] = [];
  const census = sampled.samples.filter((q) => q.census), searched = sampled.samples.filter((q) => !q.census);
  try { scans = analyse(searched); } catch (e) { errors.push({ stage: "analyse", message: msg(e) }); }
  const typed = scans.filter((s) => s.form === "typed");
  const byQ = new Map(sampled.samples.map((q) => [q.qid, q]));
  const base = (qid: string) => qid.replace(/:(mc|w)$/, "");
  // the same parameters in another form: is the calculation's result printed there?
  const formsOf = (o: Operation): Form[] => {
    const out: Form[] = ["typed"];
    for (const [suffix, form] of [[":w", "word"], [":mc", "mc"]] as const) {
      const q = byQ.get(base(o.qid) + suffix);
      if (!q) continue;
      const shown = [...readText(q.prompt, "prompt", "prompt"), ...readFigure(q.figure)].some((g) => g.role !== "identifier" && eq(g.v, o.v));
      if (o.state === "exposed" || !shown) out.push(form);
    }
    return out;
  };
  const ops = new Map<string, OpSummary & { qs: Set<string> }>();
  for (const s of typed) for (const op of s.operations) {
    if (op.spec.cls === "basic") continue;
    // one signature for all times-table facts of a step (the fact itself, 7 × 8, stays in the example)
    const sig = `${op.kind}·${op.op}·${op.spec.cls === "fact" ? "MT" : op.spec.key ?? op.spec.cls}`;
    const k = `${op.state}|${sig}`;
    const cur = ops.get(k);
    const forms = formsOf(op);
    if (cur) { if (!cur.qs.has(op.qid) && cur.at.length < 2) cur.at.push({ qid: op.qid, step: op.step }); cur.qs.add(op.qid); for (const f of forms) if (!cur.forms.includes(f)) cur.forms.push(f); if (STRENGTH[op.verified] > STRENGTH[cur.verified]) cur.verified = op.verified; }
    else ops.set(k, { sig, state: op.state, verified: op.verified, kind: op.kind, op: op.op, cls: op.spec.cls, skill: op.spec.skill, key: op.spec.key, occurrences: 0, rate: 0, forms, example: `${op.step}: ${say(op)}`, exampleQid: op.qid, at: [{ qid: op.qid, step: op.step }], operands: { a: `${op.a.role} (${op.a.at})`, b: `${op.b.role} (${op.b.at})` }, qs: new Set([op.qid]) });
  }
  // every-sig@1: an operation that is a step in a census question only is recorded as exposed (seen in no searched question:
  // occurrences 0); census questions add nothing else
  for (const q of census) for (const op of lay(q).ops) {
    if (op.spec.cls === "basic") continue;
    const sig = `${op.kind}·${op.op}·${op.spec.cls === "fact" ? "MT" : op.spec.key ?? op.spec.cls}`;
    if (!ops.has(`exposed|${sig}`)) ops.set(`exposed|${sig}`, { sig, state: "exposed", verified: "step", kind: op.kind, op: op.op, cls: op.spec.cls, skill: op.spec.skill, key: op.spec.key, occurrences: 0, rate: 0, forms: ["typed"], example: `${op.step}: ${say(op)}`, exampleQid: op.qid, at: [{ qid: op.qid, step: op.step }], operands: { a: `${op.a.role} (${op.a.at})`, b: `${op.b.role} (${op.b.at})` }, qs: new Set() });
  }
  const operations = [...ops.values()].map(({ qs, ...x }) => ({ ...x, occurrences: qs.size, rate: typed.length ? Math.round((qs.size / typed.length) * 100) / 100 : 0, forms: [...x.forms].sort() })).sort((a, b) => a.state.localeCompare(b.state) || a.sig.localeCompare(b.sig));
  const tally = (pick: (s: SampleScan) => Finding[]) => {
    const m = new Map<string, { kind: string; count: number; example: string }>();
    for (const s of typed) for (const f of pick(s)) { const c = m.get(f.kind); if (c) c.count++; else m.set(f.kind, { kind: f.kind, count: 1, example: `${f.qid} ${f.step}: ${f.why}` }); }
    return [...m.values()].sort((a, b) => a.kind.localeCompare(b.kind));
  };
  const opaque = tally((s) => s.opaque), cands = tally((s) => s.candidates), refuted = tally((s) => s.refuted), unexplained = tally((s) => s.unexplained);
  const hidden = operations.filter((x) => x.state === "hidden"), exposed = operations.filter((x) => x.state === "exposed");
  // an opaque step the audit could explain operation by operation is not counted twice
  const opaqueOnly = opaque.filter((x) => !hidden.some((h) => h.kind === x.kind));
  const observed = [...new Set(operations.map((x) => x.skill).filter((x): x is string => !!x))].sort();
  const declared = def.needs ? [...def.needs] : null;
  const declaredArith = (declared ?? []).filter((c) => ARITHMETIC_SKILL.has(c) || /^MATH\.number\.(integer|multi|long|multiplication|decimal|fraction)/.test(c));
  const needs = { declared, observed, undeclared: declared ? observed.filter((s) => !declared.includes(s)) : [], unobserved: declaredArith.filter((s) => !observed.includes(s)) };
  const reasons: string[] = [];
  const c = sampled.coverage;
  const hasHidden = hidden.length > 0;
  let classification: Classification;
  if (errors.length) reasons.push(`${errors.length} audit error${errors.length > 1 ? "s" : ""}: ${errors[0].stage}${errors[0].form ? ` (${errors[0].form})` : ""} ${errors[0].message}`);
  if (!c.candidates && !errors.length) reasons.push("no candidates to sample");
  if (c.typed && c.typed < Math.min(MIN_TYPED, c.candidates)) reasons.push(`only ${c.typed} typed questions sampled`);
  if (c.shapesSampled < c.shapes) reasons.push(`${c.shapes - c.shapesSampled} of ${c.shapes} solution shapes not sampled (${Math.round((1 - c.share) * 100)}% of candidates)`);
  if (cands.length && !hasHidden) reasons.push(`${cands.reduce((n, x) => n + x.count, 0)} unverified candidate calculations`);
  if (unexplained.length) reasons.push(`${unexplained.reduce((n, x) => n + x.count, 0)} new numbers the audit cannot derive`);
  if (opaqueOnly.length) reasons.push(`${opaqueOnly.length} kind${opaqueOnly.length > 1 ? "s" : ""} of step name arithmetic the audit cannot take apart (${opaqueOnly.map((x) => x.kind).slice(0, 4).join(", ")})`);
  if (hidden.length) classification = exposed.length ? "partly-hidden" : "hidden";
  else if (errors.length) classification = "audit-error";
  else if (!c.candidates || !c.typed) classification = "unsupported";
  else if (c.typed < Math.min(MIN_TYPED, c.candidates) || c.shapesSampled < c.shapes || cands.length) classification = "insufficient-coverage";
  else if (unexplained.length || opaqueOnly.length) classification = "unsupported";
  else classification = exposed.length ? "exposed" : "no-arithmetic";
  return {
    id: def.id, competency: def.competency, classification, reasons,
    placement: placementOf(def as Def, searched.filter((q) => q.form === "typed").map((q) => q.qid), o.gradeOf),
    coverage: c, operations, opaque: opaqueOnly, candidates: cands, refuted, unexplained, needs, errors,
    signedHidden: hidden.some((x) => x.cls === "signed"),
  };
}
export const auditDef = (def: Def, params: number[][], forms: Form[] = ["typed"]): FamilyAudit => {
  const errors: AuditError[] = [], samples: QSample[] = [];
  const coverage = { candidates: params.length, scanned: params.length, shapes: 1, shapesSampled: 1, share: 1, typed: 0, word: 0, mc: 0, figure: !!def.figure };
  for (const p of params) for (const form of forms) {
    try {
      const s = def.solve(p);
      samples.push({ form, params: p, qid: `gen:${def.id}:${p.join(",")}${form === "mc" ? ":mc" : form === "word" ? ":w" : ""}`, prompt: form === "word" && def.word ? def.word(p) : def.prompt(p), figure: def.figure?.(p) ?? undefined, steps: s.steps as StepLike[], answer: s.answer });
      coverage[form]++;
    } catch (e) { errors.push({ stage: "build", form, params: p.join(","), message: msg(e) }); }
  }
  return judge(def, { samples, errors, coverage }, { gradeOf: () => null });
};
export function auditFamily(fam: string): FamilyAudit {
  const def = FAMILIES.get(fam)!;
  try { return judge(def, sampleFamily(def)); } catch (e) {
    return judge(def, { samples: [], errors: [{ stage: "analyse", message: msg(e) }], coverage: { candidates: 0, scanned: 0, shapes: 0, shapesSampled: 0, share: 0, typed: 0, word: 0, mc: 0, figure: !!def.figure } });
  }
}
export const auditAll = (ids: Iterable<string> = FAMILIES.keys()): FamilyAudit[] => [...ids].map(auditFamily);

// ───────────────────────────── the ratchet ─────────────────────────────
/** What the ratchet keeps for one family: every operation, hidden or exposed, and how far recovery can follow each exposed one. */
export interface BaselineFamily {
  c: Classification;
  /** hidden operations: signature → forms affected ("t", "w", "m") */
  h: Record<string, string>;
  /** exposed operations: signature → diagnostic level reached (0 exposed, 1 tagged, 2 assessable, 3 recoverable) */
  e: Record<string, number>;
  /** kinds of step that are opaque */
  o: string[];
}
export interface Baseline { version: string; families: Record<string, BaselineFamily> }
export const LEVELS = ["exposed", "tagged", "assessable", "recoverable"] as const;
const letters = (fs: Form[]) => fs.map((f) => f[0]).sort().join("");
export function baselineFamily(a: FamilyAudit, levelOf: (sig: string) => number = () => 0): BaselineFamily {
  const h: Record<string, string> = {}, e: Record<string, number> = {};
  for (const x of a.operations) if (x.state === "hidden") h[x.sig] = letters(x.forms); else e[x.sig] = levelOf(x.sig);
  return { c: a.classification, h, e, o: a.opaque.map((x) => x.kind).sort() };
}
const RANK: Record<Classification, number> = { "no-arithmetic": 0, exposed: 0, "partly-hidden": 1, hidden: 2, "insufficient-coverage": 3, unsupported: 3, "audit-error": 4 };
export interface Regression { family: string; kind: "new-hidden-operation" | "more-forms-affected" | "lost-exposure" | "lost-diagnostic-coverage" | "new-opaque-step" | "worse-classification" | "new-family-hides"; detail: string }
/**
 * Per-family, per-operation comparison with the baseline. Being listed in the baseline protects nothing: a family already
 * recorded as hiding arithmetic still fails when it hides one more operation, in one more form, exposes one fewer, or when an
 * exposed operation can no longer be followed as far as it could.
 */
export function compare(base: Baseline, now: Record<string, BaselineFamily>): { regressions: Regression[]; improvements: string[] } {
  const regressions: Regression[] = [], improvements: string[] = [];
  for (const [id, n] of Object.entries(now)) {
    const b = base.families[id];
    if (!b) {
      for (const sig of Object.keys(n.h)) regressions.push({ family: id, kind: "new-family-hides", detail: sig });
      for (const k of n.o) regressions.push({ family: id, kind: "new-family-hides", detail: `opaque step ${k}` });
      if (RANK[n.c] >= 3) regressions.push({ family: id, kind: "worse-classification", detail: `new family is ${n.c}` });
      continue;
    }
    for (const [sig, forms] of Object.entries(n.h)) {
      // an operation that was exposed and is now hidden is reported once, as lost exposure, below
      if (!(sig in b.h)) { if (!(sig in b.e)) regressions.push({ family: id, kind: "new-hidden-operation", detail: sig }); }
      else { const more = [...forms].filter((f) => !b.h[sig].includes(f)); if (more.length) regressions.push({ family: id, kind: "more-forms-affected", detail: `${sig}: now also ${more.join("")}` }); }
    }
    for (const k of n.o) if (!b.o.includes(k)) regressions.push({ family: id, kind: "new-opaque-step", detail: k });
    for (const [sig, level] of Object.entries(b.e)) {
      if (!(sig in n.e)) regressions.push({ family: id, kind: "lost-exposure", detail: `${sig}${sig in n.h ? " (now hidden)" : " (no longer a step)"}` });
      else if (n.e[sig] < level) regressions.push({ family: id, kind: "lost-diagnostic-coverage", detail: `${sig}: ${LEVELS[level]} → ${LEVELS[n.e[sig]]}` });
      else if (n.e[sig] > level) improvements.push(`${id}: ${sig} ${LEVELS[level]} → ${LEVELS[n.e[sig]]}`);
    }
    // unmasked@1: "hidden" and "partly-hidden" take precedence over "cannot tell" when a family is classified, so a family
    // that hid verified calculations AND had steps the audit cannot read was recorded as hidden. When every one of its
    // verified hidden calculations has become a step, what is left is the part the audit could never read: that was there
    // before, behind the hidden verdict, and is not a new fault. Anything that really got worse is still caught above (a new
    // hidden operation, a new opaque step, a lost or less followed exposure).
    const unmasked = (b.c === "hidden" || b.c === "partly-hidden") && (n.c === "insufficient-coverage" || n.c === "unsupported") && Object.keys(n.h).length === 0;
    if (unmasked) improvements.push(`${id}: ${b.c} → ${n.c} (no verified hidden calculation is left; what remains is what the audit cannot read)`);
    else if (RANK[n.c] > RANK[b.c]) regressions.push({ family: id, kind: "worse-classification", detail: `${b.c} → ${n.c}` });
    else if (RANK[n.c] < RANK[b.c]) improvements.push(`${id}: ${b.c} → ${n.c}`);
    for (const sig of Object.keys(b.h)) if (!(sig in n.h)) improvements.push(`${id}: no longer hides ${sig}`);
    for (const k of b.o) if (!n.o.includes(k)) improvements.push(`${id}: step ${k} is no longer opaque`);
  }
  for (const id of Object.keys(base.families)) if (!(id in now)) improvements.push(`${id}: no longer a family`);
  return { regressions, improvements };
}
