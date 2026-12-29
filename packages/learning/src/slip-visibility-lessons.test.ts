import { test, expect, beforeAll } from "bun:test";
import { readFileSync } from "node:fs";
import { synthesise, type Blueprint } from "./library";
import { alignedPractice, lessonBlocks } from "./teaching-contract";
import { phasePool, problemOf, exposureKey, gradeOfQuestion } from "./families";
import { pageCandidates } from "./lesson-checks";
import type { Module } from "./content";

const ids = ["MATH.algebra.linear-systems","MATH.probability.events","MATH.algebra.polynomial-gcd-lcm","MATH.algebra.relations"];
const modules = new Map<string, Module>();
beforeAll(() => {
  const bps = JSON.parse(readFileSync(new URL("../../../content/learning/blueprints.v1.json", import.meta.url), "utf8")) as {version:string; blueprints:Blueprint[]};
  for (const id of ids) modules.set(id, synthesise(bps.blueprints.find(b => b.competency === id)!, bps.version));
}, 300000);
const get = (i: number) => modules.get(ids[i])!;
const allLines = (b: ReturnType<typeof lessonBlocks>[number]) => [...b.text, ...(b.lines??[]), ...(b.worked?.steps.map(s=>s.expression)??[])].join("\n");
function checks(m: Module, s: {guided:string;check:string;screens?:Module["chapter"]}, family: string, answers: string[]) {
  const normalized = (x:string) => x.replace(/−/g,"-").replace(/\s/g,"");
  expect(new Set([s.guided,s.check].map(exposureKey)).size).toBe(2);
  for(const [i,phase] of (["practice","check"] as const).entries()) {
    const id=i===0?s.guided:s.check;
    expect(phasePool(family,phase).map(exposureKey)).toContain(exposureKey(id));
    expect(normalized(problemOf(id)!.answer)).toBe(normalized(answers[i]));
    expect(m.chapter.concat(...m.strategies.flatMap(st => st.screens)).some(sc=>sc.instance && exposureKey(sc.instance)===exposureKey(id))).toBe(false);
  }
}

test("the linear-system chapter really shows its own examples, both shopping checks, and a defined multiplier",()=>{
  const m=get(0); const b=lessonBlocks(m, [], 10);
  expect(b[0].instance).toBe("gen:alsys:2,-3,2,3,-1,1");
  // Keep the leading checked example the kind of the first fresh practice, even when the chapter is bound to its own instances.
  const candidates = pageCandidates(m);
  for (const grade of [null, ...new Set(candidates.map(id => gradeOfQuestion(id.replace(/:(mc|w)$/, ""))).filter((g): g is number => g !== null))]) {
    const inGrade = grade === null ? candidates : candidates.filter(id => (gradeOfQuestion(id.replace(/:(mc|w)$/, "")) ?? 0) <= grade);
    const first = lessonBlocks(m, inGrade, grade).find(x => x.worked?.verified && x.instance);
    const practice = alignedPractice(m, inGrade, grade);
    expect(first?.instance).toBeDefined();
    expect(problemOf(first!.instance!)?.family).toBe(problemOf(practice[0].replace(/:(mc|w)$/, ""))?.family);
  }
  const shop=b.find(x=>x.instance==="gen:alsysw:3,3,2,3,14,7")!;
  expect(shop).toBeDefined();
  const lines=allLines(shop);
  expect(lines).toMatch(/3 × 14 \+ 3 × 35 = (42 \+ 105 = )?147/);
  expect(lines).toMatch(/2 × 14 \+ 3 × 35 = (28 \+ 105 = )?133/);
  const k=b.find(x=>x.instance==="gen:alkcase:0,6,1,2,4,1")!;
  expect(allLines(k)).toMatch(/24 ÷ 6 = 4/);
  expect(allLines(k)).toMatch(/4 × 2 = 8/);
  const garden = b.find(x=>x.instance==="gen:alsysx:3,17,5,1")!;
  expect(garden.violations).toEqual([]);
  expect(allLines(garden)).toContain("twice their sum");
  checks(m,m.chapterRecheck!,"alsys",["(4,-4)","(1,3)"]);
},300000);

test("the probability chapter ends at one and uses fresh union checks",()=>{
  const m=get(1),b=lessonBlocks(m,[],10);
  expect(b[0].instance).toBe("gen:asaddp:19,18,14,13,0");
  expect(allLines(b[0])).toMatch(/32\/19 − 13\/19 = (19\/19 = )?1/);
  expect(b.some(x=>x.instance==="gen:asadd3:6,5,2,2,2,1,0")).toBe(true);
  checks(m,m.chapterRecheck!,"asaddp",["12/13","17/19"]);
},300000);

test("shared-zero lesson checks both polynomials and distinguishes the wrong sign",()=>{
  const m=get(2),s=m.strategies.find(s=>s.id==="zeros")!;
  const b=lessonBlocks(m,[],10).find(x=>x.title==="Test the same zero in both polynomials")!;
  const l=allLines(b);
  expect(l).toContain("4 − 2 − 2 = 0");
  expect(l).toContain("4 + 2 − 6 = 0");
  expect(l).toContain("x + 2");
  expect(l).toContain("not 0");
  checks(m,s,"algcd",["x-3","x+5"]);
  expect(problemOf(s.check)!.bugs.find(x=>x.id==="factor-sign")!.predict).toBe("x − 5");
},300000);

test("relations prerequisite lesson teaches the inverse operation used by its fresh check",()=>{
  const m=get(3),s=m.strategies.find(s=>s.id==="check_what_it_uses")!;
  const b=lessonBlocks(m,[],10);
  const l=allLines(b.find(x=>x.title==="Divide when one size is missing")!);
  expect(l).toContain("12 ÷ 3 = 4");
  expect(l).toContain("3 × 4 = 12");
  expect(allLines(b.find(x=>x.title==="Pairs and relations are different counts")!)).toContain("4096 relations");
  checks(m,s,"aocart",["2","8"]);
  expect(problemOf(s.check)!.bugs.find(x=>x.id==="subtracted")!.predict).toBe(56);
},300000);
