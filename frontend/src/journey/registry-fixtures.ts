// Test fixture: the committed explanation registry with every approval withdrawn, IN MEMORY only (never written).
// Tests about the content gate when nothing is approved (supervised evaluation pauses, demonstration labels) use this rather than the
// committed registry, which now holds independent approvals (independent-session@1) and will hold more as reviews land.
import { explanationRegistry, type ExplanationRegistry } from "../../../packages/learning/src/explanation-review";

export function nothingApproved(): ExplanationRegistry {
  const r: ExplanationRegistry = JSON.parse(JSON.stringify(explanationRegistry()));
  for (const e of r.entries) for (const v of e.revisions) {
    if (v.status !== "approved") continue;
    v.status = "pending_review";
    v.scope = ["demonstration"];
    delete v.approvalDigest;
  }
  return r;
}
