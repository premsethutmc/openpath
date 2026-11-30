/**
 * hidden-arithmetic@2: the ratchet. Every family is audited and followed through the pipeline, then compared with
 * content/learning/hidden-arithmetic-baseline.v2.json family by family and operation by operation (arithmetic-audit.ts `compare`).
 *
 * It fails when any family, listed in the baseline or not, hides one more operation, hides one in one more form, loses an
 * exposed operation, can follow an exposed operation less far (tagged → assessable → recoverable), gains an opaque step or
 * gets a worse classification. It also fails when the baseline is out of date the other way (something got better), so the
 * protection is always at today's level.
 *
 * Do not regenerate the baseline to make this pass. `bun packages/learning/scripts/arithmetic-audit.ts` refuses to write when
 * anything is worse; fix the family. It writes only improvements (or, with --accept "<reason>", a regression whose reason is
 * then recorded in the file).
 */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { auditAll, baselineFamily, compare, VERSION, type Baseline, type BaselineFamily } from "./arithmetic-audit.ts";
import { coverageOf } from "./arithmetic-pipeline.ts";
import { FAMILIES } from "./families.ts";

const BASELINE = join(import.meta.dir, "../../../content/learning/hidden-arithmetic-baseline.v2.json");

test("hidden-arithmetic@2 ratchet: no family is worse than the baseline in any operation, and the baseline is current", () => {
  const base = JSON.parse(readFileSync(BASELINE, "utf8")) as Baseline;
  expect(base.version).toBe(VERSION);
  const rs = auditAll();
  expect(rs.length).toBe(FAMILIES.size);
  const now: Record<string, BaselineFamily> = {};
  for (const a of rs) { const lv = new Map(coverageOf(a).map((c) => [c.sig, c.level])); now[a.id] = baselineFamily(a, (sig) => lv.get(sig) ?? 0); }
  // a clean verdict needs clean evidence: sampled questions and no error
  for (const a of rs) if (a.classification === "no-arithmetic" || a.classification === "exposed") expect([a.id, a.coverage.typed > 0, a.errors.length, a.coverage.shapesSampled === a.coverage.shapes]).toEqual([a.id, true, 0, true]);
  const { regressions, improvements } = compare(base, now);
  const lines = regressions.map((r) => `${r.family}: ${r.kind}: ${r.detail}`);
  expect(lines, `hidden-arithmetic@2: ${lines.length} regressions. Each is a calculation recovery could see or check before and cannot now. Expose the calculation as its own step (two numbers in, one out; entryOps in family-kit.ts), or restore its tag, key or question. Do not regenerate the baseline.\n${lines.slice(0, 80).join("\n")}`).toEqual([]);
  expect(improvements, `hidden-arithmetic@2: the baseline is behind (${improvements.length} improvements). Record them: bun packages/learning/scripts/arithmetic-audit.ts (it writes only when nothing is worse), and commit the baseline and docs/audits/HIDDEN_ARITHMETIC_V2.md.\n${improvements.slice(0, 40).join("\n")}`).toEqual([]);
}, 1_500_000);
