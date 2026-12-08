/** owner-view@1: the owner's view covers every maths skill, trigonometry first, and shows what the learner is told. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { modules } from "../../../packages/learning/src/content";
import { sampleOf, search, skillsOf, topics, totalsOf } from "./data";

test("every maths skill is in exactly one topic, trigonometry first", () => {
  assert.equal(topics[0], "trigonometry");
  const all = topics.flatMap((t) => skillsOf(t).map((s) => s.competency));
  assert.deepEqual([...all].sort(), modules.filter((m) => m.competency.startsWith("MATH.")).map((m) => m.competency).sort());
});

test("trigonometry shows its screens, question types and wrong-answer feedback", () => {
  const trig = skillsOf("trigonometry"), t = totalsOf(trig);
  assert.ok(t.skills >= 5 && t.screens > 20 && t.families > 5 && t.certified <= t.families);
  const ratios = trig.find((s) => s.competency === "MATH.trigonometry.ratios")!;
  assert.ok(ratios.screens.every((s) => s.text.length > 0));
  const samples = ratios.families.map(sampleOf).filter((x) => x !== null);
  assert.ok(samples.length > 0 && samples.some((s) => s!.mistakes.length > 0));
  for (const s of samples) for (const m of s!.mistakes) assert.ok(m.says.length > 10 && !/undefined|NaN/.test(m.wrong));
  assert.ok(search(trig, "compound").length > 0 && search(trig, "zzzz").length === 0);
});

test("changes@1: every change says what and links to the exact place to see it, newest first", async () => {
  const { readFileSync } = await import("node:fs");
  const c = JSON.parse(readFileSync(new URL("../../../content/owner/changes.v1.json", import.meta.url), "utf8")) as { entries: { date: string; status: string; title: string; what: string; links: { label: string; href: string }[] }[] };
  const { moduleFor } = await import("../../../packages/learning/src/content");
  assert.ok(c.entries.length > 0);
  c.entries.forEach((e, i) => {
    assert.match(e.date, /^\d{4}-\d{2}-\d{2}$/);
    if (i) assert.ok(c.entries[i - 1].date >= e.date, "newest first");
    assert.ok(e.title.trim() && e.what.trim().length > 20 && e.links.length >= 1, e.title);
    for (const l of e.links) {
      assert.ok(/^\/(year|owner|count)\//.test(l.href), `${e.title}: ${l.href}`);
      const m = l.href.match(/#try-skill=(.+)$/);
      if (m) assert.ok(moduleFor(decodeURIComponent(m[1])), `${e.title}: no such skill ${m[1]}`);
    }
  });
});

test("class10-rehearsal@1: the owner sees the rehearsal's headline and its table by chapter, beside the child lab", async () => {
  const React = await import("react");
  // the test runner may compile .tsx with the classic JSX transform (React.createElement); give it the same React
  (globalThis as { React?: unknown }).React = React;
  const { createElement } = React;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { Rehearsal } = await import("./Rehearsal");
  const card = (await import("../../../content/owner/class10-rehearsal.v1.json")).default;
  const html = renderToStaticMarkup(createElement(Rehearsal));
  const s = card.summary;
  assert.ok(html.includes('id="rehearsal"'));
  assert.ok(html.includes(`Of ${s.pairs} struggling-learner mistakes in Class 10 problems, the app found and fixed ${s.foundAndFixed} (${s.rate}%).`));
  for (const c of card.byChapter) assert.ok(html.includes(`<td>${c.chapter}. ${c.title}</td><td>${c.pairs}</td>`), `chapter ${c.chapter}`);
  // every recorded run is listed, and where the scoring rule changed the owner is told in plain words
  const runs = card.history as { at: string; pairs: number; foundAndFixed: number; rate: number; scoring?: string }[];
  for (const r of runs) assert.ok(html.includes(`<td>${r.at}</td><td>${r.foundAndFixed} of ${r.pairs} (${r.rate}%)</td>`), `run ${r.at}`);
  const rules = (card as { rules: Record<string, string> }).rules;
  const changes = runs.filter((r, i) => i > 0 && (r.scoring ?? "fixed-lesson@0") !== (runs[i - 1].scoring ?? "fixed-lesson@0"));
  assert.ok(changes.length >= 1);
  assert.equal(html.split('data-rule-changed="true"').length - 1, changes.length);
  for (const r of changes) assert.ok(html.includes(`Scoring rule changed (${r.scoring}): ${rules[r.scoring!]}`.replace(/'/g, "&#x27;")), `rule change at ${r.at}`);
  assert.ok(html.includes(rules[card.scoring].replace(/'/g, "&#x27;")), "found and fixed is explained by the rule the card was scored with");
  const lastChanged = runs.length > 1 && (runs.at(-1)!.scoring ?? "") !== (runs.at(-2)!.scoring ?? "");
  assert.equal(html.includes("data-rehearsal-rule-changed"), lastChanged, "a headline scored by a new rule says so");
  const { runsSoFar } = await import("./Rehearsal");
  assert.deepEqual(runsSoFar([{ at: "a", pairs: 1, foundAndFixed: 0, rate: 0 }, { at: "b", pairs: 1, foundAndFixed: 1, rate: 100, scoring: "x@1" }, { at: "c", pairs: 1, foundAndFixed: 1, rate: 100, scoring: "x@1", cohort: "y" }])
    .map((r) => [r.rule, r.ruleChanged, r.learnersChanged]), [["fixed-lesson@0", false, false], ["x@1", true, false], ["x@1", false, true]]);
  const { readFileSync } = await import("node:fs");
  const main = readFileSync(new URL("./Main.tsx", import.meta.url), "utf8");
  assert.match(main, /location\.hash === "#rehearsal"/);
  assert.match(main, /<Rehearsal \/><h2>Scenarios<\/h2><Lab \/>/);
});
