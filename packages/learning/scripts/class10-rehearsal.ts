/**
 * class10-rehearsal@1: simulated struggling Class 10 learners (TN Samacheer), each with ONE typical arithmetic slip, meet
 * sampled problems of every Class 10 skill; we count how often it finds the gap, teaches a fitting method, checks it, and brings the learner
 * back to the original problem within the question budget. MEASUREMENT ONLY (packages/learning/src/lab/rehearsal.ts says what is read from where).
 *
 *   node --import tsx ../packages/learning/scripts/class10-rehearsal.ts                       (from frontend/)
 *   … --per-skill 14 --seed 2026 --jobs 2                                                      (the defaults)
 *   … --class 4 --report-dir /tmp/rehearsal  measure one TN class (1–10)
 *   … --coverage-only         check exact and slipped answers without running the recovery engine
 *   … --report-dir /tmp/rehearsal  write the two reports there instead of changing tracked files
 *   … --accept "<reason>"     write a result worse than the one recorded (the reason is kept in the file's history)
 *
 * Writes content/owner/class10-rehearsal.v1.json (summary, by chapter, by skill, by slip, failure reasons, worst cases,
 * every rehearsed pair) and docs/audits/CLASS10_REHEARSAL.md. A result worse than the recorded one (a lower found-and-fixed
 * rate, or fewer pairs found and fixed, rehearsed, or with the gap found, the fitting lesson, checked gap or the return) is refused within the same scoring version unless
 * --accept is given. The ratchet test is frontend/src/learning/class10-rehearsal.test.ts.
 */
import { fork } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { syllabusForClass, COVERAGE_COHORT, rehearse, sampleSkill, rehearsingClass, screen, slipById, slipsFor, type Outcome } from "../src/lab/rehearsal";
import { shownExplanations } from "../src/explanation-usage";
import { FIRST_SCORING, HALF_ODD, HALF_ODD_GROUP, fittingSkills, QUESTION_BUDGET, regressions, SCORING, SCORING_RULES, scoreRecovery, type Measures } from "./class10-rehearsal-score";

const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const perSkill = Number(arg("--per-skill", "14")), seed = Number(arg("--seed", "2026")), jobs = Number(arg("--jobs", "2"));
const worker = process.argv.includes("--worker"), accept = arg("--accept", ""), reportDir = arg("--report-dir", "");
const grade = Number(arg("--class", "10"));
const SLIPS = slipsFor(grade);
rehearsingClass(grade);
if (!Number.isInteger(grade) || grade < 1 || grade > 10) throw new Error("--class must be 1 through 10");
const VERSION = `class${grade}-rehearsal@1`;
const jsonName = `class${grade}-rehearsal.v1.json`, docName = `CLASS${grade}_REHEARSAL.md`;
const FILE = new URL(`../../../content/owner/${jsonName}`, import.meta.url);
const DOC = new URL(`../../../docs/audits/${docName}`, import.meta.url);

// ── the plan: every skill, its sampled problems, and the (problem, slip) pairs where the slip changes the learner's answer ──
const t0 = Date.now();
const syllabus = worker ? [] : syllabusForClass(grade);
const plan = syllabus.map((s) => ({ s, problems: sampleSkill(s, perSkill, seed, grade).map((id) => screen(id, grade)) }));
const pairs = plan.flatMap(({ s, problems }) => problems.flatMap((p) => p.slipped.filter((x) => x.changes).map((x) => ({
  skill: s.skill, qid: p.qid, slip: x.slip, exactAnswer: p.exact, slippedAnswer: x.text,
}))));
type Pair = typeof pairs[number];

const coverage = (problems: ReturnType<typeof screen>[]) => ({
  sampled: problems.length,
  independentlyWorked: problems.filter((p) => p.status === "ok").length,
  mistakeTestable: problems.filter((p) => p.slipped.some((s) => s.changes)).length,
  noWorker: problems.filter((p) => p.status === "no-worker").length,
  graderHeld: problems.filter((p) => p.status === "grader-held").length,
  workerDisagrees: problems.filter((p) => p.status === "worker-disagrees").length,
  noMarkableMistake: problems.filter((p) => p.status === "ok" && !p.slipped.some((s) => s.changes)).length,
});
const coverageProblems = plan.flatMap((p) => p.problems);
const familyOf = (id: string) => id.split(":")[1] ?? id;
const coverageReport = {
  ...coverage(coverageProblems), questionSlipPairs: pairs.length,
  exclusions: coverageProblems.flatMap(p => p.slipped.some(s => s.changes) ? [] : [{
    qid: p.qid, family: familyOf(p.qid), reason: p.status === "ok" ? "no-markable-mistake" : p.status,
  }]),
  byChapter: [...new Set(plan.map((p) => p.s.chapter))].sort((a,b)=>a-b).map((chapter) => ({
    chapter, title: plan.find((p) => p.s.chapter === chapter)!.s.chapterTitle,
    ...coverage(plan.filter((p) => p.s.chapter === chapter).flatMap((p) => p.problems)),
  })),
  bySkill: plan.map(({ s, problems }) => ({ skill: s.skill, ...coverage(problems) })),
  byFamily: [...new Set(coverageProblems.map((p) => familyOf(p.qid)))].sort().map((family) => ({
    family, ...coverage(coverageProblems.filter((p) => familyOf(p.qid) === family)),
  })),
};
if (process.argv.includes("--coverage-only")) {
  console.log(JSON.stringify({ grade, perSkill, seed, ...coverageReport }, null, 2));
  process.exit(0);
}

type Rec = Omit<Outcome, keyof ReturnType<typeof scoreRecovery>> & ReturnType<typeof scoreRecovery>
  & { problemSkill: string; s: number; exactAnswer?: string; slippedAnswer: string; asked?: string[]; explanations: string[] };
function runPair(p: Pair): Rec {
  const t = Date.now(), slip = slipById(p.slip);
  const learnerSlip = slip.id === HALF_ODD ? { ...slip, accepts: fittingSkills(p.qid, slip, "tn", grade) } : slip;
  const { run, outcome } = rehearse(p.qid, learnerSlip, 60, { grade });
  if (run.rows[0]?.right !== false || run.rows[0]?.provenance !== "computed" || !run.rows[0]?.fired?.includes(slip.id)) {
    throw new Error(`Screen and live first attempt disagree for ${p.qid} (${p.slip})`);
  }
  const scored = scoreRecovery(run.rows, p.qid, slip, "tn", grade);
  return { ...outcome, ...scored, skill: slip.skill, problemSkill: p.skill, exactAnswer: p.exactAnswer, slippedAnswer: p.slippedAnswer, s: Math.round((Date.now() - t) / 100) / 10,
    explanations: shownExplanations(run.events),
    ...(scored.passed ? {} : { asked: run.asked() }) };
}
// a worker process: rehearses the pair it is sent, sends the outcome back, and waits for the next
if (worker) {
  process.on("message", (p: Pair | { stop: true }) => { if ("stop" in p) process.exit(0); process.send!({ rec: runPair(p) }); });
  process.send!({ ready: true });
}
if (!worker) void (async () => {
console.log(`${VERSION}: ${syllabus.length} skills, ${plan.reduce((a, p) => a + p.problems.length, 0)} problems sampled, ${pairs.length} pairs to rehearse on ${jobs} jobs (${((Date.now() - t0) / 1000).toFixed(0)}s to plan)`);
// the pairs are handed out one at a time to `jobs` worker processes, so a slow pair does not hold the others up
const recs: Rec[] = [];
let next = 0;
await Promise.all(Array.from({ length: jobs }, () => new Promise<void>((ok, fail) => {
  const child = fork(fileURLToPath(import.meta.url), ["--class", String(grade), "--per-skill", String(perSkill), "--seed", String(seed), "--worker"], { execArgv: process.execArgv, stdio: ["ignore", "ignore", "inherit", "ipc"] });
  const give = () => { child.send(next < pairs.length ? pairs[next++] : { stop: true }); };
  child.on("message", (m: { ready?: boolean; rec?: Rec }) => { if (m.rec) { recs.push(m.rec); if (recs.length % 20 === 0) process.stdout.write(`${recs.length} `); } give(); });
  child.on("exit", (code) => (code === 0 ? ok() : fail(new Error(`a worker failed (${code})`))));
})));
const index = new Map(pairs.map((p, i) => [`${p.qid}|${p.slip}`, i]));
recs.sort((a, b) => index.get(`${a.qid}|${a.slip}`)! - index.get(`${b.qid}|${b.slip}`)!);
const seconds = Math.round((Date.now() - t0) / 1000);

// ── the scorecard ──
const fixed = (r: Rec) => r.passed;
const pct = (a: number, b: number) => (b ? Math.round((1000 * a) / b) / 10 : 0);
const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)]; };
const tally = (rs: Rec[]) => ({ pairs: rs.length, foundAndFixed: rs.filter(fixed).length, rate: pct(rs.filter(fixed).length, rs.length), gapFound: rs.filter((r) => r.gapFound).length, rightTeaching: rs.filter((r) => r.rightTeaching).length, checked: rs.filter((r) => r.checked).length, returned: rs.filter((r) => r.returned).length });
const problemsOf = (ps: typeof plan) => { const all = ps.flatMap((p) => p.problems); return { sampled: all.length, rehearsable: all.filter((p) => p.status === "ok").length, noWorker: all.filter((p) => p.status === "no-worker").length, workerDisagrees: all.filter((p) => p.status === "worker-disagrees").length, noSlipChanges: all.filter((p) => p.status === "ok" && !p.slipped.some((x) => x.changes)).length }; };
const summary = {
  skills: syllabus.length, ...(({ sampled, rehearsable, noWorker, workerDisagrees, noSlipChanges }) => ({ problemsSampled: sampled, problemsRehearsable: rehearsable, problemsMistakeTestable: coverageReport.mistakeTestable, problemsGraderHeld: coverageReport.graderHeld, problemsNoWorker: noWorker, problemsWorkerDisagrees: workerDisagrees, problemsNoSlipChanges: noSlipChanges }))(problemsOf(plan)),
  ...tally(recs),
  solvedAfterHelp: recs.filter((r) => r.endGroup === "solved after help").length, escalated: recs.filter((r) => r.endGroup === "escalated to a person").length, otherEnd: recs.filter((r) => r.endGroup === "other").length,
  medianQuestions: median(recs.map((r) => r.questions)), medianQuestionsToRecovery: median(recs.flatMap((r) => r.questionsToRecovery === null ? [] : [r.questionsToRecovery])),
  learnerStuckPairs: recs.filter((r) => r.stuck > 0).length,
};
const chapters = [...new Map(syllabus.map((s) => [s.chapter, s.chapterTitle])).entries()].sort((a, b) => a[0] - b[0]);
const byChapter = chapters.map(([n, title]) => { const skills = syllabus.filter((s) => s.chapter === n).map((s) => s.skill); return { chapter: n, title, skills: skills.length, ...problemsOf(plan.filter((p) => p.s.chapter === n)), ...tally(recs.filter((r) => skills.includes(r.problemSkill))) }; });
const bySkill = plan.map(({ s }) => ({ skill: s.skill, chapter: s.chapter, ...problemsOf(plan.filter((p) => p.s.skill === s.skill)), ...tally(recs.filter((r) => r.problemSkill === s.skill)) }));
const bySlip = SLIPS.map((sl) => ({ slip: sl.id, label: sl.label, example: sl.example, skill: sl.skill, ...tally(recs.filter((r) => r.slip === sl.id)) }));
const groups = new Map<string, Rec[]>();
for (const r of recs.filter((x) => !fixed(x))) {
  const reason = r.failure!;
  if (!groups.has(reason)) groups.set(reason, []);
  groups.get(reason)!.push(r);
}
const failures = [...groups.entries()].sort((a, b) => b[1].length - a[1].length).map(([reason, rs]) => ({ reason, count: rs.length, learnerStuck: rs.filter((r) => r.stuck > 0).length, example: { qid: rs[0].qid, slip: rs[0].slip, failure: rs[0].failure, gapQuestion: rs[0].gapQuestion, lessons: rs[0].lessons, end: rs[0].end, asked: rs[0].asked } }));
const worst = recs.filter((r) => !fixed(r)).sort((a, b) => b.questions - a.questions).slice(0, 10).map((r) => ({ qid: r.qid, slip: r.slip, failure: r.failure, questions: r.questions, end: r.end, lessons: r.lessons, stuck: r.stuck, asked: r.asked }));

// ── the ratchet ──
const cohort = COVERAGE_COHORT;
type Card = { scoring?: string; cohort?: string; summary: Measures; history: { at: string; perSkill: number; seed: number; pairs: number; foundAndFixed: number; rate: number; seconds: number; scoring?: string; cohort?: string; accepted?: string }[] };
let old: Card | null = null; try { old = JSON.parse(readFileSync(FILE, "utf8")) as Card; } catch { /* first run */ }
const worse = old ? regressions(old.summary, summary, old.scoring === SCORING && old.cohort === cohort) : [];
if (worse.length && !accept) { console.error(`\n${VERSION}: worse than the recorded result, nothing written (${worse.join("; ")}). Give --accept "<reason>" to record it anyway.`); process.exit(1); }
const history = [...(old?.history ?? []), { at: new Date().toISOString().slice(0, 10), perSkill, seed, scoring: SCORING, cohort, pairs: summary.pairs, foundAndFixed: summary.foundAndFixed, rate: summary.rate, seconds, ...(worse.length ? { accepted: `${accept} (${worse.join("; ")})` } : {}) }];
// Every scoring rule in the history, in plain words, so a jump at a rule change is not read as the app changing.
const rules = Object.fromEntries([...new Set(history.map((h) => h.scoring ?? FIRST_SCORING))].map((k) => {
  if (!SCORING_RULES[k]) throw new Error(`no plain-words description for scoring ${k} in SCORING_RULES`);
  return [k, SCORING_RULES[k]];
}));
const pairRows = recs.map((r) => ({ qid: r.qid, slip: r.slip, skill: r.problemSkill, gap: r.gapFound, teach: r.rightTeaching, checked: r.checked, back: r.returned, passed: r.passed,
  end: r.end, questions: r.questions, questionsToReturn: r.questionsToReturn, questionsToRecovery: r.questionsToRecovery, stuck: r.stuck, failure: r.failure,
  gapQuestion: r.gapQuestion, fittingLesson: r.fittingLesson, checkQuestion: r.checkQuestion, lessons: r.lessons, explanations: r.explanations, exactAnswer: r.exactAnswer, slippedAnswer: r.slippedAnswer, s: r.s }));
const halfOdd = recs.filter((r) => r.slip === HALF_ODD);
const droppingTheHalf = { slip: HALF_ODD, label: HALF_ODD_GROUP, ...tally(halfOdd), learners: pairRows.filter((r) => r.slip === HALF_ODD) };
if (reportDir) mkdirSync(reportDir, { recursive: true });
writeFileSync(reportDir ? join(reportDir, jsonName) : FILE, JSON.stringify({ schema: VERSION, scoring: SCORING, rules, cohort, coverage: coverageReport, questionBudget: QUESTION_BUDGET,
  note: "GENERATED by packages/learning/scripts/class10-rehearsal.ts. Simulated learners only, not evidence of pupil outcomes. A pass requires finding the actual gap, a fitting lesson, and then both a fresh unaided check and the original question coming back, in either order, within eight more questions (original mistake excluded). When the original comes back first, the learner must answer it right alone before the check.",
  params: { grade, perSkill, seed, slips: SLIPS.map((s) => ({ id: s.id, label: s.label, example: s.example, skill: s.id === HALF_ODD ? "non-whole division" : s.skill, ...(s.id === HALF_ODD ? {} : { accepts: s.accepts }) })) }, summary, history, byChapter, bySlip, droppingTheHalf, failures, worst, bySkill, pairs: pairRows }, null, 1) + "\n");

// ── the report for the owner ──
const L: string[] = [];
const short = (c: string) => c.replace(/^MATH\./, "");
L.push(`# Class ${grade} rehearsal (${VERSION})`, "", `Generated by \`packages/learning/scripts/class10-rehearsal.ts\` on ${history.at(-1)!.at}; do not edit by hand.`, "");
L.push(`## The headline`, "", `**Of ${summary.pairs} struggling-learner mistakes in Class ${grade} problems, ${summary.foundAndFixed} met all four recovery criteria (${summary.rate}%).**`, "");
L.push(`Under ${SCORING}, "found and fixed" requires the real gap to be found on the learner's own work, a fitting lesson, and then both a fresh check passed without help and the original problem coming back, in either order, within **${QUESTION_BUDGET} more questions**. When the original comes back before the check, the learner must have answered it right alone. Count every question after the first wrong answer up to the later of the two; lesson screens don't count. Per-learner counts are in the JSON report; “–” means the milestone was not reached. Whether the learner later solved the original unaided is reported separately. This is not comparable to the earlier fixed-lesson score, and recovery-outcome@1 counted only the check-then-return order.`, "");
L.push(`- Gap found: ${summary.gapFound} of ${summary.pairs}`, `- Fitting lesson: ${summary.rightTeaching}`, `- Fresh check passed: ${summary.checked}`, `- Back to the problem and solved alone after fitting teaching: ${summary.returned}`, `- How the runs ended: ${summary.solvedAfterHelp} solved after help, ${summary.escalated} sent to a teacher or parent, ${summary.otherEnd} other`, `- Questions per mistake (median): ${summary.medianQuestions}; questions to completed recovery where observed, including late ones (median): ${summary.medianQuestionsToRecovery ?? "–"}`, "");
L.push(`### How it works`, "", `A simulated learner has one independently modelled arithmetic or method slip. ${SLIPS.length} slips: ${SLIPS.map((s) => `${s.label} (${s.example})`).join("; ")}.`, "",
  `For each assigned Class ${grade} skill with a module in the Tamil Nadu release (${summary.skills} skills), up to ${perSkill} problems are drawn with a fixed seed (${seed}). The learner works each problem from its own words with its own arithmetic. A pair (problem, slip) is rehearsed only when the slip really changes the learner's answer. The app then runs exactly as on the family site, with default settings. The gap comes from the rehearsal learner's own arithmetic, not the app's diagnosis label. For non-whole division, an exact fraction method or a terminating decimal method can count if taught in the learner's syllabus. A multiplication-only lesson does not count.`, "",
  `What the simulated learner assumes, so the number is read fairly: it starts fresh in Class ${grade} (the app knows nothing about it yet); it answers every question the app asks with its own arithmetic where it has a method (the slip included), from the answer key where it has none (that part is scripted and proves nothing), and "I can't tell" for a question on its slip's own skill it has no method for; on a multiple-choice question whose choices do not include its own answer it picks the nearest choice; and the simulator treats a lesson on an eligible skill as repairing the slip; the scorer still checks whether the actual lesson fits (the rehearsal measures whether the app finds and teaches the right thing, not whether a lesson works).`, "");
L.push(`## By chapter`, "", `| Chapter | Problems sampled | Learner can work | Problems with a scored mistake | Mistakes rehearsed | Found and fixed | Gap found | Fitting lesson | Checked | Back and solved |`, `|---|---|---|---|---|---|---|---|---|---|---|`);
for (const c of byChapter) L.push(`| ${c.chapter}. ${c.title} | ${c.sampled} | ${c.rehearsable} | ${c.rehearsable - c.noSlipChanges} | ${c.pairs} | ${c.foundAndFixed} (${c.pairs ? `${c.rate}%` : "–"}) | ${c.gapFound} | ${c.rightTeaching} | ${c.checked} | ${c.returned} |`);
L.push(`| **All** | ${summary.problemsSampled} | ${summary.problemsRehearsable} | ${summary.problemsMistakeTestable} | ${summary.pairs} | **${summary.foundAndFixed} (${summary.rate}%)** | ${summary.gapFound} | ${summary.rightTeaching} | ${summary.checked} | ${summary.returned} |`, "");
L.push(`## By slip`, "", `| Slip | Mistakes | Found and fixed | Gap found | Fitting lesson | Checked | Back and solved |`, `|---|---|---|---|---|---|`);
for (const s of bySlip) L.push(`| ${s.label} (${s.example}) | ${s.pairs} | ${s.foundAndFixed} (${s.pairs ? `${s.rate}%` : "–"}) | ${s.gapFound} | ${s.rightTeaching} | ${s.checked} | ${s.returned} |`);
L.push("", `## ${HALF_ODD_GROUP}`, "", `${droppingTheHalf.foundAndFixed} of ${droppingTheHalf.pairs} simulated learners passed within ${QUESTION_BUDGET} questions.`, "",
  "| Learner / original question | First return (any) | Questions to checked return | Original solved unaided | Result |", "|---|---:|---:|---|---|");
for (const r of halfOdd) L.push(`| \`${r.qid}\` | ${r.questionsToReturn ?? "–"} | ${r.questionsToRecovery ?? "–"} | ${r.returned ? "yes" : "not shown"} | ${r.failure ?? "passed"} |`);
L.push("", `## Why mistakes were not fixed`, "", `The first thing that went wrong, in order: the wrong answer marked wrong, the gap found, fitting teaching, a fresh check, a return to the original question, then the question budget. "Learner stuck" counts runs where the app asked something this simulated learner cannot work (a limit of the rehearsal, not necessarily of the app).`, "", `| Reason | Mistakes | Learner stuck | Example (problem, slip) | What happened |`, `|---|---|---|---|---|`);
for (const f of failures) L.push(`| ${f.reason} | ${f.count} | ${f.learnerStuck} | \`${f.example.qid}\`, ${f.example.slip} | ${f.example.failure}; lessons: ${f.example.lessons.map(short).join(", ") || "none"}; ended: ${f.example.end}; asked: ${(f.example.asked ?? []).slice(1, 6).map((q) => `\`${q}\``).join(", ")} |`);
L.push("", `## What could not be rehearsed, and why`, "",
  `- ${summary.problemsNoWorker} of ${summary.problemsSampled} sampled problems are of question types the simulated learner has no worked method for (and no plain calculation in the question). They are counted, never guessed. The learner has a method for ${new Set(plan.flatMap((p) => p.problems.filter((x) => x.status !== "no-worker").map((x) => x.qid.split(":")[1]))).size} question families so far, written from the problem's own maths and checked against the answer key; each one was started with the Class 10 families that produce the most questions and use the most arithmetic.`,
  `- ${summary.problemsWorkerDisagrees} problems were dropped because the independently computed response did not agree with the grader.`,
  `- ${summary.problemsGraderHeld} problems were held by the grader. The rehearsal leaves grading and recovery rules unchanged.`,
  `- ${summary.problemsNoSlipChanges} problems have no distinct, gradeable wrong answer from the modeled slips. The coverage section of the JSON lists every excluded question by family and reason.`, "",
  `| Skill | Problems sampled | Learner can work | No worked method | Mistakes rehearsed | Found and fixed |`, `|---|---|---|---|---|---|`);
for (const s of bySkill) L.push(`| ${s.chapter}. ${short(s.skill)} | ${s.sampled} | ${s.rehearsable} | ${s.noWorker} | ${s.pairs} | ${s.foundAndFixed} |`);
L.push("", `## Worst cases`, "", `The unfixed mistakes with the most questions asked.`, "", `| Problem | Slip | Questions | Ended | Why |`, `|---|---|---|---|---|`);
for (const w of worst) L.push(`| \`${w.qid}\` | ${w.slip} | ${w.questions} | ${w.end} | ${w.failure} |`);
L.push("", `## Runs so far`, "", `Each recorded run, oldest first. A run marked **rule changed** was scored by a different rule from the run before it, and a run marked **learners changed** used a different set of simulated learners; the numbers on either side of such a mark are not comparable, so a jump there is not the app getting better or worse.`, "",
  `| Date | Found and fixed | Rate | Scoring rule | Note |`, `|---|---:|---:|---|---|`);
history.forEach((h, i) => {
  const prev = history[i - 1], rule = h.scoring ?? FIRST_SCORING;
  const notes = [...(prev && rule !== (prev.scoring ?? FIRST_SCORING) ? [`**rule changed**: ${rules[rule]}`] : []),
    ...(prev && h.cohort !== prev.cohort ? ["**learners changed**"] : []), ...(h.accepted ? [`accepted: ${h.accepted}`] : [])];
  L.push(`| ${h.at} | ${h.foundAndFixed} of ${h.pairs} | ${h.rate}% | ${rule} | ${notes.join("; ")} |`);
});
L.push("", `## Run`, "", `${summary.pairs} rehearsals on ${jobs} processes in ${seconds} s (per skill: ${perSkill} problems, seed ${seed}).`, "");
writeFileSync(reportDir ? join(reportDir, docName) : DOC, L.join("\n"));
console.log(`\n${VERSION}: of ${summary.pairs} mistakes, found and fixed ${summary.foundAndFixed} (${summary.rate}%); gap ${summary.gapFound}, teaching ${summary.rightTeaching}, checked ${summary.checked}, back ${summary.returned}; ${seconds}s`);
})();
