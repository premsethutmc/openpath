/**
 * slip-visibility@1: for each question family, does its solution show the operation a learner's arithmetic slip changes?
 *
 * For a deterministic spread sample of a family's pool (not only the rehearsal's sample) and every rehearsal slip, the independent worker
 * (lab/rehearsal-workers.ts) answers with that slip; each time the slip changes an operation, the operation (op, a, b) is
 * recorded. Recovery probes an operation by its key (step-check opKey: the skill and kind of calculation, such as a product
 * with one negative number, or a column addition with a carry), not by its exact numbers. The slip is VISIBLE when the key of
 * the operation it changed is among the keys of the family's own solution steps (keysOf). A changed operation that has no key
 * at all (an irrational intermediate value, for instance) is reported separately. This is key membership, not proof that
 * a probe is eligible, selected, or repaired. Exact operand matches are a second, stricter descriptive count.
 *
 *   bun packages/learning/scripts/slip-visibility.ts [family ...] [--json]
 */
import { pool, problemOf } from "../src/families";
import { readRecords } from "../src/records";
import { stepDeps } from "../src/intervention";
import { keysOf, opKey } from "../src/step-check";
import { SLIPS, work } from "../src/lab/rehearsal";
import type { KidSlip } from "../src/lab/kid";

const d = stepDeps(readRecords("slip-visibility", []));

export interface Miss { qid: string; slip: string; op: string; a: number; b: number }
/** Legacy sampling is retained only to reproduce the original PR's acceptance floors. */
export function sampleIndices(length: number, limit: number, sampling: "spread" | "legacy" = "spread"): number[] {
  if (!Number.isInteger(limit) || limit < 1) throw new Error("sample limit must be a positive integer");
  const n = Math.min(length, limit);
  if (sampling === "legacy") return Array.from({ length: n }, (_, i) => i * Math.max(1, Math.floor(length / limit)));
  if (n === 1) return [0];
  return Array.from({ length: n }, (_, i) => Math.round(i * (length - 1) / (n - 1)));
}
export function visibility(fam: string, limit = 60, sampling: "spread" | "legacy" = "spread") {
  const all = pool(fam) as unknown as { items: { id: string }[] };
  const ids = sampleIndices(all.items.length, limit, sampling).map(i => all.items[i].id);
  let changed = 0, visible = 0, exactOperands = 0, unkeyed = 0;
  const misses: Miss[] = [];
  const errors: { qid: string; slip?: string; stage: string; reason: string }[] = [];
  const error = (qid: string, stage: string, e: unknown, slip?: string) => errors.push({ qid, stage, reason: String(e), ...(slip ? { slip } : {}) });
  for (const qid of ids) {
    let keys: Set<string>;
    let steps: ReturnType<typeof d.stepsOf>;
    try { keys = keysOf(qid, d); steps = d.stepsOf(qid); } catch (e) { error(qid, "steps", e); continue; }
    for (const slip of SLIPS) {
      if (!slip.faulty) continue;
      const hits: [string, number, number][] = [];
      const spy: KidSlip = { ...slip, faulty: (op, a, b) => { const v = slip.faulty!(op, a, b); if (v !== null) hits.push([op, a, b]); return v; } };
      try { work(qid, [spy]); } catch (e) { error(qid, "worker", e, slip.id); continue; }
      for (const [op, a, b] of hits) {
        const value = op === "add" ? a + b : op === "subtract" ? a - b : op === "multiply" ? a * b : a / b;
        const want = [slip.skill, ...((slip as { accepts?: string[] }).accepts ?? [])].map((c) => opKey({ id: "slip", op, competency: c, inputs: [a, b], value } as never)).filter((k): k is string => !!k);
        if (!want.length) { unkeyed++; continue; }
        changed++;
        if (want.some(k => keys.has(k))) {
          visible++;
          if (steps.some(s => s.op === op && s.inputs.length === 2 && s.inputs[0] === a && s.inputs[1] === b &&
            want.includes(opKey({ ...s, competency: s.uses ?? d.target(s.competency) }) ?? ""))) exactOperands++;
        } else misses.push({ qid, slip: slip.id, op, a, b });
      }
    }
  }
  return { family: fam, sampleSize: ids.length, poolSize: all.items.length, sampling, changed, visible, exactOperands, unkeyed, misses, errors };
}

if (import.meta.main) {
  const args = process.argv.slice(2), json = args.includes("--json");
  const fams = args.filter((a) => !a.startsWith("--"));
  const sampling = args.includes("--legacy") ? "legacy" : "spread";
  const rows = fams.map((f) => visibility(f, 60, sampling));
  if (json) console.log(JSON.stringify(rows, null, 1));
  else for (const r of rows) console.log(`${r.family}: ${r.visible}/${r.changed} slipped operation keys present; ${r.exactOperands} exact operand matches; sample ${r.sampleSize}/${r.poolSize}; ${r.unkeyed} without key; ${r.errors.length} errors${r.misses.length ? `; e.g. ${r.misses.slice(0, 3).map((m) => `${m.qid} ${m.slip} ${m.op}(${m.a}, ${m.b})`).join("; ")}` : ""}`);
  if (rows.some(r => r.errors.length)) process.exitCode = 1;
  // keep problemOf referenced for callers that import this module for a single question
  void problemOf;
}
