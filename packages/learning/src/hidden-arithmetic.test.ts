/** hidden-arithmetic@1: the ratchet on families that do arithmetic recovery cannot see (see hidden-arithmetic.ts). */
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { auditAll, auditDef, auditFamily, hides, numbersIn, VERSION, type Baseline } from "./hidden-arithmetic.ts";
import { FAMILIES } from "./families.ts";
import type { Def } from "./family-kit.ts";

const BASELINE = join(import.meta.dir, "../../../content/learning/hidden-arithmetic-baseline.v1.json");
const RERUN = "cd frontend && node --import tsx ../packages/learning/scripts/hidden-arithmetic.ts";

describe("hidden-arithmetic@1", () => {
  test("reads numbers in steps and answers, with their signs", () => {
    expect(numbersIn("[−27, 3]")).toEqual([-27, 3]);
    expect(numbersIn("3x − 5")).toEqual([3, -5]);
    expect(numbersIn("x1 + 2.5")).toEqual([2.5]);
    expect(numbersIn([4, -2])).toEqual([4, -2]);
  });

  test("apmmul (matrix-ops@1: every product and sum is its own step) is exposed", () => {
    const r = auditFamily("apmmul");
    expect(r.verdict).toBe("exposed");
    expect(r.hiddenSteps).toEqual([]);
  });

  test("a family declaring question-needs@1 with no arithmetic is no-arithmetic", () => {
    expect(auditFamily("apmtype").verdict).toBe("no-arithmetic");
  });

  // mutation sensitivity: the old matrix row step ("row 1 of A" × "columns of B" → "[…]") and a coefficient worked out
  // inside a string step are flagged; the same family with the products as their own steps is not
  const synthetic = (exposed: boolean) =>
    ({
      id: "zzsyn",
      competency: "MATH.algebra.matrices",
      prompt: ([a, b, c, d]: number[]) => `Find (${a}x + ${b}) multiplied by ${c}, then add ${d}.`,
      solve: ([a, b, c, d]: number[]) => {
        const steps = exposed
          ? [
              { id: "p1", op: "multiply", competency: "MATH.algebra.matrices", inputs: [a, c], value: a * c },
              { id: "p2", op: "multiply", competency: "MATH.algebra.matrices", inputs: [b, c], value: b * c },
              { id: "s", op: "add", competency: "MATH.algebra.matrices", inputs: [b * c, d], value: b * c + d },
            ]
          : [];
        steps.push({ id: "row", op: "multiply", competency: "MATH.algebra.matrices", inputs: [`${a}x + ${b}`, `${c}`] as never, value: `${a * c}x + ${b * c + d}` as never });
        return { steps, answer: `${a * c}x + ${b * c + d}` };
      },
    }) as unknown as Def;
  const P = [[3, -4, 5, 2], [-6, 7, 3, -1], [4, 9, -7, 3], [7, -3, 6, 5], [-8, 5, 4, -2], [5, 6, -9, 4]];

  test("a string-input multiply step is flagged as hidden", () => {
    const r = auditDef(synthetic(false), P);
    expect(r.verdict).toBe("hidden");
    expect(r.hiddenSteps).toContain("row");
    expect(r.signedHidden).toBe(true);
  });
  test("the same family with the products as their own steps is exposed", () => {
    expect(auditDef(synthetic(true), P).verdict).toBe("exposed");
  });

  test("ratchet: no family hides more arithmetic than the baseline records, and the baseline is current", () => {
    const base = JSON.parse(readFileSync(BASELINE, "utf8")) as Baseline;
    expect(base.version).toBe(VERSION);
    const rs = auditAll();
    const now = new Map(rs.map((r) => [r.id, r]));
    const regressions = rs.filter((r) => hides(r) && !base.families[r.id]).map((r) => `${r.id} (${r.competency}): ${r.verdict} — ${r.example}`);
    expect(regressions, `hidden-arithmetic@1: these families do arithmetic recovery cannot see. Expose each product and sum as its own step (two numbers in, one number out; matrixProductSteps / entryOps in family-kit.ts are the pattern):\n${regressions.join("\n")}`).toEqual([]);
    const stale = Object.keys(base.families).filter((id) => !now.has(id) || !hides(now.get(id)!)).map((id) => `${id}: ${now.has(id) ? now.get(id)!.verdict : "no longer a family"}`);
    expect(stale, `hidden-arithmetic@1: these baseline families no longer hide arithmetic — lower the baseline by rerunning \`${RERUN}\` and commit content/learning/hidden-arithmetic-baseline.v1.json and docs/audits/HIDDEN_ARITHMETIC.md:\n${stale.join("\n")}`).toEqual([]);
    expect(rs.length).toBe(FAMILIES.size);
  }, 240_000);
});
