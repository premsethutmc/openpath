import { expect, test } from "bun:test";
import { inPool, phaseOf, problemOf, type Phase } from "./families";
import { machineReleaseOf } from "./machine-validation";
import { independentAttempt } from "./evidence";
import { moduleFor, question } from "./content";
import { verifiedArithmeticSupport, type StepFirstDeps } from "./step-first";
import { observedTableDiagnostic, recovery } from "./intervention";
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
  expect(verify("2 × 10.5 = ?", "210", ["3 × 1.5 = ?", "0.113 × 100 = ?"])).toBe(false);
  expect(verify("0.25 × 2 = ?", "50", ["3 × 1.5 = ?", "0.29 × 100 = ?"])).toBe(false);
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
  // The contextual transfer stays in the multiplication-table family and its certified practice pool.
  expect(inPool(m.transfer[0])).toBe(true);
  expect(question(m.transfer[0]).competency).toBe(m.competency);
  expect(question(m.transfer[0]).prompt).toBe("There are 9 rows of seats with 3 seats in every row. How many seats are there altogether?");
  expect(question(m.transfer[0]).answer).toBe("27");
  expect(problemOf(m.transfer[0])!.steps.filter(s => s.op === "multiply").map(s => s.inputs)).toEqual([[9, 3]]);
  const assignments: [string, Phase][] = [
    [m.strategies[0].check, "check"], [m.practice[1], "practice"],
    ...m.transfer.map((id): [string, Phase] => [id, "practice"]), ...m.retention.map((id): [string, Phase] => [id, "retention"]),
  ];
  for (const [id, phase] of assignments) {
    expect(phaseOf(id)).toBe(phase);
    expect(machineReleaseOf(id)).toBeDefined();
  }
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

test("the five reported Class 10 recovery paths expose the evidence actually collected", async () => {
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
      const checks = run.rows.slice(3, 5);
      expect(new Set(checks.map(row => row.qid)).size).toBe(2);
      for (const row of checks) {
        const terms = /^(\d+(?:\.\d)?) × (\d+(?:\.\d)?) = \?$/.exec(question(row.qid!).prompt);
        expect(terms).not.toBeNull();
        const values = terms!.slice(1).map(Number);
        expect(values.filter(n => !Number.isInteger(n))).toHaveLength(1);
        expect(Number.isInteger(Number(row.response))).toBe(false);
        expect(row.right && !row.hints && !row.solution && row.provenance === "computed").toBe(true);
      }
      expect(run.rows[5]).toMatchObject({qid:original,response:"18634",right:true});
      const { scoreRecovery } = await import("../scripts/class10-rehearsal-score");
      expect(scoreRecovery(run.rows,original,slipById(misconception)).passed).toBe(true);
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
  expect(m.practice).toContain("gen:mul:12,8");
  run.answer("gen:mul:8,8","check","module","check",m.competency,{response:"64"});
  const multiply = (id: string) => {
    const [, left, right] = /^(\d+) × (\d+) = \?$/.exec(question(id).prompt)!;
    return String(Number(left) * Number(right));
  };
  run.answer(choice!,"check","module","check",m.competency,{response:multiply(choice!)});
  const end = run.state().records;
  const deps = { ...stepDeps(end), taught: () => true, prompt: (id: string) => question(id).prompt };
  expect(verifiedArithmeticSupport("original",m.competency,end,end.attempts[0].at,end.teaching[0].at,deps)).toBe(false);
  const second = multiply(choice!) === "88" ? "gen:mul:8,12" : "gen:mul:8,11";
  run.answer(second,"check","module","check",m.competency,{response:multiply(second)});
  expect(verifiedArithmeticSupport("original",m.competency,run.state().records,end.attempts[0].at,end.teaching[0].at,deps)).toBe(true);
});

test("an unreadable return cannot mark the step repaired", () => {
  const original = "gen:apinvv:-2,-4,2,-3,-2";
  const { run } = rehearse(original, slipById("signMul"), 4);
  run.answer(original, "original", "recovery", "return", null, {response:"?", context:`recovery:${original}`});
  const s = run.state();
  expect(s.records.unresolved.some(u => u.questionId === original)).toBe(true);
  expect(recovery(original,s.records,s.evidence,run.now,run.session).repaired).toBeUndefined();
}, 60_000);

test("late or repeated submissions cannot supply missing checks before the correct return or the latest lesson", () => {
  const original = "gen:apinvv:-2,-4,2,-3,-2";
  const { run } = rehearse(original, slipById("signMul"));
  const s = run.state(), rec = s.records;
  const marker = (r: LearnerRecords) => recovery(original,r,s.evidence,run.now,run.session).repaired;
  expect(marker(rec)).toBe("MATH.number.integer-multiply");
  const first = rec.attempts.find(a => a.questionId === "gen:ajimul:4,-4")!;
  const second = rec.attempts.find(a => a.questionId === "gen:ajimul:-6,4")!;
  const back = rec.attempts.filter(a => a.questionId === original)[1];
  expect(first.at < second.at && second.at < back.at).toBe(true);
  const later = (at: string) => new Date(Date.parse(at) + 1).toISOString();
  expect(marker({...rec, attempts:rec.attempts.map(a => a===second ? {...a,at:later(back.at)} : a)})).toBeUndefined();
  expect(marker({...rec, attempts:rec.attempts.map(a => a===second ? {...first,at:a.at,n:2} : a)})).toBeUndefined();
  expect(marker({...rec, teaching:[...rec.teaching,{...rec.teaching[0],at:later(first.at)}]})).toBeUndefined();
}, 60_000);


test("an unaided table diagnosis belongs to the original and current sitting only", async () => {
  const { LabRun } = await import("./lab/drive");
  const { LabChild } = await import("./lab/slips");
  const run = new LabRun("fact-scope", new LabChild([], {kind:"immediate"}), {grade:5,board:"tn"});
  const skill = "MATH.number.multiplication-tables", original = "gen:ldiv:18,7";
  run.answer(original, "original", "recovery", "attempt", null, {response:"19"});
  run.answer("mt-d1", "diagnostic", "module", "explore", skill, {response:"54"});
  expect(observedTableDiagnostic(run.state().records.attempts[0], run.state().records, run.session)).toBeNull();
  run.answer("mt-d2","diagnostic","module","explore",skill,{response:"42"});
  const records = run.state().records, [first, fact, contrast] = records.attempts;
  expect(observedTableDiagnostic(first, records, run.session)?.key).toBe("MT:7x8");
  for (const altered of [{session:"another"}, {hints:1}, {solution:true}, {activity:"guided" as const}, {context:"step-check:another"}]) {
    expect(observedTableDiagnostic(first, {...records, attempts:[first,{...fact,...altered},contrast]}, run.session)).toBeNull();
  }
  expect(observedTableDiagnostic({...first,questionId:"gen:ldiv:12,2"}, records, run.session)).toBeNull();
  run.answer("gen:mul:8,7", "check", "module", "check", skill, {response:"56"});
  expect(observedTableDiagnostic(first, run.state().records, run.session)).toBeNull();
});

test("a reversed diagnostic or unrelated fact supplies no post-lesson repair evidence", async () => {
  const { LabRun } = await import("./lab/drive");
  const { LabChild } = await import("./lab/slips");
  const { stepDeps } = await import("./intervention");
  const skill = "MATH.number.multiplication-tables", original = "gen:ldiv:18,7";
  const run = new LabRun("fact-checks", new LabChild([], {kind:"immediate"}), {grade:5,board:"tn"});
  run.answer(original,"original","recovery","attempt",null,{response:"19"});
  run.answer("mt-d1","diagnostic","module","explore",skill,{response:"54"});
  run.teach(skill,"near_fact","module");
  const verified = () => {
    const r = run.state().records;
    return verifiedArithmeticSupport(original,skill,r,r.attempts[0].at,r.teaching[0].at,
      {...stepDeps(r),taught:()=>true,prompt:id=>question(id).prompt,detects:()=>true});
  };
  expect(verified()).toBe(false);
  run.answer("gen:amf69:1,8,1","check","module","check",skill,{response:"56"});
  run.answer("gen:amf2510:2,8,1","check","module","check",skill,{response:"80"});
  run.answer("gen:mul:9,10","check","module","check",skill,{response:"90"});
  expect(verified()).toBe(false);
});

test("both table-slip learners return without a repair marker or a repeated diagnostic", async () => {
  const { SCENARIOS, runScenario } = await import("./lab/scenarios");
  for (const id of ["S02", "S02c"]) {
    const markers: string[] = [];
    const result = runScenario(SCENARIOS.find(s => s.id === id)!, {
      id:"observe",says:"observe markers",recovery:s=>{if(s.repaired)markers.push(s.repaired);return s;},
    });
    expect(result.pass).toBe(true);
    expect(result.questions).toBeLessThanOrEqual(19);
    expect(result.termination).toContain(id === "S02" ? "solved_after_help" : "escalate");
    expect(result.trace).toContain("return");
    expect(result.trace).toContain("mt-d1 → 54");
    for(const q of ["gen:mul:7,8", "gen:amf69:1,8,1", "gen:amf2510:2,8,1"]) expect(result.trace).not.toContain(q+" →");
    expect(markers).toEqual([]);
  }
}, 60_000);
