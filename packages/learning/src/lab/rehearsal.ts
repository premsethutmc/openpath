/**
 * class10-rehearsal@1: a struggling Tamil Nadu Class 10 learner goes through the Class 10 syllabus with ONE typical
 * arithmetic slip, and we count how often the app finds the real gap under the wrong answer, teaches it, and brings the
 * learner back to the problem solved. MEASUREMENT ONLY: nothing here changes how the app teaches or recovers.
 *
 * Honesty rules (what is read from where):
 *   the slips          written out below as their own arithmetic (like ./kid.ts); each names the skill it belongs to by
 *                      construction. The engine is never asked which skill a slip belongs to.
 *   the problems       every Class 10 skill the TN Samacheer release assigns (boardFor("tn", 10)), questions of the families
 *                      whose skill it is, within the learner's grade; a fixed seed and a bounded number per skill.
 *   the learner        works a problem with a worker written below from the problem's own words and maths, on its own
 *                      arithmetic (slip included). A problem with no worker (and no plain calculation in its prompt) is
 *                      "not rehearsable" and counted as such; it is never guessed. A worker is used only when, with exact
 *                      arithmetic, it gives an answer the question's own key accepts (a check on the worker, not on the app).
 *   which pairs        a (problem, slip) pair is rehearsed only when the learner's own answer with the slip differs from
 *                      its answer without it. Decided before the app is run.
 *   the outcomes       read from the run's rows (LabRun, ./drive.ts): what was asked, what the learner answered alone, which
 *                      lessons were shown, whether the problem came back and was answered right alone.
 */
import { assigned } from "../curriculum";
import { boardFor } from "../curricula";
import { moduleFor, question } from "../content";
import { FAMILIES, gradeOfQuestion, pool } from "../families";
import { graph } from "../graph";
import { familiesOf } from "../review";
import { LabRun, type Row } from "./drive";
import { additionalWorkers, conceptualSlips } from "./rehearsal-workers";
import { foundationSlips, foundationWorkers } from "./rehearsal-workers-foundations";
import { measureSlips, measureWorkers } from "./rehearsal-workers-measures";
import { decide } from "../grade";
import { Kid, displayedChoice, workOut, type Arith, type KidOp, type KidSlip, type Worker } from "./kid";

export const VERSION = "class10-rehearsal@1";
const N = "MATH.number.";
export const SKILLS = { IM: `${N}integer-multiply`, IA: `${N}integer-add`, MA: `${N}multi-digit-add-subtract`, DP: `${N}decimal-product`, FA: `${N}fraction-add` } as const;

// ───────────────────────────── the slips (each its own arithmetic) ─────────────────────────────
/** `skill` is the slip's own skill; `accepts` lists every skill whose check or lesson is the right one for it (by construction,
 *  from the curriculum's skill titles: a dropped carry is "add with regrouping" as much as "multi-digit add and subtract") */
export interface RehearsalSlip extends KidSlip { label: string; example: string; accepts: string[] }
const EXACT: Record<KidOp, (a: number, b: number) => number> = { multiply: (a, b) => a * b, divide: (a, b) => a / b, add: (a, b) => a + b, subtract: (a, b) => a - b };
const whole = (x: number) => Math.abs(x - Math.round(x)) < 1e-9;
/** a value as the fraction in lowest terms a learner would have written it as (89.8333… is 539/6); null if not a small one */
export function frac(x: number): [number, number] | null { for (let d = 1; d <= 1000; d++) if (whole(x * d)) return [Math.round(x * d), d]; return null; }
/** a number with at most two decimal places (2.5, 0.25): a learner adds it as a decimal, not as a fraction */
const shortDecimal = (x: number) => whole(x * 100);
const digitsOf = (x: number) => String(Math.round(x)).split("").reverse().map(Number);
/** a + b in columns with every carry dropped (the last column keeps its whole sum) */
function noCarry(a: number, b: number): number {
  const x = digitsOf(a), y = digitsOf(b), n = Math.max(x.length, y.length); let out = "";
  for (let i = 0; i < n; i++) { const s = (x[i] ?? 0) + (y[i] ?? 0); out = (i === n - 1 ? String(s) : String(s % 10)) + out; }
  return Number(out);
}
/** a − b in columns (a ≥ b) where a column that borrows takes the ten but the next column is never paid back */
function noPayBack(a: number, b: number): number {
  const x = digitsOf(a), y = digitsOf(b); let out = "";
  for (let i = 0; i < x.length; i++) { const p = x[i], q = y[i] ?? 0; out = String(p >= q ? p - q : p + 10 - q) + out; }
  return Number(out);
}
const changed = (op: KidOp, a: number, b: number, v: number | null) => (v === null || Math.abs(v - EXACT[op](a, b)) < 1e-9 ? null : v);
const BASE_SLIPS: RehearsalSlip[] = [
  { id: "signMul", skill: SKILLS.IM, accepts: [SKILLS.IM], label: "sign of a product or quotient with one negative number", example: "4 × (−20) = 80",
    faulty: (op, a, b) => ((op === "multiply" || op === "divide") && (a < 0) !== (b < 0) && a !== 0 && b !== 0 ? Math.abs(op === "multiply" ? a * b : a / b) : null) },
  { id: "subNeg", skill: SKILLS.IA, accepts: [SKILLS.IA], label: "subtracting a negative number", example: "16 − (−80) = −64",
    faulty: (op, a, b) => (op === "subtract" && b < 0 ? a + b : null) },
  { id: "negPlusPos", skill: SKILLS.IA, accepts: [SKILLS.IA], label: "adding a negative and a positive number", example: "(−85) + 60 = −145",
    faulty: (op, a, b) => (op === "add" && a < 0 && b > 0 ? -(Math.abs(a) + b) : null) },
  { id: "dropCarry", skill: SKILLS.MA, accepts: [SKILLS.MA, `${N}addition-regroup`], label: "dropping a carry in column addition", example: "58 + 67 = 115",
    faulty: (op, a, b) => (op === "add" && a >= 0 && b >= 0 && whole(a) && whole(b) && Math.max(a, b) >= 10 ? changed(op, a, b, noCarry(a, b)) : null) },
  { id: "dropBorrow", skill: SKILLS.MA, accepts: [SKILLS.MA, `${N}subtraction-regroup`], label: "dropping a borrow in column subtraction", example: "52 − 17 = 45",
    faulty: (op, a, b) => (op === "subtract" && whole(a) && whole(b) && a >= b && b >= 0 && a >= 10 ? changed(op, a, b, noPayBack(a, b)) : null) },
  { id: "halfOdd", skill: SKILLS.DP, accepts: [SKILLS.DP], label: "dropping the half or remainder in a division", example: "7 ÷ 2 = 3",
    faulty: (op, a, b) => (op === "divide" && a > 0 && b > 0 && !whole(a / b) ? Math.floor(a / b) : null) },
  { id: "pointDropped", skill: SKILLS.DP, accepts: [SKILLS.DP], label: "leaving the decimal point out of a product", example: "2 × 10.5 = 210",
    faulty: (op, a, b) => { if (op !== "multiply" || (whole(a) && whole(b)) || !shortDecimal(a) || !shortDecimal(b)) return null; const d = (x: number) => Number(String(x).replace(".", "")); return changed(op, a, b, d(a) * d(b)); } },
  { id: "topsBottoms", skill: SKILLS.FA, accepts: [SKILLS.FA], label: "adding fractions top and bottom", example: "1/4 + 1/7 = 2/11",
    faulty: (op, a, b) => { if (op !== "add" || (shortDecimal(a) && shortDecimal(b))) return null; const x = frac(a), y = frac(b); return x && y ? changed(op, a, b, (x[0] + y[0]) / (x[1] + y[1])) : null; } },
];
export const SLIPS: RehearsalSlip[] = [...BASE_SLIPS,
  { id: "nextMultiple", skill: `${N}multiplication-tables`, accepts: [`${N}multiplication-tables`],
    label: "recalling the next multiple in the same times table", example: "7 × 8 = 63 (the nine-times entry)",
    faulty: (op, a, b) => op === "multiply" && [a,b].every(x => Number.isInteger(x) && x >= 3 && x <= 11)
      ? Math.min(a,b) * (Math.max(a,b)+1) : null },
  { id: "skipTensProduct", skill: `${N}multi-multiplication`, accepts: [`${N}multi-multiplication`],
    label: "multiplying just the units digit of the larger number", example: "24 × 3 = 12 (only 4 × 3)",
    faulty: (op, a, b) => { const lo = Math.min(a,b), hi = Math.max(a,b);
      return op === "multiply" && [lo,hi].every(Number.isInteger) && lo >= 2 && hi >= 13 && hi % 10 !== 0 ? (hi % 10)*lo : null; } },
  ...conceptualSlips.map(({ id, skill, label, example }) => ({ id, skill, label, example, accepts: [skill], faulty: () => null })),
];
/** Classes 1–9 add slips of their own (./rehearsal-workers-foundations.ts); Class 10 keeps its historical list */
export const FOUNDATION_SLIPS: RehearsalSlip[] = [...SLIPS, ...foundationSlips, ...measureSlips];
export const slipsFor = (grade: number): RehearsalSlip[] => (grade === 10 ? SLIPS : FOUNDATION_SLIPS);
export const slipById = (id: string) => FOUNDATION_SLIPS.find((s) => s.id === id)!;

// ───────────────────────────── how the learner works each family ─────────────────────────────
const num = (t: string) => Number(t.replace(/−/g, "-"));
const NUM = "−?\\d+(?:\\.\\d+)?";
/** a learner's written number: a whole number, a fraction in lowest terms, else a decimal */
export function written(x: number): string {
  if (!Number.isFinite(x)) return "?";
  if (whole(x)) return String(Math.round(x));
  const f = frac(x); if (f) return `${f[0]}/${f[1]}`;
  return String(Math.round(x * 1e6) / 1e6);
}
const tuple = (...xs: number[]) => `(${xs.map(written).join(", ")})`;
const mat = (m: number[][]) => `[[${m[0].map(written).join(", ")}], [${m[1].map(written).join(", ")}]]`;
/** a square root as the learner takes it: exact when the number is a perfect square, else the learner cannot finish */
const root = (x: number) => { const r = Math.round(Math.sqrt(x)); return x >= 0 && Math.abs(r * r - x) < 1e-9 ? r : NaN; };
/** the coefficients of a written polynomial or linear expression: "2x² − 9x + k" → {x²: 2, x: −9, k: 1} */
export function terms(expr: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of expr.replace(/−/g, "-").replace(/\s+/g, "").match(/[+-]?[^+-]+/g) ?? []) {
    const m = /^([+-]?)(\d*(?:\.\d+)?)(x²|[a-z])?$/.exec(t); if (!m) return {};
    const v = (m[1] === "-" ? -1 : 1) * (m[2] === "" ? 1 : Number(m[2])); out[m[3] ?? "1"] = (out[m[3] ?? "1"] ?? 0) + v;
  }
  return out;
}
/** an expression in x worked at a value on the learner's arithmetic, term by term, left to right: a term written with
 *  a minus is subtracted ("x − 6" at 3 is 3 − 6) */
function evalAt(expr: string, x: number, f: Arith): number {
  const parts = expr.replace(/−/g, "-").replace(/\s+/g, "").match(/[+-]?[^+-]+/g) ?? [];
  let acc: number | null = null;
  for (const t of parts) {
    const m = /^([+-]?)(\d*(?:\.\d+)?)(x²|x)?$/.exec(t); if (!m) return NaN;
    const c = m[2] === "" ? 1 : Number(m[2]), neg = m[1] === "-";
    const first: boolean = acc === null;
    const cc: number = first && neg ? -c : c;
    let v: number = m[3] === "x²" ? f("multiply", cc, f("multiply", x, x)) : m[3] === "x" ? (cc === 1 ? x : f("multiply", cc, x)) : cc;
    if (first && neg && m[3] === "x" && c === 1) v = f("multiply", -1, x);
    acc = first ? v : neg ? f("subtract", acc!, v) : f("add", acc!, v);
  }
  return acc ?? NaN;
}
const matOf = (t: string) => { const m = /\[\[(.+?), (.+?)\], \[(.+?), (.+?)\]\]/.exec(t); return m ? [[num(m[1]), num(m[2])], [num(m[3]), num(m[4])]] : null; };
const product = (A: number[][], B: number[][], f: Arith) => [0, 1].map((i) => [0, 1].map((j) => f("add", f("multiply", A[i][0], B[0][j]), f("multiply", A[i][1], B[1][j]))));
/** a sum of several numbers, left to right, on the learner's arithmetic */
const sum = (xs: number[], f: Arith) => xs.slice(1).reduce((s, x) => f("add", s, x), xs[0]);
/** π = 22/7 times a product: the product first, then × 22, then ÷ 7 */
const pi7 = (p: number, f: Arith) => f("divide", f("multiply", 22, p), 7);
const radiusOf = (prompt: string, f: Arith) => { const r = new RegExp(`radius (?:of )?(${NUM}) `).exec(prompt); if (r) return num(r[1]); const d = new RegExp(`diameter of (${NUM}) `).exec(prompt); return d ? f("divide", num(d[1]), 2) : NaN; };
const piOf = (prompt: string) => (/π = 3\.14/.test(prompt) ? 3.14 : /π = 22\/7/.test(prompt) ? 22 / 7 : NaN);

const BASE_WORKERS: Record<string, Worker> = {
  // ── the slips' own skills: the questions the app asks to check one operation on its own ──
  // a written calculation, or a quiz score (right × points + wrong × (−1)), or a temperature falling by d every hour for n hours
  aiintx: (_p, f, q) => {
    const v = workOut(q.prompt, f); if (v !== null) return written(v);
    const quiz = /scores \+(\d+) and every wrong answer scores −(\d+)\. \w+ gives (\d+) right answers and (\d+) wrong/.exec(q.prompt);
    if (quiz) return written(f("add", f("multiply", num(quiz[3]), num(quiz[1])), f("multiply", num(quiz[4]), -num(quiz[2]))));
    const temp = /was (−?\d+) °C\. It then fell by (\d+) °C every hour for (\d+) hours/.exec(q.prompt);
    if (temp) return written(f("add", num(temp[1]), f("multiply", num(temp[3]), -num(temp[2]))));
    return "?";
  },
  // how far up from the first to the second: second − first
  aitemp: (_p, f, q) => { const ns = (q.prompt.match(/−?\d+(?= ?(?:°C|m\b))/g) ?? []).map(num); return ns.length === 2 ? written(f("subtract", ns[1], ns[0])) : "?"; },
  // a start, then each rise added and each fall subtracted, in order
  aimulti: (_p, f, q) => {
    const start = /(?:was|starts at floor|is at) (−?\d+)/.exec(q.prompt); if (!start) return "?";
    let v = num(start[1]); const moves = [...q.prompt.slice(start.index + start[0].length).matchAll(/(risen(?: again)? by|rises|up|fell by|down|dives down) (\d+)/g)];
    if (!moves.length) return "?";
    for (const m of moves) v = /fell|down/.test(m[1]) ? f("subtract", v, num(m[2])) : f("add", v, num(m[2]));
    return written(v);
  },
  // a decimal shared or measured out: the first amount ÷ the second
  aidword: (_p, f, q) => { const ns = (q.prompt.match(/\d+(?:\.\d+)?/g) ?? []).map(Number); return ns.length >= 2 ? written(f("divide", ns[0], ns[1])) : "?"; },
  // a/b + c/d, on the learner's own arithmetic
  faddu: ([a, b, c, d], f) => written(f("add", a / b, c / d)),
  // two fractions in a story: put together (added) or taken away (subtracted); the last parameter says which
  aefword: (p, f, q) => { const fr = [...q.prompt.matchAll(/(\d+)\/(\d+)/g)].map((m) => num(m[1]) / num(m[2])); return fr.length === 2 ? written(f(p.at(-1) === 1 ? "subtract" : "add", fr[0], fr[1])) : "?"; },
  // a + ? = total: total − a
  admental: (_p, f, q) => { const m = /([\d,]+) \+ \? = ([\d,]+)/.exec(q.prompt); return m ? written(f("subtract", Number(m[2].replace(/,/g, "")), Number(m[1].replace(/,/g, "")))) : "?"; },
  // ── Chapter 1: relations and functions ──
  // (f ∘ g)(t): the inner function at t, then the outer at that value
  alcomp: (_p, f, q) => {
    const m = /f\(x\) = (.+?) and g\(x\) = (.+?)\. Find \(([fg]) ∘ ([fg])\)\((−?\d+)\)/.exec(q.prompt); if (!m) return "?";
    const fn = { f: m[1], g: m[2] } as Record<string, string>, t = num(m[5]);
    return written(evalAt(fn[m[3]], evalAt(fn[m[4]], t, f), f));
  },
  // (f ± g)(t), (fg)(t), (f/g)(t): f(t) and g(t), then the one operation; the number not in the domain of f/g: g(x) = 0
  alfop: (_p, f, q) => {
    const m = /f\(x\) = (.+?) and g\(x\) = (.+?)\. (.*)$/.exec(q.prompt); if (!m) return "?";
    const dom = /not in the domain/.test(m[3]);
    if (dom) { const g = terms(m[2]); if (!g.x) return "?"; return written(f("divide", -(g["1"] ?? 0), g.x)); }
    const o = /\(f ?([+−\/]) ?g\)\((−?\d+)\)|\(fg\)\((−?\d+)\)/.exec(m[3]); if (!o) return "?";
    const t = num(o[2] ?? o[3]), a = evalAt(m[1], t, f), b = evalAt(m[2], t, f);
    return written(o[3] !== undefined ? f("multiply", a, b) : o[1] === "+" ? f("add", a, b) : o[1] === "−" ? f("subtract", a, b) : f("divide", a, b));
  },
  // ── Chapter 2: numbers and sequences ──
  // the HCF by Euclid's division: remainder = a − b × q (q found by trial), until the remainder is 0
  hcf: (_p, f, q, miss) => {
    const m = /HCF\) of (\d+) and (\d+)/.exec(q.prompt); if (!m) return "?";
    let a = Math.max(num(m[1]), num(m[2])), b = Math.min(num(m[1]), num(m[2]));
    for (let i = 0; i < 30 && b !== 0; i++) { const r = f("subtract", a, f("multiply", b, Math.floor(a / b))); if (!(r >= 0 && r < b && whole(r))) return "?"; if (r > 0 && miss("keepDivisor")) return written(r); a = b; b = r; }
    return b === 0 ? String(a) : "?";
  },
  // a ≡ r (mod m): r = a − m × q, q the whole number of m's in a (found by trial, rounding down)
  anmod: (_p, f, q, miss) => { const m = /that (−?\d+) ≡ r \(mod (\d+)\)/.exec(q.prompt); if (!m) return "?"; const a = num(m[1]), n = num(m[2]); return written(miss("remainderAsQuotient") ? Math.floor(a/n) : f("subtract", a, f("multiply", n, Math.floor(a / n)))); },
  // term n of an AP: d = second − first; a + (n − 1) × d
  apn: (_p, f, q) => { const m = new RegExp(`starts (${NUM}), (${NUM}), .*term number (\\d+)`).exec(q.prompt); if (!m) return "?"; const a = num(m[1]), d = f("subtract", num(m[2]), a); return written(f("add", a, f("multiply", f("subtract", num(m[3]), 1), d))); },
  // S = n × (2a + (n − 1)d) ÷ 2
  auaps: (_p, f, q) => { const m = new RegExp(`first (\\d+) terms of the AP (${NUM}), (${NUM}),`).exec(q.prompt); if (!m) return "?"; const n = num(m[1]), a = num(m[2]), d = f("subtract", num(m[3]), a); return written(f("divide", f("multiply", n, f("add", f("multiply", 2, a), f("multiply", f("subtract", n, 1), d))), 2)); },
  // which term is t: (t − a) ÷ d + 1; k-th from the end: l − (k − 1) × d; how many terms: (l − a) ÷ d + 1
  auapk: (_p, f, q) => {
    const which = new RegExp(`AP (${NUM}), (${NUM}), .* is (${NUM})\\?`).exec(q.prompt), end = new RegExp(`AP (${NUM}), (${NUM}), .*, (${NUM}) ends at .*Find its (\\d+)\\w\\w term from the end`).exec(q.prompt), many = new RegExp(`AP (${NUM}), (${NUM}), .*, (${NUM}) have\\?`).exec(q.prompt);
    const m = which ?? end ?? many; if (!m) return "?";
    const a = num(m[1]), d = f("subtract", num(m[2]), a);
    if (end) return written(f("subtract", num(end[3]), f("multiply", f("subtract", num(end[4]), 1), d)));
    return written(f("add", f("divide", f("subtract", num(m[3]), a), d), 1));
  },
  // term n of a GP: r = second ÷ first, then multiply by r, n − 1 times
  aogp: (_p, f, q) => { const m = new RegExp(`(\\d+)\\w\\w term of the geometric progression (${NUM}), (${NUM}),`).exec(q.prompt); if (!m) return "?"; const n = num(m[1]), a = num(m[2]), r = f("divide", num(m[3]), a); let t = a; for (let i = 1; i < n; i++) t = f("multiply", t, r); return written(t); },
  // sum of the first n terms of a GP, term by term: each term is the last × r, added on
  aogpsum: (_p, f, q) => {
    const m = new RegExp(`first (\\d+) terms of the geometric progression (${NUM}) ([+−]) (\\d+)`).exec(q.prompt); if (!m) return "?";
    const n = num(m[1]), a = num(m[2]), b = (m[3] === "−" ? -1 : 1) * num(m[4]), r = f("divide", b, a);
    let t = a, s = a; for (let i = 1; i < n; i++) { t = f("multiply", t, r); s = f("add", s, t); } return written(s);
  },
  // ── Chapter 3: algebra ──
  // a1x + b1y = c1, a2x + b2y = c2 by cross-multiplication: x = (c1b2 − c2b1) ÷ (a1b2 − a2b1), y = (a1c2 − a2c1) ÷ (a1b2 − a2b1)
  alsys: (_p, f, q) => {
    const m = /equations (.+?) = (−?\d+) and (.+?) = (−?\d+)\./.exec(q.prompt); if (!m) return "?";
    const e1 = terms(m[1]), e2 = terms(m[3]); const [a1, b1, a2, b2, c1, c2] = [e1.x ?? 0, e1.y ?? 0, e2.x ?? 0, e2.y ?? 0, num(m[2]), num(m[4])];
    const D = f("subtract", f("multiply", a1, b2), f("multiply", a2, b1));
    return tuple(f("divide", f("subtract", f("multiply", c1, b2), f("multiply", c2, b1)), D), f("divide", f("subtract", f("multiply", a1, c2), f("multiply", a2, c1)), D));
  },
  // x² + bx + c: b × b − 4 × c; two solutions when positive, one when zero, none when negative
  disc: (p, f, _q, miss) => { const D = f("subtract", f("multiply", p[0], p[0]), f("multiply", 4, p[1]));
    return D > 0 ? miss("positiveDiscOne") ? "1" : "2" : D === 0 ? miss("zeroDiscTwo") ? "2" : "1" : miss("negativeDiscTwo") ? "2" : "0"; },
  // equal roots: b² = 4ac, solved for the k in a, b or c
  aodk: (_p, f, q) => {
    const m = /equation (.+?) = 0 has/.exec(q.prompt); if (!m) return "?";
    const t = m[1].replace(/\s+/g, "");
    const A = /^(\d*)kx²/.exec(t), B = /^(\d*)x²[−+]kx[+−](\d+)$/.exec(t.replace(/−/g, "−")), C = /^(\d*)x²[−+](\d+)x\+k$/.exec(t);
    if (B) { const a = B[1] ? num(B[1]) : 1, c = num(B[2]); return written(root(f("multiply", f("multiply", 4, a), c))); }
    if (C) { const a = C[1] ? num(C[1]) : 1, b = num(C[2]); return written(f("divide", f("multiply", b, b), f("multiply", 4, a))); }
    if (A) { const r = /^\d*kx²[−+](\d+)x\+(\d+)$/.exec(t); if (!r) return "?"; const b = num(r[1]), c = num(r[2]); return written(f("divide", f("multiply", b, b), f("multiply", 4, c))); }
    return "?";
  },
  // sum of zeros −k/a = s → k = (−a) × s; product k/a = p → k = a × p; one zero z: z² + kz + c = 0 → k = −(z² + c) ÷ z
  ahzk: (_p, f, q) => {
    const s = /sum of the zeros of p\(x\) = (\d*)x² \+ kx [+−] \d+ is (−?\d+)/.exec(q.prompt);
    if (s) return written(f("multiply", -(s[1] ? num(s[1]) : 1), num(s[2])));
    const pr = /product of the zeros of p\(x\) = (\d*)x² .*\+ k is (−?\d+)/.exec(q.prompt);
    if (pr) return written(f("multiply", pr[1] ? num(pr[1]) : 1, num(pr[2])));
    const z = /One zero of p\(x\) = x² \+ kx ([+−]) (\d+) is (−?\d+)/.exec(q.prompt);
    if (z) { const c = (z[1] === "−" ? -1 : 1) * num(z[2]), r = num(z[3]); const top = z[1] === "−" ? f("subtract", f("multiply", r, r), num(z[2])) : f("add", f("multiply", r, r), c); return written(f("divide", -top, r)); }
    const opp = /p\(x\) = x² \+ \(k ([+−]) (\d+)\)x/.exec(q.prompt);
    if (opp && /opposite in sign/.test(q.prompt)) return opp[1] === "−" ? opp[2] : written(-num(opp[2]));
    return "?";
  },
  // x² + bx + c = (x + b/2)² + (c − (b/2)²)
  auqcs: (_p, f, q) => { const m = /Write (.+?) in the form/.exec(q.prompt); if (!m) return "?"; const t = terms(m[1]); if (t["x²"] !== 1) return "?"; const h = f("divide", t.x ?? 0, 2); return tuple(h, f("subtract", t["1"] ?? 0, f("multiply", h, h))); },
  // n items cost C: one costs C ÷ n, then × the number asked
  prop: (_p, f, q, miss) => { const ns = (q.prompt.match(/\d+/g) ?? []).map(Number); if (!/cost ₹/.test(q.prompt) || ns.length < 3) return "?";
    return written(miss("unitRateInverse") ? f("divide", f("multiply", ns[1], ns[0]), ns[2]) : f("multiply", f("divide", ns[1], ns[0]), ns[2])); },
  // a : b :: c : d — the product of the extremes equals the product of the means
  avpmiss: (_p, f, q) => {
    const m = /(□|\d+) : (□|\d+) :: (□|\d+) : (□|\d+)/.exec(q.prompt); if (!m) return "?";
    const v = m.slice(1, 5), i = v.indexOf("□"), n = v.map((x) => (x === "□" ? NaN : Number(x)));
    const partner = [3, 2, 1, 0][i], others = [0, 1, 2, 3].filter((k) => k !== i && k !== partner);
    return written(f("divide", f("multiply", n[others[0]], n[others[1]]), n[partner]));
  },
  // inverse proportion: x × y stays the same
  ahinv: (_p, f, q) => { const m = /When x = (\d+), y = (\d+)\. What is y when x = (\d+)/.exec(q.prompt); if (!m) return "?"; return written(f("divide", f("multiply", num(m[1]), num(m[2])), num(m[3]))); },
  ahman: (_p, f, q) => { const ns = (q.prompt.match(/\d+/g) ?? []).map(Number); if (ns.length !== 3) return "?"; return written(f("divide", f("multiply", ns[0], ns[1]), ns[2])); },
  // matrices: AB entry (i, j) = a_i1 × b_1j + a_i2 × b_2j
  apmmul: (p, f) => mat(product([[p[0], p[1]], [p[2], p[3]]], [[p[4], p[5]], [p[6], p[7]]], f)),
  // (AB)′: the product, then rows written as columns
  aqtrab: (p, f) => { const P = product([[p[0], p[1]], [p[2], p[3]]], [[p[4], p[5]], [p[6], p[7]]], f); return mat([[P[0][0], P[1][0]], [P[0][1], P[1][1]]]); },
  // kX + A = B → X = (B − A) ÷ k; kX − A = B → X = (B + A) ÷ k, entry by entry
  apmlin: (_p, f, q) => {
    const m = /A = (\[\[.+?\]\]) and B = (\[\[.+?\]\])\. Find the matrix X such that (\d+)X ([+−]) A = B/.exec(q.prompt); if (!m) return "?";
    const A = matOf(m[1]), B = matOf(m[2]); if (!A || !B) return "?"; const k = num(m[3]);
    return mat([0, 1].map((i) => [0, 1].map((j) => f("divide", m[4] === "+" ? f("subtract", B[i][j], A[i][j]) : f("add", B[i][j], A[i][j]), k))));
  },
  // equal matrices: equal entries, then each small equation solved
  apmeq: (_p, f, q) => {
    const e = /= \[\[(−?\d+), (−?\d+)\], \[(−?\d+), (−?\d+)\]\]/.exec(q.prompt); if (!e) return "?";
    const [a, b, c, d] = e.slice(1, 5).map(num);
    if (/\[\[x \+ y, \d+\], \[−?\d+, x − y\]\]/.test(q.prompt)) { const x = f("divide", f("add", a, d), 2); return tuple(x, f("subtract", a, x)); }
    // 2x − y = a and x + 2y = c: twice the first plus the second gives 5x = 2a + c; then y = 2x − a
    if (/\[\[2x − y, \d+\], \[x \+ 2y, \d+\]\]/.test(q.prompt)) { const x = f("divide", f("add", f("multiply", 2, a), c), 5); return tuple(x, f("subtract", f("multiply", 2, x), a)); }
    if (/\[\[x \+ 3, 2y\], \[z − 4, 7\]\]/.test(q.prompt)) return tuple(f("subtract", a, 3), f("divide", b, 2), f("add", c, 4));
    return "?";
  },
  // ── Chapter 4: geometry ──
  // the angles of a triangle add to 180°: 180 − one − the other
  amsimang: (_p, f, q) => {
    const two = /In ΔPQR, ∠P = (\d+)° and ∠R = (\d+)°/.exec(q.prompt);
    if (two) return written(f("subtract", f("subtract", 180, num(two[1])), num(two[2])));
    const ang = [...q.prompt.matchAll(/= (\d+)°/g)].map((x) => Number(x[1])); if (ang.length !== 2) return "?";
    return written(f("subtract", f("subtract", 180, ang[0]), ang[1]));
  },
  // hypotenuse: √(a × a + b × b); a shorter side: √(h × h − s × s)
  ahpyth: (_p, f, q, miss) => {
    const finish = miss("forgotSquareRoot") ? (x:number) => x : root;
    const s = /shorter sides (\d+) cm and (\d+) cm/.exec(q.prompt); if (s) { const a = num(s[1]), b = num(s[2]); return written(finish(f("add", f("multiply", a, a), f("multiply", b, b)))); }
    const h = /hypotenuse (\d+) cm and one shorter side (\d+) cm/.exec(q.prompt); if (h) { const c = num(h[1]), a = num(h[2]); return written(finish(f("subtract", f("multiply", c, c), f("multiply", a, a)))); }
    return "?";
  },
  // common tangents of two circles; direct: √(d² − (r1 − r2)²); transverse: √(d² − (r1 + r2)²)
  amctan: (_p, f, q, miss) => {
    const m = /radii (\d+) cm and (\d+) cm, and their centres are (\d+) cm apart/.exec(q.prompt); if (!m) return "?";
    const [r1, r2, d] = [num(m[1]), num(m[2]), num(m[3])]; const big = Math.max(r1, r2), small = Math.min(r1, r2);
    if (/How many common tangents/.test(q.prompt)) { const s = f("add", r1, r2), g = f("subtract", big, small); return d > s ? "4" : d === s ? "3" : d > g ? (miss("tangentNested") ? "4" : "2") : d === g ? (d === 0 ? "?" : "1") : "0"; }
    const direct = /direct common tangent/.test(q.prompt), swapped = miss("tangentMixedRadii");
    const k = direct !== swapped ? f("subtract", big, small) : f("add", r1, r2);
    const square = f("subtract", f("multiply", d, d), f("multiply", k, k));
    return written(miss("forgotSquareRoot") ? square : root(square));
  },
  // similar triangles: lengths scale by the ratio of sides; areas by its square (so sides by the square root of the area ratio)
  amalt: (_p, f, q) => {
    const sides = /corresponding sides in the ratio (\d+) : (\d+)\. The altitude of the first triangle is (\d+) cm/.exec(q.prompt) ?? /corresponding sides of (\d+) cm and (\d+) cm\. The perimeter of the first is (\d+) cm/.exec(q.prompt);
    if (sides) return written(f("divide", f("multiply", num(sides[3]), num(sides[2])), num(sides[1])));
    const areas = /areas of two similar triangles are in the ratio (\d+) : (\d+)\. An altitude of the first is (\d+) cm/.exec(q.prompt);
    if (areas) return written(f("divide", f("multiply", num(areas[3]), root(num(areas[2]))), root(num(areas[1]))));
    return "?";
  },
  // ── Chapter 5: coordinate geometry ──
  // √((x2 − x1) × (x2 − x1) + (y2 − y1) × (y2 − y1))
  cdist: (_p, f, q, miss) => { const m = /\((−?\d+), (−?\d+)\) and \((−?\d+), (−?\d+)\)/.exec(q.prompt); if (!m) return "?"; const [x1, y1, x2, y2] = m.slice(1).map(num); const dx = f("subtract", x2, x1), dy = f("subtract", y2, y1); return written(miss("distanceAxes") ? f("add", Math.abs(dx), Math.abs(dy)) : root(f("add", f("multiply", dx, dx), f("multiply", dy, dy)))); },
  // the section formula ((m x2 + n x1) ÷ (m + n), …); the midpoint ((x1 + x2) ÷ 2, …)
  ausec: (_p, f, q) => {
    const m = /A is \((−?\d+), (−?\d+)\) and B is \((−?\d+), (−?\d+)\)\. Find the (.+?)\. Give/.exec(q.prompt); if (!m) return "?";
    const [x1, y1, x2, y2] = m.slice(1, 5).map(num), what = m[5];
    if (/^midpoint/.test(what)) return tuple(f("divide", f("add", x1, x2), 2), f("divide", f("add", y1, y2), 2));
    const r = /ratio (\d+) : (\d+)/.exec(what); const [a, b] = r ? [num(r[1]), num(r[2])] : /nearer to A/.test(what) ? [1, 2] : /nearer to B/.test(what) ? [2, 1] : [NaN, NaN];
    const s = f("add", a, b);
    return tuple(f("divide", f("add", f("multiply", a, x2), f("multiply", b, x1)), s), f("divide", f("add", f("multiply", a, y2), f("multiply", b, y1)), s));
  },
  // centroid ((x1 + x2 + x3) ÷ 3, …); a missing vertex: 3 × G − A − B
  aucen: (_p, f, q) => {
    const v = /vertices A\((−?\d+), (−?\d+)\), B\((−?\d+), (−?\d+)\) and C\((−?\d+), (−?\d+)\)/.exec(q.prompt);
    if (v) { const [a, b, c, d, e, g] = v.slice(1).map(num); return tuple(f("divide", sum([a, c, e], f), 3), f("divide", sum([b, d, g], f), 3)); }
    const g = /centroid of triangle ABC is G\((−?\d+), (−?\d+)\)\. A is \((−?\d+), (−?\d+)\) and B is \((−?\d+), (−?\d+)\)/.exec(q.prompt);
    if (g) { const [gx, gy, ax, ay, bx, by] = g.slice(1).map(num); return tuple(f("subtract", f("subtract", f("multiply", 3, gx), ax), bx), f("subtract", f("subtract", f("multiply", 3, gy), ay), by)); }
    return "?";
  },
  // area = ½ |x1(y2 − y3) + x2(y3 − y1) + x3(y1 − y2)|
  altria: (_p, f, q) => {
    const m = /vertices \((−?\d+), (−?\d+)\), \((−?\d+), (−?\d+)\) and \((−?\d+), (−?\d+)\)/.exec(q.prompt); if (!m) return "?";
    const [x1, y1, x2, y2, x3, y3] = m.slice(1).map(num);
    const s = sum([f("multiply", x1, f("subtract", y2, y3)), f("multiply", x2, f("subtract", y3, y1)), f("multiply", x3, f("subtract", y1, y2))], f);
    return written(f("divide", Math.abs(s), 2));
  },
  // equal slopes: m = (y2 − y1) ÷ (x2 − x1); k = y2 + m × (x3 − x2)
  ascoll: (_p, f, q) => {
    const m = /A\((−?\d+), (−?\d+)\), B\((−?\d+), (−?\d+)\) and C\((−?\d+), k\)/.exec(q.prompt); if (!m) return "?";
    const [x1, y1, x2, y2, x3] = m.slice(1).map(num); const s = f("divide", f("subtract", y2, y1), f("subtract", x2, x1));
    return written(f("add", y2, f("multiply", s, f("subtract", x3, x2))));
  },
  // ── Chapter 7: mensuration (π = 22/7 or 3.14) ──
  aicylv: (_p, f, q, miss) => {
    const radius = radiusOf(q.prompt, f), r = miss("useDiameterInVolume") ? f("multiply", 2, radius) : radius, h = new RegExp(`height of (${NUM}) cm`).exec(q.prompt); if (!h || !/volume/.test(q.prompt) || !/22\/7/.test(q.prompt)) return "?";
    return written(pi7(f("multiply", f("multiply", r, r), num(h[1])), f));
  },
  // sphere: area 4πr², volume 4/3 πr³; hemisphere: total area 3πr², volume 2/3 πr³ (curved area 2πr²)
  amsph: (_p, f, q) => {
    if (!/22\/7/.test(q.prompt)) return "?";
    const r = radiusOf(q.prompt, f), hemi = /hemisphere/.test(q.prompt), r2 = f("multiply", r, r);
    if (/volume/.test(q.prompt)) return written(f("divide", pi7(f("multiply", hemi ? 2 : 4, f("multiply", r2, r)), f), 3));
    if (/total surface area/.test(q.prompt) && hemi) return written(pi7(f("multiply", 3, r2), f));
    if (/curved surface area/.test(q.prompt) && hemi) return written(pi7(f("multiply", 2, r2), f));
    if (/surface area/.test(q.prompt) && !hemi) return written(pi7(f("multiply", 4, r2), f));
    return "?";
  },
  // frustum: V = πh/3 × (R² + r² + Rr); slant l = √(h² + (R − r)²); curved area π(R + r)l; total adds πR² + πr²
  amfrust: (_p, f, q) => {
    const m = /end radii of (\d+) cm and (\d+) cm and a height of (\d+) cm/.exec(q.prompt); if (!m || !/22\/7/.test(q.prompt)) return "?";
    const [R, r, h] = m.slice(1).map(num);
    if (/volume/.test(q.prompt)) return written(f("divide", pi7(f("multiply", h, sum([f("multiply", R, R), f("multiply", r, r), f("multiply", R, r)], f)), f), 3));
    const g = f("subtract", R, r), l = root(f("add", f("multiply", h, h), f("multiply", g, g))), cs = pi7(f("multiply", f("add", R, r), l), f);
    if (/total surface area/.test(q.prompt)) return written(sum([cs, pi7(f("multiply", R, R), f), pi7(f("multiply", r, r), f)], f));
    if (/curved surface area/.test(q.prompt)) return written(cs);
    return "?";
  },
  // a combined solid of radius 3.5k with π = 22/7: each part by its formula (worked right), then the parts added on the
  // learner's own arithmetic. [s, k, H, h]: 0 a cone (h) on a hemisphere, 1 a cylinder (H) with a cone (h), 2 a capsule,
  // 3 a cylinder with a hemisphere (as in arithmetic-recovery.test.ts)
  amcombv: ([s, k, H, h], f) => {
    const r = 3.5 * k, pi = 22 / 7, cyl = pi * r * r * H, cone = (pi * r * r * h) / 3, hem = (2 * pi * r * r * r) / 3;
    return written(s === 0 ? f("add", hem, cone) : s === 1 ? f("add", cyl, cone) : s === 2 ? f("add", cyl, 2 * hem) : f("add", cyl, hem));
  },
  // models: a tent (walls 2πrH + roof πrl), a bowl (2/3 πr³), a tank (πr²H + 2/3 πr³), an ice-cream (1/3 πr²h + 2/3 πr³)
  ammodel: (_p, f, q) => {
    if (!/22\/7/.test(q.prompt)) return "?";
    const t = /tent stands on a circular floor of diameter (\d+) m\. Its walls rise straight up for (\d+) m.*?to the point is (\d+) m/.exec(q.prompt);
    if (t) { const r = f("divide", num(t[1]), 2); return written(f("add", pi7(f("multiply", f("multiply", 2, r), num(t[2])), f), pi7(f("multiply", r, num(t[3])), f))); }
    const r = radiusOf(q.prompt, f), r2 = f("multiply", r, r), hem = f("divide", pi7(f("multiply", 2, f("multiply", r2, r)), f), 3);
    if (/bowl is shaped like half of a hollow ball/.test(q.prompt)) return written(hem);
    const tank = new RegExp(`upright sides (${NUM}) m high`).exec(q.prompt); if (tank) return written(f("add", pi7(f("multiply", r2, num(tank[1])), f), hem));
    const ice = new RegExp(`comes to a point (${NUM}) cm below the top`).exec(q.prompt); if (ice) return written(f("add", f("divide", pi7(f("multiply", r2, num(ice[1])), f), 3), hem));
    return "?";
  },
  // ── Chapter 8: statistics and probability ──
  // a bag of balls: the colour's count ÷ the total
  anbag: (_p, f, q) => {
    const m = /has (\d+) red, (\d+) blue(?: and (\d+) green)? balls.*probability that it is (not )?(red|blue|green)/.exec(q.prompt); if (!m) return "?";
    const n = { red: num(m[1]), blue: num(m[2]), green: m[3] ? num(m[3]) : 0 } as Record<string, number>, total = sum(m[3] ? [n.red, n.blue, n.green] : [n.red, n.blue], f);
    return written(f("divide", m[4] ? f("subtract", total, n[m[5]]) : n[m[5]], total));
  },
  // choices one after another: multiply the counts
  akss: (_p, f, q, miss) => { const ns = (q.prompt.match(/\d+/g) ?? []).map(Number); if (ns.length < 2 || ns.length > 3) return "?"; return written(ns.slice(1).reduce((a, b) => f(miss("probabilityAddChoices") ? "add" : "multiply", a, b), ns[0])); },
  // P(A ∪ B) = P(A) + P(B) − P(A ∩ B); neither: 1 − that; A only: P(A) − P(A ∩ B); B only: P(B) − P(A ∩ B)
  asaddp: (_p, f, q) => {
    const m = /P\(A\) = (\d+(?:\/\d+)?), P\(B\) = (\d+(?:\/\d+)?) and P\(A ([∩∪]) B\) = (\d+(?:\/\d+)?)\. Find (P\(.+?\))/.exec(q.prompt); if (!m) return "?";
    const v = (t: string) => { const [a, b] = t.split("/").map(Number); return b ? a / b : a; }; const [a, b, c] = [v(m[1]), v(m[2]), v(m[4])];
    // the union given: P(A ∩ B) = P(A) + P(B) − P(A ∪ B)
    if (m[3] === "∪") return m[5] === "P(A ∩ B)" ? written(f("subtract", f("add", a, b), c)) : "?";
    const union = f("subtract", f("add", a, b), c);
    return written(m[5] === "P(A ∪ B)" ? union : m[5] === "P(A′ ∩ B′)" ? f("subtract", 1, union) : m[5] === "P(A ∩ B′)" ? f("subtract", a, c) : m[5] === "P(A′ ∩ B)" ? f("subtract", b, c) : NaN);
  },
  // variance from a frequency table: Σfx² ÷ N − (Σfx ÷ N)²
  atvar: (_p, f, q) => {
    const fig = q.figure as { head?: string[]; rows?: string[][] } | undefined; if (!fig?.head || !fig.rows?.[0] || fig.head[0] !== "x") return "?";
    const xs = fig.head.slice(1).map(num), fs = fig.rows[0].slice(1).map(num);
    const n = sum(fs, f), fx = sum(xs.map((x, i) => f("multiply", fs[i], x)), f), fx2 = sum(xs.map((x, i) => f("multiply", fs[i], f("multiply", x, x))), f);
    const mean = f("divide", fx, n);
    return written(f("subtract", f("divide", fx2, n), f("multiply", mean, mean)));
  },
};

export const WORKERS: Record<string, Worker> = { ...additionalWorkers, ...BASE_WORKERS };
/** Classes 1–9 add workers for families the historical registry lacks; a family already in it keeps its historical worker */
export const FOUNDATION_WORKERS: Record<string, Worker> = { ...measureWorkers, ...foundationWorkers, ...WORKERS };
export const workersFor = (grade: number): Record<string, Worker> => (grade === 10 ? WORKERS : FOUNDATION_WORKERS);
/** the class being rehearsed in this process (10 unless the script says otherwise): the scorer's own working of a check
 *  question (scripts/class10-rehearsal-score.ts) then uses the same learner as the run it is scoring */
let rehearsedClass = 10;
export function rehearsingClass(grade: number) { rehearsedClass = grade; }
export const COVERAGE_COHORT = "independent-workers@2";

// ───────────────────────────── the enrolled class syllabus ─────────────────────────────
export interface SyllabusSkill { skill: string; chapter: number; chapterTitle: string; families: string[] }
export const class10Syllabus = () => syllabusForClass(10);

/** Assigned skills with a module, in the book order of their first chapter. */
export function syllabusForClass(grade: number): SyllabusSkill[] {
  const release = boardFor("tn", grade); if (!release) throw new Error(`no TN Class ${grade} release`);
  const out: SyllabusSkill[] = [];
  for (const r of assigned(release)) {
    const m = moduleFor(r.competency); if (!m || out.some((s) => s.skill === r.competency)) continue;
    // the skill's own families: those its module lists whose questions are of this skill
    const families = familiesOf(m).filter((f) => FAMILIES.has(f) && graph.evidenceTarget(FAMILIES.get(f)!.competency) === graph.evidenceTarget(r.competency));
    out.push({ skill: r.competency, chapter: r.chapter.number, chapterTitle: r.chapter.title, families });
  }
  return out;
}
/** a small deterministic random generator (mulberry32) */
export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
/** `n` questions of a skill: every question of its families through the enrolled class, shuffled with a seed made from the skill's id */
export function sampleSkill(s: SyllabusSkill, n: number, seed: number, grade = 10): string[] {
  const all = s.families.flatMap((f) => pool(f).items.map((x) => x.id)).filter((id) => { const g = gradeOfQuestion(id); return g === null || g <= grade; });
  const r = rng(seed ^ hash(s.skill));
  for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  return all.slice(0, n);
}

// ───────────────────────────── the learner's own answer ─────────────────────────────
export interface Worked { text: string; fired: string[]; how: "worker" | "written calculation" | "none" }
/** the learner's answer to a question with the given slips (none: exact arithmetic), from a worker or a written calculation */
export function work(qid: string, slips: KidSlip[], workers: Record<string, Worker> = workersFor(rehearsedClass)): Worked {
  const q = question(qid); const fired = new Set<string>();
  const f: Arith = (op, a, b) => { for (const s of slips) { const v = s.faulty(op, a, b); if (v !== null) { fired.add(s.id); return v; } } return EXACT[op](a, b); };
  const g = /^gen:([a-z0-9]+):(-?\d+(?:,-?\d+)*)(?::(?:mc|w))?$/.exec(qid);
  if (g && workers[g[1]]) { let text: string; try { text = workers[g[1]](g[2].split(",").map(Number), f, { prompt: q.prompt, figure: q.figure, options: q.options }, (id) => {
    if (!slips.some((slip) => slip.id === id)) return false;
    fired.add(id);
    return true;
  }); } catch { text = "?"; } return { text, fired: [...fired], how: "worker" }; }
  const v = workOut(q.prompt, f);
  if (v !== null) return { text: String(Math.round(v * 1e6) / 1e6), fired: [...fired], how: "written calculation" };
  return { text: "?", fired: [], how: "none" };
}
/** Choices must actually be offered; an unavailable or unreadable response is not a scored mistake. */
function checkResponse(q: ReturnType<typeof question>, text: string): boolean | null {
  const response = q.type === "choice" ? displayedChoice(text, q.options) : text;
  if (q.type === "choice" && (!/^[ABCD]$/.test(response) || q.options?.["ABCD".indexOf(response)] === undefined)) return null;
  return decide(q.id, response).evidence.answerCorrect ?? null;
}
export type Screen = { qid: string; status: "no-worker" | "worker-disagrees" | "grader-held" | "ok"; exact?: string; slipped: { slip: string; text: string; changes: boolean; unfinished: boolean }[] };
/** Screen using independent work and the ordinary answer grader, without invoking recovery. */
export function screen(qid: string, forGrade = 10): Screen {
  const workers = workersFor(forGrade), exact = work(qid, [], workers);
  if (exact.how === "none") return { qid, status: "no-worker", slipped: [] };
  const q = question(qid);
  const grade = exact.text === "?" ? null : checkResponse(q, exact.text);
  if (grade !== true) {
    const held = grade === null && exact.text !== "?" && decide(qid,
      q.type === "choice" ? displayedChoice(exact.text, q.options) : exact.text).evidence.source === "held";
    return { qid, status: held ? "grader-held" : "worker-disagrees", exact: exact.text, slipped: [] };
  }
  return { qid, status: "ok", exact: exact.text, slipped: slipsFor(forGrade).map((s) => { const w = work(qid, [s], workers); const unfinished = w.text === "?" || w.text === "NaN"; return { slip: s.id, text: w.text, changes: !unfinished && w.fired.length > 0 && w.text !== exact.text && checkResponse(q, w.text) === false, unfinished: unfinished && w.fired.length > 0 }; }) };
}

// ───────────────────────────── one rehearsal and its outcome ─────────────────────────────
export interface Outcome {
  qid: string; slip: string; skill: string;
  /** (a) a question of the slip's skill where the slip fired in the learner's own working, answered alone and wrong, before the lesson */
  gapFound: boolean; gapQuestion: string | null;
  /** (b) a lesson on the slip's skill, and none on any other skill */
  rightTeaching: boolean; lessons: string[];
  /** (c) the problem asked again after that lesson and answered right, alone */
  returned: boolean;
  /** (d) how the run ended */
  end: string; endGroup: "solved after help" | "escalated to a person" | "other";
  /** (e) questions asked in all, and between the lesson and the return (null when there was no return) */
  questions: number; between: number | null;
  /** the first of (original marked wrong), (a), (b), (c) that does not hold, in plain words; null when found and fixed */
  failure: string | null;
  firstWrong: boolean;
  /** questions the app asked that this scripted learner could not answer (no worker, or its answer is not among the choices):
   *  a limit of the rehearsal, not of the app; reported beside every failure it may have caused */
  stuck: number;
}
export const target = (qid: string) => { const c = question(qid).competency; return graph.byId.has(c) ? graph.evidenceTarget(c) : c; };
const skillOf = (c: string) => (graph.byId.has(c) ? graph.evidenceTarget(c) : c);
export const independent = (r: Row) => !!r.qid && (r.activity === "practice" || r.activity === "diagnostic" || r.activity === "original") && (r.hints ?? 0) === 0 && !r.solution;
const short = (c: string) => c.replace(/^MATH\./, "");
/** the outcome of one rehearsal, from its rows alone (ground truth: the slip, known by construction) */
export function classify(rows: Row[], original: string, slip: RehearsalSlip, end: string): Outcome {
  const isLesson = (r: Row) => r.prompt.startsWith("LESSON");
  const lessonRows = rows.filter(isLesson), lessons = lessonRows.map((r) => skillOf(r.active ?? ""));
  const own = (c: string) => slip.accepts.includes(c);
  const firstOn = rows.findIndex((r) => isLesson(r) && own(skillOf(r.active ?? "")));
  const firstLesson = rows.findIndex(isLesson);
  const before = rows.slice(1, firstOn < 0 ? rows.length : firstOn);
  const gap = before.find((r) => r.qid && r.qid !== original && own(target(r.qid)) && (r.fired ?? []).includes(slip.id) && r.right === false && independent(r)) ?? null;
  const rightTeaching = firstOn >= 0 && lessons.every(own);
  const back = firstOn < 0 ? -1 : rows.findIndex((r, i) => i > firstOn && r.qid === original && r.activity === "original" && r.right === true && independent(r));
  const firstWrong = rows[0]?.qid === original && rows[0].right === false;
  const askedSkill = before.filter((r) => r.qid && r.qid !== original && own(target(r.qid)));
  const failure = !firstWrong ? "the app did not mark the learner's wrong answer wrong"
    : !gap ? (askedSkill.length === 0 ? `never checked ${short(slip.skill)} on its own before teaching` : askedSkill.some((r) => (r.fired ?? []).includes(slip.id)) ? "checked the slip's own operation, but not alone and wrong (helped, or answered right)" : `checked ${short(slip.skill)}, but never the slip's own operation`)
    : firstOn < 0 ? (firstLesson >= 0 ? `taught ${short(lessons[0])} instead of ${short(slip.skill)}` : "found the gap but showed no lesson")
    : !rightTeaching ? `also taught ${[...new Set(lessons.filter((c) => !own(c)))].map(short).join(", ")}`
    : back < 0 ? (rows.slice(firstOn + 1).some((r) => r.qid === original) ? "returned to the problem, but it was not answered right alone" : "never returned to the problem after the lesson")
    : null;
  const endGroup = end === "solved_after_help" ? "solved after help" : end === "escalate" ? "escalated to a person" : "other";
  return { qid: original, slip: slip.id, skill: slip.skill, gapFound: !!gap, gapQuestion: gap?.qid ?? null, rightTeaching, lessons, returned: back >= 0, end, endGroup,
    questions: rows.filter((r) => r.qid).length, between: back >= 0 ? rows.slice(firstOn + 1, back).filter((r) => r.qid).length : null, failure, firstWrong,
    stuck: rows.filter((r) => r.qid && (r.provenance === "unsupported" || (r.right === null && r.provenance === "computed"))).length };
}
/** a plain number or fraction written as text ("−3", "13/5", "2.5"), else null */
export function valueOf(t: string): number | null { const m = /^\s*(-?\d+(?:\.\d+)?)(?:\/(\d+))?\s*$/.exec(t.replace(/−/g, "-")); return m ? Number(m[1]) / (m[2] ? Number(m[2]) : 1) : null; }
/** a learner with one slip meets the problem, gets it wrong on its own working, and the Recovery screen runs until it ends */
export function rehearse(original: string, slip: RehearsalSlip, max = 60, options: { legacyWorkers?: boolean; grade?: number } = {}) {
  const kid = new Kid(slip, { workers: options.legacyWorkers ? BASE_WORKERS : workersFor(options.grade ?? 10) });
  // a lesson on any skill that is right for the slip repairs it (the same assumption as ./kid.ts, over the slip's accepted skills)
  const taught = kid.taught.bind(kid);
  kid.taught = (c: string) => { taught(c); if (slip.accepts.includes(skillOf(c))) kid.active.delete(slip.id); };
  // a multiple-choice question whose choices do not include the learner's own answer: it picks the choice nearest in value
  // to that answer (when the answer and the choices are plain numbers or fractions; otherwise it cannot choose)
  const own = kid.answer.bind(kid);
  kid.answer = (qid: string) => {
    const r = own(qid), q = question(qid);
    if (q.type !== "choice" || r.provenance !== "computed" || /^[ABCD]$/.test(r.text)) return r;
    const v = valueOf(r.text), opts = (q.options ?? []).map(valueOf);
    if (v === null || !opts.length || opts.some((o) => o === null)) return r;
    const i = opts.reduce<number>((b, o, k) => (Math.abs(o! - v) < Math.abs(opts[b]! - v) ? k : b), 0);
    return { ...r, text: "ABCD"[i], note: `nearest choice to its own answer ${r.text}` };
  };
  const grade = options.grade ?? 10;
  const run = new LabRun(`class${grade}-rehearsal`, kid as never, { grade, board: "tn" });
  run.answer(original, "original", "year", "attempt", null);
  const end = run.recover(original, max);
  const phase = run.termination?.how === "terminal" ? end.phase : `${run.termination?.how ?? "?"}:${end.phase}`;
  return { run, outcome: classify(run.rows, original, slip, phase) };
}
