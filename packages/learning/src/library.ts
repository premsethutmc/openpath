/**
 * The content-production pipeline's synthesis step (library@1): a module BLUEPRINT (a competency, a problem family, a
 * seed, and the teaching text a person wrote) → a complete learning module (Explore → Strategy → Chapter → Practise →
 * Verify), with every question generated from the family and checked by the family's independent check.
 *
 * What a blueprint author writes:   the chapter text, the strategies' text, and which strategy builds on what.
 * What synthesis adds:              the questions (diagnostic, guided, check, practice, transfer, retention, probes),
 *                                   chosen deterministically from the family's variants, in two answer formats (typed
 *                                   and multiple choice with mal-rule options), never reusing a question across phases;
 *                                   worked examples from the family's solution steps.
 * What it never does:               invent mathematics (every answer comes from a family's solver and passes its
 *                                   independent check), publish anything (the module starts as a draft in the review
 *                                   registry, review.ts), or call a language model.
 *
 * The output is written to content/learning/library.v1.json by scripts/library.ts, so the app and the server read the
 * same modules; a test checks that the file is exactly what the blueprints synthesise.
 */
import { poolFamilies, withPlainReading, type Module, type Screen, type Strategy } from "./content";
import { pictured, type Visual } from "./family-kit";
import { difficultyOf, explainStep, exposureKey, FAMILIES, gradeOfQuestion, phasePool, pool, problemOf, show, type Phase, type Problem } from "./families";
import { firstClassOf } from "./first-class";
/** number-band@1: ids of the skill's first class (or with no class) before the rest, each group in its given order. */
const onClassFirst = (ids: string[], competency: string): string[] => {
  const first = firstClassOf(competency);
  if (first === null || first > 3) return ids;
  const later = (id: string) => laterClass(id, competency);
  return [...ids.filter((id) => !later(id)), ...ids.filter(later)];
};
const laterClass = (id: string, competency: string) => {
  const first = firstClassOf(competency), g = first === null || first > 3 ? null : gradeOfQuestion(id);
  return g !== null && g > first!;
};
import { graph } from "./graph";
import { selectable } from "./question-status";
import { FAMILY_VERSION } from "./spec";
import { strategyScopeProblems } from "./teaching-presentation";
import { CONNECTION_CONFIGS } from "./skill-connections";
import { stepLine, stepWhy } from "./recurring-working";
import grade7Scope from "../../../content/learning/teaching-scope-grade7.v1.json";
import grade8Scope from "../../../content/learning/teaching-scope-grade8.v1.json";

/** grade7-lessons@1: in the Grade 7 teaching scope a lesson teaches every family the module draws on (each sub-skill
 * section is tied to its own question and checked like any other section). */
/** method-sections@1 (2026-11-10): modules whose module checks methods from its other families (the converse of Pythagoras, the rules
 *  that generate triples). Each way of explaining the main family (worked steps and the family's alternatives, not a misconception or
 *  prerequisite section) also carries those families' sections, so whichever explanation the engine gives shows every method that
 *  its follow-ups and delayed check may ask. Pending educator review like all generated teaching. */
const METHOD_SECTIONS = new Set(["MATH.geometry.pythagoras"]);
const WHOLE_LESSON = new Set([...(grade7Scope as { competencies: string[] }).competencies, ...(grade8Scope as { competencies: string[] }).competencies]);

export const LIBRARY_POLICY = "library@2";

export interface BlueprintScreen extends Screen {
  /** Add the worked steps of an example problem from the family as this screen's mathematics. */
  worked?: boolean;
}
export interface BlueprintStrategy {
  requiresEducatorApproval?: true;
  /** Replace one existing template strategy in place, keeping its record ID and question family. */
  replaceTemplateStrategy?: boolean;
  /** Explicit scoped strategies preserve candidate instances instead of redrawing them. */
  scope?: Strategy["scope"];
  addresses?: string;
  guided?: string;
  check?: string;
  id: string;
  title: string;
  kind: Strategy["kind"];
  /** This way of explaining builds on the prerequisite facts the family's explanations name (their probe questions). */
  buildsOnPrerequisites?: boolean;
  /** Retain the existing example draw when replacing auto-generated worked steps with authored teaching.
   * This preserves subsequent guided/check IDs and keeps the old example out of fresh questions. */
  reserveExample?: boolean;
  screens: BlueprintScreen[];
}
export interface Blueprint {
  /** Preserve the generated template and append explicit candidate strategies only. */
  extendsTemplate?: true;
  competency: string;
  title: string;
  family: string;
  seed: number[];
  author: string;
  aiAssisted: boolean;
  licence: string;
  chapter: BlueprintScreen[];
  /** chapter-recheck@1: a template extension replaces the template chapter with these screens (each about its own scoped
   * question), and names the chapter's own fresh guided and check questions, so the chapter is checked like any lesson. */
  replaceTemplateChapter?: boolean;
  chapterRecheck?: { guided: string; check: string };
  strategies: BlueprintStrategy[];
}
export interface SynthesisedModule extends Module {
  provenance: { origin: "synthesised"; policy: string; family: string; seed: number[]; blueprintVersion: string; author: string; aiAssisted: boolean; licence: string; examples: string[] };
}

/** pools@1: the families a competency's module draws from — the main one first, then every other family of the
 * competency that can serve a module (a competency is broader than one family). */
export function poolsFor(competency: string, main: string) {
  const others = [...FAMILIES.values()].filter((f) => f.id !== main && f.competency === competency && f.domain && f.teach && !NOT_A_MODULE.has(f.id) && pool(f.id).items.length >= 10).map((f) => f.id);
  return [main, ...others].map((f) => ({ family: f, version: FAMILY_VERSION[f] }));
}
/** The questions of a phase across a module's families, taken in turn (one from each family, then the next round). */
export function modulePhasePool(m: Module, phase: Phase): string[] {
  const lists = poolFamilies(m).map((f) => phasePool(f, phase));
  const out: string[] = [];
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) out.push(l[i]);
  return out;
}
const predicted = (p: Problem) => new Set(p.bugs.filter((b) => b.predict !== null).map((b) => b.id));
const minus = (t: string) => t.replace(/^-/, "−");
const typedOf = (id: string) => problemOf(id.replace(/:mc$/, ""))!;

/**
 * Draws questions from a family's release pool by phase (families.ts phaseOf): diagnostic questions only from the
 * diagnostic part, checks from the check part, practice and guided practice from the practice part, the delayed
 * check from the retention part; never the same problem twice (in either answer format).
 */
function drawer(family: string, used: Set<string>) {
  const take = (phase: Phase, form: "typed" | "mc" | "word" | "any" = "any"): string => {
    const id = phasePool(family, phase).map((x) => (form === "typed" ? x.replace(/:mc$/, "") : form === "mc" && !x.endsWith(":mc") && problemOf(`${x}:mc`) ? `${x}:mc` : form === "word" ? `${x.replace(/:mc$/, "")}:w` : x)).find((x) => !used.has(exposureKey(x)) && selectable(x) && (form !== "word" || problemOf(x) !== null));
    if (!id) throw new Error(`${LIBRARY_POLICY}: family ${family} has too few ${phase} questions for a module`);
    used.add(exposureKey(id));
    return id;
  };
  return take;
}
function explore(family: string, used: Set<string>): string[] {
  const out: string[] = [];
  const covered = new Set<string>();
  const pool = phasePool(family, "diagnostic").map((x) => x.replace(/:mc$/, "")).filter(selectable);
  for (let k = 0; k < 3; k++) {
    // new explanations covered first, then how many explanations the question can show at all
    const best = pool.filter((x) => !used.has(x)).map((x) => ({ x, p: typedOf(x) })).map(({ x, p }) => ({ x, gain: [...predicted(p)].filter((b) => !covered.has(b)).length, all: predicted(p).size })).sort((a, b) => b.gain - a.gain || b.all - a.all)[0];
    if (!best) break;
    used.add(best.x);
    out.push(best.x);
    for (const b of predicted(typedOf(best.x))) covered.add(b);
  }
  return out;
}
/** pools@1: the competency's other families are its other sub-skills. Each gets a chapter screen (its idea, its method
 * and a worked example), a practice question and, when it has one, its everyday question; one of them shares the
 * delayed check. */
function subSkills(competency: string, family: string, used: Set<string>) {
  const pools = poolsFor(competency, family);
  const others = pools.slice(1).map((p) => p.family);
  const tryTake = (f: string, phase: Phase, form: "typed" | "mc" | "word" | "any") => {
    try {
      return drawer(f, used)(phase, form);
    } catch {
      return null;
    }
  };
  const chapter: Screen[] = [];
  for (const f of others) {
    const d = FAMILIES.get(f)!;
    const list = onClassFirst(phasePool(f, "practice").map((x) => x.replace(/:mc$/, "")).filter(selectable).filter((x) => !used.has(x)), competency);
    const first = list.find((x) => difficultyOf(typedOf(x)) <= 2 && !laterClass(x, competency)) ?? list[0];
    if (!first) continue;
    // Keep the chapter's original pool slot separate from the later draws.
    used.add(first);
    const examples = d.teach!.chapterExamples?.map(params => `gen:${f}:${params.join(",")}`) ?? [first];
    for (const id of examples) {
      if (!selectable(id) || (d.teach!.chapterExamples && !pool(f).items.some(p => exposureKey(p.id) === id)))
        throw new Error(`Unavailable chapter example: ${id}`);
      used.add(exposureKey(id));
      const e = typedOf(id);
      const w = d.teach!.visual?.(e.params);
      chapter.push({ title: d.title, text: [d.teach!.ideaFor?.(e.params) ?? d.teach!.idea, d.teach!.method], math: worked(e), ...(w ? { widget: w as Screen["widget"] } : {}), ...(WHOLE_LESSON.has(competency) ? { role: "worked-example" as const, instance: id } : {}) });
    }
  }
  const practice = others.flatMap((f) => [tryTake(f, "practice", "typed")].filter((x): x is string => !!x));
  const transfer = others.filter((f) => FAMILIES.get(f)!.word).slice(0, 2).flatMap((f) => [tryTake(f, "practice", "word")].filter((x): x is string => !!x));
  const retention = others.map((f) => tryTake(f, "retention", "mc")).find((x) => !!x) ?? null;
  return { pools, chapter, practice, transfer, retention };
}
const worked = (ex: Problem) => [ex.prompt.replace(/ \(.*\)$/, "").replace(/ Choose one\.$/, ""), ...ex.steps.map((st) => explainStep(ex, st))];

export function synthesise(bp: Blueprint, blueprintVersion: string): SynthesisedModule {
  if (bp.extendsTemplate) {
    const base = fromTemplate(bp.family, bp.competency, blueprintVersion);
    if (bp.chapter.length && !bp.replaceTemplateChapter) throw new Error(`${LIBRARY_POLICY}: template extensions cannot replace the chapter`);
    if (!!bp.replaceTemplateChapter !== !!bp.chapterRecheck || (bp.replaceTemplateChapter && !bp.chapter.length)) throw new Error(`${LIBRARY_POLICY}: a replaced chapter needs its screens and its own guided and check questions`);
    const ids = new Set(base.strategies.map(s => s.id));
    const shown = new Set([...base.chapter, ...base.strategies.flatMap(s => s.screens)]
      .flatMap(sc => sc.instance ? [exposureKey(sc.instance)] : []));
    const reserved = new Set([...shown, ...[...base.diagnostics, ...base.practice, ...base.transfer, ...base.retention,
      ...base.strategies.flatMap(s => [s.guided, s.check])].map(exposureKey)]);
    // chapter-recheck@1: the replacement chapter's screens are about questions of the module's own families (never a reserved
    // exposure other than one the template chapter already showed), and its guided and check questions are fresh ones of the
    // practice and check partitions of the main family
    let chapter = base.chapter;
    let chapterRecheck: Module["chapterRecheck"];
    if (bp.replaceTemplateChapter) {
      const before = new Set(base.chapter.flatMap(sc => sc.instance ? [exposureKey(sc.instance)] : []));
      const chapterShown = new Set<string>();
      for (const sc of bp.chapter) {
        const p = sc.instance ? problemOf(sc.instance.replace(/:(mc|w)$/, "")) : null;
        if (sc.worked || !p || !poolFamilies(base).includes(p.family) || !selectable(sc.instance!)) throw new Error(`${LIBRARY_POLICY}: chapter: each screen needs its own question of the module`);
        const key = exposureKey(sc.instance!);
        // A chapter may explain the same example across several screens. It still cannot borrow a question reserved
        // for assessment or another strategy; only an example already introduced in this chapter can repeat here.
        if (reserved.has(key) && !before.has(key) && !chapterShown.has(key)) throw new Error(`${LIBRARY_POLICY}: chapter: shown example repeats a reserved exposure`);
        chapterShown.add(key);
        reserved.add(key);
      }
      const { guided, check } = bp.chapterRecheck!;
      for (const [id, phase] of [[guided, "practice"], [check, "check"]] as const) {
        if (!id || !selectable(id) || reserved.has(exposureKey(id)) || !phasePool(bp.family, phase).some(q => exposureKey(q) === exposureKey(id)))
          throw new Error(`${LIBRARY_POLICY}: chapter: ${phase} item unavailable, reused or outside partition`);
        reserved.add(exposureKey(id));
      }
      chapter = bp.chapter.map(({ worked: _w, ...sc }) => sc);
      chapterRecheck = { guided, check };
    }
    const candidateIds = new Set<string>();
    const additions: Strategy[] = bp.strategies.map(st => {
      if (candidateIds.has(st.id)) throw new Error(`${LIBRARY_POLICY}: duplicate strategy ${st.id}`);
      candidateIds.add(st.id);
      const previous = base.strategies.find(s => s.id === st.id);
      if (st.replaceTemplateStrategy) {
        if (!previous || problemOf(previous.check)?.family !== st.scope?.family) throw new Error(`${LIBRARY_POLICY}: ${st.id}: replacement must keep an existing template ID and question family`);
        if (previous.scope && (previous.scope.subSkill !== st.scope?.subSkill || JSON.stringify(previous.scope.parameters ?? null) !== JSON.stringify(st.scope?.parameters ?? null))) throw new Error(`${LIBRARY_POLICY}: ${st.id}: replacement must preserve the existing scope`);
      } else if (ids.has(st.id)) throw new Error(`${LIBRARY_POLICY}: duplicate strategy ${st.id}`);
      ids.add(st.id);
      // the scope may name any family the template module itself draws from (its pools: the competency's other sub-skills),
      // never a family outside the module
      const family = st.scope?.family;
      if (!st.scope || !family || !poolFamilies(base).includes(family) || FAMILIES.get(family)?.competency !== bp.competency || (st.buildsOnPrerequisites && !st.replaceTemplateStrategy) || st.screens.some(sc => sc.worked || !sc.instance))
        throw new Error(`${LIBRARY_POLICY}: ${st.id}: template additions require explicit scoped instances`);
      for (const key of new Set(st.screens.map(sc => exposureKey(sc.instance!)))) {
        if (reserved.has(key) && !(st.replaceTemplateStrategy && previous?.screens.some(sc => sc.instance && exposureKey(sc.instance) === key))) throw new Error(`${LIBRARY_POLICY}: ${st.id}: shown example repeats a reserved exposure`);
        reserved.add(key);
      }
      for (const [id, phase] of [[st.guided, 'practice'], [st.check, 'check']] as const) {
        if (!id || !selectable(id) || reserved.has(exposureKey(id)) || !phasePool(family, phase).some(q => exposureKey(q) === exposureKey(id)))
          throw new Error(`${LIBRARY_POLICY}: ${st.id}: ${phase} item unavailable, reused or outside partition`);
        reserved.add(exposureKey(id));
      }
      for (const sc of st.screens) {
        if (exposureKey(sc.instance!) === exposureKey(st.check!)) throw new Error(`${LIBRARY_POLICY}: ${st.id}: check repeats shown example`);
      }
      // a replacement that builds on the same prerequisite facts keeps the template strategy's probe questions (its needs)
      const candidate: Strategy = { ...(st.requiresEducatorApproval ? { requiresEducatorApproval: true } : {}), id: st.id, title: st.title, kind: st.kind, needs: st.buildsOnPrerequisites && previous ? previous.needs : [], scope: st.scope,
        ...(st.addresses !== undefined ? { addresses: st.addresses } : {}), screens: st.screens, guided: st.guided!, check: st.check! };
      const problems = strategyScopeProblems(base, candidate);
      if (problems.length) throw new Error(`${LIBRARY_POLICY}: ${st.id}: ${problems.join('; ')}`);
      // keep-scope@1: a replacement keeps the template strategy's scope. The declared scope checks the replacement's own
      // examples and questions above; a strategy that had none stays a general lesson of the module (so the check after it
      // may still be a question of the step the learner slipped on, from any of the module's families)
      if (st.replaceTemplateStrategy && previous && previous.scope === undefined) { const { scope: _declared, ...general } = candidate; return general; }
      return candidate;
    });
    return { ...base, chapter, ...(chapterRecheck ? { chapterRecheck } : {}), strategies: [
      ...base.strategies.map(s => additions.find(a => a.id === s.id) ?? s),
      ...additions.filter(a => !base.strategies.some(s => s.id === a.id)),
    ] };
  }
  const seed = problemOf(`gen:${bp.family}:${bp.seed.join(",")}`);
  if (!seed) throw new Error(`${LIBRARY_POLICY}: ${bp.competency}: the seed is not a supported ${bp.family} problem`);
  if (seed.competency !== bp.competency) throw new Error(`${LIBRARY_POLICY}: ${bp.competency}: family ${bp.family} is about ${seed.competency}`);
  const used = new Set<string>([seed.id]);
  const take = drawer(bp.family, used);
  // worked examples: the seed for the chapter, one practice item for each strategy that shows one
  const examples = [seed.id];
  const example = () => {
    const id = take("practice", "typed");
    examples.push(id);
    return problemOf(id)!;
  };
  // teaching-contract@1: a screen that shows a worked example is about that example's question
  const screen = (s: BlueprintScreen, ex: Problem, role: "concept" | "strategy" | "prerequisite"): Screen => {
    const { worked: w, ...rest } = s;
    return w ? { ...rest, math: [...(rest.math ?? []), ...worked(ex)], role: role === "concept" ? "concept" : "worked-example", instance: ex.id } : { ...rest, role, ...(role === "prerequisite" ? {} : { instance: rest.instance ?? ex.id }) }; // a screen with its own illustration names the question it illustrates
  };
  const diagnostics = explore(bp.family, used);
  // the facts the explanations rest on (7 × 8, 2⁴ …): probe questions a strategy can build on
  const probes = [...new Set(seed.bugs.flatMap((b) => (b.probe && b.probe !== seed.id && !b.probe.startsWith(`gen:${bp.family}:`) && problemOf(b.probe) && selectable(b.probe) ? [b.probe] : [])))].slice(0, 2);
  const chapter = bp.chapter.map((s) => screen(s, seed, "concept"));
  const sub = subSkills(bp.competency, bp.family, used);
  const strategies: Strategy[] = bp.strategies.map((st, k) => {
    if (st.scope !== undefined) {
      if (!st.scope || typeof st.scope !== "object" || typeof st.scope.family !== "string") throw new Error(`${LIBRARY_POLICY}: ${st.id}: invalid declared scope`);
      const family = st.scope.family;
      if (!sub.pools.some(p => p.family === family) || FAMILIES.get(family)?.competency !== bp.competency) throw new Error(`${LIBRARY_POLICY}: ${st.id}: scoped family is outside the module`);
      for (const [id, phase] of [[st.guided, "practice"], [st.check, "check"]] as const) {
        if (!id || !selectable(id) || !phasePool(family, phase).some(p => exposureKey(p) === exposureKey(id)) || used.has(exposureKey(id))) throw new Error(`${LIBRARY_POLICY}: ${st.id}: ${phase} item is unavailable, reused or in the wrong partition`);
        used.add(exposureKey(id));
      }
      if (st.screens.some(sc => sc.worked || !sc.instance)) throw new Error(`${LIBRARY_POLICY}: ${st.id}: explicit scoped screens require their own instances`);
      // a shown example is never drawn again as a question to answer (as for template and extendsTemplate modules)
      for (const sc of st.screens) used.add(exposureKey(sc.instance!));
      return { id: st.id, title: st.title, kind: st.kind, scope: st.scope, ...(st.addresses !== undefined ? { addresses: st.addresses } : {}), needs: st.buildsOnPrerequisites ? probes : [], screens: st.screens, guided: st.guided!, check: st.check! };
    }
    const ex = st.reserveExample || st.screens.some((s) => s.worked) ? example() : seed;
    const screens = st.screens.map((s) => screen(s, ex, st.kind === "prerequisite" ? "prerequisite" : "strategy"));
    // own-check@1: a strategy may name its own guided or check question (a fresh one of the family's partition, that the slip the
    // lesson warns about gets wrong). The drawn question stays reserved, so every other lesson and list of the module keeps its own.
    const drawnGuided = take("practice", "typed"), drawnCheck = take("check", k % 2 ? "mc" : "typed");
    const own = (id: string | undefined, phase: "practice" | "check", drawn: string) => {
      if (id === undefined) return drawn;
      if (!selectable(id) || !phasePool(bp.family, phase).some(p => exposureKey(p) === exposureKey(id)) || used.has(exposureKey(id))) throw new Error(`${LIBRARY_POLICY}: ${st.id}: own ${phase} item is unavailable, reused or in the wrong partition`);
      used.add(exposureKey(id));
      return id;
    };
    return { id: st.id, title: st.title, kind: st.kind, needs: st.buildsOnPrerequisites ? probes : [], screens, guided: own(st.guided, "practice", drawnGuided), check: own(st.check, "check", drawnCheck) };
  });
  return {
    competency: bp.competency,
    title: bp.title,
    chapter: [...chapter, ...sub.chapter],
    diagnostics,
    strategies,
    practice: [take("practice", "typed"), take("practice", "mc"), take("practice", "typed"), ...sub.practice],
    // a word-problem transfer, as a template module has (independent assessment needs one): from the other families when they
    // have word forms, otherwise from the primary family's own word form
    transfer: [take("practice", "mc"), ...sub.transfer, ...(sub.transfer.length === 0 && FAMILIES.get(bp.family)!.word ? [take("practice", "word")] : [])],
    retention: [take("retention", "typed"), sub.retention ?? take("retention", "mc")],
    probes,
    pool: { family: bp.family, version: FAMILY_VERSION[bp.family] },
    ...(sub.pools.length > 1 ? { pools: sub.pools } : {}),
    provenance: { origin: "synthesised", policy: LIBRARY_POLICY, family: bp.family, seed: bp.seed, blueprintVersion, author: bp.author, aiAssisted: bp.aiAssisted, licence: bp.licence, examples },
  };
}

/**
 * A module from a family alone (template@1): no hand-written text. The chapter and strategies come from the family's
 * teaching hints (its idea and method), its worked solution steps and its written explanations of mistakes:
 *   worked_steps        procedural: the method, then a worked example step by step
 *   spot_the_mistake    conceptual: a common wrong answer, why it is wrong, and the right one
 *   check_what_it_uses  prerequisite: the skills its steps use, with their probe questions (when there are any)
 * It is reviewed like any module: an educator approves the teaching; the family approval covers the questions.
 */
export function fromTemplate(family: string, competency: string, version: string): SynthesisedModule {
  const def = FAMILIES.get(family);
  if (!def?.teach) throw new Error(`${LIBRARY_POLICY}: family ${family} has no teaching hints`);
  if (def.competency !== competency) throw new Error(`${LIBRARY_POLICY}: family ${family} is about ${def.competency}`);
  const used = new Set<string>();
  const take = drawer(family, used);
  // teaching-contract@1: each section's text, solution and picture are about one question (its `instance`), drawn so that the
  // section applies to it; a family with instance teaching (teach.instance) writes the text for that question
  const inst = def.teach.instance;
  const cases = new Set<string>();
  const ex = (pred: (p: Problem) => boolean = () => true) => {
    // number-band@1: a lesson's examples use numbers of the class the skill starts in, when the family has such questions
    const ids = onClassFirst(phasePool(family, "practice").map((x) => x.replace(/:mc$/, "")).filter(selectable).filter((x) => !used.has(x) && pred(typedOf(x))), def.competency);
    // a family that mixes kinds of question teaches each section on a kind not yet shown (then any)
    const caseOf = inst ? def.teach!.caseOf : undefined;
    const id = (caseOf && ids.find((x) => !cases.has(caseOf(typedOf(x).params)))) || ids[0];
    if (!id) return null;
    used.add(id);
    if (caseOf) cases.add(caseOf(typedOf(id).params));
    return typedOf(id);
  };
  const first = ex((p) => difficultyOf(p) <= 2) ?? ex()!;
  const conceptual = (p: Problem) => p.bugs.find((b) => b.kind === "conceptual" && b.predict !== null && !Array.isArray(b.predict)) ?? p.bugs.find((b) => b.predict !== null && !Array.isArray(b.predict));
  const mistakeEx = ex((p) => !!conceptual(p));
  const stepsEx = ex()!;
  const diagnostics = explore(family, used);
  const probes = [...new Set(first.bugs.flatMap((b) => (b.probe && !b.probe.startsWith(`gen:${family}:`) && problemOf(b.probe) && selectable(b.probe) ? [b.probe] : [])))].slice(0, 2);
  const uses = [...new Set(first.steps.map((s) => s.competency).filter((c) => c !== competency))].map((c) => graph.get(c).name);
  const vis = (f: ((p: number[]) => unknown) | undefined, p: Problem) => {
    const w = f?.(p.params);
    // picture-words@1: the lesson's picture stands beside the same words, so it is drawn the way they name it
    return w ? { widget: ((w as { type?: string }).type === "table" ? pictured(p.prompt, w as Visual) : w) as Screen["widget"] } : {};
  };
  // recurring-working@1: a family that writes out (and checks) the whole working for a lesson's example shows it screen by
  // screen, each line with its reason; the lesson's own practice and check questions are never used as an example in it
  const working = (lesson: string, e: Problem, role: NonNullable<Screen["role"]>, guided: string, check: string, firstText?: string[]): Screen[] | null => {
    const avoid = [guided, check].flatMap((id) => { const p = problemOf(id.replace(/:(mc|w)$/, "")); return p ? [p.params] : []; });
    const ws = def.teach!.working?.screens(e.params, lesson, avoid);
    if (!ws?.length) return null;
    const asked = worked(e)[0];
    return ws.map((w, part) => ({ title: w.title, text: part === 0 && firstText ? firstText : w.text, math: [asked, ...w.steps.map(stepLine)], why: w.steps.map(stepWhy), role, instance: e.id, working: { lesson, part } }));
  };
  const stepsGuided = take("practice", "typed"), stepsCheck = take("check", "typed");
  const strategies: Strategy[] = [
    { id: "worked_steps", title: "Step by step", kind: "procedural", needs: probes, screens: working("worked_steps", stepsEx, "worked-example", stepsGuided, stepsCheck) ?? [inst
      ? { title: `${inst(stepsEx.params).concept.title}, step by step`, text: inst(stepsEx.params).concept.text.slice(-1), math: worked(stepsEx), role: "worked-example", instance: stepsEx.id, textFrom: "instance" }
      : { title: "The method", text: [def.teach.method], math: worked(stepsEx), ...vis(def.teach.visual, stepsEx), role: "worked-example", instance: stepsEx.id }], guided: stepsGuided, check: stepsCheck },
  ];
  // template@2: the family's further ways of explaining, each with its own example (and picture)
  for (const alt of def.teach.alternatives ?? []) {
    const fits = (p: Problem) => !alt.applies || alt.applies(p.params);
    const e = ex(fits) ?? (fits(stepsEx) ? stepsEx : null);
    if (!e) continue; // no question this way of explaining is about: it is not paired with one it does not fit
    const guided = take("practice", "typed"), check = take("check", strategies.length % 2 ? "mc" : "typed");
    strategies.push({ id: alt.id, title: alt.title, kind: alt.kind, needs: [], screens: working(alt.id, e, "strategy", guided, check) ?? [{ title: alt.title, text: alt.textFor ? alt.textFor(e.params) : alt.text, math: worked(e), ...vis(alt.visual, e), role: "strategy", instance: e.id, ...(alt.textFor ? { textFrom: "instance" as const } : {}) }], guided, check });
  }
  if (mistakeEx) {
    const b = conceptual(mistakeEx)!;
    // choice-words@1: a choice question's answers are option positions; the screen names the option, not its number
    const opts = mistakeEx.type === "choice" ? (mistakeEx as { options?: string[] }).options : undefined;
    const wrong = opts && typeof b.predict === "number" && opts[b.predict] ? `“${opts[b.predict]}”` : minus(show(b.predict as number));
    const right = opts && opts["ABCD".indexOf(mistakeEx.answer)] ? `“${opts["ABCD".indexOf(mistakeEx.answer)]}”` : minus(mistakeEx.answer);
    const said = [`A question: “${mistakeEx.prompt.replace(/ \((?:[^()]|\([^()]*\))*[.!?]\)$/, "")}” A common wrong answer is ${wrong}.`, b.says];
    const guided = take("practice", "typed"), check = take("check", "mc");
    strategies.push({ id: "spot_the_mistake", title: "Spot the mistake", kind: b.kind === "conceptual" ? "conceptual" : "procedural", needs: [], screens: working("spot_the_mistake", mistakeEx, "misconception", guided, check, said) ?? [{ role: "misconception", instance: mistakeEx.id, title: "A common wrong answer", text: said, math: [`Not ${wrong}, but ${right}`] }], guided, check });
  }
  if (uses.length)
    strategies.push({ id: "check_what_it_uses", title: "Check what it builds on", kind: "prerequisite", needs: [], screens: [{ role: "prerequisite", title: "What it uses", text: [`Each step builds on another skill: ${uses.join("; ")}. If a step is slow, practise that skill first.`, ...(WHOLE_LESSON.has(competency) ? [] : [`Then the method is: ${def.teach.method}`])] }], guided: take("practice", "typed"), check: take("check", "typed") });
  // scope-from-config@1: when a connectionConfig maps the main family to a subSkill,
  // every non-prerequisite strategy gets that scope so skillUnits() and unitOfQuestion()
  // can identify the skill unit; without this, template modules with subskill configs
  // route wrong answers to prerequisites instead of their own teaching (§16.5).
  const cfg = CONNECTION_CONFIGS.find((c) => c.competency === competency);
  // Only add scope when the subSkill covers the ENTIRE family (no parameter constraints),
  // so template-generated questions always match; parameter-constrained skills (e.g.
  // angle-pairs.complement covers only afpair params[0]=0) need blueprint-authored scope.
  const mainSkill = cfg?.subSkills.find((s) => s.families.includes(family) && !("parameters" in s));
  if (mainSkill) {
    for (const st of strategies) {
      if (st.kind !== "prerequisite") st.scope = { family, subSkill: mainSkill.id };
    }
  }
  const sub = subSkills(competency, family, used);
  if (METHOD_SECTIONS.has(competency))
    for (const st of strategies) if (st.kind !== "prerequisite" && st.id !== "spot_the_mistake") st.screens.push(...sub.chapter.map((sc) => ({ ...sc, role: "worked-example" as const })));
  // These worked chapter sections already explain a different operation or method
  // from the main example. Give each a selectable strategy with its own practice
  // and check, keeping the original screens and their review identity intact.
  const stepFamily = competency === "MATH.number.decimal-product" ? "aiddiv"
    : competency === "MATH.number.multi-multiplication" ? "avpp" : null;
  if (stepFamily) {
    const screens = sub.chapter.filter(sc => sc.instance && problemOf(sc.instance)?.family === stepFamily);
    if (screens.length) {
      const draw = drawer(stepFamily, used);
      strategies.push({ id: stepFamily === "aiddiv" ? "decimal_division" : "partial_products",
        title: screens[0].title, kind: "procedural", needs: [], scope: { family: stepFamily },
        screens, guided: draw("practice", "typed"), check: draw("check", "typed") });
    }
  }
  const own = [take("practice", "typed"), take("practice", "mc"), take("practice", "typed")];
  const built: SynthesisedModule = {
    competency,
    title: def.title,
    chapter: [{ title: inst ? inst(first.params).concept.title : def.title, text: inst ? inst(first.params).concept.text : [def.teach.ideaFor?.(first.params) ?? def.teach.idea], math: worked(first), ...(inst ? {} : vis(def.teach.visual, first)), ...(conceptual(first) ? { tip: conceptual(first)!.says } : {}), role: "concept", instance: first.id, ...(inst ? { textFrom: "instance" as const } : {}) }, ...sub.chapter],
    diagnostics,
    strategies,
    practice: [...own, ...sub.practice],
    // grade7-split@1: a one-family Grade 7 module also needs a second, fresh transfer question for the delayed check
    // (as a blueprint module already has), or the learner stops at "transfer" for ever
    transfer: [def.word ? take("practice", "word") : take("practice", "mc"), ...sub.transfer, ...(WHOLE_LESSON.has(competency) && sub.transfer.length === 0 && def.word ? [take("practice", "word")] : [])],
    retention: [take("retention", "typed"), sub.retention ?? take("retention", "mc")],
    probes,
    pool: { family, version: FAMILY_VERSION[family] },
    ...(sub.pools.length > 1 ? { pools: sub.pools } : {}),
    provenance: { origin: "synthesised", policy: `${LIBRARY_POLICY}+${def.teach.alternatives?.length || def.teach.visual ? "template@2" : "template@1"}${inst ? "+teaching-contract@1" : ""}`, family, seed: first.params, blueprintVersion: version, author: "OpenPath template (generated from the family's teaching hints; not educator-reviewed)", aiAssisted: true, licence: "CC0", examples: [first.id, ...(mistakeEx ? [mistakeEx.id] : []), stepsEx.id] },
  };
  // operation-worked@1 (drawn after every other question of the module, so none of them moves): a worked method for the one step these skills had no worked example of. Column addition taught only a
  // subtraction (502 − 303) and signed addition only adding two negatives, so a dropped carry or a slip subtracting a negative
  // was taught another operation. Each lesson shows that very step, with practice and a check of the same step, and is offered
  // only for it (operationOnly in intervention.ts).
  const carries = (a: number, b: number) => { for (let x = a, y = b; x || y; x = Math.floor(x / 10), y = Math.floor(y / 10)) if ((x % 10) + (y % 10) >= 10) return true; return false; };
  const opLesson = competency === "MATH.number.multi-digit-add-subtract"
    ? { id: "column_addition", family: "adcol3", title: "Adding in columns with a carry", fits: (p: readonly number[]) => p[2] === 0 && carries(p[0], p[1]) }
    : competency === "MATH.number.integer-add"
      ? { id: "subtract_negative", family: "aiint", title: "Subtracting a negative number", fits: (p: readonly number[]) => p[2] === 1 && p[1] < 0 && p[0] > 0 }
      : null;
  if (opLesson && FAMILIES.get(opLesson.family)?.teach) {
    const d = FAMILIES.get(opLesson.family)!;
    const pickWhere = (phase: Phase): string | undefined => {
      const id = phasePool(opLesson.family, phase).map((x) => x.replace(/:mc$/, ""))
        .find((x) => !used.has(exposureKey(x)) && selectable(x) && opLesson.fits(typedOf(x).params));
      if (id) used.add(exposureKey(id));
      return id;
    };
    const example = pickWhere("practice"), guided = pickWhere("practice"), check = pickWhere("check") ?? pickWhere("practice");
    if (example && guided && check) {
      const e = typedOf(example);
      strategies.push({ id: opLesson.id, title: opLesson.title, kind: "procedural", needs: [], scope: { family: opLesson.family },
        screens: [{ title: opLesson.title, text: [d.teach!.ideaFor?.(e.params) ?? d.teach!.idea, d.teach!.method], math: worked(e), role: "worked-example", instance: example }],
        guided, check });
    }
  }
  return built;
}

/** What a module's pool can still provide, phase by phase (depth@1): enough for diagnosis, practice, reassessment and
 * the delayed check, or a stated limitation. */
export const DEPTH_POLICY = { version: "depth@1", minimum: { diagnostic: 3, check: 6, practice: 15, retention: 6 } } as const;
export function poolDepth(m: Module) {
  if (!m.pool) return null;
  const counts = Object.fromEntries((["diagnostic", "check", "practice", "retention"] as Phase[]).map((ph) => [ph, new Set(modulePhasePool(m, ph).map(exposureKey)).size])) as Record<Phase, number>;
  const short = (Object.keys(DEPTH_POLICY.minimum) as Phase[]).filter((ph) => counts[ph] < DEPTH_POLICY.minimum[ph]);
  return { family: m.pool.family, families: poolFamilies(m), counts, short, sufficient: short.length === 0 };
}

/** Every question a module uses, by phase (for validation, coverage and review). */
export function moduleQuestions(m: Module) {
  return {
    diagnostic: m.diagnostics,
    probe: m.probes,
    guided: m.strategies.map((s) => s.guided),
    check: m.strategies.map((s) => s.check),
    practice: m.practice,
    transfer: m.transfer,
    retention: m.retention,
  };
}

/** The whole library, as scripts/library.ts writes it (and tests rebuild it): blueprints, then templates for every
 * family whose competency has no module yet, then pools for hand-written modules. */
export const NOT_A_MODULE = new Set(["meet", "above"]);
export function buildLibrary(bps: { version: string; blueprints: Blueprint[] }, authored: Module[]) {
  const fromBlueprints = bps.blueprints.map((b) => synthesise(b, bps.version));
  const taken = new Set([...authored.map((m) => m.competency), ...fromBlueprints.map((m) => m.competency)]);
  // a family too small to fill every phase gives no module: the limitation is recorded, never papered over
  const notBuilt: { family: string; competency: string; reason: string }[] = [];
  // a competency's module pool: the first family listed for it whose pool is deep enough for every phase (depth@1),
  // otherwise the first one (its module then states the limitation)
  const deepEnough = (f: string) => {
    const n = (ph: Phase) => new Set(phasePool(f, ph).map(exposureKey)).size;
    return (Object.keys(DEPTH_POLICY.minimum) as Phase[]).every((ph) => n(ph) >= DEPTH_POLICY.minimum[ph]);
  };
  const candidatesFor = (c: string) => [...FAMILIES.values()].filter((f) => f.competency === c && f.teach && f.domain && !NOT_A_MODULE.has(f.id));
  const mainFamily = (c: string) => candidatesFor(c).find((f) => deepEnough(f.id)) ?? candidatesFor(c)[0];
  const fromTemplates = [...new Set([...FAMILIES.values()].filter((f) => f.teach && f.domain && !NOT_A_MODULE.has(f.id) && !taken.has(f.competency)).map((f) => f.competency))].map((c) => mainFamily(c)!).flatMap((f) => {
    try {
      const m = fromTemplate(f.id, f.competency, bps.version);
      taken.add(f.competency);
      return [m];
    } catch (e) {
      notBuilt.push({ family: f.id, competency: f.competency, reason: String((e as Error).message) });
      return [];
    }
  });
  const authoredPools = Object.fromEntries(authored.flatMap((m) => {
    const f = [...FAMILIES.values()].filter((x) => x.competency === m.competency && x.domain && !NOT_A_MODULE.has(x.id)).find((x) => deepEnough(x.id)) ?? [...FAMILIES.values()].find((x) => x.competency === m.competency && x.domain && !NOT_A_MODULE.has(x.id));
    if (!f) return [];
    const pools = poolsFor(m.competency, f.id);
    return [[m.competency, { family: f.id, version: FAMILY_VERSION[f.id], ...(pools.length > 1 ? { pools } : {}) }]];
  }));
  // plain-reading@1: built lessons read plainly (no semicolon-joined sentences), as the authored files do
  return { modules: [...fromBlueprints, ...fromTemplates].map(withPlainReading), fromBlueprints, fromTemplates, authoredPools, notBuilt };
}
