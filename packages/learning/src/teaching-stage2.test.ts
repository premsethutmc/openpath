/**
 * Stage 2 (Grade 10 showcase): semantic alignment of the curated lessons, the showcase scope's remaining violations and
 * exemptions, practice that tests what was taught, and a holdout over mixed-subtype families. Mechanical checks only:
 * they do not establish teaching quality, which needs educator review.
 */
import { describe, expect, test } from "bun:test";
import { modules, needsMarking, question, type Module } from "./content";
import { exposureKey, FAMILIES, pool, problemOf } from "./families";
import { familySteps, checkRepresentation, teachingLesson, EXEMPTIONS, evalArithmetic, falseArithmetic, GRADE8_SCOPE, lessonBlocks, ROLE_LABEL, SHOWCASE } from "./teaching-contract";

import { teachingScopeFor } from "./teaching-presentation";
import { modulePhasePool } from "./library";

const LONG = 300_000;
const CURATED: Record<string, string> = { "MATH.number.euclid-algorithm": "hcf", "MATH.algebra.arithmetic-sequences": "apn", "MATH.geometry.pythagoras": "ahpyth", "MATH.probability.classical": "anbag" };
const nums = (s: string) => (s.replace(/−/g, "-").match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
const mod = (c: string) => modules.find((m) => m.competency === c)!;

describe("curated Grade 10 lessons: every question of the family is taught as itself", () => {
  for (const [competency, fam] of Object.entries(CURATED)) test(`${fam} (${competency})`, () => {
    const def = FAMILIES.get(fam)!;
    const items = pool(fam).items.filter((p) => p.form === "typed");
    expect(items.length).toBeGreaterThan(10);
    for (const p of items) {
      const t = def.teach!.instance!(p.params), answer = Number(p.answer.includes("/") ? eval(p.answer) : p.answer);
      // the solution: every claim holds, the result is the checked answer, the last step states it
      for (const s of t.worked.steps) for (const c of s.claims ?? []) expect(evalArithmetic(c.expr), `${p.id}: ${c.expr}`).toBeCloseTo(c.value, 9);
      expect(t.worked.result, p.id).toBeCloseTo(answer, 9);
      expect(def.validate(p.params, t.worked.result), p.id).toBe(true);
      expect(t.worked.steps.length, p.id).toBeGreaterThan(1);
      // the picture is of this question's own values
      expect(checkRepresentation(t.representation!, p), `${p.id}: ${JSON.stringify(t.representation)}`).toBe(true);
      // the concept quotes only this question's numbers (and numbers its own solution and picture establish)
      const allowed = new Set([...nums(p.prompt), ...nums(p.answer), ...p.params.map(Math.abs), ...t.worked.steps.flatMap((s) => nums(s.expression)), ...nums(JSON.stringify(t.representation)), 0, 1, 2]);
      for (const line of t.concept.text) for (const v of nums(line)) expect(allowed.has(v), `${p.id}: ${v} in "${line}"`).toBe(true);
    }
  }, LONG);

  test("solution shapes differ by concept (no universal template)", () => {
    const shapes = Object.values(CURATED).map((fam) => {
      const p = pool(fam).items[0];
      return FAMILIES.get(fam)!.teach!.instance!(p.params).worked.steps.map((s) => s.expression.replace(/\d+/g, "#")).join(" | ");
    });
    expect(new Set(shapes).size).toBe(shapes.length);
  });

  test("Euclid: the division chain is the algorithm's own steps, ending at the HCF", () => {
    const t = FAMILIES.get("hcf")!.teach!.instance!([22, 72]);
    expect(t.representation).toMatchObject({ kind: "division-chain", rows: [{ dividend: 72, divisor: 22, quotient: 3, remainder: 6 }, { dividend: 22, divisor: 6, quotient: 3, remainder: 4 }, { dividend: 6, divisor: 4, quotient: 1, remainder: 2 }, { dividend: 4, divisor: 2, quotient: 2, remainder: 0 }] });
    expect(t.worked.result).toBe(2);
  });
});

describe("the Grade 10 showcase scope", () => {
  const scope = SHOWCASE.competencies.map(mod).filter(Boolean) as Module[];
  test("scope: 63 lessons; every remaining violation is an unchecked method, labelled Method, never Worked example", () => {
    expect(scope.length).toBe(63);
    for (const m of scope) for (const b of lessonBlocks(m)) {
      for (const v of b.violations) expect(v, `${m.competency} ${b.title}`).toBe("worked-unverified");
      if (b.violations.includes("worked-unverified")) expect(b.label).toBe("Method");
      if (b.label === ROLE_LABEL["worked-example"]) expect(b.worked?.verified).toBe(true);
    }
  }, LONG);

  test("curated lessons have no violations and no exemptions", () => {
    for (const c of SHOWCASE.curated) for (const b of lessonBlocks(mod(c))) {
      expect(b.violations, `${c} ${b.title}`).toEqual([]);
      expect(b.exempt, `${c} ${b.title}`).toEqual([]);
    }
  }, LONG);

  test("every exemption names a section that exists and is flagged, with a reason", () => {
    for (const e of EXEMPTIONS.entries) {
      expect(e.reason.length).toBeGreaterThan(20);
      const b = lessonBlocks(mod(e.competency)).find((x) => x.title === e.title);
      expect(b, `${e.competency} ${e.title}`).toBeDefined();
      expect(b!.exempt.map((x) => x.rule), `${e.competency} ${e.title}`).toContain(e.rule);
    }
  }, LONG);
});

describe("practice tests what was taught", () => {
  const MIXED = ["MATH.algebra.relations", "MATH.geometry.pythagoras", "MATH.probability.classical", "MATH.algebra.quadratic-discriminant", "MATH.algebra.figurate-numbers"];
  for (const c of MIXED) test(c, () => {
    const m = mod(c);
    const scope = teachingScopeFor(m);
    const ids = [...new Set([...modulePhasePool(m, "practice"), ...m.practice, ...m.transfer])].filter((id) => !needsMarking(question(id)) && !!problemOf(id) && scope.accepts(problemOf(id)!));
    const { blocks, practice: ordered } = teachingLesson(m, ids);
    // the lesson's own worked example (its scope's family): a Grade 7/8 lesson also checks the sections of its other families
    const own = (b: (typeof blocks)[number]) => !!b.instance && problemOf(b.instance)?.family === scope.family;
    const taught = blocks.find((b) => b.worked?.verified && own(b)) ?? blocks.find((b) => b.worked?.verified && b.instance) ?? blocks.find((b) => b.instance)!;
    const caseOf = FAMILIES.get(problemOf(taught.instance!)!.family)!.teach!.caseOf!;
    const first = problemOf(ordered[0].replace(/:mc$/, ""))!;
    expect(caseOf(first.params), `${c}: first practice ${ordered[0]}`).toBe(caseOf(problemOf(taught.instance!)!.params));
    const shown = new Set(blocks.flatMap((b) => (b.instance ? [exposureKey(b.instance)] : [])));
    expect(shown.has(exposureKey(ordered[0])), `${c}: practice starts with a question the lesson already used`).toBe(false);
    // grade8-fix-platform: practice is the candidates minus the questions the lesson shows (each family here has fresh ones)
    expect(ordered.some((id) => shown.has(exposureKey(id))), `${c}: practice serves a question the lesson shows`).toBe(false);
    expect([...ordered].sort()).toEqual(ids.filter((id) => !shown.has(exposureKey(id))).sort());
  }, LONG);
});

describe("holdout: mixed-subtype families", () => {
  const HOLDOUT = ["affig", "ahpyth", "anbag"];
  test("questions the lessons never use, every case: taught as their own case", () => {
    const used = new Set(modules.flatMap((m) => [...m.chapter, ...m.strategies.flatMap((s) => s.screens)].flatMap((s) => (s.instance ? [s.instance] : []))));
    for (const fam of HOLDOUT) {
      const def = FAMILIES.get(fam)!, items = pool(fam).items.filter((p) => p.form === "typed" && !used.has(p.id));
      const byCase = new Map<string, typeof items>();
      for (const p of items) byCase.set(def.teach!.caseOf!(p.params), [...(byCase.get(def.teach!.caseOf!(p.params)) ?? []), p]);
      expect(byCase.size, fam).toBeGreaterThan(1);
      const titles = new Set<string>();
      for (const [kind, ps] of byCase) {
        for (const p of ps.slice(0, 40)) {
          const t = def.teach!.instance!(p.params);
          expect(checkRepresentation(t.representation!, p), `${p.id}`).toBe(true);
          expect(def.validate(p.params, t.worked.result), p.id).toBe(true);
        }
        const t0 = def.teach!.instance!(ps[0].params);
        titles.add(`${t0.concept.title}|${t0.representation?.kind}|${t0.worked.steps.length}|${JSON.stringify(t0.representation).match(/"label"/g)?.length ?? 0}`);
        expect(kind.length).toBeGreaterThan(2);
      }
      // the cases are not one template: their concept, picture or solution differ
      expect(titles.size, fam).toBeGreaterThan(1);
    }
  }, LONG);

  test("a mis-pairing across cases is caught: two-colour text on a three-colour bag", () => {
    const m = mod("MATH.probability.classical");
    const alt = FAMILIES.get("anbag")!.teach!.alternatives![0];
    const three = pool("anbag").items.find((p) => p.form === "typed" && p.params[2] > 0)!;
    const two = pool("anbag").items.find((p) => p.form === "typed" && p.params[2] === 0 && p.params[0] !== three.params[0])!;
    const wrong: Module = { ...m, strategies: [{ ...m.strategies[0], guided: three.id, screens: [{ title: "Out of how many?", role: "strategy", instance: three.id, text: alt.textFor!(two.params) }] }] };
    expect(lessonBlocks(wrong).find((b) => b.title === "Out of how many?")!.violations).toContain("text-not-instance");
  }, LONG);
});

describe("showcase readiness: each thing said once, solutions checked to the answer", () => {
  const CURATED6 = ["MATH.number.euclid-algorithm", "MATH.algebra.relations", "MATH.algebra.arithmetic-sequences", "MATH.algebra.quadratic-discriminant", "MATH.geometry.pythagoras", "MATH.probability.classical"];
  const pictureOf = (b: ReturnType<typeof lessonBlocks>[number]) => b.representation?.kind ?? (b.visual as { kind?: string } | null)?.kind ?? (b.widget as { type?: string } | null)?.type;
  for (const c of CURATED6) test(`${c}: no repeated sentence, picture or solution; the worked example follows the concept`, () => {
    const blocks = lessonBlocks(mod(c));
    const lines = blocks.flatMap((b) => b.text).map((t) => t.replace(/“[^”]*”|"[^"]*"/g, "#").replace(/[−-]?\d+/g, "#").trim());
    expect(new Set(lines).size, lines.join(" | ")).toBe(lines.length);
    const pics = blocks.flatMap((b) => (pictureOf(b) ? [pictureOf(b)!.replace(/^triangle$/, "right-triangle")] : []));
    expect(new Set(pics).size, pics.join(",")).toBe(pics.length);
    // the first checked solution is in the concept itself (relations) or the section straight after it
    const w = blocks.findIndex((b) => b.worked?.verified);
    expect(w, c).toBeGreaterThanOrEqual(0);
    expect(blocks.slice(0, w).every((b) => b.role === "concept")).toBe(true);
    // an unchecked solution is never shown beside the checked one
    expect(blocks.filter((b) => b.worked && !b.worked.verified)).toEqual([]);
    for (const b of blocks) if (b.label === ROLE_LABEL["worked-example"]) expect(b.worked?.verified).toBe(true);
  }, LONG);

  test("Euclid: the explanation is said once and the division table is drawn once, on the worked example", () => {
    const blocks = lessonBlocks(mod("MATH.number.euclid-algorithm"));
    expect(blocks.filter((b) => b.representation?.kind === "division-chain").map((b) => b.role)).toEqual(["worked-example"]);
    expect(blocks.flatMap((b) => b.text).filter((t) => t.startsWith("So the HCF does not change")).length).toBe(1);
  }, LONG);

  test("composite answers: a solution counts as complete only when its steps produce the answer", () => {
    const at = (c: string) => lessonBlocks(mod(c)).find((b) => b.title === "The method")!;
    // option, set, tuple, matrix, exact value: produced by the steps
    for (const c of ["MATH.algebra.quadratic-graphs", "MATH.algebra.sets", "MATH.algebra.linear-systems", "MATH.algebra.matrices", "MATH.trigonometry.ratios", "MATH.algebra.rational-expressions"]) expect(at(c).worked?.verified, c).toBe(true);
    // grade7-teaching@1: the prime factorisation now ends with a step that lists the primes (the answer), so it is a checked worked example
    expect(at("MATH.number.prime-factorisation").worked?.verified).toBe(true);
    // grade7-lessons@1: the factorisation now ends with a step that states the answer, so it is a checked worked example
    expect(at("MATH.algebra.factorisation").worked?.verified).toBe(true);
    // the square root's last step multiplies back
    for (const c of ["MATH.algebra.polynomial-square-root"]) {
      expect(at(c).label, c).toBe("Method");
      expect(at(c).violations, c).toEqual(["worked-unverified"]);
    }
    // explanations are the family's justifications, never a trace of the solver
    for (const b of lessonBlocks(mod("MATH.algebra.linear-systems"))) for (const s of b.worked?.steps ?? []) expect(s.explanation).not.toMatch(/→|: .* and /);
  }, LONG);

  test("sectors: 'fractions of a circle' is paired only with a plain sector, in its own angle and radius", () => {
    const b = lessonBlocks(mod("MATH.measurement.sectors")).find((x) => x.title === "Think in fractions of a circle")!;
    const p = problemOf(b.instance!)!;
    expect(p.params[0]).toBe(3);
    expect(b.violations).toEqual([]);
    expect(b.exempt).toEqual([]);
    expect(b.text.join(" ")).toContain(`${[60, 72, 90, 105, 115, 120, 135, 150][p.params[3]]}°`);
  }, LONG);
});

describe("grade8-fix-platform: lesson sections", () => {
  test("the claim check knows true from false arithmetic", () => {
    for (const l of ["x × 3 = 3.", "5.84 × 5 = 584000.", "4 × 3 = 4, 3.", "The middle root is 54 ÷ 2 = −1"]) expect(falseArithmetic(l), l).toBe(true);
    for (const l of ["x × 3 = 3x", "2 × 5x × 2 = 20x.", "Term 16 = 12 + 15 × 5 = 12 + 75 = 87", "So 25 ÷ 6 = 4 remainder 1", "6,000 × 70 = 4,20,000", "16 ÷ 2 : 6 ÷ 2 = 8:3"]) expect(falseArithmetic(l), l).toBe(false);
  });
  test("no step note, working line or text of a lesson states false arithmetic (every module)", () => {
    const bad: string[] = [];
    for (const m of modules) for (const b of lessonBlocks(m)) {
      const lines = [...b.text, ...(b.lines ?? []), ...(b.worked?.steps.flatMap((s) => [s.expression, s.explanation]) ?? [])];
      for (const l of lines) if (l && falseArithmetic(l)) bad.push(`${m.competency}: ${l}`);
    }
    // the one left is a family's own step sentence (fam/b16.ts, middle root), for the content fix
    expect(bad.filter((x) => !x.startsWith("MATH.algebra.polynomial-equation-solving:"))).toEqual([]);
  }, LONG);
  test("a Grade 8 section without a solution of its own keeps its written working", () => {
    for (const c of GRADE8_SCOPE.competencies) {
      const m = modules.find((x) => x.competency === c);
      if (!m) continue;
      const screens = [...m.chapter, ...m.strategies.flatMap((s) => s.screens)];
      for (const b of lessonBlocks(m)) {
        const sc = screens.find((s) => s.title === b.title);
        // (a concept or worked-example section whose solution repeats an earlier one of the same kind is left out on purpose)
        if (!b.worked && sc?.math?.length && (b.role === "strategy" || b.role === "misconception")) expect(b.lines?.length ?? 0, `${c}: ${b.title}`).toBeGreaterThan(0);
      }
    }
  }, LONG);
});

/** The worked example with its stored answer and/or its final step's value replaced. */
const splitVerified = (id: string, change: { answer?: unknown; final?: unknown }) => {
  const problem = problemOf(id)!;
  const steps = "final" in change ? problem.steps.map((step, i) => (i === problem.steps.length - 1 ? { ...step, value: change.final } : step)) : problem.steps;
  return familySteps({ ...problem, ...("answer" in change ? { answer: change.answer } : {}), steps } as never)?.worked.verified;
};
const SPLIT = "gen:auqsplit:1,-1,2,-3"; // (x − 1)(2x − 3) = 0: roots 1 and 3/2

test("split-middle-term worked examples verify exactly two distinct signed rational roots", () => {
  const problem = problemOf(SPLIT)!;
  expect(problem.answer).toBe("1,3/2");
  expect(familySteps(problem)?.worked.verified).toBe(true);
  expect(familySteps(problemOf("gen:auqsplit:2,1,2,3")!)?.worked.verified).toBe(true);
  // Give the worked step the same bad answer, so matching its text alone cannot pass.
  for (const answer of ["1", "1,3,2", "1,3/0", "1,3/", "roots: 1,3/2", "1,3/2x", "1,,3/2", "1,1/1", "1,2", "1,15000000001/10000000000"]) {
    expect(splitVerified(SPLIT, { answer, final: answer }), answer).toBe(false);
  }
});

test("split roots: the same pair in either order and in any equal fraction is accepted", () => {
  for (const final of ["1, 3/2", "3/2, 1", "3/2,1", "2/2, 6/4", "6/4,2/2", "+1,+3/2", "01,3/2", " 1 ,\t3/2 "]) {
    expect(splitVerified(SPLIT, { final }), `final ${final}`).toBe(true);
    expect(splitVerified(SPLIT, { answer: final }), `stored ${final}`).toBe(true);
    expect(splitVerified(SPLIT, { answer: final, final }), `both ${final}`).toBe(true);
  }
  // negative roots, with either minus sign: (2x + 1)(2x + 3) = 0
  for (const final of ["−3/2, −1/2", "-1/2,-3/2", "-2/4, −6/4"]) expect(splitVerified("gen:auqsplit:2,1,2,3", { final }), final).toBe(true);
});

test("split roots: a stored answer and a final step that differ fail whichever side is wrong", () => {
  // each bad value on one side only, the other side left correct: the comparison must not pass in either direction
  const bad = ["1", "3/2", "1,1", "3/2,3/2", "1,2/2", "3/2,6/4", "2/2,1", "1,2", "1,-3/2", "-1,3/2", "1,2/3", "1,3/2,1", "1,3/2,3/2", "", ","];
  for (const value of bad) {
    expect(splitVerified(SPLIT, { answer: value }), `stored ${JSON.stringify(value)}`).toBe(false);
    expect(splitVerified(SPLIT, { final: value }), `final ${JSON.stringify(value)}`).toBe(false);
  }
  // two different repeated roots, one on each side: every root of each is a root of the equation, but neither is the pair
  expect(splitVerified(SPLIT, { answer: "1,1", final: "3/2,3/2" })).toBe(false);
  expect(splitVerified(SPLIT, { answer: "3/2,3/2", final: "1,1" })).toBe(false);
});

test("split roots: malformed input is refused on either side", () => {
  const malformed: unknown[] = [
    "1;3/2", "1 3/2", "1,3/2,", ",1,3/2", "1,3/-2", "1,3//2", "1,3/2/1", "1,1.5", "1.0,3/2", "1,1 1/2", "x=1,x=3/2", "1,3⁄2", "1,３/2",
    "1e0,3/2", "0x1,3/2", "1,--3/2", "1,+-3/2", "1,3/+2", "1,3/2\n,", "(1,3/2)", "1,3/2;drop", "NaN,3/2", "Infinity,1", "1,3/0", "1/0,3/2",
    1.5, [1, 1.5], ["1", "3/2"], null, undefined, {}, true,
  ];
  for (const value of malformed) {
    expect(splitVerified(SPLIT, { final: value }), `final ${JSON.stringify(value)}`).toBe(false);
    expect(splitVerified(SPLIT, { answer: value }), `stored ${JSON.stringify(value)}`).toBe(false);
  }
});

test("split roots: values that only equal a root as floating-point numbers are refused", () => {
  const collisions = [
    "1,13510798882111489/9007199254740992", // 3/2 + 2⁻⁵³: the double nearest to it is exactly 1.5
    "9007199254740993/9007199254740992,3/2", // 1 + 2⁻⁵³: rounds to exactly 1
    "1,3000000000000000000001/2000000000000000000000",
    "1,15000000001/10000000000",
    "1,1500000000000000001/1000000000000000000",
    "10000000000000000000000000000001/10000000000000000000000000000000,3/2",
    "1,9007199254740993/9007199254740992", // a repeated root to a float: 1 and 1 + 2⁻⁵³
  ];
  for (const value of collisions) {
    expect(splitVerified(SPLIT, { answer: value, final: value }), `both ${value}`).toBe(false);
    expect(splitVerified(SPLIT, { answer: value }), `stored ${value}`).toBe(false);
    expect(splitVerified(SPLIT, { final: value }), `final ${value}`).toBe(false);
  }
  // exact equals of enormous size are still the same numbers
  expect(splitVerified(SPLIT, { final: "9007199254740993/9007199254740993,27021597764222979/18014398509481986" })).toBe(true);
});
