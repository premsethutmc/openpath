/**
 * The family kit (families@2): the contract every problem family implements, and the helpers families share. A
 * family lives in families.ts (the first families) or in fam/<domain>.ts; families.ts collects them all.
 */
import type { AnswerType } from "./answer-types";

/** A value: a number, a set of numbers (type "set"), or an answer written in its type's own form (answers@2: "2√3",
 * "(3, −2)", "x > 3", "2x cos(x²)"), compared by that type's rules. */
export type Value = number | number[] | string;
/**
 * A mathematical justification: the rule or invariant that makes a step valid.
 *
 * The same arithmetic operation (e.g. subtraction) carries a DIFFERENT justification
 * depending on the mathematical context: subtracting to preserve equality in an equation
 * is not the same as subtracting to find a difference in a perimeter calculation.
 *
 * Each variant is a reusable rule that works across families and parameter values.
 * The presentation layer reads these to generate learner-facing text; changing parameters
 * changes the numbers but the same rule applies.
 */
export type Justification =
  | {
      /** Performing the same operation on both sides of an equation preserves equality. */
      rule: "equality-preservation";
      /** The operation applied to both sides. */
      operation: string;
      /** The value applied (e.g. subtract 7 from both sides → operand = 7). */
      operand: number | string;
      /** The equation's left-hand side before the transformation. */
      lhsBefore: string;
      /** The equation's right-hand side before the transformation. */
      rhsBefore: string;
      /** The equation's left-hand side after the transformation (simplified). */
      lhsAfter: string;
      /** The equation's right-hand side after the transformation (simplified). */
      rhsAfter: string;
    }
  | {
      /** Multiplying numerator and denominator by the same nonzero value preserves the fraction's value (×k/k = ×1). */
      rule: "fraction-equivalence";
      /** The scaling factor applied to both numerator and denominator. */
      scalingFactor: number;
      /** Original numerator. */
      numeratorBefore: number;
      /** Original denominator. */
      denominatorBefore: number;
    }
  | {
      /** Area = rows × columns of unit squares covering the rectangle without gaps or overlaps. */
      rule: "unit-coverage";
      /** Number of rows (or one dimension). */
      rows: number;
      /** Number of columns (or other dimension). */
      columns: number;
      /** The unit being counted (e.g. "square cm", "square units"). */
      unit: string;
    }
  | {
      /** A digit's contribution is digit × place value, determined by its base-ten position. */
      rule: "positional-value";
      digit: number;
      placeValue: number;
      /** The name of the position (e.g. "lakhs", "hundreds"). */
      placeName: string;
    }
  | {
      /** Adding quantities that measure the same attribute (like-denomination fractions, perimeter sides). */
      rule: "additive-combination";
      /** What is being combined (e.g. "sides of the rectangle", "like-fraction numerators"). */
      what: string;
      parts: (number | string)[];
    }
  | {
      /** Applying the inverse operation to isolate the unknown (divide undoes multiply, etc.). */
      rule: "inverse-operation";
      /** The operation being undone. */
      undoing: string;
      /** The operation applied. */
      applying: string;
      /** The value used. */
      operand: number | string;
    }
  | {
      /** Scaling a value by a constant factor (e.g. doubling a half-perimeter). */
      rule: "scaling";
      factor: number;
      /** What is being scaled. */
      what: string;
    }
  | {
      /** Finding the scaling factor between two equivalent denominators. */
      rule: "quotient";
      dividend: number;
      divisor: number;
      /** Why this quotient matters. */
      purpose: string;
    }
  | {
      /** Counting elements by a product rule (Cartesian product, combinations). */
      rule: "product-counting";
      /** What is being counted. */
      what: string;
      factors: (number | string)[];
    }
  | {
      /** Like-fraction operation: numerators are combined because denominators match. */
      rule: "like-denomination";
      operation: "add" | "subtract";
      numeratorA: number;
      numeratorB: number;
      denominator: number;
    }
  | {
      /** Movement on a number line (integer addition/subtraction). */
      rule: "number-line-movement";
      start: number;
      direction: "left" | "right";
      distance: number;
    }
  | {
      /** Comparison of two values to determine order. */
      rule: "comparison";
      left: number | string;
      right: number | string;
      relation: "<" | ">" | "=" | "≤" | "≥";
    }
  | {
      /** A helper arithmetic fact used in service of another rule (e.g. a multiplication fact within an area calculation). */
      rule: "arithmetic-fact";
      operation: string;
      /** The higher-level rule this fact supports. */
      supports: string;
    };

export interface Step {
  /** Predicted final response if this signed operation lost its minus. Used only to
   * nominate an independent diagnostic, never to mark the step or assign a lesson. */
  ifSignLost?: string;
  /** Served option texts for the two outcomes of this final equality comparison. */
  equalityOptions?: { equal: string; unequal: string };
  id: string;
  /** What the step does (multiply, simplify, factorise, differentiate, substitute, convert, count, measure …). */
  op: string;
  competency: string;
  inputs: (number | string)[];
  value: Value;
  /** The mathematical rule or invariant that justifies this transformation. Optional for backward compatibility. */
  justification?: Justification;
  /** operation-tags@2: an arithmetic skill this step's operation also needs while it stays a step of `competency` (the sign rule
   *  in 72 ÷ (−9) inside factorising): recovery checks it as a support; evidence stays with `competency` */
  uses?: string;
  /** step-model@1: for each input, the id of the earlier step whose result it is (null: a number given in the question or a
   *  constant). Set by the step-model builder (step-model.ts); absent on steps written by hand. */
  from?: (string | null)[];
}
export interface Bug {
  /** Detect this response without adding it to the options of an existing question. */
  diagnosticOnly?: boolean;
  /** The original problem family also teaches this error directly, before its prerequisite is tried. */
  teachInFamily?: boolean;
  id: string;
  kind: "conceptual" | "procedural" | "recall" | "prerequisite";
  /** The competency whose teaching addresses this explanation. */
  competency: string;
  /** Learner-facing description of the explanation (no jargon). */
  says: string;
  /** What a learner with this misunderstanding answers here (one value or several possibilities); null: no prediction. */
  predict: Value | null;
  /** A question of another family that tests this explanation directly (e.g. the multiplication fact itself). */
  probe?: string;
  /** Diagnostic evidence, not grading: scope and required correct contrasts within this family.
   * Each parameter group is conjunctive; each contrast group needs a distinct correct response. */
  evidence?: {
    scope: { index: number; values: number[] }[];
    correctContrasts: { index: number; values: number[] }[][];
  };
}
export interface Problem {
  family: string;
  id: string;
  params: number[];
  competency: string;
  /** The micro-skill (or the competency itself). */
  skill: string;
  /** "typed" (the learner writes the answer), "mc" (chooses among the answer and mal-rule answers), or "word" (the
   * same mathematics in an everyday situation: a transfer context, "gen:<family>:<params>:w"). */
  form: "typed" | "mc" | "word";
  /** form@1: the answer must be written expanded (no brackets, no multiplication signs). */
  expanded?: true;
  prompt: string;
  type: AnswerType;
  answer: string;
  steps: Step[];
  bugs: Bug[];
  options?: string[];
  /** pick@1: the typed answer is one of a few values the question shows; the learner taps one instead of typing it.
   *  Graded exactly as the typed answer (each value is what typing it would submit). */
  picks?: { label: string; value: string }[];
  /** A picture the question needs (dots to count, a clock to read, a bar chart, an angle …). */
  figure?: Visual;
}
/** A picture for a teaching screen (rendered by the app; ten frames, base-ten blocks, number lines, fraction strips,
 * arrays, a grid of squares, a right triangle, a balance). */
/** picture-words@1: the words that point a learner at a picture ("the cards in the picture", "The picture shows"). */
export const POINTS_AT_PICTURE = /\b(?:in|on) the picture\b|\bthe picture (?:shows|below)\b/i;
const LABEL_ONLY = /^(?:|\d+|cards?(?: \d+)?|word|left|right|first|second|third|fourth|fifth|sixth)$/i;
/**
 * A table whose columns are only places (no real headings) is a row of things, not a table of data. Where the words
 * call it a picture it is drawn as tiles (`as: "tiles"`), so a learner told to look at "the cards in the picture" sees
 * cards. A table with real headings (a bill, a price list, a timetable) stays a table.
 */
/** Whether a table's headings only name places (1, 2, 3; first, second; Card): its columns then mean "the same place". */
export const placesOnly = (head: unknown): boolean => Array.isArray(head) && head.every((h) => LABEL_ONLY.test(String(h).trim()));
export function pictured(prompt: string, fig: Visual): Visual {
  if (fig.type !== "table" || fig.as || !POINTS_AT_PICTURE.test(prompt)) return fig;
  const head = Array.isArray(fig.head) ? (fig.head as unknown[]) : [];
  // a table with empty cells is a layout (a net, a queue with gaps), not a row of things: it is left as it is drawn
  const full = (Array.isArray(fig.rows) ? (fig.rows as unknown[][]) : []).every((r) => r.every((c) => String(c).trim() !== ""));
  // with no heading at all it is a grid drawn for its shape (squares of a net, a block of dates): also left as it is
  const named = head.some((h) => String(h).trim() !== "");
  return full && named && head.every((h) => LABEL_ONLY.test(String(h).trim())) ? { ...fig, as: "tiles" } : fig;
}
export interface Visual {
  type: "scene" | "money" | "strips" | "array" | "dots" | "tenframe" | "blocks" | "numberline" | "clock" | "coins" | "bars" | "linegraph" | "pictograph" | "table" | "shape" | "angle" | "circle" | "grid" | "triangle" | "plane" | "pie" | "factortree" | "balance" | "solid" | "angles" | "protractor" | "fold" | "diagram";
  [k: string]: unknown;
}
export interface TeachAlternative {
  id: string;
  title: string;
  kind: Bug["kind"];
  /** The family-level summary (what a reviewer reads). A lesson shows `textFor` for its own example when the family gives it. */
  text: string[];
  /** A picture for this way of explaining, for a worked example's parameters. */
  visual?: (p: number[]) => Visual | null;
  /** teaching-contract@1: the questions this way of explaining is about (an example is drawn only from these). */
  applies?: (p: number[]) => boolean;
  /** teaching-contract@1: the explanation written for one concrete question (the same instance as its example and picture). */
  textFor?: (p: number[]) => string[];
}

// ---------------------------------------------------------------- teaching-contract@1 (packages/learning/src/teaching-contract.ts)

/** What a lesson section is for. Only a "worked-example" section whose solution is complete and checked is labelled
 *  "Worked example"; the others are explanations an educator reviews. */
export type TeachRole = "concept" | "worked-example" | "strategy" | "misconception" | "prerequisite";

/** A mechanically checkable claim inside a worked step: an arithmetic expression and the value it is said to equal. */
export interface TeachClaim {
  expr: string;
  value: number;
}
/** One step of a worked solution for a concrete question. The number and kind of steps belong to the concept. */
export interface TeachStep {
  expression: string;
  explanation: string;
  claims?: TeachClaim[];
}
/** A picture of the actual mathematical object of one question (never decoration). */
export type Representation =
  | { kind: "dot-array"; rows: number; cols: number; value: number; caption: string }
  | { kind: "dot-triangle"; rows: number; value: number; caption: string }
  | { kind: "sequence-table"; rows: { n: number; value: number; how?: string }[]; change?: "difference" | "ratio"; caption: string }
  /** a right triangle with its two shorter sides and hypotenuse; the side asked for is null */
  | { kind: "right-triangle"; a: number | null; b: number | null; c: number | null; caption: string }
  /** equally likely objects, counted by kind (balls in a bag); the kind asked about is marked */
  | { kind: "counts"; items: { label: string; count: number; asked?: boolean }[]; caption: string }
  /** Euclid's division steps: dividend = quotient × divisor + remainder, each divisor and remainder carried down */
  | { kind: "division-chain"; rows: { dividend: number; divisor: number; quotient: number; remainder: number }[]; caption: string };
/** The teaching for one concrete question: its concept, its worked solution, and a picture of the same instance. */
export interface InstanceTeaching {
  concept: { title: string; text: string[] };
  worked: { steps: TeachStep[]; result: number };
  representation?: Representation;
}
/** What the exact checker needs to verify this family's answers, from the generated parameters (never recovered from the prompt text). A family opts in; null from `statement` leaves that question on the legacy comparison. */
import type { TypedObject } from "./typed-contract.ts";
export interface GeneratorContract {
  /** value: a number; var: the solution of an equation in `variable`; set: all solutions of an equation in `variable`; typed: a structured object for an existing typed kernel (see `typed`) */
  kind: "value" | "var" | "set" | "typed";
  /** the algebra statement for the answer-first checker (value / var / set) */
  statement?: (p: number[]) => string | null;
  /** the mathematical object itself, from the parameters, for an existing typed kernel (typed-contract.ts); null leaves that question on the legacy comparison */
  typed?: (p: number[]) => TypedObject | null;
  variable?: string;
  assumptions?: string[];
  /** the numbers the student is shown that the statement uses; default: the digits of the statement */
  numbers?: (p: number[]) => number[];
}

export type Def = {
  id: string;
  /** How many parameters a stored id carries. */
  arity: number;
  title: string;
  competency: string;
  /** The micro-skill the family practises, when finer than its competency. */
  skill?: string;
  type: Problem["type"];
  /** The family also has a multiple-choice form ("gen:<family>:<params>:mc"): mal-rule answers as the options. */
  mc?: boolean;
  /** pick@1: the values a typed question lets the learner tap (see Problem.picks). */
  picks?: (p: number[]) => { label: string; value: string }[];
  /** The checker's statement for this family, from its parameters (optional). */
  contract?: GeneratorContract;
  /** Read the parameters from written text; null if the text is not this family. */
  parse: (t: string) => number[] | null;
  /** Reject parameters outside what the family supports (a reason), or accept (null). */
  reject: (p: number[]) => string | null;
  prompt: (p: number[]) => string;
  solve: (p: number[]) => { steps: Step[]; answer: Value };
  validate: (p: number[], answer: Value) => boolean;
  bugs: (p: number[]) => Bug[];
  variants: (p: number[]) => number[][];
  explain: (s: Step) => string;
  /** step-why@1: why this step is done, in plain words for a child who has forgotten the basics (one to three short
   *  sentences, keyed on s.id or s.op). Shown under the step when the learner taps "Why?" or "Break it down". It must say
   *  why, not repeat the working, and must never contradict it. Return null for a step that needs no reason. */
  stepWhy?: (s: Step) => string[] | null;
  // ---- the family specification (spec@1, spec.ts): what an educator approves for release
  /** The approved generation space: inclusive ranges per parameter (filtered by `keep`, then by `reject`). */
  domain?: [number, number][];
  /** A narrower choice within the domain ranges (the release pool); reject still applies. */
  keep?: (p: number[]) => boolean;
  /** Difficulty classification of a parameter choice: 1 easier, 2 typical, 3 harder. */
  difficulty?: (p: number[]) => 1 | 2 | 3;
  /** level@1: the grade this problem belongs to, when a family spans grades (comparing numbers within 20 in Grade 1,
   * lakhs in Grade 4). A learner is never asked a problem from a grade after their own. Default: the competency's
   * first grade. null for a problem that belongs to no particular grade (as if the family gave no grade). */
  grade?: (p: number[]) => number | null;
  /** number-band@2: the mathematical numbers of a question, by role, for a family of a skill first taught in Class 1–3 that
   *  does not give its own grade. `amounts`: the quantities the learner reads, works with or writes (the numeric answer is
   *  added for it). `labels`: numbers that name rather than count (calendar years); never counted. `step`: only for a
   *  sequence task, how much the sequence grows each time. A family without `band` stays in the class its skill starts in. */
  /** question-needs@1: the skills every question of this family needs from other competencies, when its steps name none (the
   *  order or type of a matrix needs no arithmetic). Declared, recovery checks exactly these instead of the competency's graph
   *  supports, which describe the skill as a whole and may belong to its other families ([] = nothing below; teach the skill). */
  needs?: string[];
  band?: (p: number[]) => { amounts: number[]; labels?: number[]; step?: number };
  /** form@1: the task is to expand or simplify, so the answer must be written without brackets or multiplication signs
   * (x² − 15x + 56, not (x − 8)(x − 7)): an answer equal in value but not expanded is not accepted. */
  expanded?: boolean;
  /** freshness@2: the underlying problem, when two parameter choices ask the same problem relabelled (e.g. the mirror total of two dice
   *  counts exactly the same pairs). A recheck is never the same problem as anything already shown or answered. Default: the exposure. */
  problemKey?: (p: number[]) => string;
  /** Teaching hints for template strategies: the idea, and the method; alternatives are further ways of explaining
   * (template@2); `visual` draws a worked example's parameters for younger learners. */
  teach?: {
    idea: string;
    method: string;
    /** The idea as a lesson states it beside one example, for a family that mixes cases with different facts (a sum or a
     *  difference of cubes, alternate or co-interior angles): the fact that example uses, so every number it quotes is on
     *  screen. Still checked against the example (teaching-contract@1). Default: `idea`. */
    ideaFor?: (p: number[]) => string;
    /** Dedicated worked example whose parameters demonstrate the chapter's whole method. */
    chapterExamples?: number[][];
    alternatives?: TeachAlternative[];
    visual?: (p: number[]) => Visual | null;
    /** teaching-contract@1: the teaching for one concrete question. A family that gives it is taught instance by instance
     *  (concept, worked solution and picture of the same question); without it the family-level template is used. */
    instance?: (p: number[]) => InstanceTeaching;
    /** teaching-contract@1: which kind of question this is (for a family that mixes kinds, such as square and odd-number
     *  patterns): a lesson draws its sections' questions from different kinds, each taught as itself. */
    caseOf?: (p: number[]) => string;
    /** recurring-working@1: the complete written working a lesson shows for one question, screen by screen, as structured
     *  steps (recurring-working.ts), and the exact check of those steps against the question's checked answer. `lesson` is
     *  the way of explaining (worked_steps, an alternative's id, spot_the_mistake); `avoid` are the parameters of that
     *  lesson's own practice and check questions, which no example in the working may be. Null: the lesson keeps its template. */
    working?: {
      screens: (p: number[], lesson: string, avoid: number[][]) => import("./recurring-working").WorkingScreen[] | null;
      check: (p: number[], answer: string, lesson: string, screens: import("./recurring-working").WorkingScreen[], shown?: string[][], avoid?: number[][]) => string[];
    };
  };
  // ---- families@2
  /** A picture the question needs (it is part of the question, and of its specification). */
  figure?: (p: number[]) => Visual | null;
  /** The same problem in an everyday situation (the transfer form, "gen:<family>:<params>:w"). */
  word?: (p: number[]) => string;
  /** word-steps@1 (derived@1): the working of the everyday form, when that form shows other numbers than the prompt (counts of
   *  students where the prompt gives probabilities, "80 posts backwards" for −80, "₹2 is taken out" for − 2). The same answer:
   *  its last step's value is the answer. Without it (or when it gives null) the everyday form shows the prompt's working. Recovery's exact-operation keys
   *  still read the typed form's steps (step-check keysOf). */
  wordSteps?: (p: number[]) => Step[] | null;
  /** For type "choice": the family's own options for these parameters (words or expressions: "North", "a square",
   * "y = 2x + 1"); `solve` returns the index of the right one (0 = A), explanations predict indices. */
  choices?: (p: number[]) => string[];
  /** Extra wrong options for the multiple-choice form when the explanations predict too few (answers@2 types). */
  distractors?: (p: number[]) => Value[];
  /** Show terminating answers and options as decimals (money, measures, statistics), not as fractions. */
  decimals?: boolean;
  /** The range a meaningful answer lies in, e.g. [0, 1] for a probability: a multiple-choice option outside it is not
   * offered (a learner can rule it out without the mathematics), though the explanation still diagnoses a typed answer
   * outside it. Every answer must lie inside (checked). */
  range?: [number, number] | ((p: number[]) => [number, number] | null);
  /** At most this many problems in the release pool (a fixed, hash-chosen subset of the candidates). */
  cap?: number;
  /** Where the family's domain is a deliberate limit, why (shown to reviewers). */
  limits?: string;
};

// ---------------------------------------------------------------- shared helpers

export const MT = "MATH.number.multiplication-tables";
export const EXP = "MATH.number.exponents";
export const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };
/** A number as written in a step: "−" for minus, and in brackets when negative (so (−1)² is not read as −1²). */
export const neg = (t: string | number) => String(t).replace(/^-/, "−");
export const par = (v: string | number) => (Number(v) < 0 ? `(${neg(v)})` : String(v));
export const sup = (n: number | string) => String(n).replace(/./g, (c) => SUP[c] ?? c);
/** x to a power, as written: x, x², x³ … */
export const xp = (n: number) => (n === 1 ? "x" : `x${String(n).replace(/./g, (c) => SUP[c])}`);
export const coef = (k: number) => (k === 1 ? "" : String(k));
export const signed = (v: number) => `${v < 0 ? "−" : "+"} ${Math.abs(v)}`;
export const SUPREAD: Record<string, string> = { "²": "^2", "³": "^3", "⁴": "^4", "⁵": "^5", "⁶": "^6", "⁷": "^7", "⁸": "^8", "⁹": "^9" };
/** Superscript powers → ^n, for reading written problems. */
export const unsup = (t: string) => t.replace(/[²³⁴⁵⁶⁷⁸⁹]/g, (c) => SUPREAD[c]);
export const powerOf = (a: number, n: number) => {
  let v = 1;
  for (let i = 0; i < n; i++) v *= a;
  return v;
};
/** The definite integral of g over [a, b] by Simpson's rule (an independent numerical check). */
export const simpson = (g: (x: number) => number, a: number, b: number, n = 2000) => {
  const h = (b - a) / n;
  let s = g(a) + g(b);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * g(a + i * h);
  return (s * h) / 3;
};
export const near = (x: number, y: number, rel = 1e-7) => Math.abs(x - y) <= rel * Math.max(1, Math.abs(x), Math.abs(y));
export const powerSlip = (a: number, n: number, predict: Value | null, kind: Bug["kind"] = "prerequisite"): Bug => ({
  id: "multiply-for-power",
  kind,
  competency: EXP,
  says: `A power was worked out as a multiplication (${a}${String(n).replace(/./g, (c) => SUP[c])} as ${a} × ${n}); a power multiplies ${a} by itself ${n} times.`,
  predict,
  ...(a >= 2 && a <= 12 && n >= 2 && n <= 5 ? { probe: `gen:pow:${a},${n}` } : {}),
});
export const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
export const show = (v: Value): string => (typeof v === "string" ? v : Array.isArray(v) ? [...v].sort((a, b) => a - b).map(fmt).join(",") : fmt(v));
export function fmt(x: number): string {
  if (Number.isInteger(x)) return String(x);
  for (let d = 2; d <= 1000; d++) {
    const n = Math.round(x * d);
    if (Math.abs(n / d - x) < 1e-9) {
      const g = gcd(n, d);
      return `${n / g}/${d / g}`;
    }
  }
  return String(x);
}
/** Facts next to a × b that a learner who misremembers it often gives (neighbouring rows and columns). */
export const neighbours = (a: number, b: number) =>
  [...new Set([a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, (a - 1) * (b + 1), (a + 1) * (b - 1)])].filter((v) => v > 0 && v !== a * b);
export const mul = (a: number, b: number, competency = MT, id = "product"): Step => ({ id, op: "multiply", competency, inputs: [a, b], value: a * b });
/** A specific fact, the same id whichever problem uses it (7 × 8 and 8 × 7 are one fact). */
export const factId = (a: number, b: number) => `fact-slip:${Math.min(a, b)}x${Math.max(a, b)}`;
export const factSlip = (a: number, b: number, scale = 1, extra = 0, target = MT): Bug => ({
  id: factId(a, b),
  kind: target === MT ? "prerequisite" : "recall",
  competency: MT,
  says: `A multiplication fact (${a} × ${b}) is not yet reliable.`,
  predict: neighbours(a, b).map((v) => v * scale + extra),
  ...(a >= 1 && b >= 1 && a <= 12 && b <= 12 ? { probe: `gen:mul:${a},${b}` } : {}),
});
export const addForMul = (a: number, b: number, scale = 1, extra = 0): Bug => ({ id: "add-for-multiply", kind: "conceptual", competency: MT, says: `${a} × ${b} was added instead of multiplied.`, predict: (a + b) * scale + extra, probe: `gen:mul:${a},${b}` });
export const int = (s: string) => Number(s.replace(/−/g, "-").replace(/\s+/g, ""));
export const norm = (t: string) => t.replace(/−/g, "-").replace(/\s+/g, " ").replace(/[“”]/g, '"').trim();
export const pairs = (p: number[], ranges: [number, number][], keep: (q: number[]) => boolean) => {
  const out: number[][] = [];
  const rec = (i: number, acc: number[]) => {
    if (i === ranges.length) return keep(acc) && JSON.stringify(acc) !== JSON.stringify(p) && out.push([...acc]);
    for (let v = ranges[i][0]; v <= ranges[i][1]; v++) rec(i + 1, [...acc, v]);
  };
  rec(0, []);
  return out;
};


// ---------------------------------------------------------------- matrix-ops@1
const signedOp = (v: unknown) => (Number(v) < 0 ? `(−${-Number(v)})` : String(v));
const plain = (v: unknown) => (Number(v) < 0 ? `−${-Number(v)}` : String(v));
/**
 * matrix-ops@1: the arithmetic inside a product of whole-number matrices, one step per operation, so recovery can see it
 * (operationTagged adds `uses: integer-multiply` to a product with a negative factor and `uses: integer-add` to a sum with a
 * negative part). Entry (i, j) = a(i,1)·b(1,j) + a(i,2)·b(2,j) + … : each product is a step (r1c1-p1, r1c1-p2 …), then each
 * running sum (r1c1-sum1 …). The method's own matrix steps stay as they were.
 */
export function matrixProductSteps(A: number[][], Bm: number[][], competency: string): Step[] {
  const out: Step[] = [];
  for (let i = 0; i < A.length; i++)
    for (let j = 0; j < Bm[0].length; j++) {
      const at = `r${i + 1}c${j + 1}`;
      const ps = A[i].map((a, k) => a * Bm[k][j]);
      A[i].forEach((a, k) => out.push({ id: `${at}-p${k + 1}`, op: "multiply", competency, inputs: [a, Bm[k][j]], value: ps[k] }));
      let run = ps[0];
      for (let k = 1; k < ps.length; k++) { out.push({ id: `${at}-sum${k}`, op: "add", competency, inputs: [run, ps[k]], value: run + ps[k] }); run += ps[k]; }
    }
  return out;
}
const ENTRY = /^r(\d+)c(\d+)-(p|sum|move|divide)\d*$/;
const ENTRY_WHY: Record<string, string[]> = {
  p: ["Multiply one entry of the row by the matching entry of the column. Keep the sign: different signs give a negative product, the same signs a positive one."],
  sum: ["Add the products for this entry, with their signs."],
  move: ["Do the same to this entry on both sides: take A's entry over to the other side."],
  divide: ["Divide this entry by the number in front of X, keeping the sign."],
};
/** matrix-ops@1: a family whose steps include per-entry arithmetic explains those steps the same way (other steps unchanged). */
export function entryOps(d: Def): Def {
  const why = d.stepWhy, explain = d.explain;
  return {
    ...d,
    stepWhy: (s) => { const m = ENTRY.exec(s.id); return m ? ENTRY_WHY[m[3]] : why ? why(s) : null; },
    explain: (s) => {
      const m = ENTRY.exec(s.id);
      if (!m) return explain(s);
      const sym = s.op === "multiply" ? "×" : s.op === "divide" ? "÷" : s.op === "subtract" ? "−" : "+";
      return `Entry (${m[1]}, ${m[2]}): ${plain(s.inputs[0])} ${sym} ${signedOp(s.inputs[1])} = ${plain(s.value)}`;
    },
  };
}
