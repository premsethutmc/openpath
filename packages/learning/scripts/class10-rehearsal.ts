/**
 * class10-rehearsal@1: simulated struggling Class 10 learners (TN Samacheer), each with ONE typical arithmetic slip, meet
 * sampled problems of every Class 10 skill; we count how often the app finds the real gap, teaches it and brings the learner
 * back to the problem solved. MEASUREMENT ONLY (packages/learning/src/lab/rehearsal.ts says what is read from where).
 *
 *   node --import tsx ../packages/learning/scripts/class10-rehearsal.ts                       (from frontend/)
 *   … --per-skill 14 --seed 2026 --jobs 2                                                      (the defaults)
 *   … --accept "<reason>"     write a result worse than the one recorded (the reason is kept in the file's history)
 *
 * Writes content/owner/class10-rehearsal.v1.json (summary, by chapter, by skill, by slip, failure reasons, worst cases,
 * every rehearsed pair) and docs/audits/CLASS10_REHEARSAL.md. A result worse than the recorded one (a lower found-and-fixed
 * rate, or fewer pairs found and fixed, rehearsed, or with the gap found, the right lesson or the return) is refused unless
 * --accept is given. The ratchet test is frontend/src/learning/class10-rehearsal.test.ts.
 */
import { fork } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { graph } from "../src/graph";
import { class10Syllabus, rehearse, sampleSkill, screen, slipById, SLIPS, VERSION, type Outcome } from "../src/lab/rehearsal";

const arg = (k: string, d: string) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const perSkill = Number(arg("--per-skill", "14")), seed = Number(arg("--seed", "2026")), jobs = Number(arg("--jobs", "2"));
const worker = process.argv.includes("--worker"), accept = arg("--accept", "");
const FILE = new URL("../../../content/owner/class10-rehearsal.v1.json", import.meta.url);
const DOC = new URL("../../../docs/audits/CLASS10_REHEARSAL.md", import.meta.url);

// ── the plan: every skill, its sampled problems, and the (problem, slip) pairs where the slip changes the learner's answer ──
const t0 = Date.now();
const syllabus = class10Syllabus();
const plan = syllabus.map((s) => ({ s, problems: sampleSkill(s, perSkill, seed).map(screen) }));
const pairs = plan.flatMap(({ s, problems }) => problems.flatMap((p) => p.slipped.filter((x) => x.changes).map((x) => ({ skill: s.skill, qid: p.qid, slip: x.slip }))));

export type Rec = Outcome & { problemSkill: string; s: number; asked?: string[] };
function runPair(i: number): Rec {
  const p = pairs[i], t = Date.now(); const { run, outcome } = rehearse(p.qid, slipById(p.slip));
  const fixed = outcome.gapFound && outcome.rightTeaching && outcome.returned;
  return { ...outcome, problemSkill: p.skill, s: Math.round((Date.now() - t) / 100) / 10, ...(fixed ? {} : { asked: run.asked() }) };
}
// a worker process: rehearses the pair it is sent, sends the outcome back, and waits for the next
if (worker) {
  process.on("message", (m: { i: number | null }) => { if (m.i === null) process.exit(0); process.send!({ i: m.i, rec: runPair(m.i) }); });
  process.send!({ ready: true });
}
if (!worker) void (async () => {
console.log(`${VERSION}: ${syllabus.length} skills, ${plan.reduce((a, p) => a + p.problems.length, 0)} problems sampled, ${pairs.length} pairs to rehearse on ${jobs} jobs (${((Date.now() - t0) / 1000).toFixed(0)}s to plan)`);
// the pairs are handed out one at a time to `jobs` worker processes, so a slow pair does not hold the others up
const recs: Rec[] = [];
let next = 0;
await Promise.all(Array.from({ length: jobs }, () => new Promise<void>((ok, fail) => {
  const child = fork(fileURLToPath(import.meta.url), ["--per-skill", String(perSkill), "--seed", String(seed), "--worker"], { execArgv: process.execArgv, stdio: ["ignore", "ignore", "inherit", "ipc"] });
  const give = () => { const i = next < pairs.length ? next++ : null; child.send({ i }); };
  child.on("message", (m: { ready?: boolean; rec?: Rec }) => { if (m.rec) { recs.push(m.rec); if (recs.length % 20 === 0) process.stdout.write(`${recs.length} `); } give(); });
  child.on("exit", (code) => (code === 0 ? ok() : fail(new Error(`a worker failed (${code})`))));
})));
const index = new Map(pairs.map((p, i) => [`${p.qid}|${p.slip}`, i]));
recs.sort((a, b) => index.get(`${a.qid}|${a.slip}`)! - index.get(`${b.qid}|${b.slip}`)!);
const seconds = Math.round((Date.now() - t0) / 1000);

// ── the scorecard ──
const fixed = (r: Rec) => r.gapFound && r.rightTeaching && r.returned;
const pct = (a: number, b: number) => (b ? Math.round((1000 * a) / b) / 10 : 0);
const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)]; };
const tally = (rs: Rec[]) => ({ pairs: rs.length, foundAndFixed: rs.filter(fixed).length, rate: pct(rs.filter(fixed).length, rs.length), gapFound: rs.filter((r) => r.gapFound).length, rightTeaching: rs.filter((r) => r.rightTeaching).length, returned: rs.filter((r) => r.returned).length });
const problemsOf = (ps: typeof plan) => { const all = ps.flatMap((p) => p.problems); return { sampled: all.length, rehearsable: all.filter((p) => p.status === "ok").length, noWorker: all.filter((p) => p.status === "no-worker").length, workerDisagrees: all.filter((p) => p.status === "worker-disagrees").length, noSlipChanges: all.filter((p) => p.status === "ok" && !p.slipped.some((x) => x.changes)).length }; };
const summary = {
  skills: syllabus.length, ...(({ sampled, rehearsable, noWorker, workerDisagrees, noSlipChanges }) => ({ problemsSampled: sampled, problemsRehearsable: rehearsable, problemsNoWorker: noWorker, problemsWorkerDisagrees: workerDisagrees, problemsNoSlipChanges: noSlipChanges }))(problemsOf(plan)),
  ...tally(recs),
  solvedAfterHelp: recs.filter((r) => r.endGroup === "solved after help").length, escalated: recs.filter((r) => r.endGroup === "escalated to a person").length, otherEnd: recs.filter((r) => r.endGroup === "other").length,
  medianQuestions: median(recs.map((r) => r.questions)), medianBetween: median(recs.filter((r) => r.between !== null).map((r) => r.between!)),
  learnerStuckPairs: recs.filter((r) => r.stuck > 0).length,
};
const chapters = [...new Map(syllabus.map((s) => [s.chapter, s.chapterTitle])).entries()].sort((a, b) => a[0] - b[0]);
const byChapter = chapters.map(([n, title]) => { const skills = syllabus.filter((s) => s.chapter === n).map((s) => s.skill); return { chapter: n, title, skills: skills.length, ...problemsOf(plan.filter((p) => p.s.chapter === n)), ...tally(recs.filter((r) => skills.includes(r.problemSkill))) }; });
const bySkill = plan.map(({ s }) => ({ skill: s.skill, chapter: s.chapter, ...problemsOf(plan.filter((p) => p.s.skill === s.skill)), ...tally(recs.filter((r) => r.problemSkill === s.skill)) }));
const bySlip = SLIPS.map((sl) => ({ slip: sl.id, label: sl.label, example: sl.example, skill: sl.skill, ...tally(recs.filter((r) => r.slip === sl.id)) }));
const title = (c: string) => { try { return (graph.get(`MATH.${c}`) as { name?: string }).name ?? c; } catch { return c; } };
/** a failure grouped by what went wrong and the slip's own skill (by its title); any other skill is "another skill" */
const reasonKey = (r: Rec) => r.failure!.replace(/\b([a-z-]+\.[a-z-]+)\b/g, (c) => (slipById(r.slip).accepts.includes(`MATH.${c}`) ? `“${title(c)}”` : "<x>")).replace(/(<x>, )+<x>/g, "<x>").replace("also taught <x>", "also taught another skill as well as the slip's own").replace("taught <x> instead of", "taught another skill instead of");
const groups = new Map<string, Rec[]>(); for (const r of recs.filter((x) => !fixed(x))) { const k = reasonKey(r); if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(r); }
const failures = [...groups.entries()].sort((a, b) => b[1].length - a[1].length).map(([reason, rs]) => ({ reason, count: rs.length, learnerStuck: rs.filter((r) => r.stuck > 0).length, example: { qid: rs[0].qid, slip: rs[0].slip, failure: rs[0].failure, gapQuestion: rs[0].gapQuestion, lessons: rs[0].lessons, end: rs[0].end, asked: rs[0].asked } }));
const worst = recs.filter((r) => !fixed(r)).sort((a, b) => b.questions - a.questions).slice(0, 10).map((r) => ({ qid: r.qid, slip: r.slip, failure: r.failure, questions: r.questions, end: r.end, lessons: r.lessons, stuck: r.stuck, asked: r.asked }));

// ── the ratchet ──
type Card = { summary: typeof summary; history: { at: string; perSkill: number; seed: number; pairs: number; foundAndFixed: number; rate: number; seconds: number; accepted?: string }[] };
let old: Card | null = null; try { old = JSON.parse(readFileSync(FILE, "utf8")) as Card; } catch { /* first run */ }
const worse = old ? (["rate", "foundAndFixed", "pairs", "gapFound", "rightTeaching", "returned"] as const).filter((k) => summary[k] < old!.summary[k]).map((k) => `${k} ${old!.summary[k]} → ${summary[k]}`) : [];
if (worse.length && !accept) { console.error(`\n${VERSION}: worse than the recorded result, nothing written (${worse.join("; ")}). Give --accept "<reason>" to record it anyway.`); process.exit(1); }
const history = [...(old?.history ?? []), { at: new Date().toISOString().slice(0, 10), perSkill, seed, pairs: summary.pairs, foundAndFixed: summary.foundAndFixed, rate: summary.rate, seconds, ...(worse.length ? { accepted: `${accept} (${worse.join("; ")})` } : {}) }];
const pairRows = recs.map((r) => ({ qid: r.qid, slip: r.slip, skill: r.problemSkill, gap: r.gapFound, teach: r.rightTeaching, back: r.returned, end: r.end, questions: r.questions, between: r.between, stuck: r.stuck, failure: r.failure, gapQuestion: r.gapQuestion, lessons: r.lessons, s: r.s }));
writeFileSync(FILE, JSON.stringify({ schema: VERSION, note: "GENERATED by packages/learning/scripts/class10-rehearsal.ts. Simulated struggling Class 10 (Tamil Nadu) learners, each with one arithmetic slip, meet sampled problems of every Class 10 skill. Found and fixed = the app checked the slip's own operation alone and saw it wrong, taught that skill and nothing else, and the learner then solved the original problem alone. Engineering evidence only: it shows how the app behaves, not that a child learns.",
  params: { perSkill, seed, slips: SLIPS.map((s) => ({ id: s.id, label: s.label, example: s.example, skill: s.skill, accepts: s.accepts })) }, summary, history, byChapter, bySlip, failures, worst, bySkill, pairs: pairRows }, null, 1) + "\n");

// ── the report for the owner ──
const L: string[] = [];
const short = (c: string) => c.replace(/^MATH\./, "");
L.push(`# Class 10 rehearsal (${VERSION})`, "", `Generated by \`packages/learning/scripts/class10-rehearsal.ts\` on ${history.at(-1)!.at}; do not edit by hand. Shown to the owner at \`/owner/#rehearsal\`.`, "");
L.push(`## The headline`, "", `**Of ${summary.pairs} struggling-learner mistakes in Class 10 problems, the app found and fixed ${summary.foundAndFixed} (${summary.rate}%).**`, "");
L.push(`"Found and fixed" means all three happened: the app asked a question on the learner's real gap and saw it wrong (the gap found), taught that one skill and nothing else (the right teaching), and the learner then solved the original problem on their own (back to the problem). Ending "solved" is not enough on its own.`, "");
L.push(`- Gap found: ${summary.gapFound} of ${summary.pairs} (${pct(summary.gapFound, summary.pairs)}%)`, `- Right teaching: ${summary.rightTeaching} (${pct(summary.rightTeaching, summary.pairs)}%)`, `- Back to the problem and solved alone: ${summary.returned} (${pct(summary.returned, summary.pairs)}%)`, `- How the runs ended: ${summary.solvedAfterHelp} solved after help, ${summary.escalated} sent to a teacher or parent, ${summary.otherEnd} other`, `- Questions per mistake (median): ${summary.medianQuestions}; between the lesson and the return (median): ${summary.medianBetween ?? "–"}`, "");
L.push(`### How it works`, "", `A simulated learner has one slip, written out as its own arithmetic. ${SLIPS.length} slips: ${SLIPS.map((s) => `${s.label} (${s.example})`).join("; ")}.`, "",
  `For every Class 10 skill of the Tamil Nadu syllabus (${summary.skills} skills), ${perSkill} problems are drawn with a fixed seed (${seed}). The learner works each problem from its own words with its own arithmetic. A pair (problem, slip) is rehearsed only when the slip really changes the learner's answer. The app then runs exactly as on the family site, with default settings. The right skill for each slip is fixed in the rehearsal file, never read from the app.`, "",
  `What the simulated learner assumes, so the number is read fairly: it starts fresh in Class 10 (the app knows nothing about it yet); it answers every question the app asks with its own arithmetic where it has a method (the slip included), from the answer key where it has none (that part is scripted and proves nothing), and "I can't tell" for a question on its slip's own skill it has no method for; on a multiple-choice question whose choices do not include its own answer it picks the nearest choice; and a lesson on its slip's own skill repairs the slip (the rehearsal measures whether the app finds and teaches the right thing, not whether a lesson works).`, "");
L.push(`## By chapter`, "", `| Chapter | Problems sampled | Learner can work | Mistakes rehearsed | Found and fixed | Gap found | Right teaching | Back and solved |`, `|---|---|---|---|---|---|---|---|`);
for (const c of byChapter) L.push(`| ${c.chapter}. ${c.title} | ${c.sampled} | ${c.rehearsable} | ${c.pairs} | ${c.foundAndFixed} (${c.pairs ? `${c.rate}%` : "–"}) | ${c.gapFound} | ${c.rightTeaching} | ${c.returned} |`);
L.push(`| **All** | ${summary.problemsSampled} | ${summary.problemsRehearsable} | ${summary.pairs} | **${summary.foundAndFixed} (${summary.rate}%)** | ${summary.gapFound} | ${summary.rightTeaching} | ${summary.returned} |`, "");
L.push(`## By slip`, "", `| Slip | Mistakes | Found and fixed | Gap found | Right teaching | Back and solved |`, `|---|---|---|---|---|---|`);
for (const s of bySlip) L.push(`| ${s.label} (${s.example}) | ${s.pairs} | ${s.foundAndFixed} (${s.pairs ? `${s.rate}%` : "–"}) | ${s.gapFound} | ${s.rightTeaching} | ${s.returned} |`);
L.push("", `## Why mistakes were not fixed`, "", `The first thing that went wrong, in order: the wrong answer marked wrong, the gap found, the right teaching, back to the problem. "Learner stuck" counts runs where the app asked something this simulated learner cannot work (a limit of the rehearsal, not necessarily of the app).`, "", `| Reason | Mistakes | Learner stuck | Example (problem, slip) | What happened |`, `|---|---|---|---|---|`);
for (const f of failures) L.push(`| ${f.reason} | ${f.count} | ${f.learnerStuck} | \`${f.example.qid}\`, ${f.example.slip} | ${f.example.failure}; lessons: ${f.example.lessons.map(short).join(", ") || "none"}; ended: ${f.example.end}; asked: ${(f.example.asked ?? []).slice(1, 6).map((q) => `\`${q}\``).join(", ")} |`);
L.push("", `## What could not be rehearsed, and why`, "",
  `- ${summary.problemsNoWorker} of ${summary.problemsSampled} sampled problems are of question types the simulated learner has no worked method for (and no plain calculation in the question). They are counted, never guessed. The learner has a method for ${new Set(plan.flatMap((p) => p.problems.filter((x) => x.status !== "no-worker").map((x) => x.qid.split(":")[1]))).size} question families so far, written from the problem's own maths and checked against the answer key; each one was started with the Class 10 families that produce the most questions and use the most arithmetic.`,
  `- ${summary.problemsWorkerDisagrees} problems were dropped because the learner's method, worked without a slip, did not give the key's answer.`,
  `- ${summary.problemsNoSlipChanges} problems the learner can work are not changed by any of the slips (for example, all-positive whole-number work with no carrying): there is no mistake to rehearse.`, "",
  `| Skill | Problems sampled | Learner can work | No worked method | Mistakes rehearsed | Found and fixed |`, `|---|---|---|---|---|---|`);
for (const s of bySkill) L.push(`| ${s.chapter}. ${short(s.skill)} | ${s.sampled} | ${s.rehearsable} | ${s.noWorker} | ${s.pairs} | ${s.foundAndFixed} |`);
L.push("", `## Worst cases`, "", `The unfixed mistakes with the most questions asked.`, "", `| Problem | Slip | Questions | Ended | Why |`, `|---|---|---|---|---|`);
for (const w of worst) L.push(`| \`${w.qid}\` | ${w.slip} | ${w.questions} | ${w.end} | ${w.failure} |`);
L.push("", `## Run`, "", `${summary.pairs} rehearsals on ${jobs} processes in ${seconds} s (per skill: ${perSkill} problems, seed ${seed}).`, "");
writeFileSync(DOC, L.join("\n"));
console.log(`\n${VERSION}: of ${summary.pairs} mistakes, found and fixed ${summary.foundAndFixed} (${summary.rate}%); gap ${summary.gapFound}, teaching ${summary.rightTeaching}, back ${summary.returned}; ${seconds}s`);
})();
