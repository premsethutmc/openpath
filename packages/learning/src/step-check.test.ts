/** step-check@1, operation-tags@1, assisted-first@1 (Class 10 recovery audit, Nov 2026). */
import { describe, expect, test } from "bun:test";
import { problemOf } from "./families.ts";
import { question } from "./content.ts";
import { arithmeticTag, IA, IM, LDIV, MMUL, MT } from "./step-check.ts";
import { investigateContext, moduleState, questionSupports, recovery, type Established } from "./intervention.ts";
import { learnerState, make } from "./session.ts";
import { boardFor } from "./curricula.ts";
import type { LearningRecord } from "./records.ts";

function learner(grade: number) {
  const events: LearningRecord[] = []; let now = Date.parse("2026-11-02T09:00:00Z");
  const ctx = () => ({ learnerId: "syn-step", sessionId: "s1", at: new Date((now += 60_000)).toISOString() });
  events.push(make.enrol(ctx(), grade, "2026-27", boardFor("tn", grade)!) as LearningRecord);
  const answer = (qid: string, response: string, activity: "original" | "practice" | "diagnostic", o: { hints?: number; solution?: boolean; context?: string } = {}) => events.push(make.attempt(ctx(), qid, response, activity, o) as LearningRecord);
  const state = () => learnerState("syn-step", events, now, { currentSession: "s1" });
  const rec = (qid: string) => { const s = state(); return recovery(qid, s.records, s.evidence, now, "s1"); };
  const module = (c: string, est: Established | null) => { const s = state(); return moduleState(c, s.records, s.evidence(c), now, "s1", est); };
  const teach = (c: string, strategy: string) => events.push(make.teach(ctx(), c, strategy, "test") as LearningRecord);
  return { answer, rec, module, teach, state };
}

describe("arithmetic inside another problem", () => {
  test("the three-digit story keeps its meaning and names the regrouping step", () => {
    const q = problemOf("gen:aastsub:2,86")!;
    expect(q.steps.map(s => s.competency)).toEqual(["MATH.number.subtraction", "MATH.number.subtraction-regroup"]);
    expect(questionSupports("gen:aastsub:2,86", learner(3).state().records).map(s => s.id)).toContain("MATH.number.subtraction-regroup");
  });

  test("a rational midpoint uses fraction addition and a rational product keeps its own method", () => {
    const id = "gen:ajrline:1,-3,2,1,9";
    expect(questionSupports(id, learner(9).state().records).map(s => s.id)).toContain("MATH.number.fraction-add");
    const product = problemOf("gen:ajrq:8,9,-1,8,2")!;
    expect(product.steps.some(s => s.competency === "MATH.number.fraction-add")).toBe(false);
  });

  test("a two-step equation declares a regrouping only when needed and retains its division fact", () => {
    const id = "gen:lin:3,4,9";
    const steps = problemOf(id)!.steps;
    expect(steps[0]).toMatchObject({ competency: "MATH.algebra.linear-equations", uses: "MATH.number.subtraction-regroup", inputs: [31, 4] });
    expect(steps[1]).toMatchObject({ competency: "MATH.number.multiplication-tables", inputs: [27, 3] });
    const supports = questionSupports("gen:lin:2,5,3", learner(7).state().records).map(s => s.id);
    expect(problemOf("gen:lin:2,17,11")!.steps[0]).not.toHaveProperty("uses");
    expect(supports).toContain("MATH.number.multiplication-tables");
    expect(supports).not.toContain("MATH.number.fraction-add");
  });

  test("the circle work names a decimal product only where one is used", () => {
    const step = (id: string, name: string) => problemOf(id)!.steps.find(s => s.id === name);
    expect(step("gen:airing:16,4", "area")).toMatchObject({ inputs: ["3.14", 144], uses: "MATH.number.decimal-product" });
    expect(step("gen:aiwheel:3,57,1", "cm")).toMatchObject({ inputs: ["75.24", 100], uses: "MATH.number.decimal-product" });
    expect(step("gen:aiwheel:1,25,1", "cm")).not.toMatchObject({ uses: "MATH.number.decimal-product" });
  });

  test("a borrow between four-digit endpoints is a column subtraction", () => {
    const q = problemOf("gen:adbetw:8896,4")!;
    expect(q.steps[0]).toMatchObject({ inputs: [8900, 8896], value: 4, competency: "MATH.number.multi-digit-add-subtract" });
    expect(questionSupports("gen:adbetw:8896,4", learner(4).state().records).map(s => s.id)).toContain("MATH.number.multi-digit-add-subtract");
  });
});

describe("operation-tags@1", () => {
  test("a step is tagged by the operation it performs", () => {
    expect(arithmeticTag({ op: "multiply", inputs: [4, -20], value: -80 })).toBe(IM);
    expect(arithmeticTag({ op: "subtract", inputs: [16, -80], value: 96 })).toBe(IA);
    expect(arithmeticTag({ op: "multiply", inputs: [7, 8], value: 56 })).toBe(MT);
    expect(arithmeticTag({ op: "multiply", inputs: [6, 16], value: 96 })).toBe(MMUL);
    expect(arithmeticTag({ op: "divide", inputs: [2400, 75], value: 32 })).toBe(LDIV);
    expect(arithmeticTag({ op: "divide", inputs: [56, 7], value: 8 })).toBe(MT);
  });
  test("4 × (−20) in a discriminant is integer multiplication, and recovery can check it", () => {
    expect(problemOf("gen:disc:-4,-20")!.steps.find((s) => s.id === "four-q")!.competency).toBe(IM);
    expect(questionSupports("gen:disc:-4,-20", learnerState("x", [], Date.now()).records).map((s) => s.id)).toContain(IM);
  });
  test("a multi-digit product tagged as a times-table fact is multi-digit multiplication", () => {
    expect(problemOf("gen:avprop:2,4,4,2")!.steps.find((s) => s.id === "extremes")!.competency).toBe(MMUL);
  });
});

describe("operation-tags@2", () => {
  test("a signed step inside factorising stays factorising and records the integer arithmetic it uses", () => {
    const steps = problemOf("gen:factor:8,-9")!.steps;
    const product = steps.find((s) => s.id === "product")!;
    expect(product.competency).toBe("MATH.algebra.factorisation");
    expect(product.uses).toBe(IM);
    expect(steps.find((s) => s.id === "box")!.uses).toBe(IA);
    expect(questionSupports("gen:factor:8,-9", learnerState("x", [], Date.now()).records).filter((s) => s.type === "uses").map((s) => s.id)).toEqual(expect.arrayContaining([IM, IA]));
  });
});

describe("assisted-first@1", () => {
  for (const o of [{ hints: 1 }, { solution: true }]) test(`a first answer right with ${JSON.stringify(o)} is solved with help`, () => {
    const l = learner(10);
    l.answer("gen:disc:-4,-20", question("gen:disc:-4,-20").answer, "original", o);
    const r = l.rec("gen:disc:-4,-20");
    expect(r.phase).toBe("solved_after_help");
    expect(r.reason).not.toBe("Solved on your own.");
  });
  test("an unaided right first answer is still solved on your own", () => {
    const l = learner(10);
    l.answer("gen:disc:-4,-20", "2", "original");
    expect(l.rec("gen:disc:-4,-20").phase).toBe("solved");
  });
});

describe("step-check@1", () => {
  test("tables shown on other facts: a wrong 126 ÷ 7 asks the exact fact it uses, and teaches it after two wrong", () => {
    const l = learner(5);
    for (const [q, a] of [["mt-d2", "42"], ["gen:mul:9,6", "54"], ["gen:mul:4,3", "12"], ["gen:mul:6,6", "36"]]) l.answer(q, a, "practice");
    l.answer("gen:ldiv:18,7", "19", "original");
    // the learner's own wrong fact: 7 × 8 = 54; everything else right
    const reply = (q: string) => (/7 × 8|8 × 7|56 ÷|× [78] = 56|[78] × \? = 56/.test(question(q).prompt) ? (/= 56/.test(question(q).prompt) ? "9" : "54") : question(q).answer);
    const asked: string[] = []; let taughtTables = false; let r = l.rec("gen:ldiv:18,7");
    for (let i = 0; i < 40 && !taughtTables; i++) {
      if (r.phase === "investigate" && r.question) { asked.push(r.question); l.answer(r.question, reply(r.question), "diagnostic", { context: r.context ?? investigateContext("gen:ldiv:18,7") }); }
      else if ((r.phase === "support" || r.phase === "teach") && r.active) {
        if (r.active === MT && r.established?.id?.startsWith("step:")) { taughtTables = true; break; }
        const ms = l.module(r.active, r.established ?? null);
        if (ms.question) { asked.push(ms.question); l.answer(ms.question, reply(ms.question), "practice"); }
        else if (ms.phase === "chapter") l.teach(r.active, (ms as { strategy?: { id: string } }).strategy?.id ?? "x");
        else break;
      } else break;
      r = l.rec("gen:ldiv:18,7");
    }
    expect(asked.some((q) => /7 × 8|8 × 7|56 ÷ [78]/.test(question(q).prompt))).toBe(true);
    expect(taughtTables).toBe(true);
    expect(r.established?.id).toMatch(/^step:MT:7x8/);
  }, 60_000);
});

describe("confirm-step@1", () => {
  test("a discriminant reading that names no cause checks subtracting a negative on its own before teaching integer addition", () => {
    const l = learner(10);
    // 4 × (−20) taken as 80: the same answers fit a lost product sign and a subtracted negative
    l.answer("gen:disc:-4,-20", "0", "original");
    let r = l.rec("gen:disc:-4,-20");
    for (let i = 0; i < 3 && r.phase === "investigate" && r.question; i++) { l.answer(r.question, "0", "diagnostic", { context: r.context ?? investigateContext("gen:disc:-4,-20") }); r = l.rec("gen:disc:-4,-20"); }
    expect(r.phase).toBe("support");
    expect(r.active).toBe(IA);
    const q = r.established?.confirm;
    expect(q).toBeTruthy();
    expect(question(q!).prompt).toMatch(/− \(−\d+\)/);
    const ms = l.module(IA, r.established ?? null);
    expect(ms.phase).toBe("verify");
    expect(ms.question).toBe(q!);
    // answered (wrong) on its own: the finding is taught, as before
    l.answer(q!, "0", "practice");
    const r2 = l.rec("gen:disc:-4,-20");
    expect(r2.established?.confirm).toBeUndefined();
    expect(l.module(IA, r2.established ?? null).phase).toBe("chapter");
  }, 60_000);
});

describe("cover@1", () => {
  test("subtracting a negative has its own key; adding keeps the signs it combines", async () => {
    const { opKey } = await import("./step-check.ts");
    expect(opKey({ op: "subtract", competency: IA, inputs: [35, -11], value: 46 })).toBe("IA:subtract:+-");
    expect(opKey({ op: "subtract", competency: IA, inputs: [-3, -4], value: 1 })).toBe("IA:subtract:--");
    expect(opKey({ op: "subtract", competency: IA, inputs: [3, 4], value: -1 })).toBe("IA:add:+-");
    expect(opKey({ op: "add", competency: IA, inputs: [-8, -8], value: -16 })).toBe("IA:add:--");
  });
  test("a step wrong before the skill was shown, never right alone since, keeps the skill from showing", () => {
    const l = learner(10);
    // the sign step −4 × (−20) is wrong inside the discriminant; other discriminant answers come out right
    l.answer("gen:disc:-4,-20", "0", "practice");
    l.answer("gen:disc:-1,-1", "0", "practice");
    const rights = [["gen:disc:2,1", "1"], ["gen:disc:1,5", "0"], ["gen:disc:-6,9", "1"]];
    for (const [q, a] of rights) l.answer(q, a, "practice");
    const s = l.state().evidence("MATH.algebra.quadratic-discriminant");
    expect(s.stepHeld?.key).toMatch(/^IM:/);
    expect(["independent", "transfer"]).not.toContain(s.status);
    // the same right answers alone, with no wrong step before them, do show it
    const c = learner(10);
    for (const [q, a] of rights) c.answer(q, a, "practice");
    expect(["independent", "transfer"]).toContain(c.state().evidence("MATH.algebra.quadratic-discriminant").status);
  });
});
