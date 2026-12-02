/**
 * regen-jobs@1: the helper process of parallel.ts. Reads <dir>/tasks.json (units of tasks), runs them on <n> worker
 * threads (parallel-worker.ts), handing out small batches as workers become free, and writes <dir>/results.bin
 * (v8.serialize of [task, result] pairs).
 *
 *   node --import tsx packages/learning/scripts/parallel-run.ts <dir> <n>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { serialize } from "node:v8";
import { Worker } from "node:worker_threads";
import type { Task } from "./parallel";

const [dir, nArg] = process.argv.slice(2);
const queue = JSON.parse(readFileSync(join(dir, "tasks.json"), "utf8")) as Task[][];
const total = queue.length;
const n = Math.min(Number(nArg), total);
// small batches (families differ a lot in cost), at most 8 units, so the last ones finish together
const batch = Math.max(1, Math.min(8, Math.floor(total / (n * 8))));
const results: [Task, unknown][] = [];
const t0 = Date.now();
const fail = (e: unknown) => {
  console.error(`regen-jobs@1: ${(e as Error).message ?? e}`);
  process.exit(1);
};
const one = () =>
  new Promise<void>((resolve, reject) => {
    const w = new Worker(join(import.meta.dirname, "parallel-worker.ts"));
    const next = () => {
      const tasks = queue.splice(0, batch).flat();
      if (tasks.length) w.postMessage(tasks);
      else void w.terminate().then(() => resolve());
    };
    w.on("message", (m: { results?: [Task, unknown][]; error?: string }) => {
      if (m.error) return reject(new Error(`a worker failed: ${m.error}`));
      results.push(...m.results!);
      next();
    });
    w.on("error", reject);
    next();
  });
Promise.all(Array.from({ length: n }, one))
  .then(() => {
    writeFileSync(join(dir, "results.bin"), serialize(results));
    console.error(`regen-jobs@1: ${results.length} results (${total} units) on ${n} threads in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    process.exit(0);
  })
  .catch(fail);
