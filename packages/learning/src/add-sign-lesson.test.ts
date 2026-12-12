import { expect, test } from "bun:test";
import { simulationSlip } from "../scripts/class10-rehearsal-score";
import { moduleFor } from "./content";
import { fitsArithmeticStep } from "./intervention";
import { rehearse, slipById } from "./lab/rehearsal";

const IA = "MATH.number.integer-add";
const MA = "MATH.number.multi-digit-add-subtract";
const fits = (c: string, key: string) => moduleFor(c)!.strategies.filter(s => fitsArithmeticStep(moduleFor(c)!, s, key)).map(s => s.id);
const replay = (id: string, mistake: string) => rehearse(id, simulationSlip(id, slipById(mistake)), 60, { grade: 10 });

test("signed addition: each kind of step is worked by an example of the same kind", () => {
  expect(fits(IA, "IA:add:-+")).toEqual(["tokens"]);          // 16 + (−1): different signs
  expect(fits(IA, "IA:add:+-")).toEqual(["tokens"]);
  expect(fits(IA, "IA:add:--")).toEqual(["worked_steps"]);    // (−17) + (−7): same signs
  // 4 − (−3) with tokens and zero pairs, 26 − (−25), 15 − (−19)
  expect(fits(IA, "IA:subtract:+-")).toEqual(["tokens", "spot_the_mistake", "subtract_negative"]);
});

test("column addition is not worked by a subtraction example", () => {
  expect(fits(MA, "MA:add:carry")).toEqual(["column_addition"]);
  expect(fits(MA, "MA:subtract:borrow")).toEqual(["worked_steps", "jumps", "spot_the_mistake"]);
});

test("a failed (−85) + 60 kind of step gets the different-signs example and recovers", () => {
  const { run } = replay("gen:allcm:-1,3,6", "negPlusPos");
  const lessons = run.rows.filter(r => r.phase === "chapter");
  expect(lessons.map(r => r.prompt)).toEqual(["LESSON tokens"]);
  expect(run.rows.at(-1)?.phase).not.toBe("escalate");
}, 60_000);

test("a dropped carry gets the worked column addition, a slip subtracting a negative the worked subtraction of a negative", () => {
  for (const [id, slip, lesson] of [["gen:aoinex:54,29,22,2", "dropCarry", "column_addition"], ["gen:apinvv:2,5,3,-5,5", "subNeg", "subtract_negative"]] as const) {
    const { run } = replay(id, slip);
    expect(run.rows.filter(r => r.phase === "chapter").map(r => r.prompt)).toEqual([`LESSON ${lesson}`]);
    expect(run.rows.at(-1)?.phase).toBe("solved_after_help");
  }
}, 120_000);
