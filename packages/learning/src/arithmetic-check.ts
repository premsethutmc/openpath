/**
 * arithmetic-check@1: the independent check of the registered question families (the rules are in arithmetic-check-core.ts).
 * This file only gathers what the core reads: sampled questions with their placement, and what recovery can reach.
 */
import { opKey, operationTagged, STEP_KEY_LIMIT, stepCheck } from "./step-check";
import { candidates, FAMILIES, gradeOfQuestion, problemOf } from "./families";
import { graph } from "./graph";
import { moduleFor, question } from "./content";
import { questionSupports, stepDeps } from "./intervention";
import { boardFor } from "./curricula";
import { learnerState, make } from "./session";
import type { LearningRecord } from "./records";
import { firstClassOf } from "./first-class";
import type { Def } from "./family-kit";
import { judge, MIN_BRANCH, fold, type FamilyReport, type Probe, type RecoveryView, type Sample } from "./arithmetic-check-core";

// named, not `export *`: the frontend tests load this file as a CommonJS module, where only named re-exports are seen
export { VERSION, MIN_BRANCH, FIGURE_OPERANDS, RECOVERABLE, fold, readNumbers, numbersOf, figureNumbers, derive, scan, methodConstants, judge, hides, defectKeys, baselineOf, compare, readCalculation, shapeOf, sameOperation, recoveryOf } from "./arithmetic-check-core";
export type { Kind, Num, Verdict, Cls, Confidence, Sample, RecoveryView, Row, BranchReport, FamilyReport, Derivation, Scan, Baseline, Probe, Found, RecoveryStatus, RecoveryCheck } from "./arithmetic-check-core";
/** questions in the first spread of a family's candidates */
export const SAMPLES = 24;
/** further candidates tried to bring a thin branch up to MIN_BRANCH questions */
const TOP_UP = 96;

const target = (c: string) => (graph.byId.has(c) ? graph.evidenceTarget(c) : c);
/** A learner of a class (Tamil Nadu, else CBSE) who has answered nothing: the learner recovery is run for. */
function learnerOf(grade: number) {
  const id = `check-${grade}`, start = Date.parse("2026-12-01T09:00:00Z");
  const board = boardFor("tn", grade) ?? boardFor("cbse", grade);
  const events = board ? [make.enrol({ learnerId: id, sessionId: "s1", at: new Date(start + 60_000).toISOString() }, grade, "2026-27", board) as LearningRecord] : [];
  return { id, events, now: start + 120_000 };
}
const probes = new Map<string, Probe>();
/**
 * Actual selection: what the production step check asks about one step of one question, for a learner of the question's
 * class who has just got the question wrong. Recovery checks a skill only when it is one of the question's supports
 * (questionSupports); within it the step check takes the question's keys in step order (at most STEP_KEY_LIMIT) and asks on
 * the first key not yet shown. So the learner answers each question it asks right (from the answer key, recorded as an
 * independent diagnostic answer) until it asks on this step's key, or asks nothing more. Which question is asked is the step
 * check's choice; this file only reads it. Whether that question is the same operation is decided in the core, from its prompt.
 */
export function probeOf(qid: string, stepId: string, skill: string): Probe {
  const grade = Math.min(12, Math.max(1, gradeOfQuestion(qid) ?? placedGrade({ id: qid.split(":")[1], competency: question(qid).competency }, qid.split(":")[2].split(",").map(Number)) ?? 8));
  const L = learnerOf(grade);
  const r0 = learnerState(L.id, L.events, L.now, { currentSession: "s1" }).records;
  if (!questionSupports(qid, r0).some((x) => x.type === "uses" && x.id === skill)) return { status: "not-a-support" };
  const d0 = stepDeps(r0);
  const step = d0.stepsOf(qid).find((x) => (x as { id?: string }).id === stepId);
  const key = step ? opKey({ ...step, competency: skill }) : null;
  const keys = [...new Set(d0.stepsOf(qid).filter((x) => (x.uses ?? target(x.competency)) === skill).map((x) => opKey({ ...x, competency: skill })).filter((x): x is string => !!x))];
  const at = keys.indexOf(key ?? "");
  if (!key || at < 0) return { status: "no-probe", key };
  if (at >= STEP_KEY_LIMIT) return { status: "beyond-limit", key };
  const ck = `${grade}|${skill}|${keys.slice(0, at + 1).join(",")}`;
  const hit = probes.get(ck);
  if (hit) return hit;
  let now = L.now;
  const ctx = () => ({ learnerId: L.id, sessionId: "s1", at: new Date((now += 60_000)).toISOString() });
  const wrong = make.attempt(ctx(), qid, "999999", "original", {}) as LearningRecord;
  const firstTry = wrong.at;
  const events = [...L.events, wrong], before: string[] = [];
  let out: Probe = { status: "no-probe", key };
  for (let i = 0; i < 3 * STEP_KEY_LIMIT + 2; i++) {
    const records = learnerState(L.id, events, (now += 60_000), { currentSession: "s1" }).records;
    const c = stepCheck(qid, skill, records, firstTry, stepDeps(records));
    if (!c || !("question" in c) || !c.question) break;
    if (c.key === key) { out = { status: "asked", question: c.question, prompt: question(c.question).prompt, key, before }; break; }
    const right = make.attempt(ctx(), c.question, String(question(c.question).answer), "diagnostic", {}) as LearningRecord & { assessment?: { answerCorrect?: boolean | null } };
    before.push(c.question);
    events.push(right);
    if (right.assessment?.answerCorrect === false) break;
  }
  probes.set(ck, out);
  return out;
}
/** What recovery can reach, read from the places recovery reads (graph, modules) and asks (probeOf). */
export const RECOVERY: RecoveryView = {
  target,
  assessable: (skill) => !!moduleFor(skill),
  startGrade: (skill) => { try { return graph.get(skill).gradeRange[0]; } catch { return null; } },
  probe: probeOf,
};
/** The class a question is placed in: its own (level@1 / number-band@2), else the first class any board teaches its skill
 *  in, else where the graph says the skill starts. */
export function placedGrade(def: Pick<Def, "id" | "competency">, p: number[]): number | null {
  const own = gradeOfQuestion(`gen:${def.id}:${p.join(",")}`);
  if (own !== null) return own;
  const first = firstClassOf(def.competency);
  if (first !== null) return first;
  try { return graph.get(def.competency).gradeRange[0]; } catch { return null; }
}
/** One question of a Def as the detector reads it (its typed form, built by the same path a learner's question is). */
export function sampleOf(def: Def, p: number[], grade: number | null): Sample | null {
  const pr = problemOf(`gen:${def.id}:${p.join(",")}`);
  if (!pr) return null;
  const answer = pr.type === "choice" && pr.options ? pr.options["ABCD".indexOf(pr.answer)] ?? pr.answer : pr.answer;
  let caseOf: string | undefined, labels: number[] | undefined;
  try { caseOf = def.teach?.caseOf?.(p); } catch { /* no case */ }
  try { labels = def.band?.(p).labels; } catch { /* no labels */ }
  return { qid: `gen:${def.id}:${p.join(",")}`, params: p, prompt: pr.prompt, figure: (pr as { figure?: unknown }).figure, steps: pr.steps, answer, grade, ...(caseOf ? { caseOf } : {}), ...(labels ? { labels } : {}) };
}
const branchOf = (q: Sample) => `${q.caseOf ?? ""}|${[...new Set(q.steps.map((s) => `${fold(s.id)}:${s.op}`))].join(" ")}`;
/** A fixed spread of a family's candidates (the same every run), then more candidates for any branch still short of
 *  MIN_BRANCH questions. `failed` counts candidates that could not be built: they are never silently skipped. */
export function samplesOf(fam: string, k = SAMPLES): { samples: Sample[]; failed: number } {
  const def = FAMILIES.get(fam)!;
  const cs = candidates(fam);
  const samples: Sample[] = [], tried = new Set<number>(), per = new Map<string, number>();
  let failed = 0;
  const take = (j: number, onlyThin: boolean) => {
    if (tried.has(j)) return;
    tried.add(j);
    let q: Sample | null = null;
    try { q = sampleOf(def, cs[j], placedGrade(def, cs[j])); } catch { q = null; }
    if (!q) { failed++; return; }
    const b = branchOf(q), n = per.get(b) ?? 0;
    if (onlyThin && n >= MIN_BRANCH) return;
    per.set(b, n + 1);
    samples.push(q);
  };
  const n = Math.min(k, cs.length);
  for (let i = 0; i < n; i++) take(Math.floor(((i + 0.5) * cs.length) / n), false);
  // a family that names its own cases (teach.caseOf: two, one or no real solutions) is sampled case by case, so a rare
  // case (a zero discriminant) is not left to the luck of the spread
  if (def.teach?.caseOf) {
    const byCase = new Map<string, number[]>();
    cs.slice(0, 20000).forEach((p, j) => { let c = ""; try { c = def.teach!.caseOf!(p); } catch { /* no case */ } byCase.set(c, [...(byCase.get(c) ?? []), j]); });
    for (const js of byCase.values()) { const m = Math.min(2 * MIN_BRANCH, js.length); for (let i = 0; i < m; i++) take(js[Math.floor(((i + 0.5) * js.length) / m)], false); }
  }
  const thin = () => [...per.values()].some((c) => c < MIN_BRANCH);
  const more = Math.min(TOP_UP, cs.length);
  for (let i = 0; i < more && thin(); i++) take(Math.floor(((i + 0.25) * cs.length) / more), true);
  return { samples, failed };
}
/** A family's report (registered families). */
export function auditFamily(fam: string, k = SAMPLES): FamilyReport {
  const def = FAMILIES.get(fam)!;
  try { const { samples, failed } = samplesOf(fam, k); return judge(def, samples, RECOVERY, failed); } catch (e) {
    return { ...judge(def, [], RECOVERY), note: `could not be sampled: ${String((e as Error).message).slice(0, 120)}` };
  }
}
/** Every registered family. */
export const auditAll = (k = SAMPLES): FamilyReport[] => [...FAMILIES.keys()].map((f) => auditFamily(f, k));
/** A Def that is not registered (tests, mutants): its own prompt and solve on the given parameters, with the operation
 *  tags a built question carries. `grade`: the class the questions are placed in (default: the Def's own placement). */
export function auditDef(def: Def, params: number[][], view: RecoveryView = RECOVERY, grade?: (p: number[]) => number | null): FamilyReport {
  let failed = 0;
  const qs = params.flatMap((p): Sample[] => {
    try {
      const s = def.solve(p);
      let caseOf: string | undefined;
      try { caseOf = def.teach?.caseOf?.(p); } catch { /* no case */ }
      const g = grade ? grade(p) : def.grade ? def.grade(p) : (() => { try { return graph.get(def.competency).gradeRange[0]; } catch { return null; } })();
      return [{ params: p, prompt: def.prompt(p), figure: def.figure?.(p) ?? undefined, steps: operationTagged(s.steps, def.competency), answer: s.answer, grade: g, ...(caseOf ? { caseOf } : {}) }];
    } catch { failed++; return []; }
  });
  return judge(def, qs, view, failed);
}
