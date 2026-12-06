import { expect, test } from "bun:test";
import { signProbeKey, carryProbe, stepFirst, type StepFirstDeps } from "./step-first";
import { IM, MDAS, promptStep, type Step } from "./step-check";
import { independentAttempt } from "./evidence";
import { problemOf } from "./families";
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
  expect(evaluate([attempt("signSecond", "4", false)])).toMatchObject({ teach: IM });
  expect(evaluate([attempt("signSecond", "4", false)], 2)).toMatchObject({ stop: IM });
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
