#!/usr/bin/env node
// regen@1: regenerate every generated learning file, in the one order that works, with Node (as CI and the server grader).
//
//   node tools/regen.mjs            write the generated files (commit them with the change that caused them)
//   node tools/regen.mjs --check    regenerate, then fail (exit 1) if any generated file differs from git: CI runs this.
//                                   It never commits; a diff means "run node tools/regen.mjs and commit the result".
//   node tools/regen.mjs --list     print the steps and the generated paths
//   … --jobs N                      worker threads for the slow steps (default: every core; 1 = one process, as before)
//
// regen-jobs@1: specs, coverage, compile-coverage and review sync compute their slow per-item work (a family's
// specification or validation, a module's validation) on worker threads (packages/learning/scripts/parallel.ts), then
// write their files in their own order as before, so the files are byte-for-byte those of one process. The other steps
// stay single-threaded: library, problem-templates and teaching are not slow enough to repay starting the workers, and
// the rest take seconds. CI's check (--check, in parallel jobs) proves the output is unchanged.
//
// regen-commit@1: to rebuild on GitHub instead of here, end a commit message with [regen] and push to a branch (not main):
// .github/workflows/regen-commit.yml runs this, tools/recertify.sh and the COVERAGE.md refresh, and pushes the result.
//
// Node only. Bun computes a few float results differently in the last digit (e.g. 0.3456 vs 0.34559999999999996 for a
// predicted wrong answer), which changes three families' fingerprints and fails the check; the grader runs under Node, so
// Node's results are the reference. Fingerprints are deliberately NOT rounded: a validator that accepts a different set of
// answers on another engine (atgen) also changes the fingerprint, and rounding could hide that. Run under Bun, this refuses.
//
// TypeScript is loaded with tsx from frontend/node_modules (npm ci in frontend). TS_IMPORT overrides the loader.
// Not regenerated here (on purpose): content/learning/teaching-contract-baseline.v1.json is a ratchet lowered by hand
// (bun packages/learning/scripts/teaching-contract.ts) so a rise in violations fails its test instead of being written over.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

if (process.versions.bun) {
  console.error("regen@1: run with node, not bun (Bun's float results differ in the last digit; see the header of this file).");
  process.exit(2);
}
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fe = join(root, "frontend");
const ts = process.env.TS_IMPORT || "tsx";
const esbuild = process.env.ESBUILD || join(fe, "node_modules/.bin/esbuild");

/** The steps, in order: specs → library → parity → coverage → expansion → board releases → compiled coverage →
 *  review registries (sync) → server grader bundle. Each reads what the previous ones wrote. */
const node = (script, ...args) => ({ cmd: process.execPath, args: ["--import", ts, script, ...args], cwd: fe });
export const STEPS = [
  ["question-status", node("../packages/learning/scripts/question-status.ts")],
  ["specs", node("../packages/learning/scripts/specs.ts")],
  ["library", node("../packages/learning/scripts/library.ts")],
  // read-problem@1: the shapes of the problems each family prints, for reading a typed problem
  ["problem-templates", node("../packages/learning/scripts/problem-templates.ts")],
  ["families-parity", node("../packages/learning/scripts/families-parity.ts")],
  ["coverage", node("../packages/learning/scripts/coverage.ts")],
  ["expansion", { cmd: "python3", args: ["../content/learning/src/expansion.py"], cwd: fe }],
  ["board-releases", node("../packages/learning/scripts/board-releases.ts")],
  ["compile-coverage", node("../packages/learning/scripts/compile-coverage.ts")],
  // a module or family that changed goes back to draft, stamped with the current time (a real change must be committed anyway)
  ["review sync", node("../packages/learning/scripts/review.ts", "sync")],
  ["explanation-review sync", node("../packages/learning/scripts/explanation-review.ts", "sync")],
  // teaching-review@1: the story lessons and help cards the owner approves (their current hashes)
  ["teaching", node("../packages/learning/scripts/teaching.ts")],
  ["grader bundle", { cmd: process.execPath, args: ["tools/mathematics/server-grader/build.mjs"], cwd: root, env: { ESBUILD: esbuild } }],
];
/** Every file the steps write (the check compares these with git, including new untracked files under them). */
export const GENERATED = [
  "content/learning/question-status.v1.json",
  "content/learning/family-specs.v1.json", "content/learning/generated.v1.json", "content/learning/library.v1.json", "content/learning/problem-templates.v1.json",
  "content/learning/families-parity.v1.json", "docs/learning-year/COVERAGE.md", "content/learning/competency-expansion.v1.json",
  "content/learning/syllabus", "content/learning/curricula", "packages/learning/src/board-releases.ts",
  "content/learning/coverage-matrix.v1.json", "docs/mathematics/COVERAGE_MATRIX.md", "content/learning/marking-parity.v1.json",
  "content/learning/review.v1.json", "content/learning/explanation-review.v1.json", "content/learning/explanation-blocklist.v1.json", "content/learning/teaching.v1.json",
  "backend/family/grader/grader.mjs", "backend/family/grader/grader.manifest.json",
];

const ji = process.argv.indexOf("--jobs");
if (ji > 0) {
  const n = Number(process.argv[ji + 1]);
  if (!Number.isInteger(n) || n < 1) {
    console.error("regen@1: --jobs takes a whole number ≥ 1");
    process.exit(2);
  }
  process.env.REGEN_JOBS = String(n); // read by packages/learning/scripts/parallel.ts in each step
}
const mode = process.argv.includes("--check") ? "check" : process.argv.includes("--list") ? "list" : "write";
if (mode === "list") {
  STEPS.forEach(([name, s], i) => console.log(`${i + 1}. ${name}: ${[s.cmd === process.execPath ? "node" : s.cmd, ...s.args].join(" ")}`));
  console.log(`generated: ${GENERATED.join(" ")}`);
  process.exit(0);
}
if (!process.env.TS_IMPORT && !existsSync(join(fe, "node_modules/tsx"))) {
  console.error("regen@1: tsx is missing: run `npm ci` in frontend (or set TS_IMPORT to another TypeScript loader).");
  process.exit(2);
}
// regen-split@1: `--check --only a,b` runs only the named steps against the committed inputs and checks the generated
// files. CI runs every step this way in parallel jobs: if each step reproduces the committed files from the committed
// files before it, the whole chain does (the first step reads only sources), so the split check equals the full one.
const oi = process.argv.indexOf("--only");
const only = oi > 0 ? new Set(String(process.argv[oi + 1] ?? "").split(",").map((x) => x.trim()).filter(Boolean)) : null;
if (only) {
  const unknown = [...only].filter((n) => !STEPS.some(([name]) => name === n));
  if (!only.size || unknown.length || mode !== "check") {
    console.error(mode !== "check" ? "regen@1: --only is for --check (a partial write could leave later files stale)" : `regen@1: no such step: ${unknown.join(", ") || "(none given)"} (see --list)`);
    process.exit(2);
  }
}
const t0 = Date.now();
for (const [name, s] of STEPS.filter(([name]) => !only || only.has(name))) {
  const t = Date.now();
  const r = spawnSync(s.cmd, s.args, { cwd: s.cwd, env: { ...process.env, ...(s.env ?? {}) }, stdio: ["ignore", "pipe", "inherit"], maxBuffer: 1 << 28 });
  const tail = String(r.stdout ?? "").trim().split("\n").at(-1)?.slice(0, 160) ?? "";
  console.log(`regen ${name}: ${((Date.now() - t) / 1000).toFixed(1)} s${tail ? `  (${tail})` : ""}`);
  if (r.status !== 0) {
    console.error(`regen@1: step "${name}" failed (exit ${r.status})`);
    process.exit(1);
  }
}
console.log(`regen: all steps ${((Date.now() - t0) / 1000).toFixed(1)} s`);
if (mode === "check") {
  const changed = execFileSync("git", ["status", "--porcelain", "--untracked-files=all", "--", ...GENERATED], { cwd: root, encoding: "utf8" }).trim();
  if (changed) {
    console.error(`regen@1: generated files are out of date:\n${changed}\nRun \`node tools/regen.mjs\` (Node, not Bun) and commit the result.`);
    execFileSync("git", ["diff", "--stat", "--", ...GENERATED], { cwd: root, stdio: "inherit" });
    process.exit(1);
  }
  console.log("regen: generated files are up to date");
}
