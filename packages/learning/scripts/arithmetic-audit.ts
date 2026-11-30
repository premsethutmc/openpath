/**
 * hidden-arithmetic@2: runs the audit and the pipeline check over every family and writes
 *   content/learning/hidden-arithmetic-baseline.v2.json   the per-family, per-operation ratchet
 *   docs/audits/HIDDEN_ARITHMETIC_V2.md                    the report (before against after, unknowns, work list)
 * Run from the repository root: bun packages/learning/scripts/arithmetic-audit.ts
 *
 * The baseline is not rewritten to hide a regression. When the new audit is worse than the committed baseline in any family
 * (a new hidden operation, another form affected, an exposed operation gone or followed less far), the script lists the
 * regressions, writes nothing and exits 1. `--accept "<reason>"` writes it anyway and records the reason and the regressions in
 * the baseline file itself. `--summary <file>` only writes the summary numbers (used once on main for the "before" column).
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { auditAll, baselineFamily, compare, LEVELS, VERSION, type Baseline, type BaselineFamily, type Classification, type FamilyAudit } from "../src/arithmetic-audit";
import { coverageOf, type OpCoverage } from "../src/arithmetic-pipeline";
import { STEP_KEY_LIMIT } from "../src/step-check";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const BASE = join(root, "content/learning/hidden-arithmetic-baseline.v2.json");
const BEFORE = join(root, "content/learning/hidden-arithmetic-v2-before.json");
const V1 = join(root, "content/learning/hidden-arithmetic-baseline.v1.json");
const arg = (name: string) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] ?? "" : null; };

const t0 = Date.now();
const rs = auditAll();
const cov = new Map<string, OpCoverage[]>();
const pipelineErrors: string[] = [];
for (const a of rs) { try { cov.set(a.id, coverageOf(a)); } catch (e) { cov.set(a.id, []); pipelineErrors.push(`${a.id}: ${String((e as Error).message).slice(0, 120)}`); } }
const CLASSES: Classification[] = ["hidden", "partly-hidden", "exposed", "no-arithmetic", "unsupported", "insufficient-coverage", "audit-error"];
const CLS = ["signed", "multi-digit", "decimal", "fraction", "fact"] as const;

export interface Summary {
  version: string; commit: string; stepKeyLimit: number; families: number;
  classification: Record<string, number>;
  /** exposed operation signatures by class of operation, at each level (exposed, tagged, assessable, recoverable) */
  levels: Record<string, number[]>;
  hidden: Record<string, number>;
  stops: Record<string, number>;
  placementDiffers: number;
}
function summarise(): Summary {
  const classification: Record<string, number> = Object.fromEntries(CLASSES.map((c) => [c, 0]));
  const levels: Record<string, number[]> = Object.fromEntries([...CLS, "all"].map((c) => [c, [0, 0, 0, 0]]));
  const hidden: Record<string, number> = Object.fromEntries([...CLS, "all"].map((c) => [c, 0]));
  const stops: Record<string, number> = {};
  for (const a of rs) {
    classification[a.classification]++;
    const lv = new Map(cov.get(a.id)!.map((c) => [c.sig, c]));
    for (const o of a.operations) {
      if (o.state === "hidden") { hidden[o.cls]++; hidden.all++; continue; }
      const c = lv.get(o.sig);
      const l = c?.level ?? 0;
      levels[o.cls][l]++; levels.all[l]++;
      if (c?.stops) { const k = c.stops.replace(/^filed under .*, not (.*)$/, "not filed under $1").replace(/^no askable (.*) question on .*$/, "no askable $1 question on that key").replace(/^key \d+ of \d+: /, ""); stops[k] = (stops[k] ?? 0) + 1; }
    }
  }
  return { version: VERSION, commit: arg("--commit") ?? "", stepKeyLimit: STEP_KEY_LIMIT, families: rs.length, classification, levels, hidden, stops, placementDiffers: rs.filter((a) => a.placement.differs).length };
}
const summary = summarise();
if (arg("--summary")) { writeFileSync(arg("--summary")!, JSON.stringify(summary, null, 1) + "\n"); console.log(`${VERSION}: summary written (${rs.length} families, ${((Date.now() - t0) / 1000).toFixed(0)} s)`); process.exit(0); }

// ── the ratchet file
const now: Record<string, BaselineFamily> = {};
for (const a of [...rs].sort((x, y) => x.id.localeCompare(y.id))) { const lv = new Map(cov.get(a.id)!.map((c) => [c.sig, c.level])); now[a.id] = baselineFamily(a, (sig) => lv.get(sig) ?? 0); }
const old = existsSync(BASE) ? (JSON.parse(readFileSync(BASE, "utf8")) as Baseline & { accepted?: unknown[] }) : null;
const accepted = (old?.accepted ?? []) as { reason: string; regressions: string[] }[];
if (old) {
  const { regressions } = compare(old, now);
  if (regressions.length) {
    const lines = regressions.map((r) => `${r.family}: ${r.kind}: ${r.detail}`);
    const reason = arg("--accept");
    if (!reason) { console.error(`${VERSION}: ${regressions.length} regressions against the committed baseline. Nothing was written.\n${lines.slice(0, 60).join("\n")}\nFix the families, or rerun with --accept "<why this is right>" (the reason is recorded in the baseline).`); process.exit(1); }
    accepted.push({ reason, regressions: lines });
  }
}
writeFileSync(BASE, JSON.stringify({ version: VERSION, note: "Generated by packages/learning/scripts/arithmetic-audit.ts. h: hidden operations (signature → forms affected: t typed, w word, m multiple choice). e: exposed operations (signature → 0 exposed, 1 tagged, 2 assessable, 3 recoverable). o: opaque steps. Never edited by hand, never regenerated to pass a test.", accepted, families: now }) + "\n");

// ── the report
const fileOf = new Map<string, string>();
const src = join(here, "../src");
for (const f of ["families.ts", ...readdirSync(join(src, "fam")).filter((x) => x.endsWith(".ts")).map((x) => `fam/${x}`)])
  for (const m of readFileSync(join(src, f), "utf8").matchAll(/\bid: "([a-z0-9]+)"/g)) if (!fileOf.has(m[1])) fileOf.set(m[1], f);
const before = existsSync(BEFORE) ? (JSON.parse(readFileSync(BEFORE, "utf8")) as Summary) : null;
const v1 = existsSync(V1) ? (JSON.parse(readFileSync(V1, "utf8")) as { counts: Record<string, number>; families: Record<string, { verdict: string }> }) : null;
const cell = (t: string) => t.replace(/\|/g, "\\|").replace(/\n/g, " ");
const short = (t: string, n = 110) => (t.length > n ? t.slice(0, n - 1) + "…" : t);
const byId = new Map(rs.map((a) => [a.id, a]));
const hides = (a: FamilyAudit) => a.classification === "hidden" || a.classification === "partly-hidden";
const band = (g: number | null) => (g === null ? "unplaced" : g <= 5 ? "Classes 1–5" : g <= 10 ? "Classes 6–10" : "Classes 11–12");
const eff = (a: FamilyAudit) => a.placement.effective?.[0] ?? a.placement.introduced;
const L: string[] = [];
const P = (...xs: string[]) => L.push(...xs);
P(`# Hidden arithmetic audit, version 2 (${VERSION})`, "",
  "Generated by `packages/learning/scripts/arithmetic-audit.ts`; do not edit by hand. The ratchet is",
  "`packages/learning/src/arithmetic-ratchet.test.ts` against `content/learning/hidden-arithmetic-baseline.v2.json`.",
  "The method is described at the top of `packages/learning/src/arithmetic-audit.ts`; the pipeline levels in",
  "`packages/learning/src/arithmetic-pipeline.ts`. Version 1 (`HIDDEN_ARITHMETIC.md`) is kept unchanged for comparison.", "",
  "## How to read this", "",
  "- **hidden**: a calculation the audit has *verified* happens, and no step shows it as two numbers in, one number out.",
  "- **partly-hidden**: some verified calculations are steps, others are not.",
  "- **exposed**: every verified calculation is a step. This says nothing yet about whether recovery can use it: see the levels.",
  "- **no-arithmetic**: every sampled question was read completely and no calculation was found.",
  "- **unsupported**: the audit cannot say. Either new numbers appear that no single verified calculation makes, or a step names arithmetic (\"multiply\", \"evaluate\") and the audit cannot take it apart.",
  "- **insufficient-coverage**: too few questions, solution shapes left unsampled, or only calculations seen once.",
  "- **audit-error**: sampling or building a question threw.",
  "", "Levels of an exposed calculation: **exposed** (it is a step) → **tagged** (the step is filed under the skill it really exercises) → **assessable** (it has an exact-operation key and a question on that key can be asked) → **recoverable** (the skill is among the problem's supports and the step check reaches the key).", "");
const NOTES = join(root, "docs/audits/HIDDEN_ARITHMETIC_V2_NOTES.md");
if (existsSync(NOTES)) P(readFileSync(NOTES, "utf8").trimEnd(), "");
P("## Before and after", "");
if (v1) P("Version 1 (merged in #407) classified 1,119 families by a guess with a 50% threshold:", "", "| | hidden | partly-hidden | exposed | no-arithmetic |", "| --- | --: | --: | --: | --: |", `| hidden-arithmetic@1 | ${v1.counts.hidden} | ${v1.counts["partly-hidden"]} | ${v1.counts.exposed} | ${v1.counts["no-arithmetic"]} |`, "");
P("Version 2, the same audit code run on the engine before this change and after it:", "", `| | ${CLASSES.join(" | ")} |`, `| --- | ${CLASSES.map(() => "--:").join(" | ")} |`);
if (before) P(`| before (main ${before.commit}) | ${CLASSES.map((c) => before.classification[c] ?? 0).join(" | ")} |`);
P(`| after (this branch) | ${CLASSES.map((c) => summary.classification[c]).join(" | ")} |`, "");
P("Actual diagnostic coverage: exposed calculations (one per kind of step, operator and exact-operation key in a family), by how far recovery can follow them:", "", "| Class of calculation | | exposed only | tagged | assessable | recoverable | hidden (verified) |", "| --- | --- | --: | --: | --: | --: | --: |");
for (const c of [...CLS, "all"] as const) {
  if (before) P(`| ${c} | before | ${before.levels[c].join(" | ")} | ${before.hidden[c]} |`);
  P(`| ${before ? "" : c} | after | ${summary.levels[c].join(" | ")} | ${summary.hidden[c]} |`);
}
P("", `The step check looked at the first ${before?.stepKeyLimit ?? 2} operation keys of a support; it now looks at ${STEP_KEY_LIMIT}.`, "",
  "Where exposed calculations stop short of recoverable (after):", "", "| Reason | Calculations |", "| --- | --: |");
for (const [k, n] of Object.entries(summary.stops).sort((a, b) => b[1] - a[1]).slice(0, 14)) P(`| ${cell(k)} | ${n} |`);
P("");

P("## By class band (after)", "", `| Band | Families | ${CLASSES.join(" | ")} |`, `| --- | --: | ${CLASSES.map(() => "--:").join(" | ")} |`);
for (const b of ["Classes 6–10", "Classes 1–5", "Classes 11–12", "unplaced"]) { const xs = rs.filter((a) => band(eff(a)) === b); if (xs.length) P(`| ${b} | ${xs.length} | ${CLASSES.map((c) => xs.filter((a) => a.classification === c).length).join(" | ")} |`); }
P("", "The band is the class the questions are actually placed in (effective placement), not the class the competency is introduced in.", "");

P("## Effective placement", "", "Families whose generated questions are placed in a different class from the one the competency is introduced in:", "", "| Family | Competency | Introduced | Questions placed in |", "| --- | --- | --: | --: |");
for (const a of rs.filter((x) => x.placement.differs).sort((x, y) => x.id.localeCompare(y.id))) P(`| \`${a.id}\` | ${a.competency.replace("MATH.", "")} | ${a.placement.introduced} | ${a.placement.effective![0] === a.placement.effective![1] ? a.placement.effective![0] : a.placement.effective!.join("–")} |`);
P("");

const control = ["abcupord", "aqogive", "apmmul", "apcode", "aqsym", "angstep", "ahzk", "cdist", "disc", "amcombv", "amcombs", "amrecast", "amcube", "ammodel"];
P("## Production-family controls", "", "| Family | v1 | v2 | Introduced → placed | Hidden (verified) | Exposed: recoverable / all | Notes |", "| --- | --- | --- | --- | --- | --- | --- |");
for (const id of control) {
  const a = byId.get(id); if (!a) continue;
  const c = cov.get(id)!;
  const h = a.operations.filter((o) => o.state === "hidden");
  P(`| \`${id}\` | ${v1?.families[id]?.verdict ?? "not listed"} | ${a.classification} | ${a.placement.introduced} → ${a.placement.effective?.join("–")} | ${cell(h.map((o) => `${o.sig} (${Math.round(o.rate * 100)}%)`).join("; ") || "none")} | ${c.filter((x) => x.level === 3).length} / ${c.length} | ${cell(short([...a.reasons, ...a.opaque.map((o) => `opaque: ${o.kind}`)].join("; "), 160))} |`);
}
P("");

P("## Declared needs against what the questions do", "", "question-needs@1 no longer silences a finding. Families whose `needs` disagree with the calculations found:", "", "| Family | Declared | Found but not declared | Declared but not found |", "| --- | --- | --- | --- |");
const strip = (xs: string[]) => xs.map((x) => x.replace("MATH.", "")).join(", ");
const disagree = rs.filter((x) => x.needs.declared && (x.needs.undeclared.length || x.needs.unobserved.length));
if (!disagree.length) P(`| none | ${rs.filter((x) => x.needs.declared).length} families declare needs; none disagrees with what was found | | |`);
for (const a of disagree) P(`| \`${a.id}\` | ${strip(a.needs.declared!)} | ${strip(a.needs.undeclared)} | ${strip(a.needs.unobserved)} |`);
P("");

if (v1) {
  const v1h = new Set(Object.keys(v1.families));
  const dropped = rs.filter((a) => v1h.has(a.id) && !hides(a));
  const added = rs.filter((a) => !v1h.has(a.id) && hides(a));
  P("## Version 1 against version 2", "",
    `- ${rs.filter((a) => v1h.has(a.id) && hides(a)).length} families hide arithmetic in both.`,
    `- ${dropped.length} families version 1 listed are not confirmed by version 2 (${CLASSES.filter((c) => dropped.some((a) => a.classification === c)).map((c) => `${dropped.filter((a) => a.classification === c).length} ${c}`).join(", ")}). Those now exposed or no-arithmetic were version 1 false positives or have a calculation version 2 cannot verify; those now unsupported are unknown, not cleared.`,
    `- ${added.length} families version 2 finds hiding verified arithmetic were not in version 1 (its false negatives: rare branches, decimals, fractions, sums that regroup, families silenced by \`needs\`).`, "",
    "Version 1 findings not confirmed:", "", "| Family | v1 | v2 | Why |", "| --- | --- | --- | --- |");
  for (const a of dropped.sort((x, y) => x.id.localeCompare(y.id))) P(`| \`${a.id}\` | ${v1.families[a.id].verdict} | ${a.classification} | ${cell(short(a.reasons.join("; ") || (a.refuted.length ? `coincidence refuted: ${a.refuted[0].example}` : "every calculation found is a step"), 150))} |`);
  P("");
}

P("## Remaining unknowns", "");
for (const c of ["audit-error", "unsupported", "insufficient-coverage"] as const) {
  const xs = rs.filter((a) => a.classification === c);
  P(`### ${c} (${xs.length})`, "");
  if (!xs.length) { P("None.", ""); continue; }
  P("| Class | Family | Competency | Why |", "| --: | --- | --- | --- |");
  for (const a of xs.sort((x, y) => (eff(x) ?? 99) - (eff(y) ?? 99) || x.id.localeCompare(y.id))) P(`| ${eff(a) ?? "–"} | \`${a.id}\` | ${a.competency.replace("MATH.", "")} | ${cell(short(a.reasons.join("; "), 170))} |`);
  P("");
}
if (pipelineErrors.length) P("Pipeline check errors:", "", ...pipelineErrors.map((e) => `- ${e}`), "");

const order = (a: FamilyAudit) => { const g = eff(a); return g === null ? 99 : g === 10 ? 0 : g >= 6 && g <= 9 ? 10 - g : g < 6 ? 20 + g : 40 + g; };
const pri = (a: FamilyAudit) => (a.signedHidden ? 0 : a.operations.some((o) => o.state === "hidden" && o.cls !== "fact") ? 1 : 2);
P("## Work list: verified hidden calculations", "",
  "Class 10 first (the SSLC objective), then Classes 9 to 6, then the rest; inside a class, signed arithmetic first. The percentage is how many of the sampled typed questions the calculation occurs in: a priority, not a condition. Forms: t typed, w word, m multiple choice.", "",
  "| Class | Family | Competency | File | Verdict | Hidden calculations (rate, forms, how verified) | Example |", "| --: | --- | --- | --- | --- | --- | --- |");
for (const a of rs.filter(hides).sort((x, y) => order(x) - order(y) || pri(x) - pri(y) || x.id.localeCompare(y.id))) {
  const h = a.operations.filter((o) => o.state === "hidden").sort((x, y) => y.rate - x.rate);
  P(`| ${eff(a) ?? "–"} | \`${a.id}\` | ${a.competency.replace("MATH.", "")} | ${fileOf.get(a.id) ?? "?"} | ${a.classification} | ${cell(h.slice(0, 5).map((o) => `${o.sig} (${Math.round(o.rate * 100)}%, ${o.forms.map((f) => f[0]).join("")}, ${o.verified})`).join("; "))}${h.length > 5 ? `; +${h.length - 5} more` : ""} | ${cell(short(h[0].example, 70))} |`);
}
P("");
writeFileSync(join(root, "docs/audits/HIDDEN_ARITHMETIC_V2.md"), L.join("\n"));
console.log(`${VERSION}: ${rs.length} families in ${((Date.now() - t0) / 1000).toFixed(0)} s`, summary.classification, LEVELS.join("/"), summary.levels.all);
