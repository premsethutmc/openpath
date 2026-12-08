/** class10-rehearsal@1: the Class 10 rehearsal on the owner's page (/owner/#rehearsal, beside the child lab), from
 *  content/owner/class10-rehearsal.v1.json (written by packages/learning/scripts/class10-rehearsal.ts). */
import { useEffect } from "react";
import rehearsal from "../../../content/owner/class10-rehearsal.v1.json";

function Tile({ n, of, label }: { n: number; of?: number; label: string }) {
  return <div className="tile"><b>{n}{of !== undefined ? <small> / {of}</small> : null}</b><span>{label}</span></div>;
}

/** class10-rehearsal@1: simulated struggling Class 10 learners with one arithmetic slip each, run through the Class 10
 *  syllabus; how often the app found the real gap, taught it and brought the learner back to the problem solved. */
type Run = { at: string; pairs: number; foundAndFixed: number; rate: number; scoring?: string; cohort?: string; accepted?: string };
/** The scoring of history runs recorded before scoring versions were named (FIRST_SCORING in class10-rehearsal-score.ts). */
const FIRST_SCORING = "fixed-lesson@0";
const card = rehearsal as typeof rehearsal & { rules: Record<string, string>; history: Run[] };
const ruleOf = (h: Run) => h.scoring ?? FIRST_SCORING;

/** Each recorded run, oldest first, marked where the scoring rule or the simulated learners changed: the numbers on
 *  either side of such a mark are not comparable, so a jump there is not read as the app getting better or worse. */
export function runsSoFar(history: readonly Run[] = card.history) {
  return history.map((h, i) => {
    const prev = history[i - 1];
    return { ...h, rule: ruleOf(h), ruleChanged: !!prev && ruleOf(prev) !== ruleOf(h), learnersChanged: !!prev && prev.cohort !== h.cohort };
  });
}

export function Rehearsal() {
  const s = rehearsal.summary;
  const runs = runsSoFar(), last = runs.at(-1)!;
  useEffect(() => { if (location.hash === "#rehearsal") document.getElementById("rehearsal")?.scrollIntoView(); }, []);
  return (
    <section className="changes" id="rehearsal" data-rehearsal>
      <h2>Class 10 rehearsal</h2>
      <p className="lead" data-rehearsal-headline>Of {s.pairs} struggling-learner mistakes in Class 10 problems, the app found and fixed {s.foundAndFixed} ({s.rate}%).</p>
      {last.ruleChanged ? <p data-rehearsal-rule-changed><strong>The scoring rule changed with this run ({last.at}), so this number cannot be compared with the run before ({runs.at(-2)!.foundAndFixed} of {runs.at(-2)!.pairs}): what counts as found and fixed changed, and the jump is not the app getting better.</strong></p> : null}
      <p className="muted">A simulated Class 10 learner has one slip (a minus sign lost in a product, a negative subtracted wrongly, a carry dropped, the half dropped in a division…). It works sampled problems of every Class 10 skill with that slip. {card.rules[card.scoring]} {s.problemsNoWorker} of {s.problemsSampled} sampled problems are of kinds the simulated learner cannot work yet; they are counted, not guessed.</p>
      <div className="tiles"><Tile n={s.gapFound} of={s.pairs} label="gap found" /><Tile n={s.rightTeaching} of={s.pairs} label="right teaching" /><Tile n={s.returned} of={s.pairs} label="back to the problem and solved" /><Tile n={s.escalated} of={s.pairs} label="sent to a teacher or parent" /></div>
      <table className="small" data-rehearsal-chapters>
        <thead><tr><th>Chapter</th><th>Mistakes rehearsed</th><th>Found and fixed</th><th>Gap found</th><th>Right teaching</th><th>Back and solved</th></tr></thead>
        <tbody>{rehearsal.byChapter.map((c) => <tr key={c.chapter}><td>{c.chapter}. {c.title}</td><td>{c.pairs}</td><td>{c.foundAndFixed}{c.pairs ? ` (${c.rate}%)` : ""}</td><td>{c.gapFound}</td><td>{c.rightTeaching}</td><td>{c.returned}</td></tr>)}</tbody>
      </table>
      <article className="change">
        <h3>Main reasons a mistake was not fixed</h3>
        <ul className="plain">{rehearsal.failures.slice(0, 5).map((f) => <li key={f.reason}>{f.count} × {f.reason} (for example {f.example.qid})</li>)}</ul>
      </article>
      <article className="change" data-rehearsal-runs>
        <h3>Runs so far</h3>
        <p className="muted">Oldest first. Where the scoring rule or the simulated learners changed, the numbers before and after are not comparable: a jump there is not the app getting better or worse.</p>
        <table className="small">
          <thead><tr><th>Date</th><th>Found and fixed</th><th>Note</th></tr></thead>
          <tbody>{runs.map((r, i) => <tr key={i} data-rule-changed={r.ruleChanged || undefined}><td>{r.at}</td><td>{r.foundAndFixed} of {r.pairs} ({r.rate}%)</td><td>{[
            ...(r.ruleChanged ? [`Scoring rule changed (${r.rule}): ${card.rules[r.rule]}`] : []),
            ...(r.learnersChanged ? ["Simulated learners changed: more kinds of problems they can work."] : []),
            ...(r.accepted ? [`Accepted lower: ${r.accepted}`] : []),
          ].join(" ")}</td></tr>)}</tbody>
        </table>
      </article>
    </section>
  );
}
