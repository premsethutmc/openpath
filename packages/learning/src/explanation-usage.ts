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
