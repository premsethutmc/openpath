/**
 * recurring-working@1 specification: what each lesson's working must be, step for step, written independently of the
 * generator in recurring-working.ts (no code shared with it). checkWorking requires the working to match this exactly:
 * the same steps in the same order on the same screens, each about the decimal and letter given here, with the multipliers
 * given here. A deleted, moved, repeated or extra step, a letter replaced (y → 2y), a step about another decimal (the
 * truncation of 0.46 when the question is 2.4646…) or a contrast that is not a reducible decimal of the same kind all fail,
 * even when the generator and the screen were changed together.
 *
 * Only the step-by-step lesson's contrast decimal is not fixed: it may be any other decimal with the same whole number and
 * a two-digit block whose fraction simplifies, and is never one of the lesson's own practice or check decimals.
 */

/** The decimal of an amrec question with a two-digit block and no digit before the repeat: whole.(block). */
export interface SpecDecimal { whole: number; pre: string; block: string }
/** One expected step. `of: "contrast"` is the step-by-step lesson's contrast decimal (checked by `contrastOk`). */
export interface SpecStep { kind: string; v?: "x" | "y"; of: SpecDecimal | "contrast"; by?: number; hi?: number; lo?: number; keep?: true }

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const chain = (v: "x" | "y", of: SpecStep["of"], keep?: true): SpecStep[] => [
  { kind: "let", v, of },
  { kind: "scale", v, of, by: 2 },
  { kind: "subtract", v, of, hi: 2, lo: 0 },
  { kind: "collect", v, of, hi: 2, lo: 0 },
  { kind: "divide", v, of, hi: 2, lo: 0, ...(keep ? { keep } : {}) },
];

/** The expected steps of each screen, from the question's parameters [1, whole, block]; null if no working is expected. */
export function expectedWorking(p: readonly number[], lesson: string): SpecStep[][] | null {
  const [f, n, x] = p;
  if (f !== 1) return null;
  const d: SpecDecimal = { whole: n, pre: "", block: String(x).padStart(2, "0") };
  const t: SpecDecimal = { whole: 0, pre: "", block: d.block };
  if (lesson === "worked_steps") return [[...chain("x", d), { kind: "lowest", of: d }], [{ kind: "misalign", v: "x", of: d, by: 1 }, ...chain("y", "contrast"), { kind: "lowest", of: "contrast" }]];
  if (lesson === "nines") return [chain("x", d), [...chain("y", t, true), { kind: "join", of: d }, { kind: "over-power", of: d }, ...(n ? [{ kind: "whole-needed", of: d }] : [])]];
  if (lesson === "spot_the_mistake") return [[{ kind: "truncate", of: d }], [...chain("y", t, true), { kind: "join", of: d }, { kind: "compare", of: d }]];
  return null;
}

/** Whether a decimal may be the step-by-step lesson's contrast for question p, given the lesson's practice and check. */
export function contrastOk(c: SpecDecimal, p: readonly number[], avoid: readonly (readonly number[])[]): boolean {
  const [, n, x] = p;
  if (c.whole !== n || c.pre !== "" || !/^\d\d$/.test(c.block) || c.block === String(x).padStart(2, "0") || c.block[0] === c.block[1]) return false;
  if (avoid.some((a) => a[0] === 1 && a[1] === c.whole && String(a[2]).padStart(2, "0") === c.block)) return false;
  return gcd(99 * c.whole + Number(c.block), 99) > 1;
}

/** Every difference between a working and the specification (empty: it matches exactly). */
export function specProblems(p: readonly number[], lesson: string, screens: { steps: Record<string, unknown>[] }[], avoid: readonly (readonly number[])[] = []): string[] {
  const want = expectedWorking(p, lesson);
  if (!want) return [`no specification for ${lesson} on ${p.join(",")}`];
  const problems: string[] = [];
  if (screens.length !== want.length) problems.push(`spec: ${screens.length} screens, expected ${want.length}`);
  let contrast: SpecDecimal | null = null;
  want.forEach((ws, i) => {
    const got = screens[i]?.steps ?? [];
    if (got.length !== ws.length) problems.push(`spec: screen ${i + 1} has ${got.length} steps, expected ${ws.length}`);
    ws.forEach((w, j) => {
      const g = got[j];
      const at = `spec: screen ${i + 1} step ${j + 1}`;
      if (!g) return;
      for (const key of ["kind", "v", "by", "hi", "lo", "keep"] as const) if (g[key] !== w[key]) problems.push(`${at}: ${key} is ${String(g[key])}, expected ${String(w[key])}`);
      const of = g.of as SpecDecimal | undefined;
      if (!of) { problems.push(`${at}: no decimal`); return; }
      if (w.of === "contrast") {
        contrast ??= of;
        if (of.whole !== contrast.whole || of.pre !== contrast.pre || of.block !== contrast.block) problems.push(`${at}: the contrast changes decimal`);
        else if (!contrastOk(of, p, avoid)) problems.push(`${at}: ${of.whole}.(${of.block}) is not a reducible contrast of the same kind`);
      } else if (of.whole !== w.of.whole || of.pre !== w.of.pre || of.block !== w.of.block) problems.push(`${at}: about ${of.whole}.${of.pre}(${of.block}), expected ${w.of.whole}.(${w.of.block})`);
    });
  });
  return problems;
}
