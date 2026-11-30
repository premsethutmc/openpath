/**
 * hidden-arithmetic@1: which question families do arithmetic that recovery cannot see.
 *
 * Recovery sees a calculation only when a step exposes it: two numbers in, one number out, op multiply / divide / add /
 * subtract, and the value really is that operation of the inputs (step-check.ts `arithmeticTag`). A family that works out
 * "row 1 of A" × "columns of B" → "[−27, 3]" in one step, or writes 6x straight from 3x², does that arithmetic out of sight:
 * a sign slip inside it can never be checked on its own.
 *
 * The heuristic, per sampled question (typed form, a fixed spread of the family's candidates):
 *   known      the numbers the learner is given (the prompt) and the values of exposed steps. Numbers are compared by size
 *              (−27 in a step and "x − 27" in an answer are the same number), so restating a number is never hidden.
 *   new        a number in a step's value (not an exposed step), in any step's input, or in the answer, that is not known,
 *              not one of the step's own inputs, not 0 or 1, and not the value of an earlier step.
 *   hidden     a new number that ONE operation recovery would tag (arithmeticTag ≠ null) of two numbers already in play (the
 *              step's inputs, earlier steps, the prompt) produces, and that chance is unlikely to produce: a product or
 *              quotient that is signed or has two digits or more (product ≥ 10, dividend ≥ 10), or a sum or difference with
 *              a negative part or result, matching the number with its sign. A number that arithmetic of the numbers in play
 *              cannot make (a count, a reading, a square root, a sine) is not arithmetic and is ignored; so are plain sums
 *              of positive numbers and small facts (3 × 3) — recovery has no check for the first, and the second are too
 *              often a coincidence of small numbers.
 *   per step   a step (its id with digits folded, so r1c1 and r2c2 are one kind of step; the answer is "answer") hides
 *              arithmetic when at least half the samples it appears in (and at least two, unless it appears once) show a
 *              hidden number in it: one chance coincidence does not condemn a step, a systematic calculation does.
 * Verdict: hidden (some step hides arithmetic and no step exposes any), partly-hidden (both), exposed (only exposed
 * arithmetic), no-arithmetic (neither; or the family declares question-needs@1 `needs` with no arithmetic skill in it).
 */
import { arithmeticTag, ARITHMETIC } from "./step-check";
import { candidates, FAMILIES, problemOf } from "./families";
import { graph } from "./graph";
import type { Def, Step, Value } from "./family-kit";

export const VERSION = "hidden-arithmetic@1";
export type Verdict = "exposed" | "partly-hidden" | "hidden" | "no-arithmetic";
/** One question as the detector reads it. */
export interface Sample { prompt: string; steps: Pick<Step, "id" | "op" | "inputs" | "value">[]; answer: Value }
export interface Derivation { n: number; how: string; tag: string }
export interface FamilyReport {
  id: string;
  competency: string;
  /** the class the competency starts in (graph gradeRange[0]); null if the graph does not know it */
  grade: number | null;
  verdict: Verdict;
  /** a negative number occurs in the questions sampled (in the prompt, or a number in a step) */
  signed: boolean;
  /** a number of two digits or more occurs in a hidden calculation */
  multiDigit: boolean;
  /** the hidden calculations need signed arithmetic (integer multiply / integer add) */
  signedHidden: boolean;
  /** kinds of step (digits folded) that hide arithmetic */
  hiddenSteps: string[];
  /** steps that expose arithmetic, per sample (mean) */
  exposedSteps: number;
  /** the arithmetic skills the hidden calculations would be tagged with */
  skills: string[];
  samples: number;
  /** one hidden step, written out with the calculation it hides */
  example: string | null;
  note?: string;
}

const SAMPLES = 8;
const RESULT: Record<string, (a: number, b: number) => number> = { multiply: (a, b) => a * b, divide: (a, b) => a / b, add: (a, b) => a + b, subtract: (a, b) => a - b };
const SYM: Record<string, string> = { multiply: "×", divide: "÷", add: "+", subtract: "−" };
const OPS = Object.keys(RESULT);
const r9 = (x: number) => Math.round(x * 1e9) / 1e9;
const w = (x: number) => (x < 0 ? `(−${-x})` : String(x));

/** The numbers written in a value: a number, a list, or text ("[−27, 3]"; in "3x − 5" the term is −5: every minus written
 * before digits is read as the sign of what follows). Digits inside a word (x1) or after a decimal point are not read. */
export function numbersIn(v: unknown): number[] {
  if (typeof v === "number") return Number.isFinite(v) ? [v] : [];
  if (Array.isArray(v)) return v.flatMap(numbersIn);
  if (typeof v !== "string") return [];
  const out: number[] = [];
  const re = /([−-]\s?)?(\d+(?:\.\d+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(v))) {
    if (!m[1] && /[A-Za-z_.^]/.test(v[m.index - 1] ?? "")) continue;
    out.push((m[1] ? -1 : 1) * Number(m[2]));
  }
  return out;
}
const isExposed = (s: Pick<Step, "op" | "inputs" | "value">) => {
  if (s.inputs.length !== 2 || !s.inputs.every((x) => typeof x === "number" && Number.isFinite(x)) || typeof s.value !== "number") return false;
  const f = RESULT[s.op];
  return !!f && Math.abs(f(s.inputs[0] as number, s.inputs[1] as number) - s.value) <= 1e-9;
};
const nontrivial = (op: string, a: number, b: number, v: number) =>
  op === "multiply" ? Math.abs(a) >= 2 && Math.abs(b) >= 2
  : op === "divide" ? Math.abs(b) >= 2 && a !== 0 && Number.isInteger(v)
  : a !== 0 && b !== 0 && Math.abs(v) !== Math.abs(a) && Math.abs(v) !== Math.abs(b);
/**
 * One operation of two numbers in play that makes x and that recovery would tag, and is unlikely by chance: a product or
 * quotient matching x in size (a sign may be written apart from it) that is signed or has two digits or more (product ≥ 10,
 * dividend ≥ 10); a sum or difference matching x with its sign, with a negative part or result. Multiplication first.
 */
function oneOp(x: number, xs: number[]): Derivation | null {
  const n = r9(Math.abs(x));
  if (n < 2) return null;
  // first a calculation that makes the number with its own sign, then a product or quotient that makes its size
  for (const exact of [true, false])
  for (const op of OPS)
    for (const a of xs)
      for (const b of xs) {
        const v = r9(RESULT[op](a, b));
        if (!Number.isFinite(v) || !nontrivial(op, a, b, v)) continue;
        const signed = a < 0 || b < 0 || v < 0;
        if (exact && Math.abs(v - r9(x)) > 1e-9) continue;
        if (op === "multiply" || op === "divide") {
          if (Math.abs(Math.abs(v) - n) > 1e-9) continue;
          if (!signed && !(op === "multiply" ? n >= 10 : Math.abs(a) >= 10)) continue;
        } else if (Math.abs(v - r9(x)) > 1e-9 || !signed) continue;
        const tag = arithmeticTag({ op, inputs: [a, b], value: v });
        if (tag) return { n, how: `${w(a)} ${SYM[op]} ${w(b)} = ${w(v)}`, tag };
      }
  return null;
}
const fold = (id: string) => id.replace(/\d+/g, "#");
const cap = (xs: number[], k = 40) => [...new Set(xs.map(r9))].slice(0, k);

/** The hidden calculations in one question, by kind of step; and how many steps expose arithmetic. */
export function scan(q: Sample): { exposed: number; hidden: Map<string, { d: Derivation; step: string }> } {
  const given = numbersIn(q.prompt);
  const exposedVals = q.steps.filter(isExposed).map((s) => s.value as number);
  const allVals = q.steps.flatMap((s) => numbersIn(s.value));
  const size = (xs: number[]) => new Set(xs.map((x) => r9(Math.abs(x))));
  const known = size([...given, ...exposedVals, 0, 1]);
  const hidden = new Map<string, { d: Derivation; step: string }>();
  const say = (s: Pick<Step, "id" | "op" | "inputs" | "value">) => `${s.id}: ${s.op}(${s.inputs.map((x) => (typeof x === "number" ? w(x) : JSON.stringify(x))).join(", ")}) → ${typeof s.value === "string" ? JSON.stringify(s.value) : JSON.stringify(s.value)}`;
  const earlier: number[] = [];
  q.steps.forEach((s) => {
    const own = s.inputs.flatMap(numbersIn);
    const inPlay = cap([...own, ...earlier, ...given]);
    // a number a step is given that no step produced and the prompt does not show
    const allKnown = size([...given, ...allVals, 0, 1]);
    for (const x of own) {
      if (allKnown.has(r9(Math.abs(x))) || hidden.has(fold(s.id))) continue;
      const d = oneOp(x, cap([...earlier, ...given]));
      if (d) hidden.set(fold(s.id), { d, step: say(s) });
    }
    if (!isExposed(s)) {
      const ownSize = size(own), before = size(earlier);
      for (const x of numbersIn(s.value)) {
        const n = r9(Math.abs(x));
        if (known.has(n) || ownSize.has(n) || before.has(n) || hidden.has(fold(s.id))) continue;
        // the step's own numbers explain it first (−6 + (−3) for "move(−6, −3) → −9"), then everything in play
        const d = oneOp(x, cap(own)) ?? oneOp(x, inPlay);
        if (d) hidden.set(fold(s.id), { d, step: say(s) });
      }
    }
    earlier.push(...numbersIn(s.value), ...own);
  });
  const ans = numbersIn(q.answer);
  const allIn = size([...given, ...allVals, ...earlier, 0, 1]);
  for (const x of ans) {
    if (allIn.has(r9(Math.abs(x))) || hidden.has("answer")) continue;
    const d = oneOp(x, cap([...earlier, ...given]));
    if (d) hidden.set("answer", { d, step: `answer → ${JSON.stringify(q.answer)}` });
  }
  return { exposed: q.steps.filter(isExposed).length, hidden };
}

const MULTI = (d: Derivation) => /\d{2,}/.test(d.how);
const NEEDS_FREE = (def: Def) => !!def.needs && !def.needs.some((c) => ARITHMETIC.has(c) || /^MATH\.number\.(integer|multi|long|multiplication)/.test(c));
const gradeOf = (c: string) => { try { return graph.get(c).gradeRange[0]; } catch { return null; } };

/** The verdict on a family from its sampled questions. */
export function judge(def: Pick<Def, "id" | "competency" | "needs">, qs: Sample[]): FamilyReport {
  const base = { id: def.id, competency: def.competency, grade: gradeOf(def.competency), samples: qs.length };
  const scans = qs.map(scan);
  const signed = qs.some((q) => /(?:^|[(\[{,=:;]|\s)[−-]\d/.test(q.prompt) || q.steps.some((s) => [...s.inputs, s.value].flat().some((x) => typeof x === "number" && x < 0)));
  if (def.needs && NEEDS_FREE(def as Def))
    return { ...base, verdict: "no-arithmetic", signed, multiDigit: false, signedHidden: false, hiddenSteps: [], exposedSteps: 0, skills: [], example: null, note: "declares question-needs@1 with no arithmetic" };
  const seen = new Map<string, number>(), hit = new Map<string, { d: Derivation; step: string }[]>();
  qs.forEach((q, i) => {
    const kinds = new Set([...q.steps.map((s) => fold(s.id)), "answer"]);
    for (const k of kinds) seen.set(k, (seen.get(k) ?? 0) + 1);
    for (const [k, v] of scans[i].hidden) hit.set(k, [...(hit.get(k) ?? []), v]);
  });
  const steps = [...hit].filter(([k, v]) => v.length * 2 >= (seen.get(k) ?? 1) && (v.length >= 2 || (seen.get(k) ?? 1) === 1)).map(([k]) => k);
  const ds = steps.flatMap((k) => hit.get(k)!);
  const exposed = scans.reduce((n, s) => n + s.exposed, 0) / Math.max(1, scans.length);
  const verdict: Verdict = steps.length ? (exposed > 0 ? "partly-hidden" : "hidden") : exposed > 0 ? "exposed" : "no-arithmetic";
  const skills = [...new Set(ds.map((x) => x.d.tag))].sort();
  const ex = steps.length ? hit.get(steps[0])![0] : null;
  return {
    ...base, verdict, signed,
    multiDigit: ds.some((x) => MULTI(x.d)),
    signedHidden: skills.some((t) => /integer-(multiply|add)$/.test(t)),
    hiddenSteps: steps.sort(), exposedSteps: Math.round(exposed * 10) / 10, skills,
    example: ex ? `${ex.step} — hides ${ex.d.how}` : null,
  };
}

/** A fixed spread of a family's candidates, built as typed questions (the same every run). */
export function samplesOf(fam: string, k = SAMPLES): Sample[] {
  const cs = candidates(fam);
  const out: Sample[] = [];
  const tried = new Set<number>();
  for (let i = 0; out.length < k && i < k * 3 && tried.size < cs.length; i++) {
    let j = Math.floor(((i % k) + 0.5 + Math.floor(i / k) * 0.37) * cs.length / k) % Math.max(1, cs.length);
    while (tried.has(j) && tried.size < cs.length) j = (j + 1) % cs.length;
    tried.add(j);
    const pr = problemOf(`gen:${fam}:${cs[j].join(",")}`);
    if (!pr) continue;
    const answer = pr.type === "choice" && pr.options ? pr.options["ABCD".indexOf(pr.answer)] ?? pr.answer : pr.answer;
    out.push({ prompt: pr.prompt, steps: pr.steps, answer });
  }
  return out;
}
/** A family's report (registered families). */
export const auditFamily = (fam: string, k = SAMPLES): FamilyReport => judge(FAMILIES.get(fam)!, samplesOf(fam, k));
/** A Def that is not registered (tests): its own solve and prompt on the given parameters. */
export const auditDef = (def: Def, params: number[][]): FamilyReport =>
  judge(def, params.map((p) => { const s = def.solve(p); return { prompt: def.prompt(p), steps: s.steps, answer: s.answer }; }));
/** Every registered family. */
export function auditAll(k = SAMPLES): FamilyReport[] {
  return [...FAMILIES.keys()].map((f) => {
    try { return auditFamily(f, k); } catch (e) {
      const d = FAMILIES.get(f)!;
      return { id: f, competency: d.competency, grade: gradeOf(d.competency), verdict: "no-arithmetic" as Verdict, signed: false, multiDigit: false, signedHidden: false, hiddenSteps: [], exposedSteps: 0, skills: [], samples: 0, example: null, note: `could not be sampled: ${String((e as Error).message).slice(0, 120)}` };
    }
  });
}
/** The ratchet file: families that hide arithmetic today. */
export interface Baseline { version: string; samples: number; counts: Record<Verdict, number>; families: Record<string, { verdict: Verdict; hiddenSteps: number }> }
export function baselineOf(rs: FamilyReport[]): Baseline {
  const counts = { exposed: 0, "partly-hidden": 0, hidden: 0, "no-arithmetic": 0 } as Record<Verdict, number>;
  for (const r of rs) counts[r.verdict]++;
  const families: Baseline["families"] = {};
  for (const r of [...rs].sort((a, b) => a.id.localeCompare(b.id))) if (r.verdict === "hidden" || r.verdict === "partly-hidden") families[r.id] = { verdict: r.verdict, hiddenSteps: r.hiddenSteps.length };
  return { version: VERSION, samples: SAMPLES, counts, families };
}
export const hides = (r: FamilyReport) => r.verdict === "hidden" || r.verdict === "partly-hidden";
