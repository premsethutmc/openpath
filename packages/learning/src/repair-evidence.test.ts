import { expect, test } from "bun:test";
import { machineReleaseOf } from "./machine-validation";
import { independentAttempt } from "./evidence";
import { moduleFor, question } from "./content";
import { verifiedArithmeticSupport, type StepFirstDeps } from "./step-first";
import { recovery } from "./intervention";
import { rehearse, slipById } from "./lab/rehearsal";
import type { Attempt, LearnerRecords } from "./records";

function verify(diagnostic: string, response: string, prompts: string[], altered?: Partial<Attempt>) {
  const items = [diagnostic, ...prompts];
  const skill = "MATH.number.decimal-product";
  const deps: StepFirstDeps = { taught: () => true, stepsOf: () => [], candidates: () => [], askable: () => true,
    target: s => s, targetOf: () => skill, prompt: id => items[Number(id)], independent: independentAttempt,
    right: a => a.credit === true, choice: id => id === "2" && altered?.response === "A" };
  const attempts: Attempt[] = items.map((_, i) => ({ id: String(i), at: String(i ? i+2 : 1), session: "s",
    questionId: String(i), competency: skill, activity: "check", n: 1, credit: i > 0, hints: 0, solution: false,
    response: i ? "1" : response, ...(i === 2 ? altered : {}) }));
  return verifiedArithmeticSupport("original", skill, { attempts, teaching: [], pending: [], unresolved: [] } as unknown as LearnerRecords, "0", "2", deps);
}

test("a whole-number result cannot verify writing the decimal point in a product", () => {
  expect(verify("2 × 10.5 = ?", "210", ["3 × 1.5 = ?", "0.945 × 1000 = ?"])).toBe(false);
  expect(verify("2 × 10.5 = ?", "210", ["3 × 1.5 = ?", "2 × 2.3 = ?"])).toBe(true);
});

test("a negative divided by a negative cannot check losing the sign of a mixed-sign product", () => {
  expect(verify("−3 × 4 = ?", "12", ["−4 × 5 = ?", "−8 ÷ (−2) = ?"])).toBe(false);
  const checks = ["−4 × 5 = ?", "7 × (−3) = ?"];
  expect(verify("−3 × 4 = ?", "12", checks)).toBe(true);
  for (const altered of [{ response: "A" }, { hints: 1 }, { solution: true }, { n: 2 }, { credit: false }])
    expect(verify("−3 × 4 = ?", "12", checks, altered)).toBe(false);
  expect(verify("−3 × 4 = ?", "12", [checks[0], "5 × (−4) = ?"])).toBe(false);
});

test("the module's check, practice, transfer and retention questions do not reuse diagnostic facts", () => {
  const m = moduleFor("MATH.number.multiplication-tables")!;
  for (const id of [...m.strategies.map(s => s.check), ...m.practice, ...m.retention]) {
    const p = question(id).prompt;
    expect(p).not.toMatch(/(?:6 × 7|7 × 6|7 × 8|8 × 7|8 rows of 7|7 rows of 8)/);
  }
  // Applying the fact within a larger problem can reveal it again without asking for the diagnostic answer.
  expect(question(m.transfer[0]).prompt).toContain("What is 17 × 8?");
  expect(question(m.transfer[0]).answer).toBe("136");
  for (const id of ["gen:mul:9,7", "gen:mul:8,12", "gen:mul:8,11", "gen:mul:9,6", ...m.transfer]) expect(machineReleaseOf(id)).toBeDefined();
  expect(question("mt-p2").answer).toBe("42");
});

test("the same two unaided sign checks precede both a correct return and a wrong return", () => {
  const original = "gen:apinvv:-2,-4,2,-3,-2";
  for (const correct of [true, false]) {
    const {run} = rehearse(original, slipById("signMul"), 4);
    const view = () => { const s = run.state(); return recovery(original,s.records,s.evidence,run.now,run.session); };
    expect(run.rows.slice(-2).map(r => [r.qid,r.right,r.hints])).toEqual([["gen:ajimul:4,-4",true,0],["gen:ajimul:-6,4",true,0]]);
    expect(view()).toMatchObject({ phase: "return", returningFrom: "MATH.number.integer-multiply" });
    expect(view().repaired).toBeUndefined();
    run.answer(original,"original","recovery","return",null,{context:`recovery:${original}`,...(correct ? {} : {response:run.rows[0].response})});
    const markers = [view().repaired];
    run.mutant = {id:"observe",says:"record the engine's decision",recovery: state => { markers.push(state.repaired); return state; }};
    run.recover(original, correct ? 8 : 1);
    expect(markers.includes("MATH.number.integer-multiply")).toBe(correct);
  }
}, 60_000);

test("the five reported Class 10 recovery paths expose the evidence actually collected", () => {
  const cases = [
    ["gen:aicylv:2,19,0", "nextMultiple"],
    ["gen:algcd3:1,-3,-5,-2,-1", "signMul"],
    ["gen:alsum:1,17", "dropCarry"],
    ["gen:al3sys:3,-3,3,0", "signMul"],
    ["gen:amsph:11,0,0,1", "pointDropped"],
  ];
  for (const [original, misconception] of cases) {
    const { run } = rehearse(original, slipById(misconception));
    const state = run.state();
    const end = recovery(original, state.records, state.evidence, run.now, run.session);
    expect(run.rows[0].fired).toContain(misconception);
    if (misconception === "pointDropped") {
      expect(run.rows.slice(3, 6).map(r => [r.qid, r.response, r.right])).toEqual([
        ["gen:aidp10:113,3,2,0", "11.3", true], ["gen:aidp10:744,3,2,0", "74.4", true], [original, "18634", true],
      ]);
      expect(end.repaired).toBe("MATH.number.decimal-product");
    } else {
      expect(end.repaired).toBeUndefined();
    }
  }
}, 120_000);

test("a multiplication fact shown inside the guide loses to a new check in the same table", async () => {
  const { blockCheck, stepDeps } = await import("./intervention");
  const { LabRun } = await import("./lab/drive");
  const { LabChild } = await import("./lab/slips");
  const m = moduleFor("MATH.number.multiplication-tables")!;
  const run = new LabRun("guided-fact", new LabChild([], {kind:"immediate"}), {grade:5,board:"tn"});
  run.answer("gen:mul:8,7", "diagnostic", "module", "explore", m.competency, {response:"64"});
  run.teach(m.competency, "near_fact", "module");
  run.answer("mt-near-g","guided","module","guided",m.competency,{response:"72",hints:1});
  const records = run.state().records;
  const choice = blockCheck(m, { ...m.strategies[0], check:"gen:mul:8,8" }, records);
  expect(choice).toBeTruthy();
  expect(question(choice!).prompt).toMatch(/^8 × \d+ = \?$/);
  expect(question(choice!).answer).not.toBe("64");
  expect(question(choice!).answer).not.toBe("72");
  expect(m.practice).toContain("gen:mul:8,12");
  run.answer("gen:mul:8,8","check","module","check",m.competency,{response:"64"});
  run.answer(choice!,"check","module","check",m.competency,{response:question(choice!).answer});
  const end = run.state().records;
  const deps = { ...stepDeps(end), taught: () => true, prompt: (id: string) => question(id).prompt };
  expect(verifiedArithmeticSupport("original",m.competency,end,end.attempts[0].at,end.teaching[0].at,deps)).toBe(false);
});
