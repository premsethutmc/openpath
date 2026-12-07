/**
 * rehearse-family@1: re-run the recovery rehearsal for the question families named, case by case, against earlier per-class
 * reports, and print what changed. MEASUREMENT ONLY. For checking a change to one family without the whole class run.
 *
 *   node --import tsx ../packages/learning/scripts/rehearse-family.ts --families avrsub,aepat --baseline /tmp/reports   (from frontend/)
 *   … --slips dropCarry,countOnStart     only these slips
 *
 * `--baseline` is a directory of c<class>/class<class>-rehearsal.v1.json reports written by class10-rehearsal.ts
 * --report-dir (Classes 1–9). Every baseline case of the named families is rehearsed again with the same class, question
 * and slip, and scored by the same scorer.
 */
import { existsSync, readFileSync } from "node:fs";
import { rehearse, rehearsingClass, slipById } from "../src/lab/rehearsal";
import { HALF_ODD, fittingSkills, scoreRecovery } from "./class10-rehearsal-score";

const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const families = new Set(arg("--families", "").split(",").filter(Boolean)), only = new Set(arg("--slips", "").split(",").filter(Boolean)), baseline = arg("--baseline", "");
if (!families.size || !baseline) throw new Error("--families a,b and --baseline <dir> are required");
type Case = { qid: string; slip: string; passed: boolean; failure: string | null };
const tally: Record<string, { n: number; before: number; after: number }> = {}, moves: Record<string, number> = {}, lost: string[] = [];
for (let grade = 1; grade <= 9; grade++) {
  const file = `${baseline}/c${grade}/class${grade}-rehearsal.v1.json`; if (!existsSync(file)) continue;
  const cases = (JSON.parse(readFileSync(file, "utf8")).pairs as Case[]).filter((p) => families.has(p.qid.split(":")[1]) && (!only.size || only.has(p.slip)));
  rehearsingClass(grade);
  for (const p of cases) {
    const slip = slipById(p.slip), learner = slip.id === HALF_ODD ? { ...slip, accepts: fittingSkills(p.qid, slip, "tn", grade) } : slip;
    const { run } = rehearse(p.qid, learner, 60, { grade }), now = scoreRecovery(run.rows, p.qid, slip, "tn", grade);
    const key = `${p.qid.split(":")[1]} ${p.slip}`, t = (tally[key] ??= { n: 0, before: 0, after: 0 });
    t.n++; if (p.passed) t.before++; if (now.passed) t.after++;
    if (p.passed && !now.passed) lost.push(`class ${grade} ${p.qid} ${p.slip}: ${now.failure}`);
    if ((p.failure ?? "passed") !== (now.failure ?? "passed")) { const m = `${p.slip}: ${p.failure ?? "passed"} => ${now.failure ?? "passed"}`; moves[m] = (moves[m] ?? 0) + 1; }
  }
}
let n = 0, before = 0, after = 0;
for (const [k, t] of Object.entries(tally).sort()) { console.log(`${k}: ${t.before}/${t.n} -> ${t.after}/${t.n}`); n += t.n; before += t.before; after += t.after; }
console.log(`TOTAL ${before}/${n} -> ${after}/${n}`);
for (const [m, c] of Object.entries(moves).sort((a, b) => b[1] - a[1])) console.log(`  ${c}  ${m}`);
console.log(lost.length ? `LOST ${lost.length}:\n${lost.join("\n")}` : "no baseline pass lost");
