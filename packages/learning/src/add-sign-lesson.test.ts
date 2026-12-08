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
  expect(fits(IA, "IA:subtract:+-")).toEqual(["spot_the_mistake"]); // 26 − (−25): subtracting a negative
});

test("column addition is not worked by a subtraction example", () => {
  expect(fits(MA, "MA:add:carry")).toEqual([]);
  expect(fits(MA, "MA:subtract:borrow")).toEqual(["worked_steps", "jumps", "spot_the_mistake"]);
});

test("a failed (−85) + 60 kind of step gets the different-signs example and recovers", () => {
  const { run } = replay("gen:allcm:-1,3,6", "negPlusPos");
  const lessons = run.rows.filter(r => r.phase === "chapter");
  expect(lessons.map(r => r.prompt)).toEqual(["LESSON tokens"]);
  expect(run.rows.at(-1)?.phase).not.toBe("escalate");
}, 60_000);

test("with no usable explanation of the failed kind, the learner is not referred without any explanation", () => {
  // no worked column addition exists, and the worked subtraction of a negative is only for an established misconception
  for (const [id, slip] of [["gen:aoinex:54,29,22,2", "dropCarry"], ["gen:apinvv:2,5,3,-5,5", "subNeg"]] as const) {
    const { run } = replay(id, slip);
    expect(run.rows.some(r => r.phase === "chapter")).toBe(true);
    expect(run.rows.at(-1)?.phase).not.toBe("escalate");
  }
}, 120_000);
