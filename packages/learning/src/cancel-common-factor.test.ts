import { expect, test } from "bun:test";
import { moduleFor, question } from "./content";
import { exposureKey, phasePool } from "./families";
import { teachingMatchesMisconception } from "./hypotheses";
import { probeReading } from "./reasoning";
import { teachingEligibility } from "./teaching-contract";

const m = moduleFor("MATH.algebra.rational-expressions")!;
const lesson = m.strategies.find(s => s.id === "cancel_common_factor")!;
const recorded = [
  [-5, -1, 5], [-5, 4, 3], [-6, -5, 2], [1, 4, -5],
  [1, 4, 6], [2, 3, -6], [6, -1, -2], [6, -4, 1],
];
for (const [a, b, c] of recorded) {
  const id = `gen:alratl:${a},${b},${c}`;
  test(`reads the wrong remaining numerator factor on ${id}`, () => {
    expect(probeReading(id, "cancel-wrong", `(${a}, ${c})`).reading).toBe("predicted");
    expect(probeReading(id, "cancel-wrong", `(${b}, ${c})`).reading).toBe("correct");
    expect(teachingMatchesMisconception(lesson, id, "cancel-wrong", m.competency, m.competency)).toBe(true);
    for (const x of [0, 10, 11]) {
      const original = ((x + a) * (x + b)) / ((x + a) * (x + c));
      expect(original).toBeCloseTo((x + b) / (x + c));
      expect(original).not.toBeCloseTo((x + a) / (x + c));
    }
  });
}

test("distinct guided and independent questions assess this exact mistake", () => {
  expect(lesson.addresses).toBe("cancel-wrong");
  expect(lesson.requiresEducatorApproval).toBe(true);
  expect(teachingEligibility(m, lesson)).toMatchObject({ eligible: true, checked: true, violations: [] });
  const shown = lesson.screens.map(s => s.instance!);
  expect(new Set([...shown, lesson.guided, lesson.check].map(exposureKey)).size).toBe(4);
  for (const id of [...shown, lesson.guided, lesson.check]) {
    expect(recorded.some(p => exposureKey(id) === exposureKey("gen:alratl:" + p.join(",")))).toBe(false);
  }
  for (const [id, phase, answer] of [[lesson.guided, "practice", "(4, 5)"], [lesson.check, "check", "(1, -2)"]] as const) {
    expect(phasePool("alratl", phase)).toContain(id);
    expect(question(id).answer.replace(/−/g, "-")).toBe(answer);
    expect(probeReading(id, "cancel-wrong").discriminates).toBe(true);
  }
});

test("retains the original exclusions and distinguishes terms from factors", () => {
  const [worked, contrast] = lesson.screens;
  expect(worked.text!.join(" ")).toContain("exclude both values");
  const denominator = (x: number) => x * x - x - 20;
  expect(denominator(5)).toBe(0);
  expect(denominator(-4)).toBe(0);
  expect((5 - 1) / (5 + 4)).toBe(4 / 9);
  expect(contrast.text!.join(" ")).toContain("Exclude −2 and 4");
  expect((1 + 3) / (1 - 4)).not.toBe(3 / -4);
  expect(teachingMatchesMisconception(lesson, worked.instance!, "zero-for-number", m.competency, m.competency)).toBe(false);
  expect(teachingMatchesMisconception(lesson, "gen:alratx:3,2,5", "cancel-wrong", m.competency, m.competency)).toBe(false);
});
