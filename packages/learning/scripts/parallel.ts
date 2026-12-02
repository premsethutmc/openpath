/**
 * regen-jobs@1: run the slow, independent per-item work of a generating script (a family's specification or validation, a
 * module's validation) on every core, then hand the results to the script, which writes its files exactly as before.
 *
 * The script calls `await precompute({ spec, validate, module })` with the items it is about to use. Worker threads
 * (parallel-worker.ts) compute them, a few at a time, and the results are stored, by family or competency, where
 * familySpec, validateFamily and validateModule look first (globalThis.__openpathPrecomputed). The script itself then
 * runs unchanged and in its own order, so its output is byte-for-byte the output of one process: only where each
 * result was computed differs. Results cross threads by structured clone (plain data, as these results are).
 *
 *   --jobs N (or REGEN_JOBS=N)   number of worker threads; default: every core. 1 = everything in this one process.
 */
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";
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
export async function precompute(want: { spec?: string[]; validate?: string[]; module?: string[] }): Promise<void> {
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
  const queue = [...units.values()];
  if (!queue.length) return;
  const t0 = Date.now();
  // small batches, handed out as workers become free (families differ a lot in cost)
  const batch = Math.max(1, Math.min(8, Math.floor(queue.length / (n * 8))));
  await Promise.all(
    Array.from({ length: Math.min(n, queue.length) }, () => new Promise<void>((resolve, reject) => {
      const w = new Worker(new URL("./parallel-worker.ts", import.meta.url));
      const next = () => {
        const tasks = queue.splice(0, batch).flat();
        if (tasks.length) w.postMessage(tasks);
        else void w.terminate().then(() => resolve());
      };
      w.on("message", (m: { results?: [Task, unknown][]; error?: string }) => {
        if (m.error) return reject(new Error(`regen-jobs@1: a worker failed: ${m.error}`));
        for (const [t, r] of m.results!) {
          if (t.kind === "spec" && r) (r as FamilySpec).teach = FAMILIES.get(t.key)!.teach ?? null; // the very object familySpec returns
          (have[t.kind] as Map<string, unknown>).set(t.key, r);
        }
        next();
      });
      w.on("error", reject);
      w.on("exit", (code) => code !== 0 && code !== 1 && reject(new Error(`regen-jobs@1: a worker exited with ${code}`)));
      next();
    })),
  );
  const count = [...units.values()].reduce((k, u) => k + u.length, 0);
  console.error(`regen-jobs@1: ${count} results on ${Math.min(n, units.size)} threads in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
