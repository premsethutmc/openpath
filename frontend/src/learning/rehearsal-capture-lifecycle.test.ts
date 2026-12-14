import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { gzipSync } from "node:zlib";
import { readManifest, type Manifest } from "../../../packages/learning/scripts/rehearsal-captures";

const root = resolve(import.meta.dirname, "../../..");
const frontend = join(root, "frontend");
const cli = join(root, "packages/learning/scripts/explanation-attribution.ts");
const compiled = readManifest(readFileSync(join(root, "docs/audits/explanation-usage-captures.v2.json")), "fixture");
const dec13 = "github-actions:premsethutmc/openpath:49127184314:151121590877";
const oldSelected = compiled.captures.find((c) => c.executionId === dec13)!;
// Don't let the future main scorecard or incoming manifest entries change the test fixture.
const initialManifest: Manifest = { ...compiled, selectedExecution: dec13,
  captures: compiled.captures.filter((c) => [compiled.auditExecution, dec13].includes(c.executionId)) };
const originalManifest = Buffer.from(JSON.stringify(initialManifest));
const { grade, seed, perSkill, board, schema, scoring, cohortModel, questionBudget } = oldSelected.config;
const fixture = { params: { grade, seed, perSkill, board }, schema, scoring, cohort: cohortModel, questionBudget,
  summary: oldSelected.summary, pairs: oldSelected.pairs };
const raw = Buffer.from(JSON.stringify(fixture));
const id = (i: number) => `github-actions:premsethutmc/openpath:80001:${50000 + i}`;

function hostedLog(report: Buffer, job: number) {
  const d = JSON.parse(report.toString());
  const t = (second: string, line: string) => `rehearse (10, ref)\tstep\t2026-12-${14 + job}T12:00:${second}.0000000Z ${line}`;
  return [
    t("00", "[command]/usr/bin/git log -1 --format=%H"),
    t("01", "2".repeat(40)),
    t("02", `##[group]Run node --import tsx ../packages/learning/scripts/class10-rehearsal.ts --class ${d.params.grade} --seed ${d.params.seed} --per-skill ${d.params.perSkill} --jobs 2 --report-dir ../rehearsal-out`),
    t("03", "REHEARSAL-JSON-BEGIN"),
    t("04", gzipSync(report).toString("base64")),
    t("05", "REHEARSAL-JSON-END"),
  ].join("\n");
}

test("queue CLI: verified capture lifecycle, freshness, exclusions, and deterministic pinned output", { timeout: 180_000 }, (t) => {
  const dir = mkdtempSync(join(tmpdir(), "explanation-capture-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const manifestPath = join(dir, "manifest.json"), tracked = join(dir, "tracked.json"),
    queue = join(dir, "queue.md"), audit = join(dir, "audit.json"), log = join(dir, "job.log"), alternate = join(dir, "supplied.json");
  writeFileSync(manifestPath, originalManifest); writeFileSync(tracked, raw);
  const get = () => JSON.parse(readFileSync(audit, "utf8"));
  const manifest = () => readManifest(readFileSync(manifestPath), "test manifest");
  const args = ["--import", "tsx", cli, "queue", "--manifest", manifestPath, "--stored-rehearsal", tracked, "--queue-out", queue, "--audit-out", audit];
  const run = (...extra: string[]) => execFileSync(process.execPath, [...args, ...extra], { cwd: frontend, encoding: "utf8" });
  const reject = (pattern: RegExp, ...extra: string[]) => {
    const before = readFileSync(manifestPath), oldOutput = readFileSync(audit);
    const result = spawnSync(process.execPath, [...args, ...extra], { cwd: frontend, encoding: "utf8" });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, pattern);
    assert.deepEqual(readFileSync(manifestPath), before);
    assert.deepEqual(readFileSync(audit), oldOutput);
  };
  const input = (identity: string, opt: string[] = []) => ["--record-captures", "--execution", identity, "--job-log", log, ...opt];
  writeFileSync(log, hostedLog(raw, 0));
  run(...input(id(0)));
  const pinnedBaseline = get(), baseCount = pinnedBaseline.historicalCaptures.length;
  assert.equal(pinnedBaseline.freshness.status, "tracked report is selected");
  assert.equal(baseCount, 3);
  const first = pinnedBaseline.queue[0];
  const active = `${first.id}@${first.currentHash}`;

  const approved = pinnedBaseline.reconciliation.find((r: { exclusionReason: string }) => r.exclusionReason === "current-status:approved");
  assert.ok(approved);
  const attribution = JSON.parse(readFileSync(join(root, "docs/audits/explanation-authorship.v1.json"), "utf8"));
  const unresolved = attribution.records.find((r: { current: boolean; status: string; verified: boolean }) =>
    r.current && r.status === "pending_review" && !r.verified);
  assert.ok(unresolved);
  const noQueue = [`${approved.id}@${approved.currentHash}`, `${unresolved.id}@${unresolved.hash}`];
  const unknown = `${first.id}@sha256:${"0".repeat(64)}`;
  const revs = (present: boolean) => {
    const f = structuredClone(fixture);
    f.pairs = f.pairs.map((p, i) => ({ ...p,
      explanations: i === 0 ? [...noQueue, unknown, "malformed", "strategy@none", ...(present ? [active, active] : [])] : noQueue }));
    return Buffer.from(JSON.stringify(f));
  };

  const next = revs(true);
  writeFileSync(tracked, next);
  // New report cannot be ignored merely because an older selection already exists.
  reject(/untracked Class 10 rehearsal artifact.*--record-captures/);
  run("--pinned");
  const pinnedBytes = readFileSync(audit);
  run("--pinned");
  assert.deepEqual(readFileSync(audit), pinnedBytes);
  assert.equal(get().selectedCapture.executionId, id(0));

  writeFileSync(log, hostedLog(next, 1));
  run(...input(id(1)));
  const one = get();
  assert.equal(one.selectedCapture.executionId, id(1));
  assert.equal(one.freshness.status, "tracked report is selected");
  assert.equal(one.historicalCaptures.length, baseCount + 1);
  const oneRow = one.queue.find((r: { id: string }) => r.id === first.id);
  assert.equal(oneRow.currentEpisodes, 2);
  assert.equal(oneRow.historicalCurrentEpisodes, first.historicalCurrentEpisodes + 2);
  assert.ok(oneRow.historicalLearners - first.historicalLearners <= 1);
  assert.ok(!one.queue.some((r: { id: string }) => [approved.id, unresolved.id].includes(r.id)));
  assert.equal(one.reconciliation.find((r: { id: string }) => r.id === approved.id).eligibleReviewer, null);
  assert.ok(one.diagnostics.some((r: { key: string; reason: string }) => r.key === unknown && r.reason === "unknown-revision"));

  // Reformat the artifact, reorder learners and observations, and change non-usage fields. Same
  // GitHub execution and same observations must not be treated as a new run.
  const formatted = JSON.parse(next.toString());
  formatted.extra = { fakeRunId: "other" };
  formatted.pairs.reverse();
  formatted.pairs.forEach((p: { explanations: string[] }) => p.explanations.reverse());
  writeFileSync(alternate, JSON.stringify(formatted, null, 1));
  const beforeDuplicate = readFileSync(manifestPath);
  run(...input(id(1), ["--rehearsal", alternate]));
  assert.deepEqual(readFileSync(manifestPath), beforeDuplicate);
  assert.deepEqual(get(), one);
  reject(/copied workflow evidence relabelled/, ...input(id(2)));
  writeFileSync(log, hostedLog(Buffer.from(JSON.stringify(formatted, null, 1)), 1));
  reject(/copied workflow evidence relabelled/, ...input(id(2)));
  writeFileSync(log, hostedLog(revs(false), 1));
  reject(/conflicting evidence for execution/, ...input(id(1)));

  // Genuine separate jobs may produce identical report bytes. Preserve their repeated episodes,
  // but still count each learner once. Then ingest a later capture without this current hash.
  writeFileSync(log, hostedLog(next, 2));
  run(...input(id(2)));
  const two = get();
  assert.equal(two.selectedCapture.executionId, id(2));
  const twoRow = two.queue.find((r: { id: string }) => r.id === first.id);
  assert.equal(twoRow.historicalLearners, oneRow.historicalLearners);
  assert.equal(twoRow.historicalCurrentEpisodes, oneRow.historicalCurrentEpisodes + 2);
  assert.equal(two.selectedCapture.artifactDigest, one.selectedCapture.artifactDigest);
  assert.notEqual(two.selectedCapture.workflowLogDigest, one.selectedCapture.workflowLogDigest);
  assert.equal(two.freshness.status, "tracked report matches selected artifact");

  const latest = revs(false);
  writeFileSync(log, hostedLog(latest, 3)); writeFileSync(tracked, latest);
  run(...input(id(3)));
  const three = get();
  assert.equal(three.historicalCaptures.length, baseCount + 3);
  const threeRow = three.queue.find((r: { id: string }) => r.id === first.id);
  assert.equal(threeRow.currentLearners, 0);
  assert.equal(threeRow.currentEpisodes, 0);
  assert.equal(threeRow.historicalCurrentEpisodes, twoRow.historicalCurrentEpisodes);
  assert.equal(threeRow.exposureStatus, "current historical only");
  assert.ok(threeRow.predecessors.length);
  run("--pinned", id(0));
  assert.deepEqual(readFileSync(audit), pinnedBytes);

  const foreign = structuredClone(fixture);
  foreign.pairs[0]!.qid += "-different-question";
  writeFileSync(log, hostedLog(Buffer.from(JSON.stringify(foreign)), 4));
  reject(/incompatible cohort.*--archive-other-cohort/, ...input(id(4)));
  run(...input(id(4), ["--archive-other-cohort"]));
  assert.equal(get().historicalCaptures.length, baseCount + 3);
  assert.equal(get().separateCohorts.length, 1);
  assert.equal(get().selectedCapture.executionId, id(3));
  const duplicate = structuredClone(fixture);
  duplicate.pairs[0] = duplicate.pairs[1]!;
  writeFileSync(log, hostedLog(Buffer.from(JSON.stringify(duplicate)), 5));
  reject(/duplicate simulated learner key/, ...input(id(5)));

  const good = manifest();
  const invalid: Manifest = structuredClone(good);
  invalid.captures[0]!.pairs[0]!.explanations.push(active);
  writeFileSync(manifestPath, JSON.stringify(invalid));
  reject(/canonical usage or cohort digest mismatch/);
  writeFileSync(manifestPath, JSON.stringify({ ...good, captures: [...good.captures, good.captures[0]] }));
  reject(/duplicate execution identity/);
  writeFileSync(manifestPath, JSON.stringify({ ...good, captures: good.captures.filter((c) => c.executionId !== dec13) }));
  reject(/December 13 matched candidate capture is missing/);
  writeFileSync(manifestPath, JSON.stringify(good));
  run();
  const expected = [readFileSync(queue), readFileSync(audit)];
  run();
  assert.deepEqual([readFileSync(queue), readFileSync(audit)], expected);
});
