/**
 * REHEARSAL-ONLY FIXTURE (scratch branch; never merged): before the rehearsal starts, put an in-memory independent-AI
 * revision_required decision (Claude reviewing Codex's revision abd64dc3) on the CURRENT revisions of
 * MATH.algebra.quadratics#both_factors and #requested_quantity. Nothing is written to the registry file.
 */
import { moduleFor } from "../../packages/learning/src/content";
import { contentEligibility, contentHash, explanationId, explanationRegistry, setExplanationRegistry, type ExplanationRegistry } from "../../packages/learning/src/explanation-review";
const Q = "MATH.algebra.quadratics", AT = "2026-12-11T12:00:00.000Z", COMMIT = "abd64dc3f8696e032fba85bbb1078793c904e845";
const m = moduleFor(Q)!;
const reg = JSON.parse(JSON.stringify(explanationRegistry())) as ExplanationRegistry;
for (const id of ["both_factors", "requested_quantity"]) {
  const s = m.strategies.find((x) => x.id === id)!, h = contentHash(Q, s);
  const rev = reg.entries.find((e) => e.id === explanationId(Q, id))!.revisions.find((r) => r.contentHash === h)!;
  Object.assign(rev, { status: "revision_required", reviewerRole: "ai-reviewer", reviewer: "Claude", reviewedAt: AT, authorship: { author: "Codex", commit: COMMIT },
    provenance: { source: "independent-ai", by: "Claude", at: AT, note: "rehearsal fixture only", ref: COMMIT }, knownIssues: ["rehearsal fixture"], scope: ["demonstration"] });
}
setExplanationRegistry(reg);
if (!process.argv.includes("--worker"))
  for (const id of ["both_factors", "requested_quantity"]) { const c = contentEligibility(m, m.strategies.find((x) => x.id === id)!, { competency: Q, usage: "lesson" }); console.error(`negative-review fixture: ${id} ${c.status} eligible=${c.eligible} failed=${c.failed.join(",")}`); }
