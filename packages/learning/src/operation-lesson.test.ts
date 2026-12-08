import { expect, test } from "bun:test";
import { scoreRecovery, simulationSlip } from "../scripts/class10-rehearsal-score";
import { moduleFor } from "./content";
import { contentEligibility } from "./explanation-review";
import { rehearse, slipById } from "./lab/rehearsal";
import { teachingEligibility } from "./teaching-contract";

const pipe = "gen:aihollow:2,3,2,95";
const decimals = "MATH.number.decimal-product";
const replay = (id: string, mistake: string) => rehearse(id, simulationSlip(id, slipById(mistake)), 60, { grade: 10 });

test("decimal division serves the division method and confirms it on fresh divisions", () => {
  const { run } = replay(pipe, "halfOdd");
  const lesson = run.rows.findIndex(r => r.phase === "chapter");
  expect(lesson).toBeGreaterThan(0);
  expect(run.rows[lesson - 1]).toMatchObject({ prompt: "120 ÷ 25 = ?", response: "4", right: false });
  const row = run.rows[lesson];
  expect(row.active).toBe(decimals);
  const m = moduleFor(decimals)!;
  const s = m.strategies.find(s => row.prompt === "LESSON " + s.id)!;
  expect(s.screens.map(sc => sc.math).flat()).toContain("16.8 ÷ 28 = 0.6");
  expect(s.screens[0].text.join(" ")).toContain("divide as usual");
  expect(teachingEligibility(m, s).eligible).toBe(true);
  expect(contentEligibility(m, s, { competency: decimals, usage: "lesson" }).eligible).toBe(true);
  const checks = run.rows.slice(lesson + 1, lesson + 3);
  expect(new Set(checks.map(r => r.prompt)).size).toBe(2);
  for (const r of checks) {
    expect(r.prompt).toContain("÷");
    expect(r.right && !r.hints && !r.solution && r.provenance === "computed").toBe(true);
  }
  expect(run.rows[lesson + 3]).toMatchObject({ qid: pipe, right: true });
}, 60_000);

test("when division teaching is unavailable a multiplication lesson cannot replace it", () => {
  const m = moduleFor(decimals)!;
  const strategies = m.strategies;
  try {
    m.strategies = strategies.filter(s => s.scope?.family !== "aiddiv");
    expect(m.strategies.some(s => s.id === "worked_steps")).toBe(true);
    const { run } = replay(pipe, "halfOdd");
    expect(run.rows.some(r => r.prompt === "120 ÷ 25 = ?" && r.right === false)).toBe(true);
    expect(run.rows.some(r => r.phase === "chapter" && r.active === decimals)).toBe(false);
    expect(run.rows.at(-1)?.phase).toBe("escalate");
  } finally { m.strategies = strategies; }
}, 60_000);

test("a missed decimal point in a product still receives the multiplication method", () => {
  const { run } = replay(pipe, "pointDropped");
  const lesson = run.rows.find(r => r.phase === "chapter")!;
  const m = moduleFor(decimals)!;
  expect(lesson).toMatchObject({ prompt: "LESSON worked_steps", active: decimals });
  expect(m.strategies.find(s => s.id === "worked_steps")!.screens[0].math).toContain("0.83 × 5.9 = ?");
  expect(scoreRecovery(run.rows, pipe, slipById("pointDropped")).passed).toBe(true);
}, 60_000);

test("the fraction explanation explicitly represents a non-whole division and all three dice recoveries stay timely", () => {
  for (const id of ["gen:akdice:4,4,1,6", "gen:akdice:5,6,1,7", "gen:akdice:5,6,1,10"]) {
    const { run } = replay(id, "halfOdd");
    const lesson = run.rows.find(r => r.phase === "chapter")!;
    expect(lesson).toMatchObject({ active: "MATH.number.fraction-multiply", prompt: "LESSON worked_steps" });
    expect(moduleFor(lesson.active!)!.strategies.find(s => s.id === "worked_steps")!.screens[0].math?.join(" ")).toContain("8 ÷ 3 = 8/3");
    expect(scoreRecovery(run.rows, id, slipById("halfOdd")).passed).toBe(true);
  }
}, 60_000);

test("a failed signed product cannot select the card that only explains the sign of a quotient", () => {
  const { run } = replay("gen:alcompx:-4,-4,4,6", "signMul");
  expect(run.rows.some(r => r.prompt === "−13 × 7 = ?" && r.response === "91" && !r.right)).toBe(true);
  const lesson = run.rows.find(r => r.phase === "chapter" && r.active === "MATH.number.integer-multiply");
  expect(lesson?.prompt).toBe("LESSON worked_steps");
}, 60_000);
