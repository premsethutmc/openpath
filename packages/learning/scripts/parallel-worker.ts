/** regen-jobs@1: a worker thread of parallel.ts. It computes the tasks it is sent and posts the results back. */
import { parentPort } from "node:worker_threads";
import { moduleFor, modules } from "../src/content";
import { familySpec, validateFamily } from "../src/spec";
import { validateModule } from "../src/validate";
import type { Task } from "./parallel";

const run = (t: Task): unknown => {
  // a specification carries the family's own teaching object (with functions, which cannot cross threads): sent without
  // it, and parallel.ts puts the same object back
  if (t.kind === "spec") {
    const s = familySpec(t.key);
    return s && { ...s, teach: null };
  }
  if (t.kind === "validate") return validateFamily(t.key);
  // validateModule's stored result is found by competency: refuse a competency with two modules rather than guess
  const m = moduleFor(t.key);
  if (!m || modules.filter((x) => x.competency === t.key).length !== 1) throw new Error(`not exactly one module for ${t.key}`);
  return validateModule(m);
};
parentPort!.on("message", (tasks: Task[]) => {
  try {
    parentPort!.postMessage({ results: tasks.map((t) => [t, run(t)]) });
  } catch (e) {
    parentPort!.postMessage({ error: `${tasks.map((t) => `${t.kind} ${t.key}`).join(", ")}: ${(e as Error).stack ?? e}` });
  }
});
