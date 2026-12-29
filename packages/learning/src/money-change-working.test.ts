import { describe, expect, test } from "bun:test";
import { answerFeedback } from "./answer-feedback";
import { isCorrect, misconceptionOf, question, type Strategy } from "./content";
import { addressedMisconception } from "./explanation-review";
import { diagnose } from "./diagnostic";
import { synthesise, type Blueprint } from "./library";
import blueprints from "../../../content/learning/blueprints.v1.json";
import { figureDraw } from "./figure-marks";
import { gradeOfQuestion, inPool, phaseOf, problemKeyOf, problemOf } from "./families";
import { helpMethods, stepsHelp } from "./step-help";
import type { Attempt } from "./records";
import { lessonBlocks, teachingEligibility, workingProblems } from "./teaching-contract";

const SKILL = "MATH.measurement.money-change";
const m = synthesise(blueprints.blueprints.find(b => b.competency === SKILL) as Blueprint, blueprints.version);
const lessons = [
  ["worked_steps", 53, 60, 100, 7, 40, 47, 33, 3, 167],
  ["shopkeeper", 26, 30, 50, 4, 20, 24, 48, 8, 152],
  ["spot_the_mistake", 37, 40, 50, 3, 10, 13, 39, 9, 61],
  ["check_what_it_uses", 22, 30, 50, 8, 20, 28, 25, 5, 75],
] as const;
const get = (id: string) => m.strategies.find(s => s.id === id)!;
const lessonOnly = (s: Strategy) => ({ ...m, chapter: [], strategies: [s] });
const first = (s: Strategy) => s.screens[0];

describe("Class 2 change is taught by counting up", () => {
  for (const [id, start, next, paid, a, b, change, right, stopped, added] of lessons) {
    test(id + ": actual lesson, line, renderer marks, pool phases and feedback agree", () => {
      const s = get(id), sc = first(s), p = problemOf(sc.instance!)!;
      expect(p.steps[0].op).toBe("subtract"); // diagnostic arithmetic remains unchanged
      expect(workingProblems(sc, s, p)).toEqual([]);
      expect(teachingEligibility(m, s).eligible).toBe(true);
      // Independent, hand-worked cases; do not import a diagram or lesson generator as the oracle.
      expect(sc.math?.slice(1)).toEqual([`₹${start} + ₹${a} = ₹${next}`, `₹${next} + ₹${b} = ₹${paid}`, `₹${a} + ₹${b} = ₹${change} change`]);
      const rendered = lessonBlocks(lessonOnly(s), [], 2).find(b => b.instance === sc.instance);
      expect(rendered?.worked?.source).toBe("working");
      expect(rendered?.worked?.steps).toHaveLength(3);
      expect(sc.widget?.jumps).toEqual([[start, next], [next, paid]]);
      const d = figureDraw(sc.widget!);
      if (d?.as !== "marks") throw new Error("number line not drawn");
      expect(d.marks.filter(x => x.tag === "path")).toHaveLength(2);
      expect(d.marks.filter(x => x.tag === "text").flatMap(x => x.kids)).toEqual([String(start), String(next), String(paid), `+₹${a}`, `+₹${b}`]);
      for (const [q, phase] of [[sc.instance!, "practice"], [s.guided, "practice"], [s.check, "check"]] as const) {
        expect(inPool(q)).toBe(true);
        expect(phaseOf(q)).toBe(phase);
        expect((gradeOfQuestion(q) ?? 2) <= 2).toBe(true);
      }
      expect(helpMethods(s.guided)).toEqual(["Counting up"]);
      expect(stepsHelp(s.guided)?.map(step => step.shown)).toHaveLength(3);
      expect(stepsHelp(s.guided)?.every(step => !!step.ask)).toBe(true);
      expect(stepsHelp(s.guided)?.[2].shown).toMatch(/^₹[0-9]+ \+ ₹[0-9]+ = ₹[0-9]+ change$/);
      const q = question(s.check);
      expect(isCorrect(q, String(right))).toBe(true);
      expect(isCorrect(q, String(stopped))).toBe(false);
      expect(isCorrect(q, String(added))).toBe(false);
      expect(misconceptionOf(q, String(stopped))?.hypothesis).toBe("procedural");
      expect(misconceptionOf(q, String(added))?.hypothesis).toBe("conceptual");
      expect(answerFeedback(q, String(stopped))?.principle).toContain("add both jumps");
      expect(answerFeedback(q, String(added))?.principle).toContain("Add the jumps, not the two amounts.");
    });
  }

  test("examples and checks do not repeat in another form or phase", () => {
    const ids = [...m.strategies.flatMap(s => [...s.screens.flatMap(sc => sc.instance ? [sc.instance] : []), s.guided, s.check]), ...m.diagnostics, ...m.practice, ...m.transfer, ...m.retention];
    expect(new Set(ids.map(problemKeyOf)).size).toBe(ids.length);
  });

  test("single-jump boundary help does not invent a zero jump", () => {
    expect(stepsHelp("gen:abchange:48,2")?.map(s => s.shown)).toEqual(["The one jump is ₹2 change."]);
    expect(stepsHelp("gen:abchange:20,3")?.map(s => s.shown)).toEqual(["The one jump is ₹80 change."]);
  });

  test("a choice question offers both slips and sends each to its own feedback", () => {
    const q = question(get("spot_the_mistake").check + ":mc");
    for (const [amount, phrase] of [[9, "add both jumps"], [61, "not the two amounts"]] as const) {
      const i = q.options!.indexOf(String(amount));
      expect(i).toBeGreaterThanOrEqual(0);
      expect(answerFeedback(q, "ABCD"[i])?.principle).toContain(phrase);
    }
  });

  test("the two-jump worked recovery lesson explicitly targets stopping at ten, not borrowing", () => {
    const worked = get("worked_steps");
    expect(addressedMisconception(worked)).toBe("stopped-at-ten");
    const key = question(worked.check);
    expect(misconceptionOf(key, "3")?.id).toBe("stopped-at-ten");
    expect(misconceptionOf(key, "167")?.id).toBe("added");
  });

  test("the diagnostic distinguishes the slips without changing routing", () => {
    // The real module already asks this diagnostic: 17 paid with 50, meaning a stop at 20 gives 3.
    const qid = "gen:abchange:17,2";
    const attempt = (response: string): Attempt => ({
      id: "change-test", at: "2026-12-21T00:00:00Z", session: "s", questionId: qid, response,
      activity: "diagnostic", competency: SKILL, hints: 0, solution: false, n: 1, credit: false,
    });
    const stopping = diagnose(m, [attempt("3")]), adding = diagnose(m, [attempt("67")]);
    expect(stopping.posterior.procedural).toBeGreaterThan(adding.posterior.procedural);
    expect(adding.posterior.conceptual).toBeGreaterThan(stopping.posterior.conceptual);
  });

  for (const [label, change] of [
    ["missing second equation", (s: Strategy) => { first(s).math!.splice(2, 1); first(s).why!.splice(1, 1); }],
    ["wrong midpoint", (s: Strategy) => { first(s).math![1] = "₹53 + ₹7 = ₹61"; }],
    ["ordinary subtraction instead of both jumps", (s: Strategy) => { first(s).math!.splice(1, 3, "₹100 − ₹53 = ₹47 change"); }],
    ["missing line arrow", (s: Strategy) => { first(s).widget!.jumps = [[53, 60]]; }],
    ["mislabelled arrow", (s: Strategy) => { first(s).widget!.jumpLabels = ["+₹40", "+₹7"]; }],
    ["repeated worked check, changed to MC", (s: Strategy) => { s.check = first(s).instance! + ":mc"; }],
    ["zero-length second jump", (s: Strategy) => { first(s).instance = "gen:abchange:48,2"; }],
    ["round price with no first jump", (s: Strategy) => { first(s).instance = "gen:abchange:20,3"; }],
    ["check drawn from practice", (s: Strategy) => { s.check = "gen:abchange:34,2"; }],
    ["check only needs one jump", (s: Strategy) => { s.check = "gen:abchange:42,2"; }],
    ["missing checked working marker", (s: Strategy) => { delete first(s).working; }],
  ] as const) test("rejects " + label, () => {
    const s = structuredClone(get("worked_steps"));
    change(s);
    expect(teachingEligibility(lessonOnly(s), s).eligible).toBe(false);
  });
});
