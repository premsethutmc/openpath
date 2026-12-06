import { test } from "node:test";
import assert from "node:assert/strict";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { exposureKey, problemKeyOf } from "../../../packages/learning/src/families";
import { investigateContext, recovery, UNREADABLE_LIMIT } from "../../../packages/learning/src/intervention";
import { CHECKS } from "../../../packages/learning/src/step-first";
import { Kid } from "../../../packages/learning/src/lab/kid";
import { LabRun } from "../../../packages/learning/src/lab/drive";
import { rehearse, slipById, WORKERS } from "../../../packages/learning/src/lab/rehearsal";
import { simulationSlip } from "../../../packages/learning/scripts/class10-rehearsal-score";

test("an unreadable recovery follow-up gets one retry, then stops without teaching", () => {
  for (const [original, followup] of [
    ["gen:alratl:1,4,6", "gen:alratl:-3,4,-6"],
    ["gen:alrop:1,-2,-5,2,6", "gen:alrop:1,-2,5,6,-3"],
  ]) {
    const { run } = rehearse(original, simulationSlip(original, slipById("signMul")));
    const rows = run.rows.filter(r => r.qid && exposureKey(r.qid) === exposureKey(followup));
    assert.equal(rows.length, UNREADABLE_LIMIT, original);
    assert.ok(rows.every(r => r.right === null), original);
    assert.equal(run.state().records.attempts.filter(a => a.questionId === followup).length, 0, original);
    assert.equal(run.termination?.how, "terminal", original);
    assert.equal(run.termination?.phase, "escalate", original);
    assert.match(run.termination?.reason ?? "", /Neither answer was marked.*teacher or parent/, original);
    assert.equal(run.asked().length, 1 + UNREADABLE_LIMIT, original);
    assert.deepEqual(run.state().records.teaching, [], original);
    assert.equal(run.state().records.attempts.length, 1, original);
    const { records, evidence } = run.state();
    const result = recovery(original, records, evidence, run.now, run.session);
    assert.equal(result.repaired, undefined, original);
    assert.equal(result.question, null, original);
  }
});

test("an unreadable after arithmetic teaching does not replace a fresh correct check", () => {
  const original = "gen:apinvv:-2,-4,2,-3,-2";
  const slip = slipById("signMul");
  const kid = new Kid(simulationSlip(original, slip), { workers: WORKERS });
  const arithmetic = "MATH.number.integer-multiply";
  let injected = false;
  const run = new LabRun("speed-unreadable-check", kid as never, { grade: 10, board: "tn", mutant: {
    id: "unreadable-check",
    says: "Inject one unmarkable answer after arithmetic teaching",
    respond(qid, response) {
      if (!injected && qid !== original && run.rows.some(r => r.active === arithmetic && r.prompt.startsWith("LESSON"))) {
        injected = true;
        return { ...response, text: "?" };
      }
      return response;
    },
  }});
  run.answer(original, "original", "year", "attempt", null);
  run.recover(original);
  const lesson = run.rows.findIndex(r => r.prompt.startsWith("LESSON") && r.active === arithmetic);
  assert.notEqual(lesson, -1);
  const back = run.rows.findIndex((r, i) => i > lesson && r.qid === original);
  assert.ok(back > lesson, "the repaired learner returns");
  const checks = run.rows.slice(lesson + 1, back).filter(r => r.qid);
  assert.ok(injected);
  assert.equal(checks.filter(r => r.right === null).length, 1);
  const right = checks.filter(r => r.right === true && r.qid && (r.hints ?? 0) === 0 && !r.solution);
  assert.equal(right.length, CHECKS);
  assert.equal(new Set(right.map(r => problemKeyOf(r.qid!))).size, CHECKS);
});

test("the Year child screen displays the teacher-or-parent referral after two unreadables", async () => {
  const flags = globalThis as typeof globalThis & { OPENPATH_KID?: boolean; React?: typeof React };
  const prior = flags.OPENPATH_KID, priorReact = flags.React;
  flags.OPENPATH_KID = true;
  // The standalone test runner can use classic JSX; the browser bundles React normally.
  flags.React = React;
  try {
    const { KID } = await import("../year/kid");
    assert.equal(KID, true);
    const { Recovery } = await import("../year/Learn");
    const qid = "gen:alrop:1,-2,-5,2,6";
    const { run } = rehearse(qid, simulationSlip(qid, slipById("signMul")));
    const { records, evidence } = run.state();
    const markup = renderToStaticMarkup(createElement(Recovery, { original: qid, onExit: () => {}, ctx: {
      records, evidence, now: run.now, session: run.session, saving: false,
      answer: async () => { throw new Error("terminal recovery must not ask"); },
      teach: async () => { throw new Error("terminal recovery must not teach"); },
    }}));
    assert.match(markup, /Go through this problem with a teacher or parent\./);
    assert.match(markup, /Neither answer was marked\./);
    assert.doesNotMatch(markup, /<input\b|class="lesson\b/);
  } finally {
    if (prior === undefined) delete flags.OPENPATH_KID;
    else flags.OPENPATH_KID = prior;
    if (priorReact === undefined) Reflect.deleteProperty(flags, "React");
    else flags.React = priorReact;
  }
});

test("the retry budget ignores old work but persists when the same investigation resumes", () => {
  const original = "gen:alrop:1,-2,-5,2,6", followup = "gen:alrop:1,-2,5,6,-3";
  const slip = slipById("signMul");
  const create = () => new LabRun("speed-history", new Kid(simulationSlip(original, slip), { workers: WORKERS }) as never, { grade: 10, board: "tn" });
  const status = (run: LabRun) => {
    const { records, evidence } = run.state();
    return recovery(original, records, evidence, run.now, run.session);
  };
  const unread = (run: LabRun, context: string) =>
    run.answer(followup, "diagnostic", "recovery", "investigate", null, { context, response: "?" });
  const ctx = investigateContext(original);
  const withHistory = create();
  unread(withHistory, investigateContext("gen:alrop:1,-2,5,2,6"));
  unread(withHistory, ctx); // even the same context cannot count before the problem's first wrong try
  withHistory.later(1);
  withHistory.answer(original, "original", "year", "attempt", null);
  const other = investigateContext("gen:alrop:1,-2,5,2,6");
  unread(withHistory, other);
  unread(withHistory, other);
  withHistory.later(1);
  assert.equal(status(withHistory).question, followup, "other investigations never spend this one's retry");
  unread(withHistory, ctx);
  assert.equal(status(withHistory).question, followup, "one unreadable in this investigation still gets a retry");
  unread(withHistory, ctx);
  const before = status(withHistory);
  assert.equal(before.phase, "escalate");
  withHistory.later(1);
  const resumed = status(withHistory);
  assert.equal(resumed.phase, "escalate");
  assert.equal(resumed.reason, before.reason);
  assert.equal(resumed.repaired, undefined);
  assert.equal(resumed.question, null);
});
