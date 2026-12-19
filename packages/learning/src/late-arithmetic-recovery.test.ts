import { expect, test } from "bun:test";
import { signProbeKey, carryProbe, stepFirst, type StepFirstDeps } from "./step-first";
import { IM, MDAS, promptStep, type Step } from "./step-check";
import { independentAttempt } from "./evidence";
import { explainStep, problemOf } from "./families";
import { type Attempt, type LearnerRecords } from "./records";

const arithmetic = (text: string): Step => promptStep(text, IM)!;
const available = () => true;

test("a changed term must match the sign of a declared operation", () => {
  const steps = [arithmetic("−12 ÷ 3 = ?")];
  expect(signProbeKey("2x² − 4", "2x² + 4", steps, available)).toBe("IM:divide:1");
  expect(signProbeKey("2x² − 4", "2x² + 3", steps, available)).toBeNull();
  expect(signProbeKey("2x² − 4", "2x + 4", steps, available)).toBeNull();
  expect(signProbeKey("2x² − 4", "2x² + 4", steps, () => false)).toBeNull();
  expect(signProbeKey("2x² − 4", "2x² + 4", [...steps, arithmetic("−2 × 2 = ?")], available)).toBeNull();
});

test("one operation must account for all changed coefficients or tuple components", () => {
  for (const [id, wrong] of [["gen:alpsq:2,-3,-6", "2x² + 3x + 6"], ["gen:auqcs:-7,-11", "(7/2, -93/4)"]]) {
    const original = problemOf(id)!;
    expect(signProbeKey(original.answer, wrong, original.steps, available)).toBe("IM:divide:1");
  }
});

test("losing the sign of a unit quotient nominates only a sign probe", () => {
  const steps = [arithmetic("−3 ÷ 1 = ?")];
  expect(signProbeKey("-3", "3", steps, available)).toBe("IM:divide:1");
  expect(signProbeKey("-3", "4", steps, available)).toBeNull();
  expect(signProbeKey("-3", "3", steps, () => false)).toBeNull();
});

test("indirect sign predictions match the response and retain syllabus eligibility", () => {
  for (const [id, response] of [
    ["gen:ajzchk:5,4,6,5,3", "B"], ["gen:ajzchk:6,1,6,5,3", "D"],
    ["gen:alsym:4,7,-4,0", "17/16"], ["gen:disc:-2,-11", "0"],
    ["gen:aqtrab:-3,1,4,4,0,1,3,4", "[[3,12],[7,20]]"],
    ["gen:alcoll:-2,4,5,-3,0", "6"],
  ]) {
    const p = problemOf(id)!;
    const read = (answer: string, eligible = true) => signProbeKey(p.answer, answer, p.steps, () => eligible, p.type);
    expect(read(response)).toBe("IM:multiply:1");
    expect(read(response, false)).toBeNull();
    expect(read(p.answer)).toBeNull();
    expect(read("unreadable")).toBeNull();
  }
});

test("a missed carry must reach the submitted result through actual operand links", () => {
  for (const [id, wrong] of [["gen:aoven3:5,1,4,1,0,3,1,6,2", "16"], ["gen:auapc:4,1,3,3,8,7", "-1"]]) {
    const p = problemOf(id)!;
    expect(carryProbe(p.answer, wrong, p.steps, available)).toMatchObject({ skill: MDAS, key: "MA:add:carry" });
    expect(carryProbe(p.answer, wrong, p.steps.map(s => ({ ...s, from: undefined })), available)).toBeNull();
    expect(carryProbe(p.answer, p.answer, p.steps, available)).toBeNull();
  }
});

const prompts: Record<string, string> = {
  signOriginal: "−12 ÷ 3 = ?", signDiagnostic: "−16 ÷ 4 = ?", signFirst: "−20 ÷ 5 = ?",
  signCopy: "−20 ÷ 5 = ?", signSecond: "−24 ÷ 4 = ?", signCompound: "Add 3 to the quotient.",
};
const deps: StepFirstDeps = {
  taught: available, prompt: id => prompts[id], target: id => id, targetOf: () => IM,
  stepsOf: id => [arithmetic(prompts[id] === prompts.signCompound ? "−16 ÷ 4 = ?" : prompts[id])],
  candidates: () => [], askable: () => false, independent: independentAttempt, right: a => a.credit === true,
};
const attempt = (questionId: string, at: string, credit: boolean, hints = 0): Attempt => ({
  id: at, session: "s", at, questionId, response: credit ? "-4" : "4", activity: "diagnostic",
  competency: IM, hints, solution: false, n: 1, credit,
});
function evaluate(checks: Attempt[], repeats = 1) {
  const records = { attempts: [attempt("signDiagnostic", "1", false), ...checks], unresolved: [], pending: [],
    teaching: Array.from({ length: repeats }, (_, i) => ({ at: "2" + i, competency: IM, strategy: "s", rule: "", session: "s" })) } as unknown as LearnerRecords;
  return stepFirst("signOriginal", records, "0", deps);
}

test("only two fresh unaided checks of the operation mark repair", () => {
  const first = attempt("signFirst", "3", true);
  for (const insufficient of [[], [first], [first, attempt("signCopy", "4", true)],
    [first, attempt("signCompound", "4", true)], [first, attempt("signSecond", "4", true, 1)]])
    expect(evaluate(insufficient)).toMatchObject({ back: IM, verified: false });
  expect(evaluate([first, attempt("signSecond", "4", true)])).toMatchObject({ back: IM, verified: true });
});

test("a mistake persisting after teaching retries the lesson once and then stops without repair", () => {
  expect(evaluate([attempt("signSecond", "4", false)])).toMatchObject({ teach: IM });
  expect(evaluate([attempt("signSecond", "4", false)], 2)).toMatchObject({ stop: IM });
});

test("an exhausted check pool returns with repair unverified", () => {
  expect(evaluate([])).toEqual({ back: IM, key: "IM:divide:1", verified: false });
  expect(evaluate([attempt("signFirst", "3", true)])).toEqual({ back: IM, key: "IM:divide:1", verified: false });
});

test("the legacy counter charges a right compound answer to each matching key and skips two unreadables", () => {
  const steps = ["−2 × 3 = ?", "−2 × (−3) = ?", "6 ÷ (−3) = ?", "−6 ÷ (−3) = ?"].map(arithmetic);
  const add = promptStep("−5 + 3 = ?", "MATH.number.integer-add")!;
  const content: Record<string, Step[]> = {
    budgetOriginal: [...steps, add], budgetCompound: steps, budgetPart: steps.slice(1),
    budgetUnread: [steps[0]], budgetNext: [add],
  };
  const d: StepFirstDeps = { ...deps, stepsOf: id => content[id],
    candidates: () => ["budgetNext"], askable: () => true, prompt: () => "",
    targetOf: id => id === "budgetNext" ? add.competency : IM };
  const records = { attempts: [attempt("budgetCompound", "1", true)], unresolved: [], teaching: [] } as unknown as LearnerRecords;
  expect(stepFirst("budgetOriginal", records, "0", d)).toBeNull(); // One presentation accounted for four keys.
  records.attempts = [attempt("budgetPart", "3", true)];
  records.unresolved = ["1", "2"].map(at => ({ at, questionId: "budgetUnread" })) as LearnerRecords["unresolved"];
  expect(stepFirst("budgetOriginal", records, "0", d)).toMatchObject({ ask: "budgetNext" });
});

test("the prerequisite walk cannot mark a sign repaired on one check or on a compound answer", async () => {
  const { verifiedArithmeticSupport } = await import("./step-first");
  const records = { attempts: [attempt("signDiagnostic", "1", false), attempt("signFirst", "3", true),
    attempt("signCompound", "4", true)], unresolved: [], pending: [], teaching: [] } as unknown as LearnerRecords;
  expect(verifiedArithmeticSupport("signOriginal", IM, records, "0", "2", deps)).toBe(false);
  records.attempts.push(attempt("signSecond", "5", true));
  expect(verifiedArithmeticSupport("signOriginal", IM, records, "0", "2", deps)).toBe(true);
});

test("a matching sign response preserves the live family question, single retry and referral", async () => {
  const { LabRun } = await import("./lab/drive");
  const { LabChild } = await import("./lab/slips");
  const { recovery, investigateContext } = await import("./intervention");
  const original = "gen:apinvv:3,-3,1,0,4";
  const followup = "gen:apinvv:-1,-1,3,-1,-3";
  const p = problemOf(original)!;
  const run = new LabRun("overlap-retry", new LabChild([], { kind: "immediate" }), { grade: 10, board: "tn" });
  run.answer(original, "original", "year", "attempt", null, { response: "3" });
  const { taughtBefore } = await import("./step-first");
  const { moduleFor } = await import("./content");
  const taught = taughtBefore(run.state().records, p.competency, c => !!moduleFor(c));
  expect(signProbeKey(p.answer, "3", p.steps, taught, p.type)).toBe("IM:divide:1");
  const action = () => {
    const { records, evidence } = run.state();
    return recovery(original, records, evidence, run.now, run.session);
  };
  for (let i = 0; i < 2; i++) {
    const next = action();
    expect(next.phase).toBe("investigate");
    expect(next.question).toBe(followup);
    const context = next.context ?? investigateContext(original);
    expect(context).toBe(investigateContext(original));
    run.answer(followup, "diagnostic", "recovery", next.phase, null, { response: "?", context });
  }
  expect(action()).toMatchObject({ phase: "escalate", question: null });
  expect(action().repaired).toBeUndefined();
  expect(run.state().records.unresolved).toHaveLength(2);
  expect(run.state().records.attempts).toHaveLength(1);
  expect(run.state().records.teaching).toHaveLength(0);
});

test("a previously verified signed recovery keeps its checks and timely solved return (taught by the sign table, which since #547 explains products)", async () => {
  const { rehearse, slipById } = await import("./lab/rehearsal");
  const { scoreRecovery } = await import("../scripts/class10-rehearsal-score");
  const original = "gen:apinvv:-2,-4,2,-3,-2", slip = slipById("signMul");
  const { run } = rehearse(original, slip);
  expect(run.rows.slice(0,6).map(r => r.qid ?? r.prompt)).toEqual([
    original, "gen:ajimul:3,-2", "LESSON sign_table", "gen:ajimul:4,-4", "gen:ajimul:-6,4", original,
  ]);
  expect(run.rows.slice(3,6).every(r => r.right && !r.hints && !r.solution && r.provenance === "computed")).toBe(true);
  expect(scoreRecovery(run.rows, original, slip).passed).toBe(true);
}, 60_000);

// KNOWN FAILURE (18 Dec 2026), marked so CI stays green and alerts when it is fixed: the approval of label_legs_from_theta
// names commit 903bf620, which exists nowhere (PR #471 was closed; the same Codex text came in through #470). Its authorship
// cannot be verified, so the lesson is refused and a general one is taught. It needs re-attribution and a fresh independent
// review (with similarity#scale_base_and_height, similarity#recover_length_scale, cones-spheres#metal_outside_cavity).
// When this test starts passing, test.failing fails: change it back to test().
test.failing("the real approved swapped-leg revision delivers both fresh checks before returning", async () => {
  const { rehearse, slipById } = await import("./lab/rehearsal");
  const { contentHash, explanationRegistry } = await import("./explanation-review");
  const { moduleFor } = await import("./content");
  const original = "gen:anratio:2,6,7,0", skill = "MATH.trigonometry.ratios";
  const strategy = moduleFor(skill)!.strategies.find(s => s.id === "label_legs_from_theta")!;
  const revision = contentHash(skill,strategy);
  expect(revision).toBe("sha256:f2058e9c8f743df29a8352d7241504644c2fe50086c6ddc86ac77a6db6c4f129");
  expect(explanationRegistry().entries.find(e => e.id === skill + "#" + strategy.id)?.revisions
    .find(r => r.contentHash === revision)?.status).toBe("approved");
  const { run } = rehearse(original, slipById("trigSwapLegs"));
  expect(run.rows.slice(0,6).map(r=>r.qid ?? r.prompt)).toEqual([
    original, "gen:anratio:2,1,9,3", "LESSON label_legs_from_theta",
    "gen:anratio:2,5,7,0", "gen:anratio:2,5,7,1:mc", original,
  ]);
  expect(run.state().records.attempts.slice(1,4).every(a => a.context === "topic-check:" + original)).toBe(true);
  expect(run.rows.slice(3,6).every(r => r.right && !r.hints && !r.solution)).toBe(true);
}, 60_000);


test("signed arithmetic in the worked examples retains the exact fractions and radicals", () => {
  const examples = [
    { id: "gen:asline:-1,-2,2,6", key: "(8/3)x + 2/3", lines: [
      "m × x₁ = 8/3 × (−1) = −8/3", "c = y₁ − m·x₁ = −2 − (−8/3) = 2/3",
    ] },
    { id: "gen:apcarteq:0,2,-6,3", key: "(2, −6)", lines: ["x = 3 × (2/3) = 2"] },
    { id: "gen:aslinpar:1,2,5,2", key: "(1 − √3, 1)", lines: [
      "Horizontal change = −2 × √3/2 = −√3", "Vertical change = −2 × 1/2 = −1",
    ] },
  ];
  for (const { id, key, lines } of examples) {
    const problem = problemOf(id)!;
    expect(problem.answer).toBe(key);
    const working = problem.steps.map(step => explainStep(problem, step));
    for (const line of lines) expect(working).toContain(line);
  }
});

test("one unaided right probe is enough to move on from a two-grades-earlier skill in this episode", () => {
  const original = "gen:alglp:0,-1,-6,2";
  const skill = problemOf(original)!.competency;
  const previous = "gen:ajimul:4,-4";
  const followup = "gen:ajidiv:-16,4";
  const text = (id: string) => id === previous ? "4 × (−4) = ?" : "−16 ÷ 4 = ?";
  const choices: StepFirstDeps = {
    ...deps, targetOf: id => id === original ? skill : IM, prompt: text,
    stepsOf: id => [arithmetic(text(id))], candidates: () => [followup], askable: () => true,
  };
  const probe = (answered: Attempt[]) => stepFirst(original, {
    attempts: answered, teaching: [], unresolved: [], pending: [],
  } as unknown as LearnerRecords, "0", choices, { skill: IM, key: "IM:divide:1", size: 16, whole: false });
  const right = { ...attempt(previous, "1", true), context: `step-check:${original}` };
  expect(probe([])).toMatchObject({ ask: followup, stage: "probe" });
  expect(probe([right])).toBeNull();
  expect(probe([{ ...right, context: "step-check:another-problem" }])).toMatchObject({ ask: followup });
  expect(probe([{ ...right, hints: 1 }])).toMatchObject({ ask: followup });
  expect(probe([{ ...right, credit: false }])).toMatchObject({ ask: followup });
});

test("a mixed-sign product in the GCD problem exposes a lost minus before a positive product can clear the skill", async () => {
  const { rehearse, slipById } = await import("./lab/rehearsal");
  const { run } = rehearse("gen:alglp:0,-1,-6,2", slipById("signMul"));
  const firstProbe = run.rows[1];
  expect(firstProbe.activity).toBe("diagnostic");
  expect(firstProbe.right).toBe(false);
  expect(firstProbe.fired).toContain("signMul");
  const beforeReturn = run.rows.slice(2, run.rows.findIndex((r, i) => i > 0 && r.activity === "original"));
  expect(beforeReturn.filter(r => r.prompt.startsWith("LESSON")).map(r => r.active)).toEqual([IM]);
  expect(beforeReturn.filter(r => r.qid).map(r => [r.qid, r.right, r.hints])).toEqual([
    ["gen:ajimul:-12,9", true, 0], ["gen:ajimul:8,-12", true, 0],
  ]);
}, 60_000);

test("a choice carry prediction follows the linked sum and the served option order", () => {
  const p = problemOf("gen:ahconv:24,0,2,0")!;
  const options = p.options!;
  for (const served of [options, [...options].reverse()]) {
    const yes = "AB"[served.indexOf("Yes, it is right-angled")];
    const no = "AB"[served.indexOf("No, it is not right-angled")];
    expect(carryProbe(yes, no, p.steps, available, served)?.key).toBe("MA:add:carry");
    expect(carryProbe(yes, no, p.steps, () => false, served)).toBeNull();
    expect(carryProbe(yes, no, p.steps.map(step => ({ ...step, from: undefined })), available, served)).toBeNull();
    expect(carryProbe(yes, yes, p.steps, available, served)).toBeNull();
    expect(carryProbe(yes, "C", p.steps, available, served)).toBeNull();
  }
});

test("a wrong option unreachable by missing a carry does not nominate addition", () => {
  // The longest side is longer than the hypotenuse of the original triple.
  // Losing a carry makes the sum smaller still and cannot imply equality.
  const p = problemOf("gen:ahconv:24,1,2,0")!;
  const yes = "AB"[p.options!.indexOf("Yes, it is right-angled")];
  expect(p.answer).not.toBe(yes);
  expect(carryProbe(p.answer, yes, p.steps, available, p.options)).toBeNull();
});

test("the same triangle choice preserves timely recovery for each competing mistake", async () => {
  const { rehearse, slipById } = await import("./lab/rehearsal");
  const { scoreRecovery } = await import("../scripts/class10-rehearsal-score");
  for (const id of ["gen:ahconv:24,0,2,0", "gen:ahconv:22,0,2,0"]) {
    const original = problemOf(id)!;
    for (const name of ["dropCarry", "skipTensProduct", "squareBothSidesAddLengths"]) {
      const slip = slipById(name);
      const { run } = rehearse(id, slip, 60, { grade: 10 });
      const rows = run.rows;
      expect(original.options!["AB".indexOf(rows[0].response!)]).toBe("No, it is not right-angled");
      const probe = rows.findIndex(row => row.activity === "diagnostic" && row.prompt === "882 + 94 = ?");
      expect(probe).toBeGreaterThan(0);
      expect(rows[probe].right).toBe(name !== "dropCarry");
      const lesson = rows.findIndex(row => row.active === MDAS && row.phase === "chapter");
      if (name === "dropCarry") {
        expect(lesson).toBeGreaterThan(probe);
        const checks = rows.slice(lesson + 1, lesson + 3);
        expect(checks.map(row => row.prompt)).toEqual(["785 + 26 = ?", "180 + 721 = ?"]);
        expect(checks.every(row => row.right && !row.hints && !row.solution && row.provenance === "computed")).toBe(true);
        expect(rows[lesson + 3]).toMatchObject({ qid: id, right: true });
        const { recovery } = await import("./intervention");
        const state = run.state();
        expect(recovery(id, state.records, state.evidence, run.now, run.session).repaired).toBe(MDAS);
      } else {
        expect(lesson).toBe(-1);
      }
      expect(scoreRecovery(rows, id, slip).passed).toBe(true);
    }
  }
}, 120_000);
