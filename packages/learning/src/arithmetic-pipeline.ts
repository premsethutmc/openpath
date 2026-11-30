/**
 * hidden-arithmetic@2, the connected pipeline: how far recovery can follow one exposed calculation of one question.
 *
 * Being a step with two numbers in and one out is only the first of four things recovery needs:
 *   0 exposed      the calculation is its own step;
 *   1 tagged       the step carries the skill the calculation really exercises (its competency, or `uses`), as the audit's own
 *                  table (specOf) says, not as step-check.ts says;
 *   2 assessable   step-check gives the step an exact-operation key, and a question of that skill on that exact key exists
 *                  and may be asked of a learner of the question's class;
 *   3 recoverable  the skill is among the problem's supports as a skill it uses (questionSupports), and the key is one the
 *                  step check reaches (it looks at STEP_KEY_LIMIT keys of a support, in step order).
 * Each stage is read from the production function that performs it: operationTagged (through the built problem), questionSupports,
 * opKey, the step check's own candidate list and askable test, and stepCheck itself for the first key it would ask.
 */
import { boardFor } from "./curricula";
import { problemOf } from "./families";
import { graph } from "./graph";
import { questionSupports, stepDeps } from "./intervention";
import type { LearningRecord } from "./records";
import { learnerState, make } from "./session";
import { keysOf, opKey, STEP_KEY_LIMIT, stepCheck } from "./step-check";
import type { FamilyAudit, Spec } from "./arithmetic-audit";

export interface Stages {
  level: 0 | 1 | 2 | 3;
  /** the skill the step is filed under for recovery (uses, else its competency's evidence target) */
  filedUnder: string;
  tagged: boolean; keyed: boolean; keyAgrees: boolean; productionKey: string | null;
  assessable: boolean; supported: boolean; reachable: boolean;
  /** the question the step check would ask on this key (first askable candidate) */
  question: string | null;
  /** the step check, run on the problem after one wrong try, asks about this key first */
  askedFirst: boolean;
  /** the first stage that fails, in words */
  stops: string;
}
const target = (c: string) => (graph.byId.has(c) ? graph.evidenceTarget(c) : c);
const learners = new Map<number, { records: ReturnType<typeof learnerState>["records"]; events: LearningRecord[]; now: number }>();
/** a learner of that class (Tamil Nadu, else CBSE) who has answered nothing */
export function referenceLearner(grade: number) {
  let l = learners.get(grade);
  if (!l) {
    let now = Date.parse("2026-11-30T09:00:00Z");
    const board = boardFor("tn", grade) ?? boardFor("cbse", grade);
    const events = board ? [make.enrol({ learnerId: `audit-${grade}`, sessionId: "s1", at: new Date((now += 60_000)).toISOString() }, grade, "2026-27", board) as LearningRecord] : [];
    l = { records: learnerState(`audit-${grade}`, events, now, { currentSession: "s1" }).records, events, now };
    learners.set(grade, l);
  }
  return l;
}
const supportsOf = new Map<string, Set<string>>();
const firstAsked = new Map<string, string | null>();
const candidateFor = new Map<string, string | null>();
export function stagesOf(qid: string, stepId: string, spec: Spec, grade: number): Stages {
  const pr = problemOf(qid);
  const s = pr?.steps.find((x) => x.id === stepId);
  const none: Stages = { level: 0, filedUnder: "", tagged: false, keyed: false, keyAgrees: false, productionKey: null, assessable: false, supported: false, reachable: false, question: null, askedFirst: false, stops: "the step is not in the built question" };
  if (!pr || !s || !spec.skill) return none;
  const own = target(pr.competency), want = target(spec.skill);
  const filedUnder = (s as { uses?: string }).uses ?? target(s.competency);
  const tagged = filedUnder === want;
  const productionKey = opKey({ ...s, competency: filedUnder } as never);
  const keyed = tagged && productionKey !== null;
  const L = referenceLearner(grade);
  const deps = stepDeps(L.records);
  const ck = `${grade}|${want}|${productionKey}`;
  if (keyed && !candidateFor.has(ck)) candidateFor.set(ck, deps.candidates(want).find((id) => keysOf(id, deps).has(productionKey!) && deps.askable(id)) ?? null);
  const question = keyed ? candidateFor.get(ck)! : null;
  const assessable = !!question;
  // the family's own skill is the arithmetic skill: the question itself is the assessment
  if (own === want) return { level: 3, filedUnder, tagged: true, keyed: productionKey !== null, keyAgrees: productionKey === spec.key, productionKey, assessable: true, supported: true, reachable: true, question: null, askedFirst: false, stops: "" };
  const sk = `${grade}|${qid}`;
  if (!supportsOf.has(sk)) supportsOf.set(sk, new Set(questionSupports(qid, L.records).filter((x) => x.type === "uses").map((x) => x.id)));
  const supported = supportsOf.get(sk)!.has(want);
  const keys = [...new Set(pr.steps.filter((x) => ((x as { uses?: string }).uses ?? target(x.competency)) === want).map((x) => opKey({ ...x, competency: want } as never)).filter((x): x is string => !!x))];
  const reachable = keyed && keys.indexOf(productionKey!) >= 0 && keys.indexOf(productionKey!) < STEP_KEY_LIMIT;
  let askedFirst = false;
  if (keyed && supported) {
    // one wrong try on the problem, then the production step check for this support
    const fk = `${sk}|${want}`;
    if (!firstAsked.has(fk)) {
      const at = new Date(L.now + 120_000).toISOString();
      const wrong = make.attempt({ learnerId: `audit-${grade}`, sessionId: "s1", at }, qid, "999999", "original", {}) as LearningRecord;
      const records = learnerState(`audit-${grade}`, [...L.events, wrong], L.now + 180_000, { currentSession: "s1" }).records;
      const chk = stepCheck(qid, want, records, at, stepDeps(records));
      firstAsked.set(fk, chk && "question" in chk ? chk.key : null);
    }
    askedFirst = firstAsked.get(fk) === productionKey;
  }
  const level = !tagged ? 0 : !assessable ? 1 : !(supported && reachable) ? 2 : 3;
  const stops = !tagged ? `filed under ${filedUnder.replace("MATH.", "")}, not ${want.replace("MATH.", "")}` : !keyed ? "no exact-operation key" : !assessable ? `no askable ${want.replace("MATH.number.", "")} question on ${productionKey}` : !supported ? "the skill is not among the problem's supports" : !reachable ? `key ${keys.indexOf(productionKey!) + 1} of ${keys.length}: beyond the ${STEP_KEY_LIMIT} the step check looks at` : "";
  return { level, filedUnder, tagged, keyed, keyAgrees: productionKey === spec.key, productionKey, assessable, supported, reachable, question, askedFirst, stops };
}
export interface OpCoverage { sig: string; level: number; stops: string; keyAgrees: boolean; askedFirst: boolean; question: string | null; productionKey: string | null }
/** Every exposed operation of a family, followed through the pipeline (the lowest level over its sampled questions). */
export function coverageOf(a: FamilyAudit): OpCoverage[] {
  const grade = Math.min(12, Math.max(1, a.placement.effective?.[1] ?? a.placement.introduced ?? 10));
  return a.operations.filter((o) => o.state === "exposed").map((o) => {
    const st = o.at.map((x) => stagesOf(x.qid, x.step, { cls: o.cls, skill: o.skill, key: o.key }, grade));
    const worst = st.reduce((m, x) => (x.level < m.level ? x : m), st[0]);
    return { sig: o.sig, level: worst.level, stops: worst.stops, keyAgrees: st.every((x) => !x.keyed || x.keyAgrees || o.cls === "fact"), askedFirst: st.some((x) => x.askedFirst), question: worst.question, productionKey: worst.productionKey };
  });
}
