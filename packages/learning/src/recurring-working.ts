/**
 * recurring-working@1: the complete written working for turning a recurring decimal into a fraction (family amrec), as
 * structured steps, and an exact check of those steps that does not trust the text.
 *
 * Each step is data (which multiple of x, which decimal, which numbers), and its line on screen is written from that data.
 * `checkWorking` recomputes every step with exact rational arithmetic (BigInt) from the question's own decimal, and reads the
 * decimal tails by long division, so a wrong multiplier, tails that do not line up, a wrong subtraction or simplification, a
 * missing step, or a line that is not what was checked are all found. The repeating block keeps its width, leading zeros
 * included (2.050505… has the block "05", width 2).
 *
 * Used by fam/b13.ts (amrec teach.working), library.ts (the lesson screens) and teaching-contract.ts (lessonBlocks, which
 * shows a checked working as the section's worked solution and never lets withoutRepetition drop one of its steps).
 */

import { specProblems } from "./recurring-working-spec";

// ---------------------------------------------------------------- exact rationals
type Rat = readonly [bigint, bigint];
const absB = (a: bigint) => (a < 0n ? -a : a);
const gcdB = (a: bigint, b: bigint): bigint => { a = absB(a); b = absB(b); while (b) [a, b] = [b, a % b]; return a; };
const rat = (n: bigint, d: bigint = 1n): Rat => { if (d === 0n) throw new Error("zero denominator"); const g = gcdB(n, d) || 1n; const s = d < 0n ? -1n : 1n; return [(s * n) / g, (s * d) / g]; };
const add = (a: Rat, b: Rat) => rat(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const sub = (a: Rat, b: Rat) => rat(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const mul = (a: Rat, k: bigint) => rat(a[0] * k, a[1]);
const eq = (a: Rat, b: Rat) => a[0] === b[0] && a[1] === b[1];
const floorR = (a: Rat) => (a[0] >= 0n ? a[0] / a[1] : -((-a[0] + a[1] - 1n) / a[1]));
const frac = (a: Rat) => sub(a, [floorR(a), 1n]);
const pow10 = (k: number) => 10n ** BigInt(k);

/** A recurring decimal: whole . pre (block)(block)… — `pre` digits do not repeat, `block` repeats (its width is block.length). */
export interface RecDecimal { whole: number; pre: string; block: string }
export const recValue = (d: RecDecimal): Rat => {
  const L = d.pre.length, w = d.block.length, P = BigInt(d.pre || "0"), B = BigInt(d.block);
  return add([BigInt(d.whole), 1n], rat(P * (pow10(w) - 1n) + B, pow10(L) * (pow10(w) - 1n)));
};
/** The digits of a ≥ 0 rational by long division: its whole part and `n` digits after the point. */
function longDivision(r: Rat, n: number): { whole: bigint; digits: string } {
  let rem = r[0] % r[1], digits = "";
  for (let i = 0; i < n; i++) { rem *= 10n; digits += String(rem / r[1]); rem %= r[1]; }
  return { whole: r[0] / r[1], digits };
}
/** How a multiple of the decimal is written: its whole part, then the digits up to three repeats of the block, then "…". */
function written(r: Rat, d: RecDecimal, shift: number): string {
  const n = Math.max(0, d.pre.length - shift) + 3 * d.block.length;
  const { whole, digits } = longDivision(r, n);
  return `${whole}.${digits}…`;
}
const fracText = (r: Rat) => (r[1] === 1n ? String(r[0]) : `${r[0]}/${r[1]}`);
/** The prime factors of n (n ≥ 2), as "5 × 7 × 7". */
function factorText(n: bigint): string { const f: bigint[] = []; for (let p = 2n; p * p <= n; p++) while (n % p === 0n) { f.push(p); n /= p; } if (n > 1n) f.push(n); return f.join(" × "); }

// ---------------------------------------------------------------- steps
export type WorkingStep =
  /** "Let x = 2.474747…" */
  | { kind: "let"; v: string; of: RecDecimal }
  /** "100x = 247.474747…": the multiplier is 10 to the power (digits before the repeat + block width), or 10^(digits before the repeat) */
  | { kind: "scale"; v: string; by: number; of: RecDecimal }
  /** "100x − x = 247.474747… − 2.474747…": the two tails are the same, so they cancel */
  | { kind: "subtract"; v: string; hi: number; lo: number; of: RecDecimal }
  /** "99x = 247 − 2 = 245" */
  | { kind: "collect"; v: string; hi: number; lo: number; of: RecDecimal }
  /** "x = 245/99" (and "= 79/33" when it simplifies) */
  | { kind: "divide"; v: string; hi: number; lo: number; of: RecDecimal; keep?: true }
  /** "245 = 5 × 7 × 7 and 99 = 3 × 3 × 11 share no factor" or "237 and 99 share the factor 3" */
  | { kind: "lowest"; of: RecDecimal }
  /** "10x = 24.747474…: its tail 0.747474… is not 0.474747…, so 10x − x = 22.272727… still goes on" */
  | { kind: "misalign"; v: string; by: number; of: RecDecimal }
  /** "2 + 39/99 = 198/99 + 39/99 = (198 + 39)/99 = 237/99" */
  | { kind: "join"; of: RecDecimal }
  /** "2.46 = 246/100 = 123/50, but that is the decimal that stops at 2.46" */
  | { kind: "truncate"; of: RecDecimal }
  /** "39/100 = 0.39 stops; 0.393939… goes on, so 39/100 is too small" */
  | { kind: "over-power"; of: RecDecimal }
  /** "39/99 alone is 0.393939…, not 2.393939…: the whole number 2 must be added" */
  | { kind: "whole-needed"; of: RecDecimal }
  /** "2.464646… − 2.46 = 0.004646… = 23/4950, more than 0" */
  | { kind: "compare"; of: RecDecimal };

const tailOf = (d: RecDecimal): RecDecimal => ({ whole: 0, pre: d.pre, block: d.block });
const multipliers = (d: RecDecimal) => ({ hi: d.pre.length + d.block.length, lo: d.pre.length });
const coef = (v: string, k: number) => (k === 0 ? v : `${10 ** k}${v}`);

/** The line a step writes on screen, from its data only. */
export function stepLine(s: WorkingStep): string {
  const x = recValue(s.of);
  switch (s.kind) {
    case "let": return `Let ${s.v} = ${written(x, s.of, 0)}`;
    case "scale": return `${coef(s.v, s.by)} = ${written(mul(x, pow10(s.by)), s.of, s.by)}`;
    case "subtract": return `${coef(s.v, s.hi)} − ${coef(s.v, s.lo)} = ${written(mul(x, pow10(s.hi)), s.of, s.hi)} − ${written(mul(x, pow10(s.lo)), s.of, s.lo)}`;
    case "collect": { const a = floorR(mul(x, pow10(s.hi))), b = floorR(mul(x, pow10(s.lo))); return `${10 ** s.hi - 10 ** s.lo}${s.v} = ${a} − ${b} = ${a - b}`; }
    case "divide": { const a = floorR(mul(x, pow10(s.hi))) - floorR(mul(x, pow10(s.lo))), D = BigInt(10 ** s.hi - 10 ** s.lo), r = rat(a, D); return `${s.v} = ${a}/${D}${r[1] === D || s.keep ? "" : ` = ${fracText(r)}`}`; }
    case "lowest": {
      const { hi, lo } = multipliers(s.of), a = floorR(mul(x, pow10(hi))) - floorR(mul(x, pow10(lo))), D = BigInt(10 ** hi - 10 ** lo), g = gcdB(a, D);
      return g === 1n ? `${a} = ${factorText(a)} and ${D} = ${factorText(D)} share no factor, so ${a}/${D} is in lowest terms` : `${a} and ${D} share the factor ${g}: ${a} ÷ ${g} = ${a / g} and ${D} ÷ ${g} = ${D / g}, so ${a}/${D} = ${fracText(rat(a, D))}`;
    }
    case "misalign": {
      const y = mul(x, pow10(s.by)), diff = sub(y, x);
      return `${coef(s.v, s.by)} = ${written(y, s.of, s.by)}: its tail 0.${longDivision(frac(y), 3 * s.of.block.length).digits}… is not the tail 0.${longDivision(frac(x), 3 * s.of.block.length).digits}… of ${s.v}, so ${coef(s.v, s.by)} − ${s.v} = ${written(diff, s.of, s.by)} still goes on for ever`;
    }
    case "join": {
      const t = recValue(tailOf(s.of)), W = BigInt(s.of.whole), D = t[1] === 1n ? 1n : BigInt(10 ** multipliers(s.of).hi - 10 ** multipliers(s.of).lo), N = t[0] * (D / t[1]);
      return `${W} + ${N}/${D} = ${W * D}/${D} + ${N}/${D} = (${W * D} + ${N})/${D} = ${W * D + N}/${D}`;
    }
    case "truncate": {
      const shown = `${s.of.whole}.${s.of.pre}${s.of.block}`, digits = s.of.pre.length + s.of.block.length, r = rat(BigInt(shown.replace(".", "")), pow10(digits));
      return `${shown} = ${shown.replace(".", "").replace(/^0+(?=\d)/, "")}/${pow10(digits)}${r[1] === pow10(digits) ? "" : ` = ${fracText(r)}`}, but that is the decimal that stops at ${shown}`;
    }
    case "over-power": {
      const t = tailOf(s.of), digits = t.pre.length + t.block.length, cut = `0.${t.pre}${t.block}`;
      return `${BigInt(t.pre + t.block)}/${pow10(digits)} = ${cut} stops there; ${written(recValue(t), t, 0)} goes on, so ${BigInt(t.pre + t.block)}/${pow10(digits)} is too small`;
    }
    case "whole-needed": {
      const { hi, lo } = multipliers(s.of), t = recValue(tailOf(s.of)), D = BigInt(10 ** hi - 10 ** lo);
      return `${t[0] * (D / t[1])}/${D} alone is ${written(t, tailOf(s.of), 0)}, not ${written(x, s.of, 0)}: the whole number ${s.of.whole} must be added`;
    }
    case "compare": {
      const shown = `${s.of.whole}.${s.of.pre}${s.of.block}`, digits = s.of.pre.length + s.of.block.length, cut = rat(BigInt(shown.replace(".", "")), pow10(digits)), d = sub(x, cut);
      const L = (x[1] * cut[1]) / gcdB(x[1], cut[1]);
      return `${fracText(x)} − ${fracText(cut)} = ${x[0] * (L / x[1])}/${L} − ${cut[0] * (L / cut[1])}/${L} = (${x[0] * (L / x[1])} − ${cut[0] * (L / cut[1])})/${L} = ${fracText(d)}, which is more than 0: ${written(x, s.of, 0)} is larger than ${shown} by ${written(d, s.of, -digits)}`;
    }
  }
}
/** The reason a step gives (shown under it; part of what an educator reviews). */
export function stepWhy(s: WorkingStep): string {
  const w = s.of.block.length, k = s.kind === "scale" ? s.by : 0;
  switch (s.kind) {
    case "let": return `Call the number ${s.v}. The block ${s.of.block} repeats for ever.`;
    case "scale": return k === s.of.pre.length ? `Multiply by ${10 ** k} to move the digits that do not repeat in front of the point.` : `The block ${s.of.block} has ${w} digit${w === 1 ? "" : "s"}, so multiply by ${10 ** k}: the point moves ${k} place${k === 1 ? "" : "s"}${s.of.pre ? "" : " and one whole block jumps in front of it"}.`;
    case "subtract": return `Line the two numbers up: after the point both tails are the same, block under block, so subtracting removes the endless tail.`;
    case "collect": return `${coef(s.v, s.hi)} − ${coef(s.v, s.lo)} is ${10 ** s.hi - 10 ** s.lo}${s.v}, and only the whole numbers are left on the right.`;
    case "divide": return `Divide both sides by ${10 ** s.hi - 10 ** s.lo}.`;
    case "lowest": { const { hi, lo } = multipliers(s.of), x = recValue(s.of), a = floorR(mul(x, pow10(hi))) - floorR(mul(x, pow10(lo))); return gcdB(a, BigInt(10 ** hi - 10 ** lo)) === 1n ? `A fraction is in lowest terms when the top and bottom share no factor.` : `Not every answer is already in lowest terms: when the top and bottom share a factor, divide both by it.`; }
    case "misalign": return `Multiplying by ${10 ** s.by} moves the point only ${s.by} place${s.by === 1 ? "" : "s"}, which is not a whole block of ${w}: the tails do not line up and nothing cancels.`;
    case "join": return `The whole number is a fraction over the same denominator, so the two parts add.`;
    case "truncate": return `Cutting the decimal off gives a different number: it stops, but the recurring one goes on for ever.`;
    case "over-power": return `A denominator of ${10 ** w} gives a decimal that stops; a repeating block of ${w} digit${w === 1 ? "" : "s"} needs ${"9".repeat(w)}.`;
    case "whole-needed": return `The fraction for the repeating part is less than 1, so the whole number has to be added on.`;
    case "compare": return `The recurring number keeps adding digits after the point, so it is bigger than the number that stops.`;
  }
}

// ---------------------------------------------------------------- the lessons' working
/** Which way of teaching the working is for (each needs its own steps; see REQUIRED). */
export type WorkingLesson = "worked_steps" | "nines" | "spot_the_mistake";
export interface WorkingScreen { title: string; text: string[]; steps: WorkingStep[] }

/** The decimal of an amrec question: [f, n, x] (see fam/b13.ts). */
export function amrecDecimal([f, n, x]: readonly number[]): RecDecimal {
  if (f === 0) return { whole: n, pre: "", block: String(x) };
  if (f === 1) return { whole: n, pre: "", block: String(x).padStart(2, "0") };
  return { whole: 0, pre: String(n), block: String(x) };
}
/** The core derivation: let x, the scaled equation(s), the aligned subtraction, the whole numbers, the division. */
function derivation(d: RecDecimal, v = "x", keep = false): WorkingStep[] {
  const { hi, lo } = multipliers(d);
  return [{ kind: "let", v, of: d }, ...(lo > 0 ? [{ kind: "scale", v, by: lo, of: d } as WorkingStep] : []), { kind: "scale", v, by: hi, of: d }, { kind: "subtract", v, hi, lo, of: d }, { kind: "collect", v, hi, lo, of: d }, { kind: "divide", v, hi, lo, of: d, ...(keep ? { keep: true as const } : {}) }];
}
/** A nearby decimal of the same kind whose fraction simplifies (for the step-by-step lesson's contrast), or null. It is never
 *  one of the decimals in `avoid` (the lesson's own practice and check questions, so the contrast never gives one away). */
function reducibleNear(d: RecDecimal, avoid: (c: RecDecimal) => boolean): RecDecimal | null {
  const w = d.block.length, top = 10 ** w - 1;
  for (let b = 1; b < top; b++) {
    const c = { ...d, block: String(b).padStart(w, "0") };
    if (c.block === d.block || new Set(c.block).size === 1 || avoid(c)) continue;
    const { hi, lo } = multipliers(c), x = recValue(c), a = floorR(mul(x, pow10(hi))) - floorR(mul(x, pow10(lo)));
    if (gcdB(a, BigInt(10 ** hi - 10 ** lo)) > 1n) return c;
  }
  return null;
}

/** The working each lesson shows, screen by screen. Only two-digit blocks with no digit before the repeat get the 99 lessons. */
export function lessonWorking(p: readonly number[], lesson: WorkingLesson, avoid: readonly (readonly number[])[] = []): WorkingScreen[] | null {
  const d = amrecDecimal(p);
  if (d.pre || d.block.length !== 2) return null;
  if (lesson === "worked_steps") {
    const taken = avoid.map(amrecDecimal);
    const near = reducibleNear(d, (c) => taken.some((t) => t.whole === c.whole && t.pre === c.pre && t.block === c.block));
    return [
      { title: "Every step", text: ["Call the number x. Multiply it so that one whole repeating block moves in front of the point, then subtract x: the endless tails cancel and only whole numbers are left."], steps: [...derivation(d), { kind: "lowest", of: d }] },
      { title: "Why 100, and not 10", text: ["A block of 2 digits needs 100: the point moves 2 places, so the tails line up block under block. Multiplying by 10 moves it only 1 place."], steps: [{ kind: "misalign", v: "x", by: 1, of: d }, ...(near ? [...derivation(near, "y"), { kind: "lowest", of: near } as WorkingStep] : [])] },
    ];
  }
  if (lesson === "nines") {
    const t = tailOf(d);
    return [
      { title: "Multiply and subtract", text: ["Start with the method that always works: call the number x. Here the repeating block has 2 digits, so multiply by 100, then subtract."], steps: derivation(d) },
      { title: "Why the denominator is 99", text: ["The same multiply-and-subtract on the repeating part alone shows where 99 comes from. Then the whole number is added back."], steps: [...derivation(t, "y", true), { kind: "join", of: d }, { kind: "over-power", of: d }, ...(d.whole ? [{ kind: "whole-needed", of: d } as WorkingStep] : [])] },
    ];
  }
  const t = tailOf(d);
  return [
    { title: "A common wrong answer", text: [], steps: [{ kind: "truncate", of: d }] },
    { title: "The right working", text: ["Work out the repeating part with multiply-and-subtract, then add the whole number."], steps: [...derivation(t, "y", true), { kind: "join", of: d }, { kind: "compare", of: d }] },
  ];
}
/** The steps a lesson must show (in this order across its screens); a lesson missing any of them is incomplete. */
export const REQUIRED: Record<WorkingLesson, WorkingStep["kind"][]> = {
  worked_steps: ["let", "scale", "subtract", "collect", "divide", "lowest", "misalign"],
  nines: ["let", "scale", "subtract", "collect", "divide", "join", "over-power", "whole-needed"],
  spot_the_mistake: ["truncate", "subtract", "collect", "join", "compare"],
};

// ---------------------------------------------------------------- the check
/**
 * Every problem with a lesson's working, from the question's own parameters and its checked answer. Exact arithmetic
 * throughout; the text on screen must be exactly the lines written from the checked steps.
 * `shown`: the lines actually on each screen (the screen's math after its question line), in the same screen order.
 */
export function checkWorking(p: readonly number[], answer: string, lesson: WorkingLesson, screens: WorkingScreen[], shown?: string[][], avoid: readonly (readonly number[])[] = []): string[] {
  // the working is exactly the independently specified one (recurring-working-spec.ts), step for step, then checked exactly
  const problems: string[] = specProblems(p, lesson, screens as unknown as { steps: Record<string, unknown>[] }[], avoid);
  const d = amrecDecimal(p);
  const m = /^(\d+)\/(\d+)$/.exec(answer) ?? /^(\d+)$/.exec(answer);
  if (!m) return [`answer ${answer} is not a fraction`];
  const checked = rat(BigInt(m[1]), BigInt(m[2] ?? "1"));
  // the question's own decimal is the checked answer (long division of the answer reproduces the digits)
  if (!eq(recValue(d), checked)) problems.push("the decimal is not the checked answer");
  const same = (a: RecDecimal, b: RecDecimal) => a.whole === b.whole && a.pre === b.pre && a.block === b.block;
  const tail = tailOf(d);
  const ok = (o: RecDecimal) => same(o, d) || same(o, tail) || (lesson === "worked_steps" && o.pre === d.pre && o.whole === d.whole && o.block.length === d.block.length);
  const steps = screens.flatMap((s) => s.steps);
  for (const s of steps) {
    if (!ok(s.of)) problems.push(`${s.kind}: about another decimal (${s.of.whole}.${s.of.pre}(${s.of.block}))`);
    const x = recValue(s.of), { hi, lo } = multipliers(s.of);
    if (!/^[0-9]+$/.test(s.of.block) || !/^[0-9]*$/.test(s.of.pre)) problems.push(`${s.kind}: digits are not digits`);
    switch (s.kind) {
      case "scale": if (s.by !== hi && s.by !== lo) problems.push(`scale: multiplier ${10 ** s.by} does not move a whole block (needs ${10 ** hi}${lo ? ` or ${10 ** lo}` : ""})`); break;
      case "subtract": case "collect": case "divide":
        // only the multiples that move whole blocks past the point are used: 10^(digits before the repeat + block width)
        // and 10^(digits before the repeat). 10000y − y for a two-digit block also cancels, but it is not the 100y written
        // above and would give 9999y, not 99y.
        if (s.hi !== hi || s.lo !== lo) problems.push(`${s.kind}: uses ${10 ** s.hi}${s.v} − ${s.lo ? 10 ** s.lo : ""}${s.v}, not ${10 ** hi}${s.v} − ${lo ? 10 ** lo : ""}${s.v}`);
        if (!eq(frac(mul(x, pow10(s.hi))), frac(mul(x, pow10(s.lo))))) problems.push(`${s.kind}: the tails of ${10 ** s.hi}${s.v} and ${s.lo ? 10 ** s.lo : ""}${s.v} differ, so they do not cancel`);
        if (s.kind !== "subtract") {
          const a = floorR(mul(x, pow10(s.hi))) - floorR(mul(x, pow10(s.lo))), D = BigInt(10 ** s.hi - 10 ** s.lo);
          if (!eq(rat(a, D), x)) problems.push(`${s.kind}: ${a}/${D} is not the decimal`);
        }
        break;
      case "misalign": if (eq(frac(mul(x, pow10(s.by))), frac(x))) problems.push("misalign: the tails do line up"); break;
      case "join": if (!eq(add([BigInt(s.of.whole), 1n], recValue(tailOf(s.of))), x)) problems.push("join: the parts do not add up to the decimal"); break;
      case "compare": { const digits = s.of.pre.length + s.of.block.length; if (!(sub(x, rat(BigInt(`${s.of.whole}${s.of.pre}${s.of.block}`), pow10(digits)))[0] > 0n)) problems.push("compare: the recurring number is not larger"); break; }
      default: break;
    }
  }
  // the scaled equation comes before the subtraction it is used in, and x is defined first
  const kinds = steps.map((s) => s.kind);
  for (const k of REQUIRED[lesson]) if (!kinds.includes(k)) problems.push(`missing step: ${k}`);
  const first = (k: WorkingStep["kind"]) => kinds.indexOf(k);
  if (first("subtract") >= 0 && (first("let") < 0 || first("let") > first("subtract") || first("scale") < 0 || first("scale") > first("subtract"))) problems.push("the subtraction comes before x and the scaled equation are written");
  // each letter stands for the decimal its latest "Let" gave it: a step on y is about that decimal and no other (Codex review
  // 2bb428e: "100y − y = 247.474747… − 2.474747…" written after "Let y = 2.030303…" is false, though each number is true of x)
  const named = new Map<string, RecDecimal>();
  steps.forEach((s, i) => {
    if (!("v" in s)) return;
    if (s.kind === "let") { named.set(s.v, s.of); return; }
    const meant = named.get(s.v);
    if (!meant) problems.push(`step ${i + 1} (${s.kind}) uses ${s.v} before ${s.v} is defined`);
    else if (!same(meant, s.of)) problems.push(`step ${i + 1} (${s.kind}) says ${s.v} is ${s.of.whole}.${s.of.pre}(${s.of.block}), but ${s.v} = ${meant.whole}.${meant.pre}(${meant.block})`);
  });
  // a working shows each step of a decimal once: a second scaled equation, subtraction, collection or division for the same
  // letter and decimal is a repeat at best and a false line at worst
  const seen = new Set<string>();
  steps.forEach((s, i) => {
    if (!("v" in s) || s.kind === "let") return;
    const key = `${s.v}|${s.kind}|${"by" in s ? s.by : ""}|${s.of.whole}.${s.of.pre}(${s.of.block})`;
    if (seen.has(key)) problems.push(`step ${i + 1} (${s.kind}) repeats an earlier step for ${s.v}`);
    seen.add(key);
  });
  // every decimal that is worked (each "Let …") is worked in full and in order: the scaled equation(s), the subtraction,
  // the whole numbers and the division, for that same decimal and letter (a contrast or the repeating part alone too)
  steps.forEach((s, i) => {
    if (s.kind !== "let") return;
    const { hi, lo } = multipliers(s.of), rest = steps.slice(i + 1);
    const chain: [WorkingStep["kind"], (t: WorkingStep) => boolean][] = [
      ...(lo > 0 ? [["scale", (t: WorkingStep) => t.kind === "scale" && t.by === lo] as [WorkingStep["kind"], (t: WorkingStep) => boolean]] : []),
      ["scale", (t) => t.kind === "scale" && t.by === hi], ["subtract", (t) => t.kind === "subtract" && t.hi === hi && t.lo === lo], ["collect", (t) => t.kind === "collect" && t.hi === hi && t.lo === lo], ["divide", (t) => t.kind === "divide" && t.hi === hi && t.lo === lo]];
    let at = 0;
    for (const [k, fits] of chain) {
      const j = rest.findIndex((t, n) => n >= at && "v" in t && t.v === s.v && same(t.of, s.of) && fits(t));
      if (j < 0) { problems.push(`${s.v} = ${s.of.whole}.${s.of.pre}(${s.of.block}) is not worked in full: no ${k}`); break; }
      at = j + 1;
    }
  });
  // the main decimal's own derivation reaches the checked answer
  const main = steps.filter((s) => same(s.of, d));
  const div = main.find((s) => s.kind === "divide") as Extract<WorkingStep, { kind: "divide" }> | undefined;
  const joined = main.find((s) => s.kind === "join");
  if (!div && !joined) problems.push("the working never reaches the answer");
  if (div) { const a = floorR(mul(recValue(d), pow10(div.hi))) - floorR(mul(recValue(d), pow10(div.lo))); if (!eq(rat(a, BigInt(10 ** div.hi - 10 ** div.lo)), checked)) problems.push("the division does not give the checked answer"); }
  // what is on screen is exactly what was checked, line for line (no blank line standing in for a step)
  if (shown) {
    if (shown.length !== screens.length) problems.push(`shown on ${shown.length} screens, checked ${screens.length}`);
    screens.forEach((sc, i) => sc.steps.forEach((s, j) => { const want = stepLine(s); if (!want.trim() || shown[i]?.[j] !== want) problems.push(`screen ${i + 1} step ${j + 1} (${s.kind}) is not shown as checked`); }));
    shown.forEach((lines, i) => { if (lines.length !== (screens[i]?.steps.length ?? 0)) problems.push(`screen ${i + 1} shows ${lines.length} lines, checked ${screens[i]?.steps.length ?? 0}`); });
  }
  return problems;
}

/** What a family's `teach.working` gives (family-kit Def.teach.working) for amrec. */
const LESSONS = new Set<string>(["worked_steps", "nines", "spot_the_mistake"]);
export const AMREC_WORKING = {
  screens: (p: number[], lesson: string, avoid: number[][]) => (LESSONS.has(lesson) ? lessonWorking(p, lesson as WorkingLesson, avoid) : null),
  check: (p: number[], answer: string, lesson: string, screens: WorkingScreen[], shown?: string[][], avoid: number[][] = []) => (LESSONS.has(lesson) ? checkWorking(p, answer, lesson as WorkingLesson, screens, shown, avoid) : [`no working is defined for ${lesson}`]),
};
