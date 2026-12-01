/** class10-rehearsal@1: the Class 10 rehearsal on the owner's page (/owner/#rehearsal, beside the child lab), from
 *  content/owner/class10-rehearsal.v1.json (written by packages/learning/scripts/class10-rehearsal.ts). */
import { useEffect } from "react";
import rehearsal from "../../../content/owner/class10-rehearsal.v1.json";

function Tile({ n, of, label }: { n: number; of?: number; label: string }) {
  return <div className="tile"><b>{n}{of !== undefined ? <small> / {of}</small> : null}</b><span>{label}</span></div>;
}

/** class10-rehearsal@1: simulated struggling Class 10 learners with one arithmetic slip each, run through the Class 10
 *  syllabus; how often the app found the real gap, taught it and brought the learner back to the problem solved. */
export function Rehearsal() {
  const s = rehearsal.summary;
  useEffect(() => { if (location.hash === "#rehearsal") document.getElementById("rehearsal")?.scrollIntoView(); }, []);
  return (
    <section className="changes" id="rehearsal" data-rehearsal>
      <h2>Class 10 rehearsal</h2>
      <p className="lead" data-rehearsal-headline>Of {s.pairs} struggling-learner mistakes in Class 10 problems, the app found and fixed {s.foundAndFixed} ({s.rate}%).</p>
      <p className="muted">A simulated Class 10 learner has one slip (a minus sign lost in a product, a negative subtracted wrongly, a carry dropped, the half dropped in a division…). It works sampled problems of every Class 10 skill with that slip. Found and fixed means all three: the app checked the slip on its own and saw it wrong, taught that skill and nothing else, and the learner then solved the original problem alone. {s.problemsNoWorker} of {s.problemsSampled} sampled problems are of kinds the simulated learner cannot work yet; they are counted, not guessed.</p>
      <div className="tiles"><Tile n={s.gapFound} of={s.pairs} label="gap found" /><Tile n={s.rightTeaching} of={s.pairs} label="right teaching" /><Tile n={s.returned} of={s.pairs} label="back to the problem and solved" /><Tile n={s.escalated} of={s.pairs} label="sent to a teacher or parent" /></div>
      <table className="small" data-rehearsal-chapters>
        <thead><tr><th>Chapter</th><th>Mistakes rehearsed</th><th>Found and fixed</th><th>Gap found</th><th>Right teaching</th><th>Back and solved</th></tr></thead>
        <tbody>{rehearsal.byChapter.map((c) => <tr key={c.chapter}><td>{c.chapter}. {c.title}</td><td>{c.pairs}</td><td>{c.foundAndFixed}{c.pairs ? ` (${c.rate}%)` : ""}</td><td>{c.gapFound}</td><td>{c.rightTeaching}</td><td>{c.returned}</td></tr>)}</tbody>
      </table>
      <article className="change">
        <h3>Main reasons a mistake was not fixed</h3>
        <ul className="plain">{rehearsal.failures.slice(0, 5).map((f) => <li key={f.reason}>{f.count} × {f.reason} (for example {f.example.qid})</li>)}</ul>
      </article>
    </section>
  );
}
