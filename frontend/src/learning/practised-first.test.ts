/**
 * practised-first@2: a learner's lesson opens (after its concept) on a checked worked example of the kind "Practice this concept"
 * asks next, for a learner of every grade the lesson has questions for; the move keeps the example's own sentences and picture;
 * practice and its freshness do not change. Lessons are built as the learner gets them: teachingLesson with the page's candidates.
 */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { modules, type Module } from "../../../packages/learning/src/content";
import { exposureKey, FAMILIES, gradeOfQuestion, problemOf } from "../../../packages/learning/src/families";
import { pageCandidates } from "../../../packages/learning/src/lesson-checks";
import { teachingLesson, withoutRepetition, type LessonBlock } from "../../../packages/learning/src/teaching-contract";

const LONG = 600_000;
const EXEMPT = JSON.parse(readFileSync(join(import.meta.dirname, "../../../content/learning/practised-first-exemptions.v1.json"), "utf8")) as { entries: { competency: string; reason: string }[] };
const strip = (id: string) => id.replace(/:(mc|w)$/, "");
const family = (id: string | null | undefined) => (id ? problemOf(strip(id))?.family ?? null : null);
const kind = (id: string) => { const p = problemOf(strip(id))!; const c = FAMILIES.get(p.family)?.teach?.caseOf; return c ? `${p.family}:${c(p.params)}` : p.family; };
const mod = (c: string) => modules.find((m) => m.competency === c)!;
const gradesOf = (m: Module) => [null, ...new Set(pageCandidates(m).map((id) => gradeOfQuestion(strip(id))).filter((g): g is number => g !== null))];
const lessonOf = (c: string, grade: number | null) => { const m = mod(c); return teachingLesson(m, pageCandidates(m), grade); };
const firstChecked = (blocks: LessonBlock[]) => blocks.find((b) => b.worked?.verified && b.instance);
const pictureOf = (b: LessonBlock | undefined) => (b ? b.representation?.kind ?? (b.visual as { kind?: string } | null)?.kind ?? (b.widget as { type?: string } | null)?.type ?? b.figure?.type ?? null : null);

describe("every lesson, every grade: the first checked solution is the kind practice asks first", () => {
  test("only the listed lessons differ, and every listed lesson still does; practice starts with fresh questions", { timeout: LONG }, () => {
    const off = new Set<string>();
    for (const m of modules) for (const grade of gradesOf(m)) {
      const { blocks, practice } = teachingLesson(m, pageCandidates(m), grade);
      // freshness: no question shown on the page is among the first six practice questions while a fresh one of its family exists
      const shown = new Set(blocks.flatMap((b) => (b.instance ? [exposureKey(b.instance)] : [])));
      const fresh = new Set(practice.filter((id) => !shown.has(exposureKey(id))).map((id) => family(id)));
      for (const id of practice.slice(0, 6)) if (shown.has(exposureKey(id))) assert.equal(fresh.has(family(id)), false, `${m.competency} ${grade} ${id}`);
      const first = firstChecked(blocks);
      if (!first || !practice.length) continue;
      // the same family, and the same case where the family has cases
      if (family(first.instance) !== family(practice[0]) || kind(first.instance!) !== kind(practice[0])) off.add(m.competency);
    }
    assert.deepEqual([...off].sort(), EXEMPT.entries.map((e) => e.competency).sort());
  });
});

describe("the lessons the PR #535 audit found", () => {
  test("sample space opens on counting choices made in stages (a later dice concept no longer stops the move)", { timeout: LONG }, () => {
    const { blocks, practice } = lessonOf("MATH.probability.sample-space", null);
    assert.equal(blocks[0].role, "concept");
    assert.equal(family(blocks[1].instance), "akss");
    assert.equal(blocks[1].worked?.verified, true);
    assert.equal(family(practice[0]), "akss");
  });

  test("large numbers opens on a checked lakhs-and-thousands example that ends at the number", { timeout: LONG }, () => {
    const { blocks } = lessonOf("MATH.number.large-numbers", null);
    const w = blocks.find((b) => b.role === "worked-example")!;
    assert.equal(family(w.instance), "aeind");
    assert.equal(w.worked?.verified, true);
    assert.equal(w.label, "Worked example");
    assert.ok(w.worked!.steps.at(-1)!.expression.replace(/,/g, "").includes(problemOf(w.instance!)!.answer));
  });

  test("scientific notation, Class 7: the worked example is a Class 7 question of the practised kind; nothing above Class 7", { timeout: LONG }, () => {
    const { blocks, practice } = lessonOf("MATH.number.scientific-notation", 7);
    const first = firstChecked(blocks)!;
    assert.equal(family(first.instance), "aksci");
    assert.ok(gradeOfQuestion(first.instance!)! <= 7);
    assert.equal(family(practice[0]), "aksci");
    for (const b of blocks) if (b.instance) assert.ok((gradeOfQuestion(strip(b.instance)) ?? 0) <= 7, b.title);
  });

  test("the moved example keeps its picture (angle pairs, rounding, transformations)", { timeout: LONG }, () => {
    for (const c of ["MATH.geometry.angle-pairs", "MATH.number.rounding", "MATH.geometry.transformations"]) {
      const { blocks } = lessonOf(c, null);
      assert.notEqual(pictureOf(blocks.find((b) => b.role === "worked-example" && b.worked?.verified)), null, c);
    }
  });
});

describe("withoutRepetition on hand-made sections", () => {
  const block = (role: LessonBlock["role"], instance: string, verified: boolean, text: string[], picture?: string): LessonBlock => ({
    role, label: role, title: `${role} ${instance}`, text, instance,
    worked: verified ? { question: instance, steps: [{ expression: "a", explanation: "b" }], verified: true, source: "family-steps" } : null,
    representation: null, visual: null, widget: picture ? ({ type: picture } as never) : null, figure: null, tip: null,
    claims: { verified: [], review: [] }, violations: [], exempt: [],
  });
  const lesson = () => [
    block("concept", "gen:akss:2,3,2,5", false, ["Stages multiply."]),
    block("worked-example", "gen:akdice:4,5,0,3", true, ["Shared sentence."], "table"),
    block("worked-example", "gen:akss:1,2,5,4", true, ["Shared sentence."], "table"),
    block("concept", "gen:akdice:6,6,0,7", false, ["Pairs are ordered."]),
  ];

  test("the practised kind moves straight after the opening concepts, past a later concept of another kind", { timeout: LONG }, () => {
    const out = withoutRepetition(lesson(), "akss");
    assert.deepEqual(out.map((b) => b.instance), ["gen:akss:2,3,2,5", "gen:akss:1,2,5,4", "gen:akdice:4,5,0,3", "gen:akdice:6,6,0,7"]);
  });

  test("the moved example keeps its own sentence and picture; the later one loses the repeat", { timeout: LONG }, () => {
    const out = withoutRepetition(lesson(), "akss");
    assert.deepEqual(out[1].text, ["Shared sentence."]);
    assert.notEqual(out[1].widget, null);
    assert.deepEqual(out[2].text, []);
    assert.equal(out[2].widget, null);
  });

  test("without a practised family, or with none of its kind checked, the first checked example stays first", { timeout: LONG }, () => {
    assert.equal(withoutRepetition(lesson()).map((b) => b.instance)[1], "gen:akdice:4,5,0,3");
    assert.equal(withoutRepetition(lesson(), "ahtri").map((b) => b.instance)[1], "gen:akdice:4,5,0,3");
  });

  test("only one section moves, nothing is added or lost, and a second pass changes nothing", { timeout: LONG }, () => {
    const once = withoutRepetition(lesson(), "akss");
    assert.deepEqual(once.map((b) => b.instance).sort(), lesson().map((b) => b.instance).sort());
    assert.deepEqual(withoutRepetition(once, "akss").map((b) => b.instance), once.map((b) => b.instance));
  });
});
