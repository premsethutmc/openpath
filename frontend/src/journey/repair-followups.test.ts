import assert from "node:assert/strict";
import { test } from "node:test";
import { moduleFor, question } from "../../../packages/learning/src/content";
import { keyboardOffered } from "../../../packages/learning/src/written";
import { problemKeyOf, problemOf } from "../../../packages/learning/src/families";
import { contentHash } from "../../../packages/learning/src/explanation-review";
import { teachingEligibility } from "../../../packages/learning/src/teaching-contract";

test("revised arithmetic screens and follow-ups expose the slip", () => {
  for (const [name, method, guidedWrong, checkWrong] of [
    ["integer-add", "worked_steps", [49], [54]],
    ["integer-multiply", "worked_steps", [30, -30, 12], [58, -58, 38]],
    ["integer-multiply", "number_line", [-22, 22, -38], [-22, 22, -50]],
    ["division-remainders", "worked_steps", [5], [12]],
  ] as const) {
    const m = moduleFor("MATH.number." + name)!;
    const s = m.strategies.find(x => x.id === method)!;
    const ids = [s.screens[0].instance!, s.repairFollowups!.guided, s.repairFollowups!.check];
    assert.equal(new Set(ids.map(problemKeyOf)).size, 3);
    for (const [idx, expected] of [[1, guidedWrong], [2, checkWrong]] as const) {
      const id = ids[idx], p = problemOf(id)!;
      assert.ok(keyboardOffered(id));
      assert.notEqual(question(id).type, "choice");
      let wrong: number[];
      if (name === "integer-add") {
        const [a, b, op] = p.params;
        assert.ok(op === 0 && a < 0 && b < 0);
        wrong = [-(a + b)];
      } else if (name === "integer-multiply") {
        const [mode, a, b, c, d] = p.params;
        const first = a * b, second = mode === 0 ? c * d : -(c / d);
        // the number-line lesson teaches negative × negative, so its follow-ups multiply two negatives
        assert.ok((method === "number_line" ? a < 0 && b < 0 : first < 0) && (mode === 0 ? second < 0 : c / d < 0));
        wrong = [(-first + second), (first - second), (-first - second)];
      } else {
        const [n, divisor] = p.params;
        wrong = [Math.floor(n / divisor)];
      }
      assert.deepEqual(wrong, [...expected], id);
      assert.ok(wrong.every(x => x !== Number(p.answer)), id);
    }
    const status = teachingEligibility(m, s);
    assert.deepEqual(status.violations, []);
    assert.equal(status.eligible, true);
  }
});

test("the independently approved sign table retains its exact revision", () => {
  const m = moduleFor("MATH.number.integer-multiply")!;
  const s = m.strategies.find(x => x.id === "sign_table")!;
  assert.equal(contentHash(m.competency, s), "sha256:5864bc99cbd5629ce536512b3f6424b184936d7a1f559fe31e2dc82eb02a1c59");
});

test("the Year lesson renders the revised words and number line", async () => {
  const React = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const old = Object.getOwnPropertyDescriptor(globalThis, "React");
  Object.defineProperty(globalThis, "React", { value: React, configurable: true, writable: true });
  try {
    const { Lesson } = await import("../year/Learn");
    const m = moduleFor("MATH.number.integer-multiply")!;
    const s = m.strategies.find(x => x.id === "number_line")!;
    const markup = renderToStaticMarkup(React.createElement(Lesson, {
      s, competency: m.competency, onDone() {}, saving: false,
    }));
    assert.match(markup, /four jumps of −7/);
    assert.match(markup, /negative times a negative is positive/);
    assert.match(markup, /<svg\b/);
    assert.doesNotMatch(markup, /first temperature/);
  } finally {
    if (old) Object.defineProperty(globalThis, "React", old);
    else Reflect.deleteProperty(globalThis, "React");
  }
});

test("the exact delivered revision reserves its written follow-up, never a general verify slot", async () => {
  const { blockCheck, guidedItem } = await import("../../../packages/learning/src/intervention");
  const { readRecords } = await import("../../../packages/learning/src/records");
  const m = moduleFor("MATH.number.integer-add")!;
  const s = m.strategies.find(x => x.id === "worked_steps")!;
  const learner = readRecords("demo", []);
  const bound = s.repairFollowups!;
  assert.notEqual(bound.check, s.check);
  assert.equal(blockCheck(m, s, learner), null);
  learner.teaching.push({
    at: "2026-12-19T00:00:00Z", rule: m.competency, competency: m.competency,
    strategy: s.id, session: "demo", explanation: `${m.competency}#${s.id}@obsolete`,
  });
  assert.equal(blockCheck(m, s, learner), null);
  learner.teaching[0]!.explanation = `${m.competency}#${s.id}@${contentHash(m.competency, s)}`;
  assert.equal(guidedItem(m, s, learner), bound.guided);
  assert.equal(blockCheck(m, s, learner), bound.check);
  // A prior revealed worked example spends the question even without a marked attempt.
  const other = m.strategies.find(x => x.id === "tokens")!;
  const original = other.screens;
  try {
    other.screens = [{ ...original[0], instance: bound.check }];
    learner.teaching.unshift({ at: "2026-12-18T23:00:00Z", rule: m.competency, competency: m.competency, strategy: other.id, session: "demo" });
    assert.equal(blockCheck(m, s, learner), null);
    learner.teaching.shift();
  } finally { other.screens = original; }
  // Even the exact delivered revision cannot use a question that doesn't expose its stated slip.
  const unsupported = { ...s, repairFollowups: { ...bound, check: s.check } };
  learner.teaching[0]!.explanation = `${m.competency}#${s.id}@${contentHash(m.competency, unsupported)}`;
  assert.equal(blockCheck(m, unsupported, learner), null);
  learner.teaching[0]!.explanation = `${m.competency}#${s.id}@${contentHash(m.competency, s)}`;
  learner.attempts.push({ id: "seen", at: "2026-12-19T00:01:00Z", session: "demo", questionId: bound.check, response: "29", activity: "check", hints: 0, solution: false, competency: m.competency, n: 1 });
  assert.equal(blockCheck(m, s, learner), null);
});

test("a bound alternative is offered on the observed slip but cannot displace the approved sign table", async () => {
  const { orderStrategies } = await import("../../../packages/learning/src/intervention");
  const { diagnose } = await import("../../../packages/learning/src/diagnostic");
  const { readRecords } = await import("../../../packages/learning/src/records");
  const at = "2026-12-19T00:00:00Z", session = "demo";
  const order = (name: string, questionId: string, response: string) => {
    const m = moduleFor("MATH.number." + name)!;
    const r = readRecords("demo", []);
    r.attempts.push({ id: "answer", at, session, questionId, response, activity: "diagnostic", hints: 0, solution: false, competency: m.competency, n: 1 });
    return orderStrategies(m, diagnose(m, r.attempts), r).map(s => s.id);
  };
  assert.ok(order("integer-add", "gen:aiint:-6,-21,0", "27").includes("worked_steps"));
  assert.ok(!order("integer-add", "gen:aiint:-6,-21,0", "0").includes("worked_steps"));
  const sign = order("integer-multiply", "gen:aiintx:1,6,-8,30,-3", "-58");
  assert.ok(sign.includes("sign_table"));
  assert.ok(!sign.includes("worked_steps") && !sign.includes("number_line"));
});

test("a guided answer and one unguided check do not verify arithmetic repair", async () => {
  const { verifiedArithmeticSupport } = await import("../../../packages/learning/src/step-first");
  const { stepDeps } = await import("../../../packages/learning/src/intervention");
  const { readRecords } = await import("../../../packages/learning/src/records");
  const m = moduleFor("MATH.number.integer-add")!;
  const s = m.strategies.find(x => x.id === "worked_steps")!;
  const r = readRecords("demo", []);
  const first = "2026-12-19T00:00:00Z", taught = "2026-12-19T00:01:00Z", session = "demo";
  const common = { session, competency: m.competency, n: 1, solution: false };
  r.teaching.push({ at: taught, competency: m.competency, rule: m.competency, strategy: s.id, session, explanation: `${m.competency}#${s.id}@${contentHash(m.competency, s)}` });
  r.attempts.push(
    { ...common, id: "diagnosis", at: first, questionId: "gen:aiint:-6,-21,0", response: "27", activity: "diagnostic", hints: 0, credit: false },
    { ...common, id: "guided", at: "2026-12-19T00:02:00Z", questionId: s.repairFollowups!.guided, response: "-49", activity: "guided", hints: 1, credit: true },
    { ...common, id: "first-check", at: "2026-12-19T00:03:00Z", questionId: s.repairFollowups!.check, response: "-54", activity: "check", hints: 0, credit: true },
  );
  const { probeReading } = await import("../../../packages/learning/src/reasoning");
  const slip = s.repairFollowups!.slip;
  const deps = {
    ...stepDeps(r), taught: () => true,
    prompt: (id: string) => question(id).prompt,
    choice: (id: string) => question(id).type === "choice",
    detects: (wrong: typeof r.attempts[number], check: string) =>
      problemOf(wrong.questionId)?.family === problemOf(check)?.family
      && probeReading(wrong.questionId, slip, wrong.response).reading === "predicted"
      && probeReading(check, slip).discriminates,
  };
  assert.equal(verifiedArithmeticSupport("gen:apinvv:2,5,3,-5,5", m.competency, r, first, taught, deps), false);
  r.attempts.push({ ...common, id: "unrelated-check", at: "2026-12-19T00:04:00Z", questionId: "gen:aiint:-38,35,1", response: "-73", activity: "check", hints: 0, credit: true });
  assert.equal(verifiedArithmeticSupport("gen:apinvv:2,5,3,-5,5", m.competency, r, first, taught, deps), false);
  r.attempts.push({ ...common, id: "second-fresh-check", at: "2026-12-19T00:05:00Z", questionId: "gen:aiint:-24,-2,0", response: "-26", activity: "check", hints: 0, credit: true });
  assert.equal(verifiedArithmeticSupport("gen:apinvv:2,5,3,-5,5", m.competency, r, first, taught, deps), true);
});

test("all four pending demo lessons deliver their bound questions through the actual event and grader", async () => {
  const { LabRun } = await import("../../../packages/learning/src/lab/drive");
  const { LabChild } = await import("../../../packages/learning/src/lab/slips");
  const { blockCheck, guidedItem } = await import("../../../packages/learning/src/intervention");
  const { contentEligibility } = await import("../../../packages/learning/src/explanation-review");
  const { probeReading } = await import("../../../packages/learning/src/reasoning");
  for (const [name, method] of [
    ["integer-add", "worked_steps"], ["integer-multiply", "worked_steps"],
    ["integer-multiply", "number_line"], ["division-remainders", "worked_steps"],
  ]) {
    const m = moduleFor("MATH.number." + name)!;
    const s = m.strategies.find(x => x.id === method)!;
    const proof = contentEligibility(m, s, { mode: "demonstration", competency: m.competency, usage: "lesson" });
    assert.equal(proof.eligible, true);
    assert.equal(proof.independentlyApproved, false);
    const { slip, guided, check } = s.repairFollowups!;
    for (const wrong of [true, false]) {
      const run = new LabRun("arithmetic-follow-up", new LabChild([], { kind: "immediate" }), { grade: 10, board: "tn" });
      run.teach(m.competency, s.id, "module");
      assert.equal(run.state().records.teaching.at(-1)?.explanation, `${m.competency}#${s.id}@${proof.contentHash}`);
      assert.equal(guidedItem(m, s, run.state().records), guided);
      run.answer(guided, "guided", "module", "guided", m.competency, { response: question(guided).answer, hints: 1 });
      assert.equal(blockCheck(m, s, run.state().records), check);
      const predicted = probeReading(check, slip).predicted[0];
      assert.ok(predicted);
      run.answer(check, "check", "module", "check", m.competency, { response: wrong ? predicted : question(check).answer });
      assert.equal(run.rows.at(-1)?.right, !wrong);
    }
  }
});
