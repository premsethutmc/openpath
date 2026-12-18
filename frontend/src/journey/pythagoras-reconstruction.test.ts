/**
 * pythagoras-reconstruction@1 (2026-12-18): independent mathematical oracles for every released branch of the three Pythagoras
 * families, and executable negative controls for the teaching evidence the other Pythagoras tests rely on. Each control breaks
 * one thing on purpose and shows the check that must catch it does catch it.
 *
 * Branches (released pools):
 *   ahpyth [a, b, f]           f 0 hypotenuse, 1 shorter side a, 2 shorter side b; typed, choice and word forms
 *   ahconv [t, kind, order, c] kind 0 a triple, 1 longest side + 1, 2 shortest side + 1; the longest listed first, last or in
 *                              the middle; c 1 a carpenter's frame
 *   ahgen  [mode, m, n]        0/1 from the even member 2m (largest / other smaller); 2-4 m² − n², 2mn, m² + n² with m > n ≥ 1
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { question, moduleFor, type Strategy } from "../../../packages/learning/src/content";
import { pool, problemOf } from "../../../packages/learning/src/families";
import { synthesise, type Blueprint } from "../../../packages/learning/src/library";
import { methodCompatibility } from "../../../packages/learning/src/method-alignment";
import { check as sceneCheck, describe as sceneWords, draw, initial, readout, set, type Scene } from "../../../packages/learning/src/scene";
import { squaresGeometry, squaresProblems } from "../../../packages/learning/src/scene-figures";
import { lessonWay, lessonWayOf, openingWay } from "../../../packages/learning/src/lesson-way";
import { helpMethods } from "../../../packages/learning/src/step-help";
import { authorshipSeal, contributorsSeal, currentRevision, verifiedAuthorship, type AuthorshipLineage } from "../../../packages/learning/src/explanation-review";
import { chapterExplanation } from "../../../packages/learning/src/explanation-review";
import { screenPictures, lessonPictures } from "../year/guess-picture";
import blueprints from "../../../content/learning/blueprints.v1.json";
import { coveredBy, falseClaims, freshnessProblems, undemonstrated, workedProblems } from "./pythagoras-evidence";

const SKILL = "MATH.geometry.pythagoras";
const m = () => moduleFor(SKILL)!;
const st = (id: string) => m().strategies.find((s) => s.id === id)!;
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const BP = (blueprints as unknown as { version: string; blueprints: Blueprint[] }).blueprints.find((b) => b.competency === SKILL)!;

// ---------------------------------------------------------------- oracles (no use of the families' solve or validate)
/** ahpyth: search every whole length 1..200 for the one that closes the right triangle (no square roots). */
function pythOracle([a, b, f]: number[]): number[] {
  const out: number[] = [];
  for (let x = 1; x <= 200; x++) {
    if (f === 0 && a * a + b * b === x * x) out.push(x);
    if (f !== 0) { const known = f === 1 ? b : a, hyp2 = a * a + b * b; if (x * x + known * known === hyp2 && x < Math.sqrt(hyp2)) out.push(x); }
  }
  return out;
}
/** ahconv: right-angled when SOME ordering of the three listed sides satisfies p² + q² = r² (no "longest side" rule used). */
const convOracle = (sides: number[]) => [[0, 1, 2], [0, 2, 1], [1, 2, 0]].some(([i, j, k]) => sides[i] ** 2 + sides[j] ** 2 === sides[k] ** 2);
/** ahgen: build the triple from its definition, check it is Pythagorean and not degenerate, and read the asked member. */
function genOracle([mode, m0, n]: number[]): number {
  if (mode <= 1) { const t = [2 * m0, m0 * m0 - 1, m0 * m0 + 1]; assert.ok(m0 > 1 && t[0] ** 2 + t[1] ** 2 === t[2] ** 2 && t.every((x) => x > 0)); return mode === 0 ? t[2] : t[1]; }
  assert.ok(n >= 1 && m0 > n, "positive m > n ≥ 1: no degenerate triple");
  const t = [m0 * m0 - n * n, 2 * m0 * n, m0 * m0 + n * n];
  assert.ok(t.every((x) => x > 0) && [t[0], t[1]].sort((x, y) => x - y)[0] ** 2 + [t[0], t[1]].sort((x, y) => x - y)[1] ** 2 === t[2] ** 2);
  return t[mode - 2];
}
const choiceText = (id: string) => { const q = question(id); return (q.options ?? [])["ABCD".indexOf(q.answer)]; };

test("oracle: every released ahpyth question, every branch and form, has exactly the stored answer", () => {
  const branches = new Map<number, number>();
  for (const p of pool("ahpyth").items) {
    const base = problemOf(p.id.replace(/:(mc|w)$/, ""))!, sol = pythOracle(base.params);
    branches.set(base.params[2], (branches.get(base.params[2]) ?? 0) + 1);
    assert.deepEqual(sol, [Number(base.answer)], p.id);
    const q = question(p.id);
    assert.equal(q.type === "choice" ? (q.options ?? [])["ABCD".indexOf(q.answer)] : q.answer, String(sol[0]), `${p.id} as asked`);
    for (const form of [":w", ":mc"]) { const v = problemOf(`${p.id.replace(/:(mc|w)$/, "")}${form}`); if (v) { const vq = question(`${p.id.replace(/:(mc|w)$/, "")}${form}`); assert.equal(vq.type === "choice" ? (vq.options ?? [])["ABCD".indexOf(vq.answer)] : vq.answer, String(sol[0]), `${p.id}${form}`); } }
  }
  assert.deepEqual([...branches.keys()].sort(), [0, 1, 2], `all three branches released (${[...branches]})`);
});

test("oracle: every released ahconv question, every kind, order and setting, is answered right", () => {
  const kinds = new Set<string>();
  for (const p of pool("ahconv").items) {
    const base = p.id.replace(/:(mc|w)$/, ""), params = problemOf(base)!.params, sides = (question(base).prompt.match(/(\d+) cm/g) ?? []).map((x) => parseInt(x, 10));
    assert.equal(sides.length, 3, base);
    kinds.add(`${params[1]}/${params[2]}/${params[3]}`);
    assert.equal(choiceText(p.id), convOracle(sides) ? "Yes, it is right-angled" : "No, it is not right-angled", p.id);
    assert.equal(convOracle(sides), params[1] === 0, `${base}: kind ${params[1]} is ${params[1] === 0 ? "a triple" : "a near miss"}`);
  }
  assert.ok(["0/0/0", "0/1/0", "0/2/0", "1/0/0", "2/0/0", "0/0/1"].every((k) => kinds.has(k)), `kinds, orders and the carpenter's frame are released (${[...kinds].sort()})`);
});

test("oracle: every released ahgen question, both rules and all five members, is answered right; no degenerate triple", () => {
  const modes = new Set<number>();
  for (const p of pool("ahgen").items) {
    const base = problemOf(p.id.replace(/:(mc|w)$/, ""))!;
    modes.add(base.params[0]);
    const want = String(genOracle(base.params)), q = question(p.id);
    assert.equal(q.type === "choice" ? (q.options ?? [])["ABCD".indexOf(q.answer)] : q.answer, want, p.id);
    if (base.params[0] <= 1) assert.match(q.prompt, new RegExp(`${2 * base.params[1]}`), `${p.id}: the question supplies 2m, not m`);
  }
  assert.deepEqual([...modes].sort(), [0, 1, 2, 3, 4]);
});

test("the lessons' own numbers agree with the oracles", () => {
  for (const s of [...m().strategies, chapterExplanation(m())]) for (const sc of s.screens) {
    if (!sc.instance) continue;
    const p = problemOf(sc.instance)!;
    if (p.family === "ahpyth") assert.deepEqual(pythOracle(p.params), [Number(p.answer)]);
    for (const l of [...(sc.math ?? []), ...sc.text]) assert.deepEqual(falseClaims(l), [], `${s.id} / ${sc.title}: ${l}`);
  }
});

// ---------------------------------------------------------------- the squares picture
test("squares picture: real squares on all three sides, outside the triangle, built in four steps; the readout works both branches", () => {
  for (const sc of [...m().chapter, ...m().strategies.flatMap((s) => s.screens)]) {
    const w = sc.widget as unknown as Scene | undefined;
    if (!w || (w as { kind?: string }).kind !== "squares") continue;
    assert.deepEqual(sceneCheck(w), [], sc.title);
    const steps = [0, 1, 2, 3].map((k) => set(w, initial(w), "show", k));
    const squares = steps.map((x) => draw(w, x).filter((s) => s.t === "path" && /wedge|moved/.test(s.role)).length);
    assert.deepEqual(squares, [0, 2, 3, 3], `${sc.title}: no square, the two known, then all three`);
    const [a, b] = [(w as { a: number }).a, (w as { b: number }).b], c = Math.hypot(a, b), ask = (w as { ask: string }).ask;
    assert.match(readout(w, steps[2]), ask === "c" ? new RegExp(`${a * a} \\+ ${b * b} = ${c * c}`) : new RegExp(`${c * c} − ${(ask === "a" ? b : a) ** 2} = ${(ask === "a" ? a : b) ** 2}`));
    assert.match(readout(w, steps[3]), new RegExp(`= ${ask === "c" ? c : ask === "a" ? a : b} cm`));
    assert.doesNotMatch(readout(w, steps[0]) + sceneWords(w), new RegExp(`\\b${ask === "c" ? c : ask === "a" ? a : b} cm`), "the answer is not given before the steps");
  }
});

test("control: corrupted square geometry is refused", () => {
  const g = squaresGeometry(12, 16);
  assert.deepEqual(squaresProblems(g, 12, 16), []);
  const skew = clone(g); skew.squares.c[1] = [skew.squares.c[1][0] + 1, skew.squares.c[1][1]];
  assert.ok(squaresProblems(skew, 12, 16).some((x) => /square on c/.test(x)), "a square with a moved corner");
  const inside = clone(g); inside.squares.a = [[0, 0], [12, 0], [12, 12], [0, 12]];
  assert.ok(squaresProblems(inside, 12, 16).some((x) => /over the triangle/.test(x)), "a square drawn over the triangle");
  const wrongSide = clone(g); wrongSide.squares.b = [[0, 0], [0, -16], [-16, -16], [-16, 0]];
  assert.ok(squaresProblems(wrongSide, 12, 16).some((x) => /not on that side/.test(x)), "a square on no side of the triangle");
  const notRight = clone(g); notRight.tri[2] = [1, 16];
  assert.ok(squaresProblems(notRight, 12, 16).some((x) => /right angle/.test(x)));
  const base = st("squares_on_sides").screens[0].widget as unknown as Scene;
  assert.ok(sceneCheck({ ...base, b: 17 } as Scene).length > 0, "legs without a whole hypotenuse");
});

// ---------------------------------------------------------------- negative controls on the teaching evidence
test("control: removing a worked example removes the method's evidence", () => {
  const tr = clone(st("triples"));
  assert.deepEqual(undemonstrated(["triple-rule-mn", "triple-rule-2m", "pythagoras-converse"], tr), []);
  const noMn: Strategy = { ...tr, screens: tr.screens.filter((sc) => !/two numbers/.test(sc.title)) };
  assert.deepEqual(undemonstrated(["triple-rule-mn"], noMn), ["triple-rule-mn"]);
  const textOnly: Strategy = { ...tr, screens: tr.screens.map((sc) => (/two numbers/.test(sc.title) ? { ...sc, math: undefined } : sc)) };
  assert.deepEqual(undemonstrated(["triple-rule-mn"], textOnly), ["triple-rule-mn"], "the rule named in the text alone is not teaching");
  const titled: Strategy = { ...tr, screens: [...noMn.screens, { title: "Make a triple from two numbers", text: ["m² − n², 2mn, m² + n²"], role: "strategy" }] };
  assert.deepEqual(undemonstrated(["triple-rule-mn"], titled), ["triple-rule-mn"], "a title and a formula are not teaching");
});

test("control: a swapped formula fails the recomputation", () => {
  const sc = clone(st("worked_steps").screens[0]);
  assert.deepEqual(workedProblems(sc), []);
  sc.math = sc.math!.map((l) => l.replace("1600 − 1024 = 576", "1600 + 1024 = 576"));
  assert.ok(workedProblems(sc).some((x) => /false/.test(x)), "adding the squares for a shorter side");
  const sides = clone(st("worked_steps").screens[0]);
  sides.math = [sides.math![0], "40 − 32 = 8", "√8 = 3", "The missing side is 3 cm."];
  assert.ok(workedProblems(sides).length > 0, "subtracting the sides");
});

test("control: a teaching picture is never replaced by the question's own picture, even when they share numbers", () => {
  const sc = st("squares_on_sides").screens[0], q = question(sc.instance!);
  const own = { ...(q.figure as object) };
  const two = screenPictures(sc.widget, q.figure as typeof sc.widget, own as typeof sc.widget, q.prompt, q.answer);
  assert.deepEqual(two.lesson, sc.widget, "the squares picture stays");
  const pics = lessonPictures(true, two.own ?? own, two.lesson, true, q.answer, q.prompt);
  assert.ok([pics.before, pics.withWorking, pics.after].some((x) => JSON.stringify(x) === JSON.stringify(sc.widget)), "and reaches the child");
  // the control: the pre-#582 rule (the question's picture in place of the lesson's) loses it
  const old = (lesson: unknown, kid: unknown) => kid ?? lesson;
  assert.notDeepEqual(old(sc.widget, own), sc.widget);
  // a distinct picture with the same numbers as the question's is still distinct: a triangle labelled 20, 48, 52 is not the squares
  const sameNumbers = { type: "triangle", right: true, sides: ["48 cm", "52 cm", "20 cm"] };
  assert.deepEqual(screenPictures(sameNumbers as typeof sc.widget, q.figure as typeof sc.widget, own as typeof sc.widget, q.prompt, q.answer).lesson, sameNumbers);
});

test("control: leaked answers and repeated questions are refused when the module is built", () => {
  const leak = clone(BP);
  leak.strategies.find((s) => s.id === "worked_steps")!.check = leak.strategies.find((s) => s.id === "worked_steps")!.screens[0].instance!;
  assert.throws(() => synthesise(leak, "1.0.0"), /reused|repeats/);
  const repeat = clone(BP);
  const ws = repeat.strategies.find((s) => s.id === "worked_steps")!;
  ws.check = repeat.strategies.find((s) => s.id === "squares_on_sides")!.check!;
  assert.throws(() => synthesise(repeat, "1.0.0"), /reused/);
  const diag = clone(BP);
  diag.strategies.find((s) => s.id === "worked_steps")!.guided = m().diagnostics[0];
  assert.throws(() => synthesise(diag, "1.0.0"), /reused|outside/);
  // a guided question on the same triangle as a module question is a semantic repeat
  const tri = clone(st("worked_steps"));
  tri.guided = "gen:ahpyth:16,63,2";
  assert.ok(freshnessProblems(m(), tri).some((x) => /16,63/.test(x)));
});

test("control: an untaught method substituted into a lesson's assessment is refused", () => {
  const tr = st("triples");
  assert.equal(methodCompatibility(m(), tr, "gen:ahpyth:13,84,0").status, "incompatible", "13-84-85 is not a multiple of a taught triple");
  assert.equal(methodCompatibility(m(), st("worked_steps"), "gen:ahgen:3,9,5").status, "incompatible");
  // substituting a check that is no multiple of a taught triple: the lesson no longer covers its own check
  const sub: Strategy = { ...tr, check: "gen:ahpyth:33,56,1" };
  assert.equal(methodCompatibility(m(), sub, sub.check).status, "incompatible");
  assert.equal(coveredBy(["triple-scale:hypotenuse", "triple-scale:shorter side"], sub.check), false);
  assert.equal(coveredBy(["triple-scale:hypotenuse", "triple-scale:shorter side"], tr.check), true);
});

test("control: reviewer independence; the new revisions are pending, with no approval carried over", () => {
  const ID = `${SKILL}#triples`, H = `sha256:${"e".repeat(64)}`, c = "a".repeat(40);
  const lineage: AuthorshipLineage = { ref: c, points: [{ at: c, to: H, commits: [c] }] };
  const seal = authorshipSeal(ID, H, "Claude", lineage);
  const rev = (sessions: string[], complete: boolean) => ({ contentHash: H, authorship: { author: "Claude" as const, commit: c }, authorshipEvidence: seal, contributors: contributorsSeal(ID, H, seal, sessions, complete) });
  assert.equal(verifiedAuthorship(ID, rev(["session_AUTHOR0001"], true), { reviewer: "Claude", reviewerSession: "session_OTHER00001" }).eligible, true);
  assert.equal(verifiedAuthorship(ID, rev(["session_AUTHOR0001"], true), { reviewer: "Claude", reviewerSession: "session_AUTHOR0001" }).eligible, false, "the writing session may not review");
  assert.equal(verifiedAuthorship(ID, rev([], false), { reviewer: "Claude", reviewerSession: "session_OTHER00001" }).eligible, false, "unknown writing sessions: no Claude session can be shown independent");
  assert.equal(verifiedAuthorship(ID, rev([], false), { reviewer: "Codex" }).eligible, true, "the other AI may review");
  for (const s of [...m().strategies, chapterExplanation(m())]) {
    const cur = currentRevision(m(), s);
    assert.ok(cur, `${s.id} is registered`);
    assert.equal(cur!.revision.status, "pending_review", `${s.id}: pending independent review`);
    assert.equal(cur!.revision.reviewer, undefined, `${s.id}: no reviewer carried over`);
    const earlier = cur!.record.revisions.filter((r) => r !== cur!.revision);
    assert.ok(earlier.some((r) => r.status === "revision_required"), `${s.id}: the rejected revision is kept in its history`);
  }
});

// ---------------------------------------------------------------- the help follows the lesson
test("guided help opens on the lesson's own way, never on a way remembered from elsewhere", () => {
  const tr = st("triples"), sq = st("squares_on_sides");
  const methods = helpMethods(tr.guided);
  assert.deepEqual(methods, ["Squares and a square root", "Scale a known triple"]);
  assert.equal(lessonWay(tr.guided), "Scale a known triple");
  assert.equal(openingWay(methods, tr.guided, lessonWayOf(SKILL, tr.id), () => "Squares and a square root"), 1, "after Spot a triple: scale");
  assert.equal(openingWay(methods, "gen:ahpyth:60,80,0", lessonWayOf(SKILL, tr.id), () => null), 1, "also on a fresh question the engine picked");
  assert.equal(openingWay(methods, "gen:ahpyth:60,80,0", lessonWayOf(SKILL, sq.id), () => "Scale a known triple"), 0, "after Squares on the sides: the squares, whatever was remembered");
  assert.equal(openingWay(methods, "gen:ahpyth:60,80,0", undefined, () => "Scale a known triple"), 1, "outside a lesson the remembered choice still opens first");
  assert.deepEqual(helpMethods(m().chapterRecheck!.guided), ["Squares and a square root"], "a triangle that is no multiple of a taught triple has one way");
});
