/**
 * child-lab@2: how a lab child works a question out — from the question's own words and picture only.
 *
 * Nothing here reads a question's answer, its worked solution, its generator parameters or its skill id. A question is
 * worked one of these ways, or not at all:
 *   - a plain calculation in the prompt ("126 ÷ 7 = ?", "Work out (−8) × 4 − (−60) ÷ (−4).", "Which equals 8 × 6?");
 *   - a prompt shape the lab knows (a quadratic, a box to fill, an array, a temperature change …), read from the words;
 *   - a picture the question carries (base-ten blocks).
 * Every operation is applied with the child's own facts (`Ops`) and recorded as a step whose operands point at the steps
 * they came from (`from`: a step number, or "given" for a number read from the question). Nothing is matched by value.
 * A question none of these cover is `unsupported`: the child says it cannot tell, and the lab never fills the gap with
 * the right answer.
 */
import type { Question } from "../content";

/** "move" (a, b): a term b carried across "=" to the side that holds a — exactly a − b (it changes its sign on the way) */
export type Op = "mul" | "div" | "add" | "sub" | "pow" | "root" | "fbottom" | "fscale" | "move";
/** one fact the child recalls or one operation it performs, with which slip (if any) changed it */
export interface Fact { op: Op; a: number; b: number; result: number; slip: string | null }
export interface Ops {
  fact(op: Op, a: number, b: number): Fact;
  /** the slip (if any) that makes this child work a chain of + − × ÷ strictly from left to right, brackets still first */
  leftToRight?(): string | null;
}
export interface Step { n: number; op: Op | "compare" | "order" | "pick"; args: number[]; from: (number | "given")[]; value: number; slip: string | null; note?: string }
export interface Work { route: string; steps: Step[]; text: string; note?: string }
export type Worked = { ok: true; work: Work } | { ok: false; why: string };

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
/** fbottom: the bottom two fractions (bottoms a and b) are added over; fscale: what a top over bottom a is multiplied by
 * to rename it over bottom b */
export const exact = (op: Op, a: number, b: number): number =>
  op === "fbottom" ? (a * b) / gcd(a, b) : op === "fscale" ? b / a : op === "mul" ? a * b : op === "div" ? a / b : op === "add" ? a + b : op === "sub" ? a - b : op === "pow" ? a ** b : op === "move" ? a - b : Math.sqrt(a);

interface Val { v: number; ref: number | "given" }
/** a calculation in progress: every value carries where it came from */
export class Calc {
  steps: Step[] = [];
  private ops: Ops;
  constructor(ops: Ops) { this.ops = ops; }
  given(v: number): Val { return { v, ref: "given" }; }
  private push(op: Step["op"], args: number[], from: (number | "given")[], value: number, slip: string | null, note?: string): Val {
    const n = this.steps.length + 1; this.steps.push({ n, op, args, from, value, slip, ...(note ? { note } : {}) }); return { v: value, ref: n };
  }
  /** a single fact or operation, as the child does it */
  fact(op: Op, x: Val, y: Val): Val { const f = this.ops.fact(op, x.v, y.v); return this.push(op, [x.v, y.v], [x.ref, y.ref], f.result, f.slip); }
  /** multiplication: a fact when both are up to 10, otherwise partial products of the larger number's digits, added up */
  mul(x: Val, y: Val): Val {
    const [big, small] = Math.abs(x.v) >= Math.abs(y.v) ? [x, y] : [y, x];
    if (!Number.isInteger(big.v) || !Number.isInteger(small.v) || Math.abs(big.v) <= 10 || Math.abs(small.v) > 10 || small.v === 0 || big.v % 10 === 0) return this.fact("mul", x, y);
    // a sign is handled as its own fact first (so a sign slip shows), then the digits
    if (big.v < 0 || small.v < 0) {
      const sign = this.fact("mul", this.given(Math.sign(big.v)), this.given(Math.sign(small.v)));
      const mag = this.mul(this.given(Math.abs(big.v)), this.given(Math.abs(small.v)));
      return this.fact("mul", sign, mag);
    }
    const ds = String(big.v).split("").reverse().map(Number);
    let total: Val | null = null;
    ds.forEach((d, k) => {
      if (d === 0) return;
      const part = this.fact("mul", this.given(d), small);
      const placed = k === 0 ? part : this.fact("mul", part, this.given(10 ** k));
      total = total ? this.fact("add", total, placed) : placed;
    });
    return total ?? this.given(0);
  }
  /** division: a fact when the quotient is a one-digit table fact, otherwise school long division with the child's own facts */
  div(x: Val, y: Val): Val {
    const a = x.v, d = y.v;
    if (!Number.isInteger(a) || !Number.isInteger(d) || d <= 0 || d > 10 || a < 0 || a / d <= 10) return this.fact("div", x, y);
    let c: Val | null = null; const digits: Val[] = [];
    for (const ch of String(a)) {
      const cur: Val = c === null ? this.given(Number(ch)) : this.fact("add", this.fact("mul", c, this.given(10)), this.given(Number(ch)));
      if (cur.v < d && digits.length === 0) { c = cur; continue; }
      let k: Val;
      if (cur.v % d === 0 && cur.v / d <= 10) k = this.fact("div", cur, y);
      else { let best = 0; for (let t = 1; t <= 9; t++) if (this.ops.fact("mul", d, t).result <= cur.v) best = t; k = this.push("pick", [cur.v, d], [cur.ref, y.ref], best, null, "largest digit whose product fits"); }
      if (k.v > 9 || k.v < 0 || !Number.isInteger(k.v)) return this.push("div", [a, d], [x.ref, y.ref], NaN, null, "a quotient digit out of range");
      digits.push(k);
      c = this.fact("sub", cur, this.fact("mul", y, k));
    }
    if (!digits.length) return this.fact("div", x, y);
    let q: Val = digits[0];
    for (const k of digits.slice(1)) q = this.fact("add", this.fact("mul", q, this.given(10)), k);
    return q;
  }
  add(x: Val, y: Val) { return this.fact("add", x, y); }
  sub(x: Val, y: Val) { return this.fact("sub", x, y); }
  pow(x: Val, y: Val) { return this.fact("pow", x, y); }
  root(x: Val) { return this.fact("root", x, this.given(2)); }
  /** a term `t` (with its sign) moved across "=" to the side that holds `x` */
  move(x: Val, t: Val) { return this.fact("move", x, t); }
  /** the whole number whose square is x, found as the child does: the largest t whose square (its own t × t) fits in x */
  sqrtBy(x: Val): Val {
    let best = 0;
    for (let t = 1; t <= 20; t++) if (this.ops.fact("mul", t, t).result <= x.v) best = t;
    if (!best) return this.push("pick", [x.v], [x.ref], NaN, null, "no square fits");
    const sq = this.fact("mul", this.given(best), this.given(best));
    return this.push("pick", [x.v, sq.v], [x.ref, sq.ref], best, null, "largest number whose square fits");
  }
  /** the highest common factor, found as the child does: the largest g that its own division facts say divides both */
  hcfBy(x: Val, y: Val): Val {
    let g = 0;
    for (let t = Math.min(Math.abs(x.v), Math.abs(y.v)); t >= 1 && !g; t--) if (Number.isInteger(this.ops.fact("div", x.v, t).result) && Number.isInteger(this.ops.fact("div", y.v, t).result)) g = t;
    return this.push("pick", [x.v, y.v], [x.ref, y.ref], g || NaN, null, "largest number that divides both");
  }
  /** this child's evaluation-order slip, if it has one */
  leftToRight(): string | null { return this.ops.leftToRight?.() ?? null; }
  /** the step that made v was done in the wrong order because of `slip` (an operation's own slip, if any, stays) */
  mark(v: Val, slip: string): void { if (v.ref !== "given") { const st = this.steps[v.ref - 1]; if (st && !st.slip) st.slip = slip; } }
  compare(x: Val, note: string): Val { return this.push("compare", [x.v], [x.ref], x.v > 0 ? 2 : x.v === 0 ? 1 : 0, null, note); }
}

// ------------------------------------------------------------------ plain calculations

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** the calculation written in the prompt, in plain symbols ("(−8) × 4" → "(-8)*4"), or null */
export function normalise(src: string): string | null {
  // a written fraction ("7/8") is one number: "−7/8 ÷ 3/5" is (−7/8) ÷ (3/5), not ((−7 ÷ 8) ÷ 3) ÷ 5
  const s = src.replace(/(\d+)\/(\d+)/g, "($1/$2)").replace(/[−–]/g, "-").replace(/×/g, "*").replace(/÷/g, "/")
    .replace(/⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => { const neg = m.startsWith("⁻"); const n = [...m.replace("⁻", "")].map((c) => SUP.indexOf(c)).join(""); return neg ? `^(-${n})` : `^${n}`; })
    .replace(/\s+/g, "");
  return /^[-+*/^().√\d]+$/.test(s) && /\d/.test(s) ? s : null;
}
/** a plain calculation worked with the child's operations (null: not a well-formed calculation) */
export function evaluate(src: string, calc: Calc): Val | null {
  const s = normalise(src); if (s === null) return null;
  let i = 0;
  const fail = () => { throw new Error("parse"); };
  const atom = (): Val => {
    if (s[i] === "(") { i++; const v = top(); if (s[i] !== ")") fail(); i++; return v; }
    if (s[i] === "√") { i++; return calc.root(atom()); }
    const m = /^\d+(\.\d+)?/.exec(s.slice(i)); if (!m) fail(); i += m![0].length; return calc.given(Number(m![0]));
  };
  // exponent binds tighter than a leading minus (−3² = −9) and is right-associative (2^3^2 = 2^9)
  const power = (): Val => { const b = atom(); if (s[i] === "^") { i++; return calc.pow(b, unary()); } return b; };
  const unary = (): Val => { if (s[i] === "-") { i++; const v = unary(); return v.ref === "given" ? calc.given(-v.v) : calc.mul(calc.given(-1), v); } if (s[i] === "+") { i++; return unary(); } return power(); };
  const term = (): Val => { let v = unary(); while (s[i] === "*" || s[i] === "/") { const o = s[i++]; const r = unary(); v = o === "*" ? calc.mul(v, r) : calc.div(v, r); } return v; };
  const expr = (): Val => { let v = term(); while (s[i] === "+" || s[i] === "-") { const o = s[i++]; const r = term(); v = o === "+" ? calc.add(v, r) : calc.sub(v, r); } return v; };
  // the left-to-right slip: one chain of + − × ÷ is worked strictly in the order it is written (2 + 3 × 4 = 20); brackets
  // are still worked first. An adding or taking-away done while a × or ÷ still waits to its right is the slip firing
  const slip = calc.leftToRight();
  const chain = (): Val => {
    const ops: string[] = []; const vals: Val[] = [unary()];
    while (s[i] === "+" || s[i] === "-" || s[i] === "*" || s[i] === "/") { ops.push(s[i++]); vals.push(unary()); }
    let v = vals[0];
    ops.forEach((o, k) => {
      const r = vals[k + 1];
      v = o === "+" ? calc.add(v, r) : o === "-" ? calc.sub(v, r) : o === "*" ? calc.mul(v, r) : calc.div(v, r);
      if ((o === "+" || o === "-") && ops.slice(k + 1).some((x) => x === "*" || x === "/")) calc.mark(v, slip!);
    });
    return v;
  };
  const top = (): Val => (slip ? chain() : expr());
  try { const v = top(); return i === s.length ? v : null; } catch { return null; }
}

/** the calculation a prompt asks for, after the words around it ("Work out", "= ?", "(Split 8 into 5 + 3 if it helps.)") */
export function askedCalculation(prompt: string): string | null {
  let p = prompt.replace(/\s*Choose one\.?\s*$/i, "").trim();
  p = p.replace(/\s*\([^()]*[A-Za-z][^()]*\)\s*$/, "").trim(); // a trailing hint in words
  const sentences = p.split(/(?<=[.?])\s+(?=[A-Z])/);
  let last = sentences.at(-1)!.trim();
  last = last.replace(/^(?:So|Now)\s+/i, "").replace(/^[A-Z][A-Za-z ,']*:\s*(?=[(√\d−-])/, "").replace(/^(?:Work out|Calculate|Find the value of|Find|Evaluate|What is|Which equals|Quick one:)\s*/i, "").replace(/\s*(?:=\s*\?|\?|\.)\s*$/, "").trim();
  // "7 × 6 = 7 × 5 + 7 × 1 = 35 + 7 = ?": the child works the last expression of the chain
  const chain = last.split(/\s=\s/); last = chain.at(-1)!.trim();
  // an equation with an unknown ("5x = 5") is not a chain of calculations: its right side is not what is asked
  if (chain.slice(0, -1).some((x) => normalise(x.trim()) === null)) return null;
  if (normalise(last) === null) return null;
  // the method the question gives ("18 × 7 = 10 × 7 + 8 × 7. What is 18 × 7?") is the one the child follows
  for (const s of sentences.slice(0, -1)) { const parts = s.replace(/[.:]\s*$/, "").split(/\s=\s/).map((x) => x.replace(/^.*:\s*/, "").trim()); const at = parts.findIndex((x) => normalise(x) === normalise(last)); if (at >= 0 && at < parts.length - 1 && normalise(parts.at(-1)!) !== null && !/^\d+$/.test(normalise(parts.at(-1)!)!)) return parts.at(-1)!; }
  return last;
}

// ------------------------------------------------------------------ prompt shapes the lab knows

const NUM = String.raw`[−-]?\d+`;
const num = (x: string) => Number(x.replace(/[−–]/g, "-"));
/** "x² − 4x − 20" or "4x² − kx + 16" → coefficients (a, b, c); k stays null */
export function quadratic(src: string): { a: number; b: number | null; c: number } | null {
  const m = new RegExp(String.raw`(\d*)x²\s*(?:([+−-])\s*(\d*)(x|kx))?\s*(?:([+−-])\s*(\d+))?\s*=\s*0`).exec(src);
  if (!m) return null;
  const a = m[1] ? Number(m[1]) : 1;
  const b = m[4] === "kx" ? null : m[4] ? (m[2] === "+" ? 1 : -1) * (m[3] ? Number(m[3]) : 1) : 0;
  const c = m[6] ? (m[5] === "+" ? 1 : -1) * Number(m[6]) : 0;
  return { a, b, c };
}
const fmt = (v: number): string | null => {
  if (!Number.isFinite(v)) return null;
  if (Number.isInteger(v)) return String(v);
  for (let d = 2; d <= 1000; d++) { const n = Math.round(v * d); if (Math.abs(n / d - v) < 1e-9) return `${n}/${d}`; }
  return null;
};

/** numbers typed as a tuple, "(3, -2)"; null when one of them is not a whole number */
const tuple = (xs: number[]): string | undefined => (xs.every(Number.isInteger) ? `(${xs.join(", ")})` : undefined);

/**
 * two numbers r, s with r × s = P and r + s = S: for each number r that divides P, s = P ÷ r with the child's own
 * division, kept when its own r + s comes to S; when none does (a slip changed a quotient), the pair whose sum came
 * closest. Listing the divisors of P is not a fact any slip touches. The working of the pair given is recorded.
 */
function splitPair(calc: Calc, P: number, S: number): { r: number; s: number; exact: boolean } | null {
  if (!Number.isInteger(P) || P === 0) return null;
  const tryPair = (r: number) => { const s = calc.div(calc.given(P), calc.given(r)); return { r, s: s.v, sum: calc.add(calc.given(r), s).v }; };
  let best: { r: number; s: number; sum: number } | null = null;
  for (let r = -Math.abs(P); r <= Math.abs(P); r++) {
    if (!r || P % r !== 0) continue;
    const before = calc.steps.length; const t = tryPair(r); calc.steps.length = before;
    if (!Number.isInteger(t.s) || !t.s) continue;
    if (t.sum === S) { best = t; break; }
    if (!best || Math.abs(t.sum - S) < Math.abs(best.sum - S)) best = t;
  }
  if (!best) return null;
  tryPair(best.r);
  return { r: best.r, s: best.s, exact: best.sum === S };
}

/** a + c over a common bottom, the child's way: the wholes added, a bottom both share (fbottom), each top renamed over it
 * (fscale, then × with its own facts), the tops added */
function fracSum(calc: Calc, w1: Val | null, a: Val, b: Val, w2: Val | null, c: Val, d: Val): number {
  const L = calc.fact("fbottom", b, d);
  const top = calc.add(calc.mul(a, calc.fact("fscale", b, L)), calc.mul(c, calc.fact("fscale", d, L)));
  const part = calc.fact("div", top, L);
  const whole = w1 && w2 ? calc.add(w1, w2) : w1 ?? w2;
  return whole ? calc.add(whole, part).v : part.v;
}
/** a − c: both written as improper fractions, over a common bottom (the smallest multiple of both, listed, not recalled), then
 * the tops taken away with its own facts */
function fracDiff(calc: Calc, w1: Val | null, a: Val, b: Val, w2: Val | null, c: Val, d: Val): number {
  const top1 = w1 ? calc.add(calc.mul(w1, b), a) : a, top2 = w2 ? calc.add(calc.mul(w2, d), c) : c;
  let l = b.v; while (l % d.v !== 0) l += b.v;
  calc.steps.push({ n: calc.steps.length + 1, op: "pick", args: [b.v, d.v], from: [b.ref, d.ref], value: l, slip: null, note: "smallest multiple of both bottoms" });
  const L: Val = { v: l, ref: calc.steps.length };
  const top = calc.sub(calc.mul(top1, calc.div(L, b)), calc.mul(top2, calc.div(L, d)));
  return calc.fact("div", top, L).v;
}
/** a value as a mixed number in its simplest form ("3 51/56"), a whole number, or a proper fraction */
function mixedText(v: number): string | null {
  if (!Number.isFinite(v) || v < 0) return null;
  const w = Math.floor(v + 1e-9), f = fmt(v - w);
  return f === null ? null : f === "0" ? String(w) : w === 0 ? f : `${w} ${f}`;
}
/** one side of a linear equation as written ("2x + 5", "x − 11", "5(x − 4)", "19 − 4"), term by term with signs; null if not */
type Term = { x: number; n: number; bracket?: number };
export function linearSide(src: string): Term[] | null {
  const s = src.replace(/[−–]/g, "-").replace(/\s+/g, "");
  const re = /([+-]?)(?:(\d*)\(x([+-])(\d+)\)|(\d*)x|(\d+))/y;
  const out: Term[] = []; let i = 0;
  while (i < s.length) {
    re.lastIndex = i; const m = re.exec(s); if (!m || m[0] === "" || (out.length && !m[1])) return null;
    const sg = m[1] === "-" ? -1 : 1;
    if (m[4] !== undefined) out.push({ x: sg * (m[2] ? Number(m[2]) : 1), n: (m[3] === "-" ? -1 : 1) * Number(m[4]), bracket: sg * (m[2] ? Number(m[2]) : 1) });
    else if (m[6] !== undefined) out.push({ x: 0, n: sg * Number(m[6]) });
    else out.push({ x: sg * (m[5] ? Number(m[5]) : 1), n: 0 });
    i = re.lastIndex;
  }
  return out.length ? out : null;
}
/**
 * a linear equation solved as a child is taught to: open any bracket (k × the number inside), gather the numbers on the
 * right (in order), move every x term on the right to the left and every number on the left to the right (each a `move`,
 * done with the child's own facts), then divide by the number of x's
 */
function solveLinear(calc: Calc, left: Term[], right: Term[]): Val | null {
  const open = (ts: Term[]) => ts.flatMap((t): { x: number; n: Val | null }[] => (t.bracket === undefined ? [{ x: t.x, n: t.n ? calc.given(t.n) : null }] : [{ x: t.bracket, n: null }, { x: 0, n: calc.mul(calc.given(t.bracket), calc.given(t.n)) }]));
  const L = open(left), R = open(right);
  const gather = (vs: Val[]) => vs.slice(1).reduce((acc, v) => (v.ref === "given" && v.v < 0 ? calc.sub(acc, calc.given(-v.v)) : calc.add(acc, v)), vs[0]);
  const lx = L.filter((t) => t.x).map((t) => calc.given(t.x)); if (!lx.length) return null;
  let coef = gather(lx);
  const rn = R.map((t) => t.n).filter((v): v is Val => v !== null);
  let num = rn.length ? gather(rn) : calc.given(0);
  for (const t of R) if (t.x) coef = calc.move(coef, calc.given(t.x));
  for (const t of L) if (t.n) num = calc.move(num, t.n);
  return calc.div(num, coef);
}

type Shape = (q: Question, calc: Calc) => { value: number | null; text?: string; route: string } | null;
// order of operations: a story acted out step by step, in the order the story tells it (the six stories of Class 5–6 order
// of operations). Acting a story out is not working a written expression, so the left-to-right slip does not touch it
const STORIES: { re: RegExp; act: (calc: Calc, a: Val, b: Val, c: Val) => Val }[] = [
  { re: /has (\d+) marbles and buys (\d+) packets with (\d+) marbles in each\. How many marbles/, act: (k, a, b, c) => k.add(a, k.mul(b, c)) },
  { re: /has ₹(\d+) and buys (\d+) pens costing ₹(\d+) each\. How many rupees are left/, act: (k, a, b, c) => k.sub(a, k.mul(b, c)) },
  { re: /A hall has (\d+) rows of chairs\. Each row has (\d+) red chairs and (\d+) blue chairs\. How many chairs/, act: (k, rows, r, bl) => k.mul(k.add(r, bl), rows) },
  { re: /A bus has (\d+) passengers\. At a stop, (\d+) people get off and then (\d+) people get on\. How many passengers/, act: (k, a, b, c) => k.add(k.sub(a, b), c) },
  { re: /has (\d+) stickers\. A packet of (\d+) stickers is shared equally among (\d+) friends, and \S+ is one of them\. How many stickers/, act: (k, a, b, c) => k.add(a, k.div(b, c)) },
  { re: /There are (\d+) boxes with (\d+) mangoes in each\. From every box, (\d+) mangoes are taken out for a neighbour\. How many mangoes are left/, act: (k, a, b, c) => k.mul(a, k.sub(b, c)) },
];
const storyOf = (prompt: string, calc: Calc): Val | null => {
  for (const s of STORIES) { const m = s.re.exec(prompt); if (m) return s.act(calc, calc.given(Number(m[1])), calc.given(Number(m[2])), calc.given(Number(m[3]))); }
  return null;
};
/** an expression cut into its terms at + and − outside brackets; a child working strictly left to right also cuts at × and ÷ */
const termsOf = (e: string, everySign: boolean): string[] => {
  const out: string[] = []; let depth = 0, cur = "";
  for (const t of e.split(/\s+/)) {
    const cut = depth === 0 && (t === "+" || t === "−" || (everySign && (t === "×" || t === "÷")));
    if (cut) { out.push(cur.trim()); cur = t === "−" ? "− " : ""; continue; }
    depth += (t.match(/\(/g) ?? []).length - (t.match(/\)/g) ?? []).length; cur += `${t} `;
  }
  out.push(cur.trim());
  return out;
};
const SHAPES: Shape[] = [
  // Solve ax + b = c (or with x on both sides, or a bracket): the child's own moves across "="
  (q, calc) => {
    const m = /^Solve ([^=.]+?) = ([^=]+?)\. What is x\?/.exec(q.prompt); if (!m || /[²³]/.test(m[0])) return null;
    const l = linearSide(m[1]), r = linearSide(m[2]); if (!l || !r) return null;
    const x = solveLinear(calc, l, r);
    return x ? { value: x.v, route: "move terms across =, then divide" } : null;
  },
  // Find x: x + b = c, x − b = c, ax = c (moves and a division, as above); x ÷ a = c is undone by multiplying
  (q, calc) => {
    const m = /^Find x: ([^=]+?) = ([−-]?\d+)\./.exec(q.prompt); if (!m) return null;
    const d = /^x ÷ (\d+)$/.exec(m[1].trim());
    if (d) return { value: calc.mul(calc.given(num(m[2])), calc.given(Number(d[1]))).v, route: "undo ÷ by ×" };
    const l = linearSide(m[1]), r = linearSide(m[2]); if (!l || !r) return null;
    const x = solveLinear(calc, l, r);
    return x ? { value: x.v, route: "move terms across =, then divide" } : null;
  },
  // the same one-step equations told as stories: worked straight from the story, no equation written
  (q, calc) => {
    let m = /gave \w+ (\d+) more, and now \w+ has (\d+)\. How many/.exec(q.prompt);
    if (m) return { value: calc.sub(calc.given(Number(m[2])), calc.given(Number(m[1]))).v, route: "now − given" };
    if ((m = /spent ₹(\d+) on a \w+\. ₹(\d+) is left\. How many rupees/.exec(q.prompt))) return { value: calc.add(calc.given(Number(m[2])), calc.given(Number(m[1]))).v, route: "left + spent" };
    if ((m = /^(\d+) boxes each hold the same number of \w+\. Together they hold (\d+) \w+\. How many/.exec(q.prompt))) return { value: calc.div(calc.given(Number(m[2])), calc.given(Number(m[1]))).v, route: "total ÷ boxes" };
    if ((m = /shared some \w+ equally among (\d+) friends, and each friend got (\d+)\. How many/.exec(q.prompt))) return { value: calc.mul(calc.given(Number(m[2])), calc.given(Number(m[1]))).v, route: "each × friends" };
    return null;
  },
  // If y = ax ± b, what is y when x = n?
  (q, calc) => {
    const m = /^If y = (\d*)x(?: ([+−]) (\d+))?, what is y when x = ([−-]?\d+)\?/.exec(q.prompt); if (!m) return null;
    const ax = calc.mul(calc.given(m[1] ? Number(m[1]) : 1), calc.given(num(m[4])));
    const y = !m[2] ? ax : m[2] === "+" ? calc.add(ax, calc.given(Number(m[3]))) : calc.sub(ax, calc.given(Number(m[3])));
    return { value: y.v, route: "substitute" };
  },
  // a story to write as an equation (think of a number, shopping, sweets given away): a·x ± b = c, in the story's order
  (q) => {
    const m = /multiplies it by (\d+) and then adds (\d+)\. The result is (\d+)\./.exec(q.prompt) ?? /buys (\d+) \w+ at ₹x each and one \w+ for ₹(\d+), and pays ₹(\d+) in all\./.exec(q.prompt)
      ?? /had (\d+) boxes with x sweets in each\. After giving away (\d+) sweets, .*? has (\d+) sweets left\./.exec(q.prompt);
    if (!m || !/Which equation describes this situation\?/.test(q.prompt)) return null;
    return { value: null, text: `${m[1]}x ${/giving away/.test(m[0]) ? "−" : "+"} ${m[2]} = ${m[3]}`, route: "write the story as an equation" };
  },
  // a word problem to form and solve: the child writes each amount with x, adds them up, and solves with its own moves
  (q, calc) => {
    const T = (re: RegExp) => { const m = re.exec(q.prompt); return m ? m.slice(1).map(Number) : null; };
    const solve = (coef: Val, k: Val, total: number) => calc.div(calc.move(calc.given(total), k), coef);
    let v: number[] | null;
    // x + (x + 1) + (x + 2) = T
    if ((v = T(/sum of three consecutive whole numbers is (\d+)\. Form an equation and find the smallest/) ?? T(/three door numbers add up to (\d+)\. What is the smallest door number/)))
      return { value: solve(calc.add(calc.add(calc.given(1), calc.given(1)), calc.given(1)), calc.add(calc.given(1), calc.given(2)), v[0]).v, route: "x + (x + 1) + (x + 2) = total" };
    // (x + b) + (ax + b) = T
    if ((v = T(/One number is (\d+) times another\. When (\d+) is added to each of them, the two new numbers add up to (\d+)\./) ?? T(/mother is (\d+) times as old as \w+ is now\. In (\d+) years, their two ages will add up to (\d+) years\./)))
      return { value: solve(calc.add(calc.given(1), calc.given(v[0])), calc.add(calc.given(v[1]), calc.given(v[1])), v[2]).v, route: "(x + b) + (ax + b) = total" };
    // 2(x + x + b) = T
    if ((v = T(/length of a rectangle is (\d+) cm more than its width, and its perimeter is (\d+) cm/) ?? T(/uses (\d+) m of fencing to go once round a rectangular \w+ \w+ whose length is (\d+) m more than its width/)?.reverse() ?? null))
      return { value: solve(calc.mul(calc.given(2), calc.add(calc.given(1), calc.given(1))), calc.mul(calc.given(2), calc.given(v[0])), v[1]).v, route: "2(x + x + b) = perimeter" };
    // 5x + 10(x + b) = T
    if ((v = T(/ten times the number that is (\d+) more than it, gives (\d+)\./) ?? T(/with (\d+) more ₹10 coins than ₹5 coins\. Together the coins are worth ₹(\d+)\./)))
      return { value: solve(calc.add(calc.given(5), calc.given(10)), calc.mul(calc.given(10), calc.given(v[0])), v[1]).v, route: "5x + 10(x + b) = total" };
    return null;
  },
  // a story with numbers (the order-of-operations stories): acted out step by step
  (q, calc) => (q.type === "choice" ? null : ((v) => (v ? { value: v.v, route: "act out the story" } : null))(storyOf(q.prompt, calc))),
  // which expression gives the story's answer: act the story out, then work out each option the child's own way (its slips
  // included) and pick the one that comes to the story's answer; when none does, the nearest (noted)
  (q, calc) => {
    if (q.type !== "choice" || !q.options || !/Which expression (?:gives the answer|should \S+ write)\?/.test(q.prompt)) return null;
    const want = storyOf(q.prompt, calc); if (!want) return null;
    const before = calc.steps.length;
    // an option the slip changed (its own working had a step the slip made) is why the pick can go wrong: kept as a step
    let changed = false;
    const own = q.options.map((o) => { const v = evaluate(o, calc); changed ||= calc.steps.slice(before).some((x) => x.slip); calc.steps.length = before; return v ? v.v : NaN; });
    let k = own.findIndex((v) => v === want.v); const exact = k >= 0;
    if (!exact) own.forEach((v, j) => { if (Number.isFinite(v) && (k < 0 || Math.abs(v - want.v) < Math.abs(own[k] - want.v))) k = j; });
    if (k < 0) return { value: null, text: undefined, route: "story, then each option (none could be worked out)" };
    const picked = evaluate(q.options[k], calc); // the working of the option picked
    const order = calc.leftToRight();
    calc.steps.push({ n: calc.steps.length + 1, op: "pick", args: own, from: q.options.map(() => "given" as const), value: k, slip: changed && order ? order : null, note: `the option that comes to ${want.v}${picked ? "" : " (not worked)"}` });
    return { value: null, text: q.options[k], route: exact ? "act out the story, then work out each option" : `act out the story, then work out each option (none came to its own ${want.v}; the nearest)` };
  },
  // the terms of an expression: cut at + and − outside brackets (how many; or the value of one, with its sign)
  (q, calc) => {
    const m = /^How many terms does the expression (.+) have\?$/.exec(q.prompt) ?? /^In the expression (.+), what is the value of the (first|second|third|fourth) term\?/.exec(q.prompt);
    if (!m) return null;
    const slip = calc.leftToRight();
    const right = termsOf(m[1], false), mine = termsOf(m[1], !!slip);
    const changed = mine.length !== right.length;
    calc.steps.push({ n: calc.steps.length + 1, op: "pick", args: [mine.length], from: ["given"], value: mine.length, slip: changed ? slip : null, note: `terms: ${mine.join(" | ")}` });
    if (!m[2]) return { value: mine.length, route: "cut into terms, then count" };
    const piece = mine[["first", "second", "third", "fourth"].indexOf(m[2])]; if (!piece) return { value: null, text: undefined, route: "cut into terms (no such term)" };
    const v = evaluate(piece.replace(/^−\s*(.*)$/, "−($1)"), calc);
    return v ? { value: v.v, route: "cut into terms, then work out the one asked" } : null;
  },
  // How many (different) real solutions does Q = 0 have?
  (q, calc) => {
    if (!/How many (?:different )?real solutions does/.test(q.prompt)) return null;
    const e = quadratic(q.prompt); if (!e || e.b === null) return null;
    const sq = calc.pow(calc.given(e.b), calc.given(2));
    const ac = calc.mul(calc.given(4), e.a === 1 ? calc.given(e.c) : calc.mul(calc.given(e.a), calc.given(e.c)));
    const d = calc.sub(sq, ac);
    return { value: calc.compare(d, "discriminant > 0 → 2, = 0 → 1, < 0 → 0").v, route: "discriminant" };
  },
  // Find the positive value of k for which a x² − kx + c = 0 has two equal real roots: k² = 4ac
  (q, calc) => {
    if (!/value of k for which .* equal real roots/.test(q.prompt)) return null;
    const e = quadratic(q.prompt); if (!e || e.b !== null) return null;
    const k2 = calc.mul(calc.given(4), calc.mul(calc.given(e.a), calc.given(e.c)));
    return { value: calc.root(k2).v, route: "equal roots" };
  },
  // exposed@3: the discriminant questions recovery now draws after a discriminant problem (they share its b × b step).
  // Find k for which ax² + bx + k = 0 (or kx² + bx + c = 0) has two equal real roots: b² = 4 × a × k, so k = b² ÷ (4 × the other number)
  (q, calc) => {
    const m = /value of k (?:\(k ≠ 0\) )?for which the quadratic equation (k|\d*)x² ([+−]) (\d*)x ([+−]) (k|\d+) = 0 has two equal real roots/.exec(q.prompt);
    if (!m || (m[1] === "k") === (m[5] === "k")) return null;
    const b = (m[2] === "−" ? -1 : 1) * (m[3] ? Number(m[3]) : 1);
    const other = m[1] === "k" ? (m[4] === "−" ? -1 : 1) * Number(m[5]) : m[1] ? Number(m[1]) : 1;
    const k = quotient(calc, calc.mul(calc.given(b), calc.given(b)), calc.mul(calc.given(4), calc.given(other)));
    return { value: k.v, route: "equal roots: k = b² ÷ 4a" };
  },
  // Find all k for which ax² + bx + k = 0 has real roots (b² − 4ak ≥ 0: k ≤ b²/4a) or no real roots (k > b²/4a)
  (q, calc) => {
    const m = /equation (\d*)x² ([+−]) (\d*)x \+ k = 0 has (no real roots|real roots)\./.exec(q.prompt);
    if (!m) return null;
    const b = (m[2] === "−" ? -1 : 1) * (m[3] ? Number(m[3]) : 1);
    const e = quotient(calc, calc.mul(calc.given(b), calc.given(b)), calc.mul(calc.given(4), calc.given(m[1] ? Number(m[1]) : 1)));
    const end = fmt(e.v);
    return end === null ? { value: null, text: undefined, route: "discriminant range (no end point)" } : { value: null, text: `k ${m[4] === "real roots" ? "≤" : ">"} ${end.replace(/^-/, "−")}`, route: "discriminant range" };
  },
  // … and ax² + kx + c = 0: k² ≥ 4ac (k ≤ −r or k ≥ r) or k² < 4ac (−r < k < r), with r = √(4ac)
  (q, calc) => {
    const m = /equation (\d*)x² \+ kx \+ (\d+) = 0 has (no real roots|real roots)\./.exec(q.prompt);
    if (!m) return null;
    const r = calc.root(calc.mul(calc.mul(calc.given(4), calc.given(m[1] ? Number(m[1]) : 1)), calc.given(Number(m[2]))));
    const end = fmt(r.v);
    return end === null ? { value: null, text: undefined, route: "discriminant range (no end point)" } : { value: null, text: m[3] === "real roots" ? `k ≤ −${end} or k ≥ ${end}` : `−${end} < k < ${end}`, route: "discriminant range" };
  },
  // Solve x² + bx + c = 0: two numbers whose product is c and whose sum is b, found with the child's own facts
  (q, calc) => {
    if (!/^Solve .*x²/.test(q.prompt) || !/both solutions/.test(q.prompt)) return null;
    const e = quadratic(q.prompt); if (!e || e.a !== 1 || e.b === null) return null;
    for (let r = -Math.abs(e.c); r <= Math.abs(e.c); r++) {
      if (r === 0) continue;
      for (let s = r; s <= Math.abs(e.c); s++) {
        const before = calc.steps.length;
        const pr = calc.mul(calc.given(r), calc.given(s)); const su = calc.add(calc.given(r), calc.given(s));
        if (pr.v === e.c && su.v === e.b) return { value: null, text: [-s, -r].sort((x, y) => x - y).join(","), route: "factor pair" };
        calc.steps.length = before; // a pair tried and dropped is not part of the working
      }
    }
    return { value: null, text: undefined, route: "factor pair (none found)" };
  },
  // x² = 49 and x is positive
  (q, calc) => { const m = /^x² = (\d+) and x is positive/.exec(q.prompt); return m ? { value: calc.root(calc.given(Number(m[1]))).v, route: "square root" } : null; },
  // Factorise: x² + bx + c = (x + p)(x + □): the box is c ÷ p
  (q, calc) => {
    const m = new RegExp(String.raw`x²\s*([+−-])\s*(\d*)x\s*([+−-])\s*(\d+)\s*=\s*\(x\s*([+−-])\s*(\d+)\)\(x\s*[+−-]?\s*□\)`).exec(q.prompt);
    if (!m) return null;
    const c = (m[3] === "+" ? 1 : -1) * Number(m[4]), p = (m[5] === "+" ? 1 : -1) * Number(m[6]);
    return { value: calc.div(calc.given(c), calc.given(p)).v, route: "box = c ÷ p" };
  },
  // Factorise with an identity, typed as (a, b) or (c, b): a and b are the square roots of the first and last terms;
  // c(x + b)(x − b) takes out the common factor c first (the number before x²) and roots what is left
  (q, calc) => {
    // the expression to factorise, from the plain question or its story (a garden, tiles, a rangoli)
    const want = /type \((a|c), b\)\.|what is \((a|c), b\)\?/.exec(q.prompt);
    const poly = /^Factorise (.+?) using an identity\./.exec(q.prompt) ?? /(?:area left for plants is|area left is|has an area of) (.+?) square (?:metres|cm|units)\b/.exec(q.prompt);
    if (!want || !poly) return null;
    const m = [poly[0], poly[1], "", want[1] ?? want[2]];
    const co = (x: string) => calc.given(x === "" ? 1 : Number(x));
    if (m[3] === "c") {
      const t = /^(\d+)x² − (\d+)$/.exec(m[1]); if (!t) return null;
      const c = co(t[1]); const b = calc.sqrtBy(calc.div(calc.given(Number(t[2])), c));
      return { value: null, text: Number.isFinite(b.v) ? `(${c.v}, ${b.v})` : undefined, route: "common factor, then difference of squares" };
    }
    const t = /^(\d*)x² − (\d*)(y²)?$/.exec(m[1]) ?? /^(\d*)x² [+−] \d+xy? \+ (\d*)(y²)?$/.exec(m[1]);
    if (!t || (t[2] === "" && !t[3])) return null;
    const a = calc.sqrtBy(co(t[1])), b = calc.sqrtBy(co(t[2]));
    return { value: null, text: Number.isFinite(a.v) && Number.isFinite(b.v) ? `(${a.v}, ${b.v})` : undefined, route: "square roots of the end terms" };
  },
  // Use an identity to factorise a cube sum or difference (or a³ + b³ + c³ − 3abc): the box is the product of the first
  // bracket's two terms (a × b), read from the question's own first bracket
  (q, calc) => {
    if (!/^Use an identity to factorise: .* (?:What|Which) number goes in the box\?/.test(q.prompt)) return null;
    const m = /= \((\d*)x \+ (\d*)y \+ (\d*)z\)\([^)]*□xy/.exec(q.prompt) ?? /= \((\d*)x [+−] (\d+)\)\([^)]*□x\s/.exec(q.prompt);
    if (!m) return null;
    const co = (x: string) => calc.given(x === "" ? 1 : Number(x));
    return { value: calc.mul(co(m[1]), co(m[2])).v, route: "box = a × b" };
  },
  // Factorise g·xy(ax ± by) by the highest common factor: g is the HCF of the two coefficients, a and b what is left
  (q, calc) => {
    const m = /^Factorise (\d+)x²y [+−] (\d+)xy² completely by taking out the highest common factor\. Write it as g·xy\(ax [+−] by\) and type \(g, a, b\)\./.exec(q.prompt);
    if (!m) return null;
    const A = calc.given(Number(m[1])), B = calc.given(Number(m[2]));
    const g = calc.hcfBy(A, B); if (!Number.isFinite(g.v)) return { value: null, text: undefined, route: "highest common factor" };
    const a = calc.div(A, g), b = calc.div(B, g);
    return { value: null, text: tuple([g.v, a.v, b.v]), route: "highest common factor" };
  },
  // Factorise by grouping, one factor (px + s) given: the other is (ax + b) with a = (x² term) ÷ p and b = (number term) ÷ s
  (q, calc) => {
    const m = /^Factorise (.+?) by grouping the first two terms and the last two terms\. One factor is \((−?\d*)x ([+−]) (\d+)\)\. Write the other as \(ax \+ b\) and type \(a, b\)\./.exec(q.prompt);
    if (!m) return null;
    const first = /^(\d*)x²/.exec(m[1]), last = /([+−]) (\d+)$/.exec(m[1]); if (!first || !last) return null;
    const p = m[2] === "" ? 1 : m[2] === "−" ? -1 : num(m[2]), sv = (m[3] === "+" ? 1 : -1) * Number(m[4]);
    const a = calc.div(calc.given(first[1] === "" ? 1 : Number(first[1])), calc.given(p));
    const b = calc.div(calc.given((last[1] === "+" ? 1 : -1) * Number(last[2])), calc.given(sv));
    return { value: null, text: tuple([a.v, b.v]), route: "grouping: divide the end terms by the given factor" };
  },
  // Factorise Ax² + Bx + C as (px + □)(rx + □) by splitting the middle term: for each number u that divides C, the
  // other is v = C ÷ u, and the pair is kept when p × v + u × r comes to B — all with the child's own facts. When its own
  // check never comes out (a slip changed a product), the child gives the pair whose middle term came closest
  (q, calc) => {
    // the plain question, or its story: "A rectangular mat has an area of (Ax² + Bx + C) square units. Its sides are (px + □) and (rx + □)"
    const m = /^Factorise (\d*)x²(?: ([+−]) (\d*)x)? ([+−]) (\d+) by splitting the middle term\. Write it as \((\d*)x \+ □\)\((\d*)x \+ □\)/.exec(q.prompt)
      ?? /has an area of \((\d*)x²(?: ([+−]) (\d*)x)? ([+−]) (\d+)\) square units\. Its sides are \((\d*)x \+ □\) and \((\d*)x \+ □\) units long/.exec(q.prompt);
    if (!m) return null;
    const B = m[2] ? (m[2] === "+" ? 1 : -1) * (m[3] ? Number(m[3]) : 1) : 0, C = (m[4] === "+" ? 1 : -1) * Number(m[5]);
    const p = calc.given(m[6] ? Number(m[6]) : 1), r = calc.given(m[7] ? Number(m[7]) : 1);
    const tryPair = (u: number) => {
      const v = calc.div(calc.given(C), calc.given(u));
      return { u, v: v.v, mid: calc.add(calc.mul(p, v), calc.mul(calc.given(u), r)).v };
    };
    let best: { u: number; v: number; mid: number } | null = null;
    for (let u = -Math.abs(C); u <= Math.abs(C); u++) {
      if (!u || C % u !== 0) continue; // the divisors of C: listing them is not a fact any slip touches
      const before = calc.steps.length;
      const t = tryPair(u);
      calc.steps.length = before; // a pair tried and dropped is not part of the working
      if (!Number.isInteger(t.v) || !t.v || !Number.isFinite(t.mid)) continue;
      if (t.mid === B) { best = t; break; }
      if (!best || Math.abs(t.mid - B) < Math.abs(best.mid - B)) best = t;
    }
    if (!best) return { value: null, text: undefined, route: "split the middle term (none found)" };
    tryPair(best.u); // the working of the pair given
    return { value: null, text: tuple([best.u, best.v]), route: best.mid === B ? "split the middle term" : `split the middle term (its own check never came to ${B}; the closest pair)` };
  },
  // splitting bx as rx + sx with rs = P (the product the question states) and r + s = S: the two numbers asked for
  (q, calc) => {
    const m = /where r \+ s = ([−-]?\d+) and rs = .*?= ([−-]?\d+)\. Find r and s\./.exec(q.prompt);
    if (!m) return null;
    const pr = splitPair(calc, num(m[2]), num(m[1]));
    return { value: null, text: pr ? [pr.r, pr.s].join(",") : undefined, route: pr?.exact === false ? "r × s and r + s (its own check never came out; the closest pair)" : "r × s and r + s" };
  },
  // Factorise Ax² + Bx + C by splitting the middle term, and hence the zeros: r + s = B, rs = A × C, so
  // Ax² + Bx + C = (Ax + r)(Ax + s) ÷ A and the zeros are −r ÷ A and −s ÷ A
  (q, calc) => {
    const m = /^Factorise (\d*)x² ([+−]) (\d*)x ([+−]) (\d+) by splitting the middle term, and hence find the zeros/.exec(q.prompt);
    if (!m) return null;
    const A = calc.given(m[1] ? Number(m[1]) : 1), B = (m[2] === "+" ? 1 : -1) * (m[3] ? Number(m[3]) : 1), C = calc.given((m[4] === "+" ? 1 : -1) * Number(m[5]));
    const P = calc.mul(A, C);
    const pr = splitPair(calc, P.v, B); if (!pr) return { value: null, text: undefined, route: "split, then zeros (none found)" };
    const zs = [pr.r, pr.s].map((x) => fmt(calc.fact("div", calc.given(-x), A).v));
    return { value: null, text: zs.every((z) => z !== null) ? zs.join(",") : undefined, route: pr.exact ? "split, then zeros" : "split, then zeros (its own check never came out; the closest pair)" };
  },
  // Expand (x + p)(x + q) = x² + □x + …: the box is p + q
  (q, calc) => {
    const m = /Expand \(x\s*([+−-])\s*(\d+)\)\(x\s*([+−-])\s*(\d+)\)\s*=\s*x²\s*\+\s*□x/.exec(q.prompt);
    if (!m) return null;
    const p = (m[1] === "+" ? 1 : -1) * Number(m[2]), r = (m[3] === "+" ? 1 : -1) * Number(m[4]);
    return { value: calc.add(calc.given(p), calc.given(r)).v, route: "box = p + q" };
  },
  // fractions added or taken away, plain ("1/2 + 1/3 = ?", "1 5/8 − 2/7 = ? …") or in a story (a jug, a ribbon, a walk)
  (q, calc) => {
    const F = String.raw`(?:(\d+) )?(\d+)\/(\d+)`;
    let m = new RegExp(String.raw`^${F} ([+−-]) ${F} = \?`).exec(q.prompt), minus = false;
    let t: [string | undefined, string, string, string | undefined, string, string];
    if (m) { minus = m[4] !== "+"; t = [m[1], m[2], m[3], m[5], m[6], m[7]]; }
    else {
      const st = new RegExp(String.raw`(\d+)\/(\d+) (?:km|kg|m|litre)\b.*?(\d+)\/(\d+) (?:km|kg|m|litre)\b.*How many [a-z ]+? (?:are|is|does|do)\b(.*)\?`).exec(q.prompt);
      if (!st) return null;
      minus = /left|still to go/.test(st[5]); t = [undefined, st[1], st[2], undefined, st[3], st[4]];
    }
    const [w1, a1, b1, w2, a2, b2] = t.map((x) => (x === undefined ? null : calc.given(Number(x))));
    const v = minus ? fracDiff(calc, w1, a1!, b1!, w2, a2!, b2!) : fracSum(calc, w1, a1!, b1!, w2, a2!, b2!);
    return q.type === "mixed" || /as a mixed number/.test(q.prompt) ? { value: null, text: mixedText(v) ?? undefined, route: minus ? "fractions: take away over a common bottom" : "fractions: add the wholes, then the parts over a common bottom" }
      : { value: v, route: minus ? "fractions: take away over a common bottom" : "fractions: common bottom, rename, add the tops" };
  },
  // pieces of a whole: N equal pieces, K eaten (or K left): how many are left (or were eaten); K of N shaded: K/N
  (q, calc) => {
    const m = /has (\d+) equal pieces\. (?:\w+ eats (\d+)\. How many \w+ are left|(\d+) (?:is|are) left\. How many \w+ were eaten)\?/.exec(q.prompt);
    if (m) return { value: calc.sub(calc.given(Number(m[1])), calc.given(Number(m[2] ?? m[3]))).v, route: "pieces: all − taken" };
    const f = /cut into (\d+) equal parts and (\d+) (?:is|are) shaded\. What fraction is shaded\?/.exec(q.prompt);
    return f ? { value: null, text: `${f[2]}/${f[1]}`, route: "pieces: shaded of all" } : null;
  },
  // N pieces of different sizes, one eaten: a fraction counts equal pieces, so the option that says the pieces are not equal
  (q) => {
    if (!/cut into \d+ pieces of different sizes.*Is 1\/\d+ of/.test(q.prompt) || !q.options) return null;
    const hit = q.options.filter((o) => /not equal/i.test(o));
    return hit.length === 1 ? { value: null, text: hit[0], route: "fractions count equal pieces" } : null;
  },
  // an equivalent fraction with a box: 1/3 = □/6 (the top times what the bottom was multiplied by), or 1/3 = 2/□
  (q, calc) => {
    const m = /(\d+)\/(\d+) = (□|\d+)\/(□|\d+)/.exec(q.prompt); if (!m || !/box|□/.test(q.prompt) || (m[3] === "□") === (m[4] === "□")) return null;
    const [a, b] = [calc.given(Number(m[1])), calc.given(Number(m[2]))];
    if (m[3] === "□") return { value: calc.mul(a, calc.div(calc.given(Number(m[4])), b)).v, route: "equivalent fraction: same multiplier top and bottom" };
    return { value: calc.mul(b, calc.div(calc.given(Number(m[3])), a)).v, route: "equivalent fraction: same multiplier top and bottom" };
  },
  // ? × 7 = 56
  (q, calc) => { const m = new RegExp(String.raw`^(?:\?\s*×\s*(${NUM})|(${NUM})\s*×\s*\?)\s*=\s*(${NUM})`).exec(q.prompt); return m ? { value: calc.div(calc.given(num(m[3])), calc.given(num(m[1] ?? m[2]))).v, route: "missing factor" } : null; },
  // splitting 196 into 140 + 56 … 196 ÷ 7
  (q, calc) => {
    const m = /splitting (\d+) into (\d+) \+ (\d+)\. What is \1 ÷ (\d+)\?/.exec(q.prompt); if (!m) return null;
    const d = calc.given(Number(m[4]));
    return { value: calc.add(calc.div(calc.given(Number(m[2])), d), calc.div(calc.given(Number(m[3])), d)).v, route: "split and divide" };
  },
  // rows of: an array has 3 rows of 6 dots; chairs in 8 rows of 7; 7 plates, one in each row, with 6 laddoos on each plate
  (q, calc) => {
    const m = /(\d+) rows of (\d+)/.exec(q.prompt) ?? /there are (\d+) \w+, one in each row, with (\d+) \w+ on each/.exec(q.prompt);
    return m && /How many/.test(q.prompt) ? { value: calc.mul(calc.given(Number(m[1])), calc.given(Number(m[2]))).v, route: "rows × columns" } : null;
  },
  // temperature rise from T1 to T2
  (q, calc) => {
    const m = new RegExp(String.raw`temperature .*? was (${NUM}) °C\. .*? it was (${NUM}) °C\. By how many degrees did the temperature rise`).exec(q.prompt);
    return m ? { value: calc.sub(calc.given(num(m[2])), calc.given(num(m[1]))).v, route: "later − earlier" } : null;
  },
  // a start, then each rise added and each fall subtracted, in order (a temperature, a lift, a diver: as the rehearsal's aimulti worker)
  (q, calc) => {
    const start = new RegExp(String.raw`(?:temperature .*? was|starts at floor|diver is at) (${NUM})`).exec(q.prompt); if (!start) return null;
    const moves = [...q.prompt.slice(start.index + start[0].length).matchAll(/(risen(?: again)? by|rises|up|fell by|dives down|down) (\d+)/g)];
    if (moves.length !== 3 || !/What was the temperature|At which floor|Where is she now/.test(q.prompt)) return null;
    let v = calc.given(num(start[1]));
    for (const m of moves) v = /fell|down/.test(m[1]) ? calc.sub(v, calc.given(Number(m[2]))) : calc.add(v, calc.given(Number(m[2])));
    return { value: v.v, route: "start, then each rise and fall in order" };
  },
  // one is at −15 m, another at 3 m: how much higher (or how far above) is the second
  (q, calc) => {
    const m = new RegExp(String.raw`is at (${NUM}) m[^.]*\. An? \w+ is at (${NUM}) m[^.]*\. How (?:many metres higher|far above)`).exec(q.prompt);
    return m ? { value: calc.sub(calc.given(num(m[2])), calc.given(num(m[1]))).v, route: "higher − lower" } : null;
  },
  // quiz score: +p per right, −n per wrong
  (q, calc) => {
    const m = new RegExp(String.raw`right answer scores \+?(${NUM}) and every wrong answer scores (${NUM})\. \w+ gives (\d+) right answers and (\d+) wrong answers`).exec(q.prompt);
    if (!m) return null;
    return { value: calc.add(calc.mul(calc.given(Number(m[3])), calc.given(num(m[1]))), calc.mul(calc.given(Number(m[4])), calc.given(num(m[2])))).v, route: "score" };
  },
  // which number is less / greater
  (q, calc) => {
    const m = new RegExp(String.raw`Which number is (less|smaller|greater|more|bigger|larger): (${NUM}) or (${NUM})\?`).exec(q.prompt); if (!m) return null;
    // comparing is not subtracting: no slip in the catalogue touches it, so it is done exactly (and recorded)
    const a = num(m[2]), b = num(m[3]); const small = /less|smaller/.test(m[1]);
    const v = (small ? a < b : a > b) ? a : b;
    calc.steps.push({ n: calc.steps.length + 1, op: "compare", args: [a, b], from: ["given", "given"], value: v, slip: null, note: m[1] });
    return { value: v, route: "compare" };
  },
  // arrange integers in increasing order
  (q, calc) => {
    const m = /Arrange these integers in increasing order \(smallest first\): ([^.]+)\./.exec(q.prompt); if (!m) return null;
    const xs = m[1].split(",").map((x) => num(x.trim()));
    if (xs.some((x) => !Number.isFinite(x))) return null;
    const sorted = [...xs].sort((a, b) => a - b); // ordering is not subtracting: done exactly
    calc.steps.push({ n: calc.steps.length + 1, op: "order", args: xs, from: xs.map(() => "given" as const), value: NaN, slip: null, note: sorted.join(", ") });
    return { value: null, text: sorted.join(", "), route: "order" };
  },
  // x² + kx + c = 0 has real roots: k² ≥ 4c, so k ≤ −2√c or k ≥ 2√c
  (q, calc) => {
    if (!/values of k for which the equation .* has real roots/.test(q.prompt)) return null;
    const m = /(\d*)x²\s*\+\s*kx\s*\+\s*(\d+)\s*=\s*0/.exec(q.prompt); if (!m) return null;
    const a = m[1] ? Number(m[1]) : 1;
    const r = calc.root(calc.mul(calc.given(4), calc.mul(calc.given(a), calc.given(Number(m[2]))))).v;
    return Number.isInteger(r) ? { value: null, text: `k ≤ ${-r} or k ≥ ${r}`, route: "k² ≥ 4ac" } : null;
  },
  // N things, each worth p points, and M things worth q points each: N × p + M × q
  (q, calc) => {
    const m = new RegExp(String.raw`(\d+) \w+ cards worth (${NUM}) points each and (\d+) \w+ cards worth (${NUM}) points each\. What is the score`).exec(q.prompt); if (!m) return null;
    return { value: calc.add(calc.mul(calc.given(Number(m[1])), calc.given(num(m[2]))), calc.mul(calc.given(Number(m[3])), calc.given(num(m[4])))).v, route: "score" };
  },
  // shares N equally into D groups: N ÷ D
  (q, calc) => {
    const m = /(\d+) \w+ equally (?:into|among|between) (\d+) \w+\. How many/.exec(q.prompt);
    return m ? { value: calc.div(calc.given(Number(m[1])), calc.given(Number(m[2]))).v, route: "share equally" } : null;
  },
  // a change of −₹2 a day, after 3 days
  (q, calc) => {
    const m = /a change of ([−-]?)₹(\d+) a day\. What is the total change .* after (\d+) days/.exec(q.prompt); if (!m) return null;
    return { value: calc.mul(calc.given(Number(m[3])), calc.given((m[1] ? -1 : 1) * Number(m[2]))).v, route: "days × change" };
  },
  // in D days the money goes up (or down) by ₹T: the change each day is ±T ÷ D
  (q, calc) => {
    const m = /In (\d+) days the money in the box goes (up|down) by ₹(\d+)\. What is the change in the money each day/.exec(q.prompt); if (!m) return null;
    return { value: calc.div(calc.given((m[2] === "down" ? -1 : 1) * Number(m[3])), calc.given(Number(m[1]))).v, route: "total ÷ days" };
  },
  // N things in rows of D: how many full rows (long division, remainder dropped)
  (q, calc) => {
    const m = /(\d+) \w+ in rows of (\d+)\. How many full rows/.exec(q.prompt);
    return m ? { value: calc.div(calc.given(Number(m[1])), calc.given(Number(m[2]))).v, route: "full rows" } : null;
  },
  // h = bt − kt², greatest height H: b² = 4kH, so k = b² ÷ 4H
  (q, calc) => {
    const m = /h = (\d+)t − kt² .* greatest height it reaches is exactly (\d+) m\. Find k/.exec(q.prompt); if (!m) return null;
    return { value: calc.fact("div", calc.pow(calc.given(Number(m[1])), calc.given(2)), calc.mul(calc.given(4), calc.given(Number(m[2])))).v, route: "k = b² ÷ 4H" };
  },
  // the units digit of aⁿ: only a's own units digit matters, raised to the power (the child's own power fact), then its last digit
  (q, calc) => {
    const m = /^What is the units digit of (\d+)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)\?/.exec(q.prompt); if (!m) return null;
    const n = Number([...m[2]].map((c) => "⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)).join(""));
    const v = calc.pow(calc.given(Number(m[1]) % 10), calc.given(n)).v;
    return { value: ((Math.round(v) % 10) + 10) % 10, route: "units digit of the power" };
  },
  // dividend = divisor × quotient + remainder
  (q, calc) => {
    const m = /divisor (\d+), quotient (\d+) and remainder (\d+)\..*What is the dividend\?/.exec(q.prompt); if (!m) return null;
    return { value: calc.add(calc.mul(calc.given(Number(m[1])), calc.given(Number(m[2]))), calc.given(Number(m[3]))).v, route: "divisor × quotient + remainder" };
  },
  // an integer but not a counting number (classifying is exact: no slip in the catalogue touches it)
  (q) => {
    if (!/Which of these is an integer but NOT a counting number\?/.test(q.prompt) || !q.options) return null;
    const hit = q.options.filter((o) => /^[−-]?\d+$/.test(o.trim()) && num(o.trim()) <= 0);
    return hit.length === 1 ? { value: num(hit[0].trim()), route: "classify" } : null;
  },
  // the opposite of "1 °C below zero" (a loss, a fall …) as an integer
  (q, calc) => {
    const m = /opposite of "(?:a )?(\w+ )?(\d+)[^"]*?\b(below|above|loss|gain|fall|rise|down|up)\b[^"]*"/.exec(q.prompt) ?? /opposite of "(?:a )?(\w+ )?(?:(below|above|loss|gain|fall|rise|down|up) (?:of )?)(\d+)[^"]*"/.exec(q.prompt);
    if (!m) return null;
    const n = Number(/\d+/.exec(m[0])![0]); const neg = /below|loss|fall|down/.test(m[0].replace(/^opposite of "/, ""));
    return { value: calc.mul(calc.given(-1), calc.given(neg ? -n : n)).v, route: "opposite" };
  },
  // a matrix product A·B, entry by entry with the child's own facts
  (q, calc) => {
    const m = /A = (\[\[.*?\]\]) and B = (\[\[.*?\]\])\. Find AB/.exec(q.prompt); if (!m) return null;
    const A = JSON.parse(m[1].replace(/−/g, "-")) as number[][], B = JSON.parse(m[2].replace(/−/g, "-")) as number[][];
    const rows = A.map((r) => B[0].map((_, j) => r.map((a, k) => calc.mul(calc.given(a), calc.given(B[k][j]))).reduce((s, x) => calc.add(s, x)).v));
    return { value: null, text: `[${rows.map((r) => `[${r.join(", ")}]`).join(", ")}]`, route: "matrix product" };
  },
];

/** base-ten blocks in the question's own picture */
function fromFigure(q: Question, calc: Calc): { value: number; route: string } | null {
  const f = q.figure as { type?: string; hundreds?: number; tens?: number; ones?: number } | undefined;
  if (f?.type !== "blocks" || !/What number do the blocks in the picture show/.test(q.prompt)) return null;
  let v = calc.mul(calc.given(f.tens ?? 0), calc.given(10));
  if (f.hundreds) v = calc.add(calc.mul(calc.given(f.hundreds), calc.given(100)), v);
  return { value: calc.add(v, calc.given(f.ones ?? 0)).v, route: "count blocks" };
}

const NUMBER_WORDS: Record<string, number> = { none: 0, zero: 0, one: 1, two: 2, three: 3 };
/** the option a child picks for its own value: the one that says it; otherwise the nearest number (noted) — never the key */
export function pickOption(options: string[], value: number | null, text: string | null): { letter: string; note?: string } | null {
  const norm = (x: string) => x.replace(/[−–]/g, "-").replace(/\s+/g, "").toLowerCase();
  const asNum = (x: string) => { const n = norm(x); return n in NUMBER_WORDS ? NUMBER_WORDS[n] : /^-?\d+(\.\d+)?$/.test(n) ? Number(n) : null; };
  const want = text ?? (value === null ? null : fmt(value));
  if (want === null) return null;
  // written exactly as offered first, so a mixed number "4 1/10" is not taken for the improper "41/10"
  const sp = (x: string) => x.replace(/[−–]/g, "-").trim().replace(/\s+/g, " ").toLowerCase();
  const k0 = options.findIndex((o) => sp(o) === sp(want));
  if (k0 >= 0) return { letter: String.fromCharCode(65 + k0) };
  const k = options.findIndex((o) => norm(o) === norm(want) || (value !== null && asNum(o) === value));
  if (k >= 0) return { letter: String.fromCharCode(65 + k) };
  // its own numbers, as a tuple or list, are not offered: the option whose numbers are nearest, place by place (noted)
  const nums = (x: string) => { const t = norm(x).replace(/^\((.*)\)$/, "$1").split(","); return t.every((y) => /^-?\d+(\.\d+)?$/.test(y)) ? t.map(Number) : null; };
  const own = value === null && text !== null ? nums(text) : null;
  if (own && own.length > 1) {
    let bestT = -1, gapT = Infinity;
    options.forEach((o, j) => { const n = nums(o); if (n && n.length === own.length) { const g = n.reduce((sum, x, i) => sum + Math.abs(x - own[i]), 0); if (g < gapT) { gapT = g; bestT = j; } } });
    if (bestT >= 0) return { letter: String.fromCharCode(65 + bestT), note: `its own answer ${text} is not offered; picks the nearest` };
  }
  if (value === null) return null;
  let best = -1, gap = Infinity;
  options.forEach((o, j) => { const n = asNum(o); if (n !== null && Math.abs(n - value) < gap) { gap = Math.abs(n - value); best = j; } });
  return best >= 0 ? { letter: String.fromCharCode(65 + best), note: `its own value ${want} is not offered; picks the nearest` } : null;
}

/** a ÷ b left as a fraction when it does not go exactly (49 ÷ 4 is 49/4, not the 12 of a long division) */
function quotient(calc: Calc, x: Val, y: Val): Val { return y.v !== 0 && Number.isInteger(x.v / y.v) ? calc.div(x, y) : calc.fact("div", x, y); }
/** how this child works the question out (with its facts), or why it cannot */
export function work(q: Question, ops: Ops): Worked {
  const calc = new Calc(ops);
  let value: number | null = null, text: string | null = null, route = "";
  const shaped = SHAPES.map((s) => s(q, calc)).find((x) => x !== null) ?? fromFigure(q, calc);
  if (shaped) { value = shaped.value; text = "text" in shaped && shaped.text !== undefined ? shaped.text : null; route = shaped.route; if (value === null && text === null) return { ok: false, why: `${route}: no answer found` }; }
  else {
    const src = askedCalculation(q.prompt);
    const v = src === null ? null : evaluate(src, calc);
    if (!v) return { ok: false, why: "no calculation or known shape in the question's words" };
    value = v.v; route = `calculation ${src}`;
  }
  if (q.type === "choice") {
    if (!q.options) return { ok: false, why: "a choice with no options" };
    const pick = pickOption(q.options, value, text);
    return pick ? { ok: true, work: { route, steps: calc.steps, text: pick.letter, ...(pick.note ? { note: pick.note } : {}) } } : { ok: false, why: "no option matches the child's value" };
  }
  const out = text ?? (value === null ? null : fmt(value));
  return out === null ? { ok: false, why: "the child's value cannot be written as an answer" } : { ok: true, work: { route, steps: calc.steps, text: out } };
}
