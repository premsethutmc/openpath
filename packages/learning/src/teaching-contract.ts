import { methodCompatibility } from "./method-alignment";
/**
 * teaching-contract@1: how a lesson is assembled from its sections, and what is checked about each section.
 *
 * A lesson is a sequence of sections, each with a pedagogical role:
 *   concept          what the idea is, for the section's own question
 *   worked-example   a complete solution of one concrete question: its steps, why each step holds, and its result
 *   strategy         another way of thinking about a question it applies to
 *   misconception    a common wrong answer to a concrete question, and why it is wrong
 *   prerequisite     what the skill builds on
 * Only a worked-example section whose solution is complete and checked is labelled "Worked example".
 *
 * What is checked here is mechanical: the section's text, solution and picture refer to the same question (its
 * `instance`); every arithmetic claim in a solution evaluates to the value it states; the result is the question's
 * checked answer; a picture's data are those of the question. None of this establishes that the teaching is good:
 * explanations, the choice of representation and the order of ideas still need an educator's approval, and every
 * section lists which of its parts are mechanically verified and which await review.
 */
import { moduleFor, question, type Module, type Screen, type Strategy } from "./content";
import { explainStep, exposureKey, FAMILIES, gradeOfQuestion, inPool, parseProblem, phaseOf, problemKeyOf, problemOf, show, type Problem } from "./families";
import scopeData from "../../../content/learning/showcase-grade10.v1.json";
import { moneyTotalsAssessmentProblems, moneyTotalsWorkingProblems } from "./money-totals-working";
import grade7ScopeData from "../../../content/learning/teaching-scope-grade7.v1.json";
import grade5ScopeData from "../../../content/learning/teaching-scope-grade5.v1.json";
import grade8ScopeData from "../../../content/learning/teaching-scope-grade8.v1.json";
import icse10ScopeData from "../../../content/learning/teaching-scope-icse10.v1.json";
import exemptionData from "../../../content/learning/teaching-contract-exemptions.v1.json";
import type { Representation, TeachRole } from "./family-kit";
import { chapterExplanation, contentEligibility } from "./explanation-review";
import { familyStepExplanation, teachingPresentationFrom, teachingScopeFor, strategyScopeProblems, type TeachingVisual } from "./teaching-presentation";

/** The Grade 10 showcase scope (CBSE and Tamil Nadu lessons) and its curated lessons (stage 2). */
export const SHOWCASE = scopeData as { competencies: string[]; curated: string[] };
/** The Grade 7 teaching scope (grade7-teaching@1): the same stage 2 rules for every Grade 7 lesson of both boards. */
export const GRADE7_SCOPE = grade7ScopeData as { competencies: string[]; curated: string[] };
/** Grade 8 stage-2 scope (grade8-pilot@1): same rules as Grade 7. */
export const GRADE8_SCOPE = grade8ScopeData as { competencies: string[]; curated: string[] };
const WHOLE_CHAPTER = new Set([...GRADE7_SCOPE.competencies, ...GRADE8_SCOPE.competencies]);
// These two reviewed Class 10 chapters have explicit worked instances and their own fresh rechecks.
// Do not replace the opening instance with a practice question, or omit the later worked screens.
const BOUND_CHAPTERS = new Set(["MATH.algebra.linear-systems", "MATH.probability.events"]);
/** Grade 5 stage-2 scope (grade5-lessons@1): the worked-example rule only, for skills repaired one at a time. */
export const GRADE5_SCOPE = grade5ScopeData as { competencies: string[]; curated: string[] };
/** ICSE Class 10 stage-2 scope (icse10-lessons@1): the worked-example rule only, as for Grade 5, for the ICSE-only skills (GST,
 *  recurring deposits, shares, the ogive) whose worked example is their question's own checked solver steps. */
export const ICSE10_SCOPE = icse10ScopeData as { competencies: string[]; curated: string[] };
const SCOPE = new Set([...SHOWCASE.competencies, ...GRADE7_SCOPE.competencies, ...GRADE8_SCOPE.competencies, ...GRADE5_SCOPE.competencies, ...ICSE10_SCOPE.competencies]);
/** Reviewed decisions that a flagged section is not a defect (each with its reason), e.g. a general fact, not an example. */
export const EXEMPTIONS = exemptionData as { entries: { competency: string; title: string; rule: Violation; reason: string }[] };

export const TEACHING_CONTRACT = "teaching-contract@1" as const;

export const ROLE_LABEL: Record<TeachRole, string> = {
  concept: "The idea",
  "worked-example": "Worked example",
  strategy: "Another way",
  misconception: "Common mistake",
  prerequisite: "It builds on",
};

export type Violation =
  | "worked-unverified" //       a section meant as a worked example whose solution is not complete and checked
  | "claim-false" //             an arithmetic claim in a solution does not hold
  | "result-mismatch" //         the solution's result is not the question's checked answer
  | "no-instance" //             a teaching section that is not tied to a concrete question
  | "text-not-instance" //       the text quotes numbers that are not in its question, solution or picture
  | "decorative-visual" //       a picture that does not show the mathematics (dots to look at), presented as teaching
  | "representation-mismatch" // the picture's data are not those of the question
  | "working-unchecked"; //      recurring-working@1: a section showing a family's written working that its exact check does not pass

export interface LessonBlock {
  role: TeachRole;
  /** What the learner reads above the section: "Worked example" only when the solution is complete and checked. */
  label: string;
  title: string;
  text: string[];
  instance: string | null;
  worked: { question: string; options?: string[]; steps: { expression: string; explanation: string }[]; verified: boolean; source: "contract" | "kernel" | "compatibility" | "family-steps" | "working" } | null;
  /** grade7-lessons@1: the section question's own picture (a table, chart or figure the question refers to), when the
   * section has no other picture: a worked solution of "the table in the picture" must show the table. */
  figure?: { type: string; [k: string]: unknown } | null;
  /** A picture of the question's own mathematical object (teaching-contract@1 families). */
  representation: Representation | null;
  /** A typed picture from the teaching presentation (kernel and adapter families). */
  visual: TeachingVisual | null;
  /** The legacy picture, only when it is not decorative. */
  widget: Screen["widget"] | null;
  /** grade8-fix-platform: the section's own written working (the lines the year-plan screen shows) when the section has no
   *  worked solution of its own: never a line whose stated arithmetic is false. Not a checked solution. */
  lines?: string[];
  /** The section's tip, as the year-plan screen shows it. */
  tip?: string | null;
  /** Which parts are mechanically verified, and which are explanations that still need educator review. */
  claims: { verified: string[]; review: string[] };
  violations: Violation[];
  /** Flags a reviewed exemption settles (not counted as violations; listed with their reasons). */
  exempt: { rule: Violation; reason: string }[];
}

// ---------------------------------------------------------------- arithmetic claims

/** Evaluates a plain arithmetic expression (numbers, + − × ÷ ^ and brackets). Throws on anything else. */
export function evalArithmetic(expr: string): number {
  const src = expr.replace(/−/g, "-").replace(/×/g, "*").replace(/÷/g, "/").replace(/\s+/g, "");
  let i = 0;
  const peek = () => src[i];
  const num = (): number => {
    const m = /^\d+(?:\.\d+)?/.exec(src.slice(i));
    if (!m) throw new Error(`not arithmetic: ${expr}`);
    i += m[0].length;
    return Number(m[0]);
  };
  const atom = (): number => {
    if (peek() === "(") { i++; const v = sum(); if (peek() !== ")") throw new Error(`unbalanced: ${expr}`); i++; return v; }
    if (peek() === "-") { i++; return -atom(); }
    return num();
  };
  const power = (): number => { const b = atom(); if (peek() === "^") { i++; return b ** power(); } return b; };
  const product = (): number => {
    let v = power();
    for (;;) {
      if (peek() === "*") { i++; v *= power(); } else if (peek() === "/") { i++; const d = power(); if (d === 0) throw new Error("division by zero"); v /= d; } else return v;
    }
  };
  const sum = (): number => {
    let v = product();
    for (;;) {
      if (peek() === "+") { i++; v += product(); } else if (peek() === "-") { i++; v -= product(); } else return v;
    }
  };
  const v = sum();
  if (i !== src.length) throw new Error(`not arithmetic: ${expr}`);
  return v;
}
/** grade8-fix-platform: whether a line states arithmetic that is false ("5.84 × 5 = 584000", "x × 3 = 3", "54 ÷ 2 = −1").
 *  Every chain of plain arithmetic joined by "=" is evaluated; a label ("Term 16 = …"), a quotient with its remainder
 *  ("25 ÷ 6 = 4 remainder 1"), a ratio ("16 ÷ 2 : 6 ÷ 2"), a list ("0 × 6, 1 × 1 = 0, 1") and a 2-decimal rounding are not claims. */
const CLAIM_NUM = String.raw`(?:\d{1,3}(?:,\d{2,3})+|\d+(?:\.\d+)?)`;
const CLAIM_ATOM = String.raw`\(?[−-]?${CLAIM_NUM}\)?`;
const CLAIM_EXPR = String.raw`${CLAIM_ATOM}(?:\s*[×÷+−]\s*${CLAIM_ATOM})*`;
const CLAIM_CHAIN = new RegExp(String.raw`(?<![\w.²³⁴⁵⁶⁷⁸⁹⁰¹/^√½⅓¼¾)₹□:]|[×÷+−\-/:]\s*)(${CLAIM_EXPR}(?:\s*=\s*${CLAIM_EXPR})+)(?![\w²³⁴⁵⁶⁷⁸⁹⁰¹/%]|\.\d|\s*[×÷+−]|,\d|\s*\(|\s*:)`, "g");
const SYMBOL_DROPPED = /^\(?[−-]?(?:[a-z]|\d+)\)?\s*×\s*\(?[−-]?(?:[a-z]|\d+)\)?\s*=\s*[−-]?\d+(?:\.\d+)?\.?$/;
export function falseArithmetic(line: string): boolean {
  if (SYMBOL_DROPPED.test(line.trim()) && /[a-z]/.test(line)) return true;
  const ev = (x: string) => evalArithmetic(x.replace(/(\d),(?=\d)/g, "$1"));
  for (const m of line.matchAll(CLAIM_CHAIN)) {
    const parts = m[1].split(/\s*=\s*/);
    const before = line.slice(0, m.index! + m[0].indexOf(m[1])), after = line.slice(m.index! + m[0].length);
    if (/,\s*$/.test(before)) continue;
    for (let i = 0; i + 1 < parts.length; i++) {
      if (!/[×÷+−]/.test(parts[i]) && !/[×÷+−]/.test(parts[i + 1])) continue;
      if (i === 0 && !/[×÷+−]/.test(parts[0]) && /[A-Za-z]\s$/.test(before)) continue;
      let a: number, b: number;
      try { a = ev(parts[i]); b = ev(parts[i + 1]); } catch { continue; }
      if (Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b))) continue;
      if (/^\s*(remainder|whole|with|r\b|R\b)|^,\s*with/.test(after) && Math.floor(a) === b) continue;
      if (/\.\d{1,2}$/.test(parts[i + 1]) && Math.abs(a - b) < 0.01) continue;
      return true;
    }
  }
  return false;
}
const holds = (expr: string, value: number) => {
  try { return Math.abs(evalArithmetic(expr) - value) < 1e-9; } catch { return false; }
};

// ---------------------------------------------------------------- assembly

const numbersIn = (text: string) => (text.replace(/−/g, "-").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const numericAnswer = (answer: string) => {
  const f = /^(-?\d+)\/(-?\d+)$/.exec(answer);
  return f ? Number(f[1]) / Number(f[2]) : Number(answer);
};
const decorative = (w: Screen["widget"] | undefined) => !!w && w.type === "dots";

/** The sections a learner's lesson shows: the idea, then the ways of explaining that are about this lesson's questions. */
export function lessonScreens(module: Module): { screen: Screen; strategy: Strategy | null }[] {
  const scoped = module.strategies.filter((s) => {
    const p = problemOf(s.guided);
    return !!p && teachingScopeFor(module, s).accepts(p);
  });
  const seen = new Set<string>();
  // grade7-lessons@1: a Grade 7 lesson also checks (and shows) the sections for the module's other families
  const checkedChapter = module.chapterRecheck && (BOUND_CHAPTERS.has(module.competency) || module.chapter.some(sc => sc.working?.lesson === "chapter"));
  const chapter = WHOLE_CHAPTER.has(module.competency) || checkedChapter ? module.chapter : module.chapter.slice(0, 1);
  return [...chapter.map((screen) => ({ screen, strategy: null as Strategy | null })), ...scoped.flatMap((s) => s.screens.map((screen) => ({ screen, strategy: s })))].filter(({ screen }) => {
    if (!screen) return false;
    const key = JSON.stringify([screen.title, screen.text, screen.math, screen.widget]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** A section's role: as assembled (teaching-contract@1), or for a hand-written module, from where the section sits. */
export function roleOf(screen: Screen, strategy: Strategy | null): TeachRole {
  if (screen.role) return screen.role;
  if (!strategy) return "concept";
  if (strategy.kind === "prerequisite") return "prerequisite";
  if (strategy.id === "spot_the_mistake") return "misconception";
  return "strategy";
}

/** Every number a section may quote: those of its question, its solution, its picture and its question's diagnosed answers. */
function instanceNumbers(p: Problem, extra: string[]): Set<number> {
  const values = [
    ...numbersIn(p.prompt), ...p.params.map((x) => Math.abs(x)), ...numbersIn(p.answer),
    ...p.steps.flatMap((st) => [...st.inputs, st.value].flatMap((v) => numbersIn(String(v)))),
    // the family's diagnoses are computed from the same parameters, so the numbers they quote belong to this question
    ...p.bugs.flatMap((b) => [...(b.predict === null ? [] : [...numbersIn(String(b.predict)), ...numbersIn(show(b.predict))]), ...numbersIn(b.says)]),
    ...extra.flatMap(numbersIn),
    0, 1, 2,
  ];
  return new Set(values);
}

export function checkRepresentation(r: Representation, p: Problem): boolean {
  const given = new Set(numbersIn(p.prompt));
  const howHolds = (how: string | undefined, value: number) => !how || !/^[\d\s()+\-−×÷^.]+$/.test(how) || holds(how, value);
  if (r.kind === "dot-array") return r.rows * r.cols === r.value && given.has(r.value);
  if (r.kind === "dot-triangle") return (r.rows * (r.rows + 1)) / 2 === r.value && given.has(r.value);
  if (r.kind === "right-triangle") {
    // the sides shown are the question's, exactly one is asked for, and with the checked answer in its place they satisfy a² + b² = c²
    const shown = [r.a, r.b, r.c].filter((x): x is number => x !== null);
    if (shown.length !== 2 || !shown.every((x) => given.has(x))) return false;
    const ans = numericAnswer(p.answer), [a, b, c] = [r.a ?? ans, r.b ?? ans, r.c ?? ans];
    return a * a + b * b === c * c;
  }
  if (r.kind === "counts") return r.items.every((it) => given.has(it.count)) && r.items.filter((it) => it.asked).length === 1;
  if (r.kind === "division-chain") {
    // each row is a true division, each divisor and remainder move down a row, it starts from the question's numbers and ends at 0
    const ok = r.rows.every((row, k) => row.dividend === row.quotient * row.divisor + row.remainder && row.remainder < row.divisor && (k === 0 || (row.dividend === r.rows[k - 1].divisor && row.divisor === r.rows[k - 1].remainder)));
    return ok && given.has(r.rows[0].dividend) && given.has(r.rows[0].divisor) && r.rows.at(-1)!.remainder === 0 && r.rows.at(-1)!.divisor === numericAnswer(p.answer);
  }
  return r.rows.length > 1 && r.rows.every((row, k) => row.n === (r.rows[0].n + k) && given.has(row.value) && howHolds(row.how, row.value));
}

/** The lesson as the learner sees it, with each section's role, label, checked parts and contract violations. */
export function lessonBlocks(module: Module, practiceIds: string[] = [], grade: number | null = null): LessonBlock[] {
  const scope = teachingScopeFor(module);
  const exampleId = scope.strategyId ? module.strategies.find((s) => s.id === scope.strategyId)?.guided : undefined;
  const exampleProblem = exampleId ? problemOf(exampleId) : null;
  const primaryId = exampleId && exampleProblem && scope.accepts(exampleProblem) ? exampleId : practiceIds[0] ?? module.practice[0];
  const build = ({ screen, strategy }: { screen: Screen; strategy: Strategy | null }): LessonBlock => {
    const isChapter = strategy === null;
    const role = roleOf(screen, strategy);
    const violations: Violation[] = [];
    const verified: string[] = [];
    const review: string[] = [...screen.text];
    const contractLesson = !!(scope.family && FAMILIES.get(scope.family)?.teach?.instance);
    // Only the opening can borrow a different example. If the section's tip diagnoses a mistake that
    // doesn't apply to the replacement question, keep the instance that the tip was written for.
    const opening = isChapter && screen === module.chapter[0];
    const primaryExample = primaryId?.replace(/:mc$/, "");
    const ownExample = opening && !contractLesson && screen.tip && screen.instance && screen.instance !== primaryExample
      ? problemOf(screen.instance) : null;
    const ownTip = ownExample?.bugs.find((b) => b.says === screen.tip);
    const replacement = ownTip && primaryExample ? problemOf(primaryExample) : null;
    const useOwnExample = ownTip && replacement && !replacement.bugs.some((b) => b.id === ownTip.id);
    // An authored chapter with its own rechecks binds every screen to its own example. Substituting only the question
    // would leave its words, checked working and picture describing the original collection.
    const fixedChapter = !!module.chapterRecheck && !!screen.instance && (screen.working?.lesson === "chapter" || BOUND_CHAPTERS.has(module.competency));
    const instanceId = opening && !contractLesson && !fixedChapter && primaryExample && !useOwnExample
      ? primaryExample : screen.instance ?? (isChapter ? primaryExample ?? null : null);
    const p = instanceId ? problemOf(instanceId) : null;
    const family = p ? FAMILIES.get(p.family) : undefined;
    const own = p && family?.teach?.instance ? family.teach.instance(p.params) : null;
    let worked: LessonBlock["worked"] = null;
    let visual: TeachingVisual | null = null;
    let representation: Representation | null = null;
    const answer = p ? numericAnswer(p.answer) : NaN;
    const answerChecks = !!p && !!family && Number.isFinite(answer) && family.validate(p.params, answer);

    if (own && p) {
      // teaching-contract@1 family: the section's question supplies its concept, solution and picture
      // the concept shows the question's own object; a strategy shows its own picture (made from the same question) when it has one
      if (role === "concept" || role === "worked-example" || (role === "strategy" && !screen.widget)) representation = own.representation ?? null;
      if (role === "worked-example") {
        const steps = own.worked.steps;
        const claims = steps.flatMap((s) => s.claims ?? []);
        const claimsHold = claims.every((c) => holds(c.expr, c.value));
        if (!claimsHold) violations.push("claim-false");
        const resultHolds = own.worked.result === answer && answerChecks;
        if (!resultHolds) violations.push("result-mismatch");
        const complete = steps.length > 0 && steps.every((s) => s.expression && s.explanation);
        worked = { question: question(p.id).prompt, steps: steps.map(({ expression, explanation }) => ({ expression, explanation })), verified: complete && claimsHold && resultHolds && claims.length > 0, source: "contract" };
        verified.push(...claims.map((c) => `${c.expr} = ${c.value}`), `result ${own.worked.result} is the checked answer`);
        review.push(...steps.map((s) => s.explanation));
      }
      if (representation) {
        if (checkRepresentation(representation, p)) verified.push(`picture: ${representation.kind} of the question's own values`);
        else violations.push("representation-mismatch");
      }
    } else if (p) {
      // kernel or adapter family (unchanged from the teaching-first page): the first section's example, or the question a
      // section's own working shows, carries the presentation's checked worked example and typed picture
      const parsed = screen.math?.[0] ? parseProblem(screen.math[0]) : null;
      const shown = isChapter ? p : parsed?.supported ? parsed.problem : null;
      const pres = shown ? teachingPresentationFrom({ module, screen, problem: shown, question: question(shown.id), practiceIds }) : null;
      if (pres) {
      visual = pres.visual ?? null;
      if (pres.workedExample) {
        const last = pres.workedExample.steps.at(-1)?.expression ?? "";
        const shownAnswer = numericAnswer(shown!.answer), shownFamily = FAMILIES.get(shown!.family);
        const shownChecks = !!shownFamily && Number.isFinite(shownAnswer) && shownFamily.validate(shown!.params, shownAnswer);
        // the solution is complete only when its last step states the result
        const showsResult = last.replace(/−/g, "-").includes(shown!.answer.replace(/−/g, "-")) || numbersIn(last).some((v) => Math.abs(v - Math.abs(shownAnswer)) < 1e-9);
        worked = { question: pres.workedExample.question, steps: pres.workedExample.steps.map(({ expression, explanation }) => ({ expression, explanation })), verified: pres.status === "supported" && shownChecks && showsResult, source: pres.teachingSource === "kernel" ? "kernel" : "compatibility" };
        if (worked.verified) verified.push(`worked steps checked by the ${worked.source === "kernel" ? "maths kernel" : "family adapter"}; result is the checked answer`);
        review.push(...worked.steps.map((s) => s.explanation));
      }
      }
    }
    // recurring-working@1: a section that shows the family's written working is its worked solution only when the family's
    // exact check passes for the whole lesson AND the screens show exactly the checked lines. Separate from where the text
    // came from (textFrom) and from any arithmetic found in the text: provenance never stands in for this check.
    const totalsWorking = module.competency === "MATH.measurement.money-totals" && !!module.chapterRecheck &&
      (!strategy || ["chapter", "check_what_it_uses", "spot_the_mistake"].includes(strategy.id));
    const moneyWorking = totalsWorking || (module.competency === "MATH.measurement.money-change" && !!strategy && MONEY_CHANGE_WORKING.has(strategy.id));
    if ((screen.working || moneyWorking) && p && family) {
      const problems = workingProblems(screen, strategy ?? (module.chapterRecheck ? chapterExplanation(module) : null), p);
      if (problems.length) { violations.push("working-unchecked"); review.push(...problems.map((x) => `working: ${x}`)); worked = null; }
      else {
        const lines = screen.math!.slice(1);
        worked = { question: totalsWorking ? screen.math![0] : question(p.id).prompt, steps: lines.map((expression, k) => ({ expression, explanation: screen.why?.[k] ?? "" })), verified: true, source: "working" };
        verified.push(...lines.map((l) => `checked exactly: ${l}`));
        review.push(...(screen.why ?? []));
      }
    }
    // stage 2 (Grade 10 scope): a worked-example section with no checked presentation shows its question's own solution,
    // the family's solver steps, when that solution is complete and its result is the checked answer
    if (role === "worked-example" && !screen.working && !worked?.verified && !own && p && family && SCOPE.has(module.competency)) {
      const fs = familySteps(p);
      if (fs) {
        worked = fs.worked;
        verified.push(...fs.claims, `result ${p.answer} is the checked answer`);
        review.push(...fs.worked.steps.map((x) => x.explanation));
      }
    }
    if (role === "worked-example" && !worked?.verified) violations.push("worked-unverified");
    if (role !== "prerequisite" && !p) violations.push("no-instance");
    const widget = screen.widget && !decorative(screen.widget) ? screen.widget : null;
    if (decorative(screen.widget)) violations.push("decorative-visual");
    if (p && role !== "prerequisite") {
      const allowed = instanceNumbers(p, [
        ...(worked?.steps.map((s) => s.expression) ?? []),
        ...(screen.math ?? []),
        JSON.stringify(representation ?? {}), JSON.stringify(visual ?? {}), JSON.stringify(widget ?? {}),
      ]);
      // text the family's code writes for this question is aligned by construction (its wording still needs review);
      // family-level text must quote only this question's numbers
      if (screen.textFrom === "instance") review.push("(text written for this question by the family's code: aligned by construction, wording to review)");
      else if (screen.text.some((t) => numbersIn(t).some((v) => !allowed.has(Math.abs(v))))) violations.push("text-not-instance");
    }
    const label = role === "worked-example" ? (worked?.verified ? ROLE_LABEL["worked-example"] : "Method") : ROLE_LABEL[role];
    const exempt = EXEMPTIONS.entries.filter((e) => e.competency === module.competency && e.title === screen.title && violations.includes(e.rule)).map(({ rule, reason }) => ({ rule, reason }));
    // grade7-lessons@1: a worked question shows its own options, and its own figure when the section draws nothing else
    const q = p ? question(p.id) : null;
    // The second equivalent-money screen totals the chosen collection; its question asks for rupees, not an option.
    if (worked && q?.options?.length && !(totalsWorking && p?.family === "aaways" && screen.working?.part === 4)) worked = { ...worked, options: q.options };
    // grade8-fix-platform: words that say "the histogram / pie chart / table shows" are about the question's own picture: when
    // the section would draw a picture of another kind (a table under "The histogram shows"), the question's figure is drawn
    const said = namedPictures([...screen.text, ...(screen.math ?? []), worked?.question ?? ""]);
    const ownNamed = !!q?.figure && said.has(pictureFamily(q.figure.type));
    const drawn = pictureFamily(representation?.kind ?? (visual as { kind?: string } | null)?.kind ?? (widget as { type?: string } | null)?.type ?? "");
    if (ownNamed && drawn && !said.has(drawn)) { visual = null; if (!representation || !said.has(pictureFamily(representation.kind))) representation = null; }
    const shownWidget = ownNamed && drawn && !said.has(drawn) ? null : widget;
    // (kept when the words name it, so a section whose other picture is left out as a repeat still draws what it talks about)
    const figure = q?.figure && ((!representation && !visual && !shownWidget) || ownNamed) ? q.figure : null;
    // grade8-fix-platform: a section with no solution of its own keeps its written working, as the year-plan screen shows it
    // (otherwise it is a shell: "Each step, then the answer." and nothing after); a line with false arithmetic is never shown
    const lines = worked ? [] : (screen.math ?? []).filter((l) => !falseArithmetic(l));
    review.push(...lines);
    return { role, label, title: screen.title, text: screen.text, instance: p?.id ?? null, worked, representation, visual, widget: shownWidget, figure, ...(lines.length ? { lines } : {}), tip: screen.tip ?? null, claims: { verified, review }, violations: violations.filter((v) => !exempt.some((e) => e.rule === v)), exempt };
  };
  const screens = lessonScreens(module);
  let blocks = screens.map(build);
  if (grade !== null) {
    // practised-first@2: for a learner, a strategy's worked example whose own question is from a later grade is worked again on
    // a question of the same family from the learner's grade (one of the practice candidates), when that solution is complete,
    // checked and breaks no rule; otherwise the section is left out below (grade-order@1)
    const inGrade = (id: string) => { const g = gradeOfQuestion(id.replace(/:(mc|w)$/, "")); return g === null || g <= grade; };
    blocks = blocks.map((b, i) => {
      const { screen, strategy } = screens[i];
      if (!strategy || b.role !== "worked-example" || !b.instance || inGrade(b.instance)) return b;
      const family = problemOf(b.instance)?.family;
      const alternatives = [...new Set(practiceIds.map((id) => id.replace(/:(mc|w)$/, "")))].filter((id) => inGrade(id) && problemOf(id)?.family === family).reverse();
      for (const id of alternatives) {
        const again = build({ screen: { ...screen, instance: id }, strategy });
        if (again.worked?.verified && again.instance === id && !again.violations.length) return again;
      }
      return b;
    });
    // the sections the learner's lesson shows are chosen before repetition is removed, so a sentence or picture is never
    // dropped from a shown section because a hidden one said it first
    blocks = sectionsForGrade(blocks, grade);
  }
  return SCOPE.has(module.competency) ? withoutRepetition(blocks, scope.family) : blocks;
}

/** grade8-fix-platform: the kinds of picture a section's words name ("The histogram shows", "the pie chart", "the table"). */
const PICTURE_WORDS: [RegExp, string][] = [[/\bhistogram|\bbar (?:chart|graph)/i, "bars"], [/\bpie chart/i, "pie"], [/\btable\b/i, "table"], [/\bdot picture|\bdots\b/i, "dots"], [/\bnumber line/i, "number-line"]];
function pictureFamily(kind: string): string {
  if (/bar|hist/.test(kind)) return "bars";
  if (/pie/.test(kind)) return "pie";
  if (/table|place-value/.test(kind)) return "table";
  if (/dot|array/.test(kind)) return "dots";
  if (/number-?line/.test(kind)) return "number-line";
  return kind;
}
function namedPictures(lines: string[]): Set<string> {
  const text = lines.join(" ");
  return new Set(PICTURE_WORDS.filter(([re]) => re.test(text)).map(([, k]) => k));
}
const blockNames = (b: LessonBlock) => namedPictures([...b.text, ...(b.lines ?? []), b.worked?.question ?? ""]);

/** Stage 2 showcase scope: a lesson says each thing once. Applied after the checks, so it never hides a violation.
 *  - a sentence already said in an earlier section (the same wording with other numbers or names) is not said again;
 *  - each kind of picture is drawn once, on the checked worked example when it has one, otherwise where it first appears;
 *  - unchecked steps are not shown beside a checked worked example (only a Method section keeps its unchecked steps). */
const PICTURE_ALIAS: Record<string, string> = { triangle: "right-triangle" };
function pictureKind(b: LessonBlock) {
  const k = b.representation?.kind ?? (b.visual as { kind?: string } | null)?.kind ?? (b.widget as { type?: string } | null)?.type;
  return k ? PICTURE_ALIAS[k] ?? k : null;
}
function caseKey(id: string | null) {
  const p = id ? problemOf(id) : null;
  const caseOf = p ? FAMILIES.get(p.family)?.teach?.caseOf : undefined;
  // without the family's own cases, two questions are not known to be the same kind: nothing is treated as a repeat
  return p ? (caseOf ? `${p.family}:${caseOf(p.params)}` : p.id) : null;
}
export function withoutRepetition(blocks: LessonBlock[], practisedFamily?: string | null): LessonBlock[] {
  // the journey is concept, then worked example: a checked worked example comes straight after the opening concept sections.
  // practised-first@1: when the lesson works several kinds, the one its practice is drawn from (the module's own family) comes
  // first, so "Practice this concept" follows the example of the same kind (Euclid: an HCF before the division lemma; Pythagoras:
  // the theorem before its converse). practised-first@2: the move is made before repetition is removed, so the moved example
  // keeps its own sentences and picture (a later example says them again only if they differ), and it goes after the opening
  // run of concept sections (a concept section later in the lesson, for another family, no longer stops the move)
  const checked = (b: LessonBlock) => b.role === "worked-example" && !!b.worked?.verified;
  const practised = practisedFamily ? blocks.findIndex((b) => checked(b) && !!b.instance && problemOf(b.instance)?.family === practisedFamily) : -1;
  const w = practised >= 0 ? practised : blocks.findIndex(checked);
  const firstOther = blocks.findIndex((b) => b.role !== "concept");
  const lead = firstOther < 0 ? blocks.length : firstOther;
  if (w > lead) blocks = [...blocks.slice(0, lead), blocks[w], ...blocks.slice(lead, w), ...blocks.slice(w + 1)];
  const template = (line: string) => line.replace(/“[^”]*”|"[^"]*"/g, "#").replace(/[−-]?\d+(?:\.\d+)?/g, "#").replace(/\s+/g, " ").trim().toLowerCase();
  const said = new Set<string>();
  const keepPicture = new Map<string, number>();
  blocks.forEach((b, i) => {
    const k = pictureKind(b);
    if (!k) return;
    if (!keepPicture.has(k) || (b.role === "worked-example" && b.worked?.verified && blocks[keepPicture.get(k)!].role !== "worked-example")) keepPicture.set(k, i);
  });
  const checkedCases = new Set(blocks.flatMap((b) => (b.worked?.verified ? [caseKey(b.instance)] : [])));
  // one checked solution per kind of question: a later, shorter one of the same kind is a repeat (its section keeps its words, as a Method)
  const solved = new Map<string, number>();
  const out = blocks.map((b, i) => {
    const text = b.text.filter((line) => { const t = template(line); if (said.has(t)) return false; said.add(t); return true; });
    const tip = b.tip && !said.has(template(b.tip)) ? (said.add(template(b.tip)), b.tip) : null;
    const k = pictureKind(b);
    const picture = !k || keepPicture.get(k) === i;
    // unchecked steps are shown only as a lesson's labelled Method, never beside a checked worked example
    let worked = b.worked && !b.worked.verified && (checkedCases.has(caseKey(b.instance)) || (checkedCases.size > 0 && b.role !== "worked-example")) ? null : b.worked;
    let label = b.label;
    // recurring-working@1: each step of a checked working is indispensable: a later screen of the same example (the 99 for the
    // repeating part, the right working after a wrong answer) is never cut as a repeat of an earlier one
    if (worked?.verified && worked.source !== "working") {
      const key = caseKey(b.instance)!, before = solved.get(key);
      if (before !== undefined && before >= worked.steps.length) { worked = null; if (b.role === "worked-example") label = "Method"; }
      else solved.set(key, Math.max(before ?? 0, worked.steps.length));
    }
    // a quoted question that refers to a picture the section does not draw
    const hasPicture = picture && !!k;
    const ownFigure = !!b.figure && (!!worked || blockNames(b).has(pictureFamily(b.figure.type)));
    return { ...b, label, tip, text: hasPicture || ownFigure ? text : text.map((line) => line.replace(/, as in the picture(?=[.?])/g, "")), worked, ...(picture ? {} : { representation: null, visual: null, widget: null }), figure: ownFigure ? b.figure : null };
  });
  return out;
}

const MONEY_CHANGE_WORKING = new Set(["worked_steps", "shopkeeper", "spot_the_mistake", "check_what_it_uses"]);

/** The authored money-change example teaches counting on, not the subtraction recorded for diagnosis. */
function moneyChangeWorkingProblems(screen: Screen, strategy: Strategy, p: Problem): string[] {
  const [price, note] = p.params;
  const paid = [10, 20, 50, 100][note];
  const ten = Array.from({ length: 10 }, (_, i) => 10 * (i + 1)).find(n => n > price) ?? 0;
  if (price % 10 === 0 || !(price < ten && ten < paid)) return ["the example needs two positive jumps"];
  const a = ten - price, b = paid - ten;
  const expected = [
    `An item costs ₹${price}. You pay ₹${paid}. How much change do you get, in rupees?`,
    `₹${price} + ₹${a} = ₹${ten}`, `₹${ten} + ₹${b} = ₹${paid}`,
    `₹${a} + ₹${b} = ₹${a + b} change`,
  ];
  const issues: string[] = [];
  if (strategy.screens.length !== 1 || screen.working?.lesson !== strategy.id || screen.working.part !== 0)
    issues.push("the two jumps must be shown in this strategy's checked example");
  const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
  if (!same(screen.math, expected) || Number(p.answer) !== a + b)
    issues.push("the question, two jumps and total must match exactly");
  if (screen.why?.length !== 3 || screen.why.some(line => !line.trim())) issues.push("each step needs a reason");
  const w = screen.widget;
  if (w?.type !== "numberline" || w.from !== price || w.to !== paid ||
      !same(w.ticks, [price, ten, paid]) || !same(w.jumps, [[price, ten], [ten, paid]]) ||
      !same(w.jumpLabels, [`+₹${a}`, `+₹${b}`])) issues.push("the number line must show the same two jumps");
  const ids = [p.id, strategy.guided, strategy.check];
  if (new Set(ids.map(problemKeyOf)).size !== ids.length) issues.push("the example, guided question and check must be different");
  for (const [id, phase] of [[strategy.guided, "practice"], [strategy.check, "check"]] as const) {
    const task = problemOf(id);
    if (task?.family !== "abchange" || !inPool(id) || phaseOf(id) !== phase) {
      issues.push(`the ${phase} question must use the released money-change pool`);
      continue;
    }
    const stop = task.bugs.find(x => x.id === "stopped-at-ten")?.predict;
    const add = task.bugs.find(x => x.id === "added")?.predict;
    const answer = task.steps.at(-1)?.value;
    if (typeof stop !== "number" || typeof add !== "number" || new Set([stop, add, answer]).size !== 3 ||
        task.bugs.some(x => x.id !== "stopped-at-ten" && x.id !== "added" && (x.predict === stop || x.predict === add)))
      issues.push(`the ${phase} question must distinguish stopping at ten from adding the price`);
  }
  return issues;
}

/** recurring-working@1: what is wrong with a screen's written working: the family's exact check of every screen of that
 *  lesson for this question (the same parameters, with the lesson's own practice and check never used as an example), and
 *  whether the screens show exactly the checked lines with a reason for each. Empty: complete and checked. */
export function workingProblems(screen: Screen, strategy: Strategy | null, p: Problem): string[] {
  if (p.family === "abchange" && strategy && MONEY_CHANGE_WORKING.has(strategy.id)) return moneyChangeWorkingProblems(screen, strategy, p);
  if (p.competency === "MATH.measurement.money-totals" && strategy && ["chapter", "check_what_it_uses", "spot_the_mistake"].includes(strategy.id))
    return moneyTotalsWorkingProblems(screen, strategy, p);
  const family = FAMILIES.get(p.family);
  const w = screen.working;
  if (!w || !family?.teach?.working) return ["no written working for this family"];
  if (!strategy) return ["a written working outside a way of explaining"];
  // The strategy identifies the lesson; a screen cannot select a different proof by labelling itself as one.
  const lesson = strategy.id;
  const own = strategy.screens.filter((sc) => sc.working);
  const mismatch = [screen, ...own].find((sc) => sc.working!.lesson !== lesson);
  if (mismatch) return [`the working is for the wrong strategy: expected ${lesson}, found ${mismatch.working!.lesson}`];
  const avoid = [strategy.guided, strategy.check].flatMap((id) => { const q = id ? problemOf(id.replace(/:(mc|w)$/, "")) : null; return q ? [q.params] : []; });
  const screens = family.teach.working.screens(p.params, lesson, avoid);
  if (!screens) return [`the family has no working for ${lesson} on this question`];
  const problems: string[] = [];
  if (own.some((sc) => sc.instance !== screen.instance)) problems.push("the working's screens are about different questions");
  if (own.some((sc, i) => sc.working!.part !== i)) problems.push("the working's screens are out of order or missing");
  const asked = question(p.id).prompt.replace(/ \(.*\)$/, "").replace(/ Choose one\.$/, "");
  if (own.some((sc) => !sc.math?.length || !asked.startsWith(sc.math[0].replace(/ \(.*\)$/, "")))) problems.push("a working screen does not start with its question");
  if (own.some((sc) => (sc.why?.length ?? 0) !== (sc.math?.length ?? 1) - 1 || sc.why!.some((x) => !x.trim()))) problems.push("a working step has no reason");
  // the unaided checks are never the example or an example inside the working
  for (const id of [strategy.guided, strategy.check]) if (id && id.replace(/:(mc|w)$/, "") === p.id) problems.push(`${id === strategy.check ? "the check" : "the guided question"} is the lesson's own example`);
  problems.push(...family.teach.working.check(p.params, p.answer, lesson, screens, own.map((sc) => (sc.math ?? []).slice(1)), avoid));
  return problems;
}

/** The question's own solution from the family's solver: steps, explanations, the arithmetic claims that hold, and whether the
 *  solution is complete (its last step's value is the checked answer, which the family's independent check accepts). */
export function familySteps(p: Problem): { worked: NonNullable<LessonBlock["worked"]>; claims: string[] } | null {
  const family = FAMILIES.get(p.family);
  if (!family || !p.steps.length) return null;
  const answer = numericAnswer(p.answer);
  const last = p.steps.at(-1)!;
  const lastValue = typeof last.value === "number" ? last.value : Array.isArray(last.value) ? NaN : numericAnswer(String(last.value));
  // the last step's value is the answer (as a number, or exactly as the answer is written), and the family's independent check accepts it
  // practised-first@2: a place-value decomposition (every step is the value of one place or period) whose values add up to the
  // answer is completed by putting the parts together: that last step is computed here, and shown, so the solution ends at the answer
  const parts = p.steps.every((st) => st.op === "place" && typeof st.value === "number") ? p.steps.map((st) => st.value as number) : null;
  const together = parts && parts.length > 1 && Number.isFinite(answer) && Math.abs(lastValue - answer) >= 1e-9 && Math.abs(parts.reduce((a, b) => a + b, 0) - answer) < 1e-9 ? parts : null;
  const sameValue = (Number.isFinite(answer) && Math.abs(lastValue - answer) < 1e-9) || squash(show(last.value)) === squash(p.answer) || reachesComposite(p) || !!together;
  // the family's independent check accepts the stored answer (families take a number, the written answer, a list, or an option index)
  const forms: unknown[] = [p.answer, signedNumbers(p.answer), ...(Number.isFinite(answer) ? [answer] : []), ...(/^[A-D]$/.test(p.answer) ? ["ABCD".indexOf(p.answer)] : [])];
  const checked = forms.some((v) => { try { return family.validate(p.params, v as never); } catch { return false; } });
  const complete = sameValue && checked;
  const OPS: Record<string, string> = { add: "+", subtract: "−", multiply: "×", divide: "÷" };
  const claims = p.steps.flatMap((st) => {
    const [a, b] = st.inputs;
    if (!OPS[st.op] || typeof a !== "number" || typeof b !== "number" || typeof st.value !== "number") return [];
    const expr = `${a < 0 ? `(${a})` : a} ${OPS[st.op]} ${b < 0 ? `(${b})` : b}`;
    return holds(expr, st.value) ? [`${expr} = ${st.value}`] : [];
  });
  // a step's explanation is shown only when the family states why the step holds (its justification); the generic fallback is a
  // trace of the solver's operation ("subtract: 2 and −4 → −2"), not an explanation, so the step's own sentence stands alone
  const steps = p.steps.map((st) => ({ expression: displayStep(p, st), explanation: st.justification ? familyStepExplanation(p, st) : "" }));
  if (steps.some((x) => !x.expression)) return null;
  if (together) {
    const shown = together.filter((v) => v !== 0);
    const written = (v: number) => (/^MATH\.number\.(large-numbers|indian|place-value)/.test(p.competency) ? indian(v) : v.toLocaleString("en-US"));
    steps.push({ expression: `${shown.map(written).join(" + ")} = ${written(answer)}`, explanation: "Putting the parts together gives the number: each part fills its own places, and every empty place keeps its 0." });
    claims.push(`${shown.join(" + ")} = ${answer}`);
  }
  return { worked: { question: question(p.id).prompt, steps, verified: complete, source: "family-steps" }, claims };
}
/** A whole number with Indian commas (1,99,405). */
const indian = (v: number) => { const s = String(Math.abs(v)), last = s.slice(-3), rest = s.slice(0, -3); return (v < 0 ? "−" : "") + (rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${last}` : last); };
const squash = (x: string) => x.replace(/\s+/g, "").replace(/−/g, "-");
/** Signed numbers as written: "(x − 1)" gives −1, "(−3, 4)" gives −3 and 4. */
const signedNumbers = (x: string) => [...x.replace(/−/g, "-").matchAll(/([+-])?\s*(\d+(?:\.\d+)?)/g)].map((m) => (m[1] === "-" ? -1 : 1) * Number(m[2]));
/** Steps that reach an answer that is not one number: an option (the last step picks it), a matrix (its rows, in order), or a
 *  tuple (every component is the result of a step). Only step results count, never the question's data. */
function reachesComposite(p: Problem) {
  const last = p.steps.at(-1)!;
  if (/^[A-D]$/.test(p.answer)) return typeof last.value === "number" && "ABCD"[last.value] === p.answer;
  const values = p.steps.map((st) => st.value);
  if (p.answer.startsWith("[[")) {
    const rows = values.filter((v): v is string => typeof v === "string" && v.startsWith("["));
    return rows.length > 0 && JSON.stringify(rows.flatMap(signedNumbers)) === JSON.stringify(signedNumbers(p.answer));
  }
  if (p.answer.startsWith("(")) {
    const got = values.flatMap((v) => (typeof v === "number" ? [v] : typeof v === "string" && v.startsWith("(") ? signedNumbers(v) : Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : []));
    const want = signedNumbers(p.answer);
    return want.length > 1 && want.every((w) => got.some((g) => Math.abs(g - w) < 1e-9));
  }
  return false;
}
const displayStep = (p: Problem, st: Problem["steps"][number]) => {
  try { return explainStep(p, st); } catch { return ""; }
};

/** grade-order@1: a learner's lesson. For a learner in grade `grade` a section whose own question is from a later grade (a family
 *  taught later: the BPT, (x ± a)³, ⁿPᵣ for a Grade 8 learner) is not shown, unless that would leave no section with a question;
 *  null (no learner, a preview) shows every section. */
export function sectionsForGrade(blocks: LessonBlock[], grade: number | null = null): LessonBlock[] {
  if (grade === null) return blocks;
  const above = (b: LessonBlock) => { const g = b.instance ? gradeOfQuestion(b.instance) : null; return g !== null && g > grade; };
  const kept = blocks.filter((b) => !above(b));
  return kept.some((b) => b.instance) ? kept : blocks;
}
/** grade-order@1: 0 for a question of the learner's grade (or one with no grade), 1 for one from an earlier grade. */
const gradeRankOf = (grade: number | null) => (id: string) => { const g = grade === null ? null : gradeOfQuestion(id.replace(/:(mc|w)$/, "")); return g !== null && g < grade! ? 1 : 0; };
/** grade-order@1: practice for a learner in grade `grade` holds no question from a later grade (level@1: it is reached there). */
const withinGradeOf = (grade: number | null) => (id: string) => { const g = grade === null ? null : gradeOfQuestion(id.replace(/:(mc|w)$/, "")); return g === null || g <= grade!; };

/** Practice after a lesson starts with questions of the same kind as the one it worked through (a family that mixes kinds
 *  gives `teach.caseOf`); the other kinds follow, so practice tests what was just taught. Written answers come before multiple choice
 *  within each group, and questions already solved on the page come last. */
export function alignedPractice(module: Module, ids: string[], grade: number | null = null, strategy?: Strategy): string[] {
  if (strategy) ids = ids.filter(id=>methodCompatibility(module,strategy,id).status === "covered");
  const scope = teachingScopeFor(module);
  const family = scope.family ? FAMILIES.get(scope.family) : undefined;
  const caseOf = family?.teach?.caseOf;
  // the lesson is assembled from the candidate list as given (not from the reordered one), so the order never changes what is taught
  // grade-order@1: for a learner, from the questions within their grade, and only the sections their lesson shows
  if (grade !== null) ids = ids.filter(withinGradeOf(grade));
  const blocks = sectionsForGrade(lessonBlocks(module, ids, grade), grade);
  // a question the lesson has already used (its answer or its common wrong answer is on the page) is not practice: it goes last
  // any question the lesson itself uses (solved, or quoted with its common wrong answer) is not fresh practice
  const shown = new Set(blocks.flatMap((b) => (b.instance ? [exposureKey(b.instance)] : [])));
  const isShown = (id: string) => shown.has(exposureKey(id));
  // the lesson's own worked example (its scope's family) first: a Grade 7/8 lesson also has checked sections for its other families
  const own = (b: (typeof blocks)[number]) => !!b.instance && problemOf(b.instance)?.family === scope.family;
  const taught = blocks.find((b) => b.worked?.verified && own(b)) ?? blocks.find((b) => b.worked?.verified && b.instance) ?? blocks.find((b) => b.instance);
  const tp = caseOf && taught?.instance ? problemOf(taught.instance) : null;
  const kind = tp && tp.family === scope.family ? caseOf!(tp.params) : null;
  const same = (id: string) => { if (kind === null) return false; const q = problemOf(id.replace(/:mc$/, "")); return !!q && q.family === tp!.family && caseOf!(q.params) === kind; };
  // within each group a written answer comes before a multiple-choice one: the first attempt after a worked example is the learner's own
  // grade-order@1: for a learner, questions of their own grade come before those of an earlier grade (after the shown ones' rule)
  const byGrade = gradeRankOf(grade);
  const rank = (id: string) => (isShown(id) ? 40 : 0) + byGrade(id) * 10 + (same(id) ? 0 : 2) + (question(id).type === "choice" ? 1 : 0);
  // grade8-fix-platform: a question the lesson shows (solved, or quoted with its answer) is not served as practice at all while
  // a fresh question of its family is among the candidates; only a family with nothing fresh keeps it, as a last resort
  const famOf = (id: string) => problemOf(id.replace(/:(mc|w)$/, ""))?.family ?? id;
  const freshFamilies = new Set(ids.filter((id) => !isShown(id)).map(famOf));
  const served = ids.filter((id) => !isShown(id) || !freshFamilies.has(famOf(id)));
  return served.map((id, i) => [rank(id), i, id] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
}

/** The teaching page's lesson and its practice queue, from one candidate list (already filtered by the caller's selector):
 *  the sections are built from the candidates in their given order, and practice is the same candidates aligned to what those
 *  sections taught, so reordering practice never changes what is taught. */
export function teachingLesson(module: Module, candidates: string[], grade: number | null = null) {
  // explanation-review@1: a lesson page shows only the concept section and explanations cleared for the current teaching mode (a
  // general lesson: no misconception is claimed about the reader); blocked, unregistered or changed-since-review content is left out
  const req = { competency: module.competency, usage: "lesson" as const };
  const chapter = contentEligibility(module, chapterExplanation(module), req);
  const kept = module.strategies.map((s) => ({ s, e: contentEligibility(module, s, req) })).filter((x) => x.e.eligible);
  const shown = { ...module, chapter: chapter.eligible ? module.chapter : [], strategies: kept.map((x) => x.s) };
  const all = [...(chapter.eligible ? [chapter] : []), ...kept.map((x) => x.e)];
  const contentLabel = all.length && all.every((e) => e.educatorApproved) ? "Approved by an educator for supervised evaluation." : all.length && all.every(e => e.independentlyApproved) ? "All explanations passed independent review." : "Demonstration: these explanations have not been approved by an educator.";
  // grade-order@1: a learner's lesson (grade given) holds no later-grade question, in its sections or its practice
  const inGrade = grade === null ? candidates : candidates.filter(withinGradeOf(grade));
  return { blocks: sectionsForGrade(lessonBlocks(shown, inGrade, grade), grade), practice: alignedPractice(shown, inGrade, grade), candidates: inGrade, contentLabel };
}

/** Platform-wide violation counts (the ratchet baseline): by rule, and by module. */
export function contractReport(modules: Module[]) {
  const byRule: Record<string, number> = {};
  const byModule: Record<string, Partial<Record<Violation, number>>> = {};
  let sections = 0, workedVerified = 0, workedLabelled = 0;
  const exempted: Record<string, number> = {};
  for (const m of modules) {
    for (const b of lessonBlocks(m)) {
      sections++;
      if (b.worked?.verified) workedVerified++;
      if (b.label === ROLE_LABEL["worked-example"]) workedLabelled++;
      for (const e of b.exempt) exempted[e.rule] = (exempted[e.rule] ?? 0) + 1;
      for (const v of b.violations) {
        byRule[v] = (byRule[v] ?? 0) + 1;
        (byModule[m.competency] ??= {})[v] = (byModule[m.competency][v] ?? 0) + 1;
      }
    }
  }
  return { contract: TEACHING_CONTRACT, modules: modules.length, sections, workedVerified, workedLabelled, byRule, exempted, byModule };
}

export const lessonFor = (competency: string) => moduleFor(competency);

/** Teaching eligibility (adaptive-loop repair): whether a module's strategy may be used as an intervention. Eligible only when
 *  every one of its sections was checked against the contract and none has an outstanding violation (a reviewed exemption
 *  is not a violation). This is a machine check: "eligible" never means educator-approved. */
export interface TeachingEligibility { eligible: boolean; checked: boolean; violations: string[]; review: "machine-checked" | "not-checked" }
const eligibilityCache = new Map<string, Map<string, TeachingEligibility>>();
export function teachingEligibility(module: Module, strategy: Strategy): TeachingEligibility {
  let byStrategy = eligibilityCache.get(module.competency);
  if (!byStrategy) eligibilityCache.set(module.competency, (byStrategy = new Map()));
  const key = JSON.stringify([module.pool, module.pools, module.chapter, module.practice, strategy,
    ...(module.competency === "MATH.measurement.money-totals" ? [module.strategies] : [])]);
  const hit = byStrategy.get(key);
  if (hit) return hit;
  // the strategy's own sections, assembled exactly as a lesson assembles them (the module's idea first, then this strategy)
  const scopeProblems = [...strategyScopeProblems(module, strategy), ...moneyTotalsAssessmentProblems(module, strategy)];
  const blocks = lessonBlocks({ ...module, chapter: [], strategies: [strategy] });
  const checked = blocks.length > 0 || scopeProblems.length > 0;
  const violations = [...scopeProblems, ...new Set(blocks.flatMap((b) => b.violations.map((v) => `${b.title}: ${v}`)))];
  const out: TeachingEligibility = { eligible: checked && !violations.length, checked, violations, review: checked ? "machine-checked" : "not-checked" };
  byStrategy.set(key, out);
  return out;
}
