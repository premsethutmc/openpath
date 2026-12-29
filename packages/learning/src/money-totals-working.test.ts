import { describe, expect, test } from "bun:test";
import blueprints from "../../../content/learning/blueprints.v1.json";
import { isCorrect, misconceptionOf, question, type Module, type Strategy } from "./content";
import { chapterExplanation, contentHash, addressedMisconception } from "./explanation-review";
import { figureDraw } from "./figure-marks";
import { gradeOfQuestion, inPool, phaseOf, problemKeyOf, problemOf } from "./families";
import { synthesise, fromTemplate, type Blueprint } from "./library";
import { lessonBlocks, teachingEligibility, workingProblems } from "./teaching-contract";
import { guidedItem, blockCheck } from "./intervention";
import { diagnose } from "./diagnostic";
import { independentAttempt } from "./evidence";
import { verifiedArithmeticSupport, type StepFirstDeps } from "./step-first";
import { lessonExposureIds, questionExposureIds, taughtExposureKeys } from "./teaching-exposure";
import { presentedProblems } from "./skill-units";
import { readRecords, type Attempt, type LearnerRecords } from "./records";

const SKILL = "MATH.measurement.money-totals";
const bp = blueprints.blueprints.find(b => b.competency === SKILL) as Blueprint;
const m = synthesise(bp, blueprints.version);
const strategy = (id: string) => id === "chapter" ? chapterExplanation(m) : m.strategies.find(s => s.id === id)!;
const isolated = (s: Strategy): Module => ({ ...m, chapter: [], strategies: [s] });
const record = (id: string, at: string, fields: Partial<Attempt> = {}): Attempt => ({
  id: at, at, session: "money-test", competency: SKILL, questionId: id, response: question(id).answer,
  activity: "check", hints: 0, solution: false, n: 1, credit: true, ...fields,
});
const records = (attempts: Attempt[] = []): LearnerRecords => ({ ...readRecords("money-test",[]), attempts });

describe("money-totals replacements", () => {
  test("the approved line and undecided worked lesson keep their complete review identity", () => {
    const old = fromTemplate("aamoney", SKILL, blueprints.version);
    for (const id of ["line", "worked_steps"]) expect(strategy(id)).toEqual(old.strategies.find(s => s.id === id)!);
    expect(contentHash(SKILL, strategy("line"))).toBe("sha256:973f99a5f2d5b07cdd8b84f32acebcb77e7eceaf4f0e152f0c7bbdae9ed38fe7");
    expect(strategy("line").screens[0].widget?.jumps).toEqual([[0,20],[20,30],[30,31],[31,32],[32,33]]);
    expect(m.diagnostics).toEqual(old.diagnostics);
    expect(m.practice).toEqual(old.practice);
    expect(m.transfer).toEqual(old.transfer);
    expect(m.retention).toEqual(old.retention);
  });

  test("every screen is complete, checked, pictured and available at the introductory grade", () => {
    for (const id of ["chapter", "check_what_it_uses", "spot_the_mistake"]) {
      const s = strategy(id);
      expect(teachingEligibility(m, s)).toMatchObject({ eligible: true, review: "machine-checked" });
      for (const sc of s.screens) {
        expect(workingProblems(sc, s, problemOf(sc.instance!)!)).toEqual([]);
        expect(inPool(sc.instance!)).toBe(true);
        expect((gradeOfQuestion(sc.instance!) ?? 1) <= 1).toBe(true);
        const blocks = lessonBlocks(isolated(s), [], 1);
        const b = blocks.find(b => b.title === sc.title)!;
        expect(b.instance).toBe(sc.instance!);
        expect(b.worked?.verified).toBe(true);
        expect(b.worked?.steps.map(x => x.expression)).toEqual(sc.math!.slice(1));
        expect(figureDraw(sc.widget!)?.as).toBe("marks");
      }
    }
  });

  test("the displayed steps match independent hand-worked examples", () => {
    expect(m.chapter[0].math?.slice(1)).toEqual(["₹0 + ₹2 = ₹2", "₹2 + ₹2 = ₹4", "₹4 + ₹2 = ₹6"]);
    expect(m.chapter[1].math?.slice(1)).toEqual([
      "Coin 1: ₹0 + ₹2 = ₹2", "Coin 2: ₹2 + ₹2 = ₹4", "Coin 3: ₹4 + ₹2 = ₹6",
      "Coin 4: ₹6 + ₹2 = ₹8", "Coin 5: ₹8 + ₹2 = ₹10", "5 ₹2 coins make ₹10.",
    ]);
    expect(m.chapter[2].math?.slice(1)).toEqual([
      "Start with ₹10.", "Coin 1: ₹10 + ₹2 = ₹12", "Coin 2: ₹12 + ₹2 = ₹14", "Coin 3: ₹14 + ₹2 = ₹16",
      "Coin 4: ₹16 + ₹2 = ₹18", "4 ₹2 coins were added.",
    ]);
    expect(m.chapter[3].widget?.items).toEqual([5,5,2,2,2]);
    expect(m.chapter[4].widget?.items).toEqual([5,5,5,1]);
    expect(m.chapter[3].math?.slice(1)).toEqual(["₹0 + ₹5 = ₹5", "₹5 + ₹5 = ₹10", "₹10 + ₹2 = ₹12", "₹12 + ₹2 = ₹14", "₹14 + ₹2 = ₹16", "This collection makes ₹16."]);
    expect(m.chapter[4].math?.slice(1)).toEqual(["₹0 + ₹5 = ₹5", "₹5 + ₹5 = ₹10", "₹10 + ₹5 = ₹15", "₹15 + ₹1 = ₹16", "This collection makes ₹16."]);
    expect(m.chapter[5].widget?.jumps).toEqual([[12,13],[13,14],[14,15],[15,16],[16,17],[17,18],[18,19]]);
    expect(strategy("spot_the_mistake").screens[0].math?.slice(1)).toEqual(["₹0 + ₹10 = ₹10", "₹10 + ₹2 = ₹12", "₹12 + ₹1 = ₹13"]);
    expect(addressedMisconception(strategy("spot_the_mistake"))).toBe("count-coins");
  });

  test("candidate order never replaces only the question of the authored chapter", () => {
    for (const grade of [1,2,3]) for (const candidates of [m.practice, [...m.practice].reverse()]) {
      const blocks = lessonBlocks({ ...m, strategies: [] }, candidates, grade);
      expect(blocks).toHaveLength(6);
      expect(blocks.map(b => b.instance)).toEqual(m.chapter.map(s => s.instance ?? null));
      for (const b of blocks) expect(b.worked?.verified).toBe(true);
    }
  });

  for (const [id, correct, counted, missed] of [
    ["chapter",11,3,10], ["check_what_it_uses",7,3,6], ["spot_the_mistake",17,4,16],
  ] as const) test(id + ": fresh phases, both errors, and the actual guided/check selector", () => {
    const s = strategy(id), q = question(s.check);
    expect(isCorrect(q, String(correct))).toBe(true);
    expect(misconceptionOf(q, String(counted))?.id).toBe("count-coins");
    expect(misconceptionOf(q, String(missed))?.id).toBe("missed-one");
    expect(phaseOf(s.guided)).toBe("practice"); expect(phaseOf(s.check)).toBe("check");
    for (const qid of [s.guided,s.check]) expect(inPool(qid)).toBe(true);
    const all = [...new Set(s.screens.map(sc => sc.instance!)) ,s.guided,s.check];
    expect(new Set(all.map(problemKeyOf)).size).toBe(all.length);
    expect(guidedItem(m,s,records())).toBe(s.guided);
    expect(blockCheck(m,s,records())).toBe(s.check);
    const seen = records([record(s.guided + ":mc","1")]);
    const next = guidedItem(m,s,seen)!;
    expect(problemKeyOf(next)).not.toBe(problemKeyOf(s.guided));
    expect(problemOf(next)?.family).toBe("aamoney");
    const recheck = blockCheck(m,s,records([record(s.check+":mc","1")]))!;
    expect(problemKeyOf(recheck)).not.toBe(problemKeyOf(s.check));
    expect(problemOf(recheck)?.family).toBe("aamoney");
  });

  test("a repeated example may span chapter screens but cannot become an assessment", () => {
    const copy = structuredClone(bp);
    copy.chapterRecheck!.check = copy.chapter[3].instance! + ":mc";
    expect(() => synthesise(copy,blueprints.version)).toThrow();
    const stolen = structuredClone(bp);
    stolen.chapter[3].instance = strategy("line").check;
    expect(() => synthesise(stolen,blueprints.version)).toThrow();
  });

  test("the diagnostic distinguishes counting pieces from leaving out the last coin", () => {
    const id = m.diagnostics[0], p = problemOf(id)!;
    const counted = diagnose(m,[record(id,"1",{response:String(p.bugs.find(b => b.id === "count-coins")!.predict),credit:false,activity:"diagnostic"})]);
    const missed = diagnose(m,[record(id,"1",{response:String(p.bugs.find(b => b.id === "missed-one")!.predict),credit:false,activity:"diagnostic"})]);
    expect(counted.posterior.conceptual).toBeGreaterThan(missed.posterior.conceptual);
    expect(missed.posterior.procedural).toBeGreaterThan(counted.posterior.procedural);
  });

  test("a different family cannot make a worked coin collection fresh", () => {
    // The chapter works [5,5,5,1] = 16 as another way to make the amount. aamoney:43,0 shows those very coins.
    const s = structuredClone(strategy("spot_the_mistake")), r = records();
    r.teaching.push({at:"2",competency:SKILL,strategy:s.id,rule:"test",session:"money-test"});
    expect(taughtExposureKeys(r).has("gen:aamoney:43,0")).toBe(true);
    expect(taughtExposureKeys(r).has("gen:aamoney:1,0")).toBe(false); // [10,5,1] also totals 16, but is a different collection
    expect(presentedProblems(r,() => m).has(problemKeyOf("gen:aamoney:43,0"))).toBe(true);
    expect(presentedProblems(records([record("gen:aaways:0,20","1")]),() => m).has(problemKeyOf("gen:aamoney:43,0"))).toBe(true);
    s.check = "gen:aamoney:43,0";
    const context = {...m,strategies:m.strategies.map(old => old.id === s.id ? s : old)};
    expect(teachingEligibility(context,s).violations).toContain("check repeats a worked money collection under another question ID");
    const replacement = blockCheck(context,s,r)!;
    expect(problemOf(replacement)?.family).toBe("aamoney");
    expect(problemKeyOf(replacement)).not.toBe(problemKeyOf(s.check));
    s.guided = "gen:aamoney:43,0";
    const guided = guidedItem(context,s,r)!;
    expect(problemKeyOf(guided)).not.toBe(problemKeyOf(s.guided));
  });

  for (const [name, id, alter] of [
    ["missing intermediate total", "spot_the_mistake", (s: Strategy) => { s.screens[0].math!.splice(2,1); s.screens[0].why!.splice(1,1); }],
    ["different picture with the same total", "spot_the_mistake", (s: Strategy) => { s.screens[0].widget!.items = [5,5,2,1]; }],
    ["money labels too small for the phone", "spot_the_mistake", (s: Strategy) => { delete s.screens[0].widget!.fontSize; }],
    ["right answer without working", "spot_the_mistake", (s: Strategy) => { s.screens[0].math!.splice(1,3,"Not 3, but 13"); }],
    ["missing working marker", "spot_the_mistake", (s: Strategy) => { delete s.screens[0].working; }],
    ["renamed example as check", "spot_the_mistake", (s: Strategy) => { s.check = s.screens[0].instance! + ":w"; }],
    ["counting coins gives the correct answer", "spot_the_mistake", (s: Strategy) => { s.guided = "gen:aamoney:6,0"; }],
    ["retention used as an immediate check", "spot_the_mistake", (s: Strategy) => { s.check = "gen:aamoney:22,0"; }],
    ["same example and guided question", "check_what_it_uses", (s: Strategy) => { s.guided = s.screens[0].instance!; }],
    ["coin count replaced by rupees", "chapter", (s: Strategy) => { s.screens[1].math![6] = "10 ₹2 coins make ₹10."; }],
    ["starting money counted as an added coin", "chapter", (s: Strategy) => { s.screens[2].math![6] = "5 ₹2 coins were added."; }],
    ["missing repeated coin", "chapter", (s: Strategy) => { s.screens[3].widget!.items = [5,5,2,2]; }],
    ["prices start at the smaller number", "chapter", (s: Strategy) => { s.screens[5].widget!.from = 7; }],
    ["price jump omitted", "chapter", (s: Strategy) => { (s.screens[5].widget!.jumps as number[][]).pop(); }],
    ["screen order changed", "chapter", (s: Strategy) => { [s.screens[1],s.screens[2]] = [s.screens[2],s.screens[1]]; }],
  ] as const) test("rejects " + name, () => {
    const s = structuredClone(strategy(id)); alter(s);
    expect(teachingEligibility(isolated(s),s).eligible).toBe(false);
  });

  test("two fresh unaided post-lesson checks are required for each money error", () => {
    const original = "gen:aamoney:23,0", first = "gen:aamoney:28,0", second = "gen:aamoney:30,0";
    const deps: StepFirstDeps = {
      taught: () => true, stepsOf: () => [], candidates: () => [], askable: () => true,
      target: s => s, targetOf: () => SKILL, prompt: id => question(id).prompt,
      independent: independentAttempt, right: a => a.credit === true, choice: id => question(id).type === "choice",
      lessonExamples: () => lessonExposureIds(m,strategy("spot_the_mistake")),
      exposureIds: questionExposureIds,
      detects: (a,id) => {
        const bug = problemOf(a.questionId)?.bugs.find(b => String(b.predict) === a.response)?.id;
        const p = problemOf(id); return !!bug && p!.bugs.some(b => b.id === bug && b.predict !== null && String(b.predict) !== p!.answer);
      },
    };
    for (const wrong of ["4","13"]) { // [10,2,1,1]: count pieces / omit final ₹1
      const evaluate = (checks: Attempt[]) => {
        const r = records([record(original,"1",{ response: wrong, credit: false }),...checks]);
        r.teaching.push({ at: "2", competency: SKILL, strategy: "spot_the_mistake", rule: "test", session: "money-test" });
        return verifiedArithmeticSupport(original,SKILL,r,"0","2",deps);
      };
      expect(evaluate([record(first,"3")])).toBe(false);
      expect(evaluate([record(first,"3"),record(second,"4")])).toBe(true);
      for (const changed of [{hints:1},{solution:true},{n:2},{activity:"guided" as const},{credit:false}])
        expect(evaluate([record(first,"3"),record(second,"4",changed)])).toBe(false);
      expect(evaluate([record(first,"3"),record(first,"4")])).toBe(false);
      expect(evaluate([record(first,"1.5"),record(second,"4")])).toBe(false);
      expect(evaluate([record(first,"3"),record(first+":mc","4")])).toBe(false);
      expect(evaluate([record(first,"3"),record(strategy("spot_the_mistake").screens[0].instance!,"4")])).toBe(false);
      expect(evaluate([record(first,"3"),record("gen:aamoney:43,0","4")])).toBe(false); // worked through aaways
      const previouslyShown = records([record(original,"1",{response:wrong,credit:false}),record("gen:aaways:0,20","1.5"),record(first,"3"),record("gen:aamoney:43,0","4")]);
      expect(verifiedArithmeticSupport(original,SKILL,previouslyShown,"0","2",{...deps,lessonExamples:()=>[]})).toBe(false);
    }
  });
});
