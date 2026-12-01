/**
 * step-model@1: the checks for rebuilding question families (docs/MATH_STEP_MODEL.md, part 4). From frontend/:
 *   node --import tsx ../packages/learning/scripts/step-model-check.ts --snapshot <file> <ids>   save every question (before editing)
 *   node --import tsx ../packages/learning/scripts/step-model-check.ts --compare <file> <ids>    the questions must be unchanged
 *   node --import tsx ../packages/learning/scripts/step-model-check.ts --check <ids>             every step true, answer = last step
 *   node --import tsx ../packages/learning/scripts/step-model-check.ts --steps gen:<family>:<params>   the steps the app builds
 * <ids> is a comma-separated list of family ids. A question is its prompt, answer, options, picks, figure, type and predicted
 * wrong answers, in the typed, multiple-choice and word forms, for every candidate.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { candidates, problemOf } from "../src/families";
import { checkFamily, FULL } from "../src/step-model-audit";

const [mode, a, b] = process.argv.slice(2);
const ids = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
function snapshot(list: string[]): Record<string, string> {
  const o: Record<string, string> = {};
  for (const id of list) for (const p of candidates(id)) for (const f of ["", ":mc", ":w"]) {
    const q = problemOf(`gen:${id}:${p.join(",")}${f}`);
    if (q) o[`${id}:${p}${f}`] = createHash("sha1").update(JSON.stringify([q.prompt, q.answer, q.options, q.picks, q.figure, q.type, q.bugs.map((x) => [x.id, x.predict])])).digest("hex");
  }
  return o;
}
if (mode === "--snapshot") { const s = snapshot(ids(b)); writeFileSync(a, JSON.stringify(s)); console.log(`saved ${Object.keys(s).length} questions`); }
else if (mode === "--compare") {
  const was = JSON.parse(readFileSync(a, "utf8")) as Record<string, string>, now = snapshot(ids(b));
  const diff = [...new Set([...Object.keys(was), ...Object.keys(now)])].filter((k) => was[k] !== now[k]);
  console.log(`${Object.keys(was).length} before, ${Object.keys(now).length} now, ${diff.length} changed${diff.length ? `: ${diff.slice(0, 10).join(" ")}` : ""}`);
  if (diff.length) process.exit(1);
} else if (mode === "--check") {
  let bad = 0;
  for (const id of ids(a)) {
    const r = checkFamily(id, FULL), ok = !Object.keys(r.counts).length && !r.answerMismatch && !r.error;
    if (!ok) bad++;
    console.log(ok ? "OK " : "BAD", id, r.checked, ok ? "" : `${JSON.stringify(r.counts)} ${r.first ?? ""} ${r.firstAnswer ?? ""} ${r.error ?? ""}`);
  }
  if (bad) { console.log(`${bad} not clean`); process.exit(1); }
} else if (mode === "--steps") {
  for (const id of process.argv.slice(3)) { const q = problemOf(id); console.log(id, "answer", q?.answer); for (const s of q?.steps ?? []) console.log(" ", s.id, s.op, JSON.stringify(s.inputs), "=", JSON.stringify(s.value), s.uses ?? ""); }
} else { console.error("use --snapshot, --compare, --check or --steps (see the top of this file)"); process.exit(2); }
