import { expect, test } from "bun:test";
import { moduleFor, question } from "./content";
import { orderStrategies } from "./intervention";
import type { LearnerRecords } from "./records";

const emptyRecords = () => ({ enrolments: [{ grade: 10 }], attempts: [], teaching: [], unresolved: [], pending: [] }) as unknown as LearnerRecords;

// operation-worked@1: the two lessons that show one step each
const IA = "MATH.number.integer-add", MA = "MATH.number.multi-digit-add-subtract";
const lesson = (c: string, id: string) => moduleFor(c)!.strategies.find(s => s.id === id)!;
const nums = (s: string) => s.replace(/−/g, "-").replace(/,/g, "");

test("the worked column addition carries, and every line of its working adds up", () => {
  const s = lesson(MA, "column_addition");
  const [a, b] = question(s.screens[0].instance!).prompt.match(/\d+/g)!.map(Number);
  expect((a % 10) + (b % 10) >= 10 || (Math.floor(a / 10) % 10) + (Math.floor(b / 10) % 10) >= 10).toBe(true);
  for (const line of s.screens[0].math!) for (const [, x, y, z] of nums(line).matchAll(/(?:^|: )(\d+) \+ (\d+) = (\d+)/g)) expect(Number(x) + Number(y)).toBe(Number(z));
  expect(s.screens[0].math!.at(-1)).toContain(String(a + b));
  for (const id of [s.guided, s.check]) expect(question(id).prompt).toMatch(/^\d+ \+ \d+ = \?$/);
});

test("the worked subtraction of a negative adds the opposite, and its practice and check do the same", () => {
  const s = lesson(IA, "subtract_negative");
  for (const id of [s.screens[0].instance!, s.guided, s.check]) expect(question(id).prompt).toMatch(/^\d+ − \(−\d+\) = \?$/);
  const [a, b] = nums(question(s.screens[0].instance!).prompt).match(/-?\d+/g)!.map(Number);
  expect(s.screens[0].math!.at(-1)).toBe(`${a} + ${-b} = ${a - b}`);
});

test("these lessons are offered only for the step they show", () => {
  for (const [c, id, key] of [[MA, "column_addition", "MA:add:carry"], [IA, "subtract_negative", "IA:subtract:+-"]] as const) {
    const m = moduleFor(c)!;
    const d = { result: "procedural" } as any;
    expect(orderStrategies(m, d, emptyRecords(), [], key).map(s => s.id)).toContain(id);
    expect(orderStrategies(m, d, emptyRecords(), []).map(s => s.id)).not.toContain(id);
  }
});
