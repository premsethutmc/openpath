/**
 * Supported problem families (families@1): a reusable representation of a mathematical problem.
 *
 * Each family turns a problem (written text, or a stored id "gen:<family>:<params>") into parameters, then:
 *   solve      the solution STRUCTURE: steps with an operation, the competency it uses, inputs and a value. It holds no
 *              wording; `explain` gives the learner-facing sentence for a step, separately.
 *   validate   an INDEPENDENT check of the solved answer (brute force or numerical: repeated addition, counting
 *              squares, cross-multiplication, Riemann sums, substitution, Simpson's rule), never the solver again.
 *   bugs       written explanations of wrong answers (mal-rules): what a learner with that misunderstanding would
 *              answer for these parameters. Shared bug ids (e.g. "fact-slip") mean the same thing in every family,
 *              so evidence about one explanation accumulates across different problems.
 *   variants   other parameter choices of the same family, for follow-up questions.
 *
 * Anything else is UNSUPPORTED: `parseProblem` says so, with a reason, and nothing downstream guesses.
 */
import { graph } from "./graph";
import { operationTagged, wholeStepSkill } from "./step-check";
import { firstClassOf } from "./first-class";
import { bandClass, numericAnswer } from "./number-band";
import { selectable } from "./question-status";
import { b1Object, laObject, m2Object } from "./typed-contract.ts";
import { numericValue, sameAnswer, NEW_TYPES } from "./answer-types";
import { DOMAIN_FAMILIES } from "./fam";
import { divide } from "./worked-out";

import type { InstanceTeaching } from "./family-kit";
import { stepModel, type Ref } from "./step-model";
import { pictured, EXP, MT, SUP, SUPREAD, addForMul, coef, factId, factSlip, fmt, gcd, int, mul, near, neg, neighbours, norm, pairs, par, powerOf, powerSlip, show, signed, simpson, sup, unsup, xp, type Bug, type Def, type Problem, type Step, type Value } from "./family-kit";
import { twoStepTeaching } from "./fam/linear-teaching";

/** step-model@1: the antiderivative k·xᵐ/m at one limit, from the limit's power p = xᵐ: k × p (when k ≠ 1), then ÷ m. */
const fAt = (at: string, k: number, p: number, m: number, competency: string): Step[] => [
  ...(k !== 1 ? [{ id: `k-${at}`, op: "multiply", competency, inputs: [k, p], value: k * p } as Step] : []),
  { id: `F-${at}`, op: "divide", competency, inputs: [k * p, m], value: (k * p) / m },
];
export { show, neighbours, factId, type Bug, type Problem, type Step, type Value, type Def } from "./family-kit";

// ---------------------------------------------------------------- the families

const F: Def[] = [
  {
    id: "mul",
    contract: { kind: "value", statement: ([a, b]) => `${a}*${b}`, assumptions: ["whole-number product"], numbers: ([a, b]) => [a, b] },
    arity: 2,
    title: "A multiplication fact",
    competency: MT,
    type: "integer",
    parse: (t) => {
      const m = norm(t).match(/^(?:what is )?(\d{1,3}) ?[×x*] ?(\d{1,3})(?: ?= ?\??)?\??$/i);
      return m ? [int(m[1]), int(m[2])] : null;
    },
    reject: ([a, b]) => (a < 1 || b < 1 || a > 12 || b > 12 ? "Only multiplication facts up to 12 × 12 are supported." : null),
    // The module's transfer item asks for this same product in context.
    prompt: ([a, b]) => a === 9 && b === 3
      ? `There are ${a} rows of seats with ${b} seats in every row. How many seats are there altogether?`
      : `${a} × ${b} = ?`,
    solve: ([a, b]) => ({ steps: [mul(a, b)], answer: a * b }),
    validate: ([a, b], v) => {
      let s = 0;
      for (let i = 0; i < b; i++) s += a; // repeated addition
      return v === s;
    },
    bugs: ([a, b]) => [{ ...factSlip(a, b), kind: "recall" }, addForMul(a, b)],
    variants: (p) => pairs(p, [[2, 9], [2, 9]], ([a, b]) => a >= 2 && b >= 2),
    stepWhy: () => ["Multiplying counts equal groups quickly: the first number of groups, each holding the second number."],
    explain: (s) => `${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)}`,
    // level@1: a single times-table fact is Grade 3 work (prerequisite fluency and review for older learners)
    grade: () => 3,
  },
  {
    id: "rect",
    arity: 2,
    title: "Area of a rectangle",
    competency: "MATH.measurement.rectangle-area",
    type: "integer",
    parse: (t) => {
      const s = norm(t).toLowerCase();
      if (!/area/.test(s) || !/rectangle|square/.test(s)) return null;
      const m = s.match(/(\d{1,3}) ?(?:cm|m|mm|units?)? ?(?:by|×|x) ?(\d{1,3})/);
      if (m) return [int(m[1]), int(m[2])];
      const q = s.match(/square (?:with |of )?sides? (?:of )?(\d{1,3})/);
      return q ? [int(q[1]), int(q[1])] : null;
    },
    reject: ([l, w]) => (l < 1 || w < 1 || l > 12 || w > 12 ? "Only rectangles with whole-number sides up to 12 are supported." : null),
    prompt: ([l, w]) => `A rectangle is ${l} cm by ${w} cm. What is its area in square centimetres?`,
    figure: ([l, w]) => ({ type: "shape", kind: l === w ? "square" : "rectangle", lengths: [`${l} cm`, `${w} cm`] }),
    solve: ([l, w]) => ({ steps: [{ ...mul(l, w, MT, "area"), justification: { rule: "unit-coverage" as const, rows: l, columns: w, unit: "square cm" } }], answer: l * w }),
    validate: ([l, w], v) => {
      let n = 0;
      for (let i = 0; i < l; i++) for (let j = 0; j < w; j++) n++; // count unit squares
      return v === n;
    },
    bugs: ([l, w]) => [
      { id: "perimeter-for-area", kind: "conceptual", competency: "MATH.measurement.rectangle-area", says: "The distance around (perimeter) was found instead of the space inside (area).", predict: 2 * (l + w) },
      { id: "add-sides", kind: "conceptual", competency: "MATH.measurement.rectangle-area", says: "The two sides were added; area multiplies them.", predict: l + w },
      factSlip(l, w),
    ],
    variants: (p) => pairs(p, [[2, 9], [2, 9]], () => true),
    stepWhy: () => ["Area is how many unit squares cover the rectangle. They sit in equal rows, so rows times squares in each row counts them all."],
    explain: (s) => `Rows × columns of unit squares: ${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)}`,
  },
  {
    id: "eqfrac",
    arity: 3,
    title: "A missing part of an equivalent fraction",
    // level@1: a missing part of an equivalent fraction is Grade 4 work (review for older learners)
    grade: () => 4,
    competency: "MATH.number.equivalent-fractions",
    type: "integer",
    // [a, b, d]: a/b = □/d
    parse: (t) => {
      const m = norm(t).replace(/ /g, "").match(/^(?:fillinthebox:)?(\d{1,3})\/(\d{1,3})=(?:□|\?|_+)\/(\d{1,3})$/i);
      return m ? [int(m[1]), int(m[2]), int(m[3])] : null;
    },
    reject: ([a, b, d]) => (b < 1 || a < 1 || d % b !== 0 || d <= b || d > 100 ? "Only a/b = □/d with d a whole multiple of b (up to 100) is supported." : null),
    prompt: ([a, b, d]) => `${a}/${b} = □/${d}`,
    solve: ([a, b, d]) => {
      const k = d / b;
      return { steps: [
        { id: "factor", op: "divide", competency: MT, inputs: [d, b], value: k, justification: { rule: "quotient" as const, dividend: d, divisor: b, purpose: "scaling factor between equivalent denominators" } },
        { ...mul(a, k, MT, "top"), justification: { rule: "fraction-equivalence" as const, scalingFactor: k, numeratorBefore: a, denominatorBefore: b } },
      ], answer: a * k };
    },
    validate: ([a, b, d], v) => typeof v === "number" && a * d === b * v, // cross-multiplication
    bugs: ([a, b, d]) => {
      const k = d / b;
      return [
        { id: "additive-scaling", kind: "conceptual", competency: "MATH.number.equivalent-fractions", says: "The same amount was added to the top as to the bottom; equal fractions multiply both by the same number.", predict: a + (d - b) },
        { id: "scale-one-part", kind: "procedural", competency: "MATH.number.equivalent-fractions", says: "Only the bottom was changed; the top must be multiplied by the same number.", predict: a },
        { ...factSlip(a, k), kind: k > 1 && a > 1 ? "recall" : "prerequisite" },
      ];
    },
    variants: (p) => pairs(p, [[1, 7], [2, 9], [2, 5]], ([a, b, k]) => a < b).map(([a, b, k]) => [a, b, b * k]),
    stepWhy: (s) => (s.op === "divide"
        ? ["Equal fractions come from multiplying the top and the bottom by the same number. We find that number from the bottoms."]
        : ["Whatever the bottom was multiplied by, the top must be multiplied by too, so the fraction keeps its value."]),
    explain: (s) => (s.op === "divide" ? `${s.inputs[1]} × ${show(s.value)} = ${s.inputs[0]}, so multiply by ${show(s.value)}` : `${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)}`),
  },
  {
    id: "fadd",
    contract: { kind: "value", statement: ([a, b, n, s]) => `${a}/${n}${s > 0 ? "+" : "-"}${b}/${n}` },
    arity: 4,
    title: "Adding or subtracting like fractions",
    competency: "MATH.number.fraction-add-like",
    type: "fraction",
    // [a, b, n, sign]: a/n ± b/n
    parse: (t) => {
      const m = norm(t).replace(/ /g, "").match(/^(\d{1,3})\/(\d{1,3})([+-])(\d{1,3})\/(\d{1,3})(?:=\??)?$/);
      if (!m) return null;
      return int(m[2]) === int(m[5]) ? [int(m[1]), int(m[4]), int(m[2]), m[3] === "+" ? 1 : -1] : [int(m[1]), int(m[4]), int(m[2]), m[3] === "+" ? 1 : -1, int(m[5])];
    },
    reject: (p) => (p.length > 4 ? "Only fractions with the same denominator are supported (unlike denominators are not yet)." : p[3] !== 1 && p[3] !== -1 ? "Unknown operation." : p[2] < 2 || p[2] > 20 || (p[3] < 0 && p[1] > p[0]) ? "Only like fractions with denominators up to 20 and a result of at least 0 are supported." : null),
    prompt: ([a, b, n, s]) => `${a}/${n} ${s > 0 ? "+" : "−"} ${b}/${n} = ?`,
    solve: ([a, b, n, s]) => ({ steps: [{ id: "tops", op: s > 0 ? "add" : "subtract", competency: "MATH.number.fraction-add-like", inputs: [a, b], value: a + s * b, justification: { rule: "like-denomination" as const, operation: (s > 0 ? "add" : "subtract") as "add" | "subtract", numeratorA: a, numeratorB: b, denominator: n } }], answer: (a + s * b) / n }),
    validate: ([a, b, n, s], v) => typeof v === "number" && Math.abs(v - (a / n + (s * b) / n)) < 1e-9,
    bugs: ([a, b, n, s]) =>
      s > 0
        ? [
            { id: "add-denominators", kind: "conceptual", competency: "MATH.number.fraction-add-like", says: "The bottom numbers were added too; they name the size of the pieces, which does not change.", predict: (a + b) / (2 * n) },
            { id: "multiply-tops", kind: "procedural", competency: "MATH.number.fraction-add-like", says: "The top numbers were multiplied; adding fractions adds the pieces.", predict: (a * b) / n },
          ]
        : [{ id: "subtract-reversed", kind: "procedural", competency: "MATH.number.fraction-add-like", says: `The top numbers were taken away the wrong way round (${b} − ${a}); take the second from the first: (${a} − ${b})/${n}.`, predict: a === b ? null : (b - a) / n }].filter((x) => x.predict !== null) as Bug[],
    variants: (p) => pairs(p, [[1, 5], [1, 5], [5, 9]], ([a, b, n]) => a + b < n).map((q) => [...q, 1]),
    stepWhy: (s) => (s.op === "add"
        ? ["The pieces are already the same size, so we just add how many pieces there are. The bottom stays the same."]
        : ["The pieces are already the same size, so we just take away pieces. The bottom stays the same."]),
    explain: (s) => `${s.inputs[0]} ${s.op === "add" ? "+" : "−"} ${s.inputs[1]} = ${show(s.value)} pieces of the same size`,
  },
  {
    id: "cint",
    arity: 3,
    title: "The definite integral of a constant",
    competency: "MATH.calculus.definite-integrals",
    type: "integer",
    // [a, b, c]: ∫ from a to b of c dx
    parse: (t) => {
      const s = norm(t).toLowerCase();
      const m = s.match(/(?:∫|integral) ?(?:from )?(-?\d{1,3}) ?to ?(-?\d{1,3}) ?(?:of )?(-?\d{1,3}) ?dx/) ?? s.match(/integral of (-?\d{1,3}) ?(?:dx )?from (-?\d{1,3}) to (-?\d{1,3})/);
      if (!m) return null;
      return s.includes("integral of") && !/(?:∫|integral) ?(?:from)/.test(s) ? [int(m[2]), int(m[3]), int(m[1])] : [int(m[1]), int(m[2]), int(m[3])];
    },
    reject: ([a, b, c]) => (b <= a || c < 1 || c > 12 || b - a > 12 || a < 0 ? "Only ∫ from a to b of c dx with 0 ≤ a < b, b − a ≤ 12 and 1 ≤ c ≤ 12 is supported." : null),
    prompt: ([a, b, c]) => `∫ from ${a} to ${b} of ${c} dx = ?`,
    solve: ([a, b, c]) => ({ steps: [{ id: "width", op: "subtract", competency: "MATH.calculus.definite-integrals", inputs: [b, a], value: b - a }, mul(c, b - a, MT, "area")], answer: c * (b - a) }),
    validate: ([a, b, c], v) => {
      const n = 4000;
      let s = 0;
      for (let i = 0; i < n; i++) s += c * ((b - a) / n); // Riemann sum
      return typeof v === "number" && Math.abs(s - v) < 1e-6;
    },
    bugs: ([a, b, c]) => [
      { id: "ignore-lower-limit", kind: "conceptual", competency: "MATH.calculus.definite-integrals", says: "The width was taken as the upper limit only; the width is upper minus lower.", predict: a === 0 ? null : c * b },
      { id: "fencepost-width", kind: "procedural", competency: "MATH.calculus.definite-integrals", says: `The whole numbers from ${a} to ${b} were counted (${b - a + 1}, one too many); the width is ${b} − ${a} = ${b - a}.`, predict: c * (b - a + 1) },
      { id: "forget-height", kind: "conceptual", competency: "MATH.calculus.definite-integrals", says: "Only the width was found; the area is width × height.", predict: b - a },
      { id: "add-width-height", kind: "conceptual", competency: "MATH.calculus.definite-integrals", says: "Width and height were added; the area multiplies them.", predict: c + (b - a) },
      factSlip(c, b - a),
    ].filter((x) => x.predict !== null) as Bug[],
    variants: (p) => pairs(p, [[0, 4], [3, 9], [2, 9]], ([a, b]) => b > a && b - a <= 9),
    stepWhy: (s) => (s.op === "subtract"
        ? ["The integral of a constant is the area of a rectangle under a flat line. Its width is the distance between the limits."]
        : ["The height of the rectangle is the constant, so the area is height times width."]),
    explain: (s) => (s.op === "subtract" ? `Width: ${s.inputs[0]} − ${s.inputs[1]} = ${show(s.value)}` : `Area under y = ${s.inputs[0]}: ${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)}`),
  },
  {
    id: "quad",
    contract: { kind: "set", statement: ([p, q]) => `x^2${p < 0 ? "-" : "+"}${Math.abs(p)}x${q < 0 ? "-" : "+"}${Math.abs(q)}=0`, variable: "x", assumptions: ["x real", "both roots required"], numbers: ([p, q]) => [p, q] },
    arity: 2,
    title: "A quadratic equation with whole-number roots",
    competency: "MATH.algebra.quadratics",
    type: "set",
    // [p, q]: x² + p x + q = 0
    parse: (t) => {
      const s = norm(t).toLowerCase().replace(/^solve:? ?/, "").replace(/ /g, "").replace(/x\^2/g, "x²");
      const m = s.match(/^x²(?:([+-]\d*)x)?([+-]\d+)?=0\.?$/) ?? s.match(/^x²=(?:([+-]?\d*)x)?([+-]?\d+)?$/);
      if (!m || (!m[1] && !m[2])) return null;
      const coef = (v?: string) => (v === undefined ? 0 : v === "+" || v === "" ? 1 : v === "-" ? -1 : int(v));
      const eqRight = s.includes("x²=") && !s.endsWith("=0");
      return eqRight ? [-coef(m[1]), -coef(m[2])] : [coef(m[1]), coef(m[2])];
    },
    reject: ([p, q]) => {
      const d = p * p - 4 * q;
      const r = Math.sqrt(d);
      return d <= 0 || !Number.isInteger(r) || (-p + r) % 2 !== 0 ? "Only quadratics x² + px + q = 0 with two different whole-number roots are supported." : Math.abs(p) > 20 || Math.abs(q) > 100 ? "Coefficients up to 20 and 100 are supported." : null;
    },
    prompt: ([p, q]) => `Solve x² ${p < 0 ? "−" : "+"} ${Math.abs(p)}x ${q < 0 ? "−" : "+"} ${Math.abs(q)} = 0. Give both solutions, separated by a comma.`.replace(/ [+−] 1x/, (m) => m.replace("1x", "x")),
    solve: ([p, q]) => {
      const r = Math.sqrt(p * p - 4 * q);
      const roots = [(-p - r) / 2, (-p + r) / 2];
      return { steps: [{ id: "pair", op: "pair", competency: "MATH.algebra.factorisation", inputs: [q, -p], value: roots }, { id: "roots", op: "evaluate", competency: "MATH.algebra.quadratics", inputs: ["zero product"], value: roots }], answer: roots };
    },
    validate: ([p, q], v) => Array.isArray(v) && v.length === 2 && v[0] !== v[1] && v.every((x) => x * x + p * x + q === 0), // substitution
    bugs: ([p, q]) => {
      const r = Math.sqrt(p * p - 4 * q);
      const roots = [(-p - r) / 2, (-p + r) / 2];
      return [
        { id: "root-signs", kind: "procedural", competency: "MATH.algebra.quadratics", says: `The numbers in the brackets were taken as the solutions; ${roots.map((x) => (x === 0 ? "x" : `(x ${x > 0 ? "−" : "+"} ${Math.abs(x)})`)).join("")} = 0 gives x = ${roots.map((x) => (x < 0 ? `−${-x}` : String(x))).join(" or x = ")}, so the signs flip.`, predict: roots.map((x) => -x) },
        { id: "one-root", kind: "conceptual", competency: "MATH.algebra.quadratics", says: "Only one solution was found; a quadratic like this has two.", predict: null },
        // the factor pair has the right product but not the right sum: a factorisation gap (algebra), not a quadratics one
        ...wrongPair(p, q, roots),
      ].filter((x) => x.predict !== null) as Bug[];
    },
    variants: (p) => pairs(p, [[-4, 4], [-4, 4]], ([r, s]) => r !== s && r !== 0 && s !== 0).map(([r, s]) => [-(r + s), r * s]).filter(([pp, qq], i, a) => a.findIndex((x) => x[0] === pp && x[1] === qq) === i),
    stepWhy: (s) => (s.op === "pair"
        ? ["If x² + px + q = (x + a)(x + b), then a × b = q and a + b = p. So we look for two numbers with that product and sum."]
        : ["If two numbers multiply to 0, one of them must be 0. So each bracket being 0 gives one solution."]),
    explain: (s) => (s.op === "pair" ? `Two numbers that multiply to ${s.inputs[0]} and add to ${s.inputs[1]}` : `Each bracket can be zero: x = ${show(s.value).replace(",", " or x = ")}`),
  },
  {
    id: "linev",
    contract: { kind: "value", statement: ([m, c, t]) => `${m}*${t < 0 ? `(${t})` : t}${c < 0 ? "-" : "+"}${Math.abs(c)}`, assumptions: ["value of y at the given x"], numbers: ([m, c, t]) => [m, c, t] },
    arity: 3,
    title: "The value of y = mx + c for a given x",
    competency: "MATH.algebra.variables",
    type: "integer",
    // [m, c, t]: y = m x + c at x = t
    parse: (t) => {
      const s = norm(t).toLowerCase().replace(/ /g, "");
      const m = s.match(/y=(-?\d*)x([+-]\d+)?.*?x=(-?\d+)/);
      if (!m) return null;
      const k = m[1] === "" ? 1 : m[1] === "-" ? -1 : int(m[1]);
      return [k, m[2] ? int(m[2]) : 0, int(m[3])];
    },
    reject: ([m, c, t]) => (Math.abs(m) > 12 || Math.abs(c) > 50 || Math.abs(t) > 12 ? "Only small whole-number lines are supported." : null),
    prompt: ([m, c, t]) => `If y = ${m === 1 ? "" : m}x ${c < 0 ? "−" : "+"} ${Math.abs(c)}, what is y when x = ${t}?`,
    solve: ([m, c, t]) => ({ steps: [mul(m, t, MT, "mx"), { id: "y", op: "add", competency: m * t >= 0 && c >= 0 ? wholeStepSkill("add", "MATH.algebra.variables", m * t, c) : m * t >= -c && c < 0 ? wholeStepSkill("subtract", "MATH.algebra.variables", m * t, -c) : "MATH.algebra.variables", inputs: [m * t, c], value: m * t + c }], answer: m * t + c }),
    validate: ([m, c, t], v) => v === [...Array(Math.abs(t))].reduce((s) => s + Math.sign(t) * m, 0) + c,
    bugs: ([m, c, t]) => [{ id: "concatenate", kind: "conceptual", competency: "MATH.algebra.variables", says: `${m}x with x = ${t} was read as the digits ${m}${t}; ${m}x means ${m} × x.`, predict: m > 0 && t > 0 && m < 10 && t < 10 ? 10 * m + t + c : null }, { id: "add-for-multiply", kind: "conceptual", competency: MT, says: `${m}x was worked out as ${m} + x; it means ${m} × x.`, predict: m + t + c }].filter((x) => x.predict !== null) as Bug[],
    variants: (p) => pairs(p, [[2, 5], [-3, 5], [2, 5]], () => true),
    stepWhy: (s) => (s.op === "multiply"
        ? ["mx means m times x, so we put the value of x in and multiply first."]
        : ["Then we add the constant c, because y = mx + c."]),
    explain: (s) => (s.op === "multiply" ? `${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)}` : `${s.inputs[0]} + ${s.inputs[1]} = ${show(s.value)}`),
  },
  {
    id: "meet",
    contract: { kind: "set", statement: ([m, c]) => `x^2=${m}x${c < 0 ? "-" : "+"}${Math.abs(c)}`, variable: "x", assumptions: ["x real (the question lists the whole-number meeting points in −4…4; the equation has no other real solutions)", "both required"], numbers: ([m, c]) => [m, c] },
    arity: 2,
    title: "Where a line meets y = x², by trying whole numbers",
    competency: "MATH.algebra.linear-equations",
    type: "set",
    // [m, c]: whole x from −4 to 4 with x × x = m x + c
    parse: (t) => {
      const s = norm(t).toLowerCase().replace(/ /g, "");
      const m = s.match(/x×x(?:is|=)(?:equalto)?(-?\d*)x([+-]\d+)?/);
      return m ? [m[1] === "" ? 1 : m[1] === "-" ? -1 : int(m[1]), m[2] ? int(m[2]) : 0] : null;
    },
    reject: ([m, c]) => ([...Array(9).keys()].map((k) => k - 4).filter((x) => x * x === m * x + c).length !== 2 ? "Only lines meeting y = x² at two whole numbers from −4 to 4 are supported." : null),
    prompt: ([m, c]) => `Try whole numbers x from −4 to 4. For which of them is x × x equal to ${m === 1 ? "" : m}x ${c < 0 ? "−" : "+"} ${Math.abs(c)}? Enter both, separated by a comma.`,
    solve: ([m, c]) => {
      const v = [...Array(9).keys()].map((k) => k - 4).filter((x) => x * x === m * x + c);
      return { steps: [{ id: "try", op: "evaluate", competency: "MATH.algebra.linear-equations", inputs: [m, c], value: v }], answer: v };
    },
    validate: ([m, c], v) => Array.isArray(v) && v.length === 2 && v.every((x) => x * x - m * x - c === 0),
    bugs: ([m, c]) => [{ id: "square-as-double", kind: "conceptual", competency: "MATH.algebra.variables", says: "x × x was worked out as x + x (doubling); x × x is x squared.", predict: [...Array(9).keys()].map((k) => k - 4).filter((x) => 2 * x === m * x + c) }].filter((b) => (b.predict as number[]).length > 0) as Bug[],
    variants: () => [[1, 2], [1, 6], [2, 3], [0, 4], [-1, 2], [3, -2]].filter(([m, c]) => [...Array(9).keys()].map((k) => k - 4).filter((x) => x * x === m * x + c).length === 2),
    stepWhy: () => ["The two sides are equal only at the x values where the graphs meet. Trying each whole number in the range finds them."],
    explain: (s) => `x × x = ${s.inputs[0]}x + ${s.inputs[1]} at x = ${show(s.value).replace(",", " and x = ")}`,
  },
  {
    id: "above",
    arity: 3,
    title: "Which graph is higher at a point",
    competency: "MATH.algebra.functions",
    type: "choice",
    // [m, c, t]: at x = t, is y = m x + c above y = x²?
    parse: () => null,
    reject: ([m, c, t]) => (m * t + c === t * t ? "The graphs meet there." : null),
    prompt: ([m, c, t]) => `At x = ${t}, which graph is higher: y = ${m === 1 ? "" : m}x ${c < 0 ? "−" : "+"} ${Math.abs(c)} or y = x²?`,
    solve: ([m, c, t]) => ({ steps: [{ id: "compare", op: "compare", competency: "MATH.algebra.functions", inputs: [m * t + c, t * t], value: m * t + c > t * t ? 0 : 1 }], answer: m * t + c > t * t ? 0 : 1 }),
    validate: ([m, c, t], v) => v === (m * t + c - t * t > 0 ? 0 : 1),
    bugs: () => [],
    variants: (p) => [[p[0], p[1], p[2] + 1]],
    stepWhy: () => ["The higher graph at a point is the one with the bigger y value there, so we work out both y values at that x."],
    explain: (s) => `Line: ${s.inputs[0]}; parabola: ${s.inputs[1]}`,
  },
  {
    id: "alp",
    arity: 2,
    title: "The area between a parabola and a line",
    competency: "MATH.calculus.area-integrals",
    type: "fraction",
    // [m, c]: the region x² ≤ y ≤ m x + c
    parse: (t) => {
      const s = norm(t).toLowerCase().replace(/ /g, "").replace(/x\^2/g, "x²");
      const m = s.match(/x²≤y≤(-?\d*)x([+-]\d+)?/) ?? s.match(/y=x²andy=(-?\d*)x([+-]\d+)?/) ?? s.match(/y=(-?\d*)x([+-]\d+)?andy=x²/);
      if (!m || !/area/.test(s)) return null;
      return [m[1] === "" ? 1 : m[1] === "-" ? -1 : int(m[1]), m[2] ? int(m[2]) : 0];
    },
    reject: ([m, c]) => {
      const d = m * m + 4 * c;
      return d <= 0 || !Number.isInteger(Math.sqrt(d)) || (m + Math.sqrt(d)) % 2 !== 0 ? "Only a line meeting y = x² at two whole-number points is supported." : null;
    },
    prompt: ([m, c]) => `Find the area of the region {(x, y) : x² ≤ y ≤ ${m === 1 ? "" : m}x ${c < 0 ? "−" : "+"} ${Math.abs(c)}}.`,
    solve: ([m, c]) => {
      const r = Math.sqrt(m * m + 4 * c);
      const [x1, x2] = [(m - r) / 2, (m + r) / 2];
      const F = (x: number) => (m * x * x) / 2 + c * x - (x * x * x) / 3;
      return {
        steps: [
          { id: "line-value", op: "evaluate", competency: "MATH.algebra.variables", inputs: [m, c, x2 + 1], value: m * (x2 + 1) + c },
          { id: "meet-try", op: "pair", competency: "MATH.algebra.linear-equations", inputs: ["try whole numbers"], value: [x1, x2] },
          { id: "meet", op: "pair", competency: "MATH.algebra.quadratics", inputs: [-m, -c], value: [x1, x2] },
          { id: "above", op: "compare", competency: "MATH.algebra.functions", inputs: [Math.floor((x1 + x2) / 2) > x1 ? Math.floor((x1 + x2) / 2) : (x1 + x2) / 2], value: 0 },
          { id: "area", op: "integrate", competency: "MATH.calculus.area-integrals", inputs: [x1, x2], value: F(x2) - F(x1) },
        ],
        answer: F(x2) - F(x1),
      };
    },
    validate: ([m, c], v) => {
      // Simpson's rule on the vertical gap, between intersections found by scanning integers
      const meet = [...Array(41).keys()].map((k) => k - 20).filter((x) => x * x === m * x + c);
      if (meet.length !== 2 || typeof v !== "number") return false;
      const [a, b] = meet;
      const g = (x: number) => m * x + c - x * x;
      const n = 200;
      const h = (b - a) / n;
      let s = g(a) + g(b);
      for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * g(a + i * h);
      return Math.abs((s * h) / 3 - v) < 1e-9;
    },
    bugs: ([m, c]) => {
      const r = Math.sqrt(m * m + 4 * c);
      const [x1, x2] = [(m - r) / 2, (m + r) / 2];
      const line = (x: number) => (m * x * x) / 2 + c * x;
      return [
        { id: "line-only", kind: "conceptual", competency: "MATH.calculus.area-integrals", says: "The area under the line was found; the region is between the line and the parabola.", predict: line(x2) - line(x1) },
        { id: "wrong-order", kind: "procedural", competency: "MATH.calculus.area-integrals", says: "The parabola was taken as the top curve; here the line is above, so the answer was negative.", predict: -((r * r * r) / 6) },
      ];
    },
    variants: (p) => [[1, 2], [1, 6], [2, 3], [0, 4], [1, 12], [3, 4]].filter((q) => q[0] !== p[0] || q[1] !== p[1]),
    stepWhy: (s) => (s.id === "line-value"
        ? ["Putting a value of x into the line's equation gives the line's height there, which shows where the line runs."]
        : s.id === "meet-try" || s.id === "meet"
          ? ["The region ends where the line and the parabola meet. Setting x² equal to the line gives those meeting points."]
          : s.id === "above"
            ? ["Between the meeting points one graph stays on top. Checking one x between them shows which, so we subtract the right way."]
            : ["Integrating top minus bottom between the meeting points adds up thin strips across the region, which gives its area."]),
    explain: (s) => s.id,
  },

  {
    id: "pow",
    contract: { kind: "value", statement: ([a, n]) => `${a}^${n}`, assumptions: ["whole-number power"], numbers: ([a, n]) => [a, n] },
    arity: 2,
    title: "A power of a whole number",
    competency: EXP,
    // level@1 (grade8-fix): working out a power such as 5³ or 2⁵ is Grade 7 (CBSE 7, TN 7): below-grade review for a Grade 8 learner
    grade: () => 7,
    skill: "MLY.pow.whole",
    type: "integer",
    mc: true,
    // [a, n]: a to the power n
    parse: (t) => {
      const m = unsup(norm(t)).replace(/ /g, "").match(/^(?:whatis)?(\d{1,2})(?:\^|tothepowerof|tothepower)(\d)(?:=\??)?\??$/i);
      return m ? [int(m[1]), int(m[2])] : null;
    },
    reject: ([a, n]) => (a < 2 || a > 12 || n < 2 || n > 5 || powerOf(a, n) > 100000 ? "Only powers aⁿ with 2 ≤ a ≤ 12, 2 ≤ n ≤ 5 (up to 100 000) are supported." : null),
    prompt: ([a, n]) => `${a}${String(n).replace(/./g, (c) => SUP[c])} = ?`,
    // step-model@1: a power is repeated multiplication, one multiplication at a time (a × a, then × a again …); the last is "power"
    solve: ([a, n]) => ({ steps: Array.from({ length: n - 1 }, (_, i) => ({ id: i === n - 2 ? "power" : `power${i + 2}`, op: "multiply", competency: EXP, inputs: [powerOf(a, i + 1), a], value: powerOf(a, i + 2) })), answer: powerOf(a, n) }),
    validate: ([a, n], v) => v === Number(BigInt(a) ** BigInt(n)),
    bugs: ([a, n]) => [
      powerSlip(a, n, a * n, "conceptual"),
      { id: "one-factor-short", kind: "procedural", competency: EXP, says: `One factor too few was multiplied: ${a} must appear ${n} times.`, predict: powerOf(a, n - 1) },
      { id: "add-for-power", kind: "conceptual", competency: EXP, says: "The two numbers were added; a power is repeated multiplication.", predict: a + n },
    ],
    variants: (p) => pairs(p, [[2, 9], [2, 4]], ([a, n]) => powerOf(a, n) <= 1300),
    stepWhy: () => ["A power means multiplying the base by itself. The small raised number says how many times the base is used."],
    explain: (s) => (s.id === "power2" || (s.id === "power" && s.inputs[0] === s.inputs[1]) ? `Two ${s.inputs[1]}s multiplied: ${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)}` : `One more ${s.inputs[1]}: ${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)}`),
  },
  {
    id: "dist",
    arity: 2,
    title: "Expanding a(x + b)",
    competency: "MATH.algebra.identities-intro",
    skill: "MLY.alg.distributive",
    type: "integer",
    mc: true,
    // [a, b]: a(x + b) = ax + □
    parse: (t) => {
      const m = norm(t).toLowerCase().replace(/ /g, "").match(/^(?:expand:?)?(\d{1,2})\(x\+(\d{1,2})\)(?:=\d*x\+(?:□|\?|_+))?\??$/);
      return m ? [int(m[1]), int(m[2])] : null;
    },
    reject: ([a, b]) => (a < 2 || a > 12 || b < 1 || b > 12 ? "Only a(x + b) with whole numbers 2 ≤ a ≤ 12 and 1 ≤ b ≤ 12 is supported." : null),
    prompt: ([a, b]) => `Expand the bracket: ${a}(x + ${b}) = ${a}x + □. What number goes in the box?`,
    solve: ([a, b]) => ({ steps: [{ id: "x-term", op: "distribute to variable", competency: "MATH.algebra.identities-intro", inputs: [a, "x"], value: a }, mul(a, b, MT, "constant")], answer: a * b }),
    validate: ([a, b], v) => {
      // the two sides agree at x = 3 and x = 7, by repeated addition of the bracket
      const left = (x: number) => [...Array(a)].reduce((s) => s + (x + b), 0);
      return typeof v === "number" && left(3) === a * 3 + v && left(7) === a * 7 + v;
    },
    bugs: ([a, b]) => [
      { id: "first-term-only", kind: "procedural", competency: "MATH.algebra.identities-intro", says: `Only the x was multiplied by ${a}; the number outside multiplies every term in the bracket.`, predict: b },
      { ...addForMul(a, b), says: `${a} and ${b} were added; the bracket means ${a} × ${b}.` },
      factSlip(a, b),
    ],
    variants: (p) => pairs(p, [[2, 9], [2, 9]], ([a, b]) => a !== b),
    stepWhy: (s) => (s.id === "x-term"
        ? ["The number outside the bracket multiplies everything inside it, so it multiplies x."]
        : ["It also multiplies the number inside the bracket."]),
    explain: (s) => (s.id === "x-term" ? `Distribute the outside number to x to make ${s.inputs[0]}x.` : `Multiply the outside number by the constant: ${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)}.`),
  },
  {
    id: "expand",
    arity: 2,
    title: "Expanding (x + a)(x + b)",
    competency: "MATH.algebra.identities",
    skill: "MLY.alg.expand-binomials",
    type: "integer",
    mc: true,
    // [a, b]: (x + a)(x + b) = x² + □x + ab
    parse: (t) => {
      const m = norm(t).toLowerCase().replace(/ /g, "").match(/^(?:expand:?)?\(x([+-]\d{1,2})\)\(x([+-]\d{1,2})\)/);
      return m ? [int(m[1]), int(m[2])] : null;
    },
    reject: ([a, b]) => (a === 0 || b === 0 || Math.abs(a) > 12 || Math.abs(b) > 12 || a + b === 0 ? "Only (x + a)(x + b) with non-zero whole numbers up to 12 and a + b not 0 is supported." : null),
    prompt: ([a, b]) => `Expand (x ${signed(a)})(x ${signed(b)}) = x² + □x ${signed(a * b)}. What number goes in the box (it may be negative)?`,
    solve: ([a, b]) => ({ steps: [{ id: "outer", op: "form outer term", competency: "MATH.algebra.identities", inputs: ["x", b], value: b }, { id: "inner", op: "form inner term", competency: "MATH.algebra.identities", inputs: [a, "x"], value: a }, { id: "collect", op: "add", competency: "MATH.number.integer-add", inputs: [a, b], value: a + b }], answer: a + b }),
    validate: ([a, b], v) => typeof v === "number" && [2, 5].every((x) => (x + a) * (x + b) === x * x + v * x + a * b),
    bugs: ([a, b]) => [
      { id: "product-for-sum", kind: "conceptual", competency: "MATH.algebra.identities", says: `The two numbers were multiplied for the x term; ${a} × ${b} is the number at the end, and the x term collects ${a}x and ${b}x.`, predict: a * b },
      { id: "one-cross-term", kind: "procedural", competency: "MATH.algebra.identities", says: "Only one of the two middle products was kept; both x × b and a × x give an x term.", predict: [a, b] },
      ...(Math.sign(a) !== Math.sign(b) ? [{ id: "sign-slip", kind: "prerequisite" as const, competency: "MATH.number.integer-add", says: `${a} + ${b} was worked out without the signs; adding numbers with different signs is a difference.`, predict: Math.abs(a) + Math.abs(b) === a + b ? -(a + b) : Math.sign(a + b) * (Math.abs(a) + Math.abs(b)) }] : []),
    ],
    variants: (p) => pairs(p, [[-5, 5], [-5, 5]], ([a, b]) => a !== 0 && b !== 0 && a < b && a + b !== 0),
    stepWhy: (s) => (s.id === "collect"
        ? ["The two x terms are like terms, so they can be added into one."]
        : ["Each term in one bracket multiplies each term in the other. These are the two products that give x terms."]),
    explain: (s) => s.id === "collect" ? `Add the two coefficients to get ${s.value} for the x term.` : `Distribute to get the corresponding term with coefficient ${s.value}.`,
  },
  {
    id: "dpow",
    arity: 3,
    title: "The derivative of k xⁿ at a point",
    competency: "MATH.calculus.derivative-rules",
    skill: "MLY.calc.power-derivative",
    type: "integer",
    mc: true,
    // [k, n, t]: f(x) = k xⁿ, f′(t)
    parse: (t) => {
      const m = unsup(norm(t)).replace(/ /g, "").match(/f\(x\)=(\d*)x(?:\^(\d))?[.,;]?(?:whatis|find)?f['′]\((-?\d{1,2})\)/i);
      return m ? [m[1] ? int(m[1]) : 1, m[2] ? int(m[2]) : 1, int(m[3])] : null;
    },
    reject: ([k, n, t]) => (k < 1 || k > 9 || n < 2 || n > 5 || t < 1 || t > 4 || k * n * powerOf(t, n - 1) > 5000 ? "Only f(x) = k xⁿ with 1 ≤ k ≤ 9, 2 ≤ n ≤ 5 and f′(t) at a whole number 1 ≤ t ≤ 4 is supported." : null),
    prompt: ([k, n, t]) => `f(x) = ${coef(k)}${xp(n)}. What is f′(${t})?`,
    solve: ([k, n, t]) => ({ steps: [{ id: "rule", op: "multiply", competency: "MATH.calculus.derivative-rules", inputs: [k, n], value: k * n }, { id: "power", op: "evaluate", competency: EXP, inputs: [t, n - 1], value: powerOf(t, n - 1) }, mul(k * n, powerOf(t, n - 1), MT, "value")], answer: k * n * powerOf(t, n - 1) }),
    validate: ([k, n, t], v) => {
      // a central difference of f itself, not the rule
      const f = (x: number) => k * x ** n;
      const h = 1e-4;
      return typeof v === "number" && Math.abs((f(t + h) - f(t - h)) / (2 * h) - v) < 1e-3 * Math.max(1, Math.abs(v));
    },
    bugs: ([k, n, t]) => [
      { id: "power-not-lowered", kind: "procedural", competency: "MATH.calculus.derivative-rules", says: "The power was not lowered: the derivative of xⁿ is n xⁿ⁻¹.", predict: k * n * powerOf(t, n) },
      { id: "power-not-multiplied", kind: "procedural", competency: "MATH.calculus.derivative-rules", says: "The power was lowered but not brought down as a factor: the derivative of xⁿ is n xⁿ⁻¹.", predict: k * powerOf(t, n - 1) },
      { id: "value-not-slope", kind: "conceptual", competency: "MATH.calculus.derivative-rules", says: "The function's value was found, not its rate of change (the derivative).", predict: k * powerOf(t, n) },
      ...(n - 1 >= 2 && t >= 2 ? [powerSlip(t, n - 1, k * n * t * (n - 1))] : []),
    ],
    variants: (p) => pairs(p, [[1, 4], [2, 4], [1, 3]], ([k, n, t]) => k * n * powerOf(t, n - 1) <= 400),
    stepWhy: (s) => (s.id === "rule"
        ? ["The power rule: to differentiate xⁿ, bring the power n down in front and lower the power by 1."]
        : s.id === "power"
          ? ["The derivative is a formula in x. To find its value at a point, we put that x into the power part."]
          : ["Multiplying the number in front by that power gives the slope at the point."]),
    explain: (s) => (s.id === "rule" ? `Bring the power down: ${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)}` : s.id === "power" ? `${s.inputs[0]}${sup(s.inputs[1])} = ${show(s.value)}` : `${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)}`),
  },
  {
    id: "pint",
    arity: 4,
    title: "The definite integral of k xⁿ",
    competency: "MATH.calculus.indefinite-integrals",
    skill: "MLY.calc.power-antiderivative",
    type: "fraction",
    mc: true,
    // [a, b, k, n]: ∫ from a to b of k xⁿ dx
    parse: (t) => {
      const s = unsup(norm(t).toLowerCase()).replace(/ /g, "");
      const m = s.match(/^(?:∫|integral)(?:from)?(\d)to(\d)(?:of)?(\d{0,2})x(?:\^(\d))?dx(?:=\??)?\??$/);
      return m ? [int(m[1]), int(m[2]), m[3] ? int(m[3]) : 1, m[4] ? int(m[4]) : 1] : null;
    },
    reject: ([a, b, k, n]) => (a < 0 || b <= a || b > 4 || k < 1 || k > 12 || n < 1 || n > 3 ? "Only ∫ from a to b of k xⁿ dx with 0 ≤ a < b ≤ 4, 1 ≤ k ≤ 12 and n = 1, 2 or 3 is supported." : null),
    prompt: ([a, b, k, n]) => `∫ from ${a} to ${b} of ${coef(k)}${xp(n)} dx = ? (A fraction is fine.)`,
    solve: ([a, b, k, n]) => {
      const F = (x: number) => (k * powerOf(x, n + 1)) / (n + 1);
      return { steps: [{ id: "new-power", op: "add", competency: "MATH.calculus.indefinite-integrals", inputs: [n, 1], value: n + 1 }, { id: "antiderivative", op: "integrate", competency: "MATH.calculus.indefinite-integrals", inputs: [k, n + 1], value: k / (n + 1) }, { id: "upper", op: "evaluate", competency: EXP, inputs: [b, n + 1], value: powerOf(b, n + 1) }, { id: "lower", op: "evaluate", competency: EXP, inputs: [a, n + 1], value: powerOf(a, n + 1) }, ...fAt("upper", k, powerOf(b, n + 1), n + 1, "MATH.calculus.definite-integrals"), ...fAt("lower", k, powerOf(a, n + 1), n + 1, "MATH.calculus.definite-integrals"), { id: "difference", op: "subtract", competency: "MATH.calculus.definite-integrals", inputs: [F(b), F(a)], value: F(b) - F(a) }], answer: F(b) - F(a) };
    },
    validate: ([a, b, k, n], v) => typeof v === "number" && near(simpson((x) => k * x ** n, a, b, 200), v),
    bugs: ([a, b, k, n]) => [
      { id: "no-divide", kind: "procedural", competency: "MATH.calculus.indefinite-integrals", says: "The power was raised but not divided by: ∫ xⁿ dx = xⁿ⁺¹ ⁄ (n + 1).", predict: k * (powerOf(b, n + 1) - powerOf(a, n + 1)) },
      { id: "differentiated", kind: "conceptual", competency: "MATH.calculus.indefinite-integrals", says: "The function was differentiated instead of integrated: integrating raises the power.", predict: k * n * (powerOf(b, n - 1) - powerOf(a, n - 1)) },
      { id: "power-not-raised", kind: "procedural", competency: "MATH.calculus.indefinite-integrals", says: "It was divided by the power without raising it: xⁿ becomes xⁿ⁺¹ ⁄ (n + 1).", predict: (k * (powerOf(b, n) - powerOf(a, n))) / n },
      ...(a > 0 ? [{ id: "ignore-lower-limit", kind: "conceptual" as const, competency: "MATH.calculus.definite-integrals", says: "Only the upper limit was used; the answer is F(upper) − F(lower).", predict: (k * powerOf(b, n + 1)) / (n + 1) }] : []),
      ...(b >= 2 ? [powerSlip(b, n + 1, (k * ((n + 1) * b - (n + 1) * a)) / (n + 1))] : []),
    ],
    variants: (p) => pairs(p, [[0, 1], [2, 3], [1, 6], [1, 3]], () => true),
    stepWhy: (s) => (s.id === "new-power"
        ? ["The power rule integrates xⁿ to xⁿ⁺¹ ⁄ (n + 1), so we first find the new power, one more than the old."]
        : s.id === "antiderivative"
        ? ["Integrating undoes differentiating. Raising the power by 1 and dividing by the new power gives a function whose derivative is the one we started with."]
        : s.id === "difference"
          ? ["A definite integral is the antiderivative at the top limit minus its value at the bottom limit."]
          : /^F-|^k-/.test(s.id)
            ? [s.id.startsWith("k-") ? "The antiderivative keeps the number in front, so multiply the power by it." : "The antiderivative divides by the new power, so divide to get its value at this limit."]
            : ["We need the antiderivative's value at each limit, so we put that limit into the power."]),
    explain: (s) => (s.id === "new-power" ? `Integrating a power raises it by one: the new power is ${s.inputs[0]} + 1 = ${s.value}` : s.id === "antiderivative" ? `Raise the power and divide: F(x) = ${s.inputs[0]}x${sup(s.inputs[1])} ⁄ ${s.inputs[1]}` : s.id === "difference" ? `F(upper) − F(lower) = ${show(s.inputs[0] as number)} − ${show(s.inputs[1] as number)} = ${show(s.value)}` : s.id.startsWith("k-") ? `Times the number in front: ${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)}` : s.id.startsWith("F-") ? `F at the ${s.id.slice(2)} limit: ${s.inputs[0]} ÷ ${s.inputs[1]} = ${show(s.value)}` : `${s.inputs[0]}${sup(s.inputs[1])} = ${show(s.value)}`),
  },
  {
    id: "subst",
    arity: 4,
    title: "An integral by substitution",
    competency: "MATH.calculus.integration-methods",
    skill: "MLY.calc.substitution",
    type: "fraction",
    mc: true,
    // [a, b, c, n]: ∫ from a to b of 2x (x² + c)ⁿ dx
    parse: (t) => {
      const s = unsup(norm(t).toLowerCase()).replace(/ /g, "").replace(/·|\*/g, "");
      const m = s.match(/^(?:∫|integral)(?:from)?(\d)to(\d)(?:of)?2x\(x\^2\+(\d)\)(?:\^(\d))?dx(?:=\??)?\??$/);
      return m ? [int(m[1]), int(m[2]), int(m[3]), m[4] ? int(m[4]) : 1] : null;
    },
    reject: ([a, b, c, n]) => (a < 0 || b <= a || b > 3 || c < 1 || c > 4 || n < 1 || n > 3 ? "Only ∫ from a to b of 2x(x² + c)ⁿ dx with 0 ≤ a < b ≤ 3, 1 ≤ c ≤ 4 and n = 1, 2 or 3 is supported." : null),
    prompt: ([a, b, c, n]) => `∫ from ${a} to ${b} of 2x(x² + ${c})${n === 1 ? "" : String(n).replace(/./g, (d) => SUP[d])} dx = ? (A fraction is fine.)`,
    solve: ([a, b, c, n]) => {
      const [u1, u2] = [a * a + c, b * b + c];
      const v = (powerOf(u2, n + 1) - powerOf(u1, n + 1)) / (n + 1);
      return { steps: [{ id: "u-limits", op: "evaluate", competency: "MATH.algebra.variables", inputs: [a, b, c], value: [u1, u2] }, { id: "new-power", op: "add", competency: "MATH.calculus.indefinite-integrals", inputs: [n, 1], value: n + 1 }, { id: "antiderivative", op: "integrate", competency: "MATH.calculus.indefinite-integrals", inputs: [n, n + 1], value: 1 / (n + 1) }, { id: "upper", op: "evaluate", competency: EXP, inputs: [u2, n + 1], value: powerOf(u2, n + 1) }, { id: "lower", op: "evaluate", competency: EXP, inputs: [u1, n + 1], value: powerOf(u1, n + 1) }, { id: "difference", op: "subtract", competency: "MATH.calculus.integration-methods", inputs: [powerOf(u2, n + 1), powerOf(u1, n + 1)], value: powerOf(u2, n + 1) - powerOf(u1, n + 1) }, { id: "share", op: "write-over", competency: "MATH.calculus.integration-methods", inputs: [powerOf(u2, n + 1) - powerOf(u1, n + 1), n + 1], value: v }], answer: v };
    },
    validate: ([a, b, c, n], v) => typeof v === "number" && near(simpson((x) => 2 * x * (x * x + c) ** n, a, b), v, 1e-9),
    bugs: ([a, b, c, n]) => {
      const [u1, u2] = [a * a + c, b * b + c];
      return [
        { id: "limits-not-changed", kind: "procedural", competency: "MATH.calculus.integration-methods", says: `The old limits were used for u: when x goes from ${a} to ${b}, u = x² + ${c} goes from ${u1} to ${u2}.`, predict: (powerOf(b, n + 1) - powerOf(a, n + 1)) / (n + 1) },
        { id: "no-divide", kind: "procedural", competency: "MATH.calculus.indefinite-integrals", says: "The power was raised but not divided by: ∫ uⁿ du = uⁿ⁺¹ ⁄ (n + 1).", predict: powerOf(u2, n + 1) - powerOf(u1, n + 1) },
        { id: "extra-half", kind: "conceptual", competency: "MATH.calculus.integration-methods", says: "It was divided by 2 for du = 2x dx, but the 2x is already in the integral: 2x dx is exactly du.", predict: (powerOf(u2, n + 1) - powerOf(u1, n + 1)) / (2 * (n + 1)) },
        ...(u2 <= 12 && n + 1 <= 5 ? [powerSlip(u2, n + 1, u2 - u1)] : []),
      ];
    },
    variants: (p) => pairs(p, [[0, 1], [1, 2], [1, 3], [1, 2]], ([a, b]) => b > a),
    stepWhy: (s) => (s.id === "u-limits"
        ? ["Changing the variable to u means the limits must change too, so we find the u value at each x limit."]
        : s.id === "new-power"
          ? ["The power rule integrates uⁿ to uⁿ⁺¹ ⁄ (n + 1), so we first find the new power, one more than the old."]
        : s.id === "antiderivative"
          ? ["2x dx is exactly du, so the integral becomes a simple power of u, which we integrate by the power rule."]
          : s.id === "difference"
            ? ["A definite integral is the antiderivative at the top limit minus its value at the bottom limit."]
            : s.id.startsWith("F-")
              ? ["The antiderivative divides by the new power, so divide to get its value at this u limit."]
              : ["We need the antiderivative's value at each u limit."]),
    explain: (s) => (s.id === "new-power" ? `Integrating a power raises it by one: the new power is ${s.inputs[0]} + 1 = ${s.value}` : s.id === "u-limits" ? `Let u = x² + ${s.inputs[2]}: x = ${s.inputs[0]} gives u = ${(s.value as number[])[0]}, x = ${s.inputs[1]} gives u = ${(s.value as number[])[1]}` : s.id === "antiderivative" ? `2x dx = du, so the integral is ∫ u${sup(s.inputs[0])} du = u${sup(s.inputs[1])} ⁄ ${s.inputs[1]}` : s.id === "difference" ? `Top limit's power take away the bottom limit's: ${show(s.inputs[0] as number)} − ${show(s.inputs[1] as number)} = ${show(s.value)}` : s.id === "share" ? `Both values are divided by ${s.inputs[1]}, so divide once at the end: ${s.inputs[0]} ÷ ${s.inputs[1]} = ${show(s.value)}` : `${s.inputs[0]}${sup(s.inputs[1])} = ${show(s.value)}`),
  },
  {
    id: "disc",
    arity: 2,
    title: "How many real solutions a quadratic has",
    competency: "MATH.algebra.quadratic-discriminant",
    type: "integer",
    mc: true,
    // [p, q]: x² + p x + q = 0
    parse: (t) => {
      const s = unsup(norm(t).toLowerCase()).replace(/ /g, "");
      const m = s.match(/howmany(?:real)?(?:solutions|roots).*x\^2([+-]\d*)x([+-]\d+)=0/);
      if (!m) return null;
      const c = m[1] === "+" ? 1 : m[1] === "-" ? -1 : int(m[1]);
      return [c, int(m[2])];
    },
    reject: ([p, q]) => (Math.abs(p) > 12 || Math.abs(q) > 40 || p === 0 || q === 0 ? "Only x² + px + q = 0 with whole numbers p and q not 0, |p| ≤ 12 and |q| ≤ 40 is supported." : null),
    prompt: ([p, q]) => `How many different real solutions does x² ${signed(p)}x ${signed(q)} = 0 have? (0, 1 or 2)`.replace(/ ([+−]) 1x/, " $1 x"),
    solve: ([p, q]) => {
      const d = p * p - 4 * q;
      const count = d > 0 ? 2 : d === 0 ? 1 : 0;
      // exposed@3: b² is b × b, worked as its own step (two negatives make a positive) before the method's own b² step
      return { steps: [mul(p, p, MT, "b-times-b"), { id: "square", op: "evaluate", competency: EXP, inputs: [p, 2], value: p * p }, { ...mul(4, q, MT, "four-q"), ifSignLost: String(p * p - Math.abs(4 * q) > 0 ? 2 : p * p === Math.abs(4 * q) ? 1 : 0) }, { id: "discriminant", op: "subtract", competency: "MATH.number.integer-add", inputs: [p * p, 4 * q], value: d }, { id: "count", op: "compare", competency: "MATH.algebra.quadratic-discriminant", inputs: [d], value: count }], answer: count };
    },
    // independent: the lowest point of y = x² + px + q, by evaluating the function at its axis of symmetry
    validate: ([p, q], v) => {
      const low = (-p / 2) ** 2 + p * (-p / 2) + q;
      return v === (low < 0 ? 2 : low === 0 ? 1 : 0);
    },
    bugs: ([p, q]) => {
      const count = (d: number) => (d > 0 ? 2 : d === 0 ? 1 : 0);
      const right = count(p * p - 4 * q);
      return [
        { id: "forgot-four", kind: "procedural", competency: "MATH.algebra.quadratic-discriminant", says: "The discriminant was taken as b² − c; it is b² − 4ac.", predict: count(p * p - q) },
        { id: "minus-c-sign", kind: "prerequisite", competency: "MATH.number.integer-add", says: "The sign of −4ac was lost when c is negative: − 4 × (a negative number) adds.", predict: q < 0 ? count(p * p + 4 * q) : null },
        { id: "negative-square", kind: "prerequisite", competency: EXP, says: "b² was taken as negative for a negative b; a square is never negative.", predict: p < 0 ? count(-(p * p) - 4 * q) : null },
      ].filter((x) => x.predict !== null && x.predict !== right) as Bug[];
    },
    variants: (p) => pairs(p, [[-6, 6], [-9, 9]], ([pp, qq]) => pp !== 0 && qq !== 0),
    stepWhy: (s) => (s.id === "b-times-b"
        ? ["The discriminant b² − 4ac decides how many real solutions there are, so we work out each part. b² means b multiplied by itself; two negative numbers multiply to a positive one."]
        : s.id === "square"
        ? ["So b² is that product. A square is never negative."]
        : s.id === "four-q"
          ? ["Next is the 4ac part of b² − 4ac."]
          : s.id === "discriminant"
            ? ["The discriminant is the part under the square root in the quadratic formula."]
            : ["A positive discriminant gives two real solutions, zero gives one, and a negative one gives none, because a negative number has no real square root."]),
    explain: (s) => (s.id === "b-times-b" ? `b × b = ${par(s.inputs[0])} × ${par(s.inputs[1])} = ${show(s.value)}` : s.id === "square" ? `b² = ${par(s.inputs[0])}² = ${show(s.value)}` : s.id === "four-q" ? `4ac = 4 × ${par(s.inputs[1])} = ${neg(show(s.value))}` : s.id === "discriminant" ? `b² − 4ac = ${s.inputs[0]} − ${par(s.inputs[1])} = ${neg(show(s.value))}` : `${show(s.inputs[0] as number)} is ${(s.inputs[0] as number) > 0 ? "positive: two solutions" : s.inputs[0] === 0 ? "zero: one solution" : "negative: no real solutions"}`),
    teach: {
      idea: "The discriminant b² − 4ac of ax² + bx + c = 0 decides how many real solutions there are: positive, two; zero, one; negative, none.",
      method: "Work out b², then 4ac with each sign kept, then subtract, and read the sign of the result.",
      // stage 2: two, one and no real solutions are practised as different cases (the lesson's text comes from its blueprint)
      caseOf: ([p, q]) => (p * p - 4 * q > 0 ? "two" : p * p - 4 * q === 0 ? "one" : "none"),
    },
  },
  // ======================================================== families@2: families for curriculum coverage (each with an
  // approved generation domain, a difficulty rule and teaching hints; reviewed as a whole, see spec.ts)
  {
    id: "rperim",
    arity: 2,
    title: "The perimeter of a rectangle",
    competency: "MATH.measurement.rectangle-perimeter",
    type: "integer",
    mc: true,
    parse: () => null,
    reject: ([l, w]) => (l < 1 || w < 1 || l > 20 || w > 20 || l === w ? "Only rectangles (not squares) with whole-number sides up to 20 are supported." : null),
    prompt: ([l, w]) => `A rectangle is ${l} cm long and ${w} cm wide. What is its perimeter in centimetres?`,
    figure: ([l, w]) => ({ type: "shape", kind: "rectangle", outline: true, lengths: [`${l} cm`, `${w} cm`] }),
    solve: ([l, w]) => ({ steps: [
      { id: "pair", op: "add", competency: "MATH.number.addition", inputs: [l, w], value: l + w, justification: { rule: "additive-combination" as const, what: "one length and one width of the rectangle", parts: [l, w] } },
      { id: "double", op: "multiply", competency: "MATH.measurement.rectangle-perimeter", inputs: [2, l + w], value: 2 * (l + w), justification: { rule: "scaling" as const, factor: 2, what: "half-perimeter (the rectangle has two pairs of equal sides)" } },
    ], answer: 2 * (l + w) }),
    // walk once around the outside, one unit edge at a time
    validate: ([l, w], v) => {
      let n = 0;
      for (const side of [l, w, l, w]) for (let i = 0; i < side; i++) n++;
      return v === n;
    },
    bugs: ([l, w]) => [
      { id: "area-for-perimeter", kind: "conceptual", competency: "MATH.measurement.rectangle-perimeter", says: "The space inside (area) was found; the perimeter is the distance around the edge.", predict: l * w },
      { id: "two-sides-only", kind: "procedural", competency: "MATH.measurement.rectangle-perimeter", says: "Only two sides were added; a rectangle has four sides, two of each length.", predict: l + w },
      { id: "three-sides", kind: "procedural", competency: "MATH.measurement.rectangle-perimeter", says: "One side was left out; go all the way around: four sides.", predict: 2 * l + w },
    ],
    variants: (p) => pairs(p, [[2, 12], [1, 9]], ([l, w]) => l > w),
    stepWhy: (s) => (s.id === "pair"
        ? ["A rectangle has two lengths and two widths, so going round is one length and one width, twice."]
        : ["The other half of the way round is the same, so we double the pair."]),
    explain: (s) => (s.id === "pair" ? `One length and one width: ${s.inputs[0]} + ${s.inputs[1]} = ${show(s.value)}` : `Twice round that pair: 2 × ${s.inputs[1]} = ${show(s.value)}`),
    domain: [[2, 20], [1, 19]],
    keep: ([l, w]) => l > w,
    difficulty: ([l, w]) => (l + w <= 12 ? 1 : l + w <= 24 ? 2 : 3),
    teach: { visual: ([l, w]) => ({ type: "shape", kind: "rectangle", outline: true, lengths: [`${l} cm`, `${w} cm`] }), idea: "The perimeter is the distance all the way around a shape: add the lengths of every side.", method: "A rectangle has two lengths and two widths: add one length and one width, then double." },
  },
  {
    id: "mmul",
    contract: { kind: "value", statement: ([a, b]) => `${a}*${b}` },
    arity: 2,
    title: "Multiplying a two-digit number by a one-digit number",
    // level@1: two-digit × one-digit is Grade 4 work (review for older learners)
    grade: () => 4,
    competency: "MATH.number.multi-multiplication",
    type: "integer",
    mc: true,
    parse: () => null,
    reject: ([a, b]) => (a < 12 || a > 99 || b < 2 || b > 9 || a % 10 === 0 ? "Only a two-digit number (not a multiple of 10) times 2 to 9 is supported." : null),
    prompt: ([a, b]) => `${a} × ${b} = ?`,
    solve: ([a, b]) => {
      const t = Math.floor(a / 10) * 10;
      const o = a % 10;
      return { steps: [mul(t, b, MT, "tens"), mul(o, b, MT, "ones"), { id: "sum", op: "add", competency: "MATH.number.multi-multiplication", inputs: [t * b, o * b], value: a * b }], answer: a * b };
    },
    validate: ([a, b], v) => v === [...Array(b)].reduce((s) => s + a, 0),
    bugs: ([a, b]) => {
      const t = Math.floor(a / 10);
      const o = a % 10;
      return [
        { id: "lost-carry", kind: "procedural", competency: "MATH.number.multi-multiplication", says: "The tens carried from the ones were not added: they belong in the tens column.", predict: t * b * 10 + ((o * b) % 10) },
        { id: "tens-as-ones", kind: "conceptual", competency: "MATH.number.multi-multiplication", says: `The tens digit was multiplied as if it were ${t}, not ${t * 10}: each digit's place value counts.`, predict: t * b + o * b },
        factSlip(o, b, 1, t * 10 * b),
      ];
    },
    variants: (p) => pairs(p, [[12, 49], [2, 9]], ([a]) => a % 10 !== 0).slice(0, 80),
    stepWhy: (s) => (s.id === "sum"
        ? ["Multiplying each part and adding the answers gives the same as multiplying the whole number."]
        : ["Splitting a number into tens and ones makes each multiplication easy."]),
    explain: (s) => (s.id === "sum" ? `${s.inputs[0]} + ${s.inputs[1]} = ${show(s.value)}` : `${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)}`),
    domain: [[12, 99], [2, 9]],
    difficulty: ([a, b]) => ((a % 10) * b < 10 ? 1 : a < 50 ? 2 : 3),
    teach: { idea: "Split the two-digit number into tens and ones, multiply each part, then add.", method: "Multiply the tens by the one-digit number, then multiply the ones by it, then add the two answers. Any tens in the ones answer join the tens." },
  },
  {
    id: "divr",
    arity: 2,
    title: "The remainder of a division",
    competency: "MATH.number.division-remainders",
    // level@1: division with a remainder is Grade 3–4 work (review for older learners)
    grade: () => 3,
    type: "integer",
    mc: true,
    parse: () => null,
    reject: ([n, d]) => (n < 10 || n > 99 || d < 2 || d > 9 || n % d === 0 || n < d * 2 ? "Only two-digit numbers divided by 2 to 9 with a remainder are supported." : null),
    prompt: ([n, d]) => `${n} ÷ ${d} = ${Math.floor(n / d)} remainder □. What is the remainder?`,
    solve: ([n, d]) => {
      const q = Math.floor(n / d);
      return { steps: [mul(q, d, MT, "groups"), { id: "left", op: "subtract", competency: wholeStepSkill("subtract", "MATH.number.division-remainders", n, q * d), inputs: [n, q * d], value: n - q * d }], answer: n - q * d };
    },
    validate: ([n, d], v) => {
      let r = n;
      while (r >= d) r -= d; // take away groups of d
      return v === r;
    },
    bugs: ([n, d]) => {
      const q = Math.floor(n / d);
      return [
        { id: "quotient-as-remainder", kind: "conceptual", competency: "MATH.number.division-remainders", says: "The number of groups was given; the remainder is what is left over after the groups.", predict: q },
        { id: "remainder-too-big", kind: "procedural", competency: "MATH.number.division-remainders", says: `One group too few was taken: a remainder is always less than ${d}.`, predict: n - (q - 1) * d },
        // a slip in the times-table fact q × d, which gives a remainder that is still possible (0 to d − 1)
        ...(q <= 12 ? [{ ...factSlip(q, d, -1, n), predict: neighbours(q, d).map((v) => n - v).filter((r) => r >= 0 && r < d && r !== n - q * d) }].filter((b) => (b.predict as number[]).length > 0) : []),
      ];
    },
    variants: (p) => pairs(p, [[20, 60], [3, 9]], ([n, d]) => n % d !== 0).slice(0, 80),
    stepWhy: (s) => (s.id === "groups"
        ? ["We make as many whole groups as we can without going over the number."]
        : ["A remainder is what is left when no more whole groups fit."]),
    explain: (s) => (s.id === "groups" ? `${s.inputs[0]} groups of ${s.inputs[1]} make ${show(s.value)}` : `${s.inputs[0]} − ${s.inputs[1]} = ${show(s.value)} left over`),
    domain: [[10, 99], [2, 9]],
    difficulty: ([n, d]) => (d <= 5 && n < 50 ? 1 : d <= 7 ? 2 : 3),
    teach: { idea: "Dividing makes equal groups; the remainder is what is left when no more full groups fit.", method: "Find the biggest multiple of the divisor that fits, then subtract it from the number." },
  },
  {
    id: "ldiv",
    contract: { kind: "value", statement: ([q, d]) => `${q * d}/${d}` },
    arity: 2,
    title: "Dividing a number exactly",
    competency: "MATH.number.long-division",
    type: "integer",
    mc: true,
    parse: () => null,
    // [q, d]: (q × d) ÷ d
    reject: ([q, d]) => (q < 12 || q > 99 || d < 2 || d > 9 ? "Only a two-digit answer, dividing by 2 to 9, is supported." : null),
    prompt: ([q, d]) => `${q * d} ÷ ${d} = ?`,
    solve: ([q, d]) => {
      const t = Math.floor(q / 10) * 10;
      // a multiple of ten: the first chunk is the whole answer
      if (q === t) return { steps: [mul(t, d, MT, "tens"), { id: "whole", op: "evaluate", competency: "MATH.number.long-division", inputs: [q * d, d], value: q }], answer: q };
      return { steps: [mul(t, d, MT, "tens"), { id: "rest", op: "subtract", competency: "MATH.number.long-division", inputs: [q * d, t * d], value: q * d - t * d }, { id: "ones", op: "divide", competency: MT, inputs: [q * d - t * d, d], value: q - t }, { id: "sum", op: "add", competency: "MATH.number.long-division", inputs: [t, q - t], value: q }], answer: q };
    },
    validate: ([q, d], v) => {
      let n = q * d;
      let k = 0;
      while (n > 0) (n -= d), k++; // count the groups
      return v === k && n === 0;
    },
    bugs: ([q, d]) => [
      { id: "dropped-zero", kind: "procedural", competency: "MATH.number.long-division", says: "A zero in the answer was left out: when the divisor does not go into a step, write 0 there.", predict: q % 10 === 0 ? Math.floor(q / 10) : null },
      { id: "digits-reversed", kind: "procedural", competency: "MATH.number.long-division", says: "The digits of the answer were written in the wrong order: the first step gives the tens.", predict: q % 10 !== 0 && Math.floor(q / 10) !== q % 10 ? (q % 10) * 10 + Math.floor(q / 10) : null },
      { id: "one-group-off", kind: "recall", competency: MT, says: `A multiplication fact with ${d} slipped by one group.`, predict: [q + 1, q - 1] },
    ].filter((b) => b.predict !== null) as Bug[],
    variants: (p) => pairs(p, [[12, 40], [2, 9]], () => true).slice(0, 80),
    stepWhy: (s) => (s.id === "tens"
        ? ["Long division shares the big part first. We take out as many tens of the divisor as fit."]
        : s.id === "rest"
          ? ["Taking away what has been shared shows how much is still to divide."]
          : s.id === "ones"
            ? ["The part that is left is small enough to divide in one step."]
            : s.id === "whole"
              ? ["Putting the parts of the answer together gives the whole quotient."]
              : ["The answer is the tens part and the ones part added together."]),
    explain: (s) => (s.id === "tens" ? `${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)}` : s.id === "whole" ? `So ${s.inputs[0]} ÷ ${s.inputs[1]} = ${show(s.value)}` : s.id === "rest" ? `${s.inputs[0]} − ${s.inputs[1]} = ${show(s.value)}` : s.id === "ones" ? `${s.inputs[0]} ÷ ${s.inputs[1]} = ${show(s.value)}` : `${s.inputs[0]} + ${s.inputs[1]} = ${show(s.value)}`),
    domain: [[12, 99], [2, 9]],
    difficulty: ([q, d]) => (d <= 5 && q < 30 ? 1 : q < 60 ? 2 : 3),
    teach: { idea: "Dividing undoes multiplying: it asks how many lots of the divisor make the number.", method: "Set it out as a long division, with the divisor outside the bracket. See how many times it fits in the first digits, write that on top, take away, bring down the next digit, and repeat.",
      // school-division@1: the picture is the finished written layout, a row of the table for each line a child writes
      visual: ([q, d]) => { const w = divide(q * d, d, "quotient", String(q)), rows = w?.at(-1)?.board; return rows ? { type: "table", as: "written", head: ["Long division"], rows: rows.map((r) => [r]) } : { type: "grid", rows: 1, cols: 1, rowLabels: [String(d)], colLabels: [String(q)], labels: [String(q * d)] }; } },
  },
  {
    id: "fmulw",
    contract: { kind: "value", statement: ([a, b, k]) => `${k}*${a}/${b}` },
    arity: 3,
    title: "A fraction times a whole number",
    competency: "MATH.number.fraction-multiply",
    type: "fraction",
    mc: true,
    parse: () => null,
    // [a, b, k]: k × a/b
    reject: ([a, b, k]) => (b < 2 || b > 12 || a < 1 || a >= b || k < 2 || k > 9 ? "Only k × a/b with a proper fraction (denominator up to 12) and k from 2 to 9 is supported." : null),
    prompt: ([a, b, k]) => `${k} × ${a}/${b} = ? (A fraction is fine.)`,
    // the last step states the product, so the worked example ends at the answer. "over" (written-numbers@1) is the one
    // calculation the method ends on, as two numbers in and one out: k × a pieces of size 1/b is (k × a) ÷ b. It is the only place
    // in this skill's questions where a whole number divided by a whole number is written as a fraction, which is what a later
    // problem does when it writes 35 ÷ 12 (recovery asks a question with this step when that goes wrong)
    solve: ([a, b, k]) => ({ steps: [mul(k, a, MT, "tops"), { id: "keep", op: "evaluate", competency: "MATH.number.fraction-multiply", inputs: [b], value: b }, { id: "over", op: "divide", competency: "MATH.number.fraction-multiply", inputs: [k * a, b], value: (k * a) / b }, { id: "result", op: "evaluate", competency: "MATH.number.fraction-multiply", inputs: [k, a, b], value: (k * a) / b }], answer: (k * a) / b }),
    // repeated addition of a/b, k times
    validate: ([a, b, k], v) => typeof v === "number" && near([...Array(k)].reduce((s) => s + a / b, 0), v),
    bugs: ([a, b, k]) => [
      { id: "multiply-both", kind: "conceptual", competency: "MATH.number.fraction-multiply", says: `Top and bottom were both multiplied by ${k}: that gives an equal fraction, not ${k} lots of it.`, predict: a / b },
      { id: "multiply-bottom", kind: "procedural", competency: "MATH.number.fraction-multiply", says: `The bottom was multiplied; ${k} lots of ${a}/${b} is ${k} × ${a} pieces of the same size.`, predict: a / (b * k) },
      { id: "add-whole", kind: "conceptual", competency: "MATH.number.fraction-multiply", says: `${k} was added to the top; multiplying means ${k} lots.`, predict: (a + k) / b },
      // the method is right, the multiplication fact is not: one group of ${a} too many (a fluency gap, not a fraction one)
      ...(a >= 2 && k * a + a <= 144 ? [{ id: "fact-slip-multiply", kind: "prerequisite" as const, competency: MT, says: `${k} × ${a} was taken as ${(k + 1) * a}, one group of ${a} too many: the method was right, the multiplication fact was not.`, predict: ((k + 1) * a) / b, ...(a <= 12 ? { probe: `gen:mul:${k},${a}` } : {}) }] : []),
    ],
    variants: (p) => pairs(p, [[1, 5], [2, 8], [2, 6]], ([a, b]) => a < b).slice(0, 80),
    stepWhy: (s) => (s.id === "tops"
        ? ["Multiplying a fraction by a whole number takes that many lots of the pieces, so we multiply the number of pieces."]
        : s.id === "keep"
          ? ["Taking more lots does not change the size of each piece, so the bottom number stays the same."]
          : s.id === "over"
            ? ["A fraction is a division: the top number shared into as many equal parts as the bottom number says."]
            : ["We write the answer as a fraction, and as a whole or simpler fraction when the pieces allow."]),
    explain: (s) => (s.id === "result" ? fmulwResult(s.inputs as number[], s.value as number) : s.id === "over" ? `${s.inputs[0]} pieces of size 1/${s.inputs[1]}: ${s.inputs[0]} ÷ ${s.inputs[1]} = ${s.inputs[0]}/${s.inputs[1]}` : s.id === "tops" ? `${s.inputs[0]} lots of ${s.inputs[1]} ${s.inputs[1] === 1 ? "piece" : "pieces"}: ${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)} pieces` : `The pieces are still the same size (each is 1/${s.inputs[0]}): the bottom stays ${s.inputs[0]}`),
    domain: [[1, 11], [2, 12], [2, 9]],
    keep: ([a, b]) => a < b,
    difficulty: ([a, b, k]) => (k * a < b ? 1 : k * a <= 2 * b ? 2 : 3),
    teach: { idea: "k × a/b means k lots of a/b: the pieces stay the same size, there are just more of them.", method: "Multiply the top (the number of pieces) by the whole number and keep the bottom (the size of each piece) the same.", visual: ([a, b, k]) => (k <= 12 && b <= 12 ? { type: "grid", rows: k, cols: b, perRow: a } : null) },
  },
  {
    id: "faddu",
    contract: { kind: "value", statement: ([a, b, c, d]) => `${a}/${b}+${c}/${d}` },
    arity: 4,
    title: "Adding fractions with different denominators",
    competency: "MATH.number.fraction-add",
    type: "fraction",
    mc: true,
    parse: () => null,
    reject: ([a, b, c, d]) => (b < 2 || d < 2 || b > 10 || d > 10 || b === d || a < 1 || c < 1 || a >= b || c >= d ? "Only proper fractions with different denominators up to 10 are supported." : null),
    prompt: ([a, b, c, d]) => `${a}/${b} + ${c}/${d} = ? (A fraction is fine.)`,
    solve: ([a, b, c, d]) => {
      const l = (b * d) / gcd(b, d), EQ = "MATH.number.equivalent-fractions";
      // step-model@1: the common bottom, each top renamed, the tops added, the sum over the common bottom
      const r = stepModel("MATH.number.fraction-add");
      if (gcd(b, d) === 1) r.op("common", "multiply", [b, d], { competency: EQ });
      else r.named("common", "lcm", [b, d], l, { competency: EQ });
      // derived@1: each top's factor is the common bottom ÷ its own bottom, shown before it is used
      const common = r.steps[0].value as number;
      const fa = r.divide("factor-1", common, b), ta = r.op("rename-1", "multiply", [a, fa], { competency: EQ });
      const fc = r.divide("factor-2", common, d), tc = r.op("rename-2", "multiply", [c, fc], { competency: EQ });
      const top = r.add("add", ta, tc);
      const sum = r.divide("total", top, l);
      return { steps: r.steps, answer: sum.value };
    },
    // counting pieces: find a piece size both denominators share by trying multiples, then count pieces
    validate: ([a, b, c, d], v) => {
      let D = b;
      while (D % d !== 0) D += b;
      let pieces = 0;
      for (let i = 0; i < a; i++) pieces += D / b;
      for (let i = 0; i < c; i++) pieces += D / d;
      return typeof v === "number" && near(pieces / D, v);
    },
    bugs: ([a, b, c, d]) => {
      const l = (b * d) / gcd(b, d);
      return [
        { id: "add-tops-and-bottoms", kind: "conceptual", competency: "MATH.number.fraction-add", says: "Tops and bottoms were added separately; fractions with different pieces must first be written with the same pieces.", predict: (a + c) / (b + d) },
        { id: "same-bottom-not-scaled", kind: "procedural", competency: "MATH.number.equivalent-fractions", says: "A common denominator was chosen but the tops were not changed to match it.", predict: (a + c) / l },
      ];
    },
    variants: (p) => pairs(p, [[1, 3], [2, 6], [1, 3], [2, 6]], ([a, b, c, d]) => a < b && c < d && b < d).slice(0, 80),
    stepWhy: (s) => (s.id === "common"
        ? ["Fractions can only be added when the pieces are the same size, so we first find a bottom number both can share."]
        : s.id.startsWith("factor")
          ? ["To reach the common bottom, each bottom is multiplied by some number; dividing the common bottom by it finds that number."]
        : s.id.startsWith("rename")
          ? ["Multiplying the top and bottom by the same number keeps each fraction's value, so we rewrite both with the new bottom."]
          : s.id === "add"
            ? ["Now the pieces are the same size, so we add how many pieces there are."]
            : ["The bottom stays the same: it says what size the pieces are."]),
    explain: (s) => (s.id === "common" ? `A common denominator of ${s.inputs[0]} and ${s.inputs[1]}: ${show(s.value)}` : s.id.startsWith("factor") ? `How many times bigger the new bottom is: ${s.inputs[0]} ÷ ${s.inputs[1]} = ${show(s.value)}` : s.id.startsWith("rename") ? `Rename the top: ${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)} of the new pieces` : s.id === "add" ? `${s.inputs[0]} + ${s.inputs[1]} = ${show(s.value)} pieces` : `${s.inputs[0]} pieces of size 1/${s.inputs[1]}: ${s.inputs[0]}/${s.inputs[1]} = ${show(s.value)}`),
    domain: [[1, 9], [2, 10], [1, 9], [2, 10]],
    keep: ([a, b, c, d]) => a < b && c < d && b < d,
    difficulty: ([, b, , d]) => (d % b === 0 ? 1 : gcd(b, d) > 1 ? 2 : 3),
    teach: { idea: "Fractions can be added only when they count the same size of piece.", method: "Write both with a common denominator (an equivalent fraction for each), then add the tops.", visual: ([a, b, c, d]) => ({ type: "strips", top: b, shaded: a, bottom: d, bottomShaded: c, labels: [`${a}/${b}`, `${c}/${d}`] }) },
  },
  {
    id: "pct",
    arity: 2,
    title: "A percentage of an amount",
    competency: "MATH.number.percentage",
    type: "integer",
    mc: true,
    parse: () => null,
    // [p, n]: p% of n, with a whole-number answer
    reject: ([p, n]) => (p < 5 || p > 95 || p % 5 !== 0 || n < 20 || n > 400 || n % 20 !== 0 || (p * n) % 100 !== 0 ? "Only multiples of 5% of multiples of 20 (up to 400) with a whole-number answer are supported." : null),
    prompt: ([p, n]) => `What is ${p}% of ${n}?`,
    solve: ([p, n]) => {
      // through 10% (or 5%), which is a whole number here
      // step-model@1: n ÷ 10 is 10% (5% is half of it); p% is p ÷ 10 (or p ÷ 5) lots of it. derived@1: every number shown.
      const r = stepModel("MATH.number.percentage");
      let one: Ref, lots: Ref;
      if (p % 10 === 0) { one = r.divide("one", n, 10); lots = r.divide("lots", p, 10); }
      else { const ten = r.divide("ten", n, 10); one = r.divide("one", ten, 2); lots = r.divide("lots", p, r.divide("size", 10, 2)); }
      const all = r.op("scale", "multiply", [lots, one], { justification: { rule: "scaling", factor: lots.value, what: `${p}%` } });
      return { steps: r.steps, answer: all.value };
    },
    // counting: share n into 100 equal parts by repeated subtraction of whole hundredths… done on 100·n so it stays
    // whole: p of the 100 parts of n is the number that, added up 100 times, gives p × n
    validate: ([p, n], v) => {
      if (typeof v !== "number") return false;
      let total = 0;
      for (let i = 0; i < 100; i++) total += v; // 100 lots of the answer
      let target = 0;
      for (let i = 0; i < p; i++) target += n; // p lots of the amount
      return total === target;
    },
    bugs: ([p, n]) => [
      { id: "no-hundred", kind: "conceptual", competency: "MATH.number.percentage", says: "Per cent means out of 100: the amount must be divided by 100 as well as multiplied.", predict: p * n },
      { id: "percent-as-divisor", kind: "conceptual", competency: "MATH.number.percentage", says: `It was divided by ${p}; ${p}% means ${p} out of every 100.`, predict: n % p === 0 ? n / p : null },
      { id: "subtracted", kind: "procedural", competency: "MATH.number.percentage", says: `${p}% of ${n} is a part of ${n}, not ${n} minus ${p}.`, predict: n - p > 0 ? n - p : null },
    ].filter((b) => b.predict !== null) as Bug[],
    variants: (p) => pairs(p, [[2, 19], [1, 20]], () => true).map(([a, b]) => [5 * a, 20 * b]).filter(([a, b]) => (a * b) % 100 === 0).slice(0, 80),
    stepWhy: (s) => (s.id === "one" || s.id === "ten"
        ? ["Percent means out of 100. We first find an easy part, like 5% or 10%, by dividing."]
        : s.id === "size"
          ? ["5% is half of 10%, so the easy part here is a 5% part."]
          : s.id === "lots"
            ? ["We count how many of the easy parts make the percent asked for."]
            : ["The percent asked for is a number of those easy parts, so we multiply."]),
    explain: (s) => (s.id === "ten" ? `10% of ${s.inputs[0]} is ${s.inputs[0]} ÷ 10 = ${show(s.value)}` : s.id === "one" ? (s.inputs[1] === 2 ? `5% is half of 10%: ${s.inputs[0]} ÷ 2 = ${show(s.value)}` : `10% of ${s.inputs[0]} is ${s.inputs[0]} ÷ 10 = ${show(s.value)}`) : s.id === "size" ? `5% is half of 10%: 10 ÷ 2 = 5` : s.id === "lots" ? `${s.inputs[0]}% is ${s.inputs[0]} ÷ ${s.inputs[1]} = ${show(s.value)} lots of ${s.inputs[1]}%` : `${s.justification?.rule === "scaling" ? s.justification.what : "The percent"} is ${s.inputs[0]} ${s.inputs[0] === 1 ? "lot" : "lots"} of that: ${s.inputs[0]} × ${show(s.inputs[1] as number)} = ${show(s.value)}`),
    domain: [[5, 95], [20, 400]],
    keep: ([p, n]) => p % 5 === 0 && n % 20 === 0,
    difficulty: ([p]) => ([10, 25, 50].includes(p) ? 1 : p % 10 === 0 ? 2 : 3),
    teach: { idea: "Per cent means out of a hundred: a percentage of an amount is that many parts out of every hundred equal parts of it.", method: "Find ten per cent (divide by ten) or five per cent (divide by twenty), then take as many lots of it as the percentage needs.", visual: ([p]) => ({ type: "grid", rows: 10, cols: 10, shaded: p }) },
  },
  {
    id: "mean4",
    contract: { kind: "typed", typed: (v) => b1Object("statistics", "mean", { values: v }) },
    arity: 4,
    title: "The mean of four numbers",
    competency: "MATH.statistics.averages-intro",
    type: "integer",
    mc: true,
    parse: () => null,
    reject: (v) => (v.some((x) => x < 1 || x > 12) || v.reduce((s, x) => s + x, 0) % 4 !== 0 || new Set(v).size < 3 ? "Only four whole numbers from 1 to 12 (at least three different) with a whole-number mean are supported." : null),
    prompt: (v) => `What is the mean of ${v.slice(0, 3).join(", ")} and ${v[3]}?`,
    solve: (v) => {
      const s = v.reduce((a, b) => a + b, 0);
      return { steps: [{ id: "total", op: "add", competency: "MATH.number.addition", inputs: v, value: s }, { id: "share", op: "divide", competency: "MATH.statistics.averages-intro", inputs: [s, 4], value: s / 4 }], answer: s / 4 };
    },
    // level the numbers out: move one unit at a time from the largest to the smallest until all are equal
    validate: (v, m) => {
      const xs = [...v];
      for (let guard = 0; guard < 200; guard++) {
        const hi = xs.indexOf(Math.max(...xs));
        const lo = xs.indexOf(Math.min(...xs));
        if (xs[hi] === xs[lo]) break;
        xs[hi]--;
        xs[lo]++;
      }
      return typeof m === "number" && xs.every((x) => x === m);
    },
    bugs: (v) => {
      const s = v.reduce((a, b) => a + b, 0);
      const sorted = [...v].sort((a, b) => a - b);
      return [
        { id: "total-not-shared", kind: "procedural", competency: "MATH.statistics.averages-intro", says: "The numbers were added but the total was not shared out among the four.", predict: s },
        { id: "divide-by-three", kind: "procedural", competency: "MATH.statistics.averages-intro", says: "The total was divided by the wrong count: there are four numbers.", predict: s % 3 === 0 ? s / 3 : null },
        { id: "middle-for-mean", kind: "conceptual", competency: "MATH.statistics.averages-intro", says: "A middle value was chosen; the mean shares the total equally.", predict: Number.isInteger((sorted[1] + sorted[2]) / 2) ? (sorted[1] + sorted[2]) / 2 : null },
      ].filter((b) => b.predict !== null) as Bug[];
    },
    variants: (p) => pairs(p, [[1, 9], [2, 10], [3, 11], [4, 12]], (v) => v[0] < v[1] && v[1] < v[2] && v[2] < v[3] && v.reduce((s, x) => s + x, 0) % 4 === 0).slice(0, 80),
    stepWhy: (s) => (s.id === "total"
        ? ["The mean shares the total out evenly, so first we find the total."]
        : ["Sharing the total equally among the numbers gives each the same value, which is the mean."]),
    explain: (s) => (s.id === "total" ? `${s.inputs.join(" + ")} = ${show(s.value)}` : `${s.inputs[0]} ÷ 4 = ${show(s.value)}`),
    domain: [[1, 12], [1, 12], [1, 12], [1, 12]],
    keep: (v) => v[0] < v[1] && v[1] < v[2] && v[2] < v[3],
    difficulty: (v) => (v[3] <= 8 ? 1 : v[3] <= 10 ? 2 : 3),
    teach: { idea: "The mean shares the total out equally: it is the value every number would have if they were levelled out.", method: "Add all the numbers, then divide by how many numbers there are." },
  },
  {
    id: "root",
    contract: { kind: "typed", typed: ([n]) => m2Object({ domain: "radical", task: "sqrt", radicand: n * n }) },
    arity: 1,
    title: "The square root of a perfect square",
    competency: "MATH.number.square-roots",
    type: "integer",
    mc: true,
    parse: () => null,
    reject: ([n]) => (n < 2 || n > 100 ? "Only square roots of perfect squares from 4 to 10 000 are supported." : null),
    prompt: ([n]) => `√${n * n} = ?`,
    solve: ([n]) => ({ steps: [{ id: "root", op: "evaluate", competency: "MATH.number.square-roots", inputs: [n * n], value: n }], answer: n }),
    validate: ([n], v) => typeof v === "number" && v > 0 && v * v === n * n,
    bugs: ([n]) => [
      { id: "half-for-root", kind: "conceptual", competency: "MATH.number.square-roots", says: "The number was halved; the square root is the number that multiplied by itself gives it.", predict: (n * n) % 2 === 0 ? (n * n) / 2 : null },
      { id: "squared-instead", kind: "conceptual", competency: "MATH.number.square-roots", says: "The number was squared; the square root goes the other way.", predict: n * n * n * n <= 1e6 ? n * n * n * n : null },
      { id: "near-square", kind: "recall", competency: MT, says: "A square fact next to the right one was used.", predict: [n + 1, n - 1] },
    ].filter((b) => b.predict !== null) as Bug[],
    variants: (p) => [...Array(18).keys()].map((k) => [k + 2]).filter(([n]) => n !== p[0]),
    stepWhy: () => ["The square root is the number that, multiplied by itself, gives the number under the √."],
    explain: (s) => `${show(s.value)} × ${show(s.value)} = ${s.inputs[0]}`,
    domain: [[2, 100]],
    difficulty: ([n]) => (n <= 10 ? 1 : n <= 15 ? 2 : 3),
    teach: { idea: "A square root undoes squaring: √49 is the number that, multiplied by itself, makes 49.", method: "Think of the square facts: 7 × 7 = 49, so √49 = 7.", instance: rootTeaching },
  },
  {
    id: "vol",
    arity: 3,
    title: "The volume of a cuboid in unit cubes",
    competency: "MATH.measurement.volume-cubes",
    type: "integer",
    mc: true,
    parse: () => null,
    reject: ([l, w, h]) => (l < 2 || w < 2 || h < 2 || l > 8 || w > 8 || h > 8 ? "Only cuboids with whole-number sides from 2 to 8 are supported." : null),
    prompt: ([l, w, h]) => `A box is built from 1 cm cubes: ${l} long, ${w} wide and ${h} high. How many cubes is that?`,
    figure: ([l, w, h]) => ({ type: "solid", name: l === w && w === h ? "cube" : "cuboid", dims: [`${l} long`, `${w} wide`, `${h} high`] }),
    solve: ([l, w, h]) => ({ steps: [mul(l, w, MT, "layer"), mul(l * w, h, "MATH.measurement.volume-cubes", "layers")], answer: l * w * h }),
    validate: ([l, w, h], v) => {
      let n = 0;
      for (let i = 0; i < l; i++) for (let j = 0; j < w; j++) for (let k = 0; k < h; k++) n++; // count every cube
      return v === n;
    },
    bugs: ([l, w, h]) => [
      { id: "one-layer", kind: "conceptual", competency: "MATH.measurement.volume-cubes", says: "Only the bottom layer was counted; there are as many layers as the height.", predict: l * w },
      { id: "added-sides", kind: "conceptual", competency: "MATH.measurement.volume-cubes", says: "The three lengths were added; volume multiplies them.", predict: l + w + h },
      { id: "outside-only", kind: "conceptual", competency: "MATH.measurement.volume-cubes", says: "The squares on the outside faces were counted; volume counts the cubes inside too.", predict: 2 * (l * w + w * h + l * h) },
    ],
    variants: (p) => pairs(p, [[2, 6], [2, 5], [2, 4]], ([l, w]) => l >= w).slice(0, 80),
    stepWhy: (s) => (s.id === "layer"
        ? ["The cubes sit in layers. One layer is a rectangle of rows and columns, so we multiply."]
        : ["Every layer has the same number of cubes, so we multiply by the number of layers."]),
    explain: (s) => (s.id === "layer" ? `One layer: ${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)} cubes` : `${s.inputs[1]} layers: ${s.inputs[0]} × ${s.inputs[1]} = ${show(s.value)}`),
    domain: [[2, 8], [2, 8], [2, 8]],
    keep: ([l, w]) => l >= w,
    difficulty: ([l, w, h]) => (l * w * h <= 40 ? 1 : l * w * h <= 120 ? 2 : 3),
    teach: { idea: "Volume counts the cubes that fill a shape: layers of cubes stacked up.", method: "Count one layer (length × width), then multiply by the number of layers (the height).", visual: ([l, w]) => ({ type: "grid", rows: w, cols: l }) },
  },
  {
    id: "lin",
    contract: { kind: "var", statement: ([a, b, x]) => `${a}x+${b}=${a * x + b}`, variable: "x", assumptions: ["x real"], numbers: ([a, b, x]) => [a, b, a * x + b] },
    arity: 3,
    title: "Solving ax + b = c",
    competency: "MATH.algebra.linear-equations",
    type: "integer",
    mc: true,
    parse: () => null,
    // [a, b, x]: a x + b = a·x + b
    reject: ([a, b, x]) => (a < 2 || a > 9 || b < 1 || b > 30 || x < 1 || x > 12 ? "Only ax + b = c with 2 ≤ a ≤ 9, 1 ≤ b ≤ 30 and a whole-number solution from 1 to 12 is supported." : null),
    prompt: ([a, b, x]) => `Solve ${a}x + ${b} = ${a * x + b}. What is x?`,
    solve: ([a, b, x]) => {
      const rhs = a * x + b;
      const subtraction = wholeStepSkill("subtract", "MATH.algebra.linear-equations", rhs, b);
      const regrouping = subtraction === "MATH.number.subtraction-regroup" || subtraction === "MATH.number.multi-digit-add-subtract";
      return { steps: [
        { id: "undo-add", op: "subtract", competency: "MATH.algebra.linear-equations", ...(regrouping ? { uses: subtraction } : {}), inputs: [rhs, b], value: a * x, justification: { rule: "equality-preservation" as const, operation: "subtract", operand: b, lhsBefore: `${a}x + ${b}`, rhsBefore: String(rhs), lhsAfter: `${a}x`, rhsAfter: String(a * x) } },
        { id: "undo-multiply", op: "divide", competency: MT, inputs: [a * x, a], value: x, justification: { rule: "inverse-operation" as const, undoing: "multiply", applying: "divide", operand: a } },
      ], answer: x };
    },
    // substitution: the answer makes the two sides of the equation equal (computed by repeated addition)
    validate: ([a, b, x], v) => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 100 && [...Array(v)].reduce((s) => s + a, 0) + b === a * x + b && v >= 1,
    bugs: ([a, b, x]) => {
      const c = a * x + b;
      return [
        { id: "forgot-divide", kind: "procedural", competency: "MATH.algebra.linear-equations", says: `${b} was taken away but the ${a} was not divided out: ${a}x = ${c - b} means x = ${c - b} ÷ ${a}.`, predict: c - b },
        { id: "added-not-subtracted", kind: "procedural", competency: "MATH.algebra.linear-equations", says: `${b} was added to ${c} instead of taken away: ${a}x = ${c} + ${b}. To remove the + ${b}, take ${b} from both sides: ${a}x = ${c} − ${b}.`, predict: (c + b) % a === 0 ? (c + b) / a : null },
        { id: "divided-first", kind: "procedural", competency: "MATH.algebra.linear-equations", says: `Only part of the left side was divided by ${a}: ${a}x + ${b} divided by ${a} is x + ${b / a}, not x + ${b}. Divide every term, or take away ${b} first.`, predict: c % a === 0 ? c / a - b : null },
      ].filter((b2) => b2.predict !== null) as Bug[];
    },
    variants: (p) => pairs(p, [[2, 6], [1, 12], [1, 9]], () => true).slice(0, 80),
    stepWhy: (s) => (s.id === "undo-add"
        ? ["The same thing done to both sides keeps the balance. Taking away the number added leaves only the x term on one side."]
        : ["The x is multiplied by a number, so dividing both sides by that number leaves x on its own."]),
    explain: (s) => (s.id === "undo-add" ? `Take ${s.inputs[1]} from both sides: ${show(s.value)}` : `Divide by ${s.inputs[1]}: ${s.inputs[0]} ÷ ${s.inputs[1]} = ${show(s.value)}`),
    domain: [[2, 9], [1, 30], [1, 12]],
    keep: ([, b]) => b <= 20,
    difficulty: ([a, b, x]) => (a * x + b <= 30 ? 1 : a * x + b <= 70 ? 2 : 3),
    teach: { idea: "An equation is a balance: do the same to both sides and it stays true.", method: "Undo the operations in reverse order: first take away the number added, then divide by the number multiplying x.", instance: twoStepTeaching },
  },
  {
    id: "prop",
    arity: 3,
    title: "A direct proportion",
    competency: "MATH.number.proportion",
    type: "integer",
    mc: true,
    parse: () => null,
    // [a, u, c]: a items cost a·u; what do c items cost?
    reject: ([a, u, c]) => (a < 2 || a > 8 || u < 2 || u > 15 || c < 2 || c > 12 || c === a ? "Only a items for a·u, then c items (2 to 12, not a), is supported." : null),
    prompt: ([a, u, c]) => `${a} pencils cost ₹${a * u}. At the same price each, how much do ${c} pencils cost, in rupees?`,
    solve: ([a, u, c]) => ({ steps: [{ id: "unit", op: "divide", competency: "MATH.number.proportion", inputs: [a * u, a], value: u }, mul(u, c, MT, "scale")], answer: u * c }),
    // build the price up pencil by pencil: find the price of one by sharing the total out, then add it c times
    validate: ([a, u, c], v) => {
      let one = 0;
      while (one * a < a * u) one++; // the price of one pencil, by trying
      let total = 0;
      for (let i = 0; i < c; i++) total += one;
      return v === total;
    },
    bugs: ([a, u, c]) => [
      { id: "additive", kind: "conceptual", competency: "MATH.number.proportion", says: `The change in the number of pencils (${Math.abs(c - a)}) was ${c > a ? "added to" : "taken from"} the price; every pencil costs the same, so find the price of one pencil and multiply it by ${c}.`, predict: a * u + (c - a) > 0 ? a * u + (c - a) : null },
      { id: "no-unit", kind: "procedural", competency: "MATH.number.proportion", says: `The total for ${a} was multiplied by ${c}; first find the price of one pencil.`, predict: a * u * c },
      { id: "inverse-price", diagnosticOnly: true, kind: "conceptual", competency: "MATH.number.proportion", says: "At a fixed price per pencil, buying more pencils increases the total in the same proportion.", predict: a * u * a / c },
    ].filter((b) => b.predict !== null) as Bug[],
    variants: (p) => pairs(p, [[2, 6], [2, 9], [2, 9]], ([a, , c]) => a !== c).slice(0, 80),
    stepWhy: (s) => (s.id === "unit"
        ? ["At the same price each, finding the cost of one makes it easy to find the cost of any number."]
        : ["Each one costs the same, so we multiply the cost of one by how many."]),
    explain: (s) => (s.id === "unit" ? `One pencil: ₹${s.inputs[0]} ÷ ${s.inputs[1]} = ₹${show(s.value)}` : `${s.inputs[1]} pencils: ${s.inputs[1]} × ₹${s.inputs[0]} = ₹${show(s.value)}`),
    domain: [[2, 8], [2, 15], [2, 12]],
    difficulty: ([a, u, c]) => (u * c <= 40 ? 1 : u * c <= 100 ? 2 : 3),
    teach: { idea: "In a direct proportion, twice as many costs twice as much: the price of one stays the same.", method: "Find the cost of one (divide), then multiply by how many you want." },
  },
  {
    id: "factor",
    arity: 2,
    title: "Factorising x² + px + q",
    competency: "MATH.algebra.factorisation",
    type: "integer",
    mc: true,
    parse: () => null,
    // [m, n]: x² + (m+n)x + mn = (x + m)(x + □)
    reject: ([m, n]) => (m === 0 || n === 0 || Math.abs(m) > 9 || Math.abs(n) > 9 || m === n || m + n === 0 ? "Only (x + m)(x + n) with different non-zero m and n up to 9 (and m + n not 0) is supported." : null),
    prompt: ([m, n]) => `Factorise: x² ${signed(m + n)}x ${signed(m * n)} = (x ${signed(m)})(x + □). What number goes in the box (it may be negative)?`.replace(/ ([+−]) 1x/, " $1 x"),
    solve: ([m, n]) => ({ steps: [{ id: "product", op: "divide", competency: "MATH.algebra.factorisation", inputs: [m * n, m], value: n }, { id: "check-sum", op: "add", competency: "MATH.number.integer-add", inputs: [m, n], value: m + n }, { id: "box", op: "subtract", competency: "MATH.algebra.factorisation", inputs: [m + n, m], value: n }], answer: n }),
    // expand the brackets back at three points
    validate: ([m, n], v) => typeof v === "number" && [-2, 1, 3].every((x) => (x + m) * (x + v) === x * x + (m + n) * x + m * n),
    bugs: ([m, n]) => [
      { id: "sum-minus-product", kind: "procedural", competency: "MATH.algebra.factorisation", says: "The number was found from the product alone, with the wrong sign: the two numbers must multiply to q AND add to p.", predict: -n },
      { id: "coefficient-as-number", kind: "conceptual", competency: "MATH.algebra.factorisation", says: "The x coefficient was copied into the bracket; the two numbers in the brackets add up to it.", predict: m + n },
      { id: "constant-minus", kind: "procedural", competency: "MATH.algebra.factorisation", says: "The given number was taken away from the constant; the two numbers multiply to the constant.", predict: m * n - m },
    ],
    variants: (p) => pairs(p, [[-5, 5], [-6, 6]], ([m, n]) => m !== 0 && n !== 0 && m !== n && m + n !== 0).slice(0, 80),
    stepWhy: (s) => (s.id === "product"
        ? ["When (x + m)(x + n) is multiplied out, the constant is m × n. So the missing number times the given one must make the constant."]
        : s.id === "check-sum"
          ? ["The x coefficient is m + n, so the two numbers must also add to it. Checking this makes sure the pair is right."]
          : ["The two numbers add to the x coefficient, so the missing one is the coefficient minus the given number."]),
    explain: (s) => (s.id === "box" ? `So the number in the box is ${neg(show(s.value))}: the x coefficient minus the given number, ${neg(s.inputs[0])} − ${par(s.inputs[1])} = ${neg(show(s.value))}` : s.id === "product" ? `The numbers multiply to ${neg(s.inputs[0])}: ${neg(s.inputs[0])} ÷ ${par(s.inputs[1])} = ${neg(show(s.value))}` : `Check they add to the x coefficient: ${neg(s.inputs[0])} + ${par(s.inputs[1])} = ${neg(show(s.value))}`),
    domain: [[-9, 9], [-9, 9]],
    // level@1 (grade7-teaching@1): a learner below Grade 8 is not asked this family's problems
    grade: () => 8,
    difficulty: ([m, n]) => (m > 0 && n > 0 ? 1 : m * n > 0 ? 2 : 3),
    teach: { idea: "(x + m)(x + n) = x² + (m + n)x + mn: the two numbers multiply to the constant and add to the x coefficient.", method: "List pairs that multiply to the constant; choose the pair that adds to the x coefficient. Watch the signs." },
  },
  {
    id: "apn",
    contract: { kind: "typed", typed: ([a, d, n]) => m2Object({ domain: "sequence-series", task: "ap-term", first: String(a), difference: String(d), n }), numbers: ([a, d, n]) => [a, a + d, n] },
    arity: 3,
    title: "The nth term of an arithmetic progression",
    competency: "MATH.algebra.arithmetic-sequences",
    type: "integer",
    mc: true,
    parse: () => null,
    // [a, d, n]
    reject: ([a, d, n]) => (a < 1 || a > 20 || d < 2 || d > 9 || n < 5 || n > 20 ? "Only first terms 1 to 20, common differences 2 to 9 and terms 5 to 20 are supported." : null),
    prompt: ([a, d, n]) => `An arithmetic progression starts ${a}, ${a + d}, ${a + 2 * d}, … What is term number ${n}?`,
    solve: ([a, d, n]) => ({ steps: [{ id: "steps", op: "subtract", competency: "MATH.algebra.arithmetic-sequences", inputs: [n, 1], value: n - 1 }, mul(n - 1, d, MT, "jump"), { id: "term", op: "add", competency: "MATH.algebra.arithmetic-sequences", inputs: [a, (n - 1) * d], value: a + (n - 1) * d }], answer: a + (n - 1) * d }),
    validate: ([a, d, n], v) => {
      let t = a;
      for (let k = 1; k < n; k++) t += d; // count along the sequence
      return v === t;
    },
    bugs: ([a, d, n]) => [
      { id: "n-jumps", kind: "procedural", competency: "MATH.algebra.arithmetic-sequences", says: `${n} jumps were counted; from term 1 to term ${n} there are ${n - 1} jumps.`, predict: a + n * d },
      { id: "times-n", kind: "conceptual", competency: "MATH.algebra.arithmetic-sequences", says: "The first term was multiplied; an arithmetic progression adds the same difference each time.", predict: a * n },
      { id: "forgot-start", kind: "procedural", competency: "MATH.algebra.arithmetic-sequences", says: "Only the jumps were counted; the sequence starts at the first term.", predict: (n - 1) * d },
    ],
    variants: (p) => pairs(p, [[1, 9], [2, 5], [5, 12]], () => true).slice(0, 80),
    stepWhy: (s) => (s.id === "steps"
        ? ["Term 1 needs no jump, so the term we want is one jump fewer than its number."]
        : s.id === "jump"
          ? ["Every jump adds the same common difference, so all the jumps add that many times it."]
          : ["The term is the first term with all the jumps added on."]),
    explain: (s) => (s.id === "steps" ? `From term 1 to term ${s.inputs[0]}: ${show(s.value)} jumps` : s.id === "jump" ? `${s.inputs[0]} jumps of ${s.inputs[1]}: ${show(s.value)}` : `${s.inputs[0]} + ${s.inputs[1]} = ${show(s.value)}`),
    domain: [[1, 20], [2, 9], [5, 20]],
    difficulty: ([, d, n]) => (n <= 10 && d <= 5 ? 1 : n <= 15 ? 2 : 3),
    teach: { idea: "Each term of an arithmetic progression is the one before plus the common difference d.", method: "Term n = first term + (n − 1) × d: count the jumps, not the terms.", instance: apTeaching },
  },
  {
    id: "cdist",
    arity: 4,
    title: "The distance between two points",
    competency: "MATH.coordinate.distance",
    type: "integer",
    mc: true,
    parse: () => null,
    // [x1, y1, x2, y2] with a whole-number distance
    reject: ([x1, y1, x2, y2]) => {
      const d2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
      return [x1, y1, x2, y2].some((v) => v < -6 || v > 6) || x1 === x2 || y1 === y2 || !Number.isInteger(Math.sqrt(d2)) ? "Only points with coordinates −6 to 6, not on one horizontal or vertical line, a whole-number distance apart are supported." : null;
    },
    prompt: ([x1, y1, x2, y2]) => `What is the distance between (${neg(x1)}, ${neg(y1)}) and (${neg(x2)}, ${neg(y2)})?`,
    solve: ([x1, y1, x2, y2]) => {
      // exposed@3: each difference is the real one, with its sign (y₂ − y₁ can be negative), and each square is its own
      // product (a negative difference times itself is positive); the differences are steps of this skill, so a signed one
      // records the integer addition it uses and a plain one (5 − 2) does not
      const [dx, dy] = [x2 - x1, y2 - y1];
      const own = "MATH.coordinate.distance";
      return { steps: [{ id: "across", op: "subtract", competency: own, inputs: [x2, x1], value: dx }, { id: "up", op: "subtract", competency: own, inputs: [y2, y1], value: dy }, mul(dx, dx, MT, "across-squared"), mul(dy, dy, MT, "up-squared"), { id: "squares", op: "add", competency: EXP, inputs: [dx * dx, dy * dy], value: dx * dx + dy * dy }, { id: "root", op: "evaluate", competency: "MATH.number.square-roots", inputs: [dx * dx + dy * dy], value: Math.sqrt(dx * dx + dy * dy) }], answer: Math.sqrt(dx * dx + dy * dy) };
    },
    // a whole number k with k × k equal to across² + up², found by counting up (squares by repeated addition)
    validate: ([x1, y1, x2, y2], v) => {
      const sq = (n: number) => [...Array(Math.abs(n))].reduce((s) => s + Math.abs(n), 0);
      const target = sq(x2 - x1) + sq(y2 - y1);
      let k = 0;
      while (sq(k) < target) k++;
      return typeof v === "number" && sq(k) === target && v === k;
    },
    bugs: ([x1, y1, x2, y2]) => {
      const [dx, dy] = [Math.abs(x2 - x1), Math.abs(y2 - y1)];
      return [
        { id: "added-sides", kind: "conceptual", competency: "MATH.coordinate.distance", says: "The across and up distances were added; the straight distance is the hypotenuse: √(across² + up²).", predict: dx + dy },
        { id: "no-root", kind: "procedural", competency: "MATH.coordinate.distance", says: "The square root was not taken at the end.", predict: dx * dx + dy * dy },
        { id: "sign-slip", kind: "prerequisite", competency: "MATH.number.integer-add", says: "A difference of coordinates lost a sign: from −2 to 3 is 5, not 1.", predict: (() => { const sx = Math.abs(Math.abs(x2) - Math.abs(x1)); const sy = Math.abs(Math.abs(y2) - Math.abs(y1)); const r = Math.sqrt(sx * sx + sy * sy); return (sx !== dx || sy !== dy) && Number.isInteger(r) && r > 0 ? r : null; })() },
      ].filter((b) => b.predict !== null) as Bug[];
    },
    variants: (p) => pairs(p, [[-3, 3], [-3, 3], [-3, 6], [-3, 6]], (q) => q[0] !== q[2] && q[1] !== q[3] && Number.isInteger(Math.hypot(q[2] - q[0], q[3] - q[1]))).slice(0, 80),
    stepWhy: (s) => (s.id === "across"
        ? ["The straight line between the points is the long side of a right triangle. Its across side is the difference of the x values."]
        : s.id === "up"
          ? ["The up or down side is the difference of the y values. It is negative when the second point is lower; that is fine, because it is squared next."]
          : s.id === "across-squared" || s.id === "up-squared"
            ? ["Pythagoras' theorem needs the square of each side: the difference multiplied by itself. A negative number times itself is positive."]
          : s.id === "squares"
            ? ["By Pythagoras' theorem, the square of the long side equals the sum of the squares of the other two sides."]
            : ["Taking the square root undoes the squaring and gives the distance."]),
    explain: (s) => (s.id === "across" ? `Across: x₂ − x₁ = ${neg(s.inputs[0])} − ${par(s.inputs[1])} = ${neg(show(s.value))}` : s.id === "up" ? `Up or down: y₂ − y₁ = ${neg(s.inputs[0])} − ${par(s.inputs[1])} = ${neg(show(s.value))}` : s.id === "across-squared" ? `Across squared: ${par(s.inputs[0])} × ${par(s.inputs[1])} = ${show(s.value)}` : s.id === "up-squared" ? `Up or down squared: ${par(s.inputs[0])} × ${par(s.inputs[1])} = ${show(s.value)}` : s.id === "squares" ? `${s.inputs[0]} + ${s.inputs[1]} = ${show(s.value)}` : `√${s.inputs[0]} = ${show(s.value)}`),
    domain: [[-6, 6], [-6, 6], [-6, 6], [-6, 6]],
    keep: ([x1, y1, x2, y2]) => x1 < x2 || (x1 === x2 && y1 < y2),
    difficulty: ([x1, y1, x2, y2]) => ([x1, y1, x2, y2].every((v) => v >= 0) ? 1 : Math.hypot(x2 - x1, y2 - y1) <= 5 ? 2 : 3),
    teach: { idea: "The distance between two points is the hypotenuse of a right triangle whose sides are the across and up distances.", method: "Find across and up (differences of coordinates), square them, add, and take the square root." },
  },
  {
    id: "hcf",
    arity: 2,
    title: "The highest common factor",
    competency: "MATH.number.euclid-algorithm",
    type: "integer",
    mc: true,
    parse: () => null,
    reject: ([a, b]) => (a < 12 || b > 99 || a >= b || gcd(a, b) < 2 || gcd(a, b) === a ? "Only two numbers from 12 to 99, the first smaller and not a factor of the second, with a common factor are supported." : null),
    prompt: ([a, b]) => `What is the highest common factor (HCF) of ${a} and ${b}?`,
    solve: ([a, b]) => {
      const steps: Step[] = [];
      let [x, y] = [b, a];
      while (y) {
        steps.push({ id: `div${steps.length}`, op: "remainder", competency: "MATH.number.euclid-algorithm", inputs: [x, y], value: x % y });
        [x, y] = [y, x % y];
      }
      steps.push({ id: "hcf", op: "read", competency: "MATH.number.euclid-algorithm", inputs: [x], value: x });
      return { steps, answer: x };
    },
    // the largest number that divides both, by trying every candidate
    validate: ([a, b], v) => {
      let best = 1;
      for (let k = 1; k <= a; k++) if (a % k === 0 && b % k === 0) best = k;
      return v === best;
    },
    bugs: ([a, b]) => {
      const g = gcd(a, b);
      const small = [2, 3, 5, 7].find((p) => a % p === 0 && b % p === 0)!;
      return [
        { id: "a-common-factor", kind: "conceptual", competency: "MATH.number.euclid-algorithm", says: "A common factor was found, but not the highest one.", predict: small !== g ? small : null },
        { id: "lcm-for-hcf", kind: "conceptual", competency: "MATH.number.euclid-algorithm", says: "The lowest common multiple was found; the HCF is the largest number that divides both.", predict: (a * b) / g <= 2000 ? (a * b) / g : null },
        { id: "difference", kind: "procedural", competency: "MATH.number.euclid-algorithm", says: "The difference was given; keep going: the HCF also divides the difference, so repeat with the smaller numbers.", predict: b - a !== g ? b - a : null },
      ].filter((x) => x.predict !== null) as Bug[];
    },
    variants: (p) => pairs(p, [[12, 40], [14, 60]], ([a, b]) => a < b && gcd(a, b) >= 2 && gcd(a, b) !== a).slice(0, 80),
    stepWhy: () => ["Any number that divides both numbers also divides the remainder. So the HCF does not change when we replace the bigger number by the remainder, and we repeat until the remainder is 0."],
    explain: (s) => (s.id === "hcf" ? `The last number divided by, ${show(s.value)}, is the HCF` : `${s.inputs[0]} = ${Math.floor((s.inputs[0] as number) / (s.inputs[1] as number))} × ${s.inputs[1]} + ${show(s.value)}${s.value === 0 ? `: the remainder is 0, so the HCF is ${s.inputs[1]}` : ""}`),
    domain: [[12, 98], [13, 99]],
    keep: ([a, b]) => a < b,
    // level@1 (grade7-teaching@1): a learner below Grade 7 is not asked this family's problems
    grade: () => 7,
    difficulty: ([a, b]) => (gcd(a, b) <= 5 && b < 50 ? 1 : b < 70 ? 2 : 3),
    teach: { idea: "The HCF is the largest number that divides both exactly. Euclid: it also divides their difference and the remainder.", method: "Divide the larger by the smaller and keep the remainder; repeat with the smaller number and the remainder until the remainder is 0." , instance: euclidTeaching },
  },
  {
    id: "det2",
    contract: { kind: "typed", typed: ([a, b, c, d]) => laObject("determinant", "determinant", { a: [[a, b], [c, d]] }) },
    arity: 4,
    title: "A 2 × 2 determinant",
    competency: "MATH.algebra.determinants",
    type: "integer",
    mc: true,
    parse: () => null,
    // [a, b, c, d]: |a b; c d|
    reject: (v) => (v.some((x) => x < -6 || x > 9) || v[0] * v[3] === 0 || v[1] * v[2] === 0 || v[0] * v[3] === v[1] * v[2] ? "Only entries from −6 to 9, no zero product on either diagonal, and a non-zero determinant are supported." : null),
    prompt: ([a, b, c, d]) => `Find the determinant of the matrix [[${neg(a)}, ${neg(b)}], [${neg(c)}, ${neg(d)}]] (first row ${neg(a)}, ${neg(b)}; second row ${neg(c)}, ${neg(d)}).`,
    solve: ([a, b, c, d]) => ({ steps: [mul(a, d, "MATH.algebra.determinants", "main"), mul(b, c, "MATH.algebra.determinants", "other"), { id: "difference", op: "subtract", competency: "MATH.number.integer-add", inputs: [a * d, b * c], value: a * d - b * c }], answer: a * d - b * c }),
    // the signed area of the image of the unit square (shoelace over its four corners), not the ad − bc formula
    validate: ([a, b, c, d], v) => {
      const pts = [[0, 0], [a, c], [a + b, c + d], [b, d]];
      let twice = 0;
      for (let i = 0; i < 4; i++) twice += pts[i][0] * pts[(i + 1) % 4][1] - pts[(i + 1) % 4][0] * pts[i][1];
      return v === twice / 2;
    },
    bugs: ([a, b, c, d]) => [
      { id: "added-diagonals", kind: "procedural", competency: "MATH.algebra.determinants", says: "The two diagonal products were added; the determinant subtracts them: ad − bc.", predict: a * d + b * c },
      { id: "wrong-pairs", kind: "procedural", competency: "MATH.algebra.determinants", says: "The wrong entries were paired: multiply along the diagonals, a × d and b × c.", predict: a * c - b * d },
      { id: "reversed", kind: "procedural", competency: "MATH.algebra.determinants", says: "The products were subtracted the wrong way round: ad − bc, not bc − ad.", predict: b * c - a * d },
    ],
    variants: (p) => pairs(p, [[1, 5], [1, 5], [1, 5], [1, 5]], (v) => v[0] * v[3] !== v[1] * v[2]).slice(0, 80),
    stepWhy: (s) => (s.id === "main"
        ? ["The determinant of a 2 by 2 matrix is the main diagonal product minus the other diagonal product. First the main diagonal."]
        : s.id === "other"
          ? ["Then the product along the other diagonal."]
          : ["The determinant is the first product minus the second."]),
    explain: (s) => (s.id === "difference" ? `${neg(s.inputs[0])} − ${par(s.inputs[1])} = ${neg(show(s.value))}` : `${par(s.inputs[0])} × ${par(s.inputs[1])} = ${neg(show(s.value))}`),
    domain: [[-6, 9], [-6, 9], [-6, 9], [-6, 9]],
    keep: (v) => v.every((x) => x >= -3 && x <= 5) && v.filter((x) => x < 0).length <= 1,
    difficulty: (v) => (v.every((x) => x > 0) ? 1 : v.filter((x) => x < 0).length === 1 ? 2 : 3),
    teach: { idea: "The determinant of [[a, b], [c, d]] is ad − bc: the product down one diagonal minus the product down the other.", method: "Multiply top-left by bottom-right, multiply top-right by bottom-left, and subtract the second from the first. Keep the signs." },
  },
  {
    id: "lim",
    arity: 2,
    title: "A limit that needs factorising",
    competency: "MATH.calculus.limits",
    type: "integer",
    mc: true,
    parse: () => null,
    // [a, k]: lim x→a of k(x² − a²)/(x − a)
    reject: ([a, k]) => (a < 1 || a > 9 || k < 1 || k > 6 ? "Only lim x→a of k(x² − a²)/(x − a) with 1 ≤ a ≤ 9 and 1 ≤ k ≤ 6 is supported." : null),
    prompt: ([a, k]) => `Find lim (x → ${a}) of ${k === 1 ? "" : k}(x² − ${a * a}) ⁄ (x − ${a}).`,
    solve: ([a, k]) => ({ steps: [{ id: "factor", op: "evaluate", competency: "MATH.algebra.identities", inputs: [a], value: a }, { id: "cancel", op: "evaluate", competency: "MATH.calculus.limits", inputs: [a, k], value: 2 * a * k }], answer: 2 * a * k }),
    // the function's values close to a, from both sides
    validate: ([a, k], v) => {
      const f = (x: number) => (k * (x * x - a * a)) / (x - a);
      return typeof v === "number" && Math.abs(f(a + 1e-6) - v) < 1e-4 && Math.abs(f(a - 1e-6) - v) < 1e-4;
    },
    bugs: ([a, k]) => [
      { id: "zero-for-undefined", kind: "conceptual", competency: "MATH.calculus.limits", says: "0 ⁄ 0 was taken as 0; it means the expression must be simplified first (factorise and cancel).", predict: 0 },
      { id: "half-factor", kind: "procedural", competency: "MATH.algebra.identities", says: `x² − ${a * a} was taken as (x − ${a}) × x, which gives ${a * k}; it is (x − ${a})(x + ${a}), so after cancelling the limit is ${k === 1 ? "" : `${k} × `}(${a} + ${a}) = ${2 * a * k}.`, predict: a * k },
      { id: "top-only", kind: "conceptual", competency: "MATH.calculus.limits", says: `Only x² was put equal to ${a * a} (x = ${a}) and the rest was dropped, giving ${k === 1 ? `${a * a}` : `${k} × ${a * a} = ${k * a * a}`}; at x = ${a} the top and the bottom are both 0, so factorise and cancel (x − ${a}) first: the limit is ${2 * a * k}.`, predict: k * a * a },
    ],
    variants: (p) => pairs(p, [[1, 9], [1, 4]], () => true),
    stepWhy: (s) => (s.id === "factor"
        ? ["Putting x straight in gives 0 ⁄ 0, which has no value. Factorising shows a common factor that can be cancelled while x is not exactly the limit point."]
        : ["After cancelling, the expression has no problem at that point, so putting x in gives the limit."]),
    explain: (s) => (s.id === "factor" ? `x² − ${(s.inputs[0] as number) ** 2} = (x − ${s.inputs[0]})(x + ${s.inputs[0]}); cancel (x − ${s.inputs[0]})` : `Then put x = ${s.inputs[0]}: ${s.inputs[1]} × (${s.inputs[0]} + ${s.inputs[0]}) = ${show(s.value)}`),
    domain: [[1, 9], [1, 6]],
    difficulty: ([a, k]) => (k === 1 ? 1 : a * k <= 12 ? 2 : 3),
    teach: { idea: "When substituting gives 0 ⁄ 0, the limit still exists: simplify first, then substitute.", method: "Factorise x² − a² = (x − a)(x + a), cancel (x − a), then put x = a." },
  },
  {
    id: "condp",
    arity: 4,
    title: "A conditional probability from a table",
    competency: "MATH.probability.conditional",
    type: "fraction",
    mc: true,
    range: [0, 1],
    parse: () => null,
    // [p, q, r, s]: counts: chess club & girls p, chess & boys q, not chess & girls r, not chess & boys s. P(chess | girl)
    reject: (v) => (v.some((x) => x < 2 || x > 15) ? "Only counts from 2 to 15 are supported." : null),
    prompt: ([p, q, r, s]) => `In a class, ${p} girls and ${q} boys are in the chess club; ${r} girls and ${s} boys are not. A girl is chosen at random. What is the probability she is in the chess club? (A fraction is fine.)`,
    solve: ([p, , r]) => ({ steps: [{ id: "given", op: "add", competency: "MATH.number.addition", inputs: [p, r], value: p + r }, { id: "favourable", op: "divide", competency: "MATH.probability.conditional", inputs: [p, p + r], value: p / (p + r) }], answer: p / (p + r) }),
    // count girls one by one and the chess players among them
    validate: ([p, q, r, s], v) => {
      const people = [...Array(p).fill("GC"), ...Array(q).fill("BC"), ...Array(r).fill("GN"), ...Array(s).fill("BN")];
      const girls = people.filter((x) => x[0] === "G");
      return typeof v === "number" && near(girls.filter((x) => x[1] === "C").length / girls.length, v);
    },
    bugs: ([p, q, r, s]) => [
      { id: "whole-class", kind: "conceptual", competency: "MATH.probability.conditional", says: "The whole class was counted; given that a girl is chosen, only the girls count.", predict: p / (p + q + r + s) },
      { id: "reversed-condition", kind: "conceptual", competency: "MATH.probability.conditional", says: "The chess club was taken as the group; the question is among the girls.", predict: p / (p + q) },
      { id: "not-over-yes", kind: "procedural", competency: "MATH.probability.conditional", says: "Chess girls were compared with non-chess girls; a probability divides by all the girls.", predict: p / r },
    ],
    variants: (p) => pairs(p, [[1, 6], [1, 4], [1, 6], [1, 4]], () => true).slice(0, 80),
    stepWhy: (s) => (s.id === "given"
        ? ["We already know the chosen one is a girl, so only the girls count. We find how many girls there are."]
        : ["The probability is the girls in the chess club out of all the girls."]),
    explain: (s) => (s.id === "given" ? `Girls: ${s.inputs[0]} + ${s.inputs[1]} = ${show(s.value)}` : `Chess girls out of all girls: ${s.inputs[0]} ⁄ ${s.inputs[1]} = ${show(s.value)}`),
    domain: [[2, 15], [2, 15], [2, 15], [2, 15]],
    keep: (v) => v.every((x) => x <= 6),
    difficulty: ([p, , r]) => (gcd(p, p + r) === 1 && p + r <= 10 ? 1 : p + r <= 14 ? 2 : 3),
    teach: { idea: "P(A given B) counts only the cases where B happened: B becomes the whole.", method: "Find the group you are told about (the girls), then the fraction of that group with the property (in the chess club)." },
  },
];
/** The specification of the families written before families@2: their approved domains, difficulty and teaching hints
 * (the generators themselves are unchanged), and a multiple-choice form for the numeric ones. */
const SPEC_V1: Record<string, Partial<Def>> = {
  mul: { mc: true, domain: [[2, 12], [2, 12]], difficulty: ([a, b]) => (a <= 5 && b <= 5 ? 1 : a <= 9 && b <= 9 ? 2 : 3), teach: { visual: ([a, b]) => ({ type: "grid", rows: a, cols: b }), idea: "a × b counts a groups of b: the same as b groups of a.", method: "Rebuild a fact from one you know: double, add or take away one group, or split a factor." } },
  rect: { mc: true, domain: [[2, 12], [2, 12]], difficulty: ([l, w]) => (l * w <= 30 ? 1 : l * w <= 70 ? 2 : 3), teach: { visual: ([l, w]) => (l <= 12 && w <= 12 ? { type: "grid", rows: w, cols: l } : null), idea: "Area counts the unit squares that cover a shape.", method: "A rectangle has rows of equal squares: rows × squares in a row." } },
  eqfrac: { mc: true, domain: [[1, 9], [2, 10], [4, 100]], keep: ([a, b, d]) => a < b && d % b === 0 && d / b <= 10, difficulty: ([, b, d]) => (d / b <= 3 ? 1 : d / b <= 6 ? 2 : 3), teach: { visual: ([a, b, d]) => (d <= 24 && d % b === 0 ? { type: "strips", top: b, shaded: a, bottom: d, bottomShaded: (a * d) / b, labels: [`${a}/${b}`, `${(a * d) / b}/${d}`] } : null), idea: "Equal fractions cover the same amount: cutting every piece into k smaller pieces multiplies top and bottom by k.", method: "Find what the bottom was multiplied by, and multiply the top by the same number." } },
  fadd: { mc: true, domain: [[1, 11], [1, 11], [2, 12], [-1, 1]], keep: ([a, b, n, sgn]) => sgn !== 0 && (sgn > 0 ? a + b < n : b < a), difficulty: ([, , n]) => (n <= 6 ? 1 : n <= 9 ? 2 : 3), teach: { idea: "Like fractions count the same size of piece: add or take away the pieces.", method: "Add or subtract the tops; the bottom (the size of the pieces) stays." } },
  cint: { mc: true, domain: [[0, 8], [1, 12], [1, 12]], keep: ([a, b]) => b > a && b - a <= 9, difficulty: ([a, b, c]) => (a === 0 && c * (b - a) <= 30 ? 1 : c * (b - a) <= 60 ? 2 : 3), teach: { idea: "The integral of a constant c from a to b is the area of a rectangle: width b − a, height c.", method: "Width (upper minus lower) times height." } },
  quad: { domain: [[-10, 10], [-30, 30]], difficulty: ([p, q]) => (q > 0 && p < 0 ? 1 : q > 0 ? 2 : 3), teach: { idea: "If a product is zero, one of its factors is zero.", method: "Factorise x² + px + q = (x − r)(x − s), then each bracket gives a solution." } },
  linev: { mc: true, domain: [[2, 9], [-10, 10], [1, 9]], difficulty: ([m, c, t]) => (c >= 0 && m * t <= 30 ? 1 : c >= 0 ? 2 : 3), teach: { idea: "y = mx + c gives y for any x: m × x, then add c.", method: "Multiply m by the value of x first, then add (or subtract) c." } },
  meet: { domain: [[0, 4], [-4, 8]], difficulty: () => 2, teach: { idea: "Where two graphs meet, their y values are equal.", method: "Try each whole number and compare x × x with the line's value." } },
  above: { domain: [[1, 3], [-4, 6], [-3, 3]], difficulty: () => 1, teach: { idea: "A graph is higher at x when its y value there is larger.", method: "Work out both y values at that x and compare." } },
  alp: { mc: true, domain: [[0, 4], [-2, 12]], difficulty: () => 3, teach: { idea: "The area between two curves is the integral of (top − bottom) between where they meet.", method: "Find where they meet, check which is on top, integrate the difference." } },
  pow: { domain: [[2, 12], [2, 5]], difficulty: ([a, n]) => (powerOf(a, n) <= 100 ? 1 : powerOf(a, n) <= 1000 ? 2 : 3), teach: { idea: "aⁿ multiplies a by itself n times.", method: "Multiply step by step: 3, 9, 27, 81 for 3⁴." } },
  dist: { domain: [[2, 12], [1, 12]], difficulty: ([a, b]) => (a * b <= 30 ? 1 : a * b <= 70 ? 2 : 3), teach: { idea: "The number outside a bracket multiplies every term inside.", method: "Multiply along an arrow to each term." } },
  expand: { domain: [[-9, 9], [-9, 9]], keep: ([a, b]) => a < b, difficulty: ([a, b]) => (a > 0 && b > 0 ? 1 : a * b > 0 ? 2 : 3), teach: { idea: "(x + a)(x + b) has four products; two of them are x terms.", method: "The x coefficient is a + b and the constant is ab." } },
  dpow: { domain: [[1, 9], [2, 5], [1, 4]], difficulty: ([k, n, t]) => (n === 2 ? 1 : k * n * powerOf(t, n - 1) <= 200 ? 2 : 3), teach: { idea: "The derivative of k xⁿ is k n xⁿ⁻¹.", method: "Multiply by the power, lower it by one, then substitute." } },
  pint: { domain: [[0, 3], [1, 4], [1, 12], [1, 3]], difficulty: ([a, , , n]) => (a === 0 && n === 1 ? 1 : n <= 2 ? 2 : 3), teach: { idea: "An antiderivative of xⁿ is xⁿ⁺¹ ⁄ (n + 1).", method: "Raise the power, divide by the new power, then F(upper) − F(lower)." } },
  subst: { domain: [[0, 2], [1, 3], [1, 4], [1, 3]], difficulty: ([, , , n]) => (n === 1 ? 1 : n === 2 ? 2 : 3), teach: { idea: "With u = x² + c, 2x dx becomes du.", method: "Change the limits to u, integrate uⁿ, and evaluate between the u limits." } },
  disc: { domain: [[-12, 12], [-20, 20]], difficulty: ([p, q]) => (p > 0 && q > 0 ? 1 : 2), teach: { idea: "b² − 4ac decides how many real solutions there are.", method: "Positive: two; zero: one; negative: none." } },
};
for (const f of F) Object.assign(f, { ...SPEC_V1[f.id], ...f, ...(SPEC_V1[f.id]?.mc ? { mc: true } : {}) });
// families@2: the families written in fam/<domain>.ts (one id space; a duplicate id is an error)
const V2 = new Set<string>();
for (const f of DOMAIN_FAMILIES) {
  if (F.some((x) => x.id === f.id)) throw new Error(`families@2: duplicate family id ${f.id}`);
  F.push(f);
  V2.add(f.id);
}
// division-as-fraction@1: registered last, so the families before it keep their places (samples taken by position)
const WDIVF: Def = {
  // division-as-fraction@1: a whole number divided by a whole number, the answer written as a fraction or a mixed number
  // (13 ÷ 6 = 13/6 = 2 1/6; 3 ÷ 17 = 3/17). The one question that asks such a division on its own: step-first recovery
  // (step-first.ts) asks it when a problem's own division does not come out whole and its result does not end as a decimal, where
  // dropping the remainder (13 ÷ 6 = 2; 3 ÷ 17 = 0) is the slip. Not a module's pool (no domain): asked only for that gap, with the problem's own numbers
  // or numbers next to them.
  id: "wdivf",
  arity: 2,
  title: "A division written as a fraction",
  competency: "MATH.number.fraction-multiply",
  type: "fraction",
  parse: () => null,
  // [a, b]: a ÷ b, b from 2 to 99, a from 1 to 9999, not a multiple of b (a whole quotient is long division's)
  reject: ([a, b]) => (b < 2 || b > 99 || a < 1 || a > 9999 || a % b === 0 ? "Only a ÷ b with b from 2 to 99 and a from 1 to 9999, not a multiple of b, is supported." : null),
  prompt: ([a, b]) => `${a} ÷ ${b} = ? (Write the answer as a fraction${a > b ? " or a mixed number" : ""}.)`,
  solve: ([a, b]) => ({ steps: [{ id: "over", op: "divide", competency: "MATH.number.fraction-multiply", inputs: [a, b], value: a / b }], answer: a / b }),
  // independent: the answer taken b times, added up, gives a
  validate: ([a, b], v) => typeof v === "number" && near([...Array(b)].reduce((s) => s + v, 0), a),
  bugs: ([a, b]) => [
    { id: "dropped-remainder", kind: "procedural" as const, competency: "MATH.number.fraction-multiply", says: a > b ? `Only the whole part was kept: ${a} ÷ ${b} is ${Math.floor(a / b)} with ${a % b} left over, and the ${a % b} left over is ${a % b}/${b} more.` : `${b} does not go into ${a} even once, but that does not make it 0: ${a} shared into ${b} equal parts is ${a}/${b} of one.`, predict: Math.floor(a / b) },
    { id: "upside-down", kind: "conceptual" as const, competency: "MATH.number.fraction-multiply", says: `The fraction was turned upside down: ${a} ÷ ${b} is ${a} shared into ${b} equal parts, which is ${a}/${b}, not ${b}/${a}.`, predict: b / a },
  ],
  variants: () => [],
  stepWhy: () => ["A fraction is a division: the top number shared into as many equal parts as the bottom number says, so nothing is left over."],
  explain: (s) => `${s.inputs[0]} shared into ${s.inputs[1]} equal parts: ${s.inputs[0]} ÷ ${s.inputs[1]} = ${s.inputs[0]}/${s.inputs[1]}${Number(s.inputs[0]) > Number(s.inputs[1]) ? ` = ${Math.floor(Number(s.inputs[0]) / Number(s.inputs[1]))} ${Number(s.inputs[0]) % Number(s.inputs[1])}/${s.inputs[1]}` : ""}`,
};
F.push(WDIVF);
// one registry of families however the module is loaded (test runners may load it twice): shared on globalThis
const GF = globalThis as { __openpathFamilies?: Map<string, Def>; __openpathPools?: Map<string, { items: Problem[]; excluded: { params: number[]; reason: string }[]; ids: Set<string>; same: Map<string, string> }> };
export const FAMILIES: Map<string, Def> = (GF.__openpathFamilies ??= new Map(F.map((f) => [f.id, f])));

/** The options of a multiple-choice form: the answer and up to three mal-rule answers (the first prediction of each
 * written explanation, in order), topped up with nearby values; sorted by value, so the letters are reproducible.
 * For an answer written in its type's form (answers@2), the options are the answer, the explanations' predictions and
 * the family's distractors, distinct under the type's own equality, sorted as text. */
/** range@1: the meaningful range of this problem's answer (a probability, a cosine, a length), or null. */
export const rangeOf = (def: Def, p: number[]): [number, number] | null => (typeof def.range === "function" ? def.range(p) : def.range ?? null);
const within = (rg: [number, number] | null, v: number | null) => !rg || v === null || (v >= rg[0] - 1e-12 && v <= rg[1] + 1e-12);
function mcOptions(def: Def, p: number[], answer: Value, bugs: Bug[]): Value[] {
  if (def.id === "disc") return [0, 1, 2];
  const rg = rangeOf(def, p);
  if (typeof answer === "string") {
    const out: string[] = [];
    const add = (v: Value | undefined) => {
      if (typeof v !== "string" || sameAnswer(def.type, v, answer) || out.some((o) => sameAnswer(def.type, o, v) || o === v) || out.length >= 3) return;
      if (rg && !within(rg, numericValue(v))) return;
      out.push(v);
    };
    for (const b of bugs) add(b.predict === null ? undefined : Array.isArray(b.predict) ? undefined : b.predict);
    for (const v of def.distractors?.(p) ?? []) add(v);
    // range@1: the answer with the opposite sign, where the range allows it (a cosine's sign slip)
    if (rg && def.type === "exact") add(answer.startsWith("-") || answer.startsWith("−") ? answer.slice(1) : /^[\w√(]/.test(answer) && !/[+\-−]/.test(answer) ? `-${answer}` : undefined);
    if (out.length < 2) throw new Error(`families@2: ${def.id}(${p}) has too few wrong options for a multiple-choice form`);
    // a fixed order that differs from problem to problem (so the right letter is not always in the same place)
    const salt = `gen:${def.id}:${p.join(",")}`;
    return [...out, answer].sort((x, y) => fnv(salt + String(x)) - fnv(salt + String(y)) || (String(x) < String(y) ? -1 : 1));
  }
  const out: number[] = [];
  // range@1: an option outside the quantity's meaningful range (a probability above 1) is not offered
  const inRange = (v: number) => within(rg, v);
  const add = (v: number | undefined) => {
    if (v !== undefined && Number.isFinite(v) && inRange(v) && !near(v, answer as number) && !out.some((o) => near(o, v)) && ((answer as number) < 0 || v >= 0) && out.length < 3) out.push(v);
  };
  // families@2: a predicted wrong answer is offered whatever its sign (the wrong-sign answer is the point of a sign-rule
  // question); only the topped-up neighbours keep to the answer's sign. The first families keep their rule (the server
  // computes their options too).
  const addPredicted = (v: number | undefined) => {
    if (!V2.has(def.id)) return add(v);
    if (v !== undefined && Number.isFinite(v) && inRange(v) && !near(v, answer as number) && !out.some((o) => near(o, v)) && out.length < 3) out.push(v);
  };
  for (const b of bugs) addPredicted(b.predict === null ? undefined : Array.isArray(b.predict) ? (b.predict[0] as number) : (b.predict as number));
  for (const v of (def.distractors?.(p) ?? []) as number[]) add(v);
  // inside a range the whole-number neighbours are mostly outside it: the complement and nearby values in the range
  // the complement only for a bounded range (1 − p for a probability), never for a length (range to infinity)
  if (rg) {
    const a = answer as number;
    for (const v of [...(Number.isFinite(rg[1]) ? [rg[1] + rg[0] - a, (a + rg[1]) / 2] : []), a / 2, 2 * a, a * a]) add(v);
  }
  for (const v of [(answer as number) + 1, (answer as number) - 1, (answer as number) + 2, 2 * (answer as number), (answer as number) + 3, (answer as number) - 2]) add(v);
  // families@2: a fixed order that differs from problem to problem, so the right letter cannot be guessed from the
  // order of the values; the first families keep value order (the server computes their options too)
  if (V2.has(def.id)) {
    const salt = `gen:${def.id}:${p.join(",")}`;
    return [...out, answer].sort((x, y) => fnv(salt + show(x as number)) - fnv(salt + show(y as number)) || (x as number) - (y as number));
  }
  return [...out, answer].sort((x, y) => (x as number) - (y as number));
}
/** A value as the learner sees it: a family that works in decimals (money, measures, statistics) shows a terminating
 * value as a decimal ("54.5", not "109/2"); equal values are still equal answers. */
/** fmulw's last step: k × a/b = ka/b, and its simplest form when that is written differently. */
function fmulwResult([k, a, b]: number[], v: number): string {
  const top = `${k * a}/${b}`;
  return `So ${k} × ${a}/${b} = ${top}${show(v) === top ? "" : ` = ${show(v)}`}`;
}
/** Families whose multiple-choice options are shown with superscript squares (x², not x^2), like their prompts. */
const SUPERSCRIPT_OPTIONS = new Set(["ahlike"]);
function shown(def: Def, v: Value): string {
  if (!def.decimals || typeof v !== "number") return show(v);
  for (let dp = 0; dp <= 6; dp++) {
    const t = Math.round(v * 10 ** dp);
    if (Math.abs(t / 10 ** dp - v) < 1e-9) return (t / 10 ** dp).toFixed(dp).replace(/^-/, "-");
  }
  return show(v);
}
/** Whether a predicted value is the right answer (then the explanation cannot be seen on this problem). */
function predictsAnswer(def: Def, v: Value, answer: Value): boolean {
  if (typeof answer === "string" || typeof v === "string") return NEW_TYPES.has(def.type) ? sameAnswer(def.type, show(v), show(answer)) || show(v) === show(answer) : show(v) === show(answer);
  if (Array.isArray(v) || Array.isArray(answer)) return show(v) === show(answer);
  return near(v, answer);
}
const mcPrompt = (text: string) => `${text.replace(/ ?\((?:A fraction is fine\.|0, 1 or 2)\)$/, "").replace(/ What number goes in the box(?: \(it may be negative\))?\?$/, " Which number goes in the box?")} Choose one.`;

/** quad: a factor pair of q with the right product but the wrong sum (x² − 5x + 6 = (x − 1)(x − 6)?). */
function wrongPair(p: number, q: number, roots: number[]): Bug[] {
  const [m, n] = roots.map((r) => -r); // (x + m)(x + n)
  const sign = Math.sign(m) || 1;
  const cands: number[][] = [];
  for (let u = 1; u * u <= Math.abs(q); u++) {
    if (q % u) continue;
    const v = Math.abs(q) / u;
    if (q > 0) cands.push([sign * u, sign * v]);
    else cands.push([-u, v], [u, -v]);
  }
  for (const pair of cands) {
    if (pair[0] * pair[1] !== q || pair[0] + pair[1] === p || (pair[0] === m && pair[1] === n) || (pair[0] === n && pair[1] === m)) continue;
    const probe = Math.abs(m) <= 9 && Math.abs(n) <= 9 && m !== n && m + n !== 0 ? { probe: `gen:factor:${m},${n}` } : {};
    return [{ id: "pair-product-only", kind: "prerequisite", competency: "MATH.algebra.factorisation", says: `The numbers ${signedNum(pair[0])} and ${signedNum(pair[1])} multiply to ${q} but add to ${pair[0] + pair[1]}, not ${p}: the pair must give both the product and the sum.`, predict: pair.map((x) => -x).sort((x, y) => x - y), ...probe }];
  }
  return [];
}
const signedNum = (x: number) => (x < 0 ? `−${-x}` : String(x));
/** wording@1: one convention for the minus sign in what a learner reads (−3, not -3): a hyphen before a number, a
 * letter, a root or a bracket, at the start or after a space, bracket, = or comma, is shown as the minus sign. Only
 * the wording changes (prompts, explanations and steps); answers and options are compared as written. */
export const prose = (t: string) => t.replace(/(^|[\s(=,[|:;])-(?=[\d.a-zA-Zπ√(])/g, "$1−");
function build(def: Def, p: number[], form: Problem["form"] = "typed", topicPredictions = false): Problem {
  const q = buildRaw(def, p, form);
  return { ...q, prompt: prose(q.prompt), bugs: q.bugs.filter(b => topicPredictions || !b.diagnosticOnly).map((b) => ({ ...b, says: prose(b.says) })), ...(def.expanded && q.form !== "mc" ? { expanded: true as const } : {}) };
}
/** exact-ops@1: the skill is first taught in an earlier class than the competency (so a step may be said to "use" it) */
const earlierCache = new Map<string, boolean>();
function taughtEarlier(skill: string, competency: string): boolean {
  const k = `${skill}|${competency}`;
  let v = earlierCache.get(k);
  if (v === undefined) { const a = firstClassOf(skill), b = firstClassOf(competency); v = a !== null && b !== null && a < b; earlierCache.set(k, v); }
  return v;
}
function buildRaw(def: Def, p: number[], form: Problem["form"] = "typed"): Problem {
  const solved = def.solve(p);
  // operation-tags@1 (step-check.ts): an arithmetic step carries the competency of the operation it really performs
  const steps = operationTagged((form === "word" && def.wordSteps?.(p)) || solved.steps, def.competency, (skill) => taughtEarlier(skill, def.competency)), answer = solved.answer;
  if (!def.validate(p, answer)) throw new Error(`families@1: ${def.id}(${p}) failed its independent check`);
  const raw = def.bugs(p);
  // an explanation that predicts the right answer here cannot be seen on this problem: drop those predictions
  const bugs = raw.flatMap((b) => {
    if (b.predict === null) return [b];
    if (def.type === "set") return Array.isArray(b.predict) && show(b.predict) === show(answer) ? [] : [b];
    if (typeof answer !== "number" && typeof answer !== "string") return [b];
    if (!Array.isArray(b.predict)) return predictsAnswer(def, b.predict, answer) ? [] : [b];
    const keep = (b.predict as Value[]).filter((v) => !predictsAnswer(def, v as Value, answer)) as number[];
    return keep.length ? [{ ...b, predict: keep }] : [];
  });
  const drawn = def.figure?.(p) ?? null;
  const fig = drawn ? pictured(def.prompt(p), drawn) : null;
  const base = { family: def.id, params: p, competency: def.competency, skill: def.skill ?? def.competency, steps, ...(fig ? { figure: fig } : {}) };
  // pick@1: only the typed form taps (a multiple-choice form has its own options; a word form is read as a story)
  const picks = form === "typed" ? def.picks?.(p) : undefined;
  if (picks && (def.type === "choice" || picks.filter((x) => x.value === shown(def, answer)).length !== 1)) throw new Error(`families@1: ${def.id}(${p}) picks do not include the answer`);
  if (form === "mc") {
    if (!def.mc || (typeof answer !== "number" && typeof answer !== "string")) throw new Error(`families@1: ${def.id} has no multiple-choice form`);
    const opts = mcOptions(def, p, answer, raw.filter(b => !b.diagnosticOnly));
    const idx = (v: Value) => opts.findIndex((o) => (typeof o === "string" ? typeof v === "string" && (o === v || sameAnswer(def.type, v, o)) : typeof v === "number" && near(o as number, v)));
    const right = idx(answer);
    const mcBugs = bugs.flatMap((b) => {
      const vals = b.predict === null ? [] : Array.isArray(b.predict) ? b.predict : [b.predict];
      const ix = [...new Set(vals.map((v) => idx(v as Value)))].filter((i) => i >= 0 && i !== right);
      return ix.length ? [{ ...b, predict: ix.length === 1 ? ix[0] : ix }] : [];
    });
    // a family whose prompt writes squares as x² shows its options the same way (display only: the order, set by the
    // options' own text in mcOptions, does not change)
    const look = (t: string) => (SUPERSCRIPT_OPTIONS.has(def.id) ? t.replace(/\^2/g, "²") : t);
    return { ...base, id: `gen:${def.id}:${p.join(",")}:mc`, form, prompt: mcPrompt(def.prompt(p)), type: "choice", answer: "ABCD"[right], bugs: mcBugs, options: opts.map((o) => look(shown(def, o))) };
  }
  if (form === "word") {
    if (!def.word) throw new Error(`families@2: ${def.id} has no everyday-situation form`);
    // a choice family's everyday form keeps its own options and the letter of the right one
    if (def.type === "choice") {
      const own = def.choices?.(p);
      if (!own || typeof answer !== "number" || !own[answer]) throw new Error(`families@2: ${def.id}(${p}) needs choices for its everyday form`);
      return { ...base, id: `gen:${def.id}:${p.join(",")}:w`, form, prompt: def.word(p), type: "choice", answer: "ABCD"[answer], bugs, options: own };
    }
    return { ...base, id: `gen:${def.id}:${p.join(",")}:w`, form, prompt: def.word(p), type: def.type, answer: shown(def, answer), bugs };
  }
  const choice = def.type === "choice";
  // a family's own options (families@2), or the first family's fixed pair
  const own = choice && def.choices ? def.choices(p) : null;
  if (own && (own.length < 2 || own.length > 4 || new Set(own).size !== own.length || typeof answer !== "number" || !own[answer])) throw new Error(`families@2: ${def.id}(${p}) needs 2–4 distinct options and the index of the right one`);
  return { ...base, id: `gen:${def.id}:${p.join(",")}`, form, prompt: def.prompt(p), type: def.type, answer: choice ? "ABCD"[answer as number] : shown(def, answer), bugs, ...(choice ? { options: own ?? ["The line", "The parabola y = x²"] } : {}), ...(picks ? { picks } : {}) };
}

export type Parsed = { supported: true; problem: Problem } | { supported: false; reason: string; family?: string };
/** Written problem → a supported problem, or a reason it is not supported. Never a guess. */
export function parseProblem(text: string): Parsed {
  if (!text.trim()) return { supported: false, reason: "Nothing to read." };
  if (text.length > 200) return { supported: false, reason: "Too long: type one problem." };
  for (const def of F) {
    const p = def.parse(text);
    if (!p || p.some((x) => !Number.isFinite(x))) continue;
    const why = def.reject(p);
    if (why) return { supported: false, family: def.id, reason: why };
    return { supported: true, problem: build(def, p) };
  }
  return { supported: false, reason: "This is not one of the kinds of problem OpenPath can work through yet, so it will not guess what went wrong." };
}

/** A stored generated question id "gen:<family>:<params>" → the problem (null if unknown or unsupported). */
export function problemOf(id: string, topicPredictions = false): Problem | null {
  const m = id.match(/^gen:([a-z0-9]+):(-?\d+(?:,-?\d+)*)(?::(mc|w))?$/);
  const def = m && FAMILIES.get(m[1]);
  if (!def) return null;
  const p = m![2].split(",").map(Number);
  if (p.length !== def.arity || def.reject(p) || (m![3] === "mc" && !def.mc) || (m![3] === "w" && !def.word)) return null;
  try {
    return build(def, p, m![3] === "mc" ? "mc" : m![3] === "w" ? "word" : "typed", topicPredictions);
  } catch {
    return null;
  }
}
/**
 * guess-first@1: a question as something to guess before its working is shown. The choices are the verified answer and up
 * to two answers that the family's own written misunderstandings predict for these numbers; a wrong choice is answered
 * with that misunderstanding's own explanation. Nothing is invented: a question whose family predicts no wrong answer
 * (or whose answer is not one number or one short text) has no guess. The order is fixed by the question, not random.
 */
/** `pictured`: the question has a picture of its own, which is needed to answer it (any other picture on the screen belongs
 *  to the working and waits with it). */
export interface Guess { prompt: string; pictured: boolean; choices: { label: string; reply: string; right?: true }[] }
export function guessOf(id: string): Guess | null {
  const p = problemOf(id.replace(/:(mc|w)$/, "")), def = p && FAMILIES.get(p.family);
  if (!p || !def || p.type === "choice" || def.type === "set" || !p.answer || p.answer.length > 40) return null;
  const used = new Set([p.answer]), wrong: Guess["choices"] = [];
  for (const b of p.bugs) {
    if (wrong.length >= 2 || !b.says || b.says.length > 220) continue;
    const vals = b.predict === null ? [] : Array.isArray(b.predict) ? b.predict : [b.predict];
    const label = vals.filter((v) => typeof v === "number" || typeof v === "string").map((v) => shown(def, v as Value)).find((t) => t.length <= 40 && !used.has(t) && !predictsAnswer(def, t, p.answer));
    if (label === undefined) continue;
    used.add(label); wrong.push({ label, reply: b.says });
  }
  if (!wrong.length) return null;
  // where the right answer sits is fixed by the question's own text
  let h = 0; for (const c of p.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const choices = [...wrong]; choices.splice(h % (wrong.length + 1), 0, { label: p.answer, reply: "Yes. Now see how to get there.", right: true });
  return { prompt: p.prompt, pictured: !!p.figure, choices };
}
export const variantsOf = (pr: Problem): Problem[] => FAMILIES.get(pr.family)!.variants(pr.params).flatMap((p) => (FAMILIES.get(pr.family)!.reject(p) ? [] : [build(FAMILIES.get(pr.family)!, p)])).filter((v) => selectable(v.id));
/** teaching-contract@1 (adaptive-loop repair, square roots): the teaching for √(n²) from this question's own number: for a
 *  one-digit root the square fact; for a larger root, the tens it lies between, the last digit, and the check. */
function rootTeaching([n]: number[]): InstanceTeaching {
  const v = n * n;
  const concept = { title: "The square root of a perfect square", text: [`√${v} is the number that, multiplied by itself, makes ${v}.`, `So we look for the whole number whose square is ${v}.`] };
  if (n < 10) return { concept, worked: { result: n, steps: [
    { expression: `${n} × ${n} = ${v}`, explanation: "This is a square fact.", claims: [{ expr: `${n} × ${n}`, value: v }] },
    { expression: `√${v} = ${n}`, explanation: `${n} multiplied by itself makes ${v}.`, claims: [{ expr: `${n} × ${n}`, value: v }] },
  ] } };
  if (n % 10 === 0) { const k = n / 10; return { concept, worked: { result: n, steps: [
    { expression: `${k} × ${k} = ${k * k}`, explanation: "Start from the square fact without the zero.", claims: [{ expr: `${k} × ${k}`, value: k * k }] },
    { expression: `${n} × ${n} = ${v}`, explanation: `${n} is ${k} tens, so its square is ${k * k} hundreds.`, claims: [{ expr: `${n} × ${n}`, value: v }] },
    { expression: `√${v} = ${n}`, explanation: `${n} multiplied by itself makes ${v}.`, claims: [{ expr: `${n} × ${n}`, value: v }] },
  ] } }; }
  const lo = Math.floor(n / 10) * 10, hi = lo + 10, last = v % 10;
  const ends = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => (d * d) % 10 === last);
  const cands = ends.map((d) => lo + d);
  const other = cands.find((c) => c !== n);
  return { concept, worked: { result: n, steps: [
    { expression: `${lo} × ${lo} = ${lo * lo} and ${hi} × ${hi} = ${hi * hi}`, explanation: `${v} lies between them, so √${v} lies between ${lo} and ${hi}.`, claims: [{ expr: `${lo} × ${lo}`, value: lo * lo }, { expr: `${hi} × ${hi}`, value: hi * hi }] },
    { expression: `${v} ends in ${last}, so the root ends in ${ends.join(" or ")}`, explanation: `Only ${ends.map((d) => `${d} × ${d} = ${d * d}`).join(" and ")} end in ${last}. So the root is ${cands.join(" or ")}.`, claims: ends.map((d) => ({ expr: `${d} × ${d}`, value: d * d })) },
    { expression: `√${v} = ${n}`, explanation: `Check: ${n} × ${n} = ${v}${other ? `, while ${other} × ${other} = ${other * other}` : ""}.`, claims: [{ expr: `${n} × ${n}`, value: v }, ...(other ? [{ expr: `${other} × ${other}`, value: other * other }] : [])] },
  ] } };
}
/** teaching-contract@1 (stage 2, arithmetic progressions): the teaching for one progression [a, d, n]. */
function apTeaching([a, d, n]: number[]): InstanceTeaching {
  const t = (k: number) => a + (k - 1) * d, answer = t(n);
  return {
    concept: { title: "Adding the same difference", text: [`${a}, ${t(2)}, ${t(3)}, … goes up by ${d} each time: ${d} is the common difference.`, `To reach term ${n} from term 1 you make ${n - 1} jumps of ${d}, not ${n}.`] },
    // the three terms the question gives
    representation: { kind: "sequence-table", rows: [1, 2, 3].map((k) => ({ n: k, value: t(k), how: k === 1 ? "start" : `${a} + ${k - 1} × ${d}` })), change: "difference", caption: `Each term is ${d} more than the one before` },
    worked: {
      result: answer,
      steps: [
        { expression: `d = ${t(2)} − ${a} = ${d}`, explanation: "The common difference is any term minus the one before it.", claims: [{ expr: `${t(2)} − ${a}`, value: d }, { expr: `${t(3)} − ${t(2)}`, value: d }] },
        { expression: `Jumps from term 1 to term ${n}: ${n} − 1 = ${n - 1}`, explanation: "Count the jumps between terms, not the terms.", claims: [{ expr: `${n} − 1`, value: n - 1 }] },
        { expression: `Term ${n} = ${a} + ${n - 1} × ${d} = ${a} + ${(n - 1) * d} = ${answer}`, explanation: `Start at the first term and add ${n - 1} jumps of ${d}.`, claims: [{ expr: `${n - 1} × ${d}`, value: (n - 1) * d }, { expr: `${a} + ${(n - 1) * d}`, value: answer }] },
      ],
    },
  };
}
/** teaching-contract@1 (stage 2, Euclid's algorithm): the teaching for one pair [a, b]: the division steps themselves. */
function euclidTeaching([a, b]: number[]): InstanceTeaching {
  const rows: { dividend: number; divisor: number; quotient: number; remainder: number }[] = [];
  let [x, y] = [b, a];
  while (y) { rows.push({ dividend: x, divisor: y, quotient: Math.floor(x / y), remainder: x % y }); [x, y] = [y, x % y]; }
  const g = x;
  return {
    concept: { title: "Euclid's division algorithm", text: [`Any number that divides both ${b} and ${a} also divides the remainder when ${b} is divided by ${a}.`, "So the HCF does not change when the larger number is replaced by that remainder. Repeat until the remainder is 0: the last divisor is the HCF."] },
    representation: { kind: "division-chain", rows, caption: `Each divisor and remainder move down a row; the last divisor, ${g}, is the HCF` },
    worked: {
      result: g,
      steps: [
        ...rows.map((r) => ({ expression: `${r.dividend} = ${r.quotient} × ${r.divisor} + ${r.remainder}`, explanation: r.remainder ? `Divide ${r.dividend} by ${r.divisor}: the remainder ${r.remainder} becomes the next divisor.` : `The remainder is 0, so ${r.divisor} divides ${r.dividend} exactly.`, claims: [{ expr: `${r.quotient} × ${r.divisor} + ${r.remainder}`, value: r.dividend }] })),
        { expression: `HCF(${a}, ${b}) = ${g}`, explanation: `The last non-zero remainder (the last divisor) is the HCF. Check: ${a} = ${a / g} × ${g} and ${b} = ${b / g} × ${g}.`, claims: [{ expr: `${a / g} × ${g}`, value: a }, { expr: `${b / g} × ${g}`, value: b }] },
      ],
    },
  };
}
export const explainStep = (pr: Problem, s: Step) => prose(FAMILIES.get(pr.family)!.explain(s));
/** step-why@1: the plain-words reason for each step of a worked question (null where the family gives none). */
export const whyStep = (pr: Problem, s: Step): string[] | null => { const w = FAMILIES.get(pr.family)?.stepWhy?.(s); return w && w.length ? w.map(prose) : null; };
/** The reasons for every step of question `id`, lined up with its worked lines (worked(): the prompt, then one line a step). */
export function stepWhys(id: string | undefined): (string[] | null)[] | null {
  const pr = id ? problemOf(id) : null;
  if (!pr) return null;
  const w = pr.steps.map((s) => whyStep(pr, s));
  return w.some(Boolean) ? w : null;
}

// ---------------------------------------------------------------- decomposition (decomposition@2)

export interface StepQuestion {
  step: Step;
  /** A question for this step, from another family, when the step is itself a supported problem. */
  question: Problem | null;
  /** Grade the step's competency belongs to. */
  grade: number;
}
/**
 * A problem's steps as questions a learner can answer on their own, each tied to the competency it uses. A younger
 * learner gets only steps at or below their grade; the full problem is offered only when every step is.
 */
export function decompose(pr: Problem, grade: number) {
  const steps: StepQuestion[] = pr.steps.map((s) => ({ step: s, grade: graph.get(s.competency).gradeRange[0], question: stepQuestion(pr, s) }));
  const forGrade = steps.filter((s) => s.grade <= grade && s.question);
  return { problem: pr, steps, forGrade, full: steps.every((s) => s.grade <= grade) && graph.get(pr.competency).gradeRange[0] <= grade };
}
function stepQuestion(pr: Problem, s: Step): Problem | null {
  const at = (fam: string, p: number[]) => (FAMILIES.get(fam)!.reject(p) ? null : build(FAMILIES.get(fam)!, p));
  if (s.op === "multiply" && s.inputs.every((x) => typeof x === "number")) return at("mul", s.inputs as number[]);
  if (s.op === "evaluate" && s.competency === EXP && s.inputs.every((x) => typeof x === "number")) return at("pow", s.inputs as number[]);
  if (pr.family === "alp") {
    const [m, c] = pr.params;
    if (s.id === "line-value") return at("linev", [m, c, s.inputs[2] as number]);
    if (s.id === "meet") return at("quad", [-m, -c]);
    if (s.id === "meet-try") return at("meet", [m, c]);
    if (s.id === "above") return at("above", [m, c, s.inputs[0] as number]);
  }
  if (pr.family === "cint" && s.id === "width") return null;
  return null;
}

// ---------------------------------------------------------------- the release pool of a family (spec@1)

const fnv = (str: string) => {
  let x = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) x = Math.imul(x ^ str.charCodeAt(i), 0x01000193) >>> 0;
  return x;
};
/** cap@2: a capped pool takes its problems in turn from each value of the first parameter (most families use it for
 * the kind of question), hash-ordered within each, so every kind reaches learners in fair shares (a plain hash cut
 * left whole kinds out). A first parameter with more than 12 values is not a kind: the plain hash order is kept. */
function capped(fam: string, def: Def, list: number[][], cap: number): number[][] {
  const order = (xs: number[][]) => xs.map((p) => ({ p, h: fnv(`gen:${fam}:${p.join(",")}`) })).sort((a, b) => a.h - b.h).map((x) => x.p);
  const kinds = def.domain && def.domain[0][1] - def.domain[0][0] < 12 ? [...new Set(list.map((p) => p[0]))].sort((a, b) => a - b) : null;
  let picked: number[][];
  if (!kinds || kinds.length < 2) picked = order(list).slice(0, cap);
  else {
    const groups = kinds.map((k) => order(list.filter((p) => p[0] === k)));
    picked = [];
    for (let i = 0; picked.length < cap && groups.some((g) => i < g.length); i++) for (const g of groups) if (i < g.length && picked.length < cap) picked.push(g[i]);
  }
  return picked.sort((a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; });
}
/** Every parameter choice in the domain ranges that `keep` and `reject` allow (before validation). */
const candCache = new Map<string, number[][]>();
export function candidates(fam: string): number[][] {
  const def = FAMILIES.get(fam);
  if (!def?.domain) return [];
  const hit = candCache.get(fam);
  if (hit && FAMILIES.get(fam) === def) return hit;
  const size = def.domain.reduce((n, [lo, hi]) => n * (hi - lo + 1), 1);
  // a very large domain with a cap (five-digit numbers …): a fixed, hash-chosen sample instead of every combination
  if (def.cap && size > 300_000) {
    const seen = new Set<string>();
    const out: number[][] = [];
    let state = fnv(`sample:${fam}`) || 1;
    const rnd = () => ((state = Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) >>> 0), (state = (state ^ (state >>> 12)) >>> 0), state / 4294967296);
    for (let k = 0; k < def.cap * 120 && out.length < def.cap * 3; k++) {
      const p = def.domain.map(([lo, hi]) => lo + Math.floor(rnd() * (hi - lo + 1)));
      const key = p.join(",");
      if (seen.has(key)) continue;
      seen.add(key);
      if ((!def.keep || def.keep(p)) && !def.reject(p)) out.push(p);
    }
    const picked = capped(fam, def, out, def.cap);
    candCache.set(fam, picked);
    return picked;
  }
  const out: number[][] = [];
  const rec = (i: number, acc: number[]) => {
    if (i === def.domain!.length) {
      if ((!def.keep || def.keep(acc)) && !def.reject(acc)) out.push([...acc]);
      return;
    }
    for (let v = def.domain![i][0]; v <= def.domain![i][1]; v++) rec(i + 1, [...acc, v]);
  };
  rec(0, []);
  // a capped family releases a fixed, hash-chosen subset (spread across the domain, the same on every build)
  if (def.cap && out.length > def.cap) return capped(fam, def, out, def.cap);
  return out;
}
type PoolEntry = { items: Problem[]; excluded: { params: number[]; reason: string }[]; ids: Set<string>; same: Map<string, string> };
const poolCache: Map<string, PoolEntry> = (GF.__openpathPools ??= new Map<string, PoolEntry>());
/** The family's release pool: every candidate that builds and passes its independent check. A candidate that fails
 * is EXCLUDED (never offered), with the reason, so one bad parameter choice cannot reach a learner. */
export function pool(fam: string) {
  const hit = poolCache.get(fam);
  if (hit) return hit;
  const def = FAMILIES.get(fam)!;
  const items: Problem[] = [];
  const excluded: { params: number[]; reason: string }[] = [];
  // distinct@1: a parameter choice that shows the learner exactly the question an earlier one shows (same wording,
  // picture and options) is the same question: it is not released again, and answering either is one exposure
  const shownAs = new Map<string, { id: string; answer: string }>();
  const same = new Map<string, string>();
  for (const p of candidates(fam)) {
    try {
      const q = build(def, p);
      const sig = `${q.prompt}\u0000${JSON.stringify(q.figure ?? null)}\u0000${JSON.stringify(q.options ?? null)}`;
      const first = shownAs.get(sig);
      if (first) {
        // the same question with another answer is ambiguous: a defect of the family (the specification check fails it)
        excluded.push({ params: p, reason: first.answer === q.answer ? `shows the same question as ${first.id} (distinct@1)` : `AMBIGUOUS: shows the same question as ${first.id} but answers ${q.answer}, not ${first.answer}` });
        same.set(q.id, first.id);
        continue;
      }
      shownAs.set(sig, { id: q.id, answer: q.answer });
      items.push(q);
    } catch (e) {
      excluded.push({ params: p, reason: String((e as Error).message) });
    }
  }
  const r = { items, excluded, ids: new Set(items.map((x) => x.id)), same };
  poolCache.set(fam, r);
  return r;
}
/** TEST ONLY: forget the computed pools (after a test changes a generator, to see what the change does). */
export const resetPools = () => {
  poolCache.clear();
  candCache.clear();
};
/** The base (typed) id of a generated question: "gen:f:p" for both "gen:f:p" and "gen:f:p:mc" (one exposure). */
export const exposureKey = (qid: string) => {
  if (!qid.startsWith("gen:")) return qid;
  const base = qid.replace(/:(mc|w)$/, "");
  // distinct@1: a parameter choice that shows the same question as a released one is the same exposure
  const fam = base.split(":")[1];
  return (FAMILIES.has(fam) && pool(fam).same.get(base)) || base;
};
/** freshness@2: the problem a question asks, whatever its label or answer format (a family's own problemKey, else its exposure). */
export const problemKeyOf = (qid: string) => {
  const key = exposureKey(qid);
  if (!qid.startsWith("gen:")) return key;
  const p = problemOf(qid.replace(/:(mc|w)$/, ""));
  const k = p && FAMILIES.get(p.family)?.problemKey;
  return k ? `problem:${p!.family}:${k(p!.params)}` : key;
};
/** Whether a generated question is in its family's release pool. */
export function inPool(qid: string): boolean {
  const m = qid.match(/^gen:([a-z0-9]+):(-?\d+(?:,-?\d+)*)(?::(mc|w))?$/);
  if (!m || !FAMILIES.get(m[1])?.domain) return false;
  const def = FAMILIES.get(m[1])!;
  const p = m[2].split(",").map(Number);
  if (p.length !== def.arity || p.some((v, i) => v < def.domain![i][0] || v > def.domain![i][1]) || (def.keep && !def.keep(p))) return false;
  if ((m[3] === "mc" && !def.mc) || (m[3] === "w" && !def.word)) return false;
  // question-status@1: a quarantined presentation is not in the released pool for any purpose (selection, grading credit)
  if (!selectable(qid)) return false;
  return pool(m[1]).ids.has(exposureKey(qid));
}
export type Phase = "retention" | "diagnostic" | "check" | "practice";
/** A question's phase in its family's pool (a fixed partition by parameters, so a delayed-check question is never
 * met in practice, and both answer formats of one problem share a phase). */
export function phaseOf(qid: string): Phase {
  const k = fnv(exposureKey(qid)) % 10;
  return k < 2 ? "retention" : k === 2 ? "diagnostic" : k < 5 ? "check" : "practice";
}
export const difficultyOf = (pr: Problem) => FAMILIES.get(pr.family)?.difficulty?.(pr.params) ?? 2;
/** level@1: the grade a generated question belongs to (its family's grade(p)); for a family that does not say, a skill
 * first taught in Class 1–3 places a question whose numbers (as its family declares them, number-band@2) are above that
 * class in the class they fit; otherwise null. The class is a property of the problem (its parameters), so every answer
 * format of one problem (typed, multiple choice, everyday situation) is in the same class. */
const bandCache = new Map<string, number | null>();
export function gradeOfQuestion(qid: string): number | null {
  const m = /^gen:([a-z0-9]+):(-?\d+(?:,-?\d+)*)/.exec(qid);
  const def = m ? FAMILIES.get(m[1]) : undefined;
  if (def && !def.grade) {
    const key = `${m![1]}:${m![2]}`;
    if (!bandCache.has(key)) {
      const first = def.band ? firstClassOf(def.competency) : null;
      const pr = first !== null && first <= 3 ? problemOf(`gen:${key}`) : null;
      let c: number | null = null;
      if (pr) {
        const n = def.band!(pr.params);
        const ans = numericAnswer(pr.answer);
        c = bandClass(first!, { ...n, amounts: ans === null ? n.amounts : [...n.amounts, ans] });
      }
      // a question of the class the skill starts in stays "no particular grade" (as before); only one above it is placed
      bandCache.set(key, c !== null && c > first! ? c : null);
    }
    return bandCache.get(key)!;
  }
  if (!def?.grade) return null;
  try {
    return def.grade(m![2].split(",").map(Number));
  } catch {
    return null;
  }
}
/** The pool items of one phase, in a stable order, as question ids (both formats where the family has them). */
export function phasePool(fam: string, phase: Phase): string[] {
  const def = FAMILIES.get(fam)!;
  return pool(fam)
    .items.filter((x) => phaseOf(x.id) === phase)
    .sort((a, b) => fnv(a.id) - fnv(b.id) || a.id.localeCompare(b.id))
    .map((x, i) => (def.mc && x.type !== "set" && x.type !== "choice" && i % 2 === 1 ? `${x.id}:mc` : x.id))
    .filter(selectable);
}
