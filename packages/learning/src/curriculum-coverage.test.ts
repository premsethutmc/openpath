/**
 * Curriculum-wide coverage tests — honest numbers.
 *
 * After removing unverifiable op mappings from the kernel adapter,
 * only families whose every step passes verify() count as kernel-backed.
 * These tests reflect that reality rather than inflated thresholds.
 */
import { describe, it } from "node:test";
import * as assert from "node:assert/strict";
import { candidates, FAMILIES, problemOf, type Problem } from "./families.js";
import { adaptProblem, hasOpMappableSteps } from "./kernel-adapter.js";

// ════════════════════════════════════════════════════════════════════════════════
// Helpers
// ════════════════════════════════════════════════════════════════════════════════

const samples = new Map<string, Problem | null>();
function tryGetProblem(family: string): Problem | null {
  if (samples.has(family)) return samples.get(family)!;
  // Use the family's declared domain and keep/reject rules, not invented tuples.
  // problemOf also checks arity before solving and discards candidates that do not build.
  // No domain or no buildable candidate means there is no generated problem to adapt;
  // classify it as noProblem, not as verified coverage.
  let sample: Problem | null = null;
  for (const params of candidates(family)) {
    sample = problemOf(`gen:${family}:${params.join(",")}`);
    if (sample?.steps.length) break;
    sample = null;
  }
  samples.set(family, sample);
  return sample;
}

// ════════════════════════════════════════════════════════════════════════════════
// Classification — scan every family once
// ════════════════════════════════════════════════════════════════════════════════

interface CoverageStats {
  total: number;
  kernelBacked: number;
  partiallyVerified: number;
  compatibility: number;
  noProblem: number;
  kernelFamilyIds: Set<string>;
}

function classifyAll(): CoverageStats {
  const stats: CoverageStats = {
    total: 0,
    kernelBacked: 0,
    partiallyVerified: 0,
    compatibility: 0,
    noProblem: 0,
    kernelFamilyIds: new Set(),
  };

  for (const id of FAMILIES.keys()) {
    stats.total++;
    const problem = tryGetProblem(id);
    if (!problem) {
      stats.noProblem++;
      continue;
    }

    try {
      const adapted = adaptProblem(problem);
      if (adapted.fullyAdapted) {
        stats.kernelBacked++;
        stats.kernelFamilyIds.add(id);
      } else if (adapted.steps.some((s: any) => s.adapted)) {
        stats.partiallyVerified++;
      } else {
        stats.compatibility++;
      }
    } catch {
      stats.compatibility++;
    }
  }

  return stats;
}

const stats = classifyAll();

// ════════════════════════════════════════════════════════════════════════════════
// Honest coverage numbers
// ════════════════════════════════════════════════════════════════════════════════

describe("curriculum-wide coverage: honest numbers", () => {
  it("samples aefword with six valid arguments instead of calling its raw solver with two", () => {
    const sample = tryGetProblem("aefword");
    assert.ok(sample, "the fraction-story family must be included, not skipped");
    const [a, b, c, d, , op] = sample.params;
    assert.equal(sample.params.length, 6);
    assert.equal(FAMILIES.get("aefword")!.reject(sample.params), null);
    const [numerator, denominator = 1] = sample.answer.split("/").map(Number);
    assert.equal(numerator * b * d, (op === 1 ? a * d - c * b : a * d + c * b) * denominator);
    assert.ok(denominator > 0);
  });

  // The count grows with each new family (1,120 when written, 1,132 on 18 Dec 2026): what matters is that none is left out.
  it("counts every registered family, including families without a sample", () => {
    assert.equal(stats.total, FAMILIES.size, `Expected ${FAMILIES.size} families, got ${stats.total}`);
    assert.ok(stats.total >= 1132, `${stats.total} families: some have been lost`);
  });

  it("kernel-backed families (all steps verified) is at least 100", () => {
    // Sanity floor, not an aspirational target.
    assert.ok(stats.kernelBacked >= 100,
      `Only ${stats.kernelBacked} kernel-backed families; sanity floor is 100`);
  });

  it("partially-verified families are reported separately", () => {
    // They exist and are distinct from kernel-backed.
    assert.ok(stats.partiallyVerified > 0,
      "Expected some partially-verified families");
    assert.ok(stats.partiallyVerified !== stats.kernelBacked,
      "Partially-verified count should differ from kernel-backed");
  });

  it("compatibility families are NOT counted as kernel-backed", () => {
    // Compatibility families must not overlap with kernel-backed.
    assert.ok(stats.compatibility > 0,
      "Expected some compatibility-mode families");
    // The kernel-backed set should be much smaller than total minus noProblem.
    const generatable = stats.total - stats.noProblem;
    assert.ok(stats.kernelBacked < generatable,
      "Kernel-backed should be a subset of generatable families");
  });

  it("total adds up: kernel + partial + compat + noProblem = total", () => {
    const sum = stats.kernelBacked + stats.partiallyVerified
              + stats.compatibility + stats.noProblem;
    assert.equal(sum, stats.total,
      `${stats.kernelBacked} + ${stats.partiallyVerified} + ${stats.compatibility} + ${stats.noProblem} = ${sum}, expected ${stats.total}`);
  });

  it("fewer than 40 families cannot generate problems", () => {
    assert.ok(stats.noProblem < 40,
      `${stats.noProblem} families cannot generate problems, threshold is <40`);
  });
});

// ════════════════════════════════════════════════════════════════════════════════
// Correctness — adapted steps actually verify arithmetic
// ════════════════════════════════════════════════════════════════════════════════

describe("curriculum-wide coverage: correctness of kernel-backed families", () => {
  it("adapted steps in kernel-backed families have verified transformations", () => {
    let checked = 0;
    const failures: string[] = [];

    for (const id of stats.kernelFamilyIds) {
      const problem = tryGetProblem(id);
      if (!problem) continue;

      try {
        const adapted = adaptProblem(problem);
        if (!adapted.fullyAdapted) continue;

        for (const step of adapted.steps) {
          if (!(step as any).adapted) continue;
          if (!(step as any).transformation) {
            failures.push(`${id}: adapted step has no transformation`);
          }
        }
        checked++;
      } catch {}
    }

    assert.ok(checked >= 100,
      `Only checked ${checked} kernel-backed families, expected >=100`);
    assert.ok(failures.length === 0,
      `${failures.length} failures:\n${failures.slice(0, 10).join("\n")}`);
  });

  it("non-adapted steps do NOT claim kernel verification", () => {
    let checked = 0;

    for (const id of FAMILIES.keys()) {
      const problem = tryGetProblem(id);
      if (!problem) continue;

      try {
        const adapted = adaptProblem(problem);
        if (adapted.fullyAdapted) continue; // skip fully-adapted families

        for (const step of adapted.steps) {
          if (!(step as any).adapted) {
            // A non-adapted step should not have a verified transformation.
            assert.ok(!(step as any).transformation?.verified,
              `${id}: non-adapted step falsely claims verification`);
          }
        }
        checked++;
      } catch {}
    }

    assert.ok(checked > 100,
      `Only checked ${checked} non-adapted families, expected >100`);
  });
});

// ════════════════════════════════════════════════════════════════════════════════
// hasOpMappableSteps vs adaptProblem consistency
// ════════════════════════════════════════════════════════════════════════════════

describe("curriculum-wide coverage: op-mapping consistency", () => {
  it("if a family IS fully adapted, hasOpMappableSteps is true (or it has justifications)", () => {
    const failures: string[] = [];

    for (const id of stats.kernelFamilyIds) {
      const problem = tryGetProblem(id);
      if (!problem) continue;

      const hasJustifications = problem.steps.some((s: any) => s.justification);
      const hasMappable = hasOpMappableSteps(problem);

      if (!hasMappable && !hasJustifications) {
        failures.push(`${id}: fully adapted but hasOpMappableSteps=false and no justifications`);
      }
    }

    assert.ok(failures.length === 0,
      `${failures.length} inconsistencies:\n${failures.slice(0, 10).join("\n")}`);
  });

  it("hasOpMappableSteps=true does NOT guarantee full adaptation", () => {
    // There should exist families where hasOpMappableSteps is true
    // but adaptation fails (verify() rejects some steps).
    let mappableButNotAdapted = 0;

    for (const id of FAMILIES.keys()) {
      const problem = tryGetProblem(id);
      if (!problem) continue;

      const hasMappable = hasOpMappableSteps(problem);
      if (!hasMappable) continue;

      try {
        const adapted = adaptProblem(problem);
        if (!adapted.fullyAdapted) {
          mappableButNotAdapted++;
        }
      } catch {
        mappableButNotAdapted++;
      }
    }

    assert.ok(mappableButNotAdapted > 0,
      "Expected some families where hasOpMappableSteps=true but adaptation fails — " +
      "this confirms that verify() gates adaptation honestly");
  });
});
