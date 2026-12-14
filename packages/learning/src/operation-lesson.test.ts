import { expect, test } from "bun:test";
import { scoreRecovery, simulationSlip } from "../scripts/class10-rehearsal-score";
import { moduleFor, question } from "./content";
import { exposureKey, pool, problemKeyOf } from "./families";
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
  expect(s.screens[0].text.join(" ")).toContain("0.66 ÷ 0.12 is 66 ÷ 12");
  expect(s.screens[0].text.join(" ")).toContain("Write 66 as 66.0");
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
  expect(m.strategies.find(s => s.id === "worked_steps")!.screens[0].math).toContain("83 × 59 = 4897");
  expect(scoreRecovery(run.rows, pipe, slipById("pointDropped")).passed).toBe(true);
}, 60_000);

test("the fraction explanation works a whole number times a fraction with a top above 1 and all three dice recoveries stay timely", () => {
  for (const id of ["gen:akdice:4,4,1,6", "gen:akdice:5,6,1,7", "gen:akdice:5,6,1,10"]) {
    const { run } = replay(id, "halfOdd");
    const lesson = run.rows.find(r => r.phase === "chapter")!;
    expect(lesson).toMatchObject({ active: "MATH.number.fraction-multiply", prompt: "LESSON worked_steps" });
    expect(moduleFor(lesson.active!)!.strategies.find(s => s.id === "worked_steps")!.screens[0].math?.join(" ")).toContain("5 × 2 = 10 pieces");
    expect(scoreRecovery(run.rows, id, slipById("halfOdd")).passed).toBe(true);
  }
}, 60_000);

test("a failed signed product is taught by a card that explains the sign of a product, not only of a quotient", () => {
  const { run } = replay("gen:alcompx:-4,-4,4,6", "signMul");
  expect(run.rows.some(r => r.prompt === "−13 × 7 = ?" && r.response === "91" && !r.right)).toBe(true);
  const lesson = run.rows.find(r => r.phase === "chapter" && r.active === "MATH.number.integer-multiply");
  // since #547 the sign table first shows why a negative times a negative is positive (a product), then division
  expect(lesson?.prompt).toBe("LESSON sign_table");
  const table = moduleFor("MATH.number.integer-multiply")!.strategies.find(s => s.id === "sign_table")!;
  expect(table.screens[0].math).toContain("(−4) × (−1) = 4");
}, 60_000);

test("the division and partial-product chapters reserve released examples apart from independent work", () => {
  const decimal = moduleFor(decimals)!;
  const multi = moduleFor("MATH.number.multi-multiplication")!;
  for (const [m, id] of [[decimal, "decimal_division"], [multi, "partial_products"]] as const) {
    const s = m.strategies.find(strategy => strategy.id === id)!;
    const assigned = [...m.diagnostics, ...m.practice, ...m.transfer, ...m.retention,
      ...m.strategies.flatMap(strategy => [strategy.guided, strategy.check])];
    for (const sc of s.screens) {
      const shown = sc.instance!;
      expect(pool(shown.split(":")[1]).items.some(p => exposureKey(p.id) === shown)).toBe(true);
      expect(m.chapter).toContainEqual(sc);
      expect(assigned.map(problemKeyOf)).not.toContain(problemKeyOf(shown));
    }
    expect(teachingEligibility(m, s).eligible).toBe(true);
  }
  const screens = multi.strategies.find(s => s.id === "partial_products")!.screens;
  expect(screens[0].instance).toBe("gen:avpp:18,67,0");
  expect(screens[0].math?.at(-1)).toContain("1080 + 126 = 1206");
  const original = screens[1];
  expect(question(original.instance!).answer).toBe("2100");
  expect(original.text.join(" ")).toContain("2100 + 245 = 2345");
  expect(original.widget).toMatchObject({ head: ["×", "35"], rows: [["60", "2100"], ["7", "245"], ["Total", "2345"]] });
});
