/**
 * step-model@1 audit: every family's steps checked against the step-model contract (step-model.ts).
 *
 *   STEP_MODEL_FAMILIES   families migrated to the contract. Checked on every candidate (up to FULL, spread evenly): no broken
 *                     arithmetic claim, and a numeric answer equals the value of the last step, so the answer is the
 *                     result of its own steps and not a second calculation beside it.
 *   every family      checked on SAMPLE candidates spread evenly; per family, how many steps claim arithmetic that is not
 *                     exactly true (wrong), that cannot be checked (opaque), or has the wrong number of operands (arity).
 *                     The ratchet (content/learning/step-model-baseline.v1.json) lets these counts only go down.
 */
import { candidates, FAMILIES } from "./families";
import { checkStep, isArithmetic, numberOf, type Violation } from "./step-model";
import { CODEX_FAMILIES } from "./step-model-codex";

/** Families whose working is the calculation their answer comes from (step-model@1). Add a family here only when it is clean. */
export const CLAUDE_FAMILIES: readonly string[] = [
  // statistics
  "angmean", "atvar", "atrvvar", "avfmed", "avmiss",
  // fractions and percentages
  "faddu", "avfas", "aefword", "pct", "avpctof", "anpct", "akbarpct",
  // whole-number arithmetic and division
  "hcf", "aeeuc", "agediv", "adcol3", "adcolx", "aecol4", "avdiv", "avrsub", "anmod", "anweek",
  // algebra
  "alsys", "alsysw", "alform", "aoconj", "pow",
  // geometry, coordinates and vectors
  "asdist3", "atmag", "aeperar", "afapr",
  // the 80 families whose steps stated wrong arithmetic (1 Dec 2026): Classes 1–8 topics, then senior topics
  "abdiag", "abdisp", "abside", "absolid", "accal", "acp2r", "ad1000", "addur", "adm2h", "adwtcap", "aecons", "aedec",
  "aehund", "aepair", "afmissd", "afnim", "afriver", "agmix", "ahrec", "ahrhy", "ahtile", "aifmul", "aipack", "aipi",
  "ajb10", "ajcip", "ajdisc", "ajpl", "ajsi", "ajudig", "akcrypt", "akdivd", "akodd", "akscid", "alldiv", "alrule",
  "altria", "amplaces", "amterm",
  "ancong", "anheight", "anncr", "ansecpt", "antable", "aoarr", "aogeoc", "aohm", "aoinex", "aoncr", "apbin", "apexlog",
  "apsumk", "aqking", "archain", "areccentric", "arerror", "arlinapp", "arlinapp2", "asadd3", "asaddp", "asangl", "asbayes", "ascpow",
  "aspairang", "asparl3", "asparld", "asperpd", "asplaned", "asplang", "atarc", "atarea", "atcv", "avmarked", "avpmiss", "avrem",
  "aqgst", "aqrd", "aqshare", "pint", "subst",
  // constructions (9 Dec 2026): written to the contract from the start
  "cnbas", "cntri", "cnquad", "cnbis", "cnroot", "cnscl",
  // 9 Dec 2026: reasoning families written to the contract (counting strategies, winning strategies, irrationality proofs, justification)
  "aacstr", "afwin", "afwhy", "airrn", "airrs", "asjust",
];
/** Every migrated family: Claude's (above) and Codex's (step-model-codex.ts). */
export const STEP_MODEL_FAMILIES: readonly string[] = [...CLAUDE_FAMILIES, ...CODEX_FAMILIES];

export const SAMPLE = 30;
export const FULL = 400;
export type Counts = Partial<Record<Violation, number>>;
export interface FamilyCheck { id: string; checked: number; counts: Counts; first: string | null; answerMismatch: number; firstAnswer: string | null; error?: string }

/** `n` candidates spread evenly across the family's list (all of them when there are fewer). */
export function spread(c: number[][], n: number): number[][] {
  return c.length <= n ? c : Array.from({ length: n }, (_, i) => c[Math.floor((i * c.length) / n)]);
}

export function checkFamily(id: string, n: number): FamilyCheck {
  const d = FAMILIES.get(id);
  const out: FamilyCheck = { id, checked: 0, counts: {}, first: null, answerMismatch: 0, firstAnswer: null };
  if (!d) return { ...out, error: "no such family" };
  let cs: number[][];
  try { cs = candidates(id); } catch (e) { return { ...out, error: String(e) }; }
  for (const p of spread(cs, n)) {
    let r: ReturnType<typeof d.solve>;
    try { r = d.solve(p); } catch (e) { out.error ??= `solve(${p}) threw: ${String(e)}`; continue; }
    out.checked++;
    // word-steps@1: a family's everyday-form working (family-kit `wordSteps`) is held to the same contract
    let word: typeof r.steps | null = null;
    try { word = d.wordSteps?.(p) ?? null; } catch (e) { out.error ??= `wordSteps(${p}) threw: ${String(e)}`; }
    for (const [steps, f] of [[r.steps, ""], ...(word ? [[word, ":w"] as const] : [])] as const) {
      for (const s of steps) {
        const v = checkStep(s);
        if (v) {
          out.counts[v] = (out.counts[v] ?? 0) + 1;
          out.first ??= `[${p}${f}] ${s.id}: ${s.op}(${s.inputs.join(", ")}) = ${String(s.value)}`;
        }
      }
      const a = numberOf(r.answer), last = steps.length ? numberOf(steps[steps.length - 1].value) : NaN;
      if (d.type !== "choice" && Number.isFinite(a) && steps.some((s) => isArithmetic(s.op)) && !(Math.abs(a - last) <= 1e-9 * Math.max(1, Math.abs(a)))) {
        out.answerMismatch++;
        out.firstAnswer ??= `[${p}${f}] answer ${String(r.answer)}, last step ${String(steps[steps.length - 1]?.value)}`;
      }
    }
  }
  return out;
}

const total = (c: Counts) => Object.values(c).reduce((a, b) => a + (b ?? 0), 0);

/** Every family on the sample: the counts the ratchet compares (families with none are left out). */
export function auditAll(): Record<string, Counts> {
  const out: Record<string, Counts> = {};
  for (const id of [...FAMILIES.keys()].sort()) {
    const r = checkFamily(id, SAMPLE);
    if (total(r.counts)) out[id] = r.counts;
  }
  return out;
}

/** Families and steps over the whole bank, for the report. */
export function summary(all: Record<string, Counts>) {
  const fams = Object.keys(all);
  const by = (v: Violation) => fams.filter((f) => all[f][v]).length;
  const steps = (v: Violation) => fams.reduce((t, f) => t + (all[f][v] ?? 0), 0);
  return {
    families: FAMILIES.size,
    affected: fams.length,
    wrong: { families: by("wrong"), steps: steps("wrong") },
    opaque: { families: by("opaque"), steps: steps("opaque") },
    arity: { families: by("arity"), steps: steps("arity") },
  };
}
