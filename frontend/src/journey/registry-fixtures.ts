// Tests about how unapproved content is gated (refused in supervised evaluation, labelled as demonstration, a bounded pause
// when nothing is eligible) need a registry in which nothing is approved. The committed registry now carries real independent
// approvals (independent-session@1), and more arrive as reviews land, so these tests must not depend on which skills are still
// unreviewed: they run on this in-memory copy. The committed registry itself is validated in content-safety.test.ts test 0.
import { explanationRegistry, type ExplanationRegistry } from "../../../packages/learning/src/explanation-review";

/** A copy of the registry with every effective approval undone (back to pending_review, demonstration scope). Inert approvals
 *  (authorship unresolved: they grant nothing; content-safety tests examine them) are kept as they are. Never written anywhere. */
export function withoutApprovals(reg: ExplanationRegistry = explanationRegistry()): ExplanationRegistry {
  const r = JSON.parse(JSON.stringify(reg)) as ExplanationRegistry;
  for (const e of r.entries)
    for (const v of e.revisions) {
      if (v.status !== "approved" || v.authorshipUnresolved) continue;
      const x = v as unknown as Record<string, unknown>;
      for (const k of ["reviewer", "reviewedAt", "approvalDigest", "reviewerSession"]) delete x[k];
      Object.assign(v, { status: "pending_review", reviewerRole: "none", scope: ["demonstration"], knownIssues: [],
        provenance: { source: "registry", by: "registry-fixtures.ts (in memory only)", at: v.provenance.at, note: "approval undone for a test of unapproved content" } });
    }
  return r;
}
