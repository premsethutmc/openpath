/**
 * usage@1: which exact explanation revisions recovery showed, read from the canonical teach records (session.ts make.teach
 * writes "explanation": "<id>@sha256:<hash>"). One use per (learner, episode, revision): a lesson shown twice in one
 * episode, or a teach record repeated, is one use. A teach record with no explanation revision (a lesson page that is not
 * an explanation) is kept as "<competency>#<strategy>@none" so it is never mistaken for one.
 */
export interface TeachRecordLike { record: string; competency?: string; strategy?: string; explanation?: string; episode?: string }
export const NOT_AN_EXPLANATION = "@none";
export function shownExplanations(events: readonly TeachRecordLike[]): string[] {
  const seen = new Set<string>(), out: string[] = [];
  for (const e of events) {
    if (e.record !== "teach") continue;
    const x = e.explanation ?? `${e.competency}#${e.strategy}${NOT_AN_EXPLANATION}`, k = `${e.episode ?? "-"}\u0000${x}`;
    if (!seen.has(k)) { seen.add(k); out.push(x); }
  }
  return out;
}
export interface Usage { learners: number; episodes: number }
/** Usage per exact revision over learners (each learner's shownExplanations), split into current revisions, stale
 *  revisions (a hash that is no longer the content) and lesson pages that are not explanations. */
export function explanationUsage(learners: readonly (readonly string[])[], current: ReadonlySet<string>): { current: Map<string, Usage>; stale: Map<string, Usage>; pages: Map<string, Usage> } {
  const out = { current: new Map<string, Usage>(), stale: new Map<string, Usage>(), pages: new Map<string, Usage>() };
  for (const shown of learners) {
    const once = new Set<string>();
    for (const x of shown) {
      const m = x.endsWith(NOT_AN_EXPLANATION) ? out.pages : current.has(x) ? out.current : out.stale;
      const u = m.get(x) ?? { learners: 0, episodes: 0 };
      u.episodes++; if (!once.has(x)) { u.learners++; once.add(x); }
      m.set(x, u);
    }
  }
  return out;
}

export interface HistoricalDemand {
  learners: number;
  /** Sum of revision-episode exposures, not unique teaching episodes across revisions. */
  revisionEpisodes: number;
  revisions: Map<string, Usage>;
}

export type HistoricalDiagnostic = "lesson-page" | "malformed-reference" | "unknown-revision" | "retired-explanation";
export function revisionIdentity(key: string): { id: string; hash: string } | null {
  const match = /^([^#@\s]+#[^#@\s]+)@(sha256:[a-f0-9]{64})$/.exec(key);
  return match && match[0] === key ? { id: match[1]!, hash: match[2]! } : null;
}

/** Demand is keyed by the complete explanation (competency AND strategy). The caller supplies all registered
 * revisions and live explanation IDs, not just the revisions eligible for a review decision. This is evidence of
 * historical demand only. An array is one simulated learner; a repeated reference within it is another episode
 * on that revision, as deduplicated by shownExplanations(). */
export function historicalExplanationUsage(
  learners: readonly (readonly string[])[],
  registered: ReadonlySet<string>,
  liveIds: ReadonlySet<string>,
) {
  const demand = new Map<string, HistoricalDemand>();
  const diagnostics = new Map<string, Usage & { reason: HistoricalDiagnostic }>();
  const classifications = new Map<string, NonNullable<ReturnType<typeof revisionIdentity>> | HistoricalDiagnostic>();
  function classify(key: string) {
    if (key.endsWith(NOT_AN_EXPLANATION)) return "lesson-page";
    const identity = revisionIdentity(key);
    if (!identity) return "malformed-reference";
    if (!registered.has(key)) return "unknown-revision";
    if (!liveIds.has(identity.id)) return "retired-explanation";
    return identity;
  }
  for (const shown of learners) {
    const seenIds = new Set<string>(), seenKeys = new Set<string>();
    for (const key of shown) {
      const identity = classifications.get(key) ?? classify(key);
      classifications.set(key, identity);
      const freshKey = !seenKeys.has(key);
      seenKeys.add(key);
      if (typeof identity === "string") {
        const u = diagnostics.get(key) ?? { reason: identity, learners: 0, episodes: 0 };
        u.episodes++;
        if (freshKey) u.learners++;
        diagnostics.set(key, u);
        continue;
      }
      const h = demand.get(identity.id) ?? { learners: 0, revisionEpisodes: 0, revisions: new Map<string, Usage>() };
      const u = h.revisions.get(identity.hash) ?? { learners: 0, episodes: 0 };
      if (!seenIds.has(identity.id)) { h.learners++; seenIds.add(identity.id); }
      h.revisionEpisodes++;
      u.episodes++;
      if (freshKey) u.learners++;
      h.revisions.set(identity.hash, u);
      demand.set(identity.id, h);
    }
  }
  return { demand, diagnostics };
}
