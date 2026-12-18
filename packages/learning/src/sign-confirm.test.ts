import { expect, test } from "bun:test";
import { simulationSlip } from "../scripts/class10-rehearsal-score";
import { rehearse, slipById, work } from "./lab/rehearsal";
import { stepsHelp } from "./step-help";

const replay = (id: string, mistake: string) => rehearse(id, simulationSlip(id, slipById(mistake)), 60, { grade: 10 });

// confirm-step@2: after a failed mixed-sign product is taught, no new confirm on a different step (−13 × (−9)) is asked:
// every unaided question after the lesson is one the slip would change
for (const id of ["gen:apmmul:2,-1,-2,4,-3,0,4,2", "gen:apmmul:-1,-3,-3,1,4,4,-1,-2"])
  test(`signed product: no same-sign confirm after the lesson (${id})`, () => {
    const { run } = replay(id, "signMul");
    const lesson = run.rows.findIndex((r) => r.phase === "chapter");
    expect(lesson).toBeGreaterThan(0);
    expect(run.rows.slice(0, lesson).some((r) => r.prompt === "−13 × 7 = ?" && r.right === false)).toBe(true);
    const after = run.rows.slice(lesson + 1).filter((r) => r.qid && r.phase !== "guided" && r.phase !== "return" && r.phase !== "investigate");
    expect(after.map((r) => r.prompt)).not.toContain("−13 × (−9) = ?");
    for (const r of after) expect(work(r.qid!, [slipById("signMul")]).text).not.toBe(work(r.qid!, []).text);
    expect(run.rows.at(-1)!.phase).toBe("solved_after_help");
  }, 120_000);

test("frustum steps show π as 22/7, not as a long decimal", () => {
  const shown = (id: string) => (stepsHelp(id) ?? []).map((h) => h.shown);
  // shown-arithmetic@2: × 22/7 is shown as two steps a child can check, × 22 then ÷ 7
  expect(shown("gen:amfrust:0,5,1,0,5")).toEqual(expect.arrayContaining(["Multiply by 22 (π = 22/7): 13965 × 22 = 307230", "Divide by 7: that is × π: 307230 ÷ 7 = 43890"]));
  for (const id of ["gen:amfrust:0,5,1,0,5", "gen:amfrust:1,1,1,1,15", "gen:amfrust:2,5,1,1,5"])
    for (const s of shown(id)) expect(s).not.toContain("3.142857");
});
