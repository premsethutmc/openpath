/** operation-key@2 and step-check-delivered@2: the confirmed arithmetic step keeps choosing the lesson after a first explanation
 * fails, and an explanation already given in the sitting is not offered again as a different one. */
import { expect, test } from "bun:test";
import { simulationSlip } from "../scripts/class10-rehearsal-score";
import { moduleFor, question } from "./content";
import { moduleState } from "./intervention";
import { Kid } from "./lab/kid";
import { rehearse, slipById } from "./lab/rehearsal";
import { make, learnerState } from "./session";
import { gradeRequest } from "./server-grader";
import { STEP_CHECK, keysOf } from "./step-check";
import type { LearningRecord } from "./records";

/** A learner no explanation helps: every fitting explanation is tried, then a person. */
function unhelped(id: string, mistake: string) {
  const taught = Kid.prototype.taught;
  Kid.prototype.taught = function () {};
  try { return rehearse(id, { ...simulationSlip(id, slipById(mistake)), accepts: [] }, 60, { grade: 10 }).run; }
  finally { Kid.prototype.taught = taught; }
}
const lessons = (rows: { phase: string; active: string | null; prompt: string }[], c: string) =>
  rows.filter(r => r.phase === "chapter" && r.active === c).map(r => r.prompt.slice(7));

test("a failed multi-digit product keeps getting a worked method after a failed method check, never only a reminder", () => {
  const mm = "MATH.number.multi-multiplication";
  for (const id of ["gen:al3sys:3,4,1,4", "gen:atgvar:2,1,0,41"]) {
    const run = unhelped(id, "skipTensProduct");
    const served = lessons(run.rows, mm);
    expect(served.length).toBeGreaterThan(1);
    expect(served).not.toContain("check_what_it_uses");
    expect(new Set(served).size).toBe(served.length);
    for (const s of served) expect(moduleFor(mm)!.strategies.find(x => x.id === s)!.screens.some(sc => sc.instance)).toBe(true);
    expect(run.rows.at(-1)?.phase).toBe("escalate");
  }
}, 120_000);

test("a failed signed product is not later given the card about the sign of a quotient", () => {
  const im = "MATH.number.integer-multiply";
  const run = unhelped("gen:alcompx:-4,-4,4,6", "signMul");
  expect(run.rows.some(r => r.prompt === "−13 × 7 = ?" && r.right === false)).toBe(true);
  const served = lessons(run.rows, im);
  expect(served.length).toBeGreaterThan(1);
  expect(served).not.toContain("spot_the_mistake");
  expect(new Set(served).size).toBe(served.length);
}, 120_000);

test("an explanation given earlier in the sitting is not offered again for the step pinned down later", () => {
  const mm = "MATH.number.multi-multiplication", probe = "gen:mmul:52,5";
  expect(question(probe).competency).toBe(mm);
  const events: LearningRecord[] = []; let now = Date.parse("2026-10-01T09:00:00Z");
  const ctx = () => ({ learnerId: "synthetic-delivered", sessionId: "s1", at: new Date((now += 60_000)).toISOString() });
  const answer = (qid: string, response: string) => {
    const r = make.attempt(ctx(), qid, response, "diagnostic") as LearningRecord & { id: string };
    const d = gradeRequest({ id: qid, response }).decision;
    events.push(d ? ({ ...r, decision: { ...d, schema: "grading-decision@1", decisionId: `d${events.length}`, decidedBy: "server" } } as LearningRecord) : r);
  };
  const state = () => learnerState("synthetic-delivered", events, now, { currentSession: "s1" });
  const pick = (since: string) => {
    const st = state(), key = [...keysOf(probe, {} as never)].find(k => k.startsWith("MM:"));
    return moduleState(mm, st.records, st.evidence(mm), now, "s1",
      { kind: "procedural", id: `${STEP_CHECK}${key ?? "MM:1"}`, since, says: "A step this problem uses came out wrong on its own." }, st.evidence);
  };
  answer(probe, "10");
  const first = pick(state().records.attempts.at(-1)!.at);
  expect(first.phase).toBe("chapter");
  events.push(make.teach(ctx(), mm, first.strategy!.id, "test") as LearningRecord);
  answer("gen:mmul:73,8", "24");
  const later = pick(state().records.attempts.at(-1)!.at);   // the step is pinned down after the lesson, in the same sitting
  expect(later.strategy?.id ?? null).not.toBe(first.strategy!.id);
}, 60_000);
