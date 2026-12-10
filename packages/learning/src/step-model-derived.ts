/**
 * derived@1: every operand of the working is derived, and each step is two numbers in, one out (docs/MATH_STEP_MODEL.md,
 * step 2). A stricter check on top of step-model@1 (step-model.ts), which only asks that each arithmetic step be true.
 *
 * For each arithmetic step of a question (as the app builds it, exposure layers included):
 *   - every operand is a number shown in the question (its prompt, options, picks or figure), or the value of an earlier
 *     step, or one of the CONSTANTS below. A number the code worked out but the working does not show (the 7 in
 *     `rename: 3 × 7` when 7 is 42 ÷ 6) is "underived": it must become a step of its own.
 *   - `add`, `subtract` and `multiply` take exactly two operands ("nary"): recovery checks a step with two numbers in and
 *     one out, so 3 + 4 + 5 is two steps, a running total.
 *
 * Families in DERIVED_FAMILIES (step-model-audit.ts) must pass on every checked question; frontend/src/learning/step-model.test.ts.
 */
import { candidates, FAMILIES, problemOf } from "./families";
import type { Problem, Step } from "./family-kit";
import { isArithmetic, numberOf } from "./step-model";
import { spread } from "./step-model-audit";

export const DERIVED_VERSION = "derived@1";

/**
 * Numbers a step may use without their being shown, because they are part of the method, not of the question:
 *   0      an absent term or an empty place (no k̂ part, no x term, nothing carried)
 *   1      one more / one less, the whole (1 − p), the next position
 *   −1     the coefficient of −x ("x − y"), and changing a sign
 *   2, ½   halving and doubling (a midpoint, a mean of two, the two sides of a rectangle; half written × 0.5)
 *   10, 100, 1000   place value, per cent, and the metric units (mm–cm–m, g–kg, mL–L)
 *   60     seconds in a minute, minutes in an hour
 *   24     hours in a day
 *   7      days in a week
 *   12     months in a year
 */
export const CONSTANTS: readonly number[] = [0, 1, -1, 2, 0.5, 10, 100, 1000, 60, 24, 7, 12];

const WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30,
  forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000, dozen: 12,
  half: 0.5, double: 2, twice: 2, thrice: 3, triple: 3, quarterly: 4,
};
const NUM = /(\d{1,2}(?:,\d{2})+,\d{3}(?!\d)|\d+(?:,\d{3}(?!\d))*(?:\.\d+)?)(?:\s*\/\s*(\d+))?/g;
const UNARY_BEFORE = /(?:^|[\s(=,:;[{<>+×*÷/^−-])$/;

/** Every number a piece of text shows, by value: "3,260" is 3260, "1,00,000" 100000, "−4" is −4 (a minus that is a sign, not "x − 4"), "2.5",
 *  "3/4" is 3, 4 and 0.75, "2 1/4" also 2.25, a power "x²" 2, a limit or index "∫₅", "⁴C₂"; number words ("three", "a dozen"). */
export function numbersIn(text: string, out: Set<number> = new Set()): Set<number> {
  const t = text.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => ` ${[...m].map((c) => (c === "⁻" ? "−" : String("⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)))).join("")} `)
    .replace(/[₋₀₁₂₃₄₅₆₇₈₉]+/g, (m) => ` ${[...m].map((c) => (c === "₋" ? "−" : String("₀₁₂₃₄₅₆₇₈₉".indexOf(c)))).join("")} `).replace(/[−–]/g, "−").replace(/(\d) (?=\d{3}\b)/g, "$1,");
  for (const m of t.matchAll(NUM)) {
    const raw = m[1].replace(/,/g, "");
    let a = Number(raw);
    const i = m.index ?? 0;
    const before = t.slice(0, i);
    // a minus before a number: its sign ("−4", "(−2, 3)"), or a subtraction whose term is that number ("x − 4y": 4 and −4)
    const minus = /[−-]\s?$/.test(before);
    if (minus) {
      const sign = /(?:^|\s)[−-]$/.test(before) || UNARY_BEFORE.test(before.replace(/\s?[−-]\s?$/, "")); // "and −4", "(−2"
      if (!sign) out.add(a);
      a = -a;
    }
    out.add(a);
    if (m[2]) {
      const b = Number(m[2]);
      out.add(b);
      if (b) out.add(a / b);
      const mixed = /(\d+)\s+$/.exec(before);
      if (mixed && b) out.add(Number(mixed[1]) + Number(raw) / b);
    }
  }
  for (const w of t.toLowerCase().match(/[a-z]+/g) ?? []) if (w in WORDS) out.add(WORDS[w]);
  return out;
}

function addFrom(v: unknown, out: Set<number>): void {
  if (typeof v === "number") { if (Number.isFinite(v)) out.add(v); }
  else if (typeof v === "string") numbersIn(v, out);
  else if (Array.isArray(v)) for (const x of v) addFrom(x, out);
  else if (v && typeof v === "object") for (const x of Object.values(v)) addFrom(x, out);
}

/** Every number a question shows: its prompt, options, picks and figure. */
export function shownNumbers(q: Pick<Problem, "prompt" | "options" | "picks" | "figure">): Set<number> {
  const out = numbersIn(q.prompt);
  addFrom(q.options ?? [], out);
  addFrom((q.picks ?? []).map((p) => p.label), out);
  addFrom(q.figure ?? null, out);
  return out;
}

const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const has = (xs: Iterable<number>, v: number) => { for (const x of xs) if (close(x, v)) return true; return false; };

export type DerivedViolation =
  /** an operand that is not shown in the question, not an earlier step's value and not a constant */
  | "underived"
  /** an add, subtract or multiply of more than two numbers */
  | "nary";

/** What is wrong with each arithmetic step of a question under derived@1. */
export function checkDerived(q: Pick<Problem, "prompt" | "options" | "picks" | "figure"> & { steps: readonly Step[] }): { id: string; violation: DerivedViolation; step: string; operand?: number }[] {
  const shown = shownNumbers(q);
  const earlier: number[] = [];
  const out: { id: string; violation: DerivedViolation; step: string; operand?: number }[] = [];
  for (const s of q.steps) {
    if (isArithmetic(s.op)) {
      const line = `${s.op}(${s.inputs.join(", ")}) = ${String(s.value)}`;
      if ((s.op === "add" || s.op === "subtract" || s.op === "multiply") && s.inputs.length > 2) out.push({ id: s.id, violation: "nary", step: line });
      for (const x of s.inputs.map(numberOf)) {
        if (!Number.isFinite(x)) continue; // opaque: step-model@1's business
        if (has(CONSTANTS, x) || has(earlier, x) || has(shown, x)) continue;
        out.push({ id: s.id, violation: "underived", step: line, operand: x });
        break;
      }
    }
    const v = numberOf(s.value);
    if (Number.isFinite(v)) earlier.push(v);
    else if (typeof s.value === "string") for (const n of numbersIn(s.value)) earlier.push(n);
  }
  return out;
}

/** Claude's families (CLAUDE_FAMILIES in step-model-audit.ts) whose working passes derived@1 on every checked question. Add a
 *  family only when it passes. Codex's families (step-model-codex.ts) are not listed here. */
export const DERIVED_FAMILIES: readonly string[] = [
  "angmean", "atvar", "atrvvar", "avfmed", "avmiss", "faddu", "avfas", "aefword", "pct", "avpctof", "anpct",
  "akbarpct", "hcf", "aeeuc", "agediv", "adcol3", "adcolx", "aecol4", "avdiv", "anweek", "alsys", "alsysw", "alform",
  "aoconj", "pow", "asdist3", "atmag", "aeperar", "afapr", "abdiag", "abdisp", "abside", "absolid", "accal", "ad1000",
  "addur", "adm2h", "adwtcap", "aecons", "aedec", "aehund", "aepair", "afmissd", "afnim", "afriver", "agmix", "ahrhy",
  "ahtile", "aifmul", "aipack", "aipi", "ajb10", "ajcip", "ajdisc", "ajpl", "ajsi", "ajudig", "akcrypt", "akdivd",
  "akscid", "alldiv", "alrule", "altria", "amplaces", "amterm", "ancong", "anheight", "anncr", "ansecpt", "antable",
  "aoarr", "aogeoc", "aohm", "aoinex", "aoncr", "apbin", "apexlog", "apsumk", "aqking", "archain", "areccentric",
  "arerror", "arlinapp", "arlinapp2", "asangl", "asbayes", "ascpow", "aspairang", "asparl3", "asparld", "asperpd",
  "asplaned", "asplang", "atarc", "atarea", "atcv", "avmarked", "avpmiss", "aqgst", "aqrd", "aqshare", "pint", "subst",
  // 3 Dec 2026: form-aware steps (word-steps@1) and counts the working shows
  "avrsub", "acp2r", "anmod", "ahrec", "akodd", "avrem", "asadd3", "asaddp",
  // 9 Dec 2026: the construction families, derived from the start
  "cnbas", "cntri", "cnquad", "cnbis", "cnroot", "cnscl",
  // 9 Dec 2026: new reasoning families, written to derived@1 from the start
  "aacstr", "afwin", "afwhy", "airrn", "airrs", "asjust",
];

export interface DerivedCheck { id: string; checked: number; underived: number; nary: number; first: string | null; error?: string }

/** A family under derived@1: up to `n` candidates, each in every form it has (typed, multiple choice, word). */
export function checkFamilyDerived(id: string, n: number): DerivedCheck {
  const d = FAMILIES.get(id);
  const out: DerivedCheck = { id, checked: 0, underived: 0, nary: 0, first: null };
  if (!d) return { ...out, error: "no such family" };
  for (const p of spread(candidates(id), n)) {
    for (const f of ["", ":mc", ":w"]) {
      let q: Problem | null;
      try { q = problemOf(`gen:${id}:${p.join(",")}${f}`); } catch (e) { out.error ??= `${p}${f} threw: ${String(e)}`; continue; }
      if (!q) continue;
      out.checked++;
      for (const v of checkDerived(q)) {
        out[v.violation]++;
        out.first ??= `[${p}${f}] ${v.id}: ${v.step}${v.operand !== undefined ? ` (${v.operand} from nowhere)` : ""}`;
      }
    }
  }
  return out;
}
