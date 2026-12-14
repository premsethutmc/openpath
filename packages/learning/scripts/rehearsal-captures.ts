/** Offline evidence lifecycle for the review queue. Does not run or import recovery. */
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";

const SHA = /^[a-f0-9]{40}$/;
const DIGEST = /^sha256:[a-f0-9]{64}$/;
const EXECUTION = /^github-actions:premsethutmc\/openpath:([1-9]\d*):([1-9]\d*)$/;
const SCHEMA = "explanation-usage-captures@2";
const fail = (message: string): never => { throw new Error("queue captures: " + message); };
export const digest = (s: string | Buffer) => "sha256:" + createHash("sha256").update(s).digest("hex");
const json = (v: unknown): string => JSON.stringify(v);
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const nonempty = (x: unknown): x is string => typeof x === "string" && !!x.trim() && x === x.trim();
const integer = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x);
const matches = (x: unknown, pattern: RegExp): x is string => nonempty(x) && pattern.test(x);
function parse(text: string | Buffer, label: string): unknown {
  try { return JSON.parse(text.toString()); } catch { return fail(`${label}: invalid JSON`); }
}
export type Pair = { qid: string; slip: string; explanations: string[] };
export const caseKey = (p: Pair) => json([p.qid, p.slip]);
type Config = { board: "tn"; grade: number; seed: number; perSkill: number; schema: string; scoring: string; cohortModel: string; questionBudget: number };
type Observations = { config: Config; summary: { pairs: number; foundAndFixed: number; escalated: number }; pairs: Pair[]; cohortDigest: string; usageDigest: string };
type ReadReport = Observations & { artifactDigest: string };
export type Capture = ReadReport & { executionId: string; sourceCommit: string; checkoutAt: string; completedAt: string; runnerJobs: number; workflowLogDigest: string };
export type Manifest = { schema: typeof SCHEMA; auditExecution: string; selectedExecution: string; captures: Capture[] };
export const AUDIT_EXECUTION = "github-actions:premsethutmc/openpath:48810941200:150073836584";
const AUDIT_USAGE = "sha256:5dd95130c83ea2e635eddbfd50748fd3c5428731e66d12125dab2c5e3dadc0c9";
const AUDIT_SOURCE = "d2691b4dc1fc5e22ee03a7f26a0f3996e684e027";
export const AUDIT_ARTIFACT = "sha256:5d92ee1bd86e495222fb715adc58dfdceebaa911889eea4ebf3ac43a3bd253a9";
const DEC13_EXECUTION = "github-actions:premsethutmc/openpath:49127184314:151121590877";
const DEC13_ARTIFACT = "sha256:6e7edc38921fdb44b803941c5474409ec6b925eadf79ed4d87c28f97df691be1";
const DEC13_USAGE = "sha256:03977e4e916d3033afd9ae8d989a618467b48a410e0e2e9a448729980ed6aeec";

function config(x: unknown, label: string): Config {
  if (!isObject(x)) return fail(`${label}: missing rehearsal configuration`);
  const { board, grade, seed, perSkill, schema, scoring, cohortModel, questionBudget } = x;
  if (board !== "tn" || !integer(grade) || grade < 1 || grade > 12 || !integer(seed) || !integer(perSkill) || perSkill < 1 ||
      schema !== "class10-rehearsal@1" || !nonempty(scoring) || !nonempty(cohortModel) || !integer(questionBudget) || questionBudget < 1)
    return fail(`${label}: invalid TN rehearsal configuration (grade, seed, perSkill, schema, scoring, model or budget)`);
  return { board, grade, seed, perSkill, schema, scoring, cohortModel, questionBudget };
}
function observations(c: Config, s: unknown, cases: unknown, label: string): Observations {
  if (!isObject(s) || !Array.isArray(cases) || !cases.length) return fail(`${label}: missing summary or simulated learner cases`);
  const { pairs: count, foundAndFixed, escalated } = s;
  if (!integer(count) || count !== cases.length || !integer(foundAndFixed) || foundAndFixed < 0 || !integer(escalated) ||
      escalated < 0 || foundAndFixed + escalated > count) return fail(`${label}: invalid summary or pair count`);
  const keys = new Set<string>();
  const pairs = cases.map((p, i): Pair => {
    if (!isObject(p) || !nonempty(p.qid) || !nonempty(p.slip) || !Array.isArray(p.explanations) ||
      !p.explanations.every((v) => typeof v === "string"))
      return fail(`${label}: case ${i + 1} lacks a question/slip key or exact explanation array; use a usage@1 rehearsal`);
    const q = { qid: p.qid, slip: p.slip, explanations: [...p.explanations].sort(compare) };
    const key = caseKey(q);
    if (keys.has(key)) return fail(`${label}: duplicate simulated learner key ${key}`);
    keys.add(key);
    return q;
  }).sort((a, b) => compare(caseKey(a), caseKey(b)));
  return { config: c, summary: { pairs: count, foundAndFixed, escalated }, pairs,
    // Keep order-free observations, including multiplicity of distinct episodes of the same revision.
    cohortDigest: digest(json([c, pairs.map(caseKey)])), usageDigest: digest(json(pairs)) };
}
export function readReport(bytes: Buffer, label: string): ReadReport {
  const d = parse(bytes, label);
  if (!isObject(d) || !isObject(d.params)) return fail(`${label}: missing rehearsal params`);
  const { grade, seed, perSkill } = d.params;
  const c = config({ board: d.params.board ?? "tn", grade, seed, perSkill,
    schema: d.schema, scoring: d.scoring, cohortModel: d.cohort, questionBudget: d.questionBudget }, label);
  return { ...observations(c, d.summary, d.pairs, label), artifactDigest: digest(bytes) };
}
const iso = (x: unknown): x is string => nonempty(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString() === x;
function logIdentity(checkoutAt: string, completedAt: string, sourceCommit: string) {
  return digest(json([checkoutAt, completedAt, sourceCommit]));
}
const jobId = (executionId: string) => executionId.split(":").at(-1);
export function readManifest(bytes: Buffer, label: string): Manifest {
  const m = parse(bytes, label);
  if (!isObject(m) || m.schema !== SCHEMA || !Array.isArray(m.captures) || !matches(m.auditExecution, EXECUTION) ||
      !matches(m.selectedExecution, EXECUTION)) return fail(`${label}: invalid manifest or unsupported schema; expected ${SCHEMA}`);
  const executions = new Set<string | undefined>(), logs = new Set<string>();
  const captures = m.captures.map((v, i): Capture => {
    const item = `${label}: capture ${i + 1}`;
    if (!isObject(v)) return fail(`${item}: invalid object`);
    const { executionId, sourceCommit, checkoutAt, completedAt, runnerJobs, workflowLogDigest, artifactDigest, cohortDigest, usageDigest } = v;
    if (!matches(executionId, EXECUTION) || !matches(sourceCommit, SHA) ||
        !matches(workflowLogDigest, DIGEST) || !matches(artifactDigest, DIGEST) ||
        !matches(cohortDigest, DIGEST) || !matches(usageDigest, DIGEST) ||
        !iso(checkoutAt) || !iso(completedAt) || checkoutAt > completedAt || !integer(runnerJobs) || runnerJobs < 1 ||
        logIdentity(checkoutAt, completedAt, sourceCommit) !== workflowLogDigest)
      return fail(`${item}: invalid execution identity, commit, timestamp or digest`);
    if (executions.has(jobId(executionId))) return fail(`${item}: duplicate execution identity ${executionId}`);
    if (logs.has(workflowLogDigest)) return fail(`${item}: copied workflow log under another execution identity`);
    executions.add(jobId(executionId)); logs.add(workflowLogDigest);
    const obs = observations(config(v.config, item), v.summary, v.pairs, item);
    if (obs.usageDigest !== usageDigest || obs.cohortDigest !== cohortDigest) return fail(`${item}: canonical usage or cohort digest mismatch; restore from the original job artifact`);
    return { executionId, sourceCommit, checkoutAt, completedAt, runnerJobs, workflowLogDigest, artifactDigest, ...obs };
  });
  const audit = captures.find((c) => c.executionId === m.auditExecution);
  if (m.auditExecution !== AUDIT_EXECUTION || audit?.artifactDigest !== AUDIT_ARTIFACT ||
      audit.usageDigest !== AUDIT_USAGE || audit.sourceCommit !== AUDIT_SOURCE)
    return fail(`${label}: original 33-key audit capture is missing or changed`);
  const december13 = captures.find((c) => c.executionId === DEC13_EXECUTION);
  if (december13?.artifactDigest !== DEC13_ARTIFACT || december13.usageDigest !== DEC13_USAGE ||
      december13.cohortDigest !== audit.cohortDigest || december13.sourceCommit !== "b1a96b62f7b616030de50f56b6a43f18e370b26d")
    return fail(`${label}: December 13 matched candidate capture is missing or changed`);
  const selected = captures.find((c) => c.executionId === m.selectedExecution);
  if (!selected || selected.cohortDigest !== audit.cohortDigest)
    return fail(`${label}: selected execution is missing or incompatible with the audited cohort`);
  if (latest(captures, audit.cohortDigest)?.executionId !== selected.executionId)
    return fail(`${label}: selected execution is not the latest compatible capture; regenerate selection`);
  return { schema: SCHEMA, auditExecution: m.auditExecution, selectedExecution: m.selectedExecution, captures };
}

function timestamp(line: string, label: string): string {
  const value = line.match(/(?:^|\s)(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z) /)?.[1];
  if (!value || !Number.isFinite(Date.parse(value))) return fail(`${label}: no GitHub timestamp at the report boundary`);
  return new Date(value).toISOString();
}
/** The operator supplies the original GitHub job log downloaded from the declared run/job URL, not a metadata
 * declaration in an editable rehearsal report. This is offline provenance, not a signed GitHub attestation. */
export function captureJob(executionId: string, log: string, reportBytes?: Buffer): Capture {
  if (!matches(executionId, EXECUTION)) return fail("invalid execution ID; use github-actions:premsethutmc/openpath:<run-id>:<job-id> from the job URL");
  const lines = log.replace(/\r\n/g, "\n").trimEnd().split("\n");
  const clean = (line: string) => line.replace(/^.*?Z /, "").replace(/\x1b\[[\d;]*m/g, "").trim();
  const begin = lines.flatMap((l, i) => clean(l) === "REHEARSAL-JSON-BEGIN" ? [i] : []);
  const i = begin[0] ?? -1;
  if (begin.length !== 1 || clean(lines[i + 2] ?? "") !== "REHEARSAL-JSON-END")
    return fail(`${executionId}: expected one complete hosted rehearsal report in job log`);
  const artifactEncoded = clean(lines[i + 1] ?? "");
  if (!matches(artifactEncoded, /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/))
    return fail(`${executionId}: invalid base64 report in job log`);
  let artifact: Buffer;
  try { artifact = gunzipSync(Buffer.from(artifactEncoded, "base64"), { maxOutputLength: 32 * 1024 * 1024 }); }
  catch { return fail(`${executionId}: invalid gzip report in job log`); }
  const checkout = lines.findIndex((l) => clean(l) === "[command]/usr/bin/git log -1 --format=%H");
  const sourceCommit = clean(checkout < 0 ? "" : lines[checkout + 1] ?? "");
  if (!matches(sourceCommit, SHA)) return fail(`${executionId}: missing exact source checkout in job log`);
  const report = readReport(artifact, executionId);
  const run = lines.find((l) => clean(l).startsWith("##[group]Run node --import tsx ../packages/learning/scripts/class10-rehearsal.ts "));
  const command = clean(run ?? "").match(/^##\[group\]Run node --import tsx \.\.\/packages\/learning\/scripts\/class10-rehearsal\.ts --class (\d+) --seed (-?\d+) --per-skill (\d+) --jobs (\d+) --report-dir \.\.\/rehearsal-out$/);
  if (!command || +command[1]! !== report.config.grade || +command[2]! !== report.config.seed || +command[3]! !== report.config.perSkill)
    return fail(`${executionId}: hosted command and report configuration differ, or command is not the standard rehearsal`);
  if (reportBytes) {
    const provided = readReport(reportBytes, `${executionId}: supplied report`);
    if (provided.cohortDigest !== report.cohortDigest || provided.usageDigest !== report.usageDigest)
      return fail(`${executionId}: supplied report conflicts with the hosted observations`);
  }
  const checkoutAt = timestamp(lines[checkout + 1]!, executionId), completedAt = timestamp(lines[i + 2]!, executionId);
  // Normalize downloaded log wrappers and ignore decorative lines. These execution facts do not change when
  // JSON is copied or reformatted. They differ for independently executed jobs even with identical observations.
  const workflowLogDigest = logIdentity(checkoutAt, completedAt, sourceCommit);
  return { executionId, sourceCommit, checkoutAt, completedAt, runnerJobs: +command[4]!, workflowLogDigest, ...report };
}

const latest = (captures: Capture[], cohort: string) => captures.filter((c) => c.cohortDigest === cohort)
  .sort((a, b) => compare(b.completedAt, a.completedAt) || compare(b.executionId, a.executionId))[0];
export function buildManifest(audit: Capture, selected: Capture): Manifest {
  if (audit.executionId !== AUDIT_EXECUTION || audit.artifactDigest !== AUDIT_ARTIFACT || audit.cohortDigest !== selected.cohortDigest)
    return fail("cannot migrate without the exact original audit and a compatible hosted replay");
  return { schema: SCHEMA, auditExecution: audit.executionId, selectedExecution: selected.executionId, captures: [audit, selected] };
}
export function ingest(m: Manifest, incoming: Capture, archiveOther: boolean): Manifest {
  const old = m.captures.find((c) => c.executionId === incoming.executionId);
  if (old) {
    if (old.usageDigest !== incoming.usageDigest || old.cohortDigest !== incoming.cohortDigest ||
        old.sourceCommit !== incoming.sourceCommit || old.workflowLogDigest !== incoming.workflowLogDigest)
      return fail(`conflicting evidence for execution ${incoming.executionId}; use the original job log or a genuinely different job ID`);
    return m;
  }
  if (m.captures.some((c) => c.workflowLogDigest === incoming.workflowLogDigest || jobId(c.executionId) === jobId(incoming.executionId)))
    return fail(`copied workflow evidence relabelled as ${incoming.executionId}; keep the original execution ID`);
  const active = m.captures.find((c) => c.executionId === m.auditExecution)!;
  if (active.cohortDigest !== incoming.cohortDigest && !archiveOther)
    return fail(`incompatible cohort for ${incoming.executionId} (configuration or question/slip population); use --archive-other-cohort to store it separately`);
  const captures = [...m.captures, incoming].sort((a, b) => compare(a.completedAt, b.completedAt) || compare(a.executionId, b.executionId));
  return { ...m, selectedExecution: latest(captures, active.cohortDigest)!.executionId, captures };
}
export function captureInputs(m: Manifest, stored: Buffer | null, pinnedId?: string) {
  const baseline = m.captures.find((c) => c.executionId === m.auditExecution)!;
  const selected = m.captures.find((c) => c.executionId === (pinnedId ?? m.selectedExecution));
  if (!selected || selected.cohortDigest !== baseline.cohortDigest) return fail("pinned execution is unknown or incompatible with the Class 10 audit cohort");
  const captures = m.captures.filter((c) => c.cohortDigest === selected.cohortDigest && (!pinnedId ||
    c.completedAt < selected.completedAt || (c.completedAt === selected.completedAt && c.executionId <= selected.executionId)));
  const storedDigest = stored ? digest(stored) : null;
  const sameArtifact = storedDigest ? captures.filter((c) => c.artifactDigest === storedDigest) : [];
  const storedCapture = sameArtifact.find((c) => c.executionId === selected.executionId) ?? sameArtifact.at(-1);
  if (stored && !storedCapture) {
    // Validate with a useful diagnostic before telling the operator how to verify provenance.
    const candidate = readReport(stored, "tracked Class 10 rehearsal");
    if (candidate.cohortDigest !== selected.cohortDigest) return fail("tracked Class 10 rehearsal has an incompatible cohort; keep separate and inspect configuration or case keys");
    return fail(`untracked Class 10 rehearsal artifact ${storedDigest}; run queue --record-captures --execution <run/job identity> --job-log <original GitHub job log>. Formatting-only edits do not constitute a new execution. To reproduce a frozen output use queue --pinned.`);
  }
  return { baseline, selected, captures, freshness: pinnedId ? { status: "explicitly pinned", storedDigest: null, storedExecution: null } :
    { status: sameArtifact.length > 1 && storedCapture?.executionId === selected.executionId ? "tracked report matches selected artifact" :
      storedCapture?.executionId === selected.executionId ? "tracked report is selected" : "newer verified capture selected; tracked report is archived",
      storedDigest, storedExecution: sameArtifact.length === 1 ? storedCapture?.executionId ?? null : null } };
}
