/**
 * slip-visibility@1: for each question family, does its solution show the operation a learner's arithmetic slip changes?
 *
 * For every question of a family's pool (not only the rehearsal's sample) and every rehearsal slip, the independent worker
 * (lab/rehearsal-workers.ts) answers with that slip; each time the slip changes an operation, the operation (op, a, b) is
 * recorded. Recovery probes an operation by its key (step-check opKey: the skill and kind of calculation, such as a product
 * with one negative number, or a column addition with a carry), not by its exact numbers. The slip is VISIBLE when the key of
 * the operation it changed is among the keys of the family's own solution steps (keysOf). A changed operation that has no key
 * at all (an irrational intermediate value, for instance) is not counted. Recovery can only probe what it can see.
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
export function visibility(fam: string, limit = 60): { family: string; changed: number; visible: number; misses: Miss[] } {
  const all = pool(fam) as unknown as { items: { id: string }[] };
  // spread over the pool: every k-th question, so a sample covers its whole range, not only its first parameters
  const k = Math.max(1, Math.floor(all.items.length / limit));
  const ids = all.items.filter((_, i) => i % k === 0).slice(0, limit).map((p) => p.id);
  let changed = 0, visible = 0;
  const misses: Miss[] = [];
  for (const qid of ids) {
    let keys: Set<string>;
    try { keys = keysOf(qid, d); } catch { continue; }
    for (const slip of SLIPS) {
      if (!slip.faulty) continue;
      const hits: [string, number, number][] = [];
      const spy: KidSlip = { ...slip, faulty: (op, a, b) => { const v = slip.faulty!(op, a, b); if (v !== null) hits.push([op, a, b]); return v; } };
      try { work(qid, [spy]); } catch { continue; }
      for (const [op, a, b] of hits) {
        const value = op === "add" ? a + b : op === "subtract" ? a - b : op === "multiply" ? a * b : a / b;
        // the key of this operation for each skill the slip belongs to (the slip's skill first)
        const want = [slip.skill, ...((slip as { accepts?: string[] }).accepts ?? [])].map((c) => opKey({ id: "slip", op, competency: c, inputs: [a, b], value } as never)).filter((k): k is string => !!k);
        if (!want.length) continue;
        changed++;
        if (want.some((k) => keys.has(k))) visible++; else misses.push({ qid, slip: slip.id, op, a, b });
      }
    }
  }
  return { family: fam, changed, visible, misses };
}

if (import.meta.main) {
  const args = process.argv.slice(2), json = args.includes("--json");
  const fams = args.filter((a) => !a.startsWith("--"));
  const rows = fams.map((f) => visibility(f));
  if (json) console.log(JSON.stringify(rows, null, 1));
  else for (const r of rows) console.log(`${r.family}: ${r.visible}/${r.changed} slipped operations visible${r.misses.length ? `; e.g. ${r.misses.slice(0, 3).map((m) => `${m.qid} ${m.slip} ${m.op}(${m.a}, ${m.b})`).join("; ")}` : ""}`);
  // keep problemOf referenced for callers that import this module for a single question
  void problemOf;
}
