/**
 * regen-jobs@1: run the slow, independent per-item work of a generating script (a family's specification or validation, a
 * module's validation) on every core, then hand the results to the script, which writes its files exactly as before.
 *
 * The script calls `precompute({ spec, validate, module })` with the items it is about to use. A helper process
 * (parallel-run.ts) computes them on worker threads (parallel-worker.ts), a few at a time, and the results are stored, by
 * family or competency, where familySpec, validateFamily and validateModule look first (globalThis.__openpathPrecomputed).
 * The script then runs unchanged and in its own order, so its output is byte-for-byte the output of one process: only
 * where each result was computed differs. Results travel by structured clone (v8.serialize), which keeps plain data as
 * it is; the one non-data part, a specification's `teach` (the family's own object, with functions), is put back here.
 * It is synchronous (the scripts are loaded as CommonJS, without top-level await).
 *
 *   --jobs N (or REGEN_JOBS=N)   number of worker threads; default: every core. 1 = everything in this one process.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { deserialize } from "node:v8";
import { FAMILIES } from "../src/families";
import type { FamilySpec, ValidationReport } from "../src/spec";

export type Precomputed = { spec: Map<string, FamilySpec | null>; validate: Map<string, ValidationReport>; module: Map<string, string[]> };
export type Task = { kind: keyof Precomputed; key: string };

/** The number of jobs: --jobs N, else REGEN_JOBS, else the number of cores. */
export function jobs(): number {
  const i = process.argv.indexOf("--jobs");
  const raw = i > 0 ? process.argv[i + 1] : process.env.REGEN_JOBS;
  const n = raw ? Number(raw) : availableParallelism();
  if (!Number.isInteger(n) || n < 1) throw new Error(`regen-jobs@1: --jobs must be a whole number ≥ 1 (got ${raw})`);
  return n;
}

const store = (): Precomputed => ((globalThis as { __openpathPrecomputed?: Precomputed }).__openpathPrecomputed ??= { spec: new Map(), validate: new Map(), module: new Map() });

/** Compute the given items on `jobs()` worker threads and store the results (nothing happens with one job). */
export function precompute(want: { spec?: string[]; validate?: string[]; module?: string[] }): void {
  const n = jobs();
  if (n <= 1) return;
  const have = store();
  // one unit per family (its specification and validation share the family's pool) or per module
  const units = new Map<string, Task[]>();
  for (const kind of ["spec", "validate", "module"] as const)
    for (const key of new Set(want[kind] ?? [])) {
      if (have[kind].has(key)) continue;
      const u = `${kind === "module" ? "m" : "f"}:${key}`;
      units.set(u, [...(units.get(u) ?? []), { kind, key }]);
    }
  if (!units.size) return;
  const dir = mkdtempSync(join(tmpdir(), "regen-jobs-"));
  try {
    writeFileSync(join(dir, "tasks.json"), JSON.stringify([...units.values()]));
    const r = spawnSync(process.execPath, [...process.execArgv, join(import.meta.dirname, "parallel-run.ts"), dir, String(n)], { stdio: ["ignore", "inherit", "inherit"] });
    if (r.status !== 0) throw new Error(`regen-jobs@1: the worker threads failed (exit ${r.status ?? r.signal})`);
    for (const [t, res] of deserialize(readFileSync(join(dir, "results.bin"))) as [Task, unknown][]) {
      if (t.kind === "spec" && res) (res as FamilySpec).teach = FAMILIES.get(t.key)!.teach ?? null; // the very object familySpec returns
      (have[t.kind] as Map<string, unknown>).set(t.key, res);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
