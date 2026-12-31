import { expect, test } from "bun:test";
import { explainStep, problemOf } from "./families";
import { divisionProbes, finalFractionSumSlip, gapCandidates } from "./step-first";
import { rehearsingClass, rehearse, slipById } from "./lab/rehearsal";
import { fittingSkills, scoreRecovery } from "../scripts/class10-rehearsal-score";
import { recovery } from "./intervention";

const FR = "MATH.number.fraction-multiply";
test("a diameter-given cylinder declares the actual division, but a supplied radius needs none", () => {
  const dia = problemOf("gen:aicylv:1,18,1")!;
  const rad = problemOf("gen:aicylv:1,18,0")!;
  const even = problemOf("gen:aicylv:2,18,1")!;
  expect(dia.answer).toBe("693");
  expect(rad.answer).toBe("693");
  expect(even.answer).toBe("2772");
  expect(dia.steps[0]).toMatchObject({ id: "radius", op: "divide", inputs: [7,2], value: 3.5 });
  expect(explainStep(dia,dia.steps[0])).toBe("Radius = diameter ÷ 2 = 7 ÷ 2 = 3.5 cm");
  expect(rad.steps.some(s => s.id === "radius")).toBe(false);
  expect(even.steps[0]).toMatchObject({ op: "divide", inputs: [14,2], value: 7 });
  expect(even.bugs.find(b => b.id === "diameter-squared")?.predict).toBe("11088");
  expect(gapCandidates(dia.steps,() => true).some(c => c.key === "FR:divide" && c.whole && c.ends)).toBe(true);
  expect(gapCandidates(rad.steps,() => true).some(c => c.key === "FR:divide")).toBe(false);
  expect(gapCandidates(even.steps,() => true).some(c => c.key === "FR:divide")).toBe(false);
});
test("large or out-of-domain exact divisions still get admitted, non-whole, non-terminating division probes", () => {
  // 21054/7 is not admitted by wdivf, but its fractional part is essential.
  for(const [a,b] of [[21054,7],[1,103],[10001,103],[1,1000000000],[13,6],[3,17]]){
    const probes=divisionProbes(a,b);
    expect(probes.length).toBeGreaterThan(2);
    expect(new Set(probes).size).toBe(probes.length);
    for(const id of probes){
      const p=problemOf(id)!;
      expect(p).not.toBeNull();
      const [x,y]=p.params;
      expect(x>y).toBe(a>b);
      expect(x%y).not.toBe(0);
      // independently reduce the denominator; a remaining factor other than 2 or 5 means it does not terminate.
      let d=y; for(let k=d;k>=2;k--) if(x%k===0 && d%k===0){d/=k; break;}
      while(d%2===0)d/=2;while(d%5===0)d/=5;
      expect(d).toBeGreaterThan(1);
    }
  }
  expect(divisionProbes(13,6)[0]).toBe("gen:wdivf:13,6");
});
test("a genuinely fractional quotient can be nominated as a division, not a multiplication simplification", () => {
  const p=problemOf("gen:aogpinf:13,1,3")!;
  expect(p.answer).toBe("39/2");
  expect(gapCandidates(p.steps,()=>true)).toContainEqual(expect.objectContaining({key:"FR:divide",at:[1,3],ends:false}));
  expect(gapCandidates(p.steps,()=>false)).toEqual([]);
});
test("do not invent a non-whole division for valid alternative methods", () => {
  // Elimination gives 7x=-28, then x=-4 and y=4; no non-whole division.
  // Similar triangles: divide both areas by 7, then 32 by 8, and multiply by 9.
  for (const [qid,answer] of [["gen:apcarteq:2,-4,4,0","(−4, 4)"],["gen:amsarea:1,8,9,7","36"]]) {
    const p=problemOf(qid)!;
    expect(p.answer).toBe(answer);
    expect(gapCandidates(p.steps,()=>true).some(c=>c.key==="FR:divide"||c.key==="DP:divide")).toBe(false);
  }
});
test("the frustum and geometric-series paths expose and repair the actual division", () => {
  rehearsingClass(10);
  const slip=slipById("halfOdd");
  for(const [qid,wrong,correct] of [["gen:amfrust:2,4,1,1,6","5411","5412"],["gen:aogpinf:13,1,3","13","39/2"],["gen:amcube:2,1,26,1,0","17488","104917/6"]]){
    const {run}=rehearse(qid,{...slip,accepts:fittingSkills(qid,slip,"tn",10)},60,{grade:10});
    expect(run.rows[0].response).toBe(wrong);
    const score=scoreRecovery(run.rows,qid,slip,"tn",10);
    expect(score).toMatchObject({passed:true,returned:true,gapFound:true,rightTeaching:true,checked:true,fittingLesson:FR});
    const lesson=run.rows.findIndex(r=>r.prompt.startsWith("LESSON")&&r.active===FR);
    expect(lesson).toBeGreaterThan(1);
    const before=run.rows.slice(1,lesson).filter(r=>r.qid&&r.right===false);
    expect(before.some(r=>r.qid?.startsWith("gen:wdivf:")&&r.fired?.includes("halfOdd"))).toBe(true);
    const returned=run.rows.findIndex((r,i)=>i>lesson&&r.qid===qid&&r.right===true);
    expect(run.rows[returned].response).toBe(correct);
    const checks=run.rows.slice(lesson+1,returned).filter(r=>r.qid);
    expect(checks).toHaveLength(2);
    expect(new Set(checks.map(r=>r.qid)).size).toBe(2);
    for(const c of checks){
      expect(c.qid).toMatch(/^gen:wdivf:/);
      expect(c.right && c.provenance==="computed" && !c.hints && !c.solution).toBe(true);
      expect(before.some(b=>b.qid===c.qid)).toBe(false);
      const [a,b]=problemOf(c.qid!)!.params;
      expect(a%b).not.toBe(0);
    }
    const s=run.state(), terminal=recovery(qid,s.records,s.evidence,run.now,run.session);
    expect(terminal.repaired).toBe(FR);
  }
}, 180_000);

test("a final fraction-addition mistake keeps its discriminating probe ahead of the new division", () => {
  const qid = "gen:amcube:0,1,24,1,0", p = problemOf(qid)!;
  // 24³ + 539/6 = 83483/6; adding the numerators and denominators gives 14363/7.
  expect(p.answer).toBe("83483/6");
  expect(finalFractionSumSlip("14363/7", p.steps)).toBe(true);
  expect(finalFractionSumSlip("83483/6", p.steps)).toBe(false);
  expect(finalFractionSumSlip("17488", p.steps)).toBe(false);
  expect(finalFractionSumSlip("14363/7", p.steps.slice(0,-1))).toBe(false);
  rehearsingClass(10);
  const slip = slipById("topsBottoms");
  const { run } = rehearse(qid, slip, 60, {grade:10});
  expect(run.rows[0].response).toBe("14363/7");
  const score = scoreRecovery(run.rows, qid, slip, "tn", 10);
  expect(score).toMatchObject({passed:true, returned:true, gapFound:true, rightTeaching:true, checked:true,
    fittingLesson:"MATH.number.fraction-add", questionsToRecovery:8});
  expect(run.rows.some(r => r.qid?.startsWith("gen:wdivf:"))).toBe(false);
}, 120_000);
