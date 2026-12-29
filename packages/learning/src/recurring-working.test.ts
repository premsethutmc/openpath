/**
 * recurring-working@1: the three recurring-decimal lessons of MATH.number.real-numbers (worked_steps, nines,
 * spot_the_mistake) show every step, checked exactly, through the real assembly (library → module → lessonBlocks with
 * withoutRepetition) and the screens the recovery lesson renders. Every negative control below breaks one thing and must fail.
 * Fixtures are worked out independently here with plain integer arithmetic, not with recurring-working.ts.
 */
import { describe, expect, test } from "bun:test";
import { moduleFor, question, type Module, type Screen, type Strategy } from "./content";
import { problemOf, show } from "./families";
import { lessonBlocks, teachingEligibility, withoutRepetition, workingProblems } from "./teaching-contract";
import { checkWorking, lessonWorking, stepLine, type WorkingScreen } from "./recurring-working";
import { answerFeedback } from "./answer-feedback";
import { contentEligibility, contentHash, explanationId, explanationRegistry, verifiedAuthorship, type ExplanationRegistry } from "./explanation-review";

const RN = "MATH.number.real-numbers";
const m = moduleFor(RN)!;
const strategy = (id: string) => m.strategies.find((s) => s.id === id)!;
const LESSONS = ["worked_steps", "nines", "spot_the_mistake"] as const;
const shownLines = (s: Strategy) => s.screens.filter((sc) => sc.working).map((sc) => sc.math!.slice(1));
const paramsOf = (id: string) => problemOf(id.replace(/:(mc|w)$/, ""))!.params;
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** The answer a diagnosed mistake predicts for a check question, as the options show it, when the options contain it. */
const emitted = (qid: string, bug: string, options: string[]) => { const b = problemOf(qid.replace(/:mc$/, ""))!.bugs.find((x) => x.id === bug); return !!b && b.predict !== null && options.includes(show(b.predict as number)); };

// independently: n.abab… = (100·(100n + ab) − … ) → 99x = (100n + ab) − n
const fraction = (n: number, ab: number) => { const top = 100 * n + ab - n, g = gcd(top, 99); return `${top / g}/${99 / g}`; };

describe("the three lessons as assembled", () => {
  test("each is built from the family's checked working, on fresh questions", () => {
    for (const id of LESSONS) {
      const s = strategy(id);
      expect(s.screens.length).toBe(2);
      expect(s.screens.every((sc) => sc.working?.lesson === id && sc.instance === s.screens[0].instance)).toBe(true);
      const ex = s.screens[0].instance!;
      // practice and check are other questions of the same family and kind (a two-digit block), never the example
      for (const q of [s.guided, s.check]) {
        expect(q.replace(/:mc$/, "")).not.toBe(ex);
        expect(problemOf(q.replace(/:mc$/, ""))!.family).toBe("amrec");
        expect(paramsOf(q)[0]).toBe(1);
      }
      expect(workingProblems(s.screens[0], s, problemOf(ex)!)).toEqual([]);
      expect(teachingEligibility(m, s).eligible).toBe(true);
    }
  });

  test("worked_steps: x = 2.474747…, 100x, aligned subtraction, 99x = 245, lowest terms, why not 10, a reducible contrast", () => {
    const [a, b] = shownLines(strategy("worked_steps"));
    expect(a).toEqual(["Let x = 2.474747…", "100x = 247.474747…", "100x − x = 247.474747… − 2.474747…", "99x = 247 − 2 = 245", "x = 245/99", "245 = 5 × 7 × 7 and 99 = 3 × 3 × 11 share no factor, so 245/99 is in lowest terms"]);
    expect(fraction(2, 47)).toBe("245/99");
    expect(b[0]).toBe("10x = 24.747474…: its tail 0.747474… is not the tail 0.474747… of x, so 10x − x = 22.272727… still goes on for ever");
    // 24.747474… − 2.474747… = 22.272727…: (2450/99 − 245/99) = 2205/99 = 22 + 27/99
    expect(2450 - 245).toBe(22 * 99 + 27);
    expect(b.at(-1)).toMatch(/share the factor 3/);
    const contrast = b.find((l) => l.startsWith("Let y = "))!;
    expect(["2.363636…", "2.323232…"].some((d) => contrast.includes(d))).toBe(false); // never the lesson's own practice or check
  });

  test("nines: 237 from 100x − x, 0.393939… = 39/99 by the same method, then 2 + 39/99 = 237/99; why not 100; whole number kept", () => {
    const [a, b] = shownLines(strategy("nines"));
    expect(a).toEqual(["Let x = 2.393939…", "100x = 239.393939…", "100x − x = 239.393939… − 2.393939…", "99x = 239 − 2 = 237", "x = 237/99 = 79/33"]);
    expect(fraction(2, 39)).toBe("79/33");
    expect(b).toContain("100y − y = 39.393939… − 0.393939…");
    expect(b).toContain("y = 39/99");
    expect(b).toContain("2 + 39/99 = 198/99 + 39/99 = (198 + 39)/99 = 237/99");
    expect(b.some((l) => l.startsWith("39/100 = 0.39 stops"))).toBe(true);
    expect(b.some((l) => l.includes("the whole number 2 must be added"))).toBe(true);
  });

  test("spot_the_mistake: 2.46 = 123/50 only for the decimal that stops; 46/99 derived; 2 + 46/99 = 244/99; the recurring number is larger", () => {
    const s = strategy("spot_the_mistake");
    const [a, b] = shownLines(s);
    expect(a).toEqual(["2.46 = 246/100 = 123/50, but that is the decimal that stops at 2.46"]);
    expect(b).toContain("y = 46/99");
    expect(b).toContain("2 + 46/99 = 198/99 + 46/99 = (198 + 46)/99 = 244/99");
    expect(fraction(2, 46)).toBe("244/99");
    // 244/99 − 123/50 = (12200 − 12177)/4950 = 23/4950 > 0
    expect(b.at(-1)).toBe("244/99 − 123/50 = 12200/4950 − 12177/4950 = (12200 − 12177)/4950 = 23/4950, which is more than 0: 2.464646… is larger than 2.46 by 0.00464646…");
    expect(244 * 50 - 123 * 99).toBe(23); // 4950 = 99 × 50
    expect(s.screens[0].text).toContain("The decimal was cut off after two digits. A repeating block of two digits goes over 99, not 100.");
  });

  test("the rendered lesson (lessonBlocks, with repetition removed) keeps every checked step of every screen", () => {
    for (const grade of [null, 9, 10]) {
      const blocks = lessonBlocks(m, [], grade);
      for (const id of LESSONS) for (const sc of strategy(id).screens) {
        const b = blocks.find((x) => x.title === sc.title && x.instance === sc.instance);
        if (!b) { expect(grade).not.toBeNull(); continue; } // a learner's grade may leave a section out; it is never cut short
        expect(b.violations).toEqual([]);
        expect(b.worked?.verified).toBe(true);
        expect(b.worked?.source).toBe("working");
        expect(b.worked!.steps.map((x) => x.expression)).toEqual(sc.math!.slice(1));
        expect(b.worked!.steps.every((x) => x.explanation.trim().length > 0)).toBe(true);
      }
    }
  });

  test("the recovery screens give each line its reason (one per line after the question)", () => {
    for (const id of LESSONS) for (const sc of strategy(id).screens) {
      expect(sc.why!.length).toBe(sc.math!.length - 1);
      expect(sc.math![0]).toBe(question(sc.instance!).prompt);
    }
  });

  test("leading zeros keep the block width (2.050505… is the block 05)", () => {
    const w = lessonWorking([1, 2, 5], "worked_steps")!;
    expect(w[0].steps.map(stepLine).slice(0, 5)).toEqual(["Let x = 2.050505…", "100x = 205.050505…", "100x − x = 205.050505… − 2.050505…", "99x = 205 − 2 = 203", "x = 203/99"]);
    expect(checkWorking([1, 2, 5], "203/99", "worked_steps", w)).toEqual([]);
  });

  test("other kinds of recurring decimal keep the template (no partial working is invented)", () => {
    expect(lessonWorking([0, 2, 3], "nines")).toBeNull();
    expect(lessonWorking([2, 1, 6], "worked_steps")).toBeNull();
  });
});

describe("working belongs to the strategy being taught", () => {
  for (const expected of LESSONS) for (const supplied of LESSONS) {
    if (expected === supplied) continue;
    test(`${expected} cannot borrow ${supplied}'s complete worked screens`, () => {
      const source = strategy(supplied);
      const swapped = { ...strategy(expected), screens: source.screens };
      const screen = swapped.screens[0];
      expect(workingProblems(screen, swapped, problemOf(screen.instance!)!).join(" ")).toContain(`expected ${expected}, found ${supplied}`);
      const eligibility = teachingEligibility({ ...m, strategies: [swapped] }, swapped);
      expect(eligibility.eligible).toBe(false);
      const blocks = lessonBlocks({ ...m, strategies: [swapped] }, [], 10);
      const shown = blocks.find((b) => b.title === screen.title);
      expect(shown?.violations).toContain("working-unchecked");
      expect(shown?.worked).toBeNull();
    });
  }

  test("a second screen cannot declare a different strategy", () => {
    const own = strategy("nines");
    const [first, second] = own.screens;
    const swapped = { ...own, screens: [first, { ...second, working: { ...second.working!, lesson: "worked_steps" } }] };
    expect(workingProblems(first, swapped, problemOf(first.instance!)!).join(" ")).toContain("expected nines, found worked_steps");
  });
});

describe("assessment: emitted options and feedback", () => {
  test("the misconception check offers the cut-off answer, and choosing it gives the over-99 explanation", () => {
    for (const id of ["spot_the_mistake", "nines"] as const) {
      const q = question(strategy(id).check);
      const [, n, ab] = paramsOf(strategy(id).check);
      const cut = `${n}.${String(ab).padStart(2, "0")}`.replace(/0$/, "");
      const at = q.options!.indexOf(cut);
      expect(at).toBeGreaterThanOrEqual(0);
      expect(emitted(strategy(id).check, "over-hundred", q.options!)).toBe(true);
      const fb = answerFeedback(q, "ABCD"[at]);
      expect(fb?.principle).toContain("goes over 99, not 100");
      expect(q.options!["ABCD".indexOf(q.answer)]).toBe(fraction(n, ab).replace(/^(\d+)\/1$/, "$1"));
    }
  });
});

describe("negative controls: each must fail", () => {
  const P = [1, 2, 47], A = "245/99";
  const base = () => lessonWorking(P, "worked_steps", [[1, 2, 36], [1, 2, 32]])!;
  const drop = (w: WorkingScreen[], kind: string) => w.map((s) => ({ ...s, steps: s.steps.filter((x) => x.kind !== kind) }));
  const fails = (problems: string[], pattern: RegExp) => { expect(problems.length).toBeGreaterThan(0); expect(problems.some((x) => pattern.test(x))).toBe(true); };

  test("baseline passes", () => expect(checkWorking(P, A, "worked_steps", base(), base().map((s) => s.steps.map(stepLine)))).toEqual([]));
  test("the definition of x is deleted", () => fails(checkWorking(P, A, "worked_steps", drop(base(), "let")), /missing step: let/));
  test("the scaled equation is deleted", () => fails(checkWorking(P, A, "worked_steps", drop(base(), "scale")), /missing step: scale/));
  test("the multiplier is wrong (10 for a two-digit block)", () => {
    const w = base(); w[0].steps[1] = { kind: "scale", v: "x", by: 1, of: w[0].steps[1].of };
    fails(checkWorking(P, A, "worked_steps", w), /multiplier 10 does not move a whole block/);
  });
  test("the recurring tails differ (10x − x)", () => {
    const w = base(); w[0].steps[2] = { kind: "subtract", v: "x", hi: 1, lo: 0, of: w[0].steps[2].of };
    fails(checkWorking(P, A, "worked_steps", w), /tails .* differ/);
  });
  test("the subtraction is wrong on screen", () => {
    const shown = base().map((s) => s.steps.map(stepLine)); shown[0][3] = "99x = 247 − 2 = 244";
    fails(checkWorking(P, A, "worked_steps", base(), shown), /step 4 \(collect\) is not shown as checked/);
  });
  test("the simplification is wrong on screen", () => {
    const shown = base().map((s) => s.steps.map(stepLine)); shown[0][4] = "x = 245/99 = 49/20";
    fails(checkWorking(P, A, "worked_steps", base(), shown), /step 5 \(divide\) is not shown as checked/);
  });
  test("the whole-number conversion is omitted", () => {
    const w = lessonWorking([1, 2, 46], "spot_the_mistake")!;
    fails(checkWorking([1, 2, 46], "244/99", "spot_the_mistake", drop(w, "join")), /missing step: join/);
    fails(checkWorking([1, 2, 39], "79/33", "nines", drop(lessonWorking([1, 2, 39], "nines")!, "whole-needed")), /missing step: whole-needed/);
  });
  // the same step left out of both the working and the screen (Codex review, 57e1dc0): each worked decimal must be worked in full
  const omit = (p: number[], lesson: "worked_steps" | "nines" | "spot_the_mistake", kind: string) => {
    let gone = false;
    const w = lessonWorking(p, lesson, [[1, 2, 36], [1, 2, 32]])!.map((sc) => ({ ...sc, steps: sc.steps.filter((x) => (!gone && x.kind === kind && "v" in x && x.v === "y" ? ((gone = true), false) : true)) }));
    expect(gone).toBe(true);
    return checkWorking(p, fraction(p[1], p[2]), lesson, w, w.map((sc) => sc.steps.map(stepLine)));
  };
  test("the contrast's scaled equation (100y = 203.030303…) left out of working and screen", () => fails(omit(P, "worked_steps", "scale"), /y = 2\.\(03\) is not worked in full: no scale/));
  test("y = 39/99 left out of working and screen", () => fails(omit([1, 2, 39], "nines", "divide"), /y = 0\.\(39\) is not worked in full: no divide/));
  test("y = 46/99 left out of working and screen", () => fails(omit([1, 2, 46], "spot_the_mistake", "divide"), /y = 0\.\(46\) is not worked in full: no divide/));
  // Codex review 6e3c8bc: 10000y − y after only 100y was written, continued as 99y
  for (const [p, lesson, v, at] of [[P, "worked_steps", "x", 0], [P, "worked_steps", "y", 1], [[1, 2, 39], "nines", "x", 0], [[1, 2, 39], "nines", "y", 1], [[1, 2, 46], "spot_the_mistake", "y", 1]] as const) {
    test(`${lesson}: ${v} subtracted as 10000${v} − ${v} after 100${v} fails`, () => {
      const w = lessonWorking([...p], lesson, [[1, 2, 36], [1, 2, 32]])!;
      w[at].steps = w[at].steps.map((x) => (x.kind === "subtract" && x.v === v ? { ...x, hi: 4 } : x));
      fails(checkWorking([...p], fraction(p[1], p[2]), lesson, w), /uses 10000. − ., not 100. − ./);
      fails(checkWorking([...p], fraction(p[1], p[2]), lesson, w), /not worked in full: no subtract/);
    });
  }
  // Codex review 2bb428e: a true-looking line about another decimal inserted under y, in working and screen alike
  for (const [p, lesson, at] of [[P, "worked_steps", 1], [[1, 2, 39], "nines", 1], [[1, 2, 46], "spot_the_mistake", 1]] as const) {
    test(`${lesson}: an extra subtraction for y about another decimal fails`, () => {
      const w = lessonWorking([...p], lesson, [[1, 2, 36], [1, 2, 32]])!;
      const i = w[at].steps.findIndex((x) => x.kind === "subtract" && "v" in x && x.v === "y");
      const other = { whole: 2, pre: "", block: "47" === w[at].steps[i].of.block ? "39" : "47" };
      w[at].steps.splice(i, 0, { ...(w[at].steps[i] as Extract<typeof w[number]["steps"][number], { kind: "subtract" }>), of: other });
      const shown = w.map((sc) => sc.steps.map(stepLine));
      fails(checkWorking([...p], fraction(p[1], p[2]), lesson, w, shown), /says y is 2\.\(\d\d\), but y = /);
    });
    test(`${lesson}: a repeated subtraction for y fails`, () => {
      const w = lessonWorking([...p], lesson, [[1, 2, 36], [1, 2, 32]])!;
      const i = w[at].steps.findIndex((x) => x.kind === "subtract" && "v" in x && x.v === "y");
      w[at].steps.splice(i, 0, w[at].steps[i]);
      fails(checkWorking([...p], fraction(p[1], p[2]), lesson, w, w.map((sc) => sc.steps.map(stepLine))), /repeats an earlier step for y/);
    });
  }
  // Codex review 4e0d646: structural edits made to the generator and the screen together; the independent specification
  // (recurring-working-spec.ts) must refuse each
  const both = (p: readonly number[], lesson: "worked_steps" | "nines" | "spot_the_mistake", edit: (w: WorkingScreen[]) => void) => {
    const w = lessonWorking([...p], lesson, [[1, 2, 36], [1, 2, 32]])!;
    edit(w);
    return checkWorking([...p], fraction(p[1], p[2]), lesson, w, w.map((sc) => sc.steps.map(stepLine)), [[1, 2, 36], [1, 2, 32]]);
  };
  test("step by step: the whole y contrast deleted, only the 10x misalignment left", () =>
    fails(both(P, "worked_steps", (w) => { w[1].steps = w[1].steps.filter((x) => x.kind === "misalign"); }), /spec: screen 2 has 1 steps, expected 7/));
  test("99 rule: the whole y proof deleted, the fraction addition and warnings kept", () =>
    fails(both([1, 2, 39], "nines", (w) => { w[1].steps = w[1].steps.filter((x) => !("v" in x && x.v === "y")); }), /spec: screen 2 has 3 steps, expected 8/));
  test("spot the mistake: the addition moved before the y proof", () =>
    fails(both([1, 2, 46], "spot_the_mistake", (w) => { const j = w[1].steps.findIndex((x) => x.kind === "join"); const [join] = w[1].steps.splice(j, 1); w[1].steps.unshift(join); }), /spec: screen 2 step 1: kind is join, expected let/));
  test("spot the mistake: the truncation of 0.46 while the wrong answer stays 2.46", () =>
    fails(both([1, 2, 46], "spot_the_mistake", (w) => { w[0].steps[0] = { ...w[0].steps[0], of: { whole: 0, pre: "", block: "46" } }; }), /spec: screen 1 step 1: about 0\.\(46\), expected 2\.\(46\)/));
  for (const [p, lesson] of [[P, "worked_steps"], [[1, 2, 39], "nines"], [[1, 2, 46], "spot_the_mistake"]] as const) {
    test(`${lesson}: y replaced with 2y (false coefficients such as 1002y)`, () =>
      fails(both(p, lesson, (w) => { for (const sc of w) sc.steps = sc.steps.map((x) => ("v" in x && x.v === "y" ? { ...x, v: "2y" } : x)); }), /spec: screen 2 step \d+: v is 2y, expected y/));
  }
  test("a contrast that does not simplify, or is the lesson's own check, fails", () => {
    fails(both(P, "worked_steps", (w) => { w[1].steps = w[1].steps.map((x) => (x.kind !== "misalign" ? { ...x, of: { whole: 2, pre: "", block: "01" } } : x)); }), /not a reducible contrast/);
    fails(both(P, "worked_steps", (w) => { w[1].steps = w[1].steps.map((x) => (x.kind !== "misalign" ? { ...x, of: { whole: 2, pre: "", block: "36" } } : x)); }), /not a reducible contrast/);
  });
  test("a step on a letter before it is defined fails", () => {
    const w = base(); w[0].steps = [w[0].steps[1], ...w[0].steps];
    fails(checkWorking(P, A, "worked_steps", w), /uses x before x is defined/);
  });
  test("nines names the multiplier for this block width", () => expect(strategy("nines").screens[0].text[0]).toContain("the repeating block has 2 digits, so multiply by 100"));

  test("only the final answer is shown", () => {
    const w = base().map((s) => ({ ...s, steps: s.steps.filter((x) => x.kind === "divide") }));
    const p = checkWorking(P, A, "worked_steps", w);
    for (const k of ["let", "scale", "subtract", "collect", "lowest", "misalign"]) expect(p).toContain(`missing step: ${k}`);
  });
  test("the answer is not the decimal's (a stale or wrong key)", () => fails(checkWorking(P, "79/33", "worked_steps", base()), /not the checked answer/));

  // through the assembled module
  const withScreens = (id: string, edit: (s: Screen[]) => Screen[], other: Partial<Strategy> = {}): { mod: Module; s: Strategy } => {
    const s: Strategy = { ...strategy(id), ...other, screens: edit(strategy(id).screens.map((x) => ({ ...x, math: [...x.math!], why: [...x.why!] }))) };
    return { mod: { ...m, strategies: m.strategies.map((x) => (x.id === id ? s : x)) }, s };
  };
  const blockOf = (mod: Module, title: string) => lessonBlocks(mod, []).find((b) => b.title === title)!;

  test("generated provenance (textFrom: instance) does not bypass the mathematical check", () => {
    const { mod } = withScreens("nines", (sc) => { sc[0].textFrom = "instance"; sc[0].math![4] = "99x = 239 − 2 = 235"; return sc; });
    const b = blockOf(mod, "Multiply and subtract");
    expect(b.violations).toContain("working-unchecked");
    expect(b.worked).toBeNull();
    expect(teachingEligibility(mod, mod.strategies.find((s) => s.id === "nines")!).eligible).toBe(false);
  });
  test("step metadata without visible mathematics (blank lines) fails", () => {
    const { mod } = withScreens("worked_steps", (sc) => { sc[0].math = [sc[0].math![0], ...sc[0].math!.slice(1).map(() => "")]; return sc; });
    expect(blockOf(mod, "Every step").violations).toContain("working-unchecked");
  });
  test("a step without its reason fails", () => {
    const { mod } = withScreens("worked_steps", (sc) => { sc[0].why![2] = " "; return sc; });
    expect(blockOf(mod, "Every step").violations).toContain("working-unchecked");
  });
  test("a screen about another question (picture or working of another instance) fails", () => {
    const { mod } = withScreens("spot_the_mistake", (sc) => { sc[1].instance = "gen:amrec:1,2,47"; return sc; });
    expect(blockOf(mod, "The right working").violations).toContain("working-unchecked");
  });
  test("a screen of the working removed fails", () => {
    const { mod, s } = withScreens("spot_the_mistake", (sc) => [sc[1]]);
    expect(workingProblems(s.screens[0], s, problemOf(s.screens[0].instance!)!).length).toBeGreaterThan(0);
    expect(blockOf(mod, "The right working").violations).toContain("working-unchecked");
  });
  test("the example reused as the unaided check fails", () => {
    const { mod, s } = withScreens("worked_steps", (sc) => sc, { check: "gen:amrec:1,2,47" });
    expect(workingProblems(s.screens[0], s, problemOf("gen:amrec:1,2,47")!)).toContain("the check is the lesson's own example");
    expect(blockOf(mod, "Every step").violations).toContain("working-unchecked");
  });
  test("a contrast example is never the lesson's practice or check question", () => {
    const near = (avoid: number[][]) => lessonWorking(P, "worked_steps", avoid)![1].steps.find((x) => x.kind === "let")!.of.block;
    const first = near([]);
    expect(near([[1, 2, Number(first)]])).not.toBe(first);
  });
  test("deduplication: a checked working is never cut, while the same rule does cut other solutions", () => {
    const blocks = lessonBlocks(m, []);
    const a = blocks.find((b) => b.title === "Every step")!, b = blocks.find((x) => x.title === "Why 100, and not 10")!;
    // a longer screen of the same example placed first: as ordinary solutions the shorter one would be cut ...
    const asSolutions = withoutRepetition([b, a].map((x) => ({ ...x, worked: { ...x.worked!, source: "family-steps" as const } })));
    expect(asSolutions[1].worked).toBeNull();
    // ... as a checked working both keep every step
    const kept = withoutRepetition([b, a]);
    expect(kept[1].worked!.steps.length).toBe(a.worked!.steps.length);
    expect(kept[0].worked!.steps.length).toBe(b.worked!.steps.length);
  });
  test("a misconception distractor missing from the emitted options is caught", () => {
    const id = strategy("spot_the_mistake").check, q = question(id);
    expect(emitted(id, "over-hundred", q.options!)).toBe(true);
    expect(emitted(id, "over-hundred", q.options!.map((o) => (o === "2.41" ? "13/5" : o)))).toBe(false);
  });
});

describe("review integrity", () => {
  const reg = explanationRegistry();
  const decided = (id: string) => reg.entries.find((e) => e.id === explanationId(RN, id))!.revisions.filter((r) => r.status === "revision_required" && r.provenance.source === "independent-ai");
  test("the #598 rejections and later review decisions are kept, and no current revision is approved", () => {
    for (const id of LESSONS) {
      const rec = reg.entries.find((e) => e.id === explanationId(RN, id))!;
      const rejected = decided(id);
      expect(rejected.some((r) => r.reviewerSession === "session_014AeEbVRVZgCgbF2T69b8Lv")).toBe(true); // #598
      expect(rejected.some((r) => r.reviewer === "Codex")).toBe(true); // review of 57e1dc0
      const cur = rec.revisions.find((r) => r.contentHash === contentHash(RN, strategy(id)))!;
      // a new revision waits for review; one whose screens did not change keeps the decision recorded on them
      expect(["pending_review", "revision_required"]).toContain(cur.status);
      if (cur.status === "pending_review") expect(rejected.map((r) => r.contentHash)).toContain(cur.supersedes!);
      expect(contentEligibility(m, strategy(id), { competency: RN, usage: "lesson" }).independentlyApproved).toBe(false);
    }
  });
  test("a rejected or stale revision marked approved does not approve the new content", () => {
    const fake: ExplanationRegistry = JSON.parse(JSON.stringify(reg));
    for (const id of LESSONS) {
      // every revision before the current one marked approved: the current screens are still not approved
      const rec = fake.entries.find((e) => e.id === explanationId(RN, id))!;
      const hash = contentHash(RN, strategy(id));
      for (const r of rec.revisions) if (r.contentHash !== hash) r.status = "approved";
      const e = contentEligibility(m, strategy(id), { competency: RN, usage: "lesson" }, fake);
      expect(e.independentlyApproved).toBe(false);
    }
  });
  test("a contributing session cannot be the independent reviewer", () => {
    const rec = reg.entries.find((e) => e.id === explanationId(RN, "nines"))!;
    const rev = rec.revisions.find((r) => r.status === "revision_required" && r.contributors?.sessions.length)!;
    const contributor = rev.contributors!.sessions[0];
    const asContributor = verifiedAuthorship(rec.id, rev, { reviewer: "Claude", reviewerSession: contributor });
    expect(asContributor.eligible).toBe(false);
    expect(asContributor.problems.join(" ")).toMatch(/session/);
  });
});
