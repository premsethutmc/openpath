/**
 * recovery-budget-study@1: where the questions go in a recovery that is found but slow. MEASUREMENT ONLY: it replays cases
 * from per-class rehearsal reports and classifies every question the app asked; it changes nothing.
 *
 *   node --import tsx ../packages/learning/scripts/recovery-budget-study.ts --reports /tmp/s1 [--out /tmp/study.json]   (from frontend/)
 *
 * `--reports` is a directory of c<class>/class<class>-rehearsal.v1.json written by class10-rehearsal.ts --report-dir.
 * A case is replayed with the same class, question and slip. Each question up to the scored return is put in one bin:
 *   gap        the question that exposed the slip (the scorer's gapQuestion)
 *   check      the fresh, unaided check that passed after the fitting lesson (the scorer's checkQuestion)
 *   return     the original question again
 *   same       another question on the slip's own skill (before the gap: the slip did not show; after the lesson: extra practice)
 *   own        another question of the original question's skill or family
 *   other      a question on any other skill
 * each split by whether it came before the gap was found, between the gap and the lesson, or after the lesson.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { rehearse, rehearsingClass, slipById, target } from "../src/lab/rehearsal";
import { HALF_ODD, QUESTION_BUDGET, fittingSkills, scoreRecovery } from "./class10-rehearsal-score";
import { problemKeyOf } from "../src/families";

const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const reports = arg("--reports", ""), out = arg("--out", ""), want = arg("--failure", "more than"), limit = Number(arg("--limit", "0"));
if (!reports) throw new Error("--reports <dir> is required");
type Case = { qid: string; slip: string; passed: boolean; failure: string | null };
type Studied = { grade: number; qid: string; slip: string; total: number; bins: Record<string, number>; otherSkills: string[]; lessons: number; sequence: string;
  /** lessons shown before the lesson that fits the slip, and the questions asked from the first of them to the fitting lesson */
  detours: string[]; detourQuestions: number; fitting: string | null };
const studied: Studied[] = [];
for (let grade = 1; grade <= 9; grade++) {
  const file = `${reports}/c${grade}/class${grade}-rehearsal.v1.json`; if (!existsSync(file)) continue;
  const cases = (JSON.parse(readFileSync(file, "utf8")).pairs as Case[]).filter((p) => (p.failure ?? "").includes(want));
  rehearsingClass(grade);
  for (const p of limit ? cases.slice(0, limit) : cases) {
    const slip = slipById(p.slip), skills = fittingSkills(p.qid, slip, "tn", grade), learner = slip.id === HALF_ODD ? { ...slip, accepts: skills } : slip;
    const { run } = rehearse(p.qid, learner, 60, { grade }), score = scoreRecovery(run.rows, p.qid, slip, "tn", grade);
    const original = problemKeyOf(p.qid), ownSkill = target(p.qid), bins: Record<string, number> = {}, otherSkills: string[] = [], seq: string[] = [];
    let questions = 0, stage = "before-gap", lessons = 0, detourQuestions = 0; const detours: string[] = [];
    for (const row of run.rows.slice(1)) {
      if (!row.qid) { if (row.prompt.startsWith("LESSON ")) { lessons++; seq.push(`L(${(row.active ?? "").replace("MATH.", "")})`); if (stage === "gap-to-lesson" && skills.includes(row.active ?? "")) stage = "after-lesson"; else if (stage !== "after-lesson") detours.push((row.active ?? "").replace("MATH.", "")); } continue; }
      questions++; if (detours.length && stage !== "after-lesson") detourQuestions++;
      const skill = target(row.qid);
      const kind = row.qid === score.gapQuestion && stage === "before-gap" ? "gap" : row.qid === score.checkQuestion && stage === "after-lesson" ? "check"
        : problemKeyOf(row.qid) === original && row.qid.split(":")[1] === p.qid.split(":")[1] && row.qid === p.qid ? "return"
        : skills.includes(skill) ? "same" : skill === ownSkill || row.qid.split(":")[1] === p.qid.split(":")[1] ? "own" : "other";
      const bin = kind === "gap" || kind === "check" || kind === "return" ? kind : `${kind}:${stage}`;
      bins[bin] = (bins[bin] ?? 0) + 1; if (kind === "other") otherSkills.push(`${skill.replace("MATH.", "")}@${stage}`);
      seq.push(`${kind[0]}${row.right === true ? "+" : row.right === false ? "-" : "?"}`);
      if (kind === "gap") stage = "gap-to-lesson";
      if (score.questionsToRecovery !== null && questions >= score.questionsToRecovery) break;
    }
    studied.push({ grade, qid: p.qid, slip: p.slip, total: score.questionsToRecovery ?? questions, bins, otherSkills, lessons, sequence: seq.join(" "), detours, detourQuestions, fitting: score.fittingLesson?.replace("MATH.", "") ?? null });
  }
}
const n = studied.length, sumBins: Record<string, number> = {}, totals: Record<number, number> = {}, skillWaste: Record<string, number> = {}, bySlip: Record<string, { n: number; total: number }> = {};
for (const s of studied) {
  for (const [k, v] of Object.entries(s.bins)) sumBins[k] = (sumBins[k] ?? 0) + v;
  totals[s.total] = (totals[s.total] ?? 0) + 1;
  for (const k of s.otherSkills) skillWaste[k] = (skillWaste[k] ?? 0) + 1;
  const b = (bySlip[s.slip] ??= { n: 0, total: 0 }); b.n++; b.total += s.total;
}
const removed = (s: Studied, bins: string[]) => s.total - bins.reduce((t, k) => t + (s.bins[k] ?? 0), 0);
const within = (bins: string[]) => studied.filter((s) => removed(s, bins) <= QUESTION_BUDGET).length;
console.log(`cases studied: ${n} (failure contains "${want}")`);
console.log("questions to the scored return:", Object.entries(totals).sort((a, b) => +a[0] - +b[0]).map(([k, v]) => `${k}:${v}`).join(" "));
console.log("average questions by bin, per case:"); for (const [k, v] of Object.entries(sumBins).sort((a, b) => b[1] - a[1])) console.log(`  ${(v / n).toFixed(2)}  ${k}  (${v} questions, in ${studied.filter((s) => s.bins[k]).length} cases)`);
console.log("cases that would be within budget if these questions were not asked (an estimate: the rest of the run is assumed unchanged):");
for (const [label, bins] of [["other skills before the gap", ["other:before-gap"]], ["own-skill questions before the gap", ["own:before-gap"]], ["other and own before the gap", ["other:before-gap", "own:before-gap"]],
  ["anything between the gap and the lesson", ["other:gap-to-lesson", "own:gap-to-lesson", "same:gap-to-lesson"]], ["extra questions after the lesson (not the check or the return)", ["other:after-lesson", "own:after-lesson", "same:after-lesson"]],
  ["same-skill questions before the gap that did not show the slip", ["same:before-gap"]],
  ["all of the above", ["other:before-gap", "own:before-gap", "same:before-gap", "other:gap-to-lesson", "own:gap-to-lesson", "same:gap-to-lesson", "other:after-lesson", "own:after-lesson", "same:after-lesson"]]] as [string, string[]][])
  console.log(`  ${within(bins)} of ${n}  ${label}`);
const detoured = studied.filter((s) => s.detours.length), pairs: Record<string, { n: number; q: number }> = {};
for (const s of detoured) { const k = `${s.detours.join(" then ")}  ->  ${s.fitting ?? "(no fitting lesson)"}`; const e = (pairs[k] ??= { n: 0, q: 0 }); e.n++; e.q += s.detourQuestions; }
console.log(`a lesson that does not fit the slip was shown before the fitting one in ${detoured.length} of ${n} cases; questions spent from that lesson to the fitting lesson: ${(detoured.reduce((t, s) => t + s.detourQuestions, 0) / Math.max(1, detoured.length)).toFixed(1)} on average`);
console.log(`  within budget without those questions (estimate): ${studied.filter((s) => s.total - s.detourQuestions <= QUESTION_BUDGET).length} of ${n}`);
for (const [k, v] of Object.entries(pairs).sort((a, b) => b[1].n - a[1].n).slice(0, 20)) console.log(`  ${v.n} cases, ${(v.q / v.n).toFixed(1)} questions  ${k}`);
console.log("other skills asked, most often:"); for (const [k, v] of Object.entries(skillWaste).sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${v}  ${k}`);
console.log("by slip (cases, average questions):", Object.entries(bySlip).sort((a, b) => b[1].n - a[1].n).slice(0, 25).map(([k, v]) => `${k} ${v.n} ${(v.total / v.n).toFixed(1)}`).join("; "));
console.log("examples:"); for (const s of studied.filter((_, i) => i % Math.max(1, Math.floor(n / 8)) === 0).slice(0, 8)) console.log(`  class ${s.grade} ${s.qid} ${s.slip} [${s.total}]: ${s.sequence}`);
if (out) writeFileSync(out, JSON.stringify(studied, null, 1));
