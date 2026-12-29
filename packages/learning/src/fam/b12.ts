/**
 * Batch b12 (families@2), Grades 9–11 algebra, coordinate geometry and circle geometry: multiplying and dividing
 * polynomials, the remainder and factor theorems, linear rules and equations in two variables, GCD and LCM of
 * polynomials, rational expressions, composition of functions, pairs of linear equations and systems in three
 * variables, square roots of polynomials, zeros and their symmetric functions, solving quadratics with graphs and
 * tables, sums of powers, distance, midpoint and parallelogram vertices from coordinates, areas from coordinates,
 * and circle theorems (angles, chords, which theorem justifies a step). Written by OpenPath; CC0.
 */
import type { Bug, Def, Step, Value } from "../family-kit";
import { laObject } from "../typed-contract.ts";
import { fmt, gcd, near, sup } from "../family-kit";
import { workedStepSkill } from "../step-check";
import { evaluate, parse, sameAnswer, type AnswerType } from "../answer-types";

const POLY = "MATH.algebra.polynomials";
const FT = "MATH.algebra.factor-theorem";
const L2 = "MATH.algebra.linear-two-variables";
const GL = "MATH.algebra.polynomial-gcd-lcm";
const RATX = "MATH.algebra.rational-expressions";
const FOP = "MATH.algebra.function-operations";
const SYS = "MATH.algebra.linear-systems";
const SYS3 = "MATH.algebra.linear-systems-three-variables";
const PSQ = "MATH.algebra.polynomial-square-root";
const ZER = "MATH.algebra.polynomial-zeros";
const QG = "MATH.algebra.quadratic-graphs";
const PS = "MATH.sequences.power-sums";
const DI = "MATH.coordinate.distance-intro";
const PA = "MATH.coordinate.polygon-area";
const CT = "MATH.geometry.circle-theorems";
// supporting competencies (steps and explanations)
const INTADD = "MATH.number.integer-add";
const IMUL = "MATH.number.integer-multiply";
const EXP = "MATH.number.exponents";
const IDN = "MATH.algebra.identities";
const FAC = "MATH.algebra.factorisation";
const SURD = "MATH.number.radicals";
const LIN = "MATH.algebra.linear-equations";
const PYTH = "MATH.geometry.pythagoras";
const CART = "MATH.coordinate.cartesian";
const TRI = "MATH.geometry.triangle-properties";
const SQRT = "MATH.number.square-roots";
const SIMP = "MATH.algebra.algebra-simplify";
const TAREA = "MATH.measurement.triangle-area";

const none = () => null;
const NAMES = ["Anu", "Ravi", "Meena", "Arjun", "Kavya", "Imran", "Divya", "Karthik", "Priya", "Selvi"];
const nm = (k: number) => NAMES[((k % NAMES.length) + NAMES.length) % NAMES.length];
/** A whole number as printed: − for minus. */
const N = (v: number) => (v < 0 ? `−${-v}` : String(v));
/** A rational number as printed: 3/2, −1/4. */
const Q = (v: number) => {
  const s = fmt(v);
  return s.startsWith("-") ? `−${s.slice(1)}` : s;
};
/** A sum of terms [coefficient, letter part]: "2x − y + 3". */
function lin(terms: [number, string][]): string {
  let out = "";
  for (const [c, v] of terms) {
    if (c === 0) continue;
    const a = Math.abs(c);
    const body = `${a === 1 && v ? "" : a}${v}`;
    out = out ? `${out} ${c < 0 ? "−" : "+"} ${body}` : `${c < 0 ? "−" : ""}${body}`;
  }
  return out || "0";
}
/** A polynomial from its coefficients, highest power first: [2, 0, −3, 1] → "2x³ − 3x + 1". */
const pl = (cs: number[], v = "x") => lin(cs.map((c, i) => [c, cs.length - 1 - i === 0 ? "" : cs.length - 1 - i === 1 ? v : `${v}${sup(cs.length - 1 - i)}`]));
const tup = (...vs: number[]) => `(${vs.map(Q).join(", ")})`;
const inR = (p: number[], r: [number, number][]) => p.length === r.length && p.every((v, i) => Number.isInteger(v) && v >= r[i][0] && v <= r[i][1]);
/** The numbers of a written tuple "(3/2, −1)" (null if not readable). */
function nums(v: Value): number[] | null {
  if (typeof v !== "string") return null;
  const t = v.trim().replace(/^\(/, "").replace(/\)$/, "");
  try {
    const out = t.split(",").map((x) => evaluate(parse(x), {}));
    return out.every(Number.isFinite) ? out : null;
  } catch {
    return null;
  }
}
/** The value of a written expression in x at a point (NaN if not readable). */
function at(v: Value, x: number): number {
  if (typeof v !== "string") return NaN;
  try {
    return evaluate(parse(v), { x });
  } catch {
    return NaN;
  }
}
const num = (v: Value): number => (typeof v === "number" ? v : at(v, 0));
const close = (a: number, b: number) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));
const horner = (cs: number[], x: number) => cs.reduce((s, c) => s * x + c, 0);
const mulP = (a: number[], b: number[]) => {
  const out = Array(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j] += x * y)));
  return out;
};
const sqfree = (n: number): [number, number] => {
  let k = 1;
  let m = n;
  for (let p = 2; p * p <= m; p++)
    while (m % (p * p) === 0) {
      m /= p * p;
      k *= p;
    }
  return [k, m];
};
/** √n in simplest form: 5√2, 7, 2√3. */
const surd = (n: number) => {
  const [k, m] = sqfree(n);
  return m === 1 ? String(k) : `${k === 1 ? "" : k}√${m}`;
};
const isSq = (n: number) => n >= 0 && Number.isInteger(Math.sqrt(n));
const hsh = (s: string) => {
  let x = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return x;
};
/** A fixed order of n options for these parameters (so the right letter moves from problem to problem). */
const perm = (p: number[], n: number) => [...Array(n).keys()].map((i) => ({ i, k: hsh(`${p.join(",")}#${i}`) })).sort((a, b) => a.k - b.k).map((o) => o.i);
const B = (id: string, kind: Bug["kind"], competency: string, says: string, predict: Value | null): Bug => ({ id, kind, competency, says, predict });
const keepBugs = (bs: Bug[]) => bs.filter((b) => b.predict !== null && !(Array.isArray(b.predict) && b.predict.length === 0));
const st = (id: string, op: string, competency: string, inputs: (number | string)[], value: Value): Step => ({ id, op, competency, inputs, value });
/** ax + by = c as printed. */
const eq2 = (a: number, b: number, c: number) => `${lin([[a, "x"], [b, "y"]])} = ${N(c)}`;
const eq3 = (r: number[], c: number) => `${lin([[r[0], "x"], [r[1], "y"], [r[2], "z"]])} = ${N(c)}`;
const deg = (d: number) => `${d}°`;

// ---------------------------------------------------------------- arith-ops@1
/**
 * arith-ops@1: the signed arithmetic inside a method, one step per operation (two numbers in, one number out), so
 * recovery can see it: operationTagged adds `uses: integer-multiply` to a product or quotient with a negative number and
 * `uses: integer-add` to a sum or difference with one. A family writes its working once as a function of a Calc; run
 * with a slip, the same working gives the answer of a learner who makes that slip at every operation where it bites
 * (operation by operation, never the size of the right answer).
 *   sign:   a product or quotient of a positive and a negative number is made positive ((−3) × 4 = 12)
 *   subneg: taking away a negative number is done as taking away a positive one (5 − (−3) = 2)
 */
type Slip = "sign" | "subneg";
interface Calc {
  mul(id: string, a: number, b: number): number;
  div(id: string, a: number, b: number): number;
  add(id: string, a: number, b: number): number;
  sub(id: string, a: number, b: number): number;
  steps: Step[];
  /** the operations the slip changed, in order: [op, a, b] */
  hit: [string, number, number][];
}
function calc(competency: string, slip?: Slip): Calc {
  const steps: Step[] = [];
  const hit: [string, number, number][] = [];
  // −0 (from (−1) × 0) is written and carried as 0
  const rec = (id: string, op: string, a: number, b: number, v: number) => ((v = v === 0 ? 0 : v), steps.push(st(id, op, competency, [a, b], v)), v);
  const signed = (op: string, a: number, b: number, v: number) => (slip === "sign" && v !== 0 && (a < 0) !== (b < 0) ? (hit.push([op, a, b]), -v) : v);
  return {
    steps,
    hit,
    // multiplying by 1 or −1 is copying (with or without the sign), not a times fact: the slip is not applied there
    mul: (id, a, b) => rec(id, "multiply", a, b, Math.abs(a) === 1 || Math.abs(b) === 1 ? a * b : signed("multiply", a, b, a * b)),
    div: (id, a, b) => rec(id, "divide", a, b, signed("divide", a, b, a / b)),
    add: (id, a, b) => rec(id, "add", a, b, a + b),
    sub: (id, a, b) => rec(id, "subtract", a, b, slip === "subneg" && b < 0 ? (hit.push(["subtract", a, b]), a + b) : a - b),
  };
}
/** arith-ops@1: the first multiplication the sign slip changed that an integer-multiplication question can ask. */
const signProbe = (c: Calc): string | undefined => {
  const m = c.hit.find(([op, a, b]) => op === "multiply" && Number.isInteger(a) && Number.isInteger(b) && Math.abs(a) >= 2 && Math.abs(b) >= 2 && Math.abs(a) <= 15 && Math.abs(b) <= 15);
  return m ? `gen:ajimul:${m[1]},${m[2]}` : undefined;
};
/** arith-ops@1: the first subtraction of a negative number that an integer-addition question can ask. */
const subProbe = (c: Calc): string | undefined => {
  const m = c.hit.find(([op, a, b]) => op === "subtract" && Number.isInteger(a) && Number.isInteger(b) && a !== 0 && Math.abs(a) <= 40 && Math.abs(b) <= 40);
  return m ? `gen:aiint:${m[1]},${m[2]},1` : undefined;
};
const opSym: Record<string, string> = { multiply: "×", divide: "÷", add: "+", subtract: "−" };
const pq = (v: number) => (v < 0 ? `(${Q(v)})` : Q(v));
/**
 * arith-ops@1: the sign-slip bug for a working: a hypothesis to check with an integer question (prerequisite), never a
 * diagnosis on its own. Kept only when the slip changes the answer and predicts something no other explanation does.
 */
/**
 * arith-ops@1: the multiple-choice form takes its wrong options from the bugs' predictions, in order, until it has three
 * (families.ts mcOptions: a number within the answer's range, or a written answer different under its type's equality).
 * A new explanation must not change a question already released (its options and its key letter), so it is added only
 * where the family's own explanations already fill the three wrong options.
 */
function mcFull(own: Bug[], answer: Value, type: AnswerType, rg?: [number, number]): boolean {
  const out: Value[] = [];
  for (const b of own) {
    const v = b.predict === null ? undefined : Array.isArray(b.predict) ? (typeof answer === "number" ? b.predict[0] : undefined) : b.predict;
    if (typeof answer === "number") {
      if (typeof v === "number" && Number.isFinite(v) && (!rg || (v >= rg[0] - 1e-12 && v <= rg[1] + 1e-12)) && !near(v, answer) && !out.some((o) => near(o as number, v))) out.push(v);
    } else if (typeof v === "string" && !sameAnswer(type, v, answer as string) && !out.some((o) => o === v || sameAnswer(type, o as string, v))) out.push(v);
  }
  return out.length >= 3;
}
interface SlipOpts {
  /** the family's answer type (for the options' equality) */
  type: AnswerType;
  /** other new explanations, whose predictions this one must not repeat */
  also?: Bug[];
  /** the family's answer range when it has one (fam/index.ts RANGES), which the options keep to */
  rg?: [number, number];
  /** false: no probe question (the skill it would probe is not a support of this family's competency) */
  probe?: boolean;
}
function slipBug<T extends Value>(work: (c: Calc) => T | null, answer: T, own: Bug[], slip: Slip, { type, also = [], rg, probe = true }: SlipOpts): Bug[] {
  // a written answer's prediction given as a one-item list is still matched against a typed answer, but the multiple-choice
  // builder skips list predictions for written answers, so the released options stay as they are (sweep@1)
  const listOnly = !mcFull(own, answer, type, rg);
  if (listOnly && typeof answer !== "string") return [];
  const others = [...own, ...also];
  const c = calc("", slip);
  let v: T | null;
  try {
    v = work(c);
  } catch {
    return [];
  }
  if (v === null || !c.hit.length || (typeof v === "number" && !Number.isFinite(v))) return [];
  const same = (p: Value | null) => p !== null && JSON.stringify(p) === JSON.stringify(v);
  if (JSON.stringify(v) === JSON.stringify(answer) || others.some((b) => same(b.predict))) return [];
  const [op, a, b] = c.hit[0];
  const right = op === "multiply" ? a * b : op === "divide" ? a / b : a - b;
  const wrong = op === "subtract" ? a + b : -right;
  const out: Bug[] = slip === "sign"
    ? [{ id: "sign-rule", kind: "prerequisite", competency: IMUL, says: `A positive and a negative number gave a positive answer: ${Q(a)} ${opSym[op]} ${pq(b)} is ${Q(right)}, not ${Q(wrong)}. Different signs give a negative answer; the same signs give a positive one.`, predict: v, ...((p) => (p && probe ? { probe: p } : {}))(signProbe(c)) }]
    : [{ id: "subtract-negative", kind: "prerequisite", competency: INTADD, says: `Taking away a negative number was done as taking away a positive one: ${Q(a)} − ${pq(b)} = ${Q(a)} + ${Q(-b)} = ${Q(right)}, not ${Q(wrong)}.`, predict: v, ...((p) => (p && probe ? { probe: p } : {}))(subProbe(c)) }];
  return listOnly ? out.map((x) => ({ ...x, predict: [x.predict as Value] as Value })) : out;
}
/**
 * arith-ops@1: a family whose solution includes per-operation steps explains them in one line each ("x₂ − x₁: 3 − (−2) =
 * 5") and says why; its own method steps keep their explanations.
 */
function withOps(d: Def, labels: Record<string, [say: string, why: string]>): Def {
  const why = d.stepWhy, explain = d.explain;
  const at = (s: Step) => labels[s.id] ?? labels[s.id.replace(/\d+$/, "#")];
  return {
    ...d,
    stepWhy: (s) => { const l = at(s); return l ? [l[1]] : why ? why(s) : null; },
    explain: (s) => { const l = at(s); return l ? `${l[0]}: ${Q(Number(s.inputs[0]))} ${opSym[s.op]} ${pq(Number(s.inputs[1]))} = ${Q(Number(s.value))}` : explain(s); },
  };
}
/** alsys: elimination, one operation at a time: make the x coefficients equal, subtract, divide, then substitute back. */
function sysWork(c: Calc, [a1, b1, a2, b2, x, y]: number[]): { scaled: number[]; coef: number; rhs: number; x: number; y: number } | null {
  const c1 = a1 * x + b1 * y, c2 = a2 * x + b2 * y;
  const p1 = c.mul("y1-scaled", b1, a2), q1 = c.mul("c1-scaled", c1, a2);
  const p2 = c.mul("y2-scaled", b2, a1), q2 = c.mul("c2-scaled", c2, a1);
  const coef = c.sub("y-coefficient", p1, p2), rhs = c.sub("right-side", q1, q2);
  if (coef === 0) return null;
  const yy = c.div("y-value", rhs, coef);
  const by = c.mul("y-term", b1, yy);
  const rest = c.sub("x-term", c1, by);
  return { scaled: [p1, q1, p2, q2], coef, rhs, y: yy, x: c.div("x-value", rest, a1) };
}
/** altria: x₁(y₂ − y₃) + x₂(y₃ − y₁) + x₃(y₁ − y₂), one operation at a time (twice the signed area). */
function shoeWork(c: Calc, [x1, y1, x2, y2, x3, y3]: number[]): number {
  const d1 = c.sub("y2-y3", y2, y3), d2 = c.sub("y3-y1", y3, y1), d3 = c.sub("y1-y2", y1, y2);
  const t1 = c.mul("x1-term", x1, d1), t2 = c.mul("x2-term", x2, d2), t3 = c.mul("x3-term", x3, d3);
  return c.add("sum2", c.add("sum1", t1, t2), t3);
}
const SHOE_OPS: Record<string, [string, string]> = {
  "y2-y3": ["y₂ − y₃", "Each x is multiplied by the difference of the other two y numbers, taken in turn. Taking away a negative number adds it."],
  "y3-y1": ["y₃ − y₁", "The next difference goes round in the same order, with its sign."],
  "y1-y2": ["y₁ − y₂", "The last difference completes the round, with its sign."],
  "x1-term": ["x₁(y₂ − y₃)", "Multiply, keeping the sign: different signs give a negative product, the same signs a positive one."],
  "x2-term": ["x₂(y₃ − y₁)", "Multiply, keeping the sign."],
  "x3-term": ["x₃(y₁ − y₂)", "Multiply, keeping the sign."],
  "sum#": ["Add the three products", "Add the products with their signs; the total is twice the area, perhaps with a minus sign."],
};
/** alcoll: k(x₂ − x₁) = x₂y₁ − x₁y₂ − x₃(y₁ − y₂), one operation at a time, then k. */
function collWork(c: Calc, [x1, y1, x2, y2, x3]: number[]): number {
  const dx = c.sub("x2-x1", x2, x1);
  const r1 = c.sub("cross", c.mul("x2y1", x2, y1), c.mul("x1y2", x1, y2));
  const m3 = c.mul("x3-term", x3, c.sub("y1-y2", y1, y2));
  return c.div("k-value", c.sub("right-side", r1, m3), dx);
}
const COLL_OPS: Record<string, [string, string]> = {
  "rise-across": ["Check using equal slopes: (y₂ − y₁)(x₃ − x₁)", "Dividing this product by x₂ − x₁ gives the change in height from the first point to the third."],
  "x2-x1": ["The number in front of k: x₂ − x₁", "The k terms of the area formula collect to (x₂ − x₁)k. Taking away a negative number adds it."],
  "x2y1": ["x₂y₁", "The other terms move to the right side; work out each product with its sign."],
  "x1y2": ["x₁y₂", "Different signs give a negative product, the same signs a positive one."],
  "cross": ["x₂y₁ − x₁y₂", "Take the second product away from the first, with their signs."],
  "y1-y2": ["y₁ − y₂", "The third point's x is multiplied by this difference."],
  "x3-term": ["x₃(y₁ − y₂)", "Multiply, keeping the sign."],
  "right-side": ["The right side", "Take x₃(y₁ − y₂) away, with its sign."],
  "k-value": ["Divide to find k", "Divide by the number in front of k. Different signs give a negative answer."],
};
/** alrem: p(r) = a·r³ + b·r² + c·r + d, one product and one sum at a time (the powers are their own steps). */
function remWork(c: Calc, [a, b, cc, d, r]: number[]): number {
  const t3 = c.mul("cube-term", a, r ** 3), t2 = c.mul("square-term", b, r * r), t1 = c.mul("x-term", cc, r);
  return c.add("add3", c.add("add2", c.add("add1", t3, t2), t1), d);
}
const REM_OPS: Record<string, [string, string]> = {
  "cube-term": ["The x³ term: a × r³", "Multiply the coefficient by the power, keeping the sign: different signs give a negative product."],
  "square-term": ["The x² term: b × r²", "Multiply the coefficient by the power, keeping the sign."],
  "x-term": ["The x term: c × r", "Multiply the coefficient by r, keeping the sign."],
  "add#": ["Add the next term", "Add the terms one by one with their signs; adding a negative number takes it away."],
  "power1": ["r² = r × r", "Square r by multiplying it by itself: two negatives give a positive."],
  "power2": ["r³ = r² × r", "Multiply once more by r, keeping the sign: a negative number cubed stays negative."],
};
/** alfack: the known terms at x = r, one operation at a time, then k from known + k = 0 (or known + kr = 0). */
function fackWork(c: Calc, [m, a, b, cc, r]: number[]): number {
  const t3 = c.mul("cube-term", a, r ** 3), t2 = c.mul("square-term", b, r * r);
  const s = c.add("add1", t3, t2);
  const known = m === 0 ? c.add("add2", s, c.mul("x-term", cc, r)) : c.add("add2", s, cc);
  const moved = c.sub("move", 0, known);
  return m === 0 ? moved : c.div("k-value", moved, r);
}
const FACK_OPS: Record<string, [string, string]> = {
  "cube-term": ["The x³ term at x = r: a × r³", "Multiply the coefficient by the power, keeping the sign: different signs give a negative product."],
  "square-term": ["The x² term: b × r²", "Multiply the coefficient by the power, keeping the sign."],
  "x-term": ["The x term: c × r", "Multiply the coefficient by r, keeping the sign."],
  "add#": ["Add the known terms", "Add with their signs; adding a negative number takes it away."],
  "move": ["Take the known part to the other side", "The known part and the k part add to 0, so the k part is 0 minus the known part: its sign changes."],
  "k-value": ["Divide by r to find k", "Divide by the number in front of k, keeping the sign."],
};
/** almid: kind 0 (x₁ + x₂) ÷ 2 for each coordinate; kind 1 2 × M − A for each coordinate. */
function midWork(c: Calc, [kind, x1, y1, x2, y2]: number[]): [number, number] {
  return kind === 0
    ? [c.div("x-half", c.add("x-sum", x1, x2), 2), c.div("y-half", c.add("y-sum", y1, y2), 2)]
    : [c.sub("x-end", c.mul("x-twice", 2, x2), x1), c.sub("y-end", c.mul("y-twice", 2, y2), y1)];
}
const MID_OPS: Record<string, [string, string]> = {
  "x-sum": ["Add the x numbers", "Add with their signs: adding a negative number takes it away."],
  "x-half": ["Halve the sum", "Divide the sum by 2, keeping its sign."],
  "y-sum": ["Add the y numbers", "Add with their signs: adding a negative number takes it away."],
  "y-half": ["Halve the sum", "Divide the sum by 2, keeping its sign."],
  "x-twice": ["Twice the midpoint's x", "Double the midpoint's number, keeping its sign."],
  "x-end": ["Take away A's x", "Take A's number away, with its sign: taking away a negative number adds it."],
  "y-twice": ["Twice the midpoint's y", "Double the midpoint's number, keeping its sign."],
  "y-end": ["Take away A's y", "Take A's number away, with its sign: taking away a negative number adds it."],
};
const DISK_OPS: Record<string, [string, string]> = {
  "b-squared": ["b²", "Square b by multiplying it by itself: two negatives give a positive, so b² is never negative."],
  "four-times": ["4 times the other coefficient", "The discriminant takes away 4 × a × c; multiply 4 by the known coefficient, keeping its sign."],
  "k-value": ["Divide to find k", "b² − (that number) × k = 0, so k is b² divided by it. Different signs give a negative answer."],
};
const SYM_OPS: Record<string, [string, string]> = {
  "sum-value": ["α + β = −b ÷ a", "Change the sign of b, then divide by a, keeping the sign."],
  "product-value": ["αβ = c ÷ a", "Divide c by a, keeping the sign: different signs give a negative answer."],
  "sum-squared": ["(α + β)²", "Multiply the sum by itself: two negatives give a positive."],
  "twice-product": ["2αβ", "Double the product, keeping its sign."],
  "squares-sum": ["α² + β² = (α + β)² − 2αβ", "Take 2αβ away with its sign: taking away a negative number adds it."],
  "ratio": ["Divide", "Divide, keeping the sign: different signs give a negative answer, the same signs a positive one."],
};
const SYS_OPS: Record<string, [string, string]> = {
  "y1-scaled": ["First equation × the second x coefficient, y term", "Multiply every term of the first equation by the same number, with its sign."],
  "c1-scaled": ["First equation × the second x coefficient, right side", "The right side is multiplied by the same number, so the equation stays true."],
  "y2-scaled": ["Second equation × the first x coefficient, y term", "Multiply every term of the second equation by the first equation's x coefficient, with its sign."],
  "c2-scaled": ["Second equation × the first x coefficient, right side", "The right side is multiplied by the same number."],
  "y-coefficient": ["Subtract the y terms", "Subtracting the equations takes away the x terms; take the y numbers away with their signs (taking away a negative adds)."],
  "right-side": ["Subtract the right sides", "Do the same subtraction to the right sides, with their signs."],
  "y-value": ["Divide to find y", "Divide the right side by the number in front of y. Different signs give a negative answer, the same signs a positive one."],
  "y-term": ["Put y back: the y term of the first equation", "Multiply the y coefficient by the value of y, keeping the sign."],
  "x-term": ["Take the y term to the other side", "What is left for the x term is the right side minus the y term."],
  "x-value": ["Divide to find x", "Divide by the number in front of x, keeping the sign."],
};
/** arith-ops@2: (x + p)(x + q) = x² + (p + q)x + pq: the two numbers of a factorisation, checked by their product and sum. */
function pairWork(c: Calc, k: string, p: number, q: number): void {
  c.mul(`pair-product${k}`, p, q);
  c.add(`pair-sum${k}`, p, q);
}
const PAIR_OPS: Record<string, [string, string]> = {
  "pair-product#": ["Check the number term: the two numbers multiplied", "In (x + p)(x + q) the number term is p × q, so the numbers in the brackets must multiply to it, with their signs."],
  "pair-sum#": ["Check the x term: the two numbers added", "The x term of (x + p)(x + q) is (p + q)x, so the two numbers must add to its coefficient; adding a negative number takes away."],
};
/** arith-ops@2: (x + a)(x + b)(x + c): the number term a × b × c and the x² coefficient a + b + c, as steps. */
function tripleWork(c: Calc, k: string, a: number, b: number, d: number): void {
  c.add(`x2-coefficient${k}`, c.add(`two-sum${k}`, a, b), d);
  c.mul(`number-term${k}`, c.mul(`two-product${k}`, a, b), d);
}
const TRIPLE_OPS: Record<string, [string, string]> = {
  "two-sum#": ["Add the numbers of the first two brackets", "In (x + a)(x + b)(x + c) the x² coefficient is a + b + c; add with the signs, two at a time."],
  "x2-coefficient#": ["Check the x² term: add the third number", "The sum of all three numbers must be the x² coefficient of the cubic."],
  "two-product#": ["Multiply the numbers of the first two brackets", "The number term of (x + a)(x + b)(x + c) is a × b × c; multiply two at a time, keeping the sign."],
  "number-term#": ["Check the number term: times the third number", "The product of all three numbers must be the number term of the cubic. Different signs give a negative product."],
};
/** arith-ops@2: synthetic division of the coefficients P by x − r: multiply by r, add the next coefficient. */
function synthWork(c: Calc, P: number[], r: number): number[] {
  const out = [P[0]];
  for (let i = 1; i < P.length; i++) out.push(c.add(`add${i}`, P[i], c.mul(`times${i}`, r, out[i - 1])));
  return out;
}
const SYNTH_OPS: Record<string, [string, string]> = {
  "times#": ["Multiply the last number by r", "In synthetic division each number of the bottom row is multiplied by r (the number that makes the divisor zero), keeping the sign."],
  "add#": ["Add the next coefficient", "Add the product to the next coefficient, with their signs: adding a negative number takes away."],
};
/** arith-ops@2: (x + a) × C, coefficient by coefficient: each coefficient of C plus a times the one before it. */
function linTimesWork(c: Calc, a: number, C: number[]): number[] {
  const out = [C[0]];
  for (let i = 1; i < C.length; i++) out.push(c.add(`row-add${i}`, C[i], c.mul(`row-times${i}`, a, C[i - 1])));
  out.push(c.mul(`row-times${C.length}`, a, C[C.length - 1]));
  return out;
}
const LINTIMES_OPS: Record<string, [string, string]> = {
  "row-times#": ["a times the coefficient one power up", "Multiplying by x + a: x moves every term one power up, and a multiplies every coefficient, keeping the sign."],
  "row-add#": ["Add the two terms of the same power", "Terms with the same power of x are added, with their signs."],
};
/** alpmul: (ax + b)(cx² + dx + e): every product, then the like terms added. */
function pmulWork(c: Calc, [a, b, cc, d, e]: number[]): string {
  const ac = c.mul("ax-c", a, cc), ad = c.mul("ax-d", a, d), ae = c.mul("ax-e", a, e);
  const bc = c.mul("b-c", b, cc), bd = c.mul("b-d", b, d), be = c.mul("b-e", b, e);
  return tup(ac, c.add("x2-terms", ad, bc), c.add("x-terms", ae, bd), be);
}
const PMUL_OPS: Record<string, [string, string]> = {
  "ax-c": ["ax times the x² coefficient", "The first term of the first bracket multiplies each term of the second; multiply the coefficients, keeping the sign."],
  "ax-d": ["ax times the x coefficient", "Multiply the coefficients, keeping the sign: different signs give a negative product."],
  "ax-e": ["ax times the number term", "Multiply the coefficients, keeping the sign: different signs give a negative product."],
  "b-c": ["b times the x² coefficient", "The second term of the first bracket multiplies each term of the second too, with its sign."],
  "b-d": ["b times the x coefficient", "Multiply, keeping the sign: the same signs give a positive product, different signs a negative one."],
  "b-e": ["b times the number term", "Multiply, keeping the sign: the same signs give a positive product, different signs a negative one."],
  "x2-terms": ["Add the two x² terms", "Like terms are added with their signs; adding a negative number takes away."],
  "x-terms": ["Add the two x terms", "Like terms are added with their signs; adding a negative number takes away."],
};
/** alldiv: the long division, one product and one subtraction at a time (the divisions by A stay the method's steps). */
function ldivWork(c: Calc, pp: number[]): string {
  const [k, A, Bv] = pp;
  const P = divDividend(pp);
  if (k === 0) {
    const p = c.div("first-q", P[0], A);
    const q = c.div("second-q", c.sub("left2", P[1], c.mul("times2", Bv, p)), A);
    const s = c.div("third-q", c.sub("left3", P[2], c.mul("times3", Bv, q)), A);
    return tup(p, q, s, c.sub("left4", P[3], c.mul("times4", Bv, s)));
  }
  const p = P[0];
  const q = c.sub("left2", P[1], c.mul("a-times-p", A, p));
  const t = c.sub("left3a", P[2], c.mul("b-times-p", Bv, p));
  return tup(p, q, c.sub("left3", t, c.mul("a-times-q", A, q)), c.sub("left4", P[3], c.mul("b-times-q", Bv, q)));
}
const LDIV_OPS: Record<string, [string, string]> = {
  "times#": ["B times the quotient term just found", "The divisor times the new quotient term is taken away; its number part is B times that term, with the sign."],
  "a-times-p": ["A times the first quotient term", "Multiply the divisor by the new quotient term; its x term gives A times it, with the sign."],
  "b-times-p": ["B times the first quotient term", "The divisor's number term B multiplies the quotient term too, with the sign."],
  "a-times-q": ["A times the second quotient term", "Multiply the divisor by the next quotient term, keeping the sign."],
  "b-times-q": ["B times the second quotient term", "The number term of the divisor times the quotient term, keeping the sign."],
  "left#": ["Take it away from the coefficient above", "Subtract to see what is left; taking away a negative number adds."],
  "left3a": ["Take it away from the coefficient above", "Subtract to see what is left; taking away a negative number adds."],
};
/** alpdiv: synthetic division by x − r (the dividend's coefficients from the prompt). */
const pdivWork = (c: Calc, [a, r, q, s, R]: number[]): string => ((o) => pl(o.slice(0, 3)))(synthWork(c, cubicOf(a, r, q, s, R), r));
/** alpsq: the root's x term and number term, each from one division by twice the term before. */
function psqWork(c: Calc, [a, b, cc]: number[]): string {
  const bb = c.div("x-coefficient", 2 * a * b, c.mul("twice-first", 2, a));
  // 2bc is the x coefficient of the square, as the question shows it
  return pl([a, bb, c.div("number-term", 2 * b * cc, c.mul("twice-x", 2, bb))]);
}
const PSQ_OPS: Record<string, [string, string]> = {
  "twice-first": ["Twice the first coefficient", "The x³ term of the square is 2 × (first term) × (x term), so we divide by twice the first coefficient."],
  "x-coefficient": ["The x term's coefficient", "Divide the x³ coefficient by it, keeping the sign: different signs give a negative answer."],
  "twice-x": ["Twice the x coefficient", "The x term of the square is 2 × (x term) × (number term), so we divide by twice the x coefficient, with its sign."],
  "number-term": ["The number term", "Divide the x coefficient of the square by it, keeping the sign: the same signs give a positive answer."],
  "x-squared": ["The x term's coefficient, squared", "The x² term of the square has two parts: (x term)² and 2 × (first term) × (number term). Square the x coefficient first."],
  "left-over": ["Take it from the x² coefficient", "What is left of the x² coefficient after (x term)² is taken away must be 2 × (first term) × (number term)."],
  "twice-first-last": ["Twice the first coefficient × the number term", "It equals what was left, so the number term is right."],
};
/** alcompx: a(cx + d) + b = acx + (ad + b). */
const compxWork = (c: Calc, [a, b, cc, d]: number[]): string => pl([c.mul("x-term", a, cc), c.add("number-term", c.mul("a-times-d", a, d), b)]);
const COMPX_OPS: Record<string, [string, string]> = {
  "x-term": ["The x term: a × c", "The whole of g(x) is multiplied by a; multiply the x coefficient, keeping the sign."],
  "a-times-d": ["a times g's number term", "The number term of g(x) is multiplied by a too, keeping the sign: different signs give a negative product."],
  "number-term": ["Add f's own number", "Then f adds its own number b; add with the signs, so adding a negative number takes away."],
};
/** aladd: each power's coefficients added (op 0) or taken away (op 1); a power with a 0 in it is copied, not a step. */
function addWork(c: Calc, op: number, P: number[], Qp: number[]): string {
  const ids = ["x3-terms", "x2-terms", "x-terms", "numbers"];
  return tup(...P.map((p, i) => (p === 0 || Qp[i] === 0 ? (op ? p - Qp[i] : p + Qp[i]) : op ? c.sub(ids[i], p, Qp[i]) : c.add(ids[i], p, Qp[i]))));
}
const ADD_OPS: Record<string, [string, string]> = {
  "x3-terms": ["The x³ coefficients", "Only like terms combine: the x³ coefficients are worked out together, with their signs."],
  "x2-terms": ["The x² coefficients", "Then the x² terms, with their signs; taking away a negative number adds."],
  "x-terms": ["The x coefficients", "Then the x terms, with their signs; adding a negative number takes away."],
  "numbers": ["The number terms", "Last the numbers without x, with their signs."],
};
const MONO_OPS: Record<string, [string, string]> = {
  "x2-coefficient": ["The x² coefficient", "Every term is divided by the monomial: divide its coefficient by k."],
  "x-coefficient": ["The x coefficient", "Divide by k, keeping the sign: a negative divided by a positive is negative."],
  "number-term": ["The number term", "Divide by k, keeping the sign: a negative divided by a positive is negative."],
};
/** alldiv: the sign rule and taking away a negative, slipped through the long division (no probe: not a graph support). */
function ldivSlips(pp: number[], own: Bug[]): Bug[] {
  const [, , , p, q, s, R] = pp;
  const sign = slipBug((c) => ldivWork(c, pp), tup(p, q, s, R), own, "sign", { type: "tuple", probe: false });
  return [...sign, ...slipBug((c) => ldivWork(c, pp), tup(p, q, s, R), own, "subneg", { type: "tuple", also: sign, probe: false })];
}
/** alsplit: the two parts of bx checked, then the common factor taken out of each pair (kind 1). */
function splitWork(c: Calc, [k, m, p, n, q]: number[]): void {
  c.mul("split-product", m * q, n * p);
  c.add("split-sum", m * q, n * p);
  if (k === 1) {
    c.div("first-pair-x", m * n, m);
    c.div("first-pair-number", m * q, m);
    c.div("second-pair-x", n * p, p);
    c.div("second-pair-number", p * q, p);
  }
}
const SPLIT_OPS: Record<string, [string, string]> = {
  "split-product": ["Check: the two parts multiplied", "The two parts of the middle term must multiply to a × c, with their signs."],
  "split-sum": ["Check: the two parts added", "They must also add to the x coefficient b; adding a negative number takes away."],
  "first-pair-x": ["First pair, common factor taken out: the x coefficient left", "Taking the common factor (a number times x) out of the first pair divides each of its terms by it."],
  "first-pair-number": ["First pair: the number left in the bracket", "Divide the second coefficient by the same number, keeping the sign."],
  "second-pair-x": ["Second pair, common factor taken out: the x coefficient left", "Taking the common number out of the second pair divides each term by it, keeping the sign."],
  "second-pair-number": ["Second pair: the number left in the bracket", "Divide by the same number, keeping the sign: both pairs must leave the same bracket."],
};
/** alrop kinds 2 and 3: c(x + b) ± d(x + a), the numerator's coefficients one operation at a time. */
function ropWork(c: Calc, [k, a, b, cc, d]: number[]): string {
  const cb = c.mul("c-times-b", cc, b), da = c.mul("d-times-a", d, a);
  return k === 2 ? tup(c.add("x-coefficient", cc, d), c.add("number-term", cb, da)) : tup(c.sub("x-coefficient", cc, d), c.sub("number-term", cb, da));
}
const ROP_OPS: Record<string, [string, string]> = {
  "c-times-b": ["The first top times the other bracket's number", "Over the common denominator the first top is multiplied by the OTHER bracket; multiply its number, keeping the sign."],
  "d-times-a": ["The second top times the other bracket's number", "The second top is multiplied by the first bracket; multiply its number, keeping the sign."],
  "x-coefficient": ["The x terms of the top", "Collect the x terms: the two tops' numbers combined."],
  "number-term": ["The number terms of the top", "Collect the numbers with their signs; taking away a negative number adds."],
};
/** alsump: Σk = n(n + 1)/2, Σk² = n(n + 1)(2n + 1)/6, Σk³ = (Σk)², then the parts of the general term. */
function sumpWork(c: Calc, [f, n, a, b]: number[]): number {
  const nn = c.mul("n-times-next", n, c.add("next", n, 1));
  const S1 = c.div("sum-k", nn, 2);
  const S2 = c.div("sum-k2", c.mul("times-odd", nn, c.add("odd", c.mul("twice-n", 2, n), 1)), 6);
  // Σk³ is shown with the other two sums whatever the series needs
  const S3 = c.mul("sum-k3", S1, S1);
  if (f === 0) return c.add("total", S2, c.mul("a-part", a, S1));
  if (f === 2) return c.add("total", S3, c.mul("a-part", a, S2));
  const t1 = c.mul("square-part", a * a, S2), t = c.add("partial", t1, c.mul("middle-part", 2 * a * b, S1));
  return b === 0 ? t1 : c.add("total", t, c.mul("number-part", b * b, n));
}
const SUMP_OPS: Record<string, [string, string]> = {
  "find-a": ["a = second base − first base", "The numbers being squared go up by the same step each time; that step is a, the number in front of k."],
  "find-b": ["b = first base − a", "The first number being squared is a × 1 + b, so take a away from it to get b. It can be negative."],
  "a-squared": ["Square the coefficient a", "The general term is (ak + b)² = a²k² + 2abk + b². Square the number in front of k first: multiply it by itself."],
  "b-squared": ["Square the constant b", "The number term of (ak + b)² is b², b times itself. Two negatives give a positive, so b² is never negative."],
  "two-a": ["Double the coefficient a", "The middle term of (ak + b)² is 2abk, so first double a."],
  "two-ab": ["Multiply double a by b", "Then multiply by b, keeping its sign: a positive times a negative is negative."],
  "next": ["Add one to the last index", "Σk = n(n + 1)/2, so we need n + 1 first."],
  "n-times-next": ["Multiply n by the next number", "Multiply n by n + 1; both the formula for Σk and for Σk² use this product."],
  "sum-k": ["Divide by two for the sum of the first n numbers", "Half of n(n + 1) is the sum 1 + 2 + … + n."],
  "twice-n": ["Double the last index", "Σk² = n(n + 1)(2n + 1)/6 needs 2n + 1."],
  "odd": ["Add one to twice n", "Add 1 to 2n: this is the last factor of the formula for Σk²."],
  "times-odd": ["Multiply by the last factor", "Multiply the product found before by 2n + 1."],
  "sum-k2": ["Σk² = that ÷ 6", "Dividing by 6 gives 1² + 2² + … + n²."],
  "sum-k3": ["Square the sum to get the sum of cubes", "The sum of the first n cubes is the square of the sum of the first n numbers."],
  "a-part": ["a times the second sum", "A number multiplying every term multiplies the whole sum."],
  "square-part": ["Multiply for the squared term", "The k² part of the general term, summed: a² times Σk²."],
  "middle-part": ["2ab × Σk", "The k part of the general term, summed, keeping its sign: different signs give a negative product."],
  "partial": ["Add the first two parts", "Add the parts with their signs; adding a negative number takes away."],
  "number-part": ["b² added n times", "A number added once for each of the n terms is b² × n."],
  "total": ["Add the parts", "The sum of the general term is the sum of its parts, with their signs."],
};

// ---------------------------------------------------------------- geometry helpers (independent numerical checks)
type P2 = [number, number];
const onCircle = (d: number): P2 => [Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)];
const angleAt = (v: P2, p: P2, q: P2) => {
  const u = [p[0] - v[0], p[1] - v[1]];
  const w = [q[0] - v[0], q[1] - v[1]];
  const c = (u[0] * w[0] + u[1] * w[1]) / (Math.hypot(u[0], u[1]) * Math.hypot(w[0], w[1]));
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
};
const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** Area of a lattice triangle by Pick's theorem: count the lattice points inside and on the edges. */
function pickArea(t: P2[]): number {
  let bd = 0;
  for (let i = 0; i < 3; i++) bd += gcd(Math.abs(t[(i + 1) % 3][0] - t[i][0]), Math.abs(t[(i + 1) % 3][1] - t[i][1]));
  let inside = 0;
  const xs = t.map((p) => p[0]);
  const ys = t.map((p) => p[1]);
  for (let x = Math.min(...xs); x <= Math.max(...xs); x++)
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      const s = [cross(t[0], t[1], [x, y]), cross(t[1], t[2], [x, y]), cross(t[2], t[0], [x, y])];
      if (s.every((v) => v > 0) || s.every((v) => v < 0)) inside++;
    }
  return inside + bd / 2 - 1;
}

// ---------------------------------------------------------------- fixed data
/** Coefficient rows for systems in three variables (each has a non-zero determinant; checked by `reject`). */
const M3: number[][][] = [
  [[1, 1, 1], [1, -1, 1], [1, 1, -1]],
  [[1, 2, 1], [2, 1, -1], [1, -1, 2]],
  [[2, 1, -1], [1, -1, 2], [1, 1, 1]],
  [[1, 1, 2], [2, -1, 1], [3, 1, -1]],
  [[1, -2, 1], [2, 1, -1], [1, 1, 1]],
  [[3, -1, 1], [1, 1, 1], [2, 1, -2]],
  [[1, 1, 0], [0, 1, 1], [1, 0, 1]],
  [[2, -1, 1], [1, 2, -1], [1, 1, 1]],
];
const det3 = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);

const FACTS = [
  "The angle an arc makes at the centre is twice the angle it makes at any point on the rest of the circle.",
  "Angles in the same segment of a circle are equal.",
  "The angle in a semicircle is a right angle.",
  "Opposite angles of a cyclic quadrilateral add up to 180°.",
  "The perpendicular from the centre of a circle to a chord bisects the chord.",
  "Equal chords of a circle are equidistant from the centre.",
  "Opposite angles of a cyclic quadrilateral are equal.",
  "Angles in the same segment of a circle add up to 180°.",
];
/** For each fact: the right fact, then the other options (fact indices); the first wrong one is the usual mix-up. */
const THEO: number[][] = [
  [0, 1, 2, 3],
  [1, 0, 7, 3],
  [2, 1, 3, 5],
  [3, 6, 1, 0],
  [4, 5, 2, 0],
  [5, 4, 1, 2],
];
/** The words that identify each fact among the options (used by the independent check). */
const THEO_KEY = ["twice", "same segment of a circle are equal", "semicircle", "add up to 180", "bisects", "equidistant"];
/** Situations: the fact a step uses, the step itself for a number x (20–80), and for cyclic quadrilaterals the given
 * angle (never 90°: then the opposite angles would also be equal, and a wrong option would fit too). */
const SITS: { f: number; t: (x: number) => string; given?: (x: number) => number }[] = [
  // the angle at the centre is twice the angle at the circumference
  { f: 0, t: (x) => `O is the centre of a circle and A, B, C lie on it, with C on the major arc AB. We know ∠AOB = ${2 * x}°, and we write ∠ACB = ${x}°.` },
  { f: 0, t: (x) => `O is the centre of a circle and P, Q, R lie on it, with R on the major arc PQ. We know ∠PRQ = ${x}°, and we write ∠POQ = ${2 * x}°.` },
  { f: 0, t: (x) => `Triangle ABC is drawn with all three vertices on a circle whose centre is O, and ∠BAC = ${x}°. We write ∠BOC = ${2 * x}°.` },
  { f: 0, t: (x) => `The chord XY of a circle with centre O makes ∠XOY = ${2 * x}° at the centre. Z is a point on the major arc XY, and we write ∠XZY = ${x}°.` },
  { f: 0, t: (x) => `K, L, M lie on a circle with centre O, and M is on the major arc KL. Since ∠KML = ${x}°, we write that the radii OK and OL make an angle of ${2 * x}° at O.` },
  { f: 0, t: (x) => `O is the centre of a circle, A and B lie on it, and ∠AOB = ${2 * x}°. For any point P on the major arc AB we write ∠APB = ${x}°.` },
  // angles in the same segment are equal
  { f: 1, t: (x) => `A, B, C, D lie on a circle, with C and D on the same side of the chord AB. We know ∠ACB = ${x}°, and we write ∠ADB = ${x}°.` },
  { f: 1, t: (x) => `P, Q, R, S lie on a circle, with R and S on the same side of the chord PQ. We know ∠PRQ = ${x}°, and we write ∠PSQ = ${x}°.` },
  { f: 1, t: (x) => `The chords AC and BD of a circle cross at E. We know ∠BAC = ${x}°, and we write ∠BDC = ${x}°.` },
  { f: 1, t: (x) => `ABCD is a quadrilateral with its vertices on a circle, and its diagonals are drawn. We know ∠CAD = ${x}°, and we write ∠CBD = ${x}°.` },
  { f: 1, t: (x) => `X and Y are two points on a circle, and P, Q, R are three more points on the major arc XY. We know ∠XPY = ${x}°, and we write ∠XQY = ∠XRY = ${x}°.` },
  { f: 1, t: (x) => `Two triangles ABK and ABL are drawn with K and L on a circle through A and B, both on the same side of AB. We know ∠AKB = ${x}°, and we write ∠ALB = ${x}°.` },
  // the angle in a semicircle
  { f: 2, t: (x) => `AB is a diameter of a circle and C is another point on the circle. We write ∠ACB = 90°, so ∠CAB = ${90 - x}° when ∠CBA = ${x}°.` },
  { f: 2, t: (x) => `PQ is a diameter of a circle with centre O, and R is another point on the circle with ∠RPQ = ${x}°. We write ∠PRQ = 90°, so ∠RQP = ${90 - x}°.` },
  { f: 2, t: (x) => `Triangle XYZ has all its vertices on a circle, and its side XY passes through the centre. ∠YXZ = ${x}°, and we write ∠XZY = 90°.` },
  { f: 2, t: (x) => `AB is a diameter of a circle, and C and D are points on the circle on opposite sides of AB, with ∠CAB = ${x}°. We write ∠ACB = ∠ADB = 90°.` },
  { f: 2, t: (x) => `KL is a diameter of a circle, ${2 * x} mm long, and M is another point on the circle. We write ∠KML = 90°, so KM² + ML² = ${4 * x * x} mm².` },
  { f: 2, t: (x) => `AC is a diameter of a circle and B is a point on the circle with ∠BCA = ${x}°. We write ∠ABC = 90°.` },
  // opposite angles of a cyclic quadrilateral
  { f: 3, given: (x) => x + 40, t: (x) => `ABCD is a cyclic quadrilateral with ∠DAB = ${x + 40}°. We write ∠BCD = ${140 - x}°.` },
  { f: 3, given: (x) => x + 25, t: (x) => `PQRS is a cyclic quadrilateral with ∠PQR = ${x + 25}°. We write ∠PSR = ${155 - x}°.` },
  { f: 3, given: (x) => x + 30, t: (x) => `All four vertices of the quadrilateral KLMN lie on a circle, and ∠K = ${x + 30}°. We write ∠M = ${150 - x}°.` },
  { f: 3, given: (x) => 2 * x, t: (x) => `ABCD is a cyclic quadrilateral with ∠ABC = ${2 * x}°. We write ∠ADC = ${180 - 2 * x}°.` },
  { f: 3, given: (x) => x + 50, t: (x) => `Four lamp posts W, X, Y, Z stand in that order on a circular path. ∠WXY = ${x + 50}°, and we write ∠WZY = ${130 - x}°.` },
  { f: 3, given: (x) => x + 10, t: (x) => `In the cyclic quadrilateral EFGH, ∠EFG = ${x + 10}°. We write ∠GHE = ${170 - x}°.` },
  // the perpendicular from the centre bisects a chord
  { f: 4, t: (x) => `O is the centre of a circle and OM is perpendicular to the chord AB, with M on AB. AB = ${2 * x} mm, and we write AM = ${x} mm.` },
  { f: 4, t: (x) => `O is the centre of a circle, and a line from O meets the chord PQ at N at right angles. PN = ${x} mm, and we write NQ = ${x} mm.` },
  { f: 4, t: (x) => `In a circle with centre O, OD is perpendicular to the chord AB, with D on AB, and AD = ${x} mm. We write AB = ${2 * x} mm.` },
  { f: 4, t: (x) => `The radius OC of a circle with centre O cuts the chord AB at right angles at E. AE = ${x} mm, and we write EB = ${x} mm.` },
  { f: 4, t: (x) => `The chord KL of a circle with centre O is ${2 * x} mm long, and OP is perpendicular to KL with P on KL. We write KP = ${x} mm, ready to use Pythagoras in triangle OPK.` },
  { f: 4, t: (x) => `O is the centre of a circle and OF is perpendicular to the chord GH, with F on GH. GF = ${x} mm, so we write that F is the midpoint of GH and GH = ${2 * x} mm.` },
  // equal chords are equidistant from the centre
  { f: 5, t: (x) => `In a circle with centre O, the chords AB and CD are both ${x} mm long. AB is ${Math.floor(x / 4)} mm from O, and we write that CD is also ${Math.floor(x / 4)} mm from O.` },
  { f: 5, t: (x) => `The chords PQ and RS of a circle with centre O are each ${x} mm long. The perpendicular from O to PQ is ${Math.floor(x / 3)} mm long, and we write that the perpendicular from O to RS is also ${Math.floor(x / 3)} mm long.` },
  { f: 5, t: (x) => `The chords KL and MN of a circle with centre O are both ${x} mm long. OP is perpendicular to KL and OQ is perpendicular to MN, and we write OP = OQ.` },
  { f: 5, t: (x) => `AB and AC are two chords of a circle with centre O, each ${x} mm long. We write that O is the same distance from AB as from AC.` },
  { f: 5, t: (x) => `Two chords of a circle with centre O have the same length, ${x} mm. One of them is ${Math.floor(x / 5) + 1} mm from O, and we write that the other is ${Math.floor(x / 5) + 1} mm from O as well.` },
  { f: 5, t: (x) => `The chords EF and GH of a circle with centre O are each ${x} mm long, and O is ${Math.floor(x / 4) + 2} mm from EF. We write that GH is ${Math.floor(x / 4) + 2} mm from O too.` },
];
const theoStatement = (s: number, x: number) => SITS[s].t(x);

export const B12: Def[] = [
  // ============================================================ polynomials: multiply, divide
  {
    id: "alpmul",
    arity: 5,
    title: "Multiplying a binomial by a trinomial",
    competency: POLY,
    type: "tuple",
    mc: true,
    // [a, b, c, d, e]: (ax + b)(cx² + dx + e)
    parse: none,
    reject: (p) => (!inR(p, [[1, 4], [-6, 6], [1, 3], [-5, 5], [-6, 6]]) || p[1] === 0 || p[4] === 0 ? "(ax + b)(cx² + dx + e) with a 1–4, c 1–3 and small whole b, d, e (b, e not 0)." : null),
    prompt: ([a, b, c, d, e]) => `Multiply (${pl([a, b])})(${pl([c, d, e])}) and simplify. Write the result as px³ + qx² + rx + s and give (p, q, r, s).`,
    solve: ([a, b, c, d, e]) => {
      const r = mulP([a, b], [c, d, e]);
      // arith-ops@2: every coefficient product, and each sum of like terms, is its own step beside the method's rows
      const k = calc(POLY);
      pmulWork(k, [a, b, c, d, e]);
      const op = (ids: string[]) => k.steps.filter((x) => ids.includes(x.id));
      return {
        steps: [
          ...op(["ax-c", "ax-d", "ax-e"]),
          st("first", "distribute-term", POLY, [pl([a, 0]), pl([c, d, e])], pl([a * c, a * d, a * e, 0])),
          ...op(["b-c", "b-d", "b-e"]),
          st("second", "distribute-term", POLY, [N(b), pl([c, d, e])], pl([b * c, b * d, b * e])),
          ...op(["x2-terms", "x-terms"]),
          st("collect", "collect-coefficients", SIMP, [pl([a * c, a * d, a * e, 0]), pl([b * c, b * d, b * e])], tup(...r)),
        ],
        answer: tup(...r),
      };
    },
    // independent: the cubic with these coefficients must agree with the product at four points (a cubic is fixed by four)
    validate: ([a, b, c, d, e], v) => {
      const t = nums(v);
      return !!t && t.length === 4 && [-2, 0.5, 1.5, 3].every((x) => close(horner(t, x), (a * x + b) * (c * x * x + d * x + e)));
    },
    bugs: ([a, b, c, d, e]) => {
      const own = [
        B("b-times-first-only", "procedural", POLY, `${N(b)} was multiplied by the first term of the second bracket only; every term of the first bracket multiplies every term of the second.`, tup(a * c, a * d + b * c, a * e, 0)),
        B("drop-minus", "procedural", INTADD, `The minus sign of ${N(b)} was lost when multiplying; ${N(b)} × ${N(d === 0 ? e : d)} must carry the sign.`, b < 0 ? tup(...mulP([a, -b], [c, d, e])) : null),
        B("power-not-added", "conceptual", EXP, "x × x² was written as x² (and x × x as x); when you multiply, the powers add: x × x² = x³.", tup(0, a * c + b * c, a * d + a * e + b * d, b * e)),
      ].filter((x) => x.predict !== null);
      // arith-ops@2: the sign rule slipped at every coefficient product (no probe: integer multiplication is not a graph
      // support of polynomials; the steps' own uses tags carry it)
      return [...own, ...slipBug((k) => pmulWork(k, [a, b, c, d, e]), tup(...mulP([a, b], [c, d, e])), own, "sign", { type: "tuple", probe: false })];
    },
    distractors: ([a, b, c, d, e]) => [tup(a * c, a * d + b * c, a * e + b * d, -b * e), tup(a * c, a * d - b * c, a * e + b * d, b * e), tup(a + c, a * d + b * c, a * e + b * d, b * e)],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "first": ["Every term of the first polynomial must multiply every term of the second, so we take one term at a time."], "second": ["The next term multiplies the whole second polynomial too."], "collect": ["Terms with the same power of x are like terms, so they are added together."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "first" ? `Multiply this term by every term of the second bracket: ${s.inputs[0]} × (${s.inputs[1]}) = ${s.value}` : s.id === "second" ? `Multiply this term by every term of the second bracket: ${s.inputs[0]} × (${s.inputs[1]}) = ${s.value}` : `Add the two rows and collect like terms: the coefficients are ${s.value}`),
    domain: [[1, 4], [-6, 6], [1, 3], [-5, 5], [-6, 6]],
    cap: 400,
    // level@1 (grade7-teaching@1): a learner below Grade 8 is not asked this family's problems
    grade: () => 8,
    difficulty: ([a, b, c, d]) => (a === 1 && c === 1 && b > 0 ? 1 : b < 0 && d < 0 ? 3 : 2),
    teach: {
      idea: "Multiplication distributes over addition: each term of the first bracket multiplies every term of the second, and when powers of x are multiplied their indices add.",
      method: "Multiply the second bracket by ax, then by b. Write the two rows under each other, power below power, and add like terms.",
      alternatives: [
        { id: "grid", title: "Use a multiplication grid", kind: "procedural", text: ["Draw a grid with ax and b down the side and cx², dx and e along the top.", "Fill each cell with the product of its row and column, then add the cells on each diagonal (they hold the same power of x)."], visual: ([a, b, c, d, e]) => ({ type: "table", head: ["×", pl([c, 0, 0]), pl([d, 0]), N(e)], rows: [[pl([a, 0]), pl([a * c, 0, 0, 0]), pl([a * d, 0, 0]), pl([a * e, 0])], [N(b), pl([b * c, 0, 0]), pl([b * d, 0]), N(b * e)]] }) },
      ],
    },
    word: ([a, b, c, d, e]) => `A rectangular water tank in a school has a base of area (${pl([c, d, e])}) square metres, and the water in it stands (${pl([a, b])}) m deep, where x is a measurement chosen by the engineer (large enough for both to be positive). The volume of water is the base area times the depth. Write the volume as px³ + qx² + rx + s and give (p, q, r, s).`,
    limits: "(ax + b)(cx² + dx + e) with small whole coefficients; the answer is asked as coefficients so that copying the brackets back cannot count as the product.",
  },
  {
    id: "alpdiv",
    arity: 5,
    title: "The quotient when a cubic is divided by x − r",
    competency: POLY,
    type: "exact",
    mc: true,
    // [a, r, q, s, R]: p(x) = (x − r)(ax² + qx + s) + R
    parse: none,
    reject: (p) => (!inR(p, [[1, 3], [-4, 4], [-6, 6], [-9, 9], [-9, 9]]) || p[1] === 0 ? "A cubic with small whole coefficients divided by x − r, r from −4 to 4 (not 0)." : null),
    prompt: ([a, r, q, s, R]) => `Divide p(x) = ${pl(cubicOf(a, r, q, s, R))} by x ${r < 0 ? "+" : "−"} ${Math.abs(r)}. What is the quotient?`,
    solve: ([a, r, q, s, R]) => {
      const P = cubicOf(a, r, q, s, R);
      // arith-ops@2: each multiply-and-add of the synthetic division is a product step and a sum step
      const k = calc(POLY);
      synthWork(k, P, r);
      const op = (i: number) => k.steps.filter((x) => x.id === `times${i}` || x.id === `add${i}`);
      return {
        steps: [
          st("bring", "copy", POLY, [P[0]], a),
          ...op(1),
          st("second", "multiply-add", IMUL, [r, a, P[1]], q),
          ...op(2),
          st("third", "multiply-add", IMUL, [r, q, P[2]], s),
          ...op(3),
          st("remainder", "multiply-add", IMUL, [r, s, P[3]], R),
          st("quotient", "write", POLY, [a, q, s], pl([a, q, s])),
        ],
        answer: pl([a, q, s]),
      };
    },
    // independent: p(x) − (x − r)·Q(x) must be the same number at six points (a constant remainder)
    validate: ([a, r, q, s, R], v) => {
      const P = cubicOf(a, r, q, s, R);
      const xs = [-2.3, -0.7, 0.4, 1.1, 2.6, 3.9];
      const ds = xs.map((x) => horner(P, x) - (x - r) * at(v, x));
      return ds.every((d) => close(d, ds[0]));
    },
    bugs: ([a, r, q, s, R]) => {
      const P = cubicOf(a, r, q, s, R);
      const syn = (k: number) => {
        const b1 = P[1] + k * a;
        return pl([a, b1, P[2] + k * b1]);
      };
      const nz = P.filter((c) => c !== 0);
      const own = [
        B("sign-of-r", "procedural", FT, `The number ${N(-r)} was used in the division; dividing by x ${r < 0 ? "+" : "−"} ${Math.abs(r)} uses ${N(r)} (the value that makes x ${r < 0 ? "+" : "−"} ${Math.abs(r)} zero).`, syn(-r)),
        B("no-placeholder", "procedural", POLY, "A missing power of x was skipped; write 0 for it so each column keeps its own power.", (P[1] === 0 || P[2] === 0) && P[3] !== 0 && nz.length === 3 ? pl([nz[0], nz[1] + r * nz[0]]) : null),
        B("remainder-in-quotient", "conceptual", POLY, "The last number of the bottom row is the remainder, not part of the quotient; the quotient has one power less than p(x).", R !== 0 ? pl([a, q, s, R]) : null),
      ].filter((x) => x.predict !== null);
      // arith-ops@2: the sign rule slipped in each "multiply by r" of the synthetic division
      return [...own, ...slipBug((k) => pdivWork(k, [a, r, q, s, R]), pl([a, q, s]), own, "sign", { type: "exact", probe: false })];
    },
    distractors: ([a, , q, s]) => [pl([a, q, s + 1]), pl([a, -q, s]), pl([a, q, -s - 1]), pl([a, q + 1, s])],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "bring": ["Synthetic division starts by bringing the first coefficient straight down: it becomes the first coefficient of the quotient."], "second": ["Each new number is the last one times the number we divide by, plus the next coefficient. This is a short way of doing long division."], "third": ["Each new number is the last one times the number we divide by, plus the next coefficient. This is a short way of doing long division."], "remainder": ["The last number made this way is what is left over: the remainder."], "quotient": ["The numbers before the remainder are the quotient's coefficients, starting one power lower than the polynomial."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) =>
      s.id === "bring" ? `Bring down the first coefficient: ${s.value}` : s.id === "quotient" ? `The quotient is ${s.value}` : s.id === "remainder" ? `${N(Number(s.inputs[0]))} × ${N(Number(s.inputs[1]))} + ${N(Number(s.inputs[2]))} = ${N(Number(s.value))}: this last number is the remainder` : `${N(Number(s.inputs[0]))} × ${N(Number(s.inputs[1]))} + ${N(Number(s.inputs[2]))} = ${N(Number(s.value))}`,
    domain: [[1, 3], [-4, 4], [-6, 6], [-9, 9], [-9, 9]],
    cap: 400,
    // level@1 (grade7-teaching@1): a learner below Grade 9 is not asked this family's problems
    grade: () => 9,
    difficulty: ([a, r, , , R]) => (a === 1 && r > 0 && R === 0 ? 1 : a === 1 || r > 0 ? 2 : 3),
    teach: {
      idea: "Dividing by x − r leaves p(x) = (x − r) × quotient + remainder; synthetic division finds the quotient's coefficients one at a time.",
      method: "Write the coefficients of p(x) (0 for a missing power). Bring down the first; multiply by r and add to the next, again and again. The last number is the remainder; the others are the quotient.",
      alternatives: [
        { id: "long", title: "Long division", kind: "procedural", text: ["Divide the first term of p(x) by x to get the first term of the quotient; multiply x − r by it and subtract.", "Repeat with what is left until only a number remains: that is the remainder."] },
      ],
    },
    limits: "Cubics divided by a monic linear divisor x − r; division by ax + b and by quadratics is in the division-algorithm family.",
  },
  // ============================================================ remainder and factor theorems
  {
    id: "alrem",
    arity: 5,
    title: "The remainder theorem",
    competency: FT,
    type: "integer",
    mc: true,
    // [a, b, c, d, r]: p(x) = ax³ + bx² + cx + d divided by x − r
    parse: none,
    reject: (p) => (!inR(p, [[1, 3], [-6, 6], [-6, 6], [-9, 9], [-3, 3]]) || p[4] === 0 ? "A cubic with small whole coefficients divided by x − r, r from −3 to 3 (not 0)." : null),
    prompt: ([a, b, c, d, r]) => `Find the remainder when p(x) = ${pl([a, b, c, d])} is divided by x ${r < 0 ? "+" : "−"} ${Math.abs(r)}.`,
    solve: ([a, b, c, d, r]) => ({
      steps: [
        st("zero", "solve", LIN, [r], r),
        // arith-ops@2: r² = r × r and r³ = r² × r are their own products (two negatives make a positive)
        ...((k) => (k.mul("power2", k.mul("power1", r, r), r), k.steps))(calc(FT)),
        st("cube", "evaluate", EXP, [r, 3], r ** 3),
        st("square", "evaluate", EXP, [r, 2], r ** 2),
        // arith-ops@1: each coefficient times its power, and each sum, is its own step
        ...((k) => (remWork(k, [a, b, c, d, r]), k.steps))(calc(FT)),
        st("substitute", "evaluate", FT, [a, b, c, d, r], a * r ** 3 + b * r * r + c * r + d),
      ],
      answer: a * r ** 3 + b * r * r + c * r + d,
    }),
    // independent: synthetic division (Horner's scheme), whose last number is the remainder
    validate: ([a, b, c, d, r], v) => v === horner([a, b, c, d], r),
    bugs: ([a, b, c, d, r]) => {
      const own = [
        B("sign-of-r", "procedural", FT, `p(${N(-r)}) was found; the remainder on dividing by x ${r < 0 ? "+" : "−"} ${Math.abs(r)} is p(${N(r)}), the value that makes the divisor zero.`, horner([a, b, c, d], -r)),
        B("constant-term", "conceptual", FT, "The constant term was taken as the remainder; that is only the value of p(0).", d),
        B("cube-of-negative", "prerequisite", EXP, `(${N(r)})³ was taken as positive; a negative number cubed stays negative.`, r < 0 ? a * -(r ** 3) + b * r * r + c * r + d : null),
      ].filter((x) => x.predict !== null);
      // arith-ops@1: the sign rule slipped in each coefficient × power (the powers themselves are cube-of-negative)
      return [...own, ...slipBug((k) => remWork(k, [a, b, c, d, r]), horner([a, b, c, d], r), own, "sign", { type: "integer" })];
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "zero": ["The remainder theorem says dividing by x − a leaves p(a), so we find the a that makes the divisor zero."], "cube": ["To find p(a), each power of a is worked out first."], "square": ["To find p(a), each power of a is worked out first."], "substitute": ["Putting a into the polynomial gives the remainder, without doing the division."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "zero" ? `x − (${N(Number(s.inputs[0]))}) = 0 when x = ${N(Number(s.value))}` : s.id === "cube" ? `(${N(Number(s.inputs[0]))})³ = ${N(Number(s.value))}` : s.id === "square" ? `(${N(Number(s.inputs[0]))})² = ${N(Number(s.value))}` : `The remainder is p(${N(Number(s.inputs[4]))}) = ${N(Number(s.value))}`),
    domain: [[1, 3], [-6, 6], [-6, 6], [-9, 9], [-3, 3]],
    cap: 400,
    difficulty: ([a, , , , r]) => (r > 0 && a === 1 ? 1 : r > 0 || r === -1 ? 2 : 3),
    teach: {
      idea: "p(x) = (x − r) × quotient + remainder. Put x = r: the first part becomes 0, so the remainder is p(r).",
      method: "Find the value of x that makes the divisor zero, substitute it into p(x), and work out the powers carefully with their signs.",
      alternatives: [
        { id: "synthetic", title: "Synthetic division", kind: "procedural", text: ["Write the coefficients, bring down the first, multiply by r and add to the next, and so on.", "The last number you get is the remainder: the same number as p(r)."] },
      ],
    },
    word: ([a, b, c, d, r]) => `A shop's spreadsheet models its stock (in boxes) by p(x) = ${pl([a, b, c, d])}. To check one value, ${nm(a + d)} divides p(x) by x ${r < 0 ? "+" : "−"} ${Math.abs(r)} by long division and keeps only the remainder. What remainder does ${nm(a + d)} get? (Find it without doing the long division.)`,
    limits: "Cubic polynomials divided by x − r with small whole r; divisors ax − b are not here.",
  },
  {
    id: "alfack",
    arity: 5,
    title: "Finding k so that x − r is a factor",
    competency: FT,
    type: "integer",
    mc: true,
    // [m, a, b, c, r]: m = 0: ax³ + bx² + cx + k; m = 1: ax³ + bx² + kx + c
    parse: none,
    reject: (p) => {
      if (!inR(p, [[0, 1], [1, 3], [-6, 6], [-9, 9], [-3, 3]]) || p[4] === 0) return "A cubic with one unknown coefficient k and a factor x − r, r from −3 to 3 (not 0).";
      const [m, a, b, c, r] = p;
      return m === 1 && (c === 0 || (a * r ** 3 + b * r * r + c) % r !== 0) ? "For an unknown x-coefficient, k must come out a whole number and the constant must not be 0." : null;
    },
    prompt: ([m, a, b, c, r]) => `For which value of k is x ${r < 0 ? "+" : "−"} ${Math.abs(r)} a factor of ${m === 0 ? `${pl([a, b, c, 0])} + k` : `${pl([a, b, 0, 0])} + kx ${c < 0 ? "−" : "+"} ${Math.abs(c)}`}?`,
    solve: ([m, a, b, c, r]) => {
      const known = m === 0 ? a * r ** 3 + b * r * r + c * r : a * r ** 3 + b * r * r + c;
      const k = m === 0 ? -known : -known / r;
      // arith-ops@1: each product and sum of the known part, then moving it across (and dividing by r), are their own steps
      const ops = calc(FT);
      fackWork(ops, [m, a, b, c, r]);
      const known_ = ops.steps.filter((s) => s.id !== "move" && s.id !== "k-value"), last = ops.steps.filter((s) => s.id === "move" || s.id === "k-value");
      // the plan comes first (x − r is a factor, so p(r) = 0), then its working: a first step that is a bare product or the
      // known part could read as the answer (r = ±1)
      return { steps: [st("plan", "state", FT, [r], `p(${r < 0 ? `−${-r}` : r}) = 0`), ...known_, st("substitute", "evaluate", FT, [r], known), ...last, st("solve", "solve", LIN, [known, m === 0 ? 1 : r], k)], answer: k };
    },
    // independent: put k back and divide by x − r synthetically; the remainder must be 0
    validate: ([m, a, b, c, r], v) => typeof v === "number" && horner(m === 0 ? [a, b, c, v] : [a, b, v, c], r) === 0,
    bugs: ([m, a, b, c, r]) => {
      const kOf = (t: number) => {
        const known = m === 0 ? a * t ** 3 + b * t * t + c * t : a * t ** 3 + b * t * t + c;
        const k = m === 0 ? -known : -known / t;
        return Number.isInteger(k) ? k : null;
      };
      const k = kOf(r)!;
      const own = [
        B("sign-of-r", "procedural", FT, `x = ${N(-r)} was substituted; x ${r < 0 ? "+" : "−"} ${Math.abs(r)} is a factor when p(${N(r)}) = 0.`, kOf(-r)),
        B("sign-moving", "procedural", LIN, "The known part was moved to the other side without changing its sign; p(r) = 0 gives k = −(the rest).", k !== 0 ? -k : null),
      ].filter((x) => x.predict !== null);
      return [...own, ...slipBug((ops) => fackWork(ops, [m, a, b, c, r]), k, own, "sign", { type: "integer" })];
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "plan": ["If x − a is a factor, then p(a) must be 0: put a into the polynomial and set the result to 0."], "substitute": ["If x − a is a factor, then p(a) must be 0, so we put a into the polynomial."], "solve": ["Setting the result equal to 0 gives an equation for k."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "plan" ? `x − ${Number(s.inputs[0]) < 0 ? `(${N(Number(s.inputs[0]))})` : s.inputs[0]} is a factor, so ${s.value}` : s.id === "substitute" ? `Put x = ${N(Number(s.inputs[0]))}: the known terms add up to ${N(Number(s.value))}` : `For a factor the remainder is 0: ${N(Number(s.inputs[0]))} + ${s.inputs[1] === 1 ? "k" : `${N(Number(s.inputs[1]))}k`} = 0, so k = ${N(Number(s.value))}`),
    domain: [[0, 1], [1, 3], [-6, 6], [-9, 9], [-3, 3]],
    cap: 300,
    difficulty: ([m, , , , r]) => (m === 0 && r > 0 ? 1 : m === 0 || r > 0 ? 2 : 3),
    teach: {
      idea: "x − r is a factor of p(x) exactly when p(r) = 0 (the factor theorem).",
      method: "Substitute x = r into p(x), keeping k as a letter; set the result equal to 0 and solve for k.",
      alternatives: [
        { id: "synthetic", title: "Make the remainder zero", kind: "procedural", text: ["Do synthetic division by r with k left as a letter.", "The last number contains k: it must be 0, which gives k."] },
      ],
    },
    limits: "Cubics with one unknown coefficient (constant or x-term) and a factor x − r with small r.",
  },
  {
    id: "alcub",
    arity: 3,
    title: "All the zeros of a cubic, by the factor theorem",
    competency: FT,
    type: "set",
    // [r1, r2, r3]: (x − r1)(x − r2)(x − r3) expanded, r1 < r2 < r3
    parse: none,
    reject: (p) => (!inR(p, [[-5, 5], [-5, 5], [-5, 5]]) || !(p[0] < p[1] && p[1] < p[2]) ? "Three different whole-number zeros from −5 to 5." : null),
    prompt: (r) => `Factorise p(x) = ${pl(cubicFrom(r))} and find all its zeros. Enter them separated by commas.`,
    solve: ([r1, r2, r3]) => {
      const P = cubicFrom([r1, r2, r3]);
      // arith-ops@2: the synthetic division by x − r1, one product and one sum at a time, and the quadratic's two numbers
      // checked by their product and sum
      const k = calc(FT), m = calc(FT);
      synthWork(k, P, r1);
      pairWork(m, "1", -r2, -r3);
      return {
        steps: [
          st("try", "evaluate", FT, [r1], 0),
          ...k.steps,
          st("divide", "polynomial-divide", POLY, [pl(P), r1], pl(mulP([1, -r2], [1, -r3]))),
          ...m.steps,
          st("factorise", "factorise", FAC, [pl(mulP([1, -r2], [1, -r3]))], `(${pl([1, -r2])})(${pl([1, -r3])})`),
          st("zeros", "solve", FT, [r1, r2, r3], [r1, r2, r3]),
        ],
        answer: [r1, r2, r3],
      };
    },
    // independent: substitute each answer into p(x)
    validate: (r, v) => Array.isArray(v) && v.length === 3 && new Set(v).size === 3 && v.every((x) => horner(cubicFrom(r), x) === 0),
    bugs: ([r1, r2, r3]) => [
      B("bracket-signs", "procedural", FT, `The numbers in the brackets were taken as the zeros; ${pl([1, -(r3 || r1)])} = 0 gives x = ${N(r3 || r1)}, so each sign flips.`, [-r3, -r2, -r1]),
      B("stop-at-one", "procedural", FAC, "Only the zero found by trial was given; after dividing, the quadratic quotient gives the other two.", null),
    ],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "try": ["If p(a) = 0 then x − a is a factor (factor theorem), so we try small numbers that divide the constant term."], "divide": ["Dividing by the factor we found leaves a quadratic, which is easier to factorise."], "factorise": ["A quadratic splits into two brackets using two numbers with the right sum and product."], "zeros": ["A product is 0 when one of its brackets is 0, so each bracket gives a zero."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "try" ? `p(${N(Number(s.inputs[0]))}) = 0, so x − (${N(Number(s.inputs[0]))}) is a factor` : s.id === "divide" ? `Divide by it: the quotient is ${s.value}` : s.id === "factorise" ? `Factor the quotient: ${s.inputs[0]} = ${s.value}` : `The zeros are ${(s.value as number[]).map(N).join(", ")}`),
    domain: [[-5, 5], [-5, 5], [-5, 5]],
    difficulty: ([r1, r2, r3]) => ([r1, r2, r3].includes(1) || [r1, r2, r3].includes(-1) ? 1 : [r1, r2, r3].includes(0) ? 2 : 3),
    teach: {
      idea: "If p(a) = 0 then x − a is a factor; a whole-number zero of a polynomial with leading coefficient 1 must divide the constant term.",
      method: "Try divisors of the constant term (±1 first) until p(a) = 0. Divide p(x) by x − a, factorise the quadratic quotient, and read off all three zeros.",
      alternatives: [
        { id: "coefficient-sum", title: "Quick tests for 1 and −1", kind: "procedural", text: ["If the coefficients add up to 0, then p(1) = 0 and x − 1 is a factor.", "If the coefficients of the even powers add up to those of the odd powers, then p(−1) = 0 and x + 1 is a factor."] },
      ],
    },
    limits: "Monic cubics with three different whole-number zeros from −5 to 5; repeated zeros and non-monic cubics are not here.",
  },
  // ============================================================ linear rules and equations in two variables
  {
    id: "alrule",
    arity: 3,
    title: "The rule behind a table of values",
    competency: L2,
    type: "exact",
    mc: true,
    // [a, b, s]: y = ax + b for x = s … s + 4
    parse: none,
    reject: (p) => (!inR(p, [[-6, 6], [-10, 10], [0, 2]]) || p[0] === 0 ? "A rule y = ax + b with a from −6 to 6 (not 0), b from −10 to 10, and a table starting at x = 0, 1 or 2." : null),
    prompt: () => `The table in the picture shows pairs (x, y). y is always the same number times x, plus or minus a fixed number. Write the expression in x that gives y (just the expression in x, without "y =").`,
    solve: ([a, b, s]) => ({
      steps: [
        st("step", "subtract", INTADD, [s * a + b + a, s * a + b], a),
        // step-model@1: going back s steps to x = 0 takes away s × (the step)
        st("back", "multiply", "MATH.number.integer-multiply", [s, a], s * a),
        st("start", "subtract", INTADD, [s * a + b, s * a], b),
        st("rule", "write", L2, [a, b], pl([a, b])),
      ],
      answer: pl([a, b]),
    }),
    // independent: the rule must give every y in the table, and the value ten steps on found by adding the step ten times
    validate: ([a, b, s], v) => {
      const ys = [0, 1, 2, 3, 4].map((i) => a * (s + i) + b);
      let far = ys[4];
      for (let i = 0; i < 10; i++) far += ys[1] - ys[0];
      return ys.every((y, i) => close(at(v, s + i), y)) && close(at(v, s + 14), far);
    },
    bugs: ([a, b, s]) => [
      B("first-value-as-start", "conceptual", L2, `The first y in the table was taken as the starting value, but the table starts at x = ${s}; the starting value is y when x = 0.`, s !== 0 ? pl([a, a * s + b]) : null),
      B("step-only", "procedural", L2, "Only the step was used; the rule also needs the value of y when x = 0.", b !== 0 ? pl([a, 0]) : null),
      B("step-sign", "procedural", INTADD, "The values go down, so the step is negative; the sign of the step was lost.", a < 0 ? pl([-a, b]) : null),
    ].filter((x) => x.predict !== null),
    distractors: ([a, b]) => [pl([a, b + a]), pl([a + 1, b]), pl([b === 0 ? a + 2 : b, a]), pl([a, -b - 1])],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "step": ["For a straight-line rule, y changes by the same amount each time x goes up by 1; that amount is the number in front of x."], "back": ["From the first x in the table back to x = 0 is that many steps, each changing y by the same amount."], "start": ["Going back to x = 0 gives the number on its own in the rule."], "rule": ["The change per step and the starting value together make the rule y = mx + c."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "step" ? `Each time x goes up by 1, y changes by ${N(Number(s.value))}` : s.id === "back" ? `Going back ${s.inputs[0]} ${Number(s.inputs[0]) === 1 ? "step" : "steps"} to x = 0 changes y by ${N(Number(s.inputs[0]))} × ${N(Number(s.inputs[1]))} = ${N(Number(s.value))}` : s.id === "start" ? `Go back to x = 0: y = ${N(Number(s.inputs[0]))} − ${N(Number(s.inputs[1]))} = ${N(Number(s.value))}` : `So y = ${s.value}`),
    figure: ([a, b, s]) => ({ type: "table", head: ["x", ...[0, 1, 2, 3, 4].map((i) => N(s + i))], rows: [["y", ...[0, 1, 2, 3, 4].map((i) => N(a * (s + i) + b))]] }),
    domain: [[-6, 6], [-10, 10], [0, 2]],
    cap: 300,
    // level@1 (grade7-teaching@1): a learner below Grade 7 is not asked this family's problems
    grade: () => 7,
    difficulty: ([a, b, s]) => (s === 0 && a > 0 ? 1 : a > 0 || b >= 0 ? 2 : 3),
    word: ([a, b, s]) => `${nm(a + b)} records the temperature y (in °C) of a liquid x minutes after starting an experiment: ${[0, 1, 2, 3, 4].map((i) => `after ${s + i} min it is ${N(a * (s + i) + b)} °C`).join("; ")}. The temperature changes steadily. Write the expression in x that gives y (just the expression, without "y =").`,
    teach: {
      idea: "When y changes by the same amount each time x goes up by 1, the rule is y = (step) × x + (value of y at x = 0).",
      method: "Find the step from two neighbouring values. Work back to x = 0 to find the starting value. Check your rule with one more pair from the table.",
      alternatives: [
        { id: "graph", title: "Plot the points", kind: "conceptual", text: ["Plot the pairs on squared paper: they lie on one straight line.", "The line rises (or falls) by the step for each 1 across, and crosses the y-axis at the starting value."], visual: ([a, b, s]) => ({ type: "plane", points: [0, 1, 2, 3, 4].map((i) => [s + i, a * (s + i) + b]), range: Math.max(8, ...[0, 4].map((i) => Math.abs(a * (s + i) + b) + 1)) }) },
      ],
    },
    limits: "Five consecutive whole x values with whole-number steps; tables with gaps in x and fractional steps are not here.",
  },
  {
    id: "alsol2",
    arity: 4,
    title: "Completing a solution of ax + by = c",
    competency: L2,
    type: "integer",
    mc: true,
    // [a, b, c, t]: ax + by = c with x = t
    parse: none,
    reject: (p) => {
      if (!inR(p, [[1, 9], [2, 9], [10, 60], [1, 6]])) return "ax + by = c with a 1–9, b 2–9, c 10–60 and x from 1 to 6.";
      const [a, b, c, t] = p;
      return c - a * t <= 0 || (c - a * t) % b !== 0 ? "y must come out a positive whole number." : null;
    },
    prompt: ([a, b, c, t]) => `(${t}, y) is a solution of the equation ${eq2(a, b, c)}. Find y.`,
    solve: ([a, b, c, t]) => ({ steps: [st("substitute", "multiply", IMUL, [a, t], a * t), st("subtract", "subtract", LIN, [c, a * t], c - a * t), st("divide", "divide", LIN, [c - a * t, b], (c - a * t) / b)], answer: (c - a * t) / b }),
    // independent: substitute the pair back into the equation
    validate: ([a, b, c, t], v) => typeof v === "number" && a * t + b * v === c,
    bugs: ([a, b, c, t]) => [
      B("add-instead", "procedural", LIN, `${a * t} was added to ${c}; it must be taken away from both sides.`, (c + a * t) % b === 0 ? (c + a * t) / b : null),
      B("no-divide", "procedural", LIN, `${b}y = ${c - a * t} was taken as y = ${c - a * t}; divide by ${b} as well.`, c - a * t),
    ].filter((x) => x.predict !== null),
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "substitute": ["Putting the known value of x into the equation leaves only y unknown."], "subtract": ["Taking the x part away from both sides keeps the balance and leaves the y part alone."], "divide": ["Dividing both sides by the number in front of y leaves y on its own."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "substitute" ? `Put x = ${s.inputs[1]}: ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}` : s.id === "subtract" ? `${s.inputs[0]} − ${s.inputs[1]} = ${s.value}, so the y part is ${s.value}` : `y = ${s.inputs[0]} ÷ ${s.inputs[1]} = ${s.value}`),
    domain: [[1, 9], [2, 9], [10, 60], [1, 6]],
    cap: 300,
    // level@1 (grade7-teaching@1): a learner below Grade 9 is not asked this family's problems
    grade: () => 9,
    difficulty: ([a, b, , t]) => (a * t <= 12 && b <= 5 ? 1 : a * t <= 30 ? 2 : 3),
    word: ([a, b, c, t]) => `Pens cost ₹${a} each and notebooks cost ₹${b} each. ${nm(a + c)} spends exactly ₹${c} and buys ${t} ${t === 1 ? "pen" : "pens"}. How many notebooks does ${nm(a + c)} buy?`,
    teach: {
      idea: "A solution of an equation in two variables is a pair (x, y) that makes it true; choosing x fixes y.",
      method: "Substitute the given x, take that part away from the right side, then divide by the coefficient of y.",
      alternatives: [
        { id: "table", title: "Make a table of solutions", kind: "conceptual", text: ["List x = 0, 1, 2, … and work out y each time.", "Each row is one solution; there are infinitely many, all on one straight line."] },
      ],
    },
    limits: "Positive coefficients and whole-number solutions (a money context); negative and fractional solutions are left to other families.",
  },
  // ============================================================ GCD and LCM of polynomials
  {
    id: "algcd",
    arity: 3,
    title: "GCD of two quadratics",
    competency: GL,
    type: "exact",
    mc: true,
    // [a, b, c]: (x + a)(x + b) and (x + a)(x + c), b < c
    parse: none,
    reject: (p) => (!inR(p, [[-6, 6], [-6, 6], [-6, 6]]) || p.includes(0) || new Set(p).size !== 3 || p[1] >= p[2] ? "(x + a)(x + b) and (x + a)(x + c) with different non-zero a, b, c from −6 to 6." : null),
    prompt: ([a, b, c]) => `Find the GCD of ${pl(mulP([1, a], [1, b]))} and ${pl(mulP([1, a], [1, c]))}.`,
    solve: ([a, b, c]) => ({
      // slip-visibility@1: each factorisation's two numbers, checked by their product and sum (arith-ops@2, as alratx)
      steps: [
        ...((k) => (pairWork(k, "1", a, b), k.steps))(calc(GL)),
        st("factor1", "factorise", FAC, [pl(mulP([1, a], [1, b]))], `(${pl([1, a])})(${pl([1, b])})`),
        ...((k) => (pairWork(k, "2", a, c), k.steps))(calc(GL)),
        st("factor2", "factorise", FAC, [pl(mulP([1, a], [1, c]))], `(${pl([1, a])})(${pl([1, c])})`),
        st("common", "compare", GL, [pl([1, a])], pl([1, a])),
      ],
      answer: pl([1, a]),
    }),
    // independent: the answer must be x − t for a common zero t of both, found by searching −20 … 20, and the only one
    validate: ([a, b, c], v) => {
      const P = mulP([1, a], [1, b]);
      const Qp = mulP([1, a], [1, c]);
      const common = [...Array(41).keys()].map((k) => k - 20).filter((t) => horner(P, t) === 0 && horner(Qp, t) === 0);
      return common.length === 1 && [-1.3, 0.6, 2.2].every((x) => close(at(v, x), x - common[0]));
    },
    bugs: ([a, b, c]) => [
      B("factor-of-one", "conceptual", GL, "A factor of only one of the polynomials was given; the GCD must divide both.", pl([1, b])),
      B("lcm-instead", "conceptual", GL, "Every factor was multiplied together: that is the LCM; the GCD keeps only the factors they share.", pl(mulP(mulP([1, a], [1, b]), [1, c]))),
      B("factor-sign", "procedural", FAC, "A factor was written with the wrong sign; check by expanding the brackets back.", pl([1, -a])),
    ],
    distractors: ([a, b, c]) => [pl([1, c]), pl([1, b + c]), pl([1, a + 1])],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "factor1": ["Factorising writes an expression as a product of simpler brackets, so shared parts can be seen."], "factor2": ["Factorising writes an expression as a product of simpler brackets, so shared parts can be seen."], "common": ["The greatest common divisor is made of the factors that appear in both."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "common" ? `The factor in both is ${s.value}` : `${s.inputs[0]} = ${s.value}`),
    domain: [[-6, 6], [-6, 6], [-6, 6]],
    cap: 300,
    difficulty: ([a, b, c]) => (a > 0 && b > 0 && c > 0 ? 1 : a > 0 ? 2 : 3),
    teach: {
      idea: "Like the HCF of numbers, the GCD of polynomials is the product of the factors they have in common.",
      method: "Factorise each polynomial completely, then multiply the factors that appear in every one (with the smaller power).",
      alternatives: [
        { id: "zeros", title: "Look for a shared zero", kind: "conceptual", text: ["Each factor x + a belongs to a zero x = −a.", "A value of x that makes both polynomials zero gives a common factor."] },
      ],
    },
    word: ([a, b, c]) => `Two rectangular plots have areas ${pl(mulP([1, a], [1, b]))} and ${pl(mulP([1, a], [1, c]))} square metres, where x is a length in metres large enough for every side to be positive. Each plot's sides are of the form x + (a whole number). The plots are to be fenced with panels of one common length that fits a side of each plot: the greatest such length is the GCD of the two areas. Find it.`,
    limits: "Two monic quadratics with exactly one common linear factor; GCDs of cubics and of three polynomials are in another family.",
  },
  {
    id: "allcm",
    arity: 3,
    title: "LCM of two quadratics",
    competency: GL,
    type: "exact",
    mc: true,
    // [a, b, c]: (x + a)(x + b) and (x + a)(x + c), b < c
    parse: none,
    reject: (p) => (!inR(p, [[-6, 6], [-6, 6], [-6, 6]]) || p.includes(0) || new Set(p).size !== 3 || p[1] >= p[2] ? "(x + a)(x + b) and (x + a)(x + c) with different non-zero a, b, c from −6 to 6." : null),
    prompt: ([a, b, c]) => `Find the LCM of ${pl(mulP([1, a], [1, b]))} and ${pl(mulP([1, a], [1, c]))}. You may leave it as a product of brackets.`,
    solve: ([a, b, c]) => {
      // arith-ops@2: each factorisation's two numbers, checked by their product and sum
      const k1 = calc(GL), k2 = calc(GL);
      pairWork(k1, "1", a, b);
      pairWork(k2, "2", a, c);
      return {
        steps: [
          ...k1.steps,
          st("factor1", "factorise", FAC, [pl(mulP([1, a], [1, b]))], `(${pl([1, a])})(${pl([1, b])})`),
          ...k2.steps,
          st("factor2", "factorise", FAC, [pl(mulP([1, a], [1, c]))], `(${pl([1, a])})(${pl([1, c])})`),
          st("lcm", "combine-factors", GL, [pl([1, a]), pl([1, b]), pl([1, c])], `(${pl([1, a])})(${pl([1, b])})(${pl([1, c])})`),
        ],
        answer: `(${pl([1, a])})(${pl([1, b])})(${pl([1, c])})`,
      };
    },
    // independent: the zeros of either polynomial (found by search) must all be zeros of the answer, which must be the
    // monic cubic through them
    validate: ([a, b, c], v) => {
      const P = mulP([1, a], [1, b]);
      const Qp = mulP([1, a], [1, c]);
      const zs = [...Array(41).keys()].map((k) => k - 20).filter((t) => horner(P, t) === 0 || horner(Qp, t) === 0);
      return zs.length === 3 && [-1.7, 0.3, 1.9, 3.1].every((x) => close(at(v, x), zs.reduce((s, z) => s * (x - z), 1)));
    },
    bugs: ([a, b, c]) => [
      B("product", "conceptual", GL, `The two polynomials were multiplied; the common factor x ${a < 0 ? "−" : "+"} ${Math.abs(a)} is then counted twice. The LCM takes each factor once, with its highest power.`, `(${pl([1, a])})²(${pl([1, b])})(${pl([1, c])})`),
      B("gcd-instead", "conceptual", GL, "The common factor was given; that is the GCD. The LCM must be divisible by both polynomials.", pl([1, a])),
      B("drop-common", "procedural", GL, "The shared factor was left out; the LCM needs every factor of each polynomial.", `(${pl([1, b])})(${pl([1, c])})`),
    ],
    distractors: ([a, b, c]) => [`(${pl([1, -a])})(${pl([1, b])})(${pl([1, c])})`, `(${pl([1, a])})(${pl([1, b + c])})`],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "factor1": ["Factorising writes an expression as a product of simpler brackets, so shared parts can be seen."], "factor2": ["Factorising writes an expression as a product of simpler brackets, so shared parts can be seen."], "lcm": ["The lowest common multiple must contain each factor of both, but a shared factor only once."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "lcm" ? `Take every factor once: ${s.value}` : `Factor the polynomial: ${s.inputs[0]} = ${s.value}`),
    domain: [[-6, 6], [-6, 6], [-6, 6]],
    cap: 300,
    difficulty: ([a, b, c]) => (a > 0 && b > 0 && c > 0 ? 1 : a > 0 ? 2 : 3),
    teach: {
      idea: "The LCM is the smallest polynomial both divide into: every factor that appears, each with its highest power. GCD × LCM equals the product of the two polynomials.",
      method: "Factorise both. Write down every different factor once (the highest power that appears) and multiply.",
      alternatives: [
        { id: "product-over-gcd", title: "Product divided by the GCD", kind: "procedural", text: ["Multiply the two polynomials as factors.", "Divide by their GCD (cross out the shared factor once): what is left is the LCM."] },
      ],
    },
    limits: "Two monic quadratics with exactly one common linear factor; the answer may be written expanded or as brackets.",
  },
  // ============================================================ rational expressions
  {
    id: "alratl",
    arity: 3,
    title: "A rational expression in lowest terms",
    competency: RATX,
    type: "tuple",
    mc: true,
    // [a, b, c]: (x + a)(x + b) / ((x + a)(x + c))
    parse: none,
    reject: (p) => (!inR(p, [[-6, 6], [-6, 6], [-6, 6]]) || p.includes(0) || new Set(p).size !== 3 ? "(x + a)(x + b) over (x + a)(x + c) with different non-zero a, b, c from −6 to 6." : null),
    prompt: ([a, b, c]) => `Reduce (${pl(mulP([1, a], [1, b]))}) / (${pl(mulP([1, a], [1, c]))}) to its lowest terms. It can be written as (x + p)/(x + q): give (p, q).`,
    solve: ([a, b, c]) => {
      // arith-ops@2: each factorisation's two numbers, checked by their product and sum
      const k1 = calc(RATX), k2 = calc(RATX);
      pairWork(k1, "1", a, b);
      pairWork(k2, "2", a, c);
      return {
        steps: [
          ...k1.steps,
          st("top", "factorise", FAC, [pl(mulP([1, a], [1, b]))], `(${pl([1, a])})(${pl([1, b])})`),
          ...k2.steps,
          st("bottom", "factorise", FAC, [pl(mulP([1, a], [1, c]))], `(${pl([1, a])})(${pl([1, c])})`),
          st("cancel", "cancel-factors", RATX, [pl([1, a])], `(${pl([1, b])})/(${pl([1, c])})`),
        ],
        answer: tup(b, c),
      };
    },
    // independent: (x + p)/(x + q) must equal the original fraction at three points
    validate: ([a, b, c], v) => {
      const t = nums(v);
      return !!t && t.length === 2 && [0.37, 1.91, 7.3].every((x) => close((x + t[0]) / (x + t[1]), horner(mulP([1, a], [1, b]), x) / horner(mulP([1, a], [1, c]), x)));
    },
    bugs: ([a, b, c]) => [
      B("zero-for-number", "procedural", FAC, `The zeros were written instead of the numbers in the brackets: x ${b < 0 ? "−" : "+"} ${Math.abs(b)} has p = ${N(b)}, not ${N(-b)}.`, tup(-b, -c)),
      B("cancel-wrong", "conceptual", RATX, "The wrong bracket was cancelled; only a factor that is in both the top and the bottom can be cancelled.", tup(a, c)),
    ],
    distractors: ([a, b, c]) => [tup(c, b), tup(b, a), tup(b + a, c + a)],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "top": ["Factorising writes an expression as a product of simpler brackets, so shared parts can be seen."], "bottom": ["Factorising writes an expression as a product of simpler brackets, so shared parts can be seen."], "cancel": ["A factor on both top and bottom divides out, just as with numbers in a fraction."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "cancel" ? `Cancel the common factor ${s.inputs[0]}: ${s.value}` : `Factor the ${s.id === "top" ? "numerator" : "denominator"}: ${s.inputs[0]} = ${s.value}`),
    domain: [[-6, 6], [-6, 6], [-6, 6]],
    cap: 300,
    difficulty: ([a, b, c]) => (a > 0 && b > 0 && c > 0 ? 1 : a > 0 ? 2 : 3),
    teach: {
      idea: "A fraction is unchanged when the top and bottom are divided by the same non-zero factor; only factors (not terms) can be cancelled.",
      method: "Factorise the top and the bottom fully, then cancel the bracket that appears in both.",
      alternatives: [
        { id: "numbers", title: "Check with a number", kind: "conceptual", text: ["Put a value such as x = 1 into the original fraction and into your answer.", "They must give the same value; cancelling x² terms (not factors) fails this test."] },
      ],
    },
    word: ([a, b, c]) => `Two rectangles have areas ${pl(mulP([1, a], [1, b]))} and ${pl(mulP([1, a], [1, c]))} square centimetres, where x is a length large enough for every side to be positive. The ratio of the first area to the second is a fraction in x. Reduce it to lowest terms; it can be written as (x + p)/(x + q): give (p, q).`,
    limits: "Quotients of two monic quadratics sharing one factor; sums and products of rational expressions are in another family. The answer is asked as (p, q) so that the unreduced fraction cannot count.",
  },
  {
    id: "alratx",
    arity: 3,
    title: "Excluded values of a rational expression",
    competency: RATX,
    type: "set",
    // [a, b, c]: (x + a)(x + b) / ((x + a)(x + c))
    parse: none,
    reject: (p) => (!inR(p, [[-6, 6], [-6, 6], [-6, 6]]) || p.includes(0) || new Set(p).size !== 3 ? "(x + a)(x + b) over (x + a)(x + c) with different non-zero a, b, c from −6 to 6." : null),
    prompt: ([a, b, c]) => `For which values of x is (${pl(mulP([1, a], [1, b]))}) / (${pl(mulP([1, a], [1, c]))}) not defined? Enter all of them, separated by commas.`,
    solve: ([a, b, c]) => ({
      // arith-ops@2: the denominator's two numbers, checked by their product and sum
      steps: [...((k) => (pairWork(k, "1", a, c), k.steps))(calc(RATX)), st("bottom", "factorise", FAC, [pl(mulP([1, a], [1, c]))], `(${pl([1, a])})(${pl([1, c])})`), st("zeros", "solve", RATX, [a, c], [-a, -c])],
      answer: [-a, -c],
    }),
    // independent: each answer must make the denominator zero, and there are two different ones
    validate: ([a, , c], v) => Array.isArray(v) && v.length === 2 && v[0] !== v[1] && v.every((x) => horner(mulP([1, a], [1, c]), x) === 0),
    bugs: ([a, b, c]) => [
      B("after-cancel", "conceptual", RATX, `The value was found after cancelling; x = ${N(-a)} still makes the original denominator zero, so it is excluded too.`, [-c]),
      B("numerator", "conceptual", RATX, "The zeros of the numerator were given; the expression is undefined where the DENOMINATOR is zero.", [-a, -b]),
      B("sign", "procedural", FAC, `The numbers in the brackets were given; ${pl([1, a])} = 0 when x = ${N(-a)} and ${pl([1, c])} = 0 when x = ${N(-c)}.`, [a, c]),
    ],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "bottom": ["We cannot divide by zero, so we must find when the bottom is zero; factorising shows this."], "zeros": ["A product is 0 when one of its brackets is 0, so those values of x are not allowed."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "bottom" ? `Denominator: ${s.inputs[0]} = ${s.value}` : `It is zero when x = ${(s.value as number[]).map(N).join(" or x = ")}`),
    domain: [[-6, 6], [-6, 6], [-6, 6]],
    cap: 300,
    difficulty: ([a, b, c]) => (a > 0 && c > 0 ? 1 : b > 0 ? 2 : 3),
    teach: {
      idea: "Division by zero has no meaning, so a rational expression is undefined wherever its denominator is zero, even if a factor later cancels.",
      method: "Factorise the denominator and set each factor equal to zero.",
      alternatives: [
        { id: "try", title: "Test the values", kind: "conceptual", text: ["Put each value you found into the original denominator.", "If it gives 0, the value is excluded; values that only make the top zero are fine."] },
      ],
    },
    limits: "Denominators that are monic quadratics with whole-number zeros.",
  },
  // ============================================================ composition of functions
  {
    id: "alcomp",
    arity: 5,
    title: "Evaluating a composite function",
    competency: FOP,
    type: "integer",
    mc: true,
    // [a, b, c, t, o]: f(x) = ax + b, g(x) = x² + c; o = 0: (f ∘ g)(t), o = 1: (g ∘ f)(t)
    parse: none,
    reject: (p) => (!inR(p, [[-4, 4], [-6, 6], [-6, 6], [-3, 3], [0, 1]]) || p[0] === 0 ? "f(x) = ax + b and g(x) = x² + c with small whole a (not 0), b, c, at x from −3 to 3." : null),
    prompt: ([a, b, c, t, o]) => `f(x) = ${pl([a, b])} and g(x) = ${pl([1, 0, c])}. Find (${o ? "g ∘ f" : "f ∘ g"})(${N(t)}).`,
    solve: ([a, b, c, t, o]) => {
      const inner = o ? a * t + b : t * t + c;
      const outer = o ? inner * inner + c : a * inner + b;
      // shown-arithmetic@1: each function value is worked as its product and its sum, two numbers per step, so recovery can see
      // a signed product (3 × (−1)) or sum ((−3) + 3) inside it
      const pn = (v: number) => (v < 0 ? `(${N(v)})` : N(v));
      const value = (id: string, fn: "f" | "g", x: number): Step[] => {
        const m = fn === "f" ? a : x, k = fn === "f" ? b : c, prod = m * x;
        const put = st(`${id}-put`, "substitute", FOP, [fn, x], fn === "f" ? `${a === 1 ? "" : `${pn(a)} × `}${pn(x)}${b === 0 ? "" : ` + ${pn(b)}`}` : `${pn(x)} × ${pn(x)}${c === 0 ? "" : ` + ${pn(c)}`}`);
        const times = fn === "f" && a === 1 ? [] : [st(k === 0 ? id : `${id}-times`, "multiply", FOP, [m, x], prod)];
        const plus = k === 0 ? [] : [st(id, "add", FOP, [prod, k], prod + k)];
        return times.length + plus.length ? [put, ...times, ...plus] : [st(id, "evaluate", FOP, [fn, x], x)];
      };
      return { steps: [...value("inner", o ? "f" : "g", t), ...value("outer", o ? "g" : "f", inner)], answer: outer };
    },
    // independent: write the composite as one polynomial first, then substitute
    validate: ([a, b, c, t, o], v) => v === (o ? horner([a * a, 2 * a * b, b * b + c], t) : horner([a, 0, a * c + b], t)),
    bugs: ([a, b, c, t, o]) => {
      const f = (x: number) => a * x + b;
      const g = (x: number) => x * x + c;
      return [
        B("order", "conceptual", FOP, `The functions were used in the wrong order; (${o ? "g ∘ f" : "f ∘ g"})(x) means ${o ? "g(f(x)): f first" : "f(g(x)): g first"}, then the other.`, o ? f(g(t)) : g(f(t))),
        B("product", "conceptual", FOP, "f(x) and g(x) were multiplied; composition puts the output of one function into the other.", f(t) * g(t)),
      ];
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "inner": ["In f(g(x)) the inner function is worked out first; its answer goes into the outer function."], "outer": ["The answer from the inner function is now the input of the outer one."], "inner-put": ["In f(g(x)) the inner function is worked out first. Put the number in place of x."], "outer-put": ["The answer from the inner function is now the input of the outer one. Put it in place of x."], "inner-times": ["Multiply before adding."], "outer-times": ["Multiply before adding."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => {
      const pn = (v: unknown) => (Number(v) < 0 ? `(${N(Number(v))})` : N(Number(v)));
      const lead = s.id.startsWith("inner") ? "First" : "Then";
      return s.op === "substitute" ? `${lead} ${s.inputs[0]}(${N(Number(s.inputs[1]))}) = ${s.value}`
        : s.op === "multiply" ? `${pn(s.inputs[0])} × ${pn(s.inputs[1])} = ${N(Number(s.value))}`
        : s.op === "add" ? `${pn(s.inputs[0])} + ${pn(s.inputs[1])} = ${N(Number(s.value))}`
        : `${lead} ${s.inputs[0]}(${N(Number(s.inputs[1]))}) = ${N(Number(s.value))}`;
    },
    domain: [[-4, 4], [-6, 6], [-6, 6], [-3, 3], [0, 1]],
    cap: 400,
    difficulty: ([a, , , t, o]) => (o === 0 && a > 0 && t >= 0 ? 1 : o === 0 || t >= 0 ? 2 : 3),
    teach: {
      idea: "(f ∘ g)(x) = f(g(x)): the output of g becomes the input of f. The order matters.",
      method: "Work from the inside out: find the inner function's value at the number, then put that value into the outer function.",
      alternatives: [
        { id: "machines", title: "Two machines in a row", kind: "conceptual", text: ["Think of g and f as machines: a number goes into the first, and what comes out goes into the second.", "For f ∘ g, the number goes into g first (the one nearest the bracket)."] },
      ],
    },
    word: ([a, b, c, t, o]) => (o === 0 ? `In a factory, machine G changes a setting x into x² ${c < 0 ? "−" : "+"} ${Math.abs(c)}, and machine F changes a number y into ${pl([a, b], "y")}. A setting of ${N(t)} is fed into G, and G's output is fed straight into F. What number comes out of F?` : `In a factory, machine F changes a setting x into ${pl([a, b])}, and machine G changes a number y into y² ${c < 0 ? "−" : "+"} ${Math.abs(c)}. A setting of ${N(t)} is fed into F, and F's output is fed straight into G. What number comes out of G?`),
    limits: "A linear function composed with x² + c, evaluated at a whole number.",
  },
  {
    id: "alcompx",
    arity: 4,
    title: "The composite of two linear functions",
    competency: FOP,
    type: "exact",
    mc: true,
    // [a, b, c, d]: f(x) = ax + b, g(x) = cx + d; find (f ∘ g)(x)
    parse: none,
    reject: (p) => (!inR(p, [[-5, 5], [-6, 6], [-5, 5], [-6, 6]]) || p[0] === 0 || p[2] === 0 || (p[0] === p[2] && p[1] === p[3]) || p[1] * (p[2] - 1) === p[3] * (p[0] - 1) ? "Two different linear functions with small whole coefficients whose compositions in the two orders differ." : null),
    prompt: ([a, b, c, d]) => `f(x) = ${pl([a, b])} and g(x) = ${pl([c, d])}. Find (f ∘ g)(x) and simplify.`,
    // arith-ops@2: the products and the sum inside "multiply out" are their own steps, between substituting and the result
    solve: ([a, b, c, d]) => ({ steps: [st("substitute", "substitute", FOP, [pl([c, d])], `${N(a)}(${pl([c, d])}) ${b < 0 ? "−" : "+"} ${Math.abs(b)}`), ...((k) => (compxWork(k, [a, b, c, d]), k.steps))(calc(FOP)), st("expand", "expand", SIMP, [a, c, d, b], pl([a * c, a * d + b]))], answer: pl([a * c, a * d + b]) }),
    // independent: compare with f(g(x)) worked out numerically at three points
    validate: ([a, b, c, d], v) => [-1.4, 0.8, 2.7].every((x) => close(at(v, x), a * (c * x + d) + b)),
    bugs: ([a, b, c, d]) => {
      const own = [
        B("order", "conceptual", FOP, "g(f(x)) was found; (f ∘ g)(x) = f(g(x)) puts g(x) into f.", pl([a * c, c * b + d])),
        B("constants-added", "procedural", SIMP, `Only the x term was multiplied by ${N(a)}; the whole of g(x), including ${N(d)}, is multiplied.`, d !== 0 ? pl([a * c, b + d]) : null),
        B("product", "conceptual", FOP, "f(x) and g(x) were multiplied; composition substitutes one into the other.", pl(mulP([a, b], [c, d]))),
      ].filter((x) => x.predict !== null);
      // arith-ops@2: the sign rule slipped in a × c and a × d (no probe: integer multiplication is not a graph support here)
      return [...own, ...slipBug((k) => compxWork(k, [a, b, c, d]), pl([a * c, a * d + b]), own, "sign", { type: "exact", probe: false })];
    },
    distractors: ([a, b, c, d]) => [pl([a + c, b + d]), pl([a * c, a * d - b]), pl([a * c, b * d])],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "substitute": ["In f(g(x)) every x in f is replaced by the whole of g(x)."], "expand": ["Multiplying out and collecting like terms gives the simplest form."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "substitute" ? `Replace x in f by g(x) = ${s.inputs[0]}: ${s.value}` : `Multiply out and simplify: ${s.value}`),
    domain: [[-5, 5], [-6, 6], [-5, 5], [-6, 6]],
    cap: 400,
    difficulty: ([a, b, c, d]) => (a > 0 && c > 0 && b >= 0 && d >= 0 ? 1 : a > 0 && c > 0 ? 2 : 3),
    teach: {
      idea: "f(g(x)) means: wherever f has x, put the whole of g(x) in its place.",
      method: "Write f with a bracket in place of x, put g(x) inside the bracket, multiply out and collect terms.",
      alternatives: [
        { id: "check-number", title: "Check with a number", kind: "conceptual", text: ["Pick x = 1: work out g(1), then f of that.", "Your simplified answer at x = 1 must give the same number."] },
      ],
    },
    limits: "Two linear functions; compositions with quadratics and inverse functions are other families.",
  },
  // ============================================================ pairs of linear equations
  {
    id: "alsys",
    contract: { kind: "typed", typed: ([a1, b1, a2, b2, x, y]) => laObject("system", "solve", { a: [[a1, b1], [a2, b2]], b: [a1 * x + b1 * y, a2 * x + b2 * y] }) },
    arity: 6,
    title: "Solving a pair of linear equations",
    competency: SYS,
    type: "tuple",
    mc: true,
    // [a1, b1, a2, b2, x, y]
    parse: none,
    reject: (p) => {
      if (!inR(p, [[1, 5], [-4, 4], [1, 5], [-4, 4], [-5, 5], [-5, 5]])) return "Two equations with small whole coefficients and a whole-number solution from −5 to 5.";
      const [a1, b1, a2, b2] = p;
      return b1 === 0 || b2 === 0 || a1 * b2 - a2 * b1 === 0 ? "Both equations must contain y and the lines must cross." : null;
    },
    prompt: ([a1, b1, a2, b2, x, y]) => `Solve the pair of equations ${eq2(a1, b1, a1 * x + b1 * y)} and ${eq2(a2, b2, a2 * x + b2 * y)}. Give the solution as (x, y).`,
    solve: (p) => {
      const [a1, b1, a2, b2, x, y] = p;
      const c1 = a1 * x + b1 * y;
      const c2 = a2 * x + b2 * y;
      // arith-ops@1: every product, difference and division of the elimination is its own step, beside the method steps
      const c = calc(SYS);
      sysWork(c, p);
      const op = (ids: string[]) => c.steps.filter((s) => ids.includes(s.id));
      return {
        steps: [
          ...op(["y1-scaled", "c1-scaled", "y2-scaled", "c2-scaled"]),
          st("scale", "scale-equations", LIN, [a2, a1], `${eq2(a1 * a2, b1 * a2, c1 * a2)} and ${eq2(a1 * a2, b2 * a1, c2 * a1)}`),
          ...op(["y-coefficient", "right-side", "y-value"]),
          st("eliminate", "eliminate", SYS, [b1 * a2 - b2 * a1, c1 * a2 - c2 * a1], y),
          ...op(["y-term", "x-term", "x-value"]),
          st("back", "substitute", LIN, [a1, b1, c1, y], x),
        ],
        answer: tup(x, y),
      };
    },
    // independent: substitute the pair into both equations
    validate: ([a1, b1, a2, b2, x, y], v) => {
      const t = nums(v);
      return !!t && t.length === 2 && close(a1 * t[0] + b1 * t[1], a1 * x + b1 * y) && close(a2 * t[0] + b2 * t[1], a2 * x + b2 * y);
    },
    bugs: ([a1, b1, a2, b2, x, y]) => {
      const c1 = a1 * x + b1 * y;
      const c2 = a2 * x + b2 * y;
      const den = a2 * b1 + a1 * b2;
      const yy = den !== 0 ? (a2 * c1 + a1 * c2) / den : null;
      const own = [
        B("swapped", "procedural", SYS, "The values were written in the wrong order; the pair is (x, y): x first.", x !== y ? tup(y, x) : null),
        B("added-to-eliminate", "procedural", SYS, "After making the x coefficients equal, the two equations were added and the x terms were then crossed out as if they had cancelled; x terms with the same sign cancel only when the equations are subtracted.", yy !== null && yy !== y && Number.isInteger(yy) && Number.isInteger((c1 - b1 * yy) / a1) ? tup((c1 - b1 * yy) / a1, yy) : null),
      ].filter((b) => b.predict !== null);
      // arith-ops@1: the sign rule and taking away a negative, slipped at every operation of the elimination
      const work = (c: Calc) => ((r) => (r ? tup(r.x, r.y) : null))(sysWork(c, [a1, b1, a2, b2, x, y]));
      // no probe here: a probe would make integer arithmetic a graph support of simultaneous equations, which the steps' own
      // uses tags already cover (a support would lengthen every recovery through linear systems)
      const sign = slipBug(work, tup(x, y), own, "sign", { type: "tuple", probe: false });
      return [...own, ...sign, ...slipBug(work, tup(x, y), own, "subneg", { type: "tuple", also: sign, probe: false })];
    },
    distractors: ([, , , , x, y]) => [tup(x + 1, y), tup(x, y + 1), tup(x - 1, y + 2), tup(-x, y)],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "scale": ["Multiplying an equation by a number keeps it true, and making one letter's coefficients match lets us remove it."], "eliminate": ["Adding or taking away the equations removes one letter, leaving one equation with one unknown."], "back": ["Putting the value found into an equation gives the other unknown."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "scale" ? `Make the x coefficients equal: ${s.value}` : s.id === "eliminate" ? `Subtract: ${N(Number(s.inputs[0]))}y = ${N(Number(s.inputs[1]))}, so y = ${N(Number(s.value))}` : `Put y = ${N(Number(s.inputs[3]))} into the first equation: x = ${N(Number(s.value))}`),
    domain: [[1, 5], [-4, 4], [1, 5], [-4, 4], [-5, 5], [-5, 5]],
    cap: 500,
    difficulty: ([a1, b1, a2, b2, x, y]) => ((a1 === 1 || a2 === 1 || Math.abs(b1) === 1 || Math.abs(b2) === 1) && x >= 0 && y >= 0 ? 1 : x >= 0 || y >= 0 ? 2 : 3),
    teach: {
      idea: "The solution is the one pair (x, y) that makes both equations true: the point where the two lines cross.",
      method: "Elimination: multiply the equations so x has the same coefficient in both, subtract to remove x, solve for y, then substitute back to find x. Check in both equations.",
      alternatives: [
        { id: "substitution", title: "Substitution", kind: "procedural", text: ["Make x (or y) the subject of the simpler equation.", "Put that expression into the other equation, solve it, then substitute back."] },
      ],
    },
    limits: "Whole-number solutions from −5 to 5; fractional solutions and equations reducible to linear form are not here.",
  },
  {
    id: "alsysw",
    contract: { kind: "typed", typed: ([a1, b1, a2, b2, x, j]) => laObject("system", "solve", { a: [[a1, b1], [a2, b2]], b: [a1 * x + b1 * 5 * j, a2 * x + b2 * 5 * j] }) },
    arity: 6,
    title: "A pair of linear equations from a shopping problem",
    competency: SYS,
    type: "tuple",
    mc: true,
    // [a1, b1, a2, b2, x, j]: a pens and b notebooks; pen ₹x, notebook ₹5j
    parse: none,
    reject: (p) => (!inR(p, [[1, 4], [1, 4], [1, 4], [1, 4], [3, 15], [2, 8]]) || p[0] * p[3] - p[2] * p[1] === 0 ? "Two different purchases of up to 4 of each item, pens ₹3–15 and notebooks ₹10–40 (in fives)." : null),
    prompt: ([a1, b1, a2, b2, x, j]) => `${nm(a1 + x)} buys ${a1} ${a1 === 1 ? "pen" : "pens"} and ${b1} ${b1 === 1 ? "notebook" : "notebooks"} for ₹${a1 * x + b1 * 5 * j}. ${nm(a1 + x + 3)} buys ${a2} ${a2 === 1 ? "pen" : "pens"} and ${b2} ${b2 === 1 ? "notebook" : "notebooks"} of the same kinds for ₹${a2 * x + b2 * 5 * j}. Find the price of one pen and of one notebook, in rupees. Give (pen, notebook).`,
    solve: ([a1, b1, a2, b2, x, j]) => {
      const y = 5 * j;
      // arith-ops@2: the elimination one product, difference and division at a time (as alsys), beside the method steps
      const c = calc(SYS);
      sysWork(c, [a1, b1, a2, b2, x, y]);
      const op = (ids: string[]) => c.steps.filter((s) => ids.includes(s.id));
      return {
        steps: [
          st("model", "write", SYS, [a1, b1, a2, b2], `${eq2(a1, b1, a1 * x + b1 * y)} and ${eq2(a2, b2, a2 * x + b2 * y)}`),
          ...op(["y1-scaled", "c1-scaled", "y2-scaled", "c2-scaled", "y-coefficient", "right-side", "y-value"]),
          st("eliminate", "eliminate", SYS, [a2 * b1 - a1 * b2, a2 * (a1 * x + b1 * y) - a1 * (a2 * x + b2 * y)], y),
          ...op(["y-term", "x-term", "x-value"]),
          st("back", "substitute", LIN, [a1, b1, a1 * x + b1 * y, y], x),
        ],
        answer: tup(x, y),
      };
    },
    // independent: the two purchases must cost what the problem says at these prices
    validate: ([a1, b1, a2, b2, x, j], v) => {
      const t = nums(v);
      return !!t && t.length === 2 && close(a1 * t[0] + b1 * t[1], a1 * x + b1 * 5 * j) && close(a2 * t[0] + b2 * t[1], a2 * x + b2 * 5 * j);
    },
    bugs: ([a1, b1, a2, b2, x, j]) => {
      const y = 5 * j;
      const c1 = a1 * x + b1 * y;
      const c2 = a2 * x + b2 * y;
      const den = a2 * b1 + a1 * b2;
      const yy = (a2 * c1 + a1 * c2) / den;
      return [
        B("swapped", "procedural", SYS, "The prices were given in the wrong order; the question asks for (pen, notebook).", x !== y ? tup(y, x) : null),
        B("added-to-eliminate", "procedural", SYS, "After making the pen numbers equal, the two equations were added and the pen terms were then crossed out as if they had cancelled; equal pen terms cancel only when the equations are subtracted.", yy !== y && Number.isInteger(yy) && yy > 0 && (c1 - b1 * yy) / a1 > 0 && Number.isInteger((c1 - b1 * yy) / a1) ? tup((c1 - b1 * yy) / a1, yy) : null),
      ].filter((b) => b.predict !== null);
    },
    distractors: ([, , , , x, j]) => [tup(x + 1, 5 * j - 1), tup(x, 5 * j + 5), tup(x - 1, 5 * j)],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "model": ["Letting letters stand for the unknown prices turns each sentence into an equation."], "eliminate": ["Taking one equation from the other removes one letter, leaving one equation with one unknown."], "back": ["Putting the value found into an equation gives the other unknown."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "model" ? `With x = price of a pen and y = price of a notebook: ${s.value}` : s.id === "eliminate" ? `Remove x: ${N(Number(s.inputs[0]))}y = ${N(Number(s.inputs[1]))}, so y = ${s.value}` : `Then x = ${s.value}`),
    domain: [[1, 4], [1, 4], [1, 4], [1, 4], [3, 15], [2, 8]],
    cap: 300,
    difficulty: ([a1, b1, a2, b2]) => (a1 === a2 || b1 === b2 ? 1 : a1 === 1 || a2 === 1 ? 2 : 3),
    word: ([a1, b1, a2, b2, x, j]) => `At a fruit stall, ${a1} ${a1 === 1 ? "banana" : "bananas"} and ${b1} ${b1 === 1 ? "guava" : "guavas"} cost ₹${a1 * x + b1 * 5 * j}, and ${a2} ${a2 === 1 ? "banana" : "bananas"} and ${b2} ${b2 === 1 ? "guava" : "guavas"} cost ₹${a2 * x + b2 * 5 * j}. Find the price of one banana and of one guava, in rupees. Give (banana, guava).`,
    teach: {
      idea: "Each purchase gives one equation in the two unknown prices; together they fix both prices.",
      method: "Let x and y be the two prices, write one equation per purchase, solve by elimination or substitution, and check that both totals come out right.",
      alternatives: [
        { id: "compare", title: "Compare the two baskets", kind: "conceptual", text: ["Scale the baskets so both have the same number of pens.", "The difference in cost is then caused only by the difference in notebooks."] },
      ],
    },
    limits: "Shopping-style problems with whole-rupee prices; age, digit and speed problems are not here.",
  },
  {
    id: "alcons",
    arity: 6,
    title: "How many solutions a pair of equations has",
    competency: SYS,
    type: "choice",
    // [a1, b1, c1, k, kind, d]: second equation k(a1, b1, c1) changed: kind 0 b2 += d (one solution), kind 1 c2 += d
    // (parallel), kind 2 unchanged (same line, d = 1 only)
    parse: none,
    reject: (p) => (!inR(p, [[1, 5], [-5, 5], [1, 9], [2, 4], [0, 2], [-1, 1]]) || p[1] === 0 || p[5] === 0 || (p[4] === 2 && p[5] !== 1) || (p[4] === 0 && p[3] * p[1] + p[5] === 0) ? "a₁x + b₁y = c₁ with small whole coefficients and a second equation built from it." : null),
    prompt: (p) => {
      const [a2, b2, c2] = second(p);
      return `How many solutions does this pair of equations have? ${eq2(p[0], p[1], p[2])} and ${eq2(a2, b2, c2)}.`;
    },
    choices: () => ["Exactly one solution", "No solution", "Infinitely many solutions"],
    solve: (p) => {
      const [a2, b2, c2] = second(p);
      return { steps: [st("ratios", "compare", SYS, [`${p[0]}/${a2}`, `${p[1]}/${b2}`, `${p[2]}/${c2}`], p[4])], answer: p[4] };
    },
    // independent: the determinant decides whether the lines cross; if not, test whether a point of line 1 is on line 2
    validate: (p, v) => {
      const [a1, b1, c1] = p;
      const [a2, b2, c2] = second(p);
      if (a1 * b2 - a2 * b1 !== 0) return v === 0;
      return v === (close(b2 * (c1 / b1), c2) ? 2 : 1);
    },
    bugs: ([, , , , kind]) =>
      [
        B("x-ratio-only", "conceptual", SYS, "Only a₁/a₂ was compared; the lines are parallel or the same only when b₁/b₂ is in the same ratio too.", kind === 0 ? 1 : null),
        B("equal-ratios-same-line", "conceptual", SYS, "a₁/a₂ = b₁/b₂ was taken to mean the same line; the lines coincide only when c₁/c₂ is also in that ratio, otherwise they are parallel.", kind === 1 ? 2 : null),
        B("equal-ratios-parallel", "conceptual", SYS, "Equal ratios a₁/a₂ = b₁/b₂ were taken to mean parallel lines; when c₁/c₂ is equal as well, the two equations describe the same line.", kind === 2 ? 1 : null),
      ].filter((b) => b.predict !== null),
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "ratios": ["Comparing the ratios of the coefficients tells how two lines meet: different slopes cross once; equal slopes are parallel or the same line."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => `Compare a₁/a₂ = ${s.inputs[0]}, b₁/b₂ = ${s.inputs[1]} and c₁/c₂ = ${s.inputs[2]}: ${["the first two differ, so the lines cross once", "the first two are equal but the third is not: parallel lines, no solution", "all three are equal: the same line, infinitely many solutions"][Number(s.value)]}`,
    domain: [[1, 5], [-5, 5], [1, 9], [2, 4], [0, 2], [-1, 1]],
    cap: 360,
    // one solution needs only a₁/a₂ ≠ b₁/b₂; the other two cases also need the third ratio compared
    difficulty: ([, b1, , , kind]) => (kind === 0 ? 1 : b1 < 0 ? 3 : 2),
    teach: {
      idea: "Two lines either cross once, are parallel (never meet) or are the same line. The ratios of the coefficients tell which.",
      method: "If a₁/a₂ ≠ b₁/b₂: exactly one solution. If a₁/a₂ = b₁/b₂ ≠ c₁/c₂: no solution. If all three ratios are equal: infinitely many.",
      alternatives: [
        { id: "slopes", title: "Compare the slopes", kind: "conceptual", text: ["Write each equation as y = mx + c.", "Different slopes: the lines cross once. Same slope, different c: parallel. Same slope and same c: the same line."] },
      ],
    },
    limits: "The second equation is built from the first (a multiple, with one coefficient changed or not), so the three cases appear in balance; finding a parameter for a given case is not here.",
  },
  {
    id: "al3sys",
    contract: { kind: "typed", typed: ([k, x, y, z]) => laObject("system", "solve", { a: M3[k], b: M3[k].map((r) => r[0] * x + r[1] * y + r[2] * z) }) },
    arity: 4,
    title: "Solving three linear equations in three variables",
    competency: SYS3,
    type: "tuple",
    mc: true,
    // [k, x, y, z]: coefficient rows M3[k], solution (x, y, z)
    parse: none,
    reject: (p) => (!inR(p, [[0, M3.length - 1], [-4, 4], [-4, 4], [-4, 4]]) || det3(M3[p[0]]) === 0 ? "One of the fixed coefficient patterns with a whole-number solution from −4 to 4." : null),
    prompt: ([k, x, y, z]) => `Solve the system: ${M3[k].map((r) => eq3(r, r[0] * x + r[1] * y + r[2] * z)).join("; ")}. Give the solution as (x, y, z).`,
    solve: ([k, x, y, z]) => {
      const { r, rows } = threeVariableWork(M3[k].map((coefficients) => [coefficients, coefficients[0] * x + coefficients[1] * y + coefficients[2] * z]));
      const solution = [0, 0, 0];
      for (let i = 2; i >= 0; i--) {
        const [a, b, c, rhs] = rows[i];
        const coefficients = [a, b, c];
        let rest = rhs;
        for (let j = i + 1; j < 3; j++) if (coefficients[j] !== 0) {
          const term = r.mul(`substitute-${i + 1}-term-${j + 1}`, coefficients[j], solution[j]);
          rest = r.sub(`isolate-${i + 1}-term-${j + 1}`, rest, term);
        }
        solution[i] = r.div(`variable-${i + 1}`, rest, coefficients[i]);
      }
      const answer = tup(...solution);
      return { steps: [...r.steps, st("back", "read", SYS3, solution, answer)], answer };
    },
    // independent: substitute into all three equations
    validate: ([k, x, y, z], v) => {
      const t = nums(v);
      return !!t && t.length === 3 && M3[k].every((r) => close(r[0] * t[0] + r[1] * t[1] + r[2] * t[2], r[0] * x + r[1] * y + r[2] * z));
    },
    bugs: ([, x, y, z]) =>
      [
        B("order", "procedural", SYS3, "The values were written in a different order; give them as (x, y, z).", x !== z ? tup(z, y, x) : x !== y ? tup(y, x, z) : null),
        B("one-sign", "procedural", INTADD, "A sign was lost while eliminating, so one value has the wrong sign; check each value in all three equations.", y !== 0 ? tup(x, -y, z) : z !== 0 ? tup(x, y, -z) : null),
      ].filter((b) => b.predict !== null),
    distractors: ([, x, y, z]) => [tup(x + 1, y, z), tup(x, y + 1, z - 1), tup(-x, y, z)],
    variants: () => [],
    stepWhy: (s) => s.id === "back" ? ["Read the three values in the requested order, first x, then y, then z."] : whyThreeVariableStep(s),
    explain: (s) => s.id === "back" ? `The solution in order (x, y, z) is ${s.value}` : explainThreeVariableStep(s),
    domain: [[0, 7], [-4, 4], [-4, 4], [-4, 4]],
    cap: 300,
    difficulty: ([k, x, y, z]) => (k === 6 || k === 0 ? 1 : [x, y, z].some((v) => v < 0) ? 3 : 2),
    teach: {
      idea: "Each equation removes one degree of freedom; three independent equations fix x, y and z. Eliminating one variable turns the problem into a pair of equations.",
      method: "Pick a variable, eliminate it from two different pairs of equations, solve the resulting pair, then substitute back to find the third value. Check in all three.",
      alternatives: [
        { id: "substitute", title: "Substitute from the simplest equation", kind: "procedural", text: ["Make one variable the subject of the equation with coefficient 1.", "Put it into the other two equations and solve that pair."] },
      ],
    },
    word: ([k, x, y, z]) => `In a quiz, a team scores x points for each question in round 1, y for each in round 2 and z for each in round 3 (a negative score is a penalty). Three teams' results give these totals: ${M3[k].map((r) => eq3(r, r[0] * x + r[1] * y + r[2] * z)).join("; ")}. Find the points per question in each round, as (x, y, z).`,
    limits: "Eight fixed coefficient patterns with unique whole-number solutions; systems with no or infinitely many solutions are the next family, and matrix methods are not here.",
  },
  // ============================================================ square roots of polynomials
  {
    id: "alpsq",
    arity: 3,
    title: "The square root of a perfect-square polynomial",
    competency: PSQ,
    type: "exact",
    mc: true,
    // [a, b, c]: (ax² + bx + c)²
    parse: none,
    reject: (p) => (!inR(p, [[1, 4], [-6, 6], [-6, 6]]) || p[1] === 0 || p[2] === 0 ? "(ax² + bx + c)² with a 1–4 and b, c from −6 to 6 (not 0)." : null),
    prompt: ([a, b, c]) => `Find the square root of ${pl(mulP([a, b, c], [a, b, c]))}. Write it with a positive coefficient of x².`,
    solve: ([a, b, c]) => ({
      // arith-ops@2: twice each term, and each division, are their own steps (the method's steps write the new term)
      steps: ((k) => (psqWork(k, [a, b, c]), [
        st("first", "evaluate", SQRT, [a * a], pl([a, 0, 0])),
        ...k.steps.filter((x) => x.id === "twice-first" || x.id === "x-coefficient"),
        st("second", "write-term", PSQ, [2 * a * b, 2 * a], pl([b, 0])),
        ...k.steps.filter((x) => x.id === "twice-x" || x.id === "number-term"),
        st("third", "write-term", PSQ, [2 * b * c, 2 * b], N(c)),
        // shown-arithmetic@2: the x² coefficient checks the number term: taking (x term)² from it leaves twice the first × the last
        ...((sq) => [sq, st("left-over", "subtract", PSQ, [b * b + 2 * a * c, b * b], 2 * a * c), st("twice-first-last", "multiply", PSQ, [2 * a, c], 2 * a * c)])(st("x-squared", "multiply", PSQ, [b, b], b * b)),
        st("check", "check-polynomial-square", IDN, [pl([a, b, c])], pl(mulP([a, b, c], [a, b, c]))),
      ]))(calc(PSQ)),
      answer: pl([a, b, c]),
    }),
    // independent: the answer squared must equal the polynomial at five points, and be positive for large x
    validate: ([a, b, c], v) => [-2.1, -0.6, 0.5, 1.4, 2.8].every((x) => close(at(v, x) ** 2, horner(mulP([a, b, c], [a, b, c]), x))) && at(v, 1000) > 0,
    // arith-ops@2: no sign-rule explanation here: a slip in either division predicts exactly what all-positive does
    bugs: ([a, b, c]) => [
      B("all-positive", "procedural", PSQ, "Every term was given a plus sign; the signs must make the cross terms (like 2bc x) come out with their signs when you square back.", b < 0 || c < 0 ? pl([a, Math.abs(b), Math.abs(c)]) : null),
      B("not-halved", "procedural", PSQ, `The x³ term was divided by ${a} only; it is 2 × (${pl([a, 0, 0])}) × (the next term), so divide by ${2 * a}.`, pl([a, 2 * b, c])),
      B("constant-sign", "procedural", PSQ, `√(${c * c}) = ${Math.abs(c)}, but the sign must match the x term: (${pl([a, b, -c])})² has the wrong x term.`, pl([a, b, -c])),
    ].filter((x) => x.predict !== null),
    distractors: ([a, b, c]) => [pl([a, b, c + 1]), pl([a, -b, c]), pl([a, b + 1, c])],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "first": ["The square root's first term squared must give the first term of the polynomial."], "second": ["Each new term of the root comes from dividing the next leftover term by twice the first term, as in long division for square roots."], "third": ["Each new term of the root comes from dividing the next leftover term by twice the first term, as in long division for square roots."], "check": ["Squaring the root back checks that it gives the polynomial."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "first" ? `Take the square root of the leading term: √(${s.inputs[0]}x⁴) = ${s.value}` : s.id === "check" ? `Check: (${s.inputs[0]})² = ${s.value}` : `${N(Number(s.inputs[0]))} ÷ ${N(Number(s.inputs[1]))} gives the next term ${s.value}`),
    domain: [[1, 4], [-6, 6], [-6, 6]],
    cap: 300,
    difficulty: ([a, b, c]) => (a === 1 && b > 0 && c > 0 ? 1 : a === 1 || (b > 0 && c > 0) ? 2 : 3),
    teach: {
      idea: "(ax² + bx + c)² = a²x⁴ + 2abx³ + (b² + 2ac)x² + 2bcx + c², so the terms of the root can be read off one at a time.",
      method: "Take the square root of the first term; divide the x³ term by twice that to get the x term; find the constant from the x term (divide by twice the x term). Square your answer to check.",
      alternatives: [
        { id: "long-division", title: "The long-division method", kind: "procedural", text: ["As for numbers: the first term of the root squared is taken away, the root so far is doubled as the next divisor.", "Bring down two terms at a time; when nothing is left, the polynomial is a perfect square."] },
      ],
    },
    word: ([a, b, c]) => `A square courtyard has an area of ${pl(mulP([a, b, c], [a, b, c]))} square metres, where x is a length in metres large enough for the side to be positive. Find the length of one side of the courtyard, as a polynomial in x with a positive coefficient of x².`,
    limits: "Squares of quadratics with whole coefficients; the root is given with a positive leading coefficient (its negative is also a square root).",
  },
  // ============================================================ zeros and coefficients
  {
    id: "alsym",
    arity: 4,
    title: "A symmetric expression in the zeros of a quadratic",
    competency: ZER,
    type: "fraction",
    mc: true,
    // [a, b, c, kind]: zeros α, β of ax² + bx + c; kind 0 α² + β², 1 1/α + 1/β, 2 α/β + β/α
    parse: none,
    reject: (p) => (!inR(p, [[1, 4], [-9, 9], [-9, 9], [0, 2]]) || p[1] === 0 || p[2] === 0 || p[1] * p[1] - 4 * p[0] * p[2] <= 0 ? "ax² + bx + c with two different real zeros, a 1–4, b and c from −9 to 9 (not 0)." : null),
    prompt: ([a, b, c, kind]) => `α and β are the zeros of p(x) = ${pl([a, b, c])}. Without finding α and β, find the value of ${["α² + β²", "1/α + 1/β", "α/β + β/α"][kind]}. (A fraction is fine.)`,
    solve: ([a, b, c, kind]) => {
      const S = -b / a;
      const P = c / a;
      const v = kind === 0 ? S * S - 2 * P : kind === 1 ? S / P : (S * S - 2 * P) / P;
      return {
        // arith-ops@1: the divisions, the square, 2αβ and the subtraction (taking away a negative product) are steps too
        steps: ((k) => {
          const sv = k.div("sum-value", -b, a), pv = k.div("product-value", c, a);
          const sq = () => k.sub("squares-sum", k.mul("sum-squared", sv, sv), k.mul("twice-product", 2, pv));
          if (kind === 0) sq(); else if (kind === 1) k.div("ratio", sv, pv); else k.div("ratio", sq(), pv);
          return [k.steps[0], st("sum", "evaluate", ZER, [b, a], S), k.steps[1], st("product", "evaluate", ZER, [c, a], P), ...k.steps.slice(2).map(step => kind === 0 && step.id === "twice-product" ? { ...step, ifSignLost: Q(S * S - Math.abs(2 * P)) } : step), st("combine", "evaluate", ZER, [kind, S, P], v)];
        })(calc(ZER)),
        answer: v,
      };
    },
    // independent: find the zeros themselves (quadratic formula) and evaluate the expression directly
    validate: ([a, b, c, kind], v) => {
      const r = Math.sqrt(b * b - 4 * a * c);
      const al = (-b + r) / (2 * a);
      const be = (-b - r) / (2 * a);
      const want = kind === 0 ? al * al + be * be : kind === 1 ? 1 / al + 1 / be : al / be + be / al;
      return typeof v === "number" && Math.abs(v - want) < 1e-9 * Math.max(1, Math.abs(want));
    },
    bugs: ([a, b, c, kind]) => {
      const S = -b / a;
      const P = c / a;
      return kind === 0
        ? [B("forgot-2ab", "procedural", IDN, "α² + β² was taken as (α + β)²; (α + β)² = α² + 2αβ + β², so subtract 2αβ.", S * S), B("plus-2ab", "procedural", IDN, "2αβ was added; α² + β² = (α + β)² − 2αβ.", S * S + 2 * P)]
        : kind === 1
          ? [B("sum-sign", "recall", ZER, "The sum of the zeros was taken as b/a; it is −b/a.", -S / P), B("flipped", "procedural", ZER, "1/α + 1/β = (α + β)/(αβ); the fraction was turned upside down.", P / S)]
          : [B("forgot-2ab", "procedural", IDN, "α² + β² was taken as (α + β)²; subtract 2αβ first.", (S * S) / P), B("plus-2ab", "procedural", IDN, "2αβ was added instead of subtracted in α² + β².", (S * S + 2 * P) / P)];
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "sum": ["For ax² + bx + c the roots add to −b/a, so we know their sum without finding them."], "product": ["For ax² + bx + c the roots multiply to c/a."], "combine": ["The expression is written using only the sum and the product, which we know."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "sum" ? `α + β = −b/a = ${Q(Number(s.value))}` : s.id === "product" ? `αβ = c/a = ${Q(Number(s.value))}` : `${["α² + β² = (α + β)² − 2αβ", "1/α + 1/β = (α + β)/(αβ)", "α/β + β/α = (α² + β²)/(αβ)"][Number(s.inputs[0])]} = ${Q(Number(s.value))}`),
    domain: [[1, 4], [-9, 9], [-9, 9], [0, 2]],
    cap: 450,
    difficulty: ([a, , , kind]) => (a === 1 && kind === 0 ? 1 : kind === 2 ? 3 : 2),
    teach: {
      idea: "For ax² + bx + c, the zeros satisfy α + β = −b/a and αβ = c/a. Any expression that stays the same when α and β swap can be written using only these two.",
      method: "Write the expression in terms of α + β and αβ (for example α² + β² = (α + β)² − 2αβ), then substitute.",
      alternatives: [
        { id: "check", title: "Check with easy zeros", kind: "conceptual", text: ["Try a polynomial whose zeros you know, such as x² − 5x + 6 with zeros 2 and 3.", "Work the expression out directly and with the formula: both must agree."] },
      ],
    },
    word: ([a, b, c, kind]) => {
      const pos = -b / a > 0 && c / a > 0;
      return pos
        ? [`The length and the breadth (in metres) of a rectangular hall are the two zeros of ${pl([a, b, c])}. Without finding them, find the square of the length of the hall's diagonal (α² + β²). (A fraction is fine.)`, `Two taps fill a tank on their own in α and β hours, where α and β are the zeros of ${pl([a, b, c])}. Together they fill 1/α + 1/β of the tank in one hour. Without finding α and β, find this fraction. (A fraction is fine.)`, `The two sides (in metres) of a rectangular photo frame are the zeros α and β of ${pl([a, b, c])}. A designer needs α/β + β/α (the two side ratios added). Without finding α and β, find it. (A fraction is fine.)`][kind]
        : `In a science experiment, the two temperatures α and β (in °C) at which a reading becomes zero are the zeros of ${pl([a, b, c])}. Without finding α and β, find ${["α² + β²", "1/α + 1/β", "α/β + β/α"][kind]}. (A fraction is fine.)`;
    },
    limits: "Quadratics with two different real zeros; three symmetric expressions (α² + β², 1/α + 1/β, α/β + β/α).",
  },
  {
    id: "alform",
    arity: 3,
    title: "A quadratic polynomial from its zeros",
    competency: ZER,
    type: "exact",
    mc: true,
    // [kind, u, v]: kind 0 zeros u ± √v; kind 1 sum u, product v
    parse: none,
    reject: (p) => {
      if (!inR(p, [[0, 1], [-6, 6], [-12, 15]])) return "Zeros u ± √v (v 2–15, not a square), or a whole-number sum and product.";
      const [kind, u, v] = p;
      return kind === 0 ? (v < 2 || isSq(v) ? "v must be 2 to 15 and not a perfect square." : null) : u === 0 || v > 12 ? "A non-zero sum and a product from −12 to 12." : null;
    },
    prompt: ([kind, u, v]) => (kind === 0 ? `Write the quadratic polynomial of the form x² + bx + c whose zeros are ${u === 0 ? `√${v} and −√${v}` : `${N(u)} + √${v} and ${N(u)} − √${v}`}.` : `Write the quadratic polynomial of the form x² + bx + c whose zeros have sum ${N(u)} and product ${N(v)}.`),
    solve: ([kind, u, v]) => {
      const S = kind === 0 ? 2 * u : u;
      const P = kind === 0 ? u * u - v : v;
      // exposed@4: the sum and the product of u + √v and u − √v worked as steps (2 × u; u × u, then − v), and the x coefficient
      // as the sum with its sign changed, (−1) × sum; the method's steps no longer carry the question's parameters as numbers
      const c = calc(ZER);
      if (kind === 0) { c.mul("two-u", 2, u); c.sub("u2-minus-v", c.mul("u-squared", u, u), v); }
      if (S !== 0) c.mul("b-coefficient", -1, S);
      const late = new Set(["b-coefficient"]);
      return { steps: [...c.steps.filter((x) => !late.has(x.id)), st("sum", "sum-of-zeros", SURD, [], S), st("product", "product-of-zeros", kind === 0 ? IDN : ZER, [], P), ...c.steps.filter((x) => late.has(x.id)), st("form", "write", ZER, [S, P], pl([1, -S, P]))], answer: pl([1, -S, P]) };
    },
    // independent: kind 0: the answer must vanish at both zeros and equal (x − r₁)(x − r₂); kind 1: find its zeros
    // (real or complex) and add and multiply them
    validate: ([kind, u, v], ans) => {
      if (kind === 0) {
        const r1 = u + Math.sqrt(v);
        const r2 = u - Math.sqrt(v);
        return [r1, r2, 0.3, 1.7, -2.2].every((x) => Math.abs(at(ans, x) - (x - r1) * (x - r2)) < 1e-9 * Math.max(1, Math.abs(x * x)));
      }
      const c0 = at(ans, 0);
      const c1 = (at(ans, 1) - at(ans, -1)) / 2;
      const c2 = (at(ans, 1) + at(ans, -1)) / 2 - c0;
      if (!close(c2, 1) || !close(at(ans, 2), 4 + 2 * c1 + c0) || !close(at(ans, 3.5), 12.25 + 3.5 * c1 + c0)) return false;
      const D = c1 * c1 - 4 * c0;
      const [sum, prod] = D >= 0 ? [(-c1 + Math.sqrt(D)) / 2 + (-c1 - Math.sqrt(D)) / 2, ((-c1 + Math.sqrt(D)) / 2) * ((-c1 - Math.sqrt(D)) / 2)] : [2 * (-c1 / 2), (c1 / 2) ** 2 + -D / 4];
      return close(sum, u) && close(prod, v);
    },
    bugs: ([kind, u, v]) =>
      kind === 0
        ? [
            B("sum-sign", "recall", ZER, "The x term was given the sign of the sum; x² − (sum)x + (product): the sum is subtracted.", u !== 0 ? pl([1, 2 * u, u * u - v]) : null),
            B("product-plus", "procedural", IDN, `(${N(u)} + √${v})(${N(u)} − √${v}) = ${u * u} − ${v}: the product of a sum and a difference is a difference of squares.`, pl([1, -2 * u, u * u + v])),
          ].filter((x) => x.predict !== null)
        : [
            B("sum-sign", "recall", ZER, "The x term was given the sign of the sum; x² − (sum)x + (product): the sum is subtracted.", pl([1, u, v])),
            B("swapped", "recall", ZER, "The sum and product were put in each other's places; the x coefficient comes from the sum and the constant is the product.", u !== v ? pl([1, -v, u]) : null),
          ].filter((x) => x.predict !== null),
    distractors: ([kind, u, v]) => (kind === 0 ? [pl([1, -u, u * u - v]), pl([1, -2 * u, v]), pl([1, -2 * u, u * u - v + 1])] : [pl([1, -u, -v]), pl([1, -u, v + 1]), pl([1, u, -v])]),
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "sum": ["A quadratic with x² first is x² − (sum of zeros)x + (product of zeros), so we need the sum."], "product": ["We also need the product of the zeros."], "form": ["Putting the sum and product into the pattern gives the quadratic."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "sum" ? `Sum of the zeros: ${N(Number(s.value))}` : s.id === "product" ? `Product of the zeros: ${N(Number(s.value))}` : `x² − (sum)x + (product) = ${s.value}`),
    domain: [[0, 1], [-6, 6], [-12, 15]],
    difficulty: ([kind, u]) => (kind === 1 && u > 0 ? 1 : kind === 1 || u === 0 ? 2 : 3),
    teach: {
      idea: "A quadratic with zeros α and β is (x − α)(x − β) = x² − (α + β)x + αβ.",
      method: "Find the sum and the product of the zeros (for m + √n and m − √n: sum 2m, product m² − n), then write x² − (sum)x + (product).",
      alternatives: [
        { id: "brackets", title: "Multiply the brackets", kind: "procedural", text: ["Write (x − α)(x − β) with the zeros in place.", "Multiply out; with surd zeros, group as ((x − m) − √n)((x − m) + √n) = (x − m)² − n."] },
      ],
    },
    limits: "Monic quadratics: zeros m ± √n with whole m and non-square n up to 15, or a whole-number sum and product.",
  },
  // ============================================================ quadratics with graphs and tables
  {
    id: "alqline",
    arity: 3,
    title: "Which line to draw with y = ax² to solve a quadratic",
    competency: QG,
    type: "choice",
    // [a, p, q]: solve ax² + px + q = 0 with the graph of y = ax²
    parse: none,
    reject: (p) => (!inR(p, [[1, 2], [-6, 6], [-9, 9]]) || p[1] === 0 || p[2] === 0 ? "ax² + px + q = 0 with a = 1 or 2 and p, q small and not 0." : null),
    prompt: ([a, p, q]) => `The graph of y = ${a === 1 ? "" : a}x² has been drawn. To solve ${pl([a, p, q])} = 0 with it, which straight line should be drawn on the same axes?`,
    word: ([a, p, q]) => `${nm(a + p + q)} has a carefully drawn graph of y = ${a === 1 ? "" : a}x² on graph paper and wants to use it to solve ${pl([a, p, q])} = 0 without any algebra on the quadratic. The plan: draw one straight line on the same axes and read off the x-coordinates of any points where it crosses the curve (if it does not cross, there are no real solutions). Which straight line should be drawn?`,
    choices: (pp) => {
      const [, p, q] = pp;
      const lines = [[-p, -q], [p, q], [-p, q], [p, -q]].map(([m, c]) => `y = ${pl([m, c])}`);
      return perm(pp, 4).map((i) => lines[i]);
    },
    solve: (pp) => {
      const [a, p, q] = pp;
      return { steps: [st("rearrange", "rearrange", LIN, [pl([a, p, q])], `${pl([a, 0, 0])} = ${pl([-p, -q])}`), st("line", "choose", QG, [-p, -q], perm(pp, 4).indexOf(0))], answer: perm(pp, 4).indexOf(0) };
    },
    // independent: where y = ax² meets the chosen line, ax² − (mx + c) must be the given quadratic at every x
    validate: (pp, v) => {
      const [a, p, q] = pp;
      const lines = [[-p, -q], [p, q], [-p, q], [p, -q]];
      const k = typeof v === "number" ? perm(pp, 4)[v] : -1;
      if (k < 0 || k === undefined) return false;
      const [m, c] = lines[k];
      return [-1.5, 0.5, 2].every((x) => close(a * x * x - (m * x + c), a * x * x + p * x + q));
    },
    bugs: (pp) => [
      { ...B("no-sign-change", "procedural", LIN, "The other terms were copied to the line without changing their signs; moving a term to the other side of = changes its sign.", perm(pp, 4).indexOf(1)), teachInFamily: true },
      B("one-sign-changed", "procedural", LIN, "Only one of the two terms changed sign when it moved; both px and q move to the other side, so both change sign.", [perm(pp, 4).indexOf(2), perm(pp, 4).indexOf(3)]),
    ],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "rearrange": ["Moving terms so the curve y = x² is on one side leaves a straight line on the other."], "line": ["Where the line and the curve meet, both sides are equal, so those x values solve the equation."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "rearrange" ? `${s.inputs[0]} = 0 is the same as ${s.value}` : `So draw y = ${pl([Number(s.inputs[0]), Number(s.inputs[1])])}; the x-coordinates where it meets the curve are the solutions`),
    domain: [[1, 2], [-6, 6], [-9, 9]],
    cap: 300,
    difficulty: ([a, p, q]) => (a === 1 && p < 0 && q < 0 ? 1 : a === 1 ? 2 : 3),
    teach: {
      idea: "At a point where y = ax² meets the line y = mx + c, the y values are equal: ax² = mx + c. So the solutions of ax² − mx − c = 0 are the x-coordinates of the meeting points.",
      method: "Keep the ax² term on one side and move every other term to the other side (changing signs). The other side is the line to draw.",
      alternatives: [
        { id: "test-point", title: "Test with one x", kind: "conceptual", text: ["Choose x = 1. On the curve, y = a.", "Your line at x = 1 must satisfy: a − (line value) = the quadratic at x = 1."] },
      ],
    },
    limits: "Choosing the line only; drawing the graphs and reading the crossing points is marked by an educator.",
  },
  {
    id: "alqtab",
    arity: 3,
    title: "Solving a quadratic equation from a table of values",
    competency: QG,
    type: "set",
    // [r, s, k]: y = x² − (r + s)x + (rs + k); solve y = k using the table for x = −4 … 4
    parse: none,
    reject: (p) => (!inR(p, [[-4, 4], [-4, 4], [-6, 6]]) || p[0] >= p[1] ? "Two different solutions r < s from −4 to 4, and k from −6 to 6." : null),
    prompt: ([r, s, k]) => `The table in the picture gives values of y = ${pl([1, -(r + s), r * s + k])} for x from −4 to 4. Use it to solve ${pl([1, -(r + s), r * s + k])} = ${N(k)}. Enter both solutions, separated by a comma.`,
    solve: ([r, s, k]) => ({ steps: [st("read", "read", QG, [k], [r, s])], answer: [r, s] }),
    // independent: substitute each answer into the equation
    validate: ([r, s, k], v) => Array.isArray(v) && v.length === 2 && v[0] !== v[1] && v.every((x) => x * x - (r + s) * x + r * s + k === k),
    bugs: ([r, s, k]) => {
      const f = (x: number) => x * x - (r + s) * x + r * s + k;
      const xs = [...Array(9).keys()].map((i) => i - 4);
      const z = xs.filter((x) => f(x) === 0);
      const m = xs.filter((x) => f(x) === -k);
      return [
        B("read-zero", "procedural", QG, `The x values where y = 0 were read; the equation asks where y = ${N(k)}.`, k !== 0 && z.length ? z : null),
        B("sign-of-k", "procedural", LIN, `The x values where y = ${N(-k)} were read; the right-hand side is ${N(k)}.`, k !== 0 && m.length ? m : null),
      ].filter((b) => b.predict !== null);
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "read": ["The solutions of an equation are where y is 0, which is where the graph crosses the x-axis."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => `In the table, y = ${N(Number(s.inputs[0]))} when x = ${(s.value as number[]).map(N).join(" and x = ")}`,
    figure: ([r, s, k]) => ({ type: "table", head: ["x", ...[...Array(9).keys()].map((i) => N(i - 4))], rows: [["y", ...[...Array(9).keys()].map((i) => N((i - 4) ** 2 - (r + s) * (i - 4) + r * s + k))]] }),
    domain: [[-4, 4], [-4, 4], [-6, 6]],
    cap: 300,
    difficulty: ([, , k]) => (k === 0 ? 1 : Math.abs(k) <= 3 ? 2 : 3),
    teach: {
      idea: "Solving f(x) = k means finding the x values where the graph of y = f(x) is at height k, where it meets the line y = k.",
      method: "Look along the y row of the table for the value k, and read the x above each one. A quadratic gives at most two.",
      alternatives: [
        { id: "plot", title: "Plot and draw the line", kind: "conceptual", text: ["Plot the points from the table and join them with a smooth curve.", "Draw the horizontal line y = k: the x-coordinates where it cuts the curve are the solutions."], visual: ([r, s, k]) => ({ type: "plane", points: [...Array(9).keys()].map((i) => [i - 4, (i - 4) ** 2 - (r + s) * (i - 4) + r * s + k]), segments: [[[-5, k], [5, k]]], range: 12 }) },
      ],
    },
    limits: "Whole-number solutions that appear in a table for x from −4 to 4; solutions between table values (estimated from a drawn graph) are not here.",
  },
  // ============================================================ sums of powers
  {
    id: "alsum",
    arity: 2,
    title: "Sums of natural numbers, odd numbers, squares and cubes",
    competency: PS,
    type: "integer",
    mc: true,
    // [kind, n]: 0 Σk, 1 Σ(2k − 1), 2 Σk², 3 Σk³ for k = 1 … n
    parse: none,
    reject: (p) => (!inR(p, [[0, 3], [5, 30]]) ? "Sums to n terms, n from 5 to 30." : null),
    prompt: ([kind, n]) => `Find the sum ${series(kind, 1, n)}.`,
    solve: ([kind, n]) => {
      const v = [(n * (n + 1)) / 2, n * n, (n * (n + 1) * (2 * n + 1)) / 6, ((n * (n + 1)) / 2) ** 2][kind];
      return { steps: [st("terms", "count", PS, [kind, n], n), ...sumFormulaSteps("formula", kind, n)], answer: v };
    },
    // independent: add the terms one by one
    validate: ([kind, n], v) => {
      let s = 0;
      for (let k = 1; k <= n; k++) s += [k, 2 * k - 1, k * k, k * k * k][kind];
      return v === s;
    },
    bugs: ([kind, n]) => {
      const T = (m: number) => (m * (m + 1)) / 2;
      return [
        [B("one-short", "procedural", PS, "n − 1 was used in place of n; the sum 1 + 2 + … + n has n terms.", T(n - 1))],
        [B("last-as-count", "procedural", PS, `The last term ${2 * n - 1} was taken as the number of terms; there are ${n} odd numbers up to ${2 * n - 1}.`, (2 * n - 1) ** 2), B("all-numbers", "conceptual", PS, `All the numbers up to ${2 * n - 1} were added, not only the odd ones.`, T(2 * n - 1))],
        [B("natural-formula", "recall", PS, "The formula for 1 + 2 + … + n was used; the sum of squares is n(n + 1)(2n + 1)/6.", T(n)), B("cubes-formula", "recall", PS, "The formula for the sum of cubes was used; the sum of squares is n(n + 1)(2n + 1)/6.", T(n) ** 2)],
        [B("not-squared", "recall", PS, "n(n + 1)/2 was not squared; the sum of the first n cubes is (n(n + 1)/2)².", T(n)), B("squares-formula", "recall", PS, "The formula for the sum of squares was used; the sum of cubes is (n(n + 1)/2)².", (n * (n + 1) * (2 * n + 1)) / 6)],
      ][kind];
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "terms": ["The formula needs to know how many numbers are added."], "formula": ["Pairing the first and last numbers, the second and second-last, and so on, gives equal pairs; that is why n(n + 1)/2 works."] };
      return sumFormulaWhy(s) ?? w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "terms" ? `There are ${s.value} terms` : sumFormulaSay(s, "The sum")),
    domain: [[0, 3], [5, 30]],
    difficulty: ([kind, n]) => (kind <= 1 && n <= 20 ? 1 : kind <= 1 || n <= 12 ? 2 : 3),
    word: ([kind, n]) =>
      [
        `A theatre has ${n} rows of seats: 1 seat in the front row, 2 in the next, 3 in the next, and so on. How many seats are there in all?`,
        `${nm(n)} builds a pattern of tiles: 1 tile in the first row, 3 in the second, 5 in the third, and so on for ${n} rows. How many tiles are used altogether?`,
        `How many squares of all sizes (1 by 1, 2 by 2, … up to ${n} by ${n}) are there on a ${n} by ${n} grid? (There are 1² + 2² + … + ${n}² of them.)`,
        `A tower has ${n} layers. The top layer is 1 small cube, the next is a 2 × 2 × 2 block, then a 3 × 3 × 3 block, and so on. How many small cubes are there in the whole tower?`,
      ][kind],
    teach: {
      idea: "1 + 2 + … + n = n(n + 1)/2 (pair the first and last terms); the first n odd numbers add to n²; 1² + … + n² = n(n + 1)(2n + 1)/6; 1³ + … + n³ = (n(n + 1)/2)².",
      method: "Count the number of terms n first (for odd numbers up to L, n = (L + 1)/2), then use the matching formula.",
      alternatives: [
        { id: "pairs", title: "Pair the ends (Gauss)", kind: "conceptual", text: ["Write the sum forwards and backwards and add: every column is n + 1.", "There are n columns, so twice the sum is n(n + 1)."] },
      ],
    },
    limits: "Sums from 1 to n (n up to 30); sums of other series built from these are in the next family.",
  },
  {
    id: "alsumr",
    arity: 3,
    title: "Sums of powers that start partway",
    competency: PS,
    type: "integer",
    mc: true,
    // [kind, m, n]: Σ k^(kind+1) for k = m … n
    parse: none,
    reject: (p) => (!inR(p, [[0, 2], [3, 15], [10, 30]]) || p[2] < p[1] + 5 ? "Sums from k = m to n with m 3–15, n up to 30 and at least six terms." : null),
    prompt: ([kind, m, n]) => `Find ${series(kind === 0 ? 0 : kind + 1, m, n)}.`,
    solve: ([kind, m, n]) => {
      const S = (t: number) => [(t * (t + 1)) / 2, (t * (t + 1) * (2 * t + 1)) / 6, ((t * (t + 1)) / 2) ** 2][kind];
      const rule = [0, 2, 3][kind];
      return { steps: [...sumFormulaSteps("to-n", rule, n), st("before", "subtract", PS, [m, 1], m - 1), ...sumFormulaSteps("to-m", rule, m - 1), st("subtract", "subtract", PS, [S(n), S(m - 1)], S(n) - S(m - 1))], answer: S(n) - S(m - 1) };
    },
    // independent: add the terms one by one
    validate: ([kind, m, n], v) => {
      let s = 0;
      for (let k = m; k <= n; k++) s += k ** (kind + 1);
      return v === s;
    },
    bugs: ([kind, m, n]) => {
      const S = (t: number) => [(t * (t + 1)) / 2, (t * (t + 1) * (2 * t + 1)) / 6, ((t * (t + 1)) / 2) ** 2][kind];
      return [
        B("subtract-to-m", "procedural", PS, `The sum up to ${m} was taken away, which removes ${m}${kind ? sup(kind + 1) : ""} as well; take away the sum up to ${m - 1}.`, S(n) - S(m)),
        B("count-from-one", "conceptual", PS, `The formula was used with n = ${n - m + 1} (the number of terms), as if the sum started at 1.`, S(n - m + 1)),
      ];
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "to-n": ["A sum that starts in the middle is the sum from 1 to the end, minus the sum of the part before."], "to-m": ["This is the part before the start, which must be taken away."], "subtract": ["Taking away the part before leaves just the numbers wanted."], "before": ["The part before the start stops one number before it."] };
      return (s.id === "to-n" || s.id === "to-m" ? null : sumFormulaWhy(s)) ?? w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "before" ? `The part before the start ends at ${s.inputs[0]} − ${s.inputs[1]} = ${s.value}` : s.id === "subtract" ? `${s.inputs[0]} − ${s.inputs[1]} = ${s.value}` : sumFormulaSay(s, s.id === "to-n" ? "Sum from 1 to the end" : "Sum of the part before")),
    domain: [[0, 2], [3, 15], [10, 30]],
    cap: 300,
    difficulty: ([kind, m, n]) => (kind === 0 ? 1 : kind === 1 && n <= 20 ? 2 : 3),
    word: ([kind, m, n]) => (kind === 0 ? `A stadium's rows are numbered from the front. Row k has k seats. How many seats are there in rows ${m} to ${n} together?` : kind === 1 ? `A garden has square flower beds of sizes ${m} × ${m}, ${m + 1} × ${m + 1}, … up to ${n} × ${n} small tiles. How many small tiles are there in all these beds together?` : `A shop stacks cubes of sizes ${m} × ${m} × ${m}, ${m + 1} × ${m + 1} × ${m + 1}, … up to ${n} × ${n} × ${n}, made of small unit cubes. How many unit cubes are there in all of them?`),
    teach: {
      idea: "A sum from m to n is the sum from 1 to n minus the sum from 1 to m − 1.",
      method: "Use the formula with n, then with m − 1, and subtract.",
      alternatives: [
        { id: "picture", title: "Cut off the start", kind: "conceptual", text: ["Imagine the full sum 1 + 2 + … + n as a staircase.", "Remove the first m − 1 steps: what is left is the part you want."] },
      ],
    },
    limits: "Sums of k, k² and k³ over a run of whole numbers up to 30.",
  },
  // ============================================================ distance, midpoint and parallelogram
  {
    id: "aldist",
    arity: 4,
    title: "The distance between two points as a surd",
    competency: DI,
    type: "exact",
    mc: true,
    // [x1, y1, x2, y2]
    parse: none,
    reject: (p) => {
      if (!inR(p, [[-6, 6], [-6, 6], [-6, 6], [-6, 6]])) return "Points with coordinates from −6 to 6.";
      const [x1, y1, x2, y2] = p;
      return x1 === x2 || y1 === y2 || isSq((x2 - x1) ** 2 + (y2 - y1) ** 2) ? "Points not on one horizontal or vertical line, whose distance is not a whole number." : null;
    },
    prompt: ([x1, y1, x2, y2]) => `Find the distance between A${tup(x1, y1)} and B${tup(x2, y2)}. Give it in simplest surd form.`,
    solve: ([x1, y1, x2, y2]) => {
      const d2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
      // arith-ops@2: each side squared is its own product (a negative side squared is positive)
      return { steps: [st("across", "subtract", INTADD, [x2, x1], x2 - x1), st("up", "subtract", INTADD, [y2, y1], y2 - y1), ...((k) => (k.mul("across-squared", x2 - x1, x2 - x1), k.mul("up-squared", y2 - y1, y2 - y1), k.steps))(calc(DI)), st("squares", "add", PYTH, [(x2 - x1) ** 2, (y2 - y1) ** 2], d2), st("root", "simplify", SURD, [d2], surd(d2))], answer: surd(d2) };
    },
    // independent: square the answer back and compare with across² + up² counted as sums of the differences
    validate: ([x1, y1, x2, y2], v) => {
      const dx = Math.abs(x2 - x1);
      const dy = Math.abs(y2 - y1);
      let t = 0;
      for (let i = 0; i < dx; i++) t += dx;
      for (let i = 0; i < dy; i++) t += dy;
      const a = num(v);
      return a > 0 && close(a * a, t);
    },
    bugs: ([x1, y1, x2, y2]) => {
      const dx = Math.abs(x2 - x1);
      const dy = Math.abs(y2 - y1);
      const sx = Math.abs(Math.abs(x2) - Math.abs(x1));
      const sy = Math.abs(Math.abs(y2) - Math.abs(y1));
      return [
        B("added-sides", "conceptual", DI, "The across and up distances were added; the straight distance is the hypotenuse: √(across² + up²).", String(dx + dy)),
        B("no-root", "procedural", DI, "The square root was not taken at the end.", String(dx * dx + dy * dy)),
        B("sign-slip", "prerequisite", INTADD, "A difference of coordinates lost a sign: from −2 to 3 is 5, not 1.", (sx !== dx || sy !== dy) && sx * sx + sy * sy > 0 && sx * sx + sy * sy !== dx * dx + dy * dy ? surd(sx * sx + sy * sy) : null),
        B("subtract-squares", "procedural", PYTH, "The squares were subtracted; for the hypotenuse they are added.", dx !== dy ? surd(Math.abs(dx * dx - dy * dy)) : null),
      ].filter((b) => b.predict !== null);
    },
    distractors: ([x1, y1, x2, y2]) => [surd((x2 - x1) ** 2 + (y2 - y1) ** 2 + 1), surd(2 * ((x2 - x1) ** 2 + (y2 - y1) ** 2)), String(Math.abs(x2 - x1) * Math.abs(y2 - y1))],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "across": ["The distance between points is the slanting side of a right triangle; the across side is the difference of the x numbers."], "up": ["The up side is the difference of the y numbers."], "squares": ["By Pythagoras, the square of the slanting side is the sum of the squares of the other two."], "root": ["The square root of that sum gives the distance."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "across" ? `Across: ${N(Number(s.inputs[0]))} − (${N(Number(s.inputs[1]))}) = ${N(Number(s.value))}` : s.id === "up" ? `Up: ${N(Number(s.inputs[0]))} − (${N(Number(s.inputs[1]))}) = ${N(Number(s.value))}` : s.id === "squares" ? `${s.inputs[0]} + ${s.inputs[1]} = ${s.value}` : `√${s.inputs[0]} = ${s.value}`),
    figure: ([x1, y1, x2, y2]) => ({ type: "plane", points: [[x1, y1, "A"], [x2, y2, "B"]], segments: [[[x1, y1], [x2, y2]]], range: 7 }),
    domain: [[-6, 6], [-6, 6], [-6, 6], [-6, 6]],
    keep: ([x1, y1, x2, y2]) => x1 < x2,
    cap: 400,
    difficulty: ([x1, y1, x2, y2]) => ([x1, y1, x2, y2].every((v) => v >= 0) ? 1 : sqfree((x2 - x1) ** 2 + (y2 - y1) ** 2)[0] === 1 ? 2 : 3),
    word: ([x1, y1, x2, y2]) => `On a village map drawn on a grid (1 unit = 1 km), the school is at ${tup(x1, y1)} and the well is at ${tup(x2, y2)}. How far apart are they in a straight line, in km? Give the answer in simplest surd form.`,
    teach: {
      idea: "The segment AB is the hypotenuse of a right triangle whose other sides are the across and up distances, so AB² = (x₂ − x₁)² + (y₂ − y₁)² (Baudhayana–Pythagoras).",
      method: "Subtract the x-coordinates and the y-coordinates, square both, add, take the square root and simplify the surd.",
      visual: ([x1, y1, x2, y2]) => ({ type: "plane", points: [[x1, y1, "A"], [x2, y2, "B"], [x2, y1, "C"]], segments: [[[x1, y1], [x2, y2]], [[x1, y1], [x2, y1]], [[x2, y1], [x2, y2]]], range: 7 }),
      alternatives: [
        { id: "triangle", title: "Draw the right triangle", kind: "conceptual", text: ["Draw across from A and up (or down) to B: the corner is a right angle.", "Count the two sides on the grid, then use the Baudhayana–Pythagoras theorem."], visual: ([x1, y1, x2, y2]) => ({ type: "triangle", sides: [String(Math.abs(x2 - x1)), String(Math.abs(y2 - y1)), "AB"], right: true }) },
      ],
    },
    limits: "Coordinates from −6 to 6 with a distance that is not a whole number (whole-number distances are family cdist).",
  },
  {
    id: "almid",
    arity: 5,
    title: "Midpoints, and the other end of a segment",
    competency: DI,
    type: "tuple",
    mc: true,
    // [kind, x1, y1, x2, y2]: kind 0 midpoint of A(x1, y1), B(x2, y2); kind 1 A(x1, y1) and midpoint M(x2, y2), find B
    parse: none,
    reject: (p) => (!inR(p, [[0, 1], [-6, 6], [-6, 6], [-6, 6], [-6, 6]]) || (p[1] === p[3] && p[2] === p[4]) ? "Two different points with coordinates from −6 to 6." : null),
    prompt: ([kind, x1, y1, x2, y2]) => (kind === 0 ? `Find the midpoint of the segment joining A${tup(x1, y1)} and B${tup(x2, y2)}. Give it as (x, y).` : `M${tup(x2, y2)} is the midpoint of the segment AB, and A is ${tup(x1, y1)}. Find B. Give it as (x, y).`),
    solve: (p) => {
      const [kind, x1, y1, x2, y2] = p;
      // arith-ops@1: the sum and halving (or doubling and taking away) of each coordinate are their own steps
      const c = calc(DI);
      midWork(c, p);
      const [ox, oy] = [c.steps.slice(0, 2), c.steps.slice(2)];
      return kind === 0
        ? { steps: [...ox, st("x", "average", DI, [x1, x2], (x1 + x2) / 2), ...oy, st("y", "average", DI, [y1, y2], (y1 + y2) / 2)], answer: tup((x1 + x2) / 2, (y1 + y2) / 2) }
        : { steps: [...ox, st("bx", "solve", LIN, [x1, x2], 2 * x2 - x1), ...oy, st("by", "solve", LIN, [y1, y2], 2 * y2 - y1)], answer: tup(2 * x2 - x1, 2 * y2 - y1) };
    },
    // independent: kind 0: the answer is the same distance from A and B and on the line AB; kind 1: the midpoint of A
    // and the answer is M (the inverse operation)
    validate: ([kind, x1, y1, x2, y2], v) => {
      const t = nums(v);
      if (!t || t.length !== 2) return false;
      if (kind === 1) return close((x1 + t[0]) / 2, x2) && close((y1 + t[1]) / 2, y2);
      const da = (t[0] - x1) ** 2 + (t[1] - y1) ** 2;
      const db = (t[0] - x2) ** 2 + (t[1] - y2) ** 2;
      return close(da, db) && close((x2 - x1) * (t[1] - y1) - (y2 - y1) * (t[0] - x1), 0);
    },
    bugs: (p) => {
      const [kind, x1, y1, x2, y2] = p;
      const own = kind === 0
        ? [
            B("half-difference", "conceptual", DI, "Half the difference of the coordinates was found; that is how far to go, not where you land. The midpoint averages them: add and halve.", tup((x2 - x1) / 2, (y2 - y1) / 2)),
            B("no-halve", "procedural", DI, "The coordinates were added but not halved.", tup(x1 + x2, y1 + y2)),
          ]
        : [
            B("midpoint-of-given", "conceptual", DI, "The midpoint of A and M was found; M is the middle, so B is as far beyond M as A is before it.", tup((x1 + x2) / 2, (y1 + y2) / 2)),
            B("difference", "procedural", DI, "M − A was found; that is the step from A to M, which must be added to M once more: B = 2M − A.", tup(x2 - x1, y2 - y1)),
          ];
      // arith-ops@1: for the missing end, 2M − A with a negative A taken away as a positive one (5 − (−3) as 2)
      const answer = kind === 0 ? tup((x1 + x2) / 2, (y1 + y2) / 2) : tup(2 * x2 - x1, 2 * y2 - y1);
      return kind === 0 ? own : [...own, ...slipBug((c) => tup(...midWork(c, p)), answer, own, "subneg", { type: "tuple" })];
    },
    distractors: ([kind, x1, y1, x2, y2]) => (kind === 0 ? [tup((y1 + y2) / 2, (x1 + x2) / 2), tup((x1 + x2) / 2 + 1, (y1 + y2) / 2)] : [tup(2 * x2 + x1, 2 * y2 + y1), tup(2 * y2 - y1, 2 * x2 - x1), tup(2 * x2 - x1 + 1, 2 * y2 - y1)]),
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "x": ["The midpoint is half-way between the two points, so its x is the average of the two x numbers."], "y": ["Its y is the average of the two y numbers."], "bx": ["The midpoint is the average of the ends, so the missing end is twice the midpoint minus the known end."], "by": ["The same works for the y numbers."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "x" || s.id === "y" ? `${s.id}: (${N(Number(s.inputs[0]))} + ${N(Number(s.inputs[1]))}) ÷ 2 = ${Q(Number(s.value))}` : `${s.id === "bx" ? "x" : "y"}: 2 × ${N(Number(s.inputs[1]))} − (${N(Number(s.inputs[0]))}) = ${N(Number(s.value))}`),
    figure: ([kind, x1, y1, x2, y2]) => ({ type: "plane", points: [[x1, y1, "A"], [x2, y2, kind ? "M" : "B"]], ...(kind ? {} : { segments: [[[x1, y1], [x2, y2]]] }), range: 7 }),
    domain: [[0, 1], [-6, 6], [-6, 6], [-6, 6], [-6, 6]],
    cap: 400,
    difficulty: ([kind, x1, y1, x2, y2]) => (kind === 0 && (x1 + x2) % 2 === 0 && (y1 + y2) % 2 === 0 ? 1 : kind === 0 ? 2 : 3),
    word: ([kind, x1, y1, x2, y2]) => (kind === 0 ? `On a grid map, ${nm(x1 + y2)}'s house is at ${tup(x1, y1)} and a friend's house is at ${tup(x2, y2)}. They agree to meet exactly halfway along the straight road between them. Where do they meet? Give (x, y).` : `A straight fence on a grid plan has one end post at ${tup(x1, y1)} and its middle post at ${tup(x2, y2)}. Where is the other end post? Give (x, y).`),
    teach: {
      idea: "The midpoint is halfway across and halfway up: its coordinates are the averages of the endpoints' coordinates.",
      method: "Midpoint = ((x₁ + x₂)/2, (y₁ + y₂)/2). For a missing end B with midpoint M: B = (2·Mx − Ax, 2·My − Ay).",
      alternatives: [
        { id: "steps", title: "Count the steps", kind: "conceptual", text: ["Count the steps across and up from A to the other point on the grid.", "For a midpoint, take half of each; for a missing end, take the same steps again from M."] },
      ],
    },
    limits: "Coordinates from −6 to 6; midpoints may be halves. Section formula for other ratios is not here.",
  },
  {
    id: "alpar",
    arity: 6,
    title: "The fourth vertex of a parallelogram",
    competency: DI,
    type: "tuple",
    mc: true,
    // [ax, ay, u1, v1, u2, v2]: A(ax, ay), B = A + (u1, v1), C = B + (u2, v2); ABCD a parallelogram
    parse: none,
    reject: (p) => (!inR(p, [[-2, 2], [-2, 2], [-3, 3], [-3, 3], [-3, 3], [-3, 3]]) || p[2] * p[5] - p[3] * p[4] === 0 ? "A, B, C not on one line, with small whole-number coordinates." : null),
    prompt: ([ax, ay, u1, v1, u2, v2]) => `ABCD is a parallelogram (vertices in that order) with A${tup(ax, ay)}, B${tup(ax + u1, ay + v1)} and C${tup(ax + u1 + u2, ay + v1 + v2)}. Find D. Give it as (x, y).`,
    solve: ([ax, ay, u1, v1, u2, v2]) => {
      const [bx, by, cx, cy] = [ax + u1, ay + v1, ax + u1 + u2, ay + v1 + v2];
      return { steps: [st("midpoint", "average", DI, [ax, ay, cx, cy], tup((ax + cx) / 2, (ay + cy) / 2)), st("other-end", "solve", DI, [bx, by], tup(ax + cx - bx, ay + cy - by))], answer: tup(ax + cx - bx, ay + cy - by) };
    },
    // independent: the step from A to B must equal the step from D to C (opposite sides equal and parallel)
    validate: ([ax, ay, u1, v1, u2, v2], v) => {
      const t = nums(v);
      return !!t && t.length === 2 && close(ax + u1 + u2 - t[0], u1) && close(ay + v1 + v2 - t[1], v1);
    },
    bugs: ([ax, ay, u1, v1, u2, v2]) => {
      const [bx, by, cx, cy] = [ax + u1, ay + v1, ax + u1 + u2, ay + v1 + v2];
      return [
        B("wrong-diagonal", "conceptual", DI, "A and C were not used as opposite corners; in ABCD the diagonals are AC and BD, and they share a midpoint.", tup(bx + cx - ax, by + cy - ay)),
        B("wrong-pair", "conceptual", DI, "A and B were treated as opposite corners; in ABCD, B is opposite D.", tup(ax + bx - cx, ay + by - cy)),
      ];
    },
    distractors: ([ax, ay, u1, v1, u2, v2]) => [tup(ax + u2 + 1, ay + v2), tup(ax - u2, ay - v2), tup(ax + u1, ay + v2)],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "midpoint": ["The diagonals of a parallelogram cut each other in half, so they share a midpoint."], "other-end": ["That shared midpoint is the average of B and D, so D is twice the midpoint minus B."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "midpoint" ? `The diagonals bisect each other: the midpoint of AC is ${s.value}` : `D is the other end of the diagonal from B through that midpoint: D = ${s.value}`),
    figure: ([ax, ay, u1, v1, u2, v2]) => ({ type: "plane", points: [[ax, ay, "A"], [ax + u1, ay + v1, "B"], [ax + u1 + u2, ay + v1 + v2, "C"]], segments: [[[ax, ay], [ax + u1, ay + v1]], [[ax + u1, ay + v1], [ax + u1 + u2, ay + v1 + v2]]], range: 8 }),
    domain: [[-2, 2], [-2, 2], [-3, 3], [-3, 3], [-3, 3], [-3, 3]],
    cap: 400,
    difficulty: ([, , u1, v1, u2, v2]) => (u1 * v1 === 0 || u2 * v2 === 0 ? 1 : u1 * u2 > 0 ? 2 : 3),
    word: ([ax, ay, u1, v1, u2, v2]) => `A park is shaped like a parallelogram ABCD. On the grid plan, gate A is at ${tup(ax, ay)}, gate B at ${tup(ax + u1, ay + v1)} and gate C at ${tup(ax + u1 + u2, ay + v1 + v2)}. Where is the fourth corner D? Give (x, y).`,
    teach: {
      idea: "In a parallelogram the diagonals bisect each other, and opposite sides are equal and parallel: going from A to B is the same step as going from D to C.",
      method: "D = A + C − B (add the coordinates of A and C, subtract those of B). Check that the midpoints of AC and BD agree.",
      alternatives: [
        { id: "step", title: "Copy the step", kind: "conceptual", text: ["Count the step from B to C (across and up).", "Make the same step from A: that is D."] },
      ],
    },
    limits: "Small whole-number coordinates, vertices named in order; other orderings of the three vertices are not asked.",
  },
  {
    id: "altri",
    arity: 6,
    title: "Is the triangle right-angled or isosceles?",
    competency: DI,
    type: "choice",
    // [ax, ay, u1, v1, u2, v2]: A(ax, ay), B = A + (u1, v1), C = A + (u2, v2)
    parse: none,
    reject: (p) => (!inR(p, [[-2, 2], [-2, 2], [-4, 4], [-4, 4], [-4, 4], [-4, 4]]) || p[2] * p[5] - p[3] * p[4] === 0 ? "Three points not on one line, with small whole-number coordinates." : null),
    keep: (p) => triKind(p) !== 3 || hsh(p.join(",")) % 7 === 0,
    prompt: ([ax, ay, u1, v1, u2, v2]) => `A${tup(ax, ay)}, B${tup(ax + u1, ay + v1)} and C${tup(ax + u2, ay + v2)} are the vertices of a triangle. Use the distance formula to decide what kind of triangle ABC is.`,
    choices: () => ["Right-angled, but not isosceles", "Isosceles, but not right-angled", "Right-angled and isosceles", "Neither right-angled nor isosceles"],
    solve: (p) => {
      const [ab, bc, ca] = sides2(p);
      return { steps: [st("sides", "evaluate", DI, [ab, bc, ca], `AB² = ${ab}, BC² = ${bc}, CA² = ${ca}`), st("classify", "compare", PYTH, [ab, bc, ca], triKind(p))], answer: triKind(p) };
    },
    // independent: right angle by perpendicular steps (products of the steps add to 0); isosceles by a vertex lying on
    // the perpendicular bisector of the opposite side
    validate: ([ax, ay, u1, v1, u2, v2], v) => {
      const P: P2[] = [[ax, ay], [ax + u1, ay + v1], [ax + u2, ay + v2]];
      let right = false;
      let iso = false;
      for (let i = 0; i < 3; i++) {
        const [o, a, b] = [P[i], P[(i + 1) % 3], P[(i + 2) % 3]];
        if ((a[0] - o[0]) * (b[0] - o[0]) + (a[1] - o[1]) * (b[1] - o[1]) === 0) right = true;
        const m: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if ((o[0] - m[0]) * (b[0] - a[0]) + (o[1] - m[1]) * (b[1] - a[1]) === 0) iso = true;
      }
      return v === (right ? (iso ? 2 : 0) : iso ? 1 : 3);
    },
    bugs: (p) => {
      const right = triKind(p);
      const [ax, ay, u1, v1, u2, v2] = p;
      // lengths counted along the grid (across + up) instead of with the distance formula
      const L = [Math.abs(u1) + Math.abs(v1), Math.abs(u2 - u1) + Math.abs(v2 - v1), Math.abs(u2) + Math.abs(v2)];
      const s = [...L].sort((x, y) => x - y);
      const taxi = s[0] * s[0] + s[1] * s[1] === s[2] * s[2] ? (s[0] === s[1] || s[1] === s[2] ? 2 : 0) : s[0] === s[1] || s[1] === s[2] ? 1 : 3;
      // Pythagoras checked only with BC as the longest side (only the angle at A)
      const [ab, bc, ca] = sides2(p);
      const isoA = ab === bc || bc === ca || ca === ab;
      const onlyA = ab + ca === bc ? (isoA ? 2 : 0) : isoA ? 1 : 3;
      void ax;
      void ay;
      return [
        B("grid-lengths", "conceptual", DI, "The sides were measured by counting across plus up along the grid; a slanting side is √(across² + up²).", taxi !== right ? taxi : null),
        B("only-angle-a", "procedural", PYTH, "Only the angle at A was tested; the right angle can be at any vertex, so test the longest side against the other two.", onlyA !== right ? onlyA : null),
      ].filter((b) => b.predict !== null);
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "sides": ["Squared side lengths come from the distance rule without square roots, and are enough to compare sides."], "classify": ["Equal sides show isosceles or equilateral; if two squares add to the third, there is a right angle (Pythagoras)."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "sides" ? `Squared sides: ${s.value}` : ["Two squared sides add up to the third, and no two sides are equal: right-angled", "Two sides are equal and no right angle: isosceles", "Two squared sides add to the third and two sides are equal: right-angled and isosceles", "No two sides are equal and no two squares add to the third: neither"][Number(s.value)]),
    figure: ([ax, ay, u1, v1, u2, v2]) => ({ type: "plane", points: [[ax, ay, "A"], [ax + u1, ay + v1, "B"], [ax + u2, ay + v2, "C"]], segments: [[[ax, ay], [ax + u1, ay + v1]], [[ax + u1, ay + v1], [ax + u2, ay + v2]], [[ax + u2, ay + v2], [ax, ay]]], range: 7 }),
    domain: [[-2, 2], [-2, 2], [-4, 4], [-4, 4], [-4, 4], [-4, 4]],
    cap: 400,
    difficulty: (p) => (p[2] * p[3] === 0 && p[4] * p[5] === 0 ? 1 : triKind(p) === 3 ? 2 : 3),
    teach: {
      idea: "Squared side lengths decide the shape: two equal sides make it isosceles, and if two squared sides add up to the third it has a right angle (converse of the Baudhayana–Pythagoras theorem).",
      method: "Find AB², BC² and CA² with the distance formula (no need for square roots). Compare them for equal pairs, and test whether the two smaller add up to the largest.",
      alternatives: [
        { id: "slopes", title: "Use the steps of the sides", kind: "conceptual", text: ["Write each side as a step (across, up). Two sides are at right angles when across × across + up × up = 0 for their steps.", "Equal sides have equal across² + up²."] },
      ],
    },
    limits: "The classification only; the written justification is marked by an educator. 'Neither' triangles are thinned so that all four answers are common.",
  },
  // ============================================================ areas from coordinates
  {
    id: "altria",
    arity: 6,
    title: "The area of a triangle from its vertices",
    competency: PA,
    type: "fraction",
    mc: true,
    // [x1, y1, x2, y2, x3, y3]
    parse: none,
    reject: (p) => (!inR(p, [[-4, 0], [-4, 0], [1, 5], [-4, 2], [-3, 4], [1, 5]]) || shoe(p) === 0 ? "Three points not on one line, in the ranges of the family." : null),
    prompt: ([x1, y1, x2, y2, x3, y3]) => `Find the area of the triangle with vertices ${tup(x1, y1)}, ${tup(x2, y2)} and ${tup(x3, y3)}, in square units.`,
    solve: (p) => {
      const s = shoe(p);
      // arith-ops@1: the three differences, three products and two sums of the formula are their own steps
      const c = calc(PA);
      shoeWork(c, p);
      return { steps: [...c.steps, st("sum", "evaluate", PA, p, s), ...(s < 0 ? [st("size", "drop the sign", TAREA, [s], -s)] : []), st("half", "divide", TAREA, [Math.abs(s), 2], Math.abs(s) / 2)], answer: Math.abs(s) / 2 };
    },
    // independent: Pick's theorem: count lattice points inside and on the edges
    validate: ([x1, y1, x2, y2, x3, y3], v) => typeof v === "number" && close(v, pickArea([[x1, y1], [x2, y2], [x3, y3]])),
    bugs: (p) => {
      const s = shoe(p);
      const [x1, y1, x2, y2, x3, y3] = p;
      const fwd = Math.abs(x1 * y2 + x2 * y3 + x3 * y1) / 2;
      const own = [
        B("no-half", "procedural", TAREA, "The ½ in front of the formula was left out.", Math.abs(s)),
        B("negative-area", "procedural", PA, "The result was left negative; an area is the absolute value: take away the minus sign.", s < 0 ? s / 2 : null),
        B("forward-only", "procedural", PA, "Only the products x₁y₂, x₂y₃, x₃y₁ were added; the products x₂y₁, x₃y₂, x₁y₃ must be taken away.", fwd !== Math.abs(s) / 2 ? fwd : null),
      ].filter((b) => b.predict !== null);
      // arith-ops@1: the sign rule or taking away a negative, slipped at every operation of the formula
      const work = (c: Calc) => ((t) => (t === 0 ? null : Math.abs(t) / 2))(shoeWork(c, p));
      // an area is never negative (fam/index.ts RANGES: altria [0, ∞)), so a negative prediction is not an option
      const sign = slipBug(work, Math.abs(s) / 2, own, "sign", { type: "fraction", rg: [0, Infinity] });
      return [...own, ...sign, ...slipBug(work, Math.abs(s) / 2, own, "subneg", { type: "fraction", also: sign, rg: [0, Infinity] })];
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "sum": ["This formula gives twice the area of a triangle straight from the coordinates of its corners."], "half": ["The area is half of that number, without its sign."], "size": ["An area cannot be negative; the sign only shows which way round the corners were taken, so we drop it."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "sum" ? `x₁(y₂ − y₃) + x₂(y₃ − y₁) + x₃(y₁ − y₂) = ${N(Number(s.value))}` : s.id === "size" ? `Without its sign, ${N(Number(s.inputs[0]))} becomes ${N(Number(s.value))}` : `Area = ½ × ${N(Number(s.inputs[0]))} = ${Q(Number(s.value))}`),
    figure: ([x1, y1, x2, y2, x3, y3]) => ({ type: "plane", points: [[x1, y1, "A"], [x2, y2, "B"], [x3, y3, "C"]], segments: [[[x1, y1], [x2, y2]], [[x2, y2], [x3, y3]], [[x3, y3], [x1, y1]]], range: 6 }),
    domain: [[-4, 0], [-4, 0], [1, 5], [-4, 2], [-3, 4], [1, 5]],
    cap: 400,
    difficulty: ([x1, y1]) => (x1 === 0 && y1 === 0 ? 1 : x1 === 0 || y1 === 0 ? 2 : 3),
    word: ([x1, y1, x2, y2, x3, y3]) => `A farmer's triangular plot has corners at ${tup(x1, y1)}, ${tup(x2, y2)} and ${tup(x3, y3)} on a grid map where 1 unit is 1 metre. What is the area of the plot in square metres?`,
    teach: {
      idea: "Area = ½ |x₁(y₂ − y₃) + x₂(y₃ − y₁) + x₃(y₁ − y₂)|: the formula comes from boxing the triangle in a rectangle and taking away right triangles (or trapeziums).",
      method: "Substitute carefully with signs, add the three products, take the absolute value and halve.",
      alternatives: [
        { id: "box", title: "Box it in a rectangle", kind: "conceptual", text: ["Draw the smallest rectangle on the grid that holds the triangle.", "Take away the right triangles in the corners from the rectangle's area."], visual: ([x1, y1, x2, y2, x3, y3]) => ({ type: "plane", points: [[x1, y1, "A"], [x2, y2, "B"], [x3, y3, "C"]], segments: [[[x1, y1], [x2, y2]], [[x2, y2], [x3, y3]], [[x3, y3], [x1, y1]]], range: 6 }) },
      ],
    },
    limits: "Whole-number vertices in a window of the plane; quadrilateral areas are not here.",
  },
  {
    id: "alcoll",
    arity: 5,
    title: "The unknown coordinate that makes three points collinear",
    competency: PA,
    type: "fraction",
    mc: true,
    // [x1, y1, x2, y2, x3]: (x1, y1), (x2, y2), (x3, k) collinear
    parse: none,
    reject: (p) => (!inR(p, [[-5, -1], [-5, 5], [1, 5], [-5, 5], [-6, 6]]) || p[4] === p[0] || p[4] === p[2] || p[1] === p[3] ? "Two points on a slanting line and a third x-coordinate different from both." : null),
    prompt: ([x1, y1, x2, y2, x3]) => `For which value of k are the points ${tup(x1, y1)}, ${tup(x2, y2)} and (${N(x3)}, k) collinear? (A fraction is fine.)`,
    solve: ([x1, y1, x2, y2, x3]) => {
      // ½[x1(y2 − k) + x2(k − y1) + x3(y1 − y2)] = 0 → k(x2 − x1) = x2y1 − x1y2 − x3(y1 − y2)
      const k = (x2 * y1 - x1 * y2 - x3 * (y1 - y2)) / (x2 - x1);
      // arith-ops@1: every product, difference and the division are their own steps, around the method's two steps
      const c = calc(PA);
      collWork(c, [x1, y1, x2, y2, x3]);
      const div = c.steps.pop()!;
      const run = x2 - x1, rise = y2 - y1, across = x3 - x1;
      const riseProduct = rise * across;
      const slopeCheck = { ...st("rise-across", "multiply", PA, [rise, across], riseProduct),
        ifSignLost: Q(y1 + Math.abs(riseProduct) / run) };
      return { steps: [...c.steps, slopeCheck, st("area-zero", "write", PA, [x1, y1, x2, y2, x3], `${N(x2 - x1)}k = ${N(x2 * y1 - x1 * y2 - x3 * (y1 - y2))}`), div, st("solve", "solve", LIN, [x2 * y1 - x1 * y2 - x3 * (y1 - y2), x2 - x1], k)], answer: k };
    },
    // independent: the steps from the first point to the other two must be in the same direction (equal slopes)
    validate: ([x1, y1, x2, y2, x3], v) => typeof v === "number" && close((v - y1) * (x2 - x1), (y2 - y1) * (x3 - x1)),
    bugs: ([x1, y1, x2, y2, x3]) => {
      const m = (y2 - y1) / (x2 - x1);
      const own = [
        B("slope-upside-down", "conceptual", CART, "The slope was found as change in x ÷ change in y; it is change in y ÷ change in x.", y1 + ((x2 - x1) / (y2 - y1)) * (x3 - x1)),
        B("mixed-points", "procedural", PA, "The slope was used from one point but the steps counted from the other; measure both from the same point.", y1 + m * (x3 - x2)),
      ];
      // arith-ops@1: sign slips inside the working, offered only where the options would not change (mcFull)
      const k = (x2 * y1 - x1 * y2 - x3 * (y1 - y2)) / (x2 - x1);
      const work = (c: Calc) => collWork(c, [x1, y1, x2, y2, x3]);
      const sign = slipBug(work, k, own, "sign", { type: "fraction" });
      return [...own, ...sign, ...slipBug(work, k, own, "subneg", { type: "fraction", also: sign })];
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "area-zero": ["Three points lie on one line exactly when the triangle they make has no area."], "solve": ["Solving that equation gives the k that makes the area zero."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "area-zero" ? `The area of the triangle must be 0: ${s.value}` : `k = ${N(Number(s.inputs[0]))} ÷ ${N(Number(s.inputs[1]))} = ${Q(Number(s.value))}`),
    domain: [[-5, -1], [-5, 5], [1, 5], [-5, 5], [-6, 6]],
    cap: 300,
    difficulty: ([x1, y1, x2, y2, x3]) => (Number.isInteger(((y2 - y1) * (x3 - x1)) / (x2 - x1)) ? (y2 > y1 ? 1 : 2) : 3),
    teach: {
      idea: "Three points are collinear exactly when the 'triangle' they make has area 0.",
      method: "Put the points into ½[x₁(y₂ − y₃) + x₂(y₃ − y₁) + x₃(y₁ − y₂)] = 0 with k in place, and solve the linear equation for k.",
      alternatives: [
        { id: "slope", title: "Equal slopes", kind: "conceptual", text: ["The slope from the first point to the second must equal the slope from the first point to the third.", "Write (k − y₁)/(x₃ − x₁) = (y₂ − y₁)/(x₂ − x₁) and solve."] },
      ],
    },
    limits: "Whole-number coordinates; k may be a fraction.",
  },
  // ============================================================ circle theorems
  {
    id: "alangle",
    arity: 2,
    title: "Angles in a circle",
    competency: CT,
    type: "integer",
    mc: true,
    // [kind, x]: 0 centre from circumference, 1 circumference from centre (2x given), 2 cyclic quadrilateral,
    // 3 angle in a semicircle, 4 base angle of the isosceles triangle OAB; gap@1: 5 equal chords subtend equal angles at
    // the centre, 6 the same with the base angle of triangle OCD, 7 the line from the centre to the midpoint of a chord is
    // perpendicular to it (the converse)
    parse: none,
    reject: (p) => {
      if (!inR(p, [[0, 7], [15, 150]])) return "One of eight angle facts with angles in the family's ranges.";
      const [k, x] = p;
      const ok = k <= 1 ? x <= 85 : k === 2 ? x >= 40 && x <= 140 : k === 3 ? x <= 75 : k === 4 || k === 6 ? x >= 20 && x % 2 === 0 : k === 5 ? x >= 20 && x <= 150 : x <= 75;
      return ok ? null : "That angle is outside the range for this kind of question.";
    },
    prompt: ([k, x]) =>
      [
        `O is the centre of a circle, and A, B, C are points on the circle with C on the major arc AB. ∠ACB = ${deg(x)}. Find ∠AOB in degrees.`,
        `O is the centre of a circle, and A, B, C are points on the circle with C on the major arc AB. ∠AOB = ${deg(2 * x)}. Find ∠ACB in degrees.`,
        `ABCD is a cyclic quadrilateral (all four vertices lie on one circle). ∠DAB = ${deg(x)}. Find ∠BCD in degrees.`,
        `AB is a diameter of a circle and C is another point on the circle. ∠CAB = ${deg(x)}. Find ∠CBA in degrees.`,
        `O is the centre of a circle and A, B are points on it. ∠AOB = ${deg(x)}. Find ∠OAB in degrees.`,
        `AB and CD are two equal chords of a circle with centre O, and ∠AOB = ${deg(x)}. Find ∠COD in degrees.`,
        `AB and CD are two equal chords of a circle with centre O, and ∠AOB = ${deg(x)}. Find ∠OCD in degrees.`,
        `O is the centre of a circle, AB is a chord that is not a diameter, and M is the midpoint of AB. ∠OAB = ${deg(x)}. Find ∠AOM in degrees.`,
      ][k],
    solve: ([k, x]) => {
      const v = [2 * x, x, 180 - x, 90 - x, (180 - x) / 2, x, (180 - x) / 2, 90 - x][k];
      const fact = ["angle at the centre is twice the angle at the circumference", "angle at the centre is twice the angle at the circumference", "opposite angles of a cyclic quadrilateral add up to 180°", "the angle in a semicircle is 90°", "OA = OB (radii), so the base angles are equal", "equal chords subtend equal angles at the centre", "equal chords subtend equal angles at the centre, and OC = OD (radii), so the base angles of triangle OCD are equal", "the line from the centre to the midpoint of a chord is perpendicular to the chord, so ∠OMA = 90°"][k];
      // shown-arithmetic@1: the relation is worked as the subtraction, doubling or halving it is, so recovery can see a borrow in 180 − 68
      const own = (k >= 3 && k !== 5) ? TRI : CT;
      const work: Step[] = k === 0 ? [st("compute", "multiply", own, [2, x], v)]
        : k === 1 ? [st("compute", "divide", own, [2 * x, 2], v)]
        : k === 2 ? [st("compute", "subtract", own, [180, x], v)]
        : k === 3 || k === 7 ? [st("compute", "subtract", own, [90, x], v)]
        : k === 5 ? [st("compute", "evaluate", own, [k, x], v)]
        : [st("rest", "subtract", own, [180, x], 180 - x), st("compute", "divide", own, [180 - x, 2], v)];
      return { steps: [st("fact", "recall", CT, [k], fact), ...work], answer: v };
    },
    // independent: place the points on a unit circle and measure the angle numerically
    validate: ([k, x], v) => {
      if (typeof v !== "number" || v <= 0 || v >= 180) return false;
      const O: P2 = [0, 0];
      if (k === 0) return near(angleAt(onCircle(180 + v / 2), onCircle(0), onCircle(v)), x, 1e-9);
      if (k === 1) return near(angleAt(onCircle(180 + x), onCircle(0), onCircle(2 * x)), v, 1e-9);
      if (k === 2) return near(angleAt(onCircle(x), onCircle(0), onCircle(2 * x)), v, 1e-9) && near(angleAt(onCircle(180 + x), onCircle(0), onCircle(2 * x)), x, 1e-9);
      if (k === 3) return near(angleAt([1, 0], [-1, 0], onCircle(2 * x)), v, 1e-9);
      if (k === 4) return near(angleAt(onCircle(0), O, onCircle(x)), v, 1e-9);
      // 5, 6: build CD elsewhere on the circle with the same LENGTH as AB (found by halving on the angle), then measure
      if (k === 5 || k === 6) {
        const len = Math.hypot(onCircle(x)[0] - 1, onCircle(x)[1]);
        let [lo, hi] = [0, 180];
        for (let i = 0; i < 100; i++) {
          const m = (lo + hi) / 2;
          const c = onCircle(200);
          const d = onCircle(200 + m);
          if (Math.hypot(c[0] - d[0], c[1] - d[1]) < len) lo = m;
          else hi = m;
        }
        const C = onCircle(200);
        const D = onCircle(200 + (lo + hi) / 2);
        return near(k === 5 ? angleAt(O, C, D) : angleAt(C, O, D), v, 1e-7);
      }
      // 7: A, B with ∠OAB = x, M the midpoint of AB, measure ∠AOM
      const A = onCircle(0);
      const Bp = onCircle(180 - 2 * x);
      return near(angleAt(O, A, [(A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2]), v, 1e-9);
    },
    bugs: ([k, x]) =>
      [
        [B("halved", "conceptual", CT, "The angle was halved; the angle at the CENTRE is the larger one: twice the angle at the circumference.", x % 2 === 0 ? x / 2 : null), B("equal", "conceptual", CT, "The two angles were taken as equal; the angle at the centre is twice the angle at the circumference.", x)],
        [B("doubled", "conceptual", CT, "The angle at the centre was doubled; the angle at the circumference is half of it.", 4 * x), B("equal", "conceptual", CT, "The two angles were taken as equal; the angle at the circumference is half the angle at the centre.", 2 * x)],
        [B("opposite-equal", "conceptual", CT, "Opposite angles of a cyclic quadrilateral were taken as equal; they add up to 180°.", x), B("complement", "recall", CT, "90° was used; opposite angles of a cyclic quadrilateral add up to 180°, not 90°.", x < 90 ? 90 - x : null)],
        [B("bracket-slip", "procedural", TRI, "180° − 90° − ∠CAB was worked out as 180° − (90° − ∠CAB): the given angle was added back instead of taken away. Both 90° and ∠CAB come off 180°.", 90 + x), B("equal", "conceptual", TRI, "The two angles at A and B were taken as equal; that is only true when C is halfway round.", x)],
        [B("not-halved", "procedural", TRI, `180° − ${x}° was not shared between the two equal angles.`, 180 - x), B("half-centre", "conceptual", CT, "The base angle was taken as half the angle at the centre; in triangle OAB the two base angles share 180° minus the angle at O.", x / 2 !== (180 - x) / 2 ? x / 2 : null)],
        [B("halved", "conceptual", CT, "The angle was halved, as for an angle at the circumference; equal chords make EQUAL angles at the centre.", x % 2 === 0 && x / 2 !== x ? x / 2 : null), B("supplement", "conceptual", CT, "The two angles at the centre were taken to add up to 180°; equal chords make equal angles at the centre.", 180 - x !== x ? 180 - x : null)],
        [B("centre-angle-given", "procedural", CT, "The angle at the centre was given; the question asks for the base angle of the isosceles triangle OCD, which shares 180° minus that angle with the other base angle.", x), B("not-halved", "procedural", TRI, `180° − ${x}° was not shared between the two equal base angles.`, 180 - x)],
        [B("whole-centre-angle", "procedural", TRI, "∠AOB was found; OM bisects it, and the question asks for half of it, ∠AOM.", 180 - 2 * x), B("no-right-angle", "conceptual", CT, "The right angle at M was not used; the line from the centre to the midpoint of a chord is perpendicular to the chord, so ∠AOM = 90° − ∠OAM.", 180 - x)],
      ][k].filter((b) => b.predict !== null),
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "fact": ["A circle theorem links the angle we want to angles we know."], "compute": ["Using that fact with the given angle gives the answer."], "rest": ["The three angles of a triangle add up to 180°, so taking the angle at the centre away leaves the two equal base angles together."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "fact" ? `Use: ${s.value}`
      : s.id === "rest" ? `The two base angles together: ${s.inputs[0]}° − ${s.inputs[1]}° = ${s.value}°`
      : s.op === "multiply" ? `So the angle is ${s.inputs[0]} × ${s.inputs[1]}° = ${s.value}°`
      : s.op === "divide" ? `So the angle is ${s.inputs[0]}° ÷ ${s.inputs[1]} = ${s.value}°`
      : s.op === "subtract" ? `So the angle is ${s.inputs[0]}° − ${s.inputs[1]}° = ${s.value}°`
      : `So the angle is ${s.value}°`),
    // right triangle: the right angle (C) is the bottom-left corner, side 1 the hypotenuse (the diameter AB); in the
    // isosceles triangle OAB the two radii (sides 1 and 2) meet at the top corner O
    figure: ([k, x]) => (k === 3 ? { type: "triangle", angles: ["90°", deg(x), "?"], sides: ["", "AB (diameter)", ""], right: true } : k === 4 ? { type: "triangle", angles: ["?", "", deg(x)], sides: ["", "r", "r"] } : null),
    domain: [[0, 7], [15, 150]],
    difficulty: ([k]) => (k === 0 || k === 3 || k === 5 ? 1 : k === 1 || k === 2 || k === 7 ? 2 : 3),
    teach: {
      idea: "An arc makes twice the angle at the centre that it makes at any point on the rest of the circle. From this: angles in the same segment are equal, the angle in a semicircle is 90°, and opposite angles of a cyclic quadrilateral add up to 180°.",
      method: "Name the fact that links the given angle to the one asked for, write the relation (×2, ÷2, 180° − , 90° − ), then work it out.",
      alternatives: [
        { id: "radii", title: "Draw the radii", kind: "conceptual", text: ["Join the centre to the points on the circle: every radius is the same length, so the triangles formed are isosceles.", "Equal base angles and the angle sum of 180° in each triangle lead to the same results."] },
      ],
    },
    limits: "Angle facts with one or two steps (centre and circumference, cyclic quadrilateral, semicircle, isosceles triangle of radii, equal chords, the midpoint of a chord); multi-step angle chases and proofs are marked by an educator.",
  },
  {
    id: "alchord",
    arity: 3,
    title: "Chords and their distance from the centre",
    competency: CT,
    type: "exact",
    mc: true,
    // [kind, r, d]: kind 0 radius r, distance d → chord length; kind 1 radius r, chord length 2d → distance
    parse: none,
    reject: (p) => (!inR(p, [[0, 1], [3, 15], [1, 14]]) || p[2] >= p[1] ? "A radius from 3 to 15 cm, with the other length shorter than it." : null),
    prompt: ([k, r, d]) => (k === 0 ? `A chord of a circle with radius ${r} cm is ${d} cm from the centre. Find the length of the chord in cm (exact, as a surd if needed).` : `A chord of length ${2 * d} cm is drawn in a circle with radius ${r} cm. How far is the chord from the centre, in cm (exact, as a surd if needed)?`),
    solve: ([k, r, d]) => {
      const w = calc(CT);
      const other = k === 0 ? d : w.div("halve-chord", 2 * d, 2);
      const h2 = w.sub("difference", w.mul("radius-squared", r, r), w.mul("other-squared", other, other));
      const bisect = st("bisect", "recall", CT, [k === 0 ? r : 2 * d, d], "the perpendicular from the centre bisects the chord");
      const unknown = st(k === 0 ? "half" : "distance", "evaluate", PYTH, [r * r, other * other], surd(h2));
      if (k !== 0) return { steps: [bisect, ...w.steps, unknown], answer: unknown.value };
      const scaled = w.mul("four-times-square", 4, h2);
      const answer = surd(scaled);
      return { steps: [bisect, ...w.steps.slice(0, -1), unknown, w.steps[w.steps.length - 1], st("double", "evaluate", SURD, [surd(h2)], answer)], answer };
    },
    // independent: Pythagoras backwards: (half chord)² + distance² must give radius²
    validate: ([k, r, d], v) => {
      const a = num(v);
      if (!(a > 0)) return false;
      return k === 0 ? close((a / 2) ** 2 + d * d, r * r) : close(a * a + d * d, r * r);
    },
    bugs: ([k, r, d]) =>
      (k === 0
        ? [
            B("not-doubled", "procedural", CT, "Only half the chord was found; the perpendicular from the centre cuts the chord into two equal halves, so double it.", surd(r * r - d * d)),
            B("added-squares", "procedural", PYTH, "The squares were added; the radius is the hypotenuse, so subtract: half chord² = r² − d².", surd(4 * (r * r + d * d))),
            B("subtract-lengths", "conceptual", PYTH, "The lengths were subtracted without squaring; Pythagoras works with the squares of the sides.", String(2 * (r - d))),
          ]
        : [
            B("full-chord", "procedural", CT, "The whole chord was used in the right triangle; the triangle uses HALF the chord.", r * r - 4 * d * d > 0 ? surd(r * r - 4 * d * d) : null),
            B("added-squares", "procedural", PYTH, "The squares were added; the radius is the hypotenuse, so subtract: distance² = r² − (half chord)².", surd(r * r + d * d)),
            B("subtract-lengths", "conceptual", PYTH, "The lengths were subtracted without squaring; Pythagoras works with the squares of the sides.", String(r - d)),
          ]
      ).filter((b) => b.predict !== null && num(b.predict) !== (k === 0 ? 2 : 1) * Math.sqrt(r * r - d * d)),
    distractors: ([k, r, d]) => [surd(r * r - d * d + 1), surd(k === 0 ? r * r - d * d : 4 * (r * r - d * d)), String(r + d)],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "bisect": ["The line from the centre at right angles to a chord cuts it in half, making a right triangle with the radius as its longest side."], "half": ["By Pythagoras, half the chord is the square root of radius² minus distance²."], "double": ["That was only half the chord, so we double it."], "distance": ["By Pythagoras, the distance from the centre is the square root of radius² minus (half the chord)²."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "bisect" ? `Use: ${s.value}, making a right triangle with the radius as hypotenuse` : s.id === "double" ? `The chord is twice that: ${s.value} cm` : `Take the square root to find ${s.id === "half" ? "half the chord" : "the distance"}: √(${s.inputs[0]} − ${s.inputs[1]}) = ${s.value} cm`),
    // right triangle: sides 0 and 2 are the legs, side 1 the hypotenuse (the radius)
    figure: ([k, r, d]) => ({ type: "triangle", sides: k === 0 ? [`${d} cm`, `${r} cm`, "half the chord"] : [`${d} cm`, `${r} cm`, "distance"], right: true }),
    domain: [[0, 1], [3, 15], [1, 14]],
    difficulty: ([, r, d]) => (isSq(r * r - d * d) ? 1 : sqfree(r * r - d * d)[0] === 1 ? 2 : 3),
    word: ([k, r, d]) => (k === 0 ? `A round table top has radius ${r} cm. A straight strip of tape is stuck across it, from edge to edge, passing ${d} cm from the centre at its closest. How long is the tape, in cm (exact)?` : `A wheel of radius ${r} cm has a straight metal bar of length ${2 * d} cm fixed with both ends on the rim. How far is the bar from the centre of the wheel, in cm (exact)?`),
    teach: {
      idea: "The perpendicular from the centre to a chord bisects it, so the radius, the distance from the centre and half the chord form a right triangle with the radius as hypotenuse.",
      method: "Half chord² + distance² = radius². Find the unknown side, and double the half chord if the whole chord is asked.",
      alternatives: [
        { id: "fold", title: "Fold the circle", kind: "conceptual", text: ["Fold a paper circle so that the two ends of a chord meet: the fold passes through the centre and is perpendicular to the chord.", "The fold cuts the chord into two equal halves."] },
      ],
    },
    limits: "One chord with the radius and one other length given; two chords and their comparison are not here.",
  },
  {
    id: "altheo",
    arity: 2,
    title: "Which circle fact justifies a step",
    competency: CT,
    type: "choice",
    // [s, x]: situation s (SITS: six for each of six facts) with a number x
    parse: none,
    reject: (p) => {
      if (!inR(p, [[0, SITS.length - 1], [20, 80]])) return `One of ${SITS.length} situations with a number from 20 to 80.`;
      const g = SITS[p[0]].given;
      return g && g(p[1]) === 90 ? "A right angle in a cyclic quadrilateral makes its opposite angle equal too, so a wrong option would also fit." : null;
    },
    prompt: ([s, x]) => `${theoStatement(s, x)} Which fact justifies this step?`,
    choices: ([s, x]) => perm([s, x], 4).map((i) => FACTS[THEO[SITS[s].f][i]]),
    solve: ([s, x]) => ({ steps: [st("fact", "recall", CT, [s], FACTS[THEO[SITS[s].f][0]])], answer: perm([s, x], 4).indexOf(0) }),
    // independent: find the option whose fact is the one for this situation by its wording
    validate: ([s, x], v) => {
      const key = THEO_KEY[SITS[s].f];
      const opts = perm([s, x], 4).map((i) => FACTS[THEO[SITS[s].f][i]]);
      return typeof v === "number" && opts[v] !== undefined && opts[v].includes(key) && opts.filter((o) => o.includes(key)).length === 1;
    },
    bugs: ([s, x]) => [
      B("mixed-up-fact", "conceptual", CT, ["The fact about angles in the same segment was chosen; here one of the angles is at the centre, so the centre-angle fact applies.", "The centre-angle fact was chosen; here both angles are on the circle, standing on the same arc.", "The fact about angles in the same segment was chosen; the step uses the diameter, so the semicircle fact applies.", "Opposite angles of a cyclic quadrilateral were taken to be equal; they add up to 180°, and that is what the step uses.", "The fact about equal chords was chosen; this step is about one chord and the perpendicular from the centre.", "The fact about the perpendicular bisecting a chord was chosen; this step compares two equal chords."][SITS[s].f], perm([s, x], 4).indexOf(1)),
    ],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "fact": ["Each step of a proof must be backed by a known fact; this is the fact that makes it true."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => `The step uses: ${s.value}`,
    domain: [[0, SITS.length - 1], [20, 80]],
    cap: 400,
    difficulty: ([s]) => (SITS[s].f === 2 || SITS[s].f === 4 ? 1 : SITS[s].f === 0 || SITS[s].f === 3 ? 2 : 3),
    teach: {
      idea: "Each step in a geometry argument needs a reason: a definition or a theorem already proved. Matching the situation (where the angle is, what the chord does) to the theorem is the first part of writing a proof.",
      method: "Look at what the step uses: an angle at the centre, two angles on the same arc, a diameter, a cyclic quadrilateral, a perpendicular to a chord, or equal chords. Pick the fact about exactly that.",
      alternatives: [
        { id: "picture", title: "Sketch it first", kind: "conceptual", text: ["Make a quick sketch and mark what is given and what is claimed.", "The theorem you need is the one whose picture looks like your sketch."] },
      ],
    },
    limits: "Choosing the justification for one step; writing the full proof is marked by an educator.",
  },
  // ============================================================ gap@1: polynomials (recognise, degree, add, evaluate, divide)
  {
    id: "alpoly",
    arity: 2,
    title: "Recognising and classifying polynomials",
    competency: POLY,
    type: "choice",
    // [kind, s]: 0 which expression is a polynomial, 1 which is a linear polynomial, 2 name by degree, 3 name by number
    // of terms; s chooses the expressions
    parse: none,
    reject: (p) => (!inR(p, [[0, 3], [0, 59]]) ? "One of four kinds of question with a choice of expressions 0–59." : null),
    prompt: ([k, s]) => (k === 0 ? "Which of these expressions is a polynomial in x?" : k === 1 ? "Which of these is a linear polynomial in x?" : k === 2 ? `By its degree, what kind of polynomial is ${polyCls(k, s).text}?` : `By its number of terms (after collecting like terms), what kind of polynomial is ${polyCls(k, s).text}?`),
    choices: ([k, s]) => (k <= 1 ? polyOpts(k, s).map((o) => o.text) : k === 2 ? DEGNAMES : TERMNAMES),
    solve: ([k, s]) => {
      if (k <= 1) {
        const o = polyOpts(k, s);
        const i = o.findIndex((x) => x.right);
        return { steps: [st("test", "classify", POLY, [o[i].text], k === 0 ? "only whole-number powers of x" : "highest power of x is 1"), st("choose", "choose", POLY, [], i)], answer: i };
      }
      const c = polyCls(k, s);
      return { steps: [st("collect", "simplify", SIMP, [c.text], pl(c.desc)), st("name", "classify", POLY, [k === 2 ? c.deg : c.terms], k === 2 ? c.deg : c.terms - 1)], answer: k === 2 ? c.deg : c.terms - 1 };
    },
    // independent: kinds 0, 1 test each option numerically (finite differences vanish for a polynomial of degree ≤ 3, and
    // the second differences for a linear one); kinds 2, 3 recover the coefficients from values of the written expression
    validate: ([k, s], v) => {
      if (typeof v !== "number") return false;
      if (k <= 1) {
        const ok = polyOpts(k, s).map((o) => (k === 0 ? diffDeg(o.text) !== null : diffDeg(o.text) === 1));
        return ok[v] === true && ok.filter(Boolean).length === 1;
      }
      const cs = coeffsOf(polyCls(k, s).text, 6);
      if (!cs) return false;
      const deg = cs.reduce((d, c, i) => (Math.abs(c) > 1e-9 ? i : d), 0);
      const terms = cs.filter((c) => Math.abs(c) > 1e-9).length;
      return k === 2 ? v === deg : v === terms - 1;
    },
    bugs: ([k, s]) => {
      if (k <= 1) {
        const o = polyOpts(k, s);
        const at = (t: string) => o.findIndex((x) => x.type === t);
        return keepBugs([
          B("negative-power", "conceptual", POLY, "A term like a/x was accepted; a/x is a × x⁻¹, and a polynomial allows only whole-number powers 0, 1, 2, … of x.", at("recip") >= 0 ? at("recip") : at("mixed") >= 0 ? at("mixed") : null),
          B("root-of-x", "conceptual", POLY, "√x was accepted as a term; √x is x to the power ½, which is not a whole number. (A root in the coefficient, like √2 x, is allowed.)", at("rootx") >= 0 ? at("rootx") : null),
          ...(k === 1 ? [B("two-terms-linear", "conceptual", POLY, "An expression with two terms was taken as linear; linear means the highest power of x is 1, and here it is 2.", at("quad") >= 0 ? at("quad") : null)] : []),
        ]);
      }
      const c = polyCls(k, s);
      return k === 2
        ? keepBugs([
            B("terms-as-degree", "conceptual", POLY, "The number of terms was taken as the degree; the degree is the highest power of x.", c.terms <= 3 && c.terms !== c.deg ? c.terms : null),
            B("first-term-power", "procedural", POLY, "The power of the first term written was taken; the terms are not written in order here, so look for the highest power anywhere.", c.first !== c.deg ? c.first : null),
          ])
        : keepBugs([
            B("like-terms-counted", "procedural", SIMP, "Like terms were counted separately; terms with the same power of x are collected into one term first.", c.written !== c.terms && c.written <= 4 ? c.written - 1 : null),
            B("degree-as-terms", "conceptual", POLY, "The degree was used to name it; monomial, binomial and trinomial count the terms, not the power.", c.deg >= 1 && c.deg <= 4 && c.deg !== c.terms ? c.deg - 1 : null),
          ]);
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "test": ["A polynomial has only whole-number powers of x (0, 1, 2, …), and x is never under a root or on the bottom."], "choose": ["Each option is checked against what we worked out, and only one of them agrees with it."], "collect": ["Collecting like terms and ordering by power shows the polynomial in standard form."], "name": ["The degree is the highest power left after collecting."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "test" ? `${s.inputs[0]} has ${s.value}` : s.id === "collect" ? `Collect like terms and order by powers: ${s.value}` : s.id === "name" ? `It has ${s.inputs[0]} as its ${Number(s.value) === Number(s.inputs[0]) ? "degree" : "number of terms"}: answer ${"ABCD"[Number(s.value)]}` : `So the answer is ${"ABCD"[Number(s.value)]}`),
    domain: [[0, 3], [0, 59]],
    keep: (p) => firstOnly("alpoly", [[0, 3], [0, 59]], (p) => `${B12.find((d) => d.id === "alpoly")!.prompt(p)}|${B12.find((d) => d.id === "alpoly")!.choices!(p).join("|")}`)(p),
    // level@1 (grade7-teaching@1): polynomials (and why √x or 1/x is not one) are Grade 9 work; a learner below Grade 9 is not asked these
    grade: () => 9,
    difficulty: ([k, s]) => (k === 0 ? 2 : k === 1 ? 1 : polyCls(k, s).first !== polyCls(k, s).deg || polyCls(k, s).written !== polyCls(k, s).terms ? 3 : 2),
    teach: {
      idea: "A polynomial in x is a sum of terms a·xⁿ with n a whole number (0, 1, 2, …). Its degree is the highest power of x; by degree it is constant, linear, quadratic or cubic, and by its number of terms a monomial, binomial or trinomial.",
      method: "Write each term as a power of x: 1/x is x⁻¹ and √x is x^½, so they are not allowed. Collect like terms, then read the highest power (the degree) and count the terms.",
      alternatives: [
        { id: "rewrite", title: "Rewrite every term as a power", kind: "procedural", text: ["Rewrite 3/x as 3x⁻¹ and √x as x^½; √2 x is just the number √2 times x¹.", "If every power is 0, 1, 2, 3, …, it is a polynomial; the largest power is its degree."] },
      ],
    },
    limits: "Expressions in one variable x up to degree 3; polynomials in several variables are in the degree family.",
  },
  {
    id: "alpdeg",
    arity: 2,
    title: "Degree and coefficients of a polynomial",
    competency: POLY,
    type: "integer",
    mc: true,
    // [kind, s]: 0 degree of a polynomial in x, 1 a coefficient, 2 degree of a monomial in several variables, 3 degree
    // of a polynomial in x and y
    parse: none,
    reject: (p) => (!inR(p, [[0, 3], [0, 59]]) ? "One of four kinds of question with a choice of expressions 0–59." : null),
    prompt: ([k, s]) => {
      const g = degGen(k, s);
      // Grade 7 says 'algebraic expression' ('polynomial' is Grade 9 vocabulary)
      return k === 0 ? `What is the degree of the expression ${g.text}?` : k === 1 ? `What is the coefficient of ${g.ask === 0 ? "the constant term" : g.ask === 1 ? "x" : `x${sup(g.ask)}`} in ${g.text}?${g.ask === 0 ? "" : " (Write 0 if there is no such term.)"}` : k === 2 ? `What is the degree of the monomial ${g.text}?` : `What is the degree of the expression ${g.text}?`;
    },
    solve: ([k, s]) => {
      const g = degGen(k, s);
      if (k <= 1) return { steps: [st("read", "read", POLY, [g.text], g.answer)], answer: g.answer };
      const w = calc(POLY);
      const terms = g.text.split(/\s+[+−]\s+/);
      const degrees = terms.map((term, i) => {
        const powers = Array.from(term.matchAll(/[xyz](?:[⁰¹²³⁴])?/g), ([token], j) => {
          const power = token.length === 1 ? 1 : "⁰¹²³⁴".indexOf(token[1]);
          w.steps.push(st(`term-${i + 1}-read-${j + 1}`, "read-exponent", POLY, [term, token[0]], power));
          return power;
        });
        return powers.reduce((sum, power, j) => j === 0 ? power : w.add(`term-${i + 1}-power-${j + 1}`, sum, power), 0);
      });
      const answer = Math.max(...degrees);
      return { steps: [...w.steps, st("highest-degree", "compare", POLY, degrees, answer)], answer };
    },
    // independent: kinds 0, 1 recover the coefficients from values of the expression; kinds 2, 3 scale every variable by
    // t and find the degree of the result in t from finite differences
    validate: ([k, s], v) => {
      const g = degGen(k, s);
      if (typeof v !== "number") return false;
      if (k <= 1) {
        const cs = coeffsOf(g.text, 8);
        if (!cs) return false;
        return k === 0 ? v === cs.reduce((d, c, i) => (Math.abs(c) > 1e-9 ? i : d), 0) : close(v, cs[g.ask] ?? 0);
      }
      return v === scaleDeg(g.text);
    },
    bugs: ([k, s]) => {
      const g = degGen(k, s);
      const w = (x: number | null) => (x === null || x === g.answer ? null : x);
      if (k === 0) return keepBugs([B("terms-as-degree", "conceptual", POLY, "The number of terms was given; the degree is the highest power of x.", w(g.terms)), B("first-term-power", "procedural", POLY, "The power of the first term written was taken; the terms are not in order, so look for the highest power anywhere.", w(g.first)), B("largest-coefficient", "conceptual", POLY, "The largest number in front of a term was given; the degree is a power, not a coefficient.", w(g.big))]);
      if (k === 1) return keepBugs([B("power-for-coefficient", "conceptual", POLY, "The power was given instead of the number multiplying it; the coefficient is the number in front.", g.ask > 0 ? w(g.ask) : null), B("sign-dropped", "procedural", POLY, "The minus sign in front of the term was left off; the sign belongs to the coefficient.", w(g.answer < 0 ? -g.answer : null)), B("missing-is-one", "conceptual", POLY, "A missing term was given coefficient 1; when a power does not appear, its coefficient is 0.", g.answer === 0 ? 1 : null)]);
      if (k === 2) return keepBugs([B("highest-exponent", "conceptual", POLY, "Only the highest single power was taken; the degree of a monomial adds the powers of all its variables.", w(g.max)), B("exponents-multiplied", "procedural", POLY, "The powers were multiplied; the degree adds them.", w(g.prod)), B("count-variables", "conceptual", POLY, "The number of different letters was counted; the degree adds their powers.", w(g.vars))]);
      return keepBugs([B("highest-exponent", "conceptual", POLY, "The highest power of a single letter was taken; the degree of a term adds the powers of x and y, and the polynomial takes the largest of these.", w(g.max)), B("all-exponents", "procedural", POLY, "All the powers in the polynomial were added together; add only within one term, then take the largest term.", w(g.prod)), B("first-term", "procedural", POLY, "The degree of the first term was given; another term has a higher degree.", w(g.first))]);
    },
    distractors: ([k, s]) => {
      const a = degGen(k, s).answer;
      return [a + 1, a - 1, a + 2].filter((x) => k === 1 || x >= 0);
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "read|read": ["The degree of a polynomial is the highest power of x in it."], "highest-degree": ["The highest term degree is the degree of the whole polynomial."], "read-exponent": ["A letter with no written exponent is raised to the first power."], "*": ["Add the powers within this term, not across different terms."] };
      return w[s.op] ?? w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => s.op === "read-exponent" ? `Read the power of ${s.inputs[1]}: in ${s.inputs[0]}, it is ${s.value}` : s.op === "add" ? `Add the powers in this term: ${s.inputs[0]} + ${s.inputs[1]} = ${s.value}` : s.id === "highest-degree" ? `The highest of the term degrees (${s.inputs.join(", ")}) is ${s.value}` : `In ${s.inputs[0]} the answer is ${N(Number(s.value))}`,
    domain: [[0, 3], [0, 59]],
    keep: (p) => firstOnly("alpdeg", [[0, 3], [0, 59]], (p) => B12.find((d) => d.id === "alpdeg")!.prompt(p))(p),
    // level@1 (grade7-teaching@1): a learner below Grade 7 is not asked this family's problems
    grade: () => 7,
    difficulty: ([k]) => (k === 0 || k === 1 ? 1 : k === 2 ? 2 : 3),
    teach: {
      idea: "The degree of a monomial is the sum of the powers of its variables (in x²y³ the powers add up to five, so its degree is five); the degree of a polynomial is the highest degree of its terms. The coefficient of a power is the number multiplying it, with its sign.",
      method: "Collect like terms. For each term add the powers of its letters; the largest such sum is the degree. For a coefficient, find the term with that power and read the number (and sign) in front; 0 if it is missing.",
      alternatives: [
        { id: "table", title: "Make a table of terms", kind: "procedural", text: ["Write each term on its own line with its coefficient and the powers of each letter.", "Add the powers on each line; the biggest total is the degree."] },
      ],
    },
    limits: "Polynomials in x up to degree 6, monomials in up to three letters and polynomials in x and y with whole-number powers up to 4.",
  },
  {
    id: "aladd",
    arity: 2,
    title: "Adding and subtracting polynomials",
    competency: POLY,
    type: "tuple",
    mc: true,
    // [op, s]: op 0 p(x) + q(x), 1 p(x) − q(x); s chooses p and q
    parse: none,
    reject: (p) => (!inR(p, [[0, 1], [0, 149]]) ? "Addition or subtraction with a choice of polynomials 0–149." : null),
    prompt: ([op, s]) => {
      const { P, Qp } = addGen(op, s);
      return `Simplify (${pl(P)}) ${op ? "−" : "+"} (${pl(Qp)}). Write the result as ax³ + bx² + cx + d and give (a, b, c, d).`;
    },
    solve: ([op, s]) => {
      const { P, Qp } = addGen(op, s);
      const k = calc(POLY), answer = addWork(k, op, P, Qp);
      // arith-ops@2: each power's coefficients added (or taken away) is its own step
      return { steps: [...(op ? [st("signs", "negate", INTADD, [pl(Qp)], pl(Qp.map((c) => -c)))] : []), ...k.steps, st("collect", "collect-coefficients", SIMP, [pl(P)], answer)], answer: answer };
    },
    // independent: the cubic with these coefficients must agree with p(x) ± q(x) at four points
    validate: ([op, s], v) => {
      const { P, Qp } = addGen(op, s);
      const t = nums(v);
      return !!t && t.length === 4 && [-2.5, -0.5, 1.5, 3].every((x) => close(horner(t, x), horner(P, x) + (op ? -1 : 1) * horner(Qp, x)));
    },
    bugs: ([op, s]) => {
      const { P, Qp } = addGen(op, s);
      const lead = Qp.findIndex((c) => c !== 0);
      const firstOnly = P.map((c, i) => c + (i === lead ? -Qp[i] : Qp[i]));
      const absQ = P.map((c, i) => c + Math.abs(Qp[i]));
      const own = keepBugs([
        B("sign-first-term-only", "procedural", INTADD, "Only the first term of the second bracket changed sign; the minus in front of the bracket changes the sign of every term inside.", op === 1 && Qp.filter((c) => c !== 0).length > 1 ? tup(...firstOnly) : null),
        B("sign-dropped", "procedural", INTADD, "A minus sign inside the second bracket was lost while adding; keep each coefficient's own sign.", op === 0 && Qp.some((c) => c < 0) ? tup(...absQ) : null),
      ]);
      // arith-ops@2: taking away a negative coefficient done as taking away a positive one, power by power
      return op === 1 ? [...own, ...slipBug((k) => addWork(k, op, P, Qp), tup(...P.map((c, i) => c - Qp[i])), own, "subneg", { type: "tuple", probe: false })] : own;
    },
    distractors: ([op, s]) => {
      const { P, Qp } = addGen(op, s);
      const r = P.map((c, i) => c + (op ? -1 : 1) * Qp[i]);
      return [tup(...P.map((c, i) => c - (op ? -1 : 1) * Qp[i])), tup(...r.map((c, i) => (i === 3 ? c + 1 : c))), tup(...r.map((c, i) => (i === 2 ? -c : c)))];
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "collect": ["Only like terms, with the same power of x, can be added, so we add the coefficients power by power."], "signs": ["Subtracting a bracket changes the sign of every term in it."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "signs" ? `Subtracting (${s.inputs[0]}) adds ${s.value}` : `Add the coefficients of each power: ${s.value}`),
    domain: [[0, 1], [0, 149]],
    cap: 300,
    // level@1 (grade7-teaching@1): adding polynomials up to x³, answered as a coefficient tuple, is Grade 9 work; a learner below Grade 9 is not asked these
    grade: () => 9,
    difficulty: ([op, s]) => (op === 0 ? (addGen(op, s).Qp.some((c) => c < 0) ? 2 : 1) : 3),
    teach: {
      idea: "Only like terms (the same power of x) can be added; subtracting a polynomial adds its negative, so every sign inside the bracket changes.",
      method: "Remove the brackets (changing every sign of the second polynomial for subtraction), then collect the x³ terms, the x² terms, the x terms and the numbers.",
      alternatives: [
        { id: "columns", title: "Line up in columns", kind: "procedural", text: ["Write the two polynomials one under the other, x³ under x³, x² under x², and so on (leave a gap for a missing power).", "Add (or subtract) each column."] },
      ],
    },
    limits: "Polynomials in x up to degree 3 with whole coefficients from −9 to 9.",
  },
  {
    id: "aleval",
    arity: 2,
    title: "The value of a polynomial and the zero of a linear polynomial",
    competency: POLY,
    type: "fraction",
    mc: true,
    // [kind, s]: 0 p(t) for a quadratic or cubic, 1 the zero of ax + b
    parse: none,
    reject: (p) => (!inR(p, [[0, 1], [0, 119]]) ? "A value or a zero, with a choice of polynomials 0–119." : null),
    prompt: ([k, s]) => {
      const g = evalGen(k, s);
      return k === 0 ? `Find the value of p(x) = ${pl(g.P)} at x = ${N(g.t)}, that is, p(${N(g.t)}).` : `Find the zero of the polynomial p(x) = ${pl(g.P)}. (A fraction is fine.)`;
    },
    solve: ([k, s]) => {
      const g = evalGen(k, s);
      return k === 0 ? { steps: [...evalWork(g.P, g.t), st("substitute", "evaluate", POLY, [pl(g.P), g.t], horner(g.P, g.t))], answer: horner(g.P, g.t) } : { steps: [st("equate", "solve", LIN, [g.P[0], g.P[1]], -g.P[1] / g.P[0])], answer: -g.P[1] / g.P[0] };
    },
    // independent: kind 0 adds the terms one by one with powers found by repeated multiplication; kind 1 substitutes back
    validate: ([k, s], v) => {
      const g = evalGen(k, s);
      if (typeof v !== "number") return false;
      if (k === 1) return close(g.P[0] * v + g.P[1], 0);
      let sum = 0;
      g.P.forEach((c, i) => {
        let pw = 1;
        for (let j = 0; j < g.P.length - 1 - i; j++) pw *= g.t;
        sum += c * pw;
      });
      return close(v, sum);
    },
    bugs: ([k, s]) => {
      const g = evalGen(k, s);
      if (k === 1) {
        const [a, b] = g.P;
        return keepBugs([B("zero-sign", "procedural", LIN, `ax + b = 0 gives x = −b/a; the sign of ${N(b)} was not changed when it moved across.`, b / a), B("zero-upside-down", "procedural", LIN, "The fraction was turned upside down: x = −b/a, not −a/b.", -a / b !== -b / a ? -a / b : null)]);
      }
      const d = g.P.length - 1;
      const sq = g.P.reduce((acc, c, i) => acc + c * (d - i === 2 ? -(g.t * g.t) : g.t ** (d - i)), 0);
      const mulp = g.P.reduce((acc, c, i) => acc + c * (d - i === 0 ? 1 : (d - i) * g.t), 0);
      const right = horner(g.P, g.t);
      return keepBugs([
        B("negative-squared", "prerequisite", EXP, `(${N(g.t)})² was taken as negative; a negative number squared is positive.`, g.t < 0 && sq !== right ? sq : null),
        B("power-as-product", "prerequisite", EXP, `A power was worked out as a multiplication (for example ${N(g.t)}² as 2 × ${N(g.t)}); a power multiplies the number by itself.`, mulp !== right ? mulp : null),
      ]);
    },
    distractors: ([k, s]) => {
      const g = evalGen(k, s);
      const r = k === 0 ? horner(g.P, g.t) : -g.P[1] / g.P[0];
      return k === 0 ? [r + 2, r - 2, horner(g.P, -g.t)].filter((x) => x !== r) : [g.P[1], -g.P[1], r + 1];
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "power#": ["A power of x is x multiplied by itself, so the number is multiplied by itself."], "term#": ["Each term is its coefficient times the power of the number."], "sum#": ["The value of the polynomial is its terms added together, signs included."], "substitute": ["Putting the number in place of x gives the polynomial's value there."], "equate": ["A zero of a polynomial is where its value is 0, so we set it equal to 0 and solve."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "substitute" ? `Put x = ${N(Number(s.inputs[1]))} into ${s.inputs[0]}: ${Q(Number(s.value))}`
      : s.op === "multiply" || s.op === "add" ? `${/^power/.test(s.id) ? "The power" : /^term/.test(s.id) ? "The term" : "Add the terms"}: ${N(Number(s.inputs[0]))} ${s.op === "multiply" ? "×" : "+"} ${Number(s.inputs[1]) < 0 ? `(${N(Number(s.inputs[1]))})` : s.inputs[1]} = ${N(Number(s.value))}`
      : `${N(Number(s.inputs[0]))}x + ${N(Number(s.inputs[1]))} = 0 gives x = ${Q(Number(s.value))}`),
    domain: [[0, 1], [0, 119]],
    keep: (p) => firstOnly("aleval", [[0, 1], [0, 119]], (p) => B12.find((d) => d.id === "aleval")!.prompt(p))(p),
    // level@1 (grade7-teaching@1): a learner below Grade 8 is not asked this family's problems
    grade: () => 8,
    difficulty: ([k, s]) => (k === 1 ? (evalGen(k, s).P[0] === 1 ? 1 : 2) : evalGen(k, s).t < 0 ? 3 : 2),
    teach: {
      idea: "The value of p(x) at x = t is what you get by putting t in place of x; a zero of p(x) is a value of x that makes p(x) = 0.",
      method: "Substitute the number in brackets, work out the powers with their signs first, then multiply and add. For a zero of ax + b, solve ax + b = 0: x = −b/a.",
      alternatives: [
        { id: "nested", title: "Nested multiplication", kind: "procedural", text: ["Start with the first coefficient; multiply by t and add the next coefficient, again and again.", "The last number is p(t) — the same as the synthetic-division remainder."] },
      ],
    },
    limits: "Quadratics and cubics with small whole coefficients at whole numbers from −3 to 3, and zeros of linear polynomials.",
  },
  {
    id: "almono",
    arity: 6,
    title: "Dividing a polynomial by a monomial",
    competency: POLY,
    type: "tuple",
    mc: true,
    // [k, j, a, b, c, _]: (ka x^(j+2) + kb x^(j+1) + kc x^j) ÷ (k x^j) = ax² + bx + c; the last parameter is 0
    parse: none,
    reject: (p) => (!inR(p, [[2, 9], [1, 3], [1, 6], [-6, 6], [-6, 6], [0, 0]]) || p[3] === 0 || p[4] === 0 ? "A trinomial with every coefficient a multiple of k, divided by kxʲ." : null),
    prompt: ([k, j, a, b, c]) => `Divide ${pl([k * a, k * b, k * c, ...Array(j).fill(0)])} by ${k}${j === 1 ? "x" : `x${sup(j)}`}. Write the quotient as px² + qx + r and give (p, q, r).`,
    // arith-ops@2: each coefficient divided by k is its own step, after the plan (divide every term) and before reading off
    solve: ([k, j, a, b, c]) => {
      const w = calc(POLY);
      const coefficients = [w.div("x2-coefficient", k * a, k), w.div("x-coefficient", k * b, k), w.div("number-term", k * c, k)];
      const answer = tup(...coefficients);
      return { steps: [...w.steps, st("each", "divide-polynomial-by-monomial", POLY, [k, j], pl(coefficients)), st("collect", "write", POLY, coefficients, answer)], answer };
    },
    // independent: the divisor times the answer must give the dividend back, at four points
    validate: ([k, j, a, b, c], v) => {
      const t = nums(v);
      return !!t && t.length === 3 && [-1.7, 0.6, 1.3, 2.9].every((x) => close(k * x ** j * horner(t, x), horner([k * a, k * b, k * c, ...Array(j).fill(0)], x)));
    },
    bugs: ([k, , a, b, c]) =>
      keepBugs([
        B("first-term-only", "procedural", POLY, "Only the first term was divided by the monomial; the other terms were left as they were, but every term must be divided by it.", tup(a, k * b, k * c)),
        B("sign-lost", "procedural", INTADD, "A minus sign was lost when dividing; a negative term divided by a positive monomial stays negative.", b < 0 || c < 0 ? tup(a, Math.abs(b), Math.abs(c)) : null),
      ]),
    distractors: ([, , a, b, c]) => [tup(a, b, c + 1), tup(a, -b, c), tup(a + 1, b, c)],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "each": ["Dividing by a single term divides every term; dividing powers of x subtracts the powers."], "collect": ["Reading the coefficients off in order gives the numbers asked for."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "each" ? `Divide each term by ${s.inputs[0]}x${Number(s.inputs[1]) === 1 ? "" : sup(Number(s.inputs[1]))}: subtract the powers and divide the coefficients: ${s.value}` : `So (p, q, r) = ${s.value}`),
    domain: [[2, 9], [1, 3], [1, 6], [-6, 6], [-6, 6], [0, 0]],
    cap: 300,
    // level@1 (grade7-teaching@1): a learner below Grade 8 is not asked this family's problems
    grade: () => 8,
    difficulty: ([, j, , b, c]) => (j === 1 && b > 0 && c > 0 ? 1 : b < 0 && c < 0 ? 3 : 2),
    teach: {
      idea: "Dividing a sum by a monomial divides each term separately: (A + B + C) ÷ m = A/m + B/m + C/m, and xᵃ ÷ xᵇ = xᵃ⁻ᵇ.",
      method: "Split the division into one division per term; divide the coefficients and subtract the powers of x.",
      alternatives: [
        { id: "check", title: "Check by multiplying back", kind: "procedural", text: ["Multiply your quotient by the monomial.", "You must get the original polynomial term by term."] },
      ],
    },
    limits: "Trinomials whose coefficients are all multiples of the monomial's coefficient, so the quotient has whole coefficients.",
  },
  {
    id: "alldiv",
    arity: 7,
    title: "The division algorithm with a non-monic or quadratic divisor",
    competency: POLY,
    type: "tuple",
    mc: true,
    // kind 0: [0, A, B, p, q, s, R]: p(x) = (Ax + B)(px² + qx + s) + R; kind 1: [1, A, B, p, q, s, R]: p(x) =
    // (x² + Ax + B)(px + q) + (sx + R)
    parse: none,
    reject: (pp) => {
      if (!inR(pp, [[0, 1], [-5, 5], [-5, 5], [1, 3], [-5, 5], [-5, 5], [-9, 9]])) return "A cubic divided by Ax + B (A 2 or 3) or by x² + Ax + B, with a whole quotient and remainder.";
      const [k, A, Bv, , , s, R] = pp;
      if (k === 0) return A < 2 || A > 3 || Bv === 0 || R === 0 || gcd(A, Bv) !== 1 ? "Divisor Ax + B with A 2 or 3, B not 0 and no common factor; a remainder that is not 0." : null;
      return Bv === 0 || (s === 0 && R === 0) || (s === 0 ? false : false) ? "Divisor x² + Ax + B with B not 0, and a remainder that is not 0." : null;
    },
    prompt: (pp) => {
      const [k, A, Bv] = pp;
      const D = k === 0 ? [A, Bv] : [1, A, Bv];
      return k === 0
        ? `Divide p(x) = ${pl(divDividend(pp))} by ${pl(D)}. Write p(x) = (${pl(D)}) × q(x) + r, where q(x) = ax² + bx + c and r is a number. Give (a, b, c, r).`
        : `Divide p(x) = ${pl(divDividend(pp))} by ${pl(D)}. Write p(x) = (${pl(D)}) × q(x) + r(x), where q(x) = ax + b and r(x) = cx + d. Give (a, b, c, d).`;
    },
    solve: (pp) => {
      const [k, A, Bv, p, q, s, R] = pp;
      const P = divDividend(pp);
      // arith-ops@2: each "multiply the divisor and take away" is a product step and a subtraction step; the divisions stay
      // the method's own steps (step-model@1: the remainder of a quadratic divisor is read off the last two lines, left3
      // and left4, which are its arithmetic)
      const c = calc(POLY);
      ldivWork(c, pp);
      const op = (ids: string[]) => c.steps.filter((x) => ids.includes(x.id));
      return k === 0
        ? { steps: [st("first", "divide", POLY, [P[0], A], p), ...op(["times2", "left2"]), st("second", "divide", POLY, [P[1] - Bv * p, A], q), ...op(["times3", "left3"]), st("third", "divide", POLY, [P[2] - Bv * q, A], s), ...op(["times4", "left4"]), st("remainder", "subtract", INTADD, [P[3], Bv * s], R)], answer: tup(p, q, s, R) }
        : { steps: [st("first", "divide", POLY, [P[0], 1], p), ...op(["a-times-p", "left2"]), st("second", "divide", POLY, [P[1] - A * p, 1], q), ...op(["b-times-p", "left3a", "a-times-q", "left3", "b-times-q", "left4"]), st("remainder", "read", INTADD, [P[2] - Bv * p - A * q, P[3] - Bv * q], `${pl([s, R])}`), st("answer", "write", POLY, [pl([p, q]), pl([s, R])], tup(p, q, s, R))], answer: tup(p, q, s, R) };
    },
    // independent: d(x) q(x) + r(x) must equal p(x) at five points (the forms make deg r < deg d)
    validate: (pp, v) => {
      const [k, A, Bv] = pp;
      const t = nums(v);
      if (!t || t.length !== 4) return false;
      const P = divDividend(pp);
      return [-2.2, -0.9, 0.4, 1.6, 2.7].every((x) => close(horner(P, x), k === 0 ? (A * x + Bv) * horner(t.slice(0, 3), x) + t[3] : (x * x + A * x + Bv) * (t[0] * x + t[1]) + t[2] * x + t[3]));
    },
    bugs: (pp) => {
      const [k, A, Bv, p, q, s, R] = pp;
      const P = divDividend(pp);
      if (k === 0) {
        const r = Bv / A;
        const b0 = P[0];
        const b1 = P[1] + r * b0;
        const b2 = P[2] + r * b1;
        const rem = P[3] + r * b2;
        const own0 = keepBugs([
          B("not-divided-by-a", "procedural", POLY, `Synthetic division was done with x = ${Q(-Bv / A)}, but the bottom row was not divided by ${A}; that row is ${A} times the quotient.`, tup(A * p, A * q, A * s, R)),
          B("root-sign", "procedural", FT, `x = ${Q(Bv / A)} was used in the synthetic division; the divisor ${pl([A, Bv])} is zero at x = ${Q(-Bv / A)}.`, tup(b0 / A, b1 / A, b2 / A, rem)),
        ]);
        return [...own0, ...ldivSlips(pp, own0)];
      }
      const q0 = P[1] + A * p;
      const own1 = keepBugs([B("added-not-subtracted", "procedural", INTADD, "Each line was added instead of subtracted during the long division; after multiplying the divisor by the quotient term, change its signs and add.", tup(p, q0, P[2] + Bv * p + A * q0, P[3] + Bv * q0))]);
      return [...own1, ...ldivSlips(pp, own1)];
    },
    distractors: ([, , , p, q, s, R]) => [tup(p, q, s, -R), tup(p, -q, s, R), tup(p, q, s + 1, R)],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "first|divide": ["In long division each quotient term is what the divisor's first term must be multiplied by to match the leading term left."], "second|divide": ["In long division each quotient term is what the divisor's first term must be multiplied by to match the leading term left."], "third|divide": ["In long division each quotient term is what the divisor's first term must be multiplied by to match the leading term left."], "remainder": ["When what is left has a lower power than the divisor, no more division is possible: that is the remainder."], "answer": ["Reading the quotient and remainder gives the numbers asked for."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "answer" ? `The quotient is ${s.inputs[0]} and the remainder is ${s.inputs[1]}, so (a, b, c, d) = ${s.value}` : s.id === "remainder" ? `What is left is the remainder: ${typeof s.value === "number" ? N(s.value) : s.value}` : `Next quotient coefficient: ${N(Number(s.inputs[0]))} ÷ ${N(Number(s.inputs[1]))} = ${Q(Number(s.value))}`),
    domain: [[0, 1], [-5, 5], [-5, 5], [1, 3], [-5, 5], [-5, 5], [-9, 9]],
    cap: 400,
    // level@1: dividing by a quadratic is Grade 10 (NCERT Class 10, Ch. 2); by Ax + B stays in Grade 9
    grade: ([k]) => (k === 1 ? 10 : 9),
    difficulty: ([k, , Bv]) => (k === 0 ? (Bv > 0 ? 2 : 3) : Bv > 0 ? 2 : 3),
    teach: {
      idea: "For any polynomials p(x) and d(x) ≠ 0 there are a quotient q(x) and a remainder r(x) with p(x) = d(x)q(x) + r(x) and deg r < deg d (the division algorithm).",
      method: "Long division: divide the leading term of what is left by the leading term of d(x), multiply d(x) by it, subtract, and repeat until the degree of what is left is less than that of d(x). For Ax + B, synthetic division at x = −B/A gives A times the quotient.",
      alternatives: [
        { id: "synthetic", title: "Synthetic division for Ax + B", kind: "procedural", text: ["Do synthetic division with x = −B/A: the last number is the remainder.", "Divide the other numbers of the bottom row by A to get the quotient's coefficients."] },
        { id: "compare", title: "Compare coefficients", kind: "conceptual", text: ["Write p(x) = d(x)(ax² + bx + c) + r (or the quadratic-divisor form) with unknown letters.", "Multiply out and match the coefficients of each power from the top down."] },
      ],
    },
    limits: "Cubics divided by Ax + B (A = 2, 3) or by a monic quadratic, with whole-number quotients and remainders.",
  },
  // ============================================================ gap@1: factorising trinomials by splitting the middle term
  {
    id: "alsplit",
    arity: 5,
    title: "Splitting the middle term of ax² + bx + c",
    competency: FAC,
    type: "set",
    // [kind, m, p, n, q]: (mx + p)(nx + q); kind 0 the two numbers that split bx, kind 1 the zeros
    parse: none,
    reject: (pp) => {
      if (!inR(pp, [[0, 1], [1, 4], [-6, 6], [1, 4], [-6, 6]])) return "(mx + p)(nx + q) with m, n from 1 to 4 and p, q from −6 to 6.";
      const [k, m, p, n, q] = pp;
      if (p === 0 || q === 0 || m * n < 2 || gcd(m, Math.abs(p)) !== 1 || gcd(n, Math.abs(q)) !== 1) return "A non-monic trinomial whose factors have no common number factor.";
      if (m < n || (m === n && p >= q)) return "Each trinomial once (the factors in a fixed order).";
      if (m * q + n * p === 0) return "The middle term must not be zero.";
      return k === 0 ? (m * q === n * p ? "The two parts of the middle term must differ." : null) : p * n === q * m ? "Two different zeros." : null;
    },
    prompt: ([k, m, p, n, q]) => {
      const T = [m * n, m * q + n * p, p * q];
      return k === 0
        ? `To factorise ${pl(T)} by splitting the middle term, ${pl([T[1], 0])} is written as rx + sx, where r + s = ${N(T[1])} and rs = ${N(T[0])} × ${par(T[2])} = ${N(T[0] * T[2])}. Find r and s. Enter both, separated by a comma.`
        : `Factorise ${pl(T)} by splitting the middle term, and hence find the zeros of the polynomial. Enter both, separated by a comma (fractions are fine).`;
    },
    solve: ([k, m, p, n, q]) => {
      const T = [m * n, m * q + n * p, p * q];
      return {
        // arith-ops@2: the split checked by its product and sum, and each common factor taken out of a pair, as steps
        steps: ((c: Calc) => (splitWork(c, [k, m, p, n, q]), [st("product", "multiply", IMUL, [T[0], T[2]], T[0] * T[2]), st("split", "factorise", FAC, [T[1]], [m * q, n * p]), ...c.steps, ...(k === 1 ? [st("factors", "factorise", FAC, [pl(T)], `(${pl([m, p])})(${pl([n, q])})`), st("zeros", "solve", LIN, [m, p, n, q], [-p / m, -q / n])] : [st("rs", "read", FAC, [m * q, n * p], [m * q, n * p])])]))(calc(FAC)),
        answer: k === 0 ? [m * q, n * p] : [-p / m, -q / n],
      };
    },
    // independent: kind 0 checks the sum and product; kind 1 substitutes each zero into the trinomial
    validate: ([k, m, p, n, q], v) => {
      const T = [m * n, m * q + n * p, p * q];
      if (!Array.isArray(v) || v.length !== 2 || close(v[0], v[1])) return false;
      return k === 0 ? close(v[0] + v[1], T[1]) && close(v[0] * v[1], T[0] * T[2]) : v.every((x) => close(horner(T, x), 0));
    },
    bugs: ([k, m, p, n, q]) => {
      const T = [m * n, m * q + n * p, p * q];
      if (k === 0) {
        let pair: number[] | null = null;
        for (let r = -60; r <= 60 && !pair; r++) if (r * (T[1] - r) === T[2] && r <= T[1] - r) pair = [r, T[1] - r];
        return keepBugs([B("product-c-only", "procedural", FAC, `rs was taken as ${N(T[2])} (the constant term only); when the x² coefficient is not 1, rs = a × c.`, pair && !(pair.includes(m * q) && pair.includes(n * p)) ? pair : null)]);
      }
      return keepBugs([
        B("zero-signs", "procedural", LIN, "The numbers in the brackets were taken as the zeros; mx + p = 0 gives x = −p/m, so the sign changes.", [p / m, q / n]),
        B("not-divided", "procedural", LIN, "The coefficient of x in each bracket was ignored; mx + p = 0 gives x = −p/m, not −p.", m > 1 || n > 1 ? [-p, -q] : null),
      ]);
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "product": ["To factorise ax² + bx + c we need two numbers with product a × c and sum b."], "rs": ["The two numbers that pass both checks are r and s."], "split": ["Splitting the middle term with those numbers lets us group the terms in pairs."], "factors": ["Each pair shares a bracket, which is then taken out."], "zeros": ["A product is 0 when one of its brackets is 0, so each bracket gives a zero."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "product" ? `a × c = ${s.inputs[0]} × ${par(Number(s.inputs[1]))} = ${s.value}` : s.id === "rs" ? `Both checks hold, so r and s are ${(s.value as number[]).map(N).join(" and ")}` : s.id === "split" ? `Two numbers with sum ${N(Number(s.inputs[0]))} and product a × c: ${(s.value as number[]).map(N).join(" and ")}` : s.id === "factors" ? `Group in pairs and take out common factors: ${s.inputs[0]} = ${s.value}` : `Each bracket equal to 0: x = ${(s.value as number[]).map(Q).join(" or x = ")}`),
    domain: [[0, 1], [1, 4], [-6, 6], [1, 4], [-6, 6]],
    cap: 400,
    // level@1 (grade7-teaching@1): a learner below Grade 9 is not asked this family's problems
    grade: () => 9,
    difficulty: ([k, m, p, n, q]) => (k === 0 && p > 0 && q > 0 ? 1 : k === 0 || m * n <= 3 ? 2 : 3),
    teach: {
      idea: "If ax² + bx + c = (mx + p)(nx + q), then a × c = (mn)(pq) = (mq)(np), and b = mq + np. So bx splits into two parts whose product is ac.",
      method: "Find two numbers with sum b and product a × c. Write bx as the sum of those two terms, group the four terms in pairs, take out the common factor of each pair, and then the common bracket.",
      alternatives: [
        { id: "list", title: "List the factor pairs of ac", kind: "procedural", text: ["Write all pairs of whole numbers whose product is a × c (with signs).", "Pick the pair that adds up to b."] },
      ],
    },
    limits: "Non-monic trinomials (mx + p)(nx + q) with m, n up to 4; factorising with identities and the synthetic-division method are in other families.",
  },
  // ============================================================ gap@1: GCD and LCM of polynomials (more, and GCD × LCM)
  {
    id: "algcd3",
    arity: 5,
    title: "GCD of cubics, and of three polynomials",
    competency: GL,
    type: "exact",
    mc: true,
    // [kind, a, b, c, d]: kind 0 GCD of (x+a)(x+b)(x+c) and (x+a)(x+b)(x+d); kind 1 GCD of (x+a)(x+b), (x+a)(x+c) and
    // (x+a)(x+b)(x+d)
    parse: none,
    reject: (pp) => {
      if (!inR(pp, [[0, 1], [-5, 5], [-5, 5], [-5, 5], [-5, 5]])) return "Factors x + a … x + d with a, b, c, d from −5 to 5.";
      const [k, a, b, c, d] = pp;
      if ([a, b, c, d].includes(0) || new Set([a, b, c, d]).size !== 4) return "Four different non-zero numbers.";
      return k === 0 && !(a < b && c < d) ? "Each pair once (a < b and c < d)." : null;
    },
    prompt: (pp) => (pp[0] === 0 ? `Find the GCD of ${gcdPolys(pp).map((P) => pl(P)).join(" and ")}.` : `Find the GCD of ${gcdPolys(pp).map((P) => pl(P)).join(", ")}.`).replace(/, ([^,]*)\.$/, " and $1."),
    solve: ([k, a, b, c, d]) => {
      const ans = k === 0 ? `(${pl([1, a])})(${pl([1, b])})` : pl([1, a]);
      // arith-ops@2: each factorisation checked against the polynomial: a quadratic's two numbers by their product and sum,
      // a cubic's three by the number term and the x² coefficient
      const w = calc(GL);
      if (k === 0) {
        tripleWork(w, "1", a, b, c);
        tripleWork(w, "2", a, b, d);
      } else {
        pairWork(w, "1", a, b);
        pairWork(w, "2", a, c);
        tripleWork(w, "3", a, b, d);
      }
      return { steps: [...w.steps, st("factorise", "factorise", FAC, [k], k === 0 ? `(${pl([1, a])})(${pl([1, b])})(${pl([1, c])}), (${pl([1, a])})(${pl([1, b])})(${pl([1, d])})` : `(${pl([1, a])})(${pl([1, b])}), (${pl([1, a])})(${pl([1, c])}), (${pl([1, a])})(${pl([1, b])})(${pl([1, d])})`), st("common", "compare", GL, [], ans)], answer: ans };
    },
    // independent: the zeros all the polynomials share, found by searching −20 … 20, give the monic GCD
    validate: (pp, v) => {
      const Ps = gcdPolys(pp);
      const common = [...Array(41).keys()].map((i) => i - 20).filter((t) => Ps.every((P) => horner(P, t) === 0));
      return common.length > 0 && [-1.3, 0.6, 2.2, 3.7].every((x) => close(at(v, x), common.reduce((s, z) => s * (x - z), 1)));
    },
    bugs: ([k, a, b, c, d]) =>
      k === 0
        ? [
            B("one-common-factor", "procedural", GL, "Only one shared factor was taken; both polynomials also share a second factor, and the GCD takes every common factor.", pl([1, a])),
            B("lcm-instead", "conceptual", GL, "Every factor was multiplied together: that is the LCM; the GCD keeps only the factors they share.", `(${pl([1, a])})(${pl([1, b])})(${pl([1, c])})(${pl([1, d])})`),
          ]
        : [
            B("two-only", "procedural", GL, "The common factors of the first and last polynomials only were taken; the GCD must divide all three.", `(${pl([1, a])})(${pl([1, b])})`),
            B("factor-sign", "procedural", FAC, "A factor was written with the wrong sign; check by expanding the brackets back.", pl([1, -a])),
          ],
    distractors: ([k, a, b, c]) => [pl([1, -b]), `(${pl([1, a])})(${pl([1, c])})`, pl([1, a + 1])],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "factorise": ["Factorising writes an expression as a product of simpler brackets, so shared parts can be seen."], "common": ["The greatest common divisor is made of the factors that appear in all of them."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "factorise" ? `Factorise each: ${s.value}` : `The factors in all of them: ${s.value}`),
    domain: [[0, 1], [-5, 5], [-5, 5], [-5, 5], [-5, 5]],
    cap: 300,
    difficulty: ([k, a, b]) => (k === 0 && a > 0 && b > 0 ? 2 : 3),
    teach: {
      idea: "The GCD of several polynomials is the product of the factors common to ALL of them, each with the smallest power in which it appears.",
      method: "Factorise every polynomial completely (try small numbers as zeros for the cubics), list the factors, and multiply those that appear in every list.",
      alternatives: [
        { id: "two-at-a-time", title: "Two at a time", kind: "procedural", text: ["Find the GCD of the first two polynomials.", "Then find the GCD of that result and the third polynomial."] },
      ],
    },
    limits: "Monic cubics and quadratics with whole-number zeros from −5 to 5.",
  },
  {
    id: "alglp",
    arity: 4,
    title: "Using GCD × LCM = the product of two polynomials",
    competency: GL,
    type: "exact",
    mc: true,
    // [kind, a, b, c]: p = (x+a)(x+b), q = (x+a)(x+c), GCD x + a, LCM (x+a)(x+b)(x+c); kind 0 find q from p, GCD, LCM;
    // kind 1 find the LCM from the product and the GCD
    parse: none,
    reject: (pp) => (!inR(pp, [[0, 1], [-6, 6], [-6, 6], [-6, 6]]) || pp.slice(1).includes(0) || new Set(pp.slice(1)).size !== 3 || pp[2] >= pp[3] ? "Different non-zero a, b, c from −6 to 6 with b < c." : null),
    prompt: ([k, a, b, c]) =>
      k === 0
        ? `The GCD of two polynomials p(x) and q(x) is ${pl([1, a])} and their LCM is ${pl(mulP(mulP([1, a], [1, b]), [1, c]))}. If p(x) = ${pl(mulP([1, a], [1, b]))}, use GCD × LCM = p(x) × q(x) to find q(x).`
        : `Two polynomials have GCD ${pl([1, a])}, and their product is ${pl(mulP(mulP([1, a], [1, b]), mulP([1, a], [1, c])))}. Use GCD × LCM = (product of the polynomials) to find their LCM.`,
    solve: ([k, a, b, c]) =>
      k === 0
        // arith-ops@2: GCD × LCM coefficient by coefficient, and q(x)'s two numbers checked by their product and sum
        ? { steps: [st("relation", "rewrite", GL, [], "q(x) = GCD × LCM ÷ p(x)"), ...((w) => (linTimesWork(w, a, mulP(mulP([1, a], [1, b]), [1, c])), w.steps))(calc(GL)), ...((w) => (pairWork(w, "1", a, c), w.steps))(calc(GL)), st("divide", "polynomial-divide", POLY, [pl(mulP(mulP([1, a], [1, a]), mulP([1, b], [1, c])))], pl(mulP([1, a], [1, c])))], answer: pl(mulP([1, a], [1, c])) }
        // arith-ops@2: the product divided by x + a synthetically (r = −a), one product and one sum at a time
        : { steps: [st("relation", "rewrite", GL, [], "LCM = product ÷ GCD"), ...((w) => (synthWork(w, mulP(mulP([1, a], [1, b]), mulP([1, a], [1, c])), -a), w.steps))(calc(GL)), st("divide", "polynomial-divide", POLY, [pl([1, a])], pl(mulP(mulP([1, a], [1, b]), [1, c])))], answer: pl(mulP(mulP([1, a], [1, b]), [1, c])) },
    // independent: by zeros: kind 0, the answer must be a monic quadratic whose zeros with p's give exactly the given GCD
    // and LCM; kind 1, the answer must be the monic cubic through the different zeros of the product (found by search)
    validate: ([k, a, b, c], v) => {
      const zs = (P: number[]) => [...Array(41).keys()].map((i) => i - 20).filter((t) => horner(P, t) === 0);
      if (k === 1) {
        const prod = mulP(mulP([1, a], [1, b]), mulP([1, a], [1, c]));
        const z = zs(prod);
        return z.length === 3 && [-1.4, 0.7, 2.3, 3.1].every((x) => close(at(v, x), z.reduce((s, r) => s * (x - r), 1)));
      }
      const cs = coeffsOf(v, 4);
      if (!cs || !close(cs[2], 1) || !close(cs[3], 0)) return false;
      const qz = zs([cs[2], cs[1], cs[0]].map((t) => Math.round(t)));
      const pz = zs(mulP([1, a], [1, b]));
      const common = qz.filter((t) => pz.includes(t));
      const all = [...new Set([...qz, ...pz])];
      return qz.length === 2 && common.length === 1 && common[0] === -a && all.length === 3 && all.includes(-b) && all.includes(-c);
    },
    bugs: ([k, a, b, c]) =>
      k === 0
        ? [
            B("lcm-over-p", "procedural", GL, "The LCM was divided by p(x) but not multiplied by the GCD; q(x) = GCD × LCM ÷ p(x).", pl([1, c])),
            B("lcm-over-gcd", "procedural", GL, "The LCM was divided by the GCD; that gives the factors that are not shared, not q(x).", pl(mulP([1, b], [1, c]))),
          ]
        : [
            B("divided-twice", "procedural", GL, "The product was divided by the GCD twice; LCM = product ÷ GCD, once.", pl(mulP([1, b], [1, c]))),
            B("product-as-lcm", "conceptual", GL, "The product itself was given; it contains the common factor twice, while the LCM contains it once.", pl(mulP(mulP([1, a], [1, b]), mulP([1, a], [1, c])))),
          ],
    distractors: ([k, a, b, c]) => (k === 0 ? [pl(mulP([1, -a], [1, c])), pl(mulP([1, a], [1, b + c]))] : [pl(mulP(mulP([1, -a], [1, b]), [1, c])), pl(mulP(mulP([1, a], [1, b]), [1, -c]))]),
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "relation": ["For two polynomials, GCD × LCM = the product of the two, so the unknown one is GCD × LCM divided by the known one."], "divide": ["Doing the division gives the missing polynomial."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "relation" ? `Rearrange: ${s.value}` : `Dividing gives ${s.value}`),
    domain: [[0, 1], [-6, 6], [-6, 6], [-6, 6]],
    cap: 300,
    difficulty: ([k, a]) => (k === 1 ? 2 : a > 0 ? 2 : 3),
    teach: {
      idea: "For two polynomials, GCD × LCM = p(x) × q(x) (up to a constant factor): the shared factors are counted once in each of GCD and LCM, and twice in the product.",
      method: "Rearrange the relation for what is unknown (q = GCD × LCM ÷ p, or LCM = product ÷ GCD) and divide by factorising or by long division.",
      alternatives: [
        { id: "factors", title: "Count the factors", kind: "conceptual", text: ["Write p, GCD and LCM as products of brackets.", "q must contain the GCD's factors and the LCM's factors that p does not have."] },
      ],
    },
    limits: "Two monic quadratics with one common linear factor; constant factors are taken as 1.",
  },
  // ============================================================ gap@1: operations on rational expressions
  {
    id: "alrop",
    arity: 5,
    title: "Multiplying, dividing, adding and subtracting rational expressions",
    competency: RATX,
    type: "tuple",
    mc: true,
    // kind 0: (x+a)(x+b)/(x+c) × (x+c)/((x+b)(x+d)); kind 1: (x+a)(x+b)/((x+c)(x+d)) ÷ (x+b)/(x+c) — both (x+a)/(x+d):
    // give (a, d). kind 2: c/(x+a) + d/(x+b); kind 3: c/(x+a) − d/(x+b) — numerator mx + n over (x+a)(x+b): give (m, n)
    parse: none,
    reject: (pp) => {
      if (!inR(pp, [[0, 3], [-6, 6], [-6, 6], [-6, 6], [-6, 6]])) return "Small whole numbers from −6 to 6.";
      const [k, a, b, c, d] = pp;
      if (k <= 1) return [a, b, c, d].includes(0) || new Set([a, b, c, d]).size !== 4 ? "Four different non-zero numbers." : null;
      return a === 0 || b === 0 || a === b || c < 1 || d < 1 || (k === 3 && c === d) || a > b ? "Two different poles (a < b) and numerators from 1 to 6." : null;
    },
    prompt: ([k, a, b, c, d]) => {
      if (k === 0) return `Simplify (${pl(mulP([1, a], [1, b]))})/(${pl([1, c])}) × (${pl([1, c])})/(${pl(mulP([1, b], [1, d]))}). The result can be written as (x + p)/(x + q): give (p, q).`;
      if (k === 1) return `Simplify (${pl(mulP([1, a], [1, b]))})/(${pl(mulP([1, c], [1, d]))}) ÷ (${pl([1, b])})/(${pl([1, c])}). The result can be written as (x + p)/(x + q): give (p, q).`;
      return `Write ${c}/(${pl([1, a])}) ${k === 2 ? "+" : "−"} ${d}/(${pl([1, b])}) as a single fraction with denominator (${pl([1, a])})(${pl([1, b])}). Its numerator is mx + n: give (m, n).`;
    },
    solve: ([k, a, b, c, d]) =>
      k <= 1
        // arith-ops@2: the two factorisations' numbers checked by their product and sum
        ? { steps: [...((w) => (pairWork(w, "1", a, b), k === 0 ? pairWork(w, "2", b, d) : pairWork(w, "2", c, d), w.steps))(calc(RATX)), st("factorise", "factorise", FAC, [k], k === 0 ? `(${pl([1, a])})(${pl([1, b])}) and (${pl([1, b])})(${pl([1, d])})` : `(${pl([1, a])})(${pl([1, b])}) and (${pl([1, c])})(${pl([1, d])})`), st(k === 0 ? "cancel" : "invert", k === 0 ? "cancel-factors" : "multiply-reciprocal", RATX, [k], `(${pl([1, a])})/(${pl([1, d])})`)], answer: tup(a, d) }
        // arith-ops@2: each product and each sum or difference of the numerator is its own step
        : { steps: [st("common", "common-denominator", RATX, [c, b, d, a], `${c}(${pl([1, b])}) ${k === 2 ? "+" : "−"} ${d}(${pl([1, a])})`), ...((w) => (ropWork(w, [k, a, b, c, d]), w.steps))(calc(RATX)), st("collect", "collect-coefficients", SIMP, [], pl([k === 2 ? c + d : c - d, k === 2 ? c * b + d * a : c * b - d * a]))], answer: tup(k === 2 ? c + d : c - d, k === 2 ? c * b + d * a : c * b - d * a) },
    // independent: the answer's fraction must equal the original expression at three points
    validate: ([k, a, b, c, d], v) => {
      const t = nums(v);
      if (!t || t.length !== 2) return false;
      return [0.37, 1.91, 7.3].every((x) => {
        const orig = k === 0 ? (((x + a) * (x + b)) / (x + c)) * ((x + c) / ((x + b) * (x + d))) : k === 1 ? (((x + a) * (x + b)) / ((x + c) * (x + d))) / ((x + b) / (x + c)) : c / (x + a) + (k === 2 ? 1 : -1) * (d / (x + b));
        const mine = k <= 1 ? (x + t[0]) / (x + t[1]) : (t[0] * x + t[1]) / ((x + a) * (x + b));
        return close(orig, mine);
      });
    },
    bugs: ([k, a, b, c, d]) =>
      k <= 1
        ? [B("zero-for-number", "procedural", FAC, `The zeros were written instead of the numbers in the brackets: x ${a < 0 ? "−" : "+"} ${Math.abs(a)} has p = ${N(a)}, not ${N(-a)}.`, tup(-a, -d)), ...(k === 1 ? [B("inverted-first", "procedural", RATX, "The first fraction was turned upside down instead of the second; dividing by a fraction multiplies by the second one inverted.", tup(d, a))] : [])]
        : ((own: Bug[]) => [...own, ...slipBug((w) => ropWork(w, [k, a, b, c, d]), tup(k === 2 ? c + d : c - d, k === 2 ? c * b + d * a : c * b - d * a), own, "sign", { type: "tuple", probe: false })])(keepBugs([
            B("cross-swapped", "procedural", RATX, `Each numerator was multiplied by its own denominator's number; ${c}/(${pl([1, a])}) becomes ${c}(${pl([1, b])}) over the common denominator — it is multiplied by the OTHER bracket.`, c === d && k === 2 ? null : tup(k === 2 ? c + d : c - d, k === 2 ? c * a + d * b : c * a - d * b)),
            ...(k === 3 ? [B("minus-not-distributed", "procedural", INTADD, `The minus sign was applied to ${d}x only; −${d}(${pl([1, a])}) = −${d}x ${a > 0 ? "−" : "+"} ${Math.abs(d * a)}.`, tup(c - d, c * b + d * a))] : []),
          ])),
    distractors: ([k, a, b, c, d]) => (k <= 1 ? [tup(d, a), tup(a, b), tup(a + d, d)] : [tup(c * d, c * b + d * a), tup(k === 2 ? c + d : c - d, c + d), tup(k === 2 ? c + d + 1 : c - d + 1, k === 2 ? c * b + d * a : c * b - d * a), tup(k === 2 ? c + d : c - d, (k === 2 ? c * b + d * a : c * b - d * a) + 1)]),
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "factorise": ["Factorising writes an expression as a product of simpler brackets, so shared parts can be seen."], "cancel": ["A factor on both the top and the bottom divides out."], "invert": ["Dividing by a fraction is multiplying by it turned upside down."], "common": ["Fractions can only be added when their bottoms are the same, so each top is multiplied to match."], "collect": ["Like terms in the top are collected."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "factorise" ? `Factorise: ${s.value}` : s.id === "cancel" ? `Cancel the factors in both the top and the bottom: ${s.value}` : s.id === "invert" ? `Multiply by the second fraction turned upside down and cancel: ${s.value}` : s.id === "common" ? `Over the common denominator the numerator is ${s.value}` : `Collect terms: ${s.value}`),
    domain: [[0, 3], [-6, 6], [-6, 6], [-6, 6], [-6, 6]],
    cap: 400,
    difficulty: ([k]) => (k === 2 ? 1 : k === 0 ? 2 : 3),
    teach: {
      idea: "Rational expressions follow the rules of fractions: multiply tops and bottoms, divide by multiplying by the reciprocal, and add or subtract over a common denominator. Only common FACTORS cancel.",
      method: "Factorise every numerator and denominator first. For × and ÷ cancel the shared brackets; for + and − multiply each numerator by the other denominator's bracket, then collect terms.",
      alternatives: [
        { id: "number-check", title: "Check with a number", kind: "conceptual", text: ["Put x = 1 (or another value that does not make a denominator 0) into the question and into your answer.", "Both must give the same number."] },
      ],
    },
    limits: "Expressions built from monic linear factors with whole numbers from −6 to 6; the answer is asked as numbers so that the unsimplified form cannot count.",
  },
  // ============================================================ gap@1: parameters from the discriminant
  {
    id: "aldisk",
    arity: 3,
    title: "The value of k for equal roots",
    competency: ZER,
    type: "fraction",
    mc: true,
    // [form, p, q]: form 0 px² + kx + q (k > 0); form 1 kx² + px + q; form 2 px² + qx + k
    parse: none,
    reject: ([f, p, q]) => {
      if (!inR([f, p, q], [[0, 2], [-12, 12], [-12, 12]])) return "Small whole coefficients from −12 to 12.";
      if (p === 0 || q === 0) return "Non-zero coefficients.";
      return f === 0 && (p < 1 || p > 6 || q < 1 || !isSq(p * q)) ? "p from 1 to 6 and q positive with pq a perfect square (so k is a whole number)." : null;
    },
    prompt: ([f, p, q]) => {
      const e = f === 0 ? `${pl([p, 0, 0])} + kx + ${q}` : f === 1 ? `kx² ${p < 0 ? "−" : "+"} ${Math.abs(p) === 1 ? "" : Math.abs(p)}x ${q < 0 ? "−" : "+"} ${Math.abs(q)}` : `${pl([p, q, 0])} + k`;
      return `For which ${f === 0 ? "positive " : ""}value of k does the equation ${e} = 0 have two equal (repeated) roots? (A fraction is fine.)`;
    },
    solve: ([f, p, q]) => {
      const k = f === 0 ? 2 * Math.sqrt(p * q) : f === 1 ? (p * p) / (4 * q) : (q * q) / (4 * p);
      // arith-ops@1: when k is a or c, b² (a negative b squared), 4 times the other coefficient and the division are steps
      const c = calc(ZER);
      if (f !== 0) { const [b, o] = f === 1 ? [p, q] : [q, p]; const bb = c.mul("b-squared", b, b); c.div("k-value", bb, c.mul("four-times", 4, o)); }
      const div = c.steps.splice(2);
      return { steps: [...c.steps, st("disc", "write", ZER, [f, p, q], f === 0 ? `k² − 4 × ${p} × ${q} = 0` : f === 1 ? `${p * p} − 4 × k × ${par(q)} = 0` : `${q * q} − 4 × ${p} × k = 0`), ...div, st("solve", "solve", LIN, [f], k)], answer: k };
    },
    // independent: with this k the quadratic's value at its turning point x = −b/(2a) must be 0 (a repeated root)
    validate: ([f, p, q], v) => {
      if (typeof v !== "number" || !Number.isFinite(v)) return false;
      const [A, Bc, C] = f === 0 ? [p, v, q] : f === 1 ? [v, p, q] : [p, q, v];
      if (A === 0) return false;
      const x = -Bc / (2 * A);
      return (f !== 0 || v > 0) && Math.abs(A * x * x + Bc * x + C) < 1e-9 * Math.max(1, Math.abs(C));
    },
    bugs: ([f, p, q]) => {
      const k = f === 0 ? 2 * Math.sqrt(p * q) : f === 1 ? (p * p) / (4 * q) : (q * q) / (4 * p);
      const w = (x: number) => (close(x, k) ? null : x);
      return keepBugs([
        B("four-dropped", "recall", ZER, "The 4 in b² − 4ac was left out.", f === 0 ? w(Math.sqrt(p * q)) : f === 1 ? w((p * p) / q) : w((q * q) / p)),
        B("discriminant-sign", "recall", ZER, "The discriminant was written b² + 4ac; it is b² − 4ac.", f === 0 ? null : f === 1 ? w(-(p * p) / (4 * q)) : w(-(q * q) / (4 * p))),
        ...(f === 0 ? [B("no-square-root", "procedural", SQRT, "k² was found but its square root was not taken.", w(4 * p * q))] : []),
      ]);
    },
    distractors: ([f, p, q]) => {
      const k = f === 0 ? 2 * Math.sqrt(p * q) : f === 1 ? (p * p) / (4 * q) : (q * q) / (4 * p);
      return [k + 1, 2 * k, k / 2].filter((x) => !close(x, k));
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "disc": ["A quadratic has equal roots exactly when its discriminant b² − 4ac is 0."], "solve": ["Solving that equation gives the value of k."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "disc" ? `Equal roots when the discriminant b² − 4ac = 0: ${s.value}` : `So k = ${Q(Number(s.value))}`),
    domain: [[0, 2], [-12, 12], [-12, 12]],
    cap: 300,
    difficulty: ([f]) => (f === 0 ? 1 : 2),
    teach: {
      idea: "A quadratic ax² + bx + c = 0 has two equal real roots exactly when its discriminant b² − 4ac is 0 (two different real roots when it is positive, none when negative).",
      method: "Write b² − 4ac with k in its place, set it equal to 0 and solve for k (take the positive square root if a positive k is asked).",
      alternatives: [
        { id: "perfect-square", title: "Make a perfect square", kind: "conceptual", text: ["Equal roots means the quadratic is a constant times (x − r)².", "For x² + kx + 9 that is (x + 3)² = x² + 6x + 9, so k = 6."] },
      ],
    },
    limits: "Equal roots only; conditions for real or no real roots (inequalities in k) are not here.",
  },
  // ============================================================ gap@1: area of a quadrilateral from its vertices
  {
    id: "alquad",
    arity: 8,
    title: "The area of a quadrilateral from its vertices",
    competency: PA,
    type: "fraction",
    mc: true,
    // [a1, b1, a2, b2, a3, b3, a4, b4]: A(−a1, −b1), B(a2, −b2), C(a3, b3), D(−a4, b4), one in each quadrant
    parse: none,
    reject: (p) => (!inR(p, [[1, 4], [1, 4], [1, 4], [1, 4], [1, 4], [1, 4], [1, 4], [1, 4]]) ? "One vertex in each quadrant with coordinates from 1 to 4 in size." : null),
    prompt: (p) => {
      const V = quadV(p);
      return `Find the area of the quadrilateral ABCD with vertices A${tup(...V[0])}, B${tup(...V[1])}, C${tup(...V[2])} and D${tup(...V[3])}, in square units.`;
    },
    solve: (p) => {
      const V = quadV(p), S = quadS(V);
      // exposed@4: the shoelace sum one operation at a time: for each pair of corners in turn, xᵢ × yⱼ and xⱼ × yᵢ with their
      // signs, their difference, then the running total; the method's step then states the sum with the coordinates as given
      const c = calc(PA);
      let run = 0;
      V.forEach((P, i) => {
        const Q2 = V[(i + 1) % 4];
        const d = c.sub(`term${i + 1}`, c.mul(`down${i + 1}`, P[0], Q2[1]), c.mul(`up${i + 1}`, Q2[0], P[1]));
        run = i === 0 ? d : c.add(`total${i + 1}`, run, d);
      });
      return { steps: [...c.steps, st("sum", "evaluate", PA, V.flat(), S), st("half", "divide", TAREA, [S, 2], Math.abs(S) / 2)], answer: Math.abs(S) / 2 };
    },
    // independent: split ABCD into the four triangles OAB, OBC, OCD, ODA (the origin is inside) and find each by Pick's
    // theorem
    validate: (p, v) => {
      const V = quadV(p);
      const O: P2 = [0, 0];
      return typeof v === "number" && close(v, [0, 1, 2, 3].reduce((s, i) => s + pickArea([O, V[i], V[(i + 1) % 4]]), 0));
    },
    bugs: (p) => {
      const V = quadV(p);
      const S = Math.abs(quadS(V));
      const crossed = Math.abs(quadS([V[0], V[2], V[1], V[3]])) / 2;
      const fwd = Math.abs(V.reduce((s, P, i) => s + P[0] * V[(i + 1) % 4][1], 0)) / 2;
      return keepBugs([
        B("no-half", "procedural", TAREA, "The ½ in front of the formula was left out.", S),
        B("not-in-order", "procedural", PA, "The vertices were not taken in order round the quadrilateral (A, C, B, D); go round the boundary A → B → C → D.", crossed !== S / 2 ? crossed : null),
        B("forward-only", "procedural", PA, "Only the products x₁y₂, x₂y₃, x₃y₄, x₄y₁ were added; the products the other way round must be taken away.", fwd !== S / 2 ? fwd : null),
      ]);
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "sum": ["Going round the corners in order, this formula gives twice the area of the shape from its coordinates."], "half": ["The area is half of that number, without its sign."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "sum" ? `(x₁y₂ − x₂y₁) + (x₂y₃ − x₃y₂) + (x₃y₄ − x₄y₃) + (x₄y₁ − x₁y₄) = ${N(Number(s.value))}` : `Area = ½ × |${N(Number(s.inputs[0]))}| = ${Q(Number(s.value))}`),
    figure: (p) => {
      const V = quadV(p);
      return { type: "plane", points: V.map((P, i) => [P[0], P[1], "ABCD"[i]]), segments: V.map((P, i) => [P, V[(i + 1) % 4]]), range: 5 };
    },
    domain: [[1, 4], [1, 4], [1, 4], [1, 4], [1, 4], [1, 4], [1, 4], [1, 4]],
    cap: 300,
    decimals: true,
    range: [0, Infinity],
    difficulty: (p) => (Math.abs(quadS(quadV(p))) % 2 === 0 ? 2 : 3),
    word: (p) => {
      const V = quadV(p);
      return `A farmer's field has corners at ${V.map((P) => tup(...P)).join(", ")} (in that order round the field) on a squared map. What is its area in square units of the map?`;
    },
    teach: {
      idea: "Area = ½ |(x₁y₂ − x₂y₁) + (x₂y₃ − x₃y₂) + (x₃y₄ − x₄y₃) + (x₄y₁ − x₁y₄)| when the vertices are taken in order round the quadrilateral; it is the sum of the two triangles ABC and ACD.",
      method: "List the vertices in order (and the first again at the end), multiply across in both directions, take the difference, the absolute value and half.",
      alternatives: [
        { id: "two-triangles", title: "Split into two triangles", kind: "conceptual", text: ["Draw the diagonal AC: ABCD is triangle ABC plus triangle ACD.", "Find each area with the triangle formula and add."] },
      ],
    },
    limits: "Quadrilaterals with one vertex in each quadrant (so the vertices in order go round the origin); whole-number coordinates up to 4 in size.",
  },
  // ============================================================ gap@1: linear growth and decay; infinitely many solutions
  {
    id: "alpred",
    arity: 4,
    title: "Steady increase or decrease: a rule to predict",
    competency: L2,
    type: "integer",
    mc: true,
    // [ctx, S, r, T]: a quantity starting at S and changing by r each step (ctx 0–3 increase, 4–7 decrease); value after T
    parse: none,
    reject: (p) => {
      if (!inR(p, [[0, 7], [20, 200], [2, 15], [2, 12]])) return "A start from 20 to 200, a steady change of 2 to 15 per step, after 2 to 12 steps.";
      const [c, S, r, T] = p;
      return c >= 4 && S - r * T <= 0 ? "The amount must stay above 0." : c === 7 && S > 100 ? "A battery charge is at most 100%." : null;
    },
    prompt: ([c, S, r, T]) => `${PRED[c].say(S, r, nm(S + r))} Write a rule (an expression in t) for the ${PRED[c].what} after t ${PRED[c].unit}, and use it to find the ${PRED[c].what} after ${T} ${PRED[c].unit}${PRED[c].ask}.`,
    solve: ([c, S, r, T]) => {
      const sg = c >= 4 ? -1 : 1;
      // step-skill@3: using the rule is two calculations, the change after T steps (r × T) and then the start plus or minus
      // it, each labelled with the arithmetic it uses, so recovery can check the one that slipped
      return { steps: [st("model", "write", L2, [S, sg * r], pl([sg * r, S], "t")), st("change", "multiply", workedStepSkill("multiply", L2, r, T), [r, T], r * T), st("predict", sg < 0 ? "subtract" : "add", workedStepSkill(sg < 0 ? "subtract" : "add", L2, S, r * T), [S, r * T], S + sg * r * T)], answer: S + sg * r * T };
    },
    // independent: step through the T steps one at a time
    validate: ([c, S, r, T], v) => {
      let x = S;
      for (let i = 0; i < T; i++) x += c >= 4 ? -r : r;
      return v === x;
    },
    bugs: ([c, S, r, T]) => {
      const sg = c >= 4 ? -1 : 1;
      return keepBugs([
        B("wrong-direction", "conceptual", L2, c >= 4 ? "The steady change was added; the amount goes DOWN each step, so the number multiplying t is negative." : "The steady change was taken away; the amount goes UP each step.", S - sg * r * T > 0 ? S - sg * r * T : null),
        B("start-left-out", "conceptual", L2, "Only the change r × t was worked out; the rule also needs the starting amount added on.", sg * r * T),
        B("one-step-short", "procedural", L2, `The change was counted ${T - 1} times; after ${T} ${PRED[c].unit} it has happened ${T} times.`, S + sg * r * (T - 1)),
      ]);
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "model": ["A rule that fits the data lets us work out values we have not measured."], "change": ["The same change happens every step, so after t steps the total change is the change for one step times t."], "predict": ["Putting the new time into the rule gives the prediction."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "model" ? `The ${Number(s.inputs[1]) < 0 ? "decrease" : "increase"} is the same each step, so p(t) = ${s.value}`
      : s.id === "change" ? `The change after ${s.inputs[1]} steps: ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`
      : `${s.op === "subtract" ? "Take the change away from" : "Add the change to"} the start: ${s.inputs[0]} ${s.op === "subtract" ? "−" : "+"} ${s.inputs[1]} = ${N(Number(s.value))}`),
    domain: [[0, 7], [20, 200], [2, 15], [2, 12]],
    cap: 400,
    // money, heights, fares, books, water, candle length, debt and battery charge are never negative
    range: [0, Infinity],
    // level@1 (grade7-teaching@1): a learner below Grade 7 is not asked this family's problems
    grade: () => 7,
    difficulty: ([c, , , T]) => (c < 4 && T <= 6 ? 1 : c < 4 || T <= 6 ? 2 : 3),
    teach: {
      idea: "A quantity that changes by the same amount every step follows the rule p(t) = (start) + (change per step) × t; the change is negative for a steady decrease.",
      method: "Read the starting amount (the value when t = 0) and the change per step with its sign, write p(t) = start + change × t, and substitute the number of steps.",
      alternatives: [
        { id: "table", title: "Make a table", kind: "procedural", text: ["Write t = 0, 1, 2, 3 and the amount each time: the amounts go up (or down) by the same step.", "The pattern start + step × t gives every row; use it for the t asked."] },
      ],
    },
    limits: "Whole-number starts and steps; when the amount would reach 0 the question is not asked.",
  },
  {
    id: "alinf",
    arity: 5,
    title: "Solutions of a linear equation in two variables",
    competency: L2,
    type: "choice",
    // [a, b, x0, y0, m]: ax + by = a x0 + b y0; the first person offers (x0, y0) (right when m is 0 or 1, else y0 + 1),
    // the second (x0 + b, y0 − a) (right when m is 0 or 2, else y − a + 1)
    parse: none,
    reject: (p) => (!inR(p, [[1, 6], [1, 6], [0, 5], [0, 6], [0, 3]]) || gcd(p[0], p[1]) !== 1 ? "ax + by = c with a, b from 1 to 6 (no common factor) and two offered pairs." : null),
    prompt: (p) => {
      const [a, b, x0, y0] = p;
      const [K, R] = infPairs(p);
      const [n1, n2] = infNames(p);
      return `For the equation ${eq2(a, b, a * x0 + b * y0)}, ${n1} says (${N(K[0])}, ${N(K[1])}) is a solution and ${n2} says (${N(R[0])}, ${N(R[1])}) is a solution. Who is right?`;
    },
    choices: (p) => {
      const [n1, n2] = infNames(p);
      return ["Both are right: an equation like this has infinitely many solutions", `Only ${n1} is right`, `Only ${n2} is right`, "Neither is right"];
    },
    solve: (p) => ({ steps: [st("substitute", "substitute", L2, [p[0], p[1]], p[4])], answer: p[4] }),
    // independent: substitute each pair into the equation
    validate: (p, v) => {
      const [a, b, x0, y0] = p;
      const c = a * x0 + b * y0;
      const [K, R] = infPairs(p);
      const k = a * K[0] + b * K[1] === c;
      const r = a * R[0] + b * R[1] === c;
      return v === (k && r ? 0 : k ? 1 : r ? 2 : 3);
    },
    bugs: (p) => [p[4] === 0 ? B("one-solution-only", "conceptual", L2, "A linear equation in two variables was thought to have only one solution, so a second, different pair was rejected; there are infinitely many pairs, all on one straight line.", 1) : B("not-substituted", "procedural", L2, "A pair was accepted without substituting it into the equation; put x and y in and check that both sides are equal.", 0)],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "substitute": ["A pair is a solution only if it makes the equation true, so we test each pair."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => `Substitute each pair into the equation: ${["both make it true", "only the first does", "only the second does", "neither does"][Number(s.value)]}`,
    domain: [[1, 6], [1, 6], [0, 5], [0, 6], [0, 3]],
    cap: 300,
    // level@1 (grade7-teaching@1): a learner below Grade 9 is not asked this family's problems
    grade: () => 9,
    difficulty: ([, , , , m]) => (m === 0 ? 2 : m === 3 ? 3 : 1),
    teach: {
      idea: "A linear equation in two variables has infinitely many solutions: each value of x gives one y. All the solutions lie on one straight line.",
      method: "To test a pair, substitute x and y and check that the left side equals the right side. Finding one solution does not rule out others.",
      alternatives: [
        { id: "step-along", title: "Step along the line", kind: "conceptual", text: ["From one solution (x, y) of ax + by = c, the pair (x + b, y − a) is also a solution: ab is added and taken away.", "Repeating this gives as many solutions as you like."] },
      ],
    },
    limits: "Positive coefficients up to 6 and small whole-number pairs.",
  },
  // ============================================================ gap@1: the named methods for a pair of linear equations
  {
    id: "almeth",
    arity: 7,
    title: "Substitution, elimination and cross-multiplication: the key step",
    competency: SYS,
    type: "choice",
    // [m, a1, b1, a2, b2, x, y]: m 0 substitution (b1 = 1), 1 elimination of y, 2 cross-multiplication
    parse: none,
    reject: (p) => {
      if (!inR(p, [[0, 2], [1, 5], [-4, 4], [1, 5], [-4, 4], [-5, 5], [-5, 5]])) return "Two equations with small whole coefficients and a whole-number solution.";
      return methOk(p) ? null : "Both equations contain y (with positive y coefficients for elimination, so both multipliers are positive), the lines cross, and the four options are different with only one giving the solution.";
    },
    prompt: (p) => {
      const [m, a1, b1, a2, b2, x, y] = p;
      const c1 = a1 * x + b1 * y;
      const c2 = a2 * x + b2 * y;
      if (m === 0) return `Solve ${eq2(a1, b1, c1)} and ${eq2(a2, b2, c2)} by substitution: make y the subject of the first equation and substitute it into the second. Which equation in x do you get after simplifying?`;
      if (m === 1) return `Solve ${eq2(a1, b1, c1)} … (1) and ${eq2(a2, b2, c2)} … (2) by elimination: multiply (1) by ${N(b2)} and (2) by ${N(b1)}, then subtract (2) from (1) to eliminate y. Which equation in x do you get?`;
      return `Solve ${lin([[a1, "x"], [b1, "y"], [-c1, ""]])} = 0 and ${lin([[a2, "x"], [b2, "y"], [-c2, ""]])} = 0 by cross-multiplication. Which is the correct cross-multiplication statement?`;
    },
    choices: (p) => perm(p, 4).map((i) => methOpts(p)[i].text),
    solve: (p) => {
      // exposed@4: the division that the method's equation leaves is its own step: kx = r gives x = r ÷ k; the
      // cross-multiplication ratios give x = (x's denominator) ÷ (the last denominator), and y the same way
      const [m, a1, b1, a2, b2, x, y] = p;
      const c1 = a1 * x + b1 * y, c2 = a2 * x + b2 * y;
      const D = a1 * b2 - a2 * b1;
      const k = m === 0 ? a2 - b2 * a1 : D, r = m === 0 ? c2 - b2 * c1 : c1 * b2 - c2 * b1;
      const divs: Step[] = m === 2 ? [st("x-value", "divide", SYS, [b1 * -c2 - b2 * -c1, D], x), st("y-value", "divide", SYS, [-c1 * a2 + c2 * a1, D], y)] : [st("x-value", "divide", SYS, [r, k], x)];
      return { steps: [st("method", "rewrite", SYS, [m], methOpts(p)[0].text), ...divs, st("solve", "solve", LIN, [], tup(x, y))], answer: perm(p, 4).indexOf(0) };
    },
    // independent: solve the chosen option for x (and y), and substitute into both original equations
    validate: (p, v) => {
      if (typeof v !== "number") return false;
      const opts = perm(p, 4).map((i) => methOpts(p)[i]);
      const good = opts.map((o) => {
        const [a1, b1, a2, b2, x, y] = p.slice(1);
        const c1 = a1 * x + b1 * y;
        const c2 = a2 * x + b2 * y;
        const [X, Y] = o.sol(c1);
        return Number.isFinite(X) && Number.isFinite(Y) && close(a1 * X + b1 * Y, c1) && close(a2 * X + b2 * Y, c2);
      });
      return good[v] === true && good.filter(Boolean).length === 1;
    },
    bugs: (p) => methOpts(p).slice(1).map((o, j) => B(o.id, "procedural", p[0] === 1 ? SYS : p[0] === 0 ? LIN : SYS, o.says, perm(p, 4).indexOf(j + 1))),
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = {
        "method": ["Using one equation to replace a letter in the other leaves one equation with one unknown."],
        "x-value": ["The number in front of x multiplies x, so divide by it to get x alone. With cross-multiplication, x is its denominator divided by the last denominator. Two negatives give a positive; a negative and a positive give a negative."],
        "y-value": ["In the same way, y is its denominator divided by the last denominator. Watch the signs: two negatives give a positive."],
        "solve": ["Solving it and putting the answer back gives both unknowns."],
      };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => {
      const pn = (v: number) => (v < 0 ? `(${N(v)})` : N(v));
      if (s.id === "x-value" || s.id === "y-value") return `${s.id[0]} = ${N(Number(s.inputs[0]))} ÷ ${pn(Number(s.inputs[1]))} = ${N(Number(s.value))}`;
      return s.id === "method" ? `${["Substituting", "Eliminating y", "Cross-multiplying"][Number(s.inputs[0])]} gives ${s.value}` : `which leads to the solution ${s.value}`;
    },
    domain: [[0, 2], [1, 5], [-4, 4], [1, 5], [-4, 4], [-5, 5], [-5, 5]],
    cap: 450,
    difficulty: ([m]) => (m === 0 ? 1 : m === 1 ? 2 : 3),
    teach: {
      idea: "Substitution replaces y by an expression in x; elimination scales the equations so that one variable has equal coefficients and subtracts; cross-multiplication uses x/(b₁c₂ − b₂c₁) = y/(c₁a₂ − c₂a₁) = 1/(a₁b₂ − a₂b₁) for a₁x + b₁y + c₁ = 0.",
      method: "Follow the method step by step: write the expression or the multiplied equations in full, keep every sign (a bracket multiplies every term inside), and simplify to an equation in x alone (or the three ratios).",
      alternatives: [
        { id: "arrow", title: "The cross-multiplication arrows", kind: "procedural", text: ["Write the coefficients b₁, c₁, a₁, b₁ above b₂, c₂, a₂, b₂.", "Each denominator is (down-right product) − (up-right product) of a neighbouring pair: b₁c₂ − b₂c₁, then c₁a₂ − c₂a₁, then a₁b₂ − a₂b₁."] },
      ],
    },
    limits: "The key step of each named method as a choice; writing out a whole solution by a named method is marked by an educator.",
  },
  {
    id: "alkcase",
    arity: 6,
    title: "The value of k for no solution or infinitely many",
    competency: SYS,
    type: "integer",
    mc: true,
    // [cs, a1, b1, c1, m, d]: second equation built from m × the first; cs 0: (m a1)x + ky = m c1 + d (no solution);
    // cs 1: (m a1)x + (m b1)y = k (infinitely many; d = 1); cs 2: kx + (m b1)y = m c1 + d (no solution)
    parse: none,
    reject: (p) => (!inR(p, [[0, 2], [1, 6], [-6, 6], [1, 12], [2, 4], [-3, 3]]) || p[2] === 0 || p[5] === 0 || (p[0] === 1 && p[5] !== 1) ? "a₁x + b₁y = c₁ and a second equation built from it with one unknown k." : null),
    prompt: ([cs, a1, b1, c1, m, d]) => {
      const e2 = cs === 0 ? `${pl([m * a1, 0], "x")} + ky = ${N(m * c1 + d)}` : cs === 1 ? `${eq2(m * a1, m * b1, 0).replace(/ = 0$/, "")} = k` : `kx ${m * b1 < 0 ? "−" : "+"} ${Math.abs(m * b1)}y = ${N(m * c1 + d)}`;
      return `For which value of k does the pair of equations ${eq2(a1, b1, c1)} and ${e2} have ${cs === 1 ? "infinitely many solutions" : "no solution"}?`;
    },
    solve: ([cs, a1, b1, c1, m]) => {
      const k = cs === 0 ? m * b1 : cs === 1 ? m * c1 : m * a1;
      // arith-ops@2: k is m times the first equation's coefficient: that product is its own step
      return { steps: [st("ratio", "compare", SYS, [cs], cs === 1 ? "a₁/a₂ = b₁/b₂ = c₁/c₂" : "a₁/a₂ = b₁/b₂ ≠ c₁/c₂"), ...((w) => (w.mul("k-value", m, cs === 0 ? b1 : cs === 1 ? c1 : a1), w.steps))(calc(SYS)), st("solve", "solve", LIN, [m], k)], answer: k };
    },
    // independent: put k back; no solution: the determinant is 0 and a point of the first line is not on the second;
    // infinitely many: two points of the first line both lie on the second
    validate: ([cs, a1, b1, c1, m, d], v) => {
      if (typeof v !== "number") return false;
      const [a2, b2, c2] = cs === 0 ? [m * a1, v, m * c1 + d] : cs === 1 ? [m * a1, m * b1, v] : [v, m * b1, m * c1 + d];
      const P1 = [0, c1 / b1];
      const P2 = [b1, (c1 - a1 * b1) / b1];
      const on = (P: number[]) => close(a2 * P[0] + b2 * P[1], c2);
      return cs === 1 ? on(P1) && on(P2) : close(a1 * b2 - a2 * b1, 0) && !on(P1);
    },
    bugs: ([cs, a1, b1, c1, m]) => {
      const k = cs === 0 ? m * b1 : cs === 1 ? m * c1 : m * a1;
      const w = (x: number) => (x === k || !Number.isInteger(x) ? null : x);
      return keepBugs([
        B("ratio-upside-down", "procedural", SYS, `The ratio was turned upside down: the second equation is ${m} times the first, so its coefficient is ${m} times as big, not ${m} times smaller.`, w((cs === 0 ? b1 : cs === 1 ? c1 : a1) / m)),
        B("coefficients-equal", "conceptual", SYS, "The two coefficients were made equal; the ratios a₁/a₂, b₁/b₂ (and c₁/c₂) must be equal to each other, not the coefficients.", w(cs === 0 ? b1 : cs === 1 ? c1 : a1)),
      ]);
    },
    distractors: ([cs, a1, b1, c1, m]) => {
      const k = cs === 0 ? m * b1 : cs === 1 ? m * c1 : m * a1;
      return [k + 1, -k, k + m].filter((x) => x !== k);
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "ratio": ["Two lines are parallel, with no solution, when the x and y coefficients are in the same ratio but the constants are not."], "solve": ["Making the coefficients match that ratio gives k."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "ratio" ? `Use ${s.value}` : `The second equation's coefficients are ${s.inputs[0]} times the first's, so k = ${N(Number(s.value))}`),
    domain: [[0, 2], [1, 6], [-6, 6], [1, 12], [2, 4], [-3, 3]],
    cap: 300,
    difficulty: ([cs, , b1]) => (cs === 1 ? 1 : b1 > 0 ? 2 : 3),
    teach: {
      idea: "a₁x + b₁y = c₁ and a₂x + b₂y = c₂ have no solution when a₁/a₂ = b₁/b₂ ≠ c₁/c₂ (parallel lines) and infinitely many when all three ratios are equal (the same line).",
      method: "Write the ratio condition for the case asked, put in the known coefficients, and solve the resulting equation for k. Check that the other ratio does (or does not) match.",
      alternatives: [
        { id: "multiple", title: "Spot the multiple", kind: "conceptual", text: ["If the known coefficients of the second equation are m times those of the first, the unknown one must be m times too.", "Then compare the constants: equal ratio → the same line; different → parallel lines."] },
      ],
    },
    limits: "The second equation is a multiple of the first with one unknown coefficient; conditions for a unique solution (k ≠ value) are not asked separately.",
  },
  {
    id: "alsysx",
    arity: 4,
    title: "Pairs of linear equations from ages, digits, speeds and rectangles",
    competency: SYS,
    type: "tuple",
    mc: true,
    // [kind, u, v, w]: 0 ages (son u, multiple v, w years ago), 1 digits (tens u, units v, w = 1), 2 boat (still water u,
    // stream v, w hours downstream), 3 rectangle (width u, length u + v, w = 1)
    parse: none,
    reject: (p) => (!inR(p, [[0, 3], [1, 20], [0, 15], [1, 5]]) || !sysxOk(p) ? "One of four kinds of problem with numbers in its own range." : null),
    prompt: (p) => sysxText(p),
    solve: (p) => {
      const [x, y] = sysxAns(p);
      return { steps: [st("model", "write", SYS, [p[0]], sysxEqs(p)), ...sysxWork(p), st("solve", "solve", SYS, [], tup(x, y))], answer: tup(x, y) };
    },
    // independent: the pair must satisfy both conditions as stated in the problem
    validate: (p, v) => {
      const t = nums(v);
      return !!t && t.length === 2 && sysxCheck(p, t[0], t[1]);
    },
    bugs: (p) => {
      const [kind, u, v, w] = p;
      const [x, y] = sysxAns(p);
      const out: Bug[] = [B("swapped", "procedural", SYS, "The two values were given in the wrong order; check the order the question asks for.", x !== y ? tup(y, x) : null)];
      if (kind === 0) {
        // x − w = v·y (the son's age not reduced) with x + y = S
        const yy = (x + y - w) / (v + 1);
        out.push(B("years-one-side", "procedural", SYS, `${w} ${w === 1 ? "year was" : "years were"} taken from the father's age only; ${w} ${w === 1 ? "year" : "years"} ago the son was younger too.`, Number.isInteger(yy) && yy !== y ? tup(x + y - yy, yy) : null));
      }
      if (kind === 2) out.push(B("not-halved", "procedural", SYS, "The stream's speed was taken as the difference of the two speeds; the downstream speed is u + v and the upstream speed u − v, so their difference is 2v.", tup(u, 2 * v)));
      if (kind === 3) {
        // l + w = P with l − w = v
        const P = 2 * (2 * u + v);
        out.push(B("half-perimeter", "conceptual", SYS, "The perimeter was taken as length + width; it is 2 × (length + width).", (P + v) % 2 === 0 ? tup((P + v) / 2, (P - v) / 2) : null));
      }
      return keepBugs(out);
    },
    distractors: (p) => {
      const [x, y] = sysxAns(p);
      return [tup(x + 1, y - 1), tup(x, y + 1), tup(x - 1, y)];
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "model": ["Letters for the two unknowns turn the two facts in the story into two equations."], "solve": ["Solving the pair together gives both unknowns."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "model" ? `Let the two unknowns be x and y: ${s.value}` : `Solving the pair gives ${s.value}`),
    domain: [[0, 3], [1, 20], [0, 15], [1, 5]],
    keep: (p) => sysxOk(p),
    cap: 400,
    difficulty: ([kind]) => (kind === 3 ? 1 : kind === 1 ? 2 : 3),
    teach: {
      idea: "Each condition in the problem becomes one equation in the two unknowns: ages now and years ago, a number 10a + b and its reverse 10b + a, speeds u + v downstream and u − v upstream, or perimeter 2(l + w).",
      method: "Name the two unknowns, write one equation for each sentence of the problem, solve the pair (by elimination or substitution), and check the answer against the words of the problem.",
      alternatives: [
        { id: "table", title: "Make a table first", kind: "procedural", text: ["Write a table with a column for 'now' and for 'then' (or downstream and upstream).", "Fill it with expressions in x and y; each condition compares two cells."] },
      ],
    },
    limits: "Whole-number answers for four kinds of problem (ages, digits, a boat in a stream, a rectangle); money problems are in the shopping family.",
  },
  // ============================================================ gap@1: sum, difference, product and quotient of functions
  {
    id: "alfop",
    arity: 6,
    title: "Sum, difference, product and quotient of functions",
    competency: FOP,
    type: "fraction",
    mc: true,
    // [kind, a, b, p, c, t]: f(x) = ax + b, g(x) = px + c; 0 (f + g)(t), 1 (f − g)(t), 2 (fg)(t), 3 (f/g)(t), 4 the
    // number excluded from the domain of f/g (t = 0)
    parse: none,
    reject: (pp) => {
      if (!inR(pp, [[0, 4], [-4, 4], [-6, 6], [1, 3], [-6, 6], [-3, 3]])) return "f(x) = ax + b, g(x) = px + c with small whole numbers.";
      const [k, a, b, p, c, t] = pp;
      if (a === 0 || c === 0) return "a and c are not 0.";
      if (k === 4) return t !== 0 || gcd(p, Math.abs(c)) !== 1 || a * -c === -b * p ? "f/g with g's zero not cancelled by f's." : null;
      return k === 3 && p * t + c === 0 ? "g(t) must not be 0." : null;
    },
    prompt: ([k, a, b, p, c, t]) => `Let f(x) = ${pl([a, b])} and g(x) = ${pl([p, c])}. ${k === 4 ? "The function f/g is defined for every real number except one. Which number is not in the domain of f/g? (A fraction is fine.)" : `Find ${["(f + g)", "(f − g)", "(fg)", "(f/g)"][k]}(${N(t)}).${k === 3 ? " (A fraction is fine.)" : ""}`}`,
    solve: ([k, a, b, p, c, t]) => {
      const f = a * t + b;
      const g = p * t + c;
      if (k === 4) return { steps: [-c / p < 0 ? st("zero", "divide", LIN, [-c, p], -c / p) : st("zero", "solve", LIN, [p, c], -c / p)], answer: -c / p };
      const v = [f + g, f - g, f * g, f / g][k];
      // shown-arithmetic@2: every product coefficient × t is shown (it was shown only when negative), and adding the constant
      // is its own step, so a times-table fact, a carry or a sign inside f(t) or g(t) can be asked about
      const product = (label: string, coefficient: number) => Math.abs(coefficient) !== 1 && t !== 0 ? [{
        ...st(label, "multiply", FOP, [coefficient, t], coefficient * t),
        ...(k === 2 && coefficient * t < 0 ? { ifSignLost: Q((Math.abs(a * t) + b) * (Math.abs(p * t) + c)) } : {}),
      }] : [];
      const constant = (label: string, coefficient: number, n: number) => n !== 0 && coefficient * t !== 0 ? [st(label, "add", FOP, [coefficient * t, n], coefficient * t + n)] : [];
      return { steps: [...product("f-product", a), ...constant("f-sum", a, b), st("f", "evaluate", FOP, ["f", t], f),
        ...product("g-product", p), ...constant("g-sum", p, c), st("g", "evaluate", FOP, ["g", t], g),
        st("combine", ["add", "subtract", "multiply", "divide"][k], FOP, [f, g], v)], answer: v };
    },
    // independent: form the combined function's formula first (coefficients), then evaluate it at t; kind 4 substitutes
    // the answer into g
    validate: ([k, a, b, p, c, t], v) => {
      if (typeof v !== "number") return false;
      if (k === 4) return close(p * v + c, 0);
      const want = k === 0 ? (a + p) * t + (b + c) : k === 1 ? (a - p) * t + (b - c) : k === 2 ? horner([a * p, a * c + b * p, b * c], t) : (a * t + b) / (p * t + c);
      return close(v, want);
    },
    bugs: ([k, a, b, p, c, t]) => {
      const f = a * t + b;
      const g = p * t + c;
      const right = k === 4 ? -c / p : [f + g, f - g, f * g, f / g][k];
      const w = (x: number | null) => (x === null || !Number.isFinite(x) || close(x, right) ? null : x);
      if (k === 4) return keepBugs([B("zero-of-f", "conceptual", FOP, "The zero of f was given; f/g is undefined where the DENOMINATOR g is zero.", w(-b / a)), B("sign", "procedural", LIN, `px + c = 0 gives x = −c/p; the sign of ${N(c)} was not changed.`, w(c / p))]);
      return keepBugs([
        k === 0 ? B("multiplied", "conceptual", FOP, "f(t) and g(t) were multiplied; (f + g)(t) = f(t) + g(t).", w(f * g)) : k === 1 ? B("minus-first-term", "procedural", INTADD, `When g was taken away, the sign of its constant ${N(c)} was not changed, so it was added instead of subtracted; (f − g)(x) = f(x) − g(x): take away the whole of g, its constant too.`, w(f - p * t + c)) : k === 2 ? B("added", "conceptual", FOP, "f(t) and g(t) were added; (fg)(t) = f(t) × g(t).", w(f + g)) : B("upside-down", "procedural", FOP, "The fraction was turned upside down: (f/g)(t) = f(t) ÷ g(t).", f !== 0 ? w(g / f) : null),
      ]);
    },
    distractors: ([k, a, b, p, c, t]) => {
      const f = a * t + b;
      const g = p * t + c;
      return k === 4 ? [-c, c, b / a] : [f, g, -([f + g, f - g, f * g, f / g][k])];
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "f-product": ["Multiply the input by the coefficient in f."], "g-product": ["Multiply the input by the coefficient in g."], "f-sum": ["Then add f's own number, with its sign."], "g-sum": ["Then add g's own number, with its sign."], "f": ["To combine the functions at a point, we first find each one's value there."], "g": ["To combine the functions at a point, we first find each one's value there."], "combine": ["Combining functions at a point combines their values in the same way."], "zero": ["We cannot divide by zero, so any x that makes the bottom function 0 is left out."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "zero" ? `g(x) = 0 when x = ${Q(Number(s.value))}, so that number is excluded` : s.id === "combine" ? `Combine: ${Q(Number(s.value))}` : s.op === "multiply" ? `${N(Number(s.inputs[0]))} × ${N(Number(s.inputs[1]))} = ${N(Number(s.value))}` : s.op === "add" ? `${N(Number(s.inputs[0]))} + ${Number(s.inputs[1]) < 0 ? `(${N(Number(s.inputs[1]))})` : N(Number(s.inputs[1]))} = ${N(Number(s.value))}` : `${s.inputs[0]}(${N(Number(s.inputs[1]))}) = ${N(Number(s.value))}`),
    domain: [[0, 4], [-4, 4], [-6, 6], [1, 3], [-6, 6], [-3, 3]],
    cap: 400,
    difficulty: ([k]) => (k <= 1 ? 1 : k === 2 ? 2 : 3),
    teach: {
      idea: "(f + g)(x) = f(x) + g(x), (f − g)(x) = f(x) − g(x), (fg)(x) = f(x)g(x) and (f/g)(x) = f(x)/g(x). The domain of each is where both are defined; for f/g also leave out the x with g(x) = 0.",
      method: "Work out f(t) and g(t), then combine them. For the domain of f/g, solve g(x) = 0 and remove that number.",
      alternatives: [
        { id: "formula-first", title: "Find the formula first", kind: "procedural", text: ["Combine the formulas: (f + g)(x) = (a + p)x + (b + c), (fg)(x) = (ax + b)(px + c), …", "Then substitute the number; both ways agree."] },
      ],
    },
    limits: "Linear functions f and g with small whole coefficients; the domain question is for f/g only.",
  },
  // ============================================================ gap@1: sums of series built from k, k², k³
  {
    id: "alsump",
    arity: 4,
    title: "Sums of series whose general term is a polynomial in k",
    competency: PS,
    type: "integer",
    mc: true,
    // [form, n, a, b]: form 0 Σ k(k + a); form 1 Σ (ak + b)²; form 2 Σ k²(k + a) for k = 1 … n (b = 0 except form 1)
    parse: none,
    reject: (p) => {
      if (!inR(p, [[0, 2], [5, 20], [1, 5], [-3, 3]])) return "Sums of n = 5 to 20 terms with small whole a, b.";
      const [f, , a, b] = p;
      return f === 1 ? (a > 3 || a + b < 1 ? "(ak + b)² with a 1–3 and a + b at least 1." : null) : b !== 0 || (f === 2 && a > 4) ? "b is 0 for these forms (and a up to 4 for k²(k + a))." : null;
    },
    prompt: ([f, n, a, b]) => `Find the sum of the first ${n} terms of the series ${f === 0 ? `1 × ${1 + a} + 2 × ${2 + a} + 3 × ${3 + a} + …` : f === 1 ? `${a + b}² + ${2 * a + b}² + ${3 * a + b}² + …` : `1² × ${1 + a} + 2² × ${2 + a} + 3² × ${3 + a} + …`}.`,
    solve: ([f, n, a, b]) => {
      const [S1, S2, S3] = powSums(n);
      // arith-ops@2: the standard sums, then the parts of the general term, one operation at a time
      const w = calc(PS);
      const v = sumpWork(w, [f, n, a, b]);
      const late = new Set(["a-part", "square-part", "middle-part", "partial", "number-part", "total"]);
      // exposed@4: (ak + b)² = a²k² + 2abk + b²: each number of the general term is worked before it is written
      const t = calc(PS);
      if (f === 1) {
        // the bases go up by a each time (second − first), and the first base is a + b, so b = first − a
        t.sub("find-a", 2 * a + b, a + b);
        t.sub("find-b", a + b, a);
        if (a !== 1) t.mul("a-squared", a, a);
        if (b !== 0) { t.mul("b-squared", b, b); t.mul("two-ab", t.mul("two-a", 2, a), b); }
      }
      return { steps: [...t.steps, st("general", "write", PS, [f, a, b], f === 0 ? `k² + ${a === 1 ? "" : a}k` : f === 1 ? pl([a * a, 2 * a * b, b * b], "k") : `k³ + ${a === 1 ? "" : a}k²`), ...w.steps.filter((x) => !late.has(x.id)), st("formulas", "evaluate", PS, [n], `${S1}, ${S2}, ${S3}`), ...w.steps.filter((x) => late.has(x.id)), st("combine", "read", PS, [], v)], answer: v };
    },
    // independent: add the n terms one by one
    validate: ([f, n, a, b], v) => {
      let s = 0;
      for (let k = 1; k <= n; k++) s += f === 0 ? k * (k + a) : f === 1 ? (a * k + b) ** 2 : k * k * (k + a);
      return v === s;
    },
    bugs: ([f, n, a, b]) => {
      const [S1, S2, S3] = powSums(n);
      const right = f === 0 ? S2 + a * S1 : f === 1 ? a * a * S2 + 2 * a * b * S1 + b * b * n : S3 + a * S2;
      const w = (x: number) => (x === right ? null : x);
      return keepBugs(
        f === 0
          ? [B("product-of-sums", "conceptual", PS, "Σ k(k + a) was worked out as (Σ k) × (Σ (k + a)); the sum of products is not the product of sums. Expand the general term first.", w(S1 * (S1 + a * n))), B("constant-once", "procedural", PS, a === 1 ? "Σ k was taken as 1; it is 1 + 2 + … + n = n(n + 1)/2." : `Σ ${a}k was taken as ${a}; it is ${a} × Σ k = ${a} × n(n + 1)/2.`, w(S2 + a))]
          : f === 1
            ? [B("cross-term-dropped", "procedural", PS, "(ak + b)² was expanded as a²k² + b²; the middle term 2abk is missing.", b !== 0 ? w(a * a * S2 + b * b * n) : null), B("constant-once", "procedural", PS, `Σ ${b * b} was taken as ${b * b}; adding a constant n times gives ${b * b}n.`, b !== 0 ? w(a * a * S2 + 2 * a * b * S1 + b * b) : null), B("square-of-sum", "conceptual", PS, "The terms were added first and the total squared; each term is squared before adding.", w((a * S1 + b * n) ** 2))]
            : [B("product-of-sums", "conceptual", PS, "Σ k²(k + a) was worked out as (Σ k²) × (Σ (k + a)); expand the general term to k³ + ak² first.", w(S2 * (S1 + a * n))), B("wrong-power", "procedural", PS, a === 1 ? "Σ k² was taken as Σ k; the second part of the general term is k²." : `Σ ${a}k² was taken as ${a} × Σ k; the second part of the general term is ${a}k².`, w(S3 + a * S1))],
      );
    },
    distractors: ([f, n, a, b]) => {
      const [S1, S2, S3] = powSums(n);
      const right = f === 0 ? S2 + a * S1 : f === 1 ? a * a * S2 + 2 * a * b * S1 + b * b * n : S3 + a * S2;
      return [right + (f === 1 ? b * b : a), right - n, right + n];
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "general": ["Writing the general term lets us split the sum into sums we have formulas for."], "formulas": ["The standard formulas give Σk, Σk² and Σk³ without adding term by term."], "combine": ["The sum of the parts is the sum of the whole."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "general" ? `The general term is ${s.value}` : s.id === "formulas" ? `Σk, Σk², Σk³ up to ${s.inputs[0]}: ${s.value}` : `Combine: ${s.value}`),
    domain: [[0, 2], [5, 20], [1, 5], [-3, 3]],
    cap: 300,
    difficulty: ([f]) => (f === 0 ? 1 : f === 1 ? 2 : 3),
    teach: {
      idea: "A sum is linear: Σ(ak² + bk + c) = aΣk² + bΣk + cn. So a series whose k-th term is a polynomial in k can be summed with the formulas for Σk, Σk² and Σk³.",
      method: "Write the k-th term (look at how the first factors and the second factors grow), expand it into powers of k, and replace each Σkᵐ by its formula; a constant term adds up to n times itself.",
      alternatives: [
        { id: "check-small", title: "Check with n = 2", kind: "procedural", text: ["Add the first two terms by hand.", "Your formula with n = 2 must give the same number."] },
      ],
    },
    limits: "General terms k(k + a), (ak + b)² and k²(k + a), up to 20 terms.",
  },
  // ============================================================ gap@1: circle vocabulary and symmetry
  {
    id: "alcvoc",
    arity: 3,
    title: "Parts of a circle and its symmetry",
    competency: CT,
    type: "choice",
    // [item, letters, v]: one of the descriptions in VOC (or a symmetry question), with point letters and a number
    parse: none,
    reject: (p) => (!inR(p, [[0, VOC.length - 1], [0, 5], [0, 4]]) ? `One of ${VOC.length} descriptions, with letters 0–5 and a number 0–4.` : null),
    prompt: ([i, l, v]) => VOC[i].say(LETS[l], 3 + 2 * v),
    choices: (p) => vocOpts(p),
    solve: (p) => ({ steps: [st("name", "recall", CT, [VOC[p[0]].ans], VOC[p[0]].ans)], answer: vocOpts(p).indexOf(VOC[p[0]].ans) }),
    // independent: the parts of a circle are classified from their features (point, line, curve, region; where their ends
    // are; what bounds them); the symmetry questions are checked numerically by reflecting and turning points of a circle
    validate: (p, v) => {
      if (typeof v !== "number") return false;
      const opts = vocOpts(p);
      const truth = vocTruth(p, opts);
      return truth[v] === true && truth.filter(Boolean).length === 1;
    },
    bugs: (p) => {
      const it = VOC[p[0]];
      const opts = vocOpts(p);
      return it.mix && opts.includes(it.mix) ? [B("mixed-up-part", "conceptual", CT, it.why, opts.indexOf(it.mix))] : [];
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "name": ["Each part of a circle has its own name depending on where its ends are and whether it passes through the centre."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => `This is ${s.value}`,
    domain: [[0, 19], [0, 5], [0, 4]],
    keep: (p) => firstOnly("alcvoc", [[0, 19], [0, 5], [0, 4]], (q) => `${VOC[q[0]].say(LETS[q[1]], 3 + 2 * q[2])}|${vocOpts(q).join("|")}`)(p),
    cap: 400,
    difficulty: ([i]) => (VOC[i].feat.shape === "line" || VOC[i].feat.shape === "point" ? 1 : VOC[i].feat.shape === "sym" ? 3 : 2),
    teach: {
      idea: "A chord joins two points of a circle; a diameter is a chord through the centre; a radius joins the centre to the circle. An arc is part of the circle; a sector is the region between two radii and an arc; a segment is the region between a chord and an arc. Every line through the centre is a line of symmetry, so a circle has infinitely many.",
      method: "Ask: is it a point, a straight line, a curve or a region? Where are its ends (on the circle, at the centre)? What bounds the region (two radii, or a chord)? Then name it.",
      alternatives: [
        { id: "pizza", title: "Think of a pizza and a roti", kind: "conceptual", text: ["A slice of pizza cut from the centre is a sector; its crust edge is an arc.", "One straight cut across a roti that misses the centre cuts off a segment; the cut itself is a chord."], visual: () => ({ type: "circle", radius: "r", sector: 60 }) },
      ],
    },
    limits: "Naming the parts of a circle and describing its symmetry by choosing; drawing the parts is marked by an educator.",
  },
  {
    id: "alnear",
    arity: 4,
    title: "Chords and their distances from the centre: which is longer, which is nearer",
    competency: CT,
    type: "choice",
    // [dir, r, p, q]: dir 0: chords AB, CD at distances p, q cm from the centre → which is longer; dir 1: chords of
    // lengths 2p, 2q cm → which is nearer the centre
    parse: none,
    reject: (pp) => {
      if (!inR(pp, [[0, 1], [5, 15], [1, 14], [1, 14]])) return "A radius from 5 to 15 cm and two chords.";
      const [, r, p, q] = pp;
      return p >= r || q >= r ? "Both chords must fit inside the circle." : null;
    },
    prompt: ([dir, r, p, q]) => (dir === 0 ? `In a circle with centre O and radius ${r} cm, the chord AB is ${p} cm from O and the chord CD is ${q} cm from O. Which statement is true?` : `In a circle with centre O and radius ${r} cm, the chord AB is ${2 * p} cm long and the chord CD is ${2 * q} cm long. Which statement is true?`),
    choices: ([dir]) => (dir === 0 ? ["AB is longer than CD", "CD is longer than AB", "AB and CD are equal", "It cannot be decided without knowing where the chords are"] : ["AB is nearer to the centre than CD", "CD is nearer to the centre than AB", "AB and CD are the same distance from the centre", "It cannot be decided without knowing where the chords are"]),
    solve: ([dir, , p, q]) => {
      const ans = p === q ? 2 : dir === 0 ? (p < q ? 0 : 1) : p > q ? 0 : 1;
      return { steps: [st("fact", "recall", CT, [dir], dir === 0 ? "the chord nearer the centre is longer; equidistant chords are equal" : "the longer chord is nearer the centre; equal chords are equidistant"), st("compare", "compare", CT, [p, q], ans)], answer: ans };
    },
    // independent: Pythagoras with the radius: half chord² + distance² = r²; compare the computed lengths or distances
    validate: ([dir, r, p, q], v) => {
      const other = (x: number) => Math.sqrt(r * r - x * x);
      const [A, C] = [other(p), other(q)];
      // dir 0: A, C are half-chords (bigger is longer); dir 1: A, C are distances (smaller is nearer)
      const ans = close(A, C) ? 2 : dir === 0 ? (A > C ? 0 : 1) : A < C ? 0 : 1;
      return v === ans;
    },
    bugs: ([dir, , p, q]) =>
      p === q
        ? [B("equal-not-decided", "conceptual", CT, dir === 0 ? "Chords the same distance from the centre were thought possibly different; in one circle, chords equidistant from the centre are equal (the converse of 'equal chords are equidistant')." : "Equal chords were thought possibly at different distances; in one circle, equal chords are equidistant from the centre.", 3)]
        : [B("farther-longer", "conceptual", CT, dir === 0 ? "The chord farther from the centre was taken as longer; it is the other way: the nearer a chord is to the centre, the longer it is (the diameter, through the centre, is the longest)." : "The shorter chord was taken as nearer the centre; the longer chord is the nearer one.", dir === 0 ? (p < q ? 1 : 0) : p > q ? 1 : 0)],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "fact": ["Chords nearer the centre are longer, and chords the same distance from the centre are equal."], "compare": ["Applying the fact to the given distances answers the question."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "fact" ? `Use: ${s.value}` : `So the answer is ${"ABCD"[Number(s.value)]}`),
    domain: [[0, 1], [5, 15], [1, 14], [1, 14]],
    keep: ([dir, r, p, q]) => p < r && q < r && (p === q || (hsh(`${dir},${r},${p},${q}`) % 6 === 0)),
    cap: 300,
    difficulty: ([, , p, q]) => (p === q ? 2 : Math.abs(p - q) <= 1 ? 3 : 1),
    teach: {
      idea: "In one circle, half a chord, its distance from the centre and the radius make a right triangle: (half chord)² + distance² = r². So equal chords are equidistant, equidistant chords are equal, and a longer chord is nearer the centre.",
      method: "Compare the distances (or the lengths) directly with the facts, or work out each half chord (or distance) with Pythagoras and compare.",
      alternatives: [
        { id: "slide", title: "Slide a chord towards the centre", kind: "conceptual", text: ["Imagine a chord moving towards the centre, staying parallel to itself.", "Its ends move apart along the circle: it gets longer, and is longest (a diameter) when it passes through the centre."] },
      ],
    },
    limits: "Two chords of one circle with whole-number distances or lengths; chords in different circles are not compared.",
  },
  {
    id: "alcyc",
    arity: 4,
    title: "Deciding whether four points lie on a circle",
    competency: CT,
    type: "choice",
    // [kind, x, y, z], angles 5x°, 5y°, 5z°: kind 0 quadrilateral with ∠A = x, ∠B = y, ∠C = z (∠D the rest); kind 1 ∠ACB = x, ∠ADB = y with
    // C, D on the same side of AB; kind 2 the same with C, D on opposite sides (z unused, 0)
    parse: none,
    reject: (p) => (!inR(p, [[0, 2], [6, 30], [6, 30], [0, 30]]) || !cycOk(p) ? "Angles (in steps of 5°) that make a quadrilateral, or two angles on a chord, in the family's ranges." : null),
    prompt: (q) => {
      const [k, x, y, z] = cyc5(q);
      return (
      k === 0
        ? `In the quadrilateral ABCD, ∠A = ${x}°, ∠B = ${y}°, ∠C = ${z}° and ∠D = ${360 - x - y - z}°. Do A, B, C and D lie on one circle?`
        : `A, B, C and D are four points, with C and D on ${k === 1 ? "the same side" : "opposite sides"} of the line AB. ∠ACB = ${x}° and ∠ADB = ${y}°. Do A, B, C and D lie on one circle?`
      );
    },
    choices: () => ["Yes, they lie on one circle", "No, they do not lie on one circle", "It cannot be decided from the angles"],
    solve: (q) => {
      const [k, x, y, z] = cyc5(q);
      const yes = k === 0 ? x + z === 180 : k === 1 ? x === y : x + y === 180;
      return { steps: [st("test", "compare", CT, [k], k === 0 ? `∠A + ∠C = ${x + z}°` : k === 1 ? `∠ACB and ∠ADB: ${x}° and ${y}°` : `∠ACB + ∠ADB = ${x + y}°`), st("decide", "decide", CT, [], yes ? 0 : 1)], answer: yes ? 0 : 1 };
    },
    // independent: kind 0 tests the other pair of opposite angles; kinds 1, 2 build the circle through A, B and C and
    // the circle of points from which AB is seen at ∠ADB, and compare their centres and radii
    validate: (q, v) => {
      const [k, x, y, z] = cyc5(q);
      let yes: boolean;
      if (k === 0) yes = y + (360 - x - y - z) === 180;
      else {
        const cot = (d: number) => Math.cos((d * Math.PI) / 180) / Math.sin((d * Math.PI) / 180);
        const R = (d: number) => 1 / Math.sin((d * Math.PI) / 180);
        // A(−1, 0), B(1, 0); C above: centre (0, cot x); D above (kind 1) centre (0, cot y), below (kind 2) (0, −cot y)
        const cD = k === 1 ? cot(y) : -cot(y);
        yes = close(cot(x), cD) && close(R(x), R(y));
      }
      return v === (yes ? 0 : 1);
    },
    bugs: (q) => {
      const [k, x, y, z] = cyc5(q);
      const yes = k === 0 ? x + z === 180 : k === 1 ? x === y : x + y === 180;
      if (k === 0) return keepBugs([B("adjacent-angles", "conceptual", CT, "Two neighbouring angles adding up to 180° was taken as the test; the test is that OPPOSITE angles add up to 180°.", !yes && x + y === 180 ? 0 : null), B("not-decidable", "conceptual", CT, "It was thought the angles cannot decide it; by the converse of the cyclic-quadrilateral theorem, a quadrilateral whose opposite angles add up to 180° is cyclic, and otherwise it is not.", 2)]);
      return keepBugs([B(k === 1 ? "same-side-supplementary" : "opposite-side-equal", "conceptual", CT, k === 1 ? "The angles were tested for adding up to 180°; with C and D on the SAME side of AB, the points are concyclic when the angles are equal." : "The angles were tested for being equal; with C and D on OPPOSITE sides of AB, the points are concyclic when the angles add up to 180°.", k === 1 ? (x + y === 180 && x !== y ? 0 : yes ? 1 : null) : x === y && x + y !== 180 ? 0 : yes ? 1 : null), B("not-decidable", "conceptual", CT, "It was thought the angles cannot decide it; the converse of the theorem says equal angles on the same side (or supplementary angles on opposite sides) put the four points on one circle.", 2)]);
    },
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "test": ["On a circle, opposite angles of a four-cornered shape add up to 180°, and angles standing on the same arc on the same side are equal. So we check the angle fact that fits."], "decide": ["The converse is also true, so the angle check decides whether the four points lie on a circle."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => (s.id === "test" ? `Check: ${s.value}` : s.value === 0 ? "So they lie on one circle (the converse of the theorem)" : "So they do not lie on one circle"),
    domain: [[0, 2], [6, 30], [6, 30], [0, 30]],
    keep: cycKeep,
    cap: 300,
    difficulty: ([k]) => (k === 0 ? 1 : k === 1 ? 2 : 3),
    teach: {
      idea: "Converses: if the opposite angles of a quadrilateral add up to 180°, it is cyclic; if a segment AB subtends equal angles at C and D on the same side of it, A, B, C, D are concyclic (on opposite sides, the angles must add up to 180°).",
      method: "For a quadrilateral add a pair of opposite angles; for two angles on the same segment compare them (same side: equal; opposite sides: supplementary).",
      alternatives: [
        { id: "locus", title: "The circle of equal angles", kind: "conceptual", text: ["All the points from which AB is seen at the same angle, on one side of AB, lie on one arc through A and B.", "So if C and D see AB at the same angle from the same side, D is on the arc through A, B and C."] },
      ],
    },
    limits: "Deciding with angle facts and their converses; writing the proof of a converse is marked by an educator.",
  },
  // ============================================================ gap@1: the number of zeros from a graph
  {
    id: "alzgr",
    arity: 5,
    title: "The number of zeros of a polynomial from its graph",
    competency: ZER,
    type: "integer",
    mc: true,
    // [t, a, b, c, s]: t 0 quadratic, two zeros a < b; 1 quadratic touching at a; 2 quadratic with no zero, vertex (a, c);
    // 3 cubic, three zeros a < b < c; 4 cubic (x − a)((x − b)² + 1), one zero; 5 cubic (x − a)²(x − b), two zeros;
    // s 0 or 1 turns the graph upside down
    parse: none,
    reject: (p) => (!inR(p, [[0, 5], [-3, 3], [-3, 3], [-3, 3], [0, 1]]) || !zgrOk(p) ? "A quadratic or cubic with its zeros (if any) between −3 and 3, built in one of six ways." : null),
    prompt: () => "The picture shows the graph of y = p(x) for a polynomial p(x). How many zeros does p(x) have?",
    figure: (p) => ({ type: "plane", segments: zgrSegs(p), points: [], range: 5 }),
    solve: (p) => {
      const n = [2, 1, 0, 3, 1, 2][p[0]];
      return { steps: [st("count", "count", ZER, [p[0]], n)], answer: n };
    },
    // independent: count the different real zeros of the polynomial itself, on a fine grid that includes every zero of
    // the kinds used (sign changes and exact zeros)
    validate: (p, v) => typeof v === "number" && v === zgrCount(zgrPoly(p)),
    bugs: (p) => {
      const n = [2, 1, 0, 3, 1, 2][p[0]];
      const deg = p[0] <= 2 ? 2 : 3;
      const turns = p[0] <= 2 ? 1 : p[0] === 4 ? zgrTurns(zgrPoly(p)) : 2;
      return keepBugs([
        B("degree-as-count", "conceptual", ZER, `The degree (${deg}) was given; a polynomial of degree ${deg} has AT MOST ${deg} zeros, and the graph shows how many there really are.`, deg !== n ? deg : null),
        B("turning-points", "conceptual", ZER, "The turning points (the tops and bottoms of the curve) were counted; the zeros are where the curve meets the x-axis.", turns !== n ? turns : null),
        B("touch-not-counted", "conceptual", ZER, "A point where the curve only touches the x-axis was not counted; touching the axis is also a zero.", p[0] === 1 || p[0] === 5 ? n - 1 : null),
      ]);
    },
    distractors: (p) => [0, 1, 2, 3].filter((x) => x !== [2, 1, 0, 3, 1, 2][p[0]]),
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "count": ["A zero of a polynomial is where its graph meets the x-axis, so counting the meeting points counts the zeros."] };
      return w[`${s.id}|${s.op}`] ?? w[s.id] ?? w[`${s.id.replace(/\d+$/, "#")}|${s.op}`] ?? w[s.id.replace(/\d+$/, "#")] ?? w["*"] ?? null;
    },
    explain: (s) => `The curve meets the x-axis at ${s.value} ${s.value === 1 ? "point" : "points"}, so p(x) has ${s.value} ${s.value === 1 ? "zero" : "zeros"}`,
    domain: [[0, 5], [-3, 3], [-3, 3], [-3, 3], [0, 1]],
    keep: (p) => zgrOk(p),
    cap: 300,
    difficulty: ([t]) => (t === 0 || t === 3 ? 1 : t === 2 ? 2 : 3),
    teach: {
      idea: "A zero of p(x) is an x with p(x) = 0, that is, where the graph of y = p(x) meets the x-axis (crossing it or just touching it). A quadratic has at most 2 zeros and a cubic at most 3.",
      method: "Follow the curve from left to right and count each point where it meets the x-axis; count a point where it touches the axis without crossing as well.",
      alternatives: [
        { id: "table", title: "Look at the signs", kind: "conceptual", text: ["Where the curve is above the axis p(x) > 0; below, p(x) < 0.", "Each change from above to below (or back) passes through a zero; a touch is a zero without a change of sign."] },
      ],
    },
    limits: "Quadratics and cubics with whole-number zeros between −3 and 3 (or no zero), drawn on −5 ≤ x, y ≤ 5.",
  },
  // ============================================================ gap@1: systems in three variables with no or many solutions
  {
    id: "al3cons",
    arity: 6,
    title: "How many solutions a system of three linear equations has",
    competency: SYS3,
    type: "choice",
    // [k, x, y, z, kind, m]: rows 1, 2 of M3[k] with the solution (x, y, z); kind 0 the third row of M3[k] (one solution);
    // kind 1, 2: the third equation is row 1 + λ·row 2 (λ = 1, −1, 2 for m = 0, 1, 2) with its constant changed by m + 1
    // (kind 1, no solution) or not (kind 2, infinitely many)
    parse: none,
    reject: (p) => (!inR(p, [[0, 7], [-3, 3], [-3, 3], [-3, 3], [0, 2], [0, 2]]) || (p[4] === 0 && p[5] !== 0) ? "One of the fixed coefficient patterns, a solution from −3 to 3, and a third equation of one of three kinds." : null),
    prompt: (p) => `How many solutions does this system of equations have? ${sys3Eqs(p).map(([r, c]) => eq3(r, c)).join("; ")}.`,
    choices: () => ["Exactly one solution", "No solution", "Infinitely many solutions"],
    solve: (p) => {
      const { r, rows, pivots } = threeVariableWork(sys3Eqs(p));
      const contradiction = rows.find((row) => row.slice(0, 3).every((v) => v === 0) && row[3] !== 0);
      const answer = contradiction ? 1 : pivots.length === 3 ? 0 : 2;
      const reason = contradiction ? `The reduced equation 0 = ${N(contradiction[3])} is impossible` :
        answer === 0 ? "Each variable has a non-zero leading coefficient" : "A zero row leaves one variable free";
      return { steps: [...r.steps, st("eliminate", "interpret-system", SYS3, rows.map((row) => eq3(row, row[3])), reason), st("decide", "decide", SYS3, [], answer)], answer };
    },
    // independent: the determinant of the coefficients decides whether there is exactly one solution; if it is 0, a
    // solution of the first two equations is found and tested in the third
    validate: (p, v) => {
      const E = sys3Eqs(p);
      const D = det3(E.map(([r]) => r));
      if (D !== 0) return v === 0;
      const [[r1, c1], [r2, c2], [r3, c3]] = E;
      // fix one variable at 0 and solve the first two equations for the other two (a non-zero 2 × 2 minor exists)
      for (const fix of [2, 1, 0]) {
        const [i, j] = [0, 1, 2].filter((t) => t !== fix);
        const m = r1[i] * r2[j] - r1[j] * r2[i];
        if (m === 0) continue;
        const P = [0, 0, 0];
        P[i] = (c1 * r2[j] - c2 * r1[j]) / m;
        P[j] = (r1[i] * c2 - r2[i] * c1) / m;
        return v === (close(r3[0] * P[0] + r3[1] * P[1] + r3[2] * P[2], c3) ? 2 : 1);
      }
      return false;
    },
    bugs: ([, , , , kind]) =>
      kind === 2
        ? [B("zero-equals-zero", "conceptual", SYS3, "Ending with 0 = 0 was read as 'no solution'; 0 = 0 is always true, so the third equation adds nothing and there are infinitely many solutions.", 1)]
        : kind === 1
          ? [B("contradiction-as-many", "conceptual", SYS3, "Ending with 0 = a non-zero number was read as 'infinitely many'; that equation can never be true, so there is no solution.", 2), B("always-one", "conceptual", SYS3, "Three equations in three unknowns were assumed always to have exactly one solution; check whether one equation follows from the others.", 0)]
          : [],
    variants: () => [],
    stepWhy: (s) => {
      const w: Record<string, string[]> = { "eliminate": ["Removing letters one at a time shows whether the equations can all be true together."], "decide": ["A line like 0 = a non-zero number can never be true, so there is no solution; 0 = 0 means many solutions."] };
      return w[s.id] ?? whyThreeVariableStep(s);
    },
    explain: (s) => (s.id === "eliminate" ? `Eliminate one variable at a time: ${s.value}` : s.id !== "decide" ? explainThreeVariableStep(s) : ["So there is exactly one solution", "So there is no solution", "So there are infinitely many solutions"][Number(s.value)]),
    domain: [[0, 7], [-3, 3], [-3, 3], [-3, 3], [0, 2], [0, 2]],
    keep: (p) => !(p[4] === 0 && p[5] !== 0) && (p[4] !== 0 || hsh(p.join(",")) % 3 === 0) && firstOnly("al3cons", [[0, 7], [-3, 3], [-3, 3], [-3, 3], [0, 2], [0, 2]], (q) => sys3Eqs(q).map(([r, c]) => eq3(r, c)).join(";"))(p),
    cap: 300,
    difficulty: ([, , , , kind]) => (kind === 0 ? 1 : kind === 1 ? 2 : 3),
    teach: {
      idea: "Each equation is a plane. Three planes can meet in one point (one solution), have no point common to all three (no solution), or share a whole line (infinitely many). When one equation is a combination of the others, elimination ends with 0 = 0 (infinitely many) or 0 = a non-zero number (none).",
      method: "Eliminate one variable from two pairs of equations, then eliminate a second. If you reach one value for each variable there is one solution; 0 = k (k ≠ 0) means no solution; 0 = 0 means infinitely many.",
      alternatives: [{ id: "combination", title: "Look for a combination", kind: "conceptual", text: ["Check whether the left side of one equation is the sum (or a multiple-sum) of the other two left sides.", "If it is, compare the right sides in the same way: equal → infinitely many; different → none."] }],
    },
    limits: "Systems built from eight fixed coefficient patterns; writing out the full elimination is marked by an educator.",
  },
];

// ---------------------------------------------------------------- helpers used above
/** (x − r)(ax² + qx + s) + R as coefficients. */
function cubicOf(a: number, r: number, q: number, s: number, R: number): number[] {
  return [a, q - a * r, s - q * r, R - s * r];
}
/** (x − r1)(x − r2)(x − r3) as coefficients. */
function cubicFrom([r1, r2, r3]: number[]): number[] {
  return [1, -(r1 + r2 + r3), r1 * r2 + r1 * r3 + r2 * r3, -r1 * r2 * r3];
}
/** The second equation of alcons. */
function second([a1, b1, c1, k, kind, d]: number[]): [number, number, number] {
  return kind === 0 ? [k * a1, k * b1 + d, k * c1] : kind === 1 ? [k * a1, k * b1, k * c1 + d] : [k * a1, k * b1, k * c1];
}
/**
 * shown-arithmetic@1: a standard sum formula worked two numbers at a time, so recovery can see each product and division.
 * kind 0 Σk, 1 Σ(2k − 1), 2 Σk², 3 Σk³ for k = 1 … n. A named `id-rule` step states the formula; the last step has id `id`.
 */
const SUM_RULES = ["n(n + 1)/2", "n²", "n(n + 1)(2n + 1)/6", "(n(n + 1)/2)²"];
function sumFormulaSteps(id: string, kind: number, n: number): Step[] {
  const s = (suffix: string, op: string, a: number, b: number, v: number) => st(suffix ? `${id}-${suffix}` : id, op, PS, [a, b], v);
  const p = n * (n + 1), rule = st(`${id}-rule`, "recall", PS, [kind, n], SUM_RULES[kind]);
  if (kind === 1) return [rule, s("", "multiply", n, n, n * n)];
  const head = [rule, s("next", "add", n, 1, n + 1), s("product", "multiply", n, n + 1, p)];
  if (kind === 0) return [...head, s("", "divide", p, 2, p / 2)];
  if (kind === 2) return [...head, s("double", "multiply", 2, n, 2 * n), s("odd", "add", 2 * n, 1, 2 * n + 1), s("triple", "multiply", p, 2 * n + 1, p * (2 * n + 1)), s("", "divide", p * (2 * n + 1), 6, (p * (2 * n + 1)) / 6)];
  return [...head, s("half", "divide", p, 2, p / 2), s("", "multiply", p / 2, p / 2, (p / 2) ** 2)];
}
const SUM_PART: Record<string, string> = { next: "n + 1", product: "n(n + 1)", double: "2n", odd: "2n + 1", triple: "n(n + 1)(2n + 1)", half: "n(n + 1)/2" };
const SUM_SIGN: Record<string, string> = { add: "+", multiply: "×", divide: "÷", subtract: "−" };
/** the sentence for one step of sumFormulaSteps (`what`: what the last step's result is) */
function sumFormulaSay(s: Step, what: string): string {
  const part = /-(rule|next|product|double|odd|triple|half)$/.exec(s.id)?.[1];
  if (part === "rule") return `Use the formula ${s.value}, with n = ${s.inputs[1]}`;
  return `${part ? SUM_PART[part] : what}: ${s.inputs[0]} ${SUM_SIGN[s.op]} ${s.inputs[1]} = ${s.value}`;
}
function sumFormulaWhy(s: Step): string[] | null {
  const part = /-(rule|next|product|double|odd|triple|half)$/.exec(s.id)?.[1];
  return part === "rule" ? ["A standard formula gives the sum without adding term by term."]
    : part ? ["The formula is worked one small calculation at a time, so each number can be checked."] : null;
}
function series(kind: number, m: number, n: number): string {
  if (kind === 1) return `1 + 3 + 5 + … + ${2 * n - 1}`;
  const p = kind === 0 ? "" : sup(kind);
  return `${m}${p} + ${m + 1}${p} + ${m + 2}${p} + … + ${n}${p}`;
}
/** Squared sides AB², BC², CA² of altri's triangle. */
function sides2([, , u1, v1, u2, v2]: number[]): [number, number, number] {
  return [u1 * u1 + v1 * v1, (u2 - u1) ** 2 + (v2 - v1) ** 2, u2 * u2 + v2 * v2];
}
/** 0 right, 1 isosceles, 2 both, 3 neither (from squared sides). */
function triKind(p: number[]): number {
  const s = [...sides2(p)].sort((x, y) => x - y);
  const right = s[0] + s[1] === s[2];
  const iso = s[0] === s[1] || s[1] === s[2];
  return right ? (iso ? 2 : 0) : iso ? 1 : 3;
}
/** x1(y2 − y3) + x2(y3 − y1) + x3(y1 − y2) (twice the signed area). */
function shoe([x1, y1, x2, y2, x3, y3]: number[]): number {
  return x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2);
}

// ---------------------------------------------------------------- gap@1 helpers
const UNIQ = new Map<string, Set<string>>();
/** keep: only the first parameter choice (in domain order) that shows a given question, so no two problems look the same. */
function firstOnly(fam: string, dom: [number, number][], key: (p: number[]) => string): (p: number[]) => boolean {
  return (p) => {
    let set = UNIQ.get(fam);
    if (!set) {
      set = new Set();
      const seen = new Set<string>();
      const rec = (i: number, acc: number[]) => {
        if (i === dom.length) {
          const k = key(acc);
          if (!seen.has(k)) {
            seen.add(k);
            set!.add(acc.join(","));
          }
          return;
        }
        for (let v = dom[i][0]; v <= dom[i][1]; v++) rec(i + 1, [...acc, v]);
      };
      rec(0, []);
      UNIQ.set(fam, set);
    }
    return set.has(p.join(","));
  };
}
/** A number in brackets when negative: (−3). */
function par(v: number): string {
  return v < 0 ? `(${N(v)})` : String(v);
}
/** A small deterministic generator: the next whole number in [lo, hi]. */
function rng(seed: number) {
  let s = (seed * 2654435761 + 12345) >>> 0;
  return (lo: number, hi: number) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return lo + ((s >>> 16) % (hi - lo + 1));
  };
}
function shuffled<T>(xs: T[], R: (lo: number, hi: number) => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = R(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
/** One term c·xⁿ as written, with its sign in front unless it is the first term. */
function termText(c: number, n: number, first: boolean, v = "x"): string {
  const a = Math.abs(c);
  const body = `${a === 1 && n > 0 ? "" : a}${n === 0 ? "" : n === 1 ? v : `${v}${sup(n)}`}`;
  return first ? `${c < 0 ? "−" : ""}${body}` : ` ${c < 0 ? "−" : "+"} ${body}`;
}
const termsText = (ts: [number, number][]) => ts.map(([c, n], i) => termText(c, n, i === 0)).join("");
const nz = (R: (lo: number, hi: number) => number, m = 9) => R(1, m) * (R(0, 1) ? 1 : -1);
const DEGNAMES = ["a constant polynomial", "a linear polynomial", "a quadratic polynomial", "a cubic polynomial"];
const TERMNAMES = ["a monomial", "a binomial", "a trinomial", "a polynomial with four terms"];
/** alpoly kinds 2, 3: a polynomial written with its terms in some order (kind 3 sometimes with a pair of like terms). */
function polyCls(k: number, s: number) {
  const R = rng(hsh(`cls${k},${s}`));
  let deg: number;
  let t: number;
  if (k === 2) {
    deg = R(0, 3);
    t = R(1, deg + 1);
  } else {
    t = R(1, 4);
    deg = R(Math.max(t - 1, 1), 3);
  }
  const others = shuffled([...Array(deg).keys()], R).slice(0, t - 1);
  const pows = [deg, ...others];
  let ts: [number, number][] = pows.map((n) => [nz(R), n]);
  if (k === 3 && t <= 3 && R(0, 2) === 0) {
    const i = R(0, ts.length - 1);
    const c = ts[i][0];
    let c1 = nz(R);
    if (c1 === c) c1 = c + 1 === 0 ? c + 2 : c + 1;
    ts = [...ts.slice(0, i), [c1, ts[i][1]], [c - c1, ts[i][1]], ...ts.slice(i + 1)];
  }
  const ord = R(0, 2);
  ts = ord === 0 ? [...ts].sort((x, y) => y[1] - x[1]) : ord === 1 ? [...ts].sort((x, y) => x[1] - y[1]) : shuffled(ts, R);
  const desc = Array(deg + 1).fill(0);
  for (const [c, n] of ts) desc[deg - n] += c;
  return { text: termsText(ts), desc, deg, terms: t, first: ts[0][1], written: ts.length };
}
/** alpoly kinds 0, 1: four expressions, exactly one of which is a polynomial (kind 0) or a linear polynomial (kind 1). */
function polyOpts(k: number, s: number): { text: string; right: boolean; type: string }[] {
  const R = rng(hsh(`opt${k},${s}`));
  const a = R(2, 9);
  const b = R(1, 9);
  const c = R(1, 9);
  const r = [2, 3, 5, 7][R(0, 3)];
  const good = k === 0 ? [`${a}x² − ${b}x + ${c}`, `x³/${a} + ${b}`, `√${r} x + ${b}`, `${b} − ${a}x³`, `x²/${a} − √${r}`] : [`${a}x + ${b}`, `${b} − ${a}x`, `x/${a} − ${b}`, `√${r} x + ${b}`];
  const bad: [string, string][] = k === 0 ? [["recip", `x + ${a}/x`], ["rootx", `√x + ${b}`], ["recip2", `${a}/x² + ${b}`], ["frac", `${a}/(x − ${c})`], ["mixed", `${a}x² + ${b}/x`]] : [["quad", `${a}x² + ${b}`], ["recip", `x + ${a}/x`], ["cubic", `${a}x³ − x`], ["const", `${a + b}`]];
  const g = good[R(0, good.length - 1)];
  const picks = shuffled(bad, R).slice(0, 3);
  return shuffled([{ text: g, right: true, type: "good" }, ...picks.map(([type, text]) => ({ text, right: false, type }))], R);
}
/** The degree of a written expression if it is a polynomial of degree at most 3 (finite differences at x = 11 … 17). */
function diffDeg(text: string): number | null {
  let vs = [11, 12, 13, 14, 15, 16, 17].map((x) => at(text, x));
  if (!vs.every(Number.isFinite)) return null;
  const big = Math.max(1, ...vs.map(Math.abs));
  for (let k = 0; k <= 3; k++) {
    const d = vs.slice(1).map((v, i) => v - vs[i]);
    if (d.every((x) => Math.abs(x) <= 1e-9 * big * 2 ** (k + 1))) return k;
    vs = d;
  }
  return null;
}
/** Coefficients c₀, c₁, … of a written polynomial in x of degree below n, from its values (null if it is not one). */
function coeffsOf(text: Value, n: number): number[] | null {
  const xs = [...Array(n).keys()].map((i) => i - Math.floor(n / 2));
  const ys = xs.map((x) => at(text, x));
  if (!ys.every(Number.isFinite)) return null;
  const M = xs.map((x, i) => [...xs.map((_, j) => x ** j), ys[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let j = c; j <= n; j++) M[r][j] -= f * M[c][j];
    }
  }
  const cs = M.map((row, i) => row[n] / row[i]).map((v) => (Math.abs(v - Math.round(v)) < 1e-7 ? Math.round(v) : v));
  const check = [0.37, -1.29, 2.61].every((x) => close(cs.reduce((s, c, i) => s + c * x ** i, 0), at(text, x)));
  return check ? cs : null;
}
/** alpdeg: the expressions and the numbers a slip would give. */
function degGen(k: number, s: number) {
  const R = rng(hsh(`deg${k},${s}`));
  if (k <= 1) {
    const deg = k === 0 ? R(1, 6) : R(2, 4);
    const t = R(2, Math.min(4, deg + 1));
    const pows = [deg, ...shuffled([...Array(deg).keys()], R).slice(0, t - 1)];
    let ts: [number, number][] = pows.map((n) => [nz(R), n]);
    ts = R(0, 2) === 0 ? [...ts].sort((x, y) => y[1] - x[1]) : shuffled(ts, R);
    const ask = k === 1 ? (R(0, 3) === 0 ? [...Array(deg).keys()].find((n) => !pows.includes(n)) ?? pows[1] : pows[R(0, pows.length - 1)]) : 0;
    const coefOf = (n: number) => ts.find((x) => x[1] === n)?.[0] ?? 0;
    return { text: termsText(ts), answer: k === 0 ? deg : coefOf(ask), terms: t, first: ts[0][1], big: Math.max(...ts.map((x) => Math.abs(x[0]))), ask, max: 0, prod: 0, vars: 0 };
  }
  if (k === 2) {
    const nv = R(2, 3);
    const letters = nv === 3 ? ["x", "y", "z"] : shuffled(["x", "y", "z"], R).slice(0, 2).sort();
    const es = letters.map(() => R(1, 4));
    const c = nz(R);
    const text = `${c < 0 ? "−" : ""}${Math.abs(c) === 1 ? "" : Math.abs(c)}${letters.map((L, i) => `${L}${es[i] === 1 ? "" : sup(es[i])}`).join("")}`;
    return { text, answer: es.reduce((a, b) => a + b, 0), terms: 1, first: 0, big: Math.abs(c), ask: 0, max: Math.max(...es), prod: es.reduce((a, b) => a * b, 1), vars: nv };
  }
  // kind 3: three terms in x and y (one may be a constant)
  const seen = new Set<string>();
  const tsx: [number, number, number][] = [];
  while (tsx.length < 3) {
    const i = R(0, 4);
    const j = tsx.length === 2 && R(0, 2) === 0 ? 0 : R(0, 4);
    const key = `${i},${tsx.length === 2 && i + j === 0 ? 0 : j}`;
    if (seen.has(key) || (i + j === 0 && tsx.length < 2)) continue;
    seen.add(key);
    tsx.push([nz(R), i, j]);
  }
  const text = tsx.map(([c, i, j], n) => {
    const a = Math.abs(c);
    const lett = `${i ? `x${i === 1 ? "" : sup(i)}` : ""}${j ? `y${j === 1 ? "" : sup(j)}` : ""}`;
    const body = `${a === 1 && lett ? "" : a}${lett}`;
    return n === 0 ? `${c < 0 ? "−" : ""}${body}` : ` ${c < 0 ? "−" : "+"} ${body}`;
  }).join("");
  const degs = tsx.map(([, i, j]) => i + j);
  return { text, answer: Math.max(...degs), terms: 3, first: degs[0], big: 0, ask: 0, max: Math.max(...tsx.flatMap(([, i, j]) => [i, j])), prod: degs.reduce((a, b) => a + b, 0), vars: 2 };
}
/** The degree of a polynomial in x, y, z: put x, y, z proportional to t and find the degree in t by finite differences. */
function scaleDeg(text: string): number | null {
  const g = (t: number) => {
    try {
      return evaluate(parse(text), { x: 0.731 * t, y: 1.37 * t, z: 0.89 * t });
    } catch {
      return NaN;
    }
  };
  const [u, w] = [g(1000), g(2000)];
  if (!Number.isFinite(u) || !Number.isFinite(w) || u === 0) return null;
  return Math.round(Math.log2(Math.abs(w / u)));
}
/** aladd: two polynomials of degree up to 3, as coefficients of x³, x², x, 1. */
function addGen(op: number, s: number) {
  const R = rng(hsh(`add${op},${s}`));
  const dp = R(2, 3);
  const dq = R(1, 3);
  const mk = (d: number) => [3, 2, 1, 0].map((n) => (n === d ? nz(R) : n < d && R(0, 3) > 0 ? R(-9, 9) : 0));
  const P = mk(dp);
  let Qp = mk(dq);
  if (P.every((c, i) => c + (op ? -1 : 1) * Qp[i] === 0)) Qp = Qp.map((c, i) => (i === 3 ? c + 1 : c));
  return { P, Qp };
}
/** aleval: a quadratic or cubic and a point (kind 0), or ax + b (kind 1). */
/**
 * step-skill@3: the value of a polynomial as its real working, before the result is stated: each power of the number
 * (x × x), each term (coefficient × power), then the terms added one at a time. A calculation with whole numbers at 0 or
 * above carries its arithmetic skill; a signed one stays a step of the polynomial skill (operationTagged records the
 * integer arithmetic it uses), so recovery can check the sign rule or the sum that slipped.
 */
function evalWork(P: number[], t: number): Step[] {
  const out: Step[] = [];
  const calc = (id: string, op: "multiply" | "add", a: number, b: number) => { const v = op === "multiply" ? a * b : a + b; out.push(st(id, op, workedStepSkill(op, POLY, a, b), [a, b], v)); return v; };
  const n = P.length - 1;
  const pow = [1, t];
  for (let e = 2; e <= n; e++) pow.push(calc(`power${e}`, "multiply", pow[e - 1], t));
  const terms: number[] = [];
  P.forEach((c, i) => { if (c !== 0) terms.push(i === n ? c : c === 1 ? pow[n - i] : calc(`term${n - i}`, "multiply", c, pow[n - i])); });
  terms.slice(1).reduce((acc, term, i) => calc(`sum${i + 1}`, "add", acc, term), terms[0]);
  return out;
}
function evalGen(k: number, s: number) {
  const R = rng(hsh(`ev${k},${s}`));
  if (k === 1) {
    const a = R(1, 9);
    let b = R(-12, 12);
    if (b === 0) b = 5;
    return { P: [a, b], t: 0 };
  }
  const d = R(2, 3);
  const P = [R(1, 4) * (R(0, 3) === 0 ? -1 : 1), ...Array(d).fill(0).map(() => R(-5, 5))];
  let t = R(-3, 3);
  if (t === 0) t = 2;
  return { P, t };
}
/** alldiv: the dividend's coefficients (x³ first). */
function divDividend([k, A, Bv, p, q, s, R]: number[]): number[] {
  return k === 0 ? [A * p, A * q + Bv * p, A * s + Bv * q, Bv * s + R] : [p, q + A * p, A * q + Bv * p + s, Bv * q + R];
}
/** algcd3: the polynomials, as coefficients. */
function gcdPolys([k, a, b, c, d]: number[]): number[][] {
  return k === 0 ? [mulP(mulP([1, a], [1, b]), [1, c]), mulP(mulP([1, a], [1, b]), [1, d])] : [mulP([1, a], [1, b]), mulP([1, a], [1, c]), mulP(mulP([1, a], [1, b]), [1, d])];
}
/** alquad: the vertices A, B, C, D, one in each quadrant, in order round the origin. */
function quadV([a1, b1, a2, b2, a3, b3, a4, b4]: number[]): P2[] {
  return [[-a1, -b1], [a2, -b2], [a3, b3], [-a4, b4]];
}
/** exposed@4: alquad's shoelace sum, one operation at a time (corner i with the next corner j, D with A at the end). */
const SUB_ = "₁₂₃₄";
const QUAD_OPS: Record<string, [string, string]> = Object.fromEntries([0, 1, 2, 3].flatMap((i) => {
  const a = SUB_[i], b = SUB_[(i + 1) % 4];
  return [
    [`down${i + 1}`, [`x${a} × y${b}`, "Multiply this corner's x by the next corner's y. Keep the signs: different signs give a negative product, the same signs a positive one."]],
    [`up${i + 1}`, [`x${b} × y${a}`, "Then the other way: the next corner's x times this corner's y, with the same sign rule."]],
    [`term${i + 1}`, [`x${a}y${b} − x${b}y${a}`, "Take the second product away from the first. Taking away a negative number adds it."]],
    ...(i > 0 ? [[`total${i + 1}`, ["Add it to the total so far", "Add the differences with their signs; adding a negative number takes away."]]] : []),
  ];
}));
/** Twice the signed area of a polygon (shoelace sum). */
function quadS(V: P2[]): number {
  return V.reduce((s, P, i) => s + P[0] * V[(i + 1) % V.length][1] - V[(i + 1) % V.length][0] * P[1], 0);
}
/** alpred: situations of steady increase (0–3) and decrease (4–7). */
const PRED: { say: (S: number, r: number, n: string) => string; what: string; unit: string; ask: string }[] = [
  { say: (S, r, n) => `${n} has ₹${S} in a money box and puts in another ₹${r} every week.`, what: "amount in the box (in rupees)", unit: "weeks", ask: "" },
  { say: (S, r) => `A neem sapling is ${S} cm tall when it is planted and grows ${r} cm every month.`, what: "height of the sapling (in cm)", unit: "months", ask: "" },
  { say: (S, r) => `An auto-rickshaw fare is ₹${S} to start, plus ₹${r} for every kilometre travelled.`, what: "fare (in rupees)", unit: "kilometres", ask: "" },
  { say: (S, r) => `A school library has ${S} books and buys ${r} new books every month.`, what: "number of books", unit: "months", ask: "" },
  { say: (S, r) => `A water tank holds ${S} litres. Water is drawn from it at a steady ${r} litres every hour.`, what: "amount of water left (in litres)", unit: "hours", ask: "" },
  { say: (S, r) => `A candle is ${S} mm long and burns down by ${r} mm every hour.`, what: "length of the candle (in mm)", unit: "hours", ask: "" },
  { say: (S, r, n) => `${n} owes a friend ₹${S} and pays back ₹${r} every week.`, what: "amount still owed (in rupees)", unit: "weeks", ask: "" },
  { say: (S, r) => `A phone battery is at ${S}% and the charge falls by ${r}% every hour while a film plays.`, what: "battery charge (in %)", unit: "hours", ask: "" },
];
/** alinf: the two offered pairs. */
function infPairs([a, b, x0, y0, m]: number[]): [number[], number[]] {
  return [m <= 1 ? [x0, y0] : [x0, y0 + 1], m === 0 || m === 2 ? [x0 + b, y0 - a] : [x0 + b, y0 - a + 1]];
}
function infNames([a, b, x0]: number[]): [string, string] {
  const n1 = nm(a + x0);
  const n2 = nm(a + x0 + 1 + b) === n1 ? nm(a + x0 + 2 + b) : nm(a + x0 + 1 + b);
  return [n1, n2];
}
/** almeth: the four options (the right one first) with how each is solved for (x, y). */
function methOpts(p: number[]): { text: string; id: string; says: string; sol: (c1: number) => [number, number] }[] {
  const [m, a1, b1, a2, b2, x, y] = p;
  const c1 = a1 * x + b1 * y;
  const c2 = a2 * x + b2 * y;
  const xeq = (k: number, r: number, id: string, says: string) => ({ text: `${lin([[k, "x"]])} = ${N(r)}`, id, says, sol: (): [number, number] => [r / k, (c1 - a1 * (r / k)) / b1] });
  if (m === 0)
    return [
      xeq(a2 - b2 * a1, c2 - b2 * c1, "right", ""),
      xeq(a2 - a1, c2 - b2 * c1, "bracket-first-term", `When ${N(b2)}y was replaced by ${N(b2)}(${pl([-a1, c1])}), ${N(b2)} multiplied only one term of the bracket; it multiplies every term.`),
      xeq(a2 + b2 * a1, c2 - b2 * c1, "subject-sign", `When y was made the subject, ${pl([a1, 0])} was moved across without changing its sign; y = ${pl([-a1, c1])}.`),
      xeq(a2 - b2 * a1, c2 + b2 * c1, "constant-sign", "After substituting, the constant term was moved to the other side without changing its sign."),
    ];
  if (m === 1)
    return [
      xeq(a1 * b2 - a2 * b1, c1 * b2 - c2 * b1, "right", ""),
      xeq(a1 * b2 + a2 * b1, c1 * b2 + c2 * b1, "added", "The two equations were added instead of subtracted; with the y coefficients made equal, subtracting removes y."),
      xeq(a1 * b2 - a2 * b1, c1 - c2, "constants-not-multiplied", "Only the left-hand sides were multiplied; the numbers on the right must be multiplied too."),
      xeq(a1 * b1 - a2 * b2, c1 * b1 - c2 * b2, "multipliers-swapped", "Equation (1) was multiplied by the y coefficient of (1) and (2) by its own: the multipliers were swapped, so y does not cancel."),
    ];
  const [e1, e2] = [-c1, -c2];
  const X = b1 * e2 - b2 * e1;
  const Y = e1 * a2 - e2 * a1;
  const D = a1 * b2 - a2 * b1;
  const cm = (u: number, w: number, d: number, id: string, says: string) => ({ text: `x/(${N(u)}) = y/(${N(w)}) = 1/(${N(d)})`, id, says, sol: (): [number, number] => [u / d, w / d] });
  return [
    cm(X, Y, D, "right", ""),
    cm(-X, -Y, D, "constant-sign", "The constants were taken with the signs they have on the right of ax + by = c; in a₁x + b₁y + c₁ = 0 the constant is c₁ as it stands on the left."),
    cm(X, -Y, D, "y-pattern", "The y denominator was written a₁c₂ − a₂c₁, continuing the x pattern; it is c₁a₂ − c₂a₁."),
    cm(X, Y, a1 * b2 + a2 * b1, "denominator-sign", "The last denominator was written a₁b₂ + a₂b₁; it is a₁b₂ − a₂b₁."),
  ];
}
function methOk(p: number[]): boolean {
  const [m, a1, b1, a2, b2, x, y] = p;
  if (b1 === 0 || b2 === 0 || a1 * b2 - a2 * b1 === 0 || (m === 0 && b1 !== 1) || (m === 2 && (x === 0 || y === 0)) || (m === 1 && (b1 < 0 || b2 < 0))) return false;
  const opts = methOpts(p);
  if (m === 2 ? a1 * b2 + a2 * b1 === 0 : opts.some((o) => /^0 = /.test(o.text) || o.text.startsWith("0x"))) return false;
  if (new Set(opts.map((o) => o.text)).size !== 4) return false;
  const c1 = a1 * x + b1 * y;
  const c2 = a2 * x + b2 * y;
  const good = opts.map((o) => {
    const [X, Y] = o.sol(c1);
    return Number.isFinite(X) && Number.isFinite(Y) && close(a1 * X + b1 * Y, c1) && close(a2 * X + b2 * Y, c2);
  });
  return good[0] && good.filter(Boolean).length === 1;
}
/** alsysx: four kinds of word problem. */
function sysxOk([k, u, v, w]: number[]): boolean {
  if (k === 0) {
    const f = v * (u - w) + w;
    return u >= 5 && v >= 2 && v <= 5 && w <= 5 && u > w + 1 && f <= 75 && f - u >= 18;
  }
  if (k === 1) return u <= 9 && v >= 1 && v <= 9 && u !== v && w === 1;
  if (k === 2) return u >= 6 && v >= 1 && v <= 5 && w <= 4;
  return u >= 3 && v >= 1 && w === 1;
}
function sysxAns([k, u, v, w]: number[]): [number, number] {
  return k === 0 ? [v * (u - w) + w, u] : k === 1 ? [u, v] : k === 2 ? [u, v] : [u + v, u];
}
function sysxText(p: number[]): string {
  const [k, u, v, w] = p;
  const [x, y] = sysxAns(p);
  if (k === 0) return `The sum of the present ages of a father and his son is ${x + y} years. ${w} ${w === 1 ? "year" : "years"} ago, the father was ${v} times as old as his son. Find their present ages, in years. Give (father, son).`;
  if (k === 1) return `The sum of the digits of a two-digit number is ${u + v}. The number formed by reversing its digits is ${v > u ? "greater" : "less"} than the original number by ${9 * Math.abs(u - v)}. Find the original number: give (tens digit, units digit).`;
  if (k === 2) return `A motor boat goes ${(u + v) * w} km downstream in ${w} ${w === 1 ? "hour" : "hours"}, and ${(u - v) * (w + 1)} km upstream in ${w + 1} hours. Find the speed of the boat in still water and the speed of the stream, in km/h. Give (boat, stream).`;
  return `The length of a rectangular garden is ${v} m more than its width, and its perimeter is ${2 * (2 * u + v)} m. Find its length and width in metres. Give (length, width).`;
}
/** slip-visibility@1: the arithmetic of solving each model, one operation per step (the method the lesson teaches:
 *  undo the multipliers, then add the two equations for twice one unknown and subtract them for twice the other, or
 *  substitute for the ages). */
function sysxWork(p: number[]): Step[] {
  const [k, u, v, w] = p;
  const [x, y] = sysxAns(p);
  const c = calc(SYS);
  if (k === 0) {
    // x + y = S and x − w = v(y − w): x = vy − vw + w, so (v + 1)y = S + vw − w
    const vw = c.mul("ages-vw", v, w), top = c.sub("ages-top", c.add("ages-sum", x + y, vw), w), times = c.add("ages-times", v, 1);
    c.sub("ages-x", x + y, c.div("ages-y", top, times));
  } else {
    // the sum and the difference of the two unknowns, then add for 2x and subtract for 2y
    const sum = k === 1 ? u + v : k === 2 ? c.div("undo-sum", (u + v) * w, w) : c.div("undo-sum", 2 * (2 * u + v), 2);
    if (k === 1) {
      // (10y + x) − (10x + y) = 9(y − x): the model's difference is y − x, so adding gives 2y and subtracting gives 2x
      const diff = c.div("undo-difference", 9 * (y - x), 9);
      c.div("y-value", c.add("add-equations", sum, diff), 2);
      c.div("x-value", c.sub("subtract-equations", sum, diff), 2);
    } else {
      const diff = k === 2 ? c.div("undo-difference", (u - v) * (w + 1), w + 1) : v;
      c.div("x-value", c.add("add-equations", sum, diff), 2);
      c.div("y-value", c.sub("subtract-equations", sum, diff), 2);
    }
  }
  return c.steps;
}
function sysxEqs(p: number[]): string {
  const [k, u, v, w] = p;
  const [x, y] = sysxAns(p);
  if (k === 0) return `x + y = ${x + y} and x − ${w} = ${v}(y − ${w})`;
  if (k === 1) return `x + y = ${u + v} and (10y + x) − (10x + y) = ${N(9 * (v - u))}`;
  if (k === 2) return `${w}(x + y) = ${(u + v) * w} and ${w + 1}(x − y) = ${(u - v) * (w + 1)}`;
  return `x − y = ${v} and 2(x + y) = ${2 * (2 * u + v)}`;
}
function sysxCheck(p: number[], X: number, Y: number): boolean {
  const [k, u, v, w] = p;
  const [x, y] = sysxAns(p);
  if (k === 0) return close(X + Y, x + y) && close(X - w, v * (Y - w));
  if (k === 1) return Number.isInteger(X) && Number.isInteger(Y) && X >= 1 && X <= 9 && Y >= 0 && Y <= 9 && X + Y === u + v && 10 * Y + X - (10 * X + Y) === 9 * (v - u);
  if (k === 2) return close((X + Y) * w, (u + v) * w) && close((X - Y) * (w + 1), (u - v) * (w + 1));
  return close(X - Y, v) && close(2 * (X + Y), 2 * (2 * u + v));
}
function powSums(n: number): [number, number, number] {
  return [(n * (n + 1)) / 2, (n * (n + 1) * (2 * n + 1)) / 6, ((n * (n + 1)) / 2) ** 2];
}
// alcvoc: the parts of a circle, described, with the features that define each, and four symmetry questions
type VocFeat = { shape: "point" | "line" | "curve" | "region" | "sym"; ends?: "circle" | "centre"; centre?: boolean; whole?: boolean; bound?: "radii" | "chord" };
const TERMS = ["a radius", "a diameter", "a chord", "an arc", "a sector", "a segment", "the centre", "the circumference"];
const LETS: [string, string][] = [["P", "Q"], ["A", "B"], ["X", "Y"], ["C", "D"], ["M", "N"], ["K", "L"]];
const WHY = {
  chord: "A chord was called a diameter; a diameter is a chord that passes through the centre, and this one does not.",
  diameter: "It was called a radius; a radius goes from the centre to the circle, while a diameter goes right across, through the centre.",
  radius: "It was called a diameter; a diameter goes right across the circle, but this segment stops at the centre: it is a radius.",
  arc: "It was called a chord; a chord is the straight segment between the points, while the curved part of the circle is an arc.",
  sector: "It was called a segment; a segment is bounded by a chord and an arc, but this region is bounded by two radii and an arc: a sector.",
  segment: "It was called a sector; a sector is bounded by two radii, but this region is bounded by a chord and an arc: a segment.",
  centre: "It was called a radius; the radius is the distance (or the segment) from the centre, and the point itself is the centre.",
  circumference: "It was called an arc; an arc is only part of the circle, and the whole boundary is the circumference.",
};
const VOC: { say: (L: [string, string], v: number) => string; ans: string; mix?: string; why: string; feat: VocFeat; not?: string[]; choices?: string[] }[] = [
  { say: (L) => `${L[0]}${L[1]} is a straight line segment joining two points ${L[0]} and ${L[1]} of a circle with centre O, and it does not pass through O. What is ${L[0]}${L[1]} called?`, ans: "a chord", mix: "a diameter", why: WHY.chord, feat: { shape: "line", ends: "circle", centre: false } },
  { say: (L, v) => `A straight steel rod ${L[0]}${L[1]}, ${v * 10} cm long, is fixed across a round window with both ends on the frame; it does not pass through the middle of the window. In the language of circles, what is the rod?`, ans: "a chord", mix: "a diameter", why: WHY.chord, feat: { shape: "line", ends: "circle", centre: false } },
  { say: (L, v) => `In a circle with centre O and radius ${v} cm, ${L[0]}${L[1]} joins two points of the circle, passes through O and is ${2 * v} cm long. What is ${L[0]}${L[1]} called?`, ans: "a diameter", mix: "a radius", why: WHY.diameter, feat: { shape: "line", ends: "circle", centre: true }, not: ["a chord"] },
  { say: (L, v) => `A straight path ${L[0]}${L[1]} crosses a round park of radius ${v * 10} m from one edge to the other, passing through the fountain at its centre. In the language of circles, what is the path?`, ans: "a diameter", mix: "a radius", why: WHY.diameter, feat: { shape: "line", ends: "circle", centre: true }, not: ["a chord"] },
  { say: (L, v) => `O is the centre of a circle of radius ${v} cm and ${L[0]} is a point on the circle. What is the line segment O${L[0]} called?`, ans: "a radius", mix: "a diameter", why: WHY.radius, feat: { shape: "line", ends: "centre" } },
  { say: (L, v) => `A spoke of a bicycle wheel goes straight from the hub at the centre to the point ${L[0]} on the rim, ${v * 5} cm away. In the language of circles, what is the spoke?`, ans: "a radius", mix: "a diameter", why: WHY.radius, feat: { shape: "line", ends: "centre" } },
  { say: (L, v) => `${L[0]} and ${L[1]} are two points on a circle of radius ${v} cm. What is the curved part of the circle from ${L[0]} to ${L[1]} (the shorter way round) called?`, ans: "an arc", mix: "a chord", why: WHY.arc, feat: { shape: "curve", whole: false } },
  { say: (L, v) => `A round pizza of radius ${v * 2} cm is cut into slices from the centre. In the language of circles, what is the curved crust edge ${L[0]}${L[1]} of one slice?`, ans: "an arc", mix: "a chord", why: WHY.arc, feat: { shape: "curve", whole: false } },
  { say: (L, v) => `In a circle with centre O and radius ${v} cm, what is the region bounded by the two radii O${L[0]}, O${L[1]} and the arc ${L[0]}${L[1]} called?`, ans: "a sector", mix: "a segment", why: WHY.sector, feat: { shape: "region", bound: "radii" } },
  { say: (L, v) => `A round cake of radius ${v * 2} cm is cut by two straight cuts O${L[0]} and O${L[1]} from its centre O to the edge. In the language of circles, what is the piece between the two cuts?`, ans: "a sector", mix: "a segment", why: WHY.sector, feat: { shape: "region", bound: "radii" } },
  { say: (L, v) => `In a circle of radius ${v} cm, ${L[0]}${L[1]} is a chord. What is the region bounded by the chord ${L[0]}${L[1]} and the arc ${L[0]}${L[1]} called?`, ans: "a segment", mix: "a sector", why: WHY.segment, feat: { shape: "region", bound: "chord" } },
  { say: (L, v) => `A round roti of radius ${v * 2} cm is cut once, straight across from ${L[0]} to ${L[1]} on its edge, and the cut misses the centre. In the language of circles, what is the smaller piece cut off?`, ans: "a segment", mix: "a sector", why: WHY.segment, feat: { shape: "region", bound: "chord" } },
  { say: (L, v) => `Every point of a circle is exactly ${v} cm from the point ${L[0]} inside it. What is the point ${L[0]} called?`, ans: "the centre", mix: "a radius", why: WHY.centre, feat: { shape: "point" } },
  { say: (L, v) => `What is the name for the complete boundary of the circle with centre ${L[0]} and radius ${v} cm — the whole curve, whose length is 2π × ${v} cm?`, ans: "the circumference", mix: "an arc", why: WHY.circumference, feat: { shape: "curve", whole: true } },
  { say: (L, v) => `A wire is bent all the way round the edge of a circular well with centre ${L[0]} and radius ${v} m. In the language of circles, which part of the circle does the wire follow?`, ans: "the circumference", mix: "an arc", why: WHY.circumference, feat: { shape: "curve", whole: true } },
  { say: (L, v) => `A line segment ${L[0]}${L[1]} of length ${v} cm has both its ends on a circle of radius ${v} cm. What is ${L[0]}${L[1]} called?`, ans: "a chord", mix: "a diameter", why: WHY.chord, feat: { shape: "line", ends: "circle", centre: false } },
  { say: (L, v) => `How many lines of symmetry does a circle with centre ${L[0]} and radius ${v} cm have?`, ans: "infinitely many", choices: ["infinitely many", "exactly one", "exactly two", "exactly four"], mix: "exactly two", why: "Only the two diameters across and up-and-down were counted; EVERY line through the centre is a line of symmetry, so there are infinitely many.", feat: { shape: "sym" } },
  { say: (L, v) => `A circle has centre ${L[0]} and radius ${v} cm. Which lines are lines of symmetry of the circle?`, ans: "every line through the centre", choices: ["every line through the centre", "every chord of the circle", "only one diameter", "no straight line"], mix: "every chord of the circle", why: "A chord that misses the centre cuts the circle into two unequal parts, so it is not a line of symmetry; only lines through the centre are.", feat: { shape: "sym" } },
  { say: (L, v) => `A circle with centre ${L[0]} is turned about ${L[0]} through ${10 * v + 7}°. Does it fit exactly onto itself?`, ans: "Yes: it fits onto itself after a turn through any angle", choices: ["Yes: it fits onto itself after a turn through any angle", "No: only after turns of 90°, 180°, 270° or 360°", "No: only after a turn of 180° or 360°", "No: only after a full turn of 360°"], mix: "No: only after turns of 90°, 180°, 270° or 360°", why: "The circle was treated like a square; a circle fits onto itself after a turn about its centre through ANY angle.", feat: { shape: "sym" } },
  { say: (L, v) => `${L[0]} is a point on a circle with centre O and radius ${v} cm. ${L[0]} is reflected in a diameter of the circle that does not pass through ${L[0]}. Where is the image of ${L[0]}?`, ans: "on the same circle", choices: ["on the same circle", "at the centre O", "outside the circle", "inside the circle, but not at O"], mix: "inside the circle, but not at O", why: "Reflection in a line through the centre keeps every distance from the centre the same, so the image is still on the circle.", feat: { shape: "sym" } },
];
/** alcvoc: the four options in a fixed order for these parameters. */
function vocOpts(p: number[]): string[] {
  const it = VOC[p[0]];
  if (it.choices) {
    return perm(p, 4).map((i) => it.choices![i]);
  }
  const rest = TERMS.filter((t) => t !== it.ans && t !== it.mix && !(it.not ?? []).includes(t));
  const h = hsh(`voc${p.join(",")}`);
  const o1 = rest[h % rest.length];
  const rest2 = rest.filter((t) => t !== o1);
  const o2 = rest2[(h >>> 8) % rest2.length];
  const items = [it.ans, it.mix!, o1, o2];
  return perm(p, 4).map((i) => items[i]);
}
/** Which options are true, by an independent route: the features of a part decide its name; the symmetry questions are
 * checked by reflecting and turning points of a unit circle. */
function vocTruth(p: number[], opts: string[]): boolean[] {
  const it = VOC[p[0]];
  if (it.feat.shape !== "sym") {
    const f = it.feat;
    const name = f.shape === "point" ? "the centre" : f.shape === "curve" ? (f.whole ? "the circumference" : "an arc") : f.shape === "line" ? (f.ends === "centre" ? "a radius" : f.centre ? "a diameter" : "a chord") : f.bound === "radii" ? "a sector" : "a segment";
    return opts.map((o) => o === name);
  }
  const pts: P2[] = [...Array(36).keys()].map((i) => [Math.cos(0.3 + i * 0.1745), Math.sin(0.3 + i * 0.1745)]);
  const onC = (q: P2) => Math.abs(Math.hypot(q[0], q[1]) - 1) < 1e-9;
  const refl = (q: P2, deg: number, off: number): P2 => {
    const d: P2 = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
    const P0: P2 = [-off * d[1], off * d[0]];
    const t = (q[0] - P0[0]) * d[0] + (q[1] - P0[1]) * d[1];
    return [2 * (P0[0] + t * d[0]) - q[0], 2 * (P0[1] + t * d[1]) - q[1]];
  };
  const throughO = [0, 17, 45, 90, 123, 160].every((a) => pts.every((q) => onC(refl(q, a, 0))));
  const chordLine = pts.every((q) => onC(refl(q, 30, 0.5)));
  const th = ((10 * (3 + 2 * p[2]) + 7) * Math.PI) / 180;
  const rot = pts.every((q) => onC([q[0] * Math.cos(th) - q[1] * Math.sin(th), q[0] * Math.sin(th) + q[1] * Math.cos(th)]));
  const img = refl([Math.cos(0.7), Math.sin(0.7)], 0, 0);
  const dist = Math.hypot(img[0], img[1]);
  const base = it.choices!;
  const tv: boolean[] =
    p[0] === 16 ? [throughO, false, false, false] : p[0] === 17 ? [throughO, chordLine, !throughO, false] : p[0] === 18 ? [rot, !rot, !rot, !rot] : [Math.abs(dist - 1) < 1e-9, dist < 1e-9, dist > 1 + 1e-9, dist > 1e-9 && dist < 1 - 1e-9];
  return opts.map((o) => tv[base.indexOf(o)]);
}
/** alcyc: angles are in steps of 5°. */
function cyc5([k, x, y, z]: number[]): number[] {
  return [k, 5 * x, 5 * y, 5 * z];
}
function cycOk(q: number[]): boolean {
  const [k, x, y, z] = cyc5(q);
  if (k === 0) {
    const d = 360 - x - y - z;
    return z >= 30 && z <= 150 && d >= 30 && d <= 150;
  }
  return z === 0 && x >= 30 && y >= 30 && x <= 150 && y <= 150 && !(k === 1 && x + y === 180 && x === y) && !(k === 2 && x === 90 && y === 90);
}
function cycKeep(q: number[]): boolean {
  if (!cycOk(q)) return false;
  const [k, x, y, z] = cyc5(q);
  const h = hsh(`cyc${q.join(",")}`);
  if (k === 0) return x + z === 180 ? h % 3 === 0 : x + y === 180 ? h % 4 === 0 : h % 60 === 0;
  if (k === 1) return x === y || x + y === 180 ? true : h % 25 === 0;
  return x + y === 180 || x === y ? true : h % 25 === 0;
}
/** alzgr: the polynomial (x³ first), the segments of its graph inside the window, and its zeros counted on a grid. */
function zgrOk([t, a, b, c, s]: number[]): boolean {
  if (s > 1) return false;
  if (t === 0) return a < b && c === 0 && zgrBulge([t, a, b, c, s]);
  if (t === 1) return b === 0 && c === 0;
  if (t === 2) return b === 0 && c >= 1 && c <= 3;
  if (t === 3) return a < b && b < c && zgrBulge([t, a, b, c, s]);
  if (t === 4) return c === 0;
  return a !== b && c === 0 && zgrBulge([t, a, b, c, s]);
}
/** Between every two neighbouring zeros the curve moves at least 1 unit away from the x-axis (so the zeros are easy
 * to tell apart on a ±5 axis). */
function zgrBulge(p: number[]): boolean {
  const [t, a, b, c] = p;
  const zs = (t === 3 ? [a, b, c] : [a, b]).sort((u, v) => u - v);
  const P = zgrPoly(p);
  for (let i = 0; i + 1 < zs.length; i++) {
    let m = 0;
    for (let k = 1; k < 100; k++) m = Math.max(m, Math.abs(horner(P, zs[i] + ((zs[i + 1] - zs[i]) * k) / 100)));
    if (m < 1) return false;
  }
  return true;
}
function zgrPoly([t, a, b, c, s]: number[]): number[] {
  const sg = s ? -1 : 1;
  const P = t === 0 ? mulP([1, -a], [1, -b]) : t === 1 ? mulP([1, -a], [1, -a]) : t === 2 ? [1, -2 * a, a * a + c] : t === 3 ? mulP(mulP([1, -a], [1, -b]), [1, -c]) : t === 4 ? mulP([1, -a], [1, -2 * b, b * b + 1]) : mulP(mulP([1, -a], [1, -a]), [1, -b]);
  return P.map((x) => (sg * x) / (t >= 3 ? 2 : 1));
}
function zgrSegs(p: number[]): [[number, number], [number, number]][] {
  const P = zgrPoly(p);
  const out: [[number, number], [number, number]][] = [];
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  for (let i = -50; i < 50; i++) {
    const [x1, x2] = [i / 10, (i + 1) / 10];
    const [y1, y2] = [horner(P, x1), horner(P, x2)];
    if (Math.abs(y1) <= 5 && Math.abs(y2) <= 5) out.push([[r3(x1), r3(y1)], [r3(x2), r3(y2)]]);
  }
  return out;
}
function zgrCount(P: number[]): number {
  const vs = [...Array(49).keys()].map((i) => horner(P, -6 + i / 4));
  let n = vs.filter((v) => Math.abs(v) < 1e-12).length;
  for (let i = 0; i + 1 < vs.length; i++) if (Math.abs(vs[i]) >= 1e-12 && Math.abs(vs[i + 1]) >= 1e-12 && Math.sign(vs[i]) !== Math.sign(vs[i + 1])) n++;
  return n;
}
function zgrTurns(P: number[]): number {
  const dP = P.slice(0, -1).map((c, i) => c * (P.length - 1 - i));
  let n = 0;
  let prev = horner(dP, -6);
  for (let i = 1; i <= 1200; i++) {
    const v = horner(dP, -6 + i / 100);
    if (v !== 0 && prev !== 0 && Math.sign(v) !== Math.sign(prev)) n++;
    if (v !== 0) prev = v;
  }
  return n;
}
/** al3cons: the three equations as [coefficients, constant]. */
function sys3Eqs([k, x, y, z, kind, m]: number[]): [number[], number][] {
  const rows = M3[k];
  const c = (r: number[]) => r[0] * x + r[1] * y + r[2] * z;
  if (kind === 0) return rows.map((r) => [r, c(r)] as [number[], number]);
  const lam = [1, -1, 2][m];
  const r3 = rows[0].map((v, i) => v + lam * rows[1][i]);
  return [[rows[0], c(rows[0])], [rows[1], c(rows[1])], [r3, c(r3) + (kind === 1 ? m + 1 : 0)]];
}

/** al3sys and al3cons: eliminate one column at a time, recording the arithmetic on the printed equations. */
function threeVariableWork(equations: [number[], number][]) {
  const r = calc(SYS3);
  const rows = equations.map(([coefficients, rhs]) => [...coefficients, rhs]);
  const pivots: number[] = [];
  for (let col = 0; col < 3; col++) {
    const lead = pivots.length;
    const pivot = rows.findIndex((row, i) => i >= lead && row[col] !== 0);
    if (pivot === -1) continue;
    if (pivot !== lead) {
      r.steps.push(st(`swap-${lead + 1}`, "swap-equations", SYS3, [lead + 1, pivot + 1], "Swap the equations to use a non-zero coefficient"));
      [rows[lead], rows[pivot]] = [rows[pivot], rows[lead]];
    }
    pivots.push(col);
    for (let i = lead + 1; i < 3; i++) {
      const a = rows[lead][col], b = rows[i][col];
      if (b === 0) continue;
      const label = `eliminate-${col + 1}-row-${i + 1}`;
      r.steps.push(st(label, "row-elimination", SYS3, [lead + 1, i + 1, a, b], `Multiply equation ${i + 1} by ${a} and subtract ${b} times equation ${lead + 1}`));
      rows[i] = rows[i].map((value, j) => j < col ? value : r.sub(`${label}-difference-${j + 1}`,
        a === 1 ? value : r.mul(`${label}-scale-target-${j + 1}`, a, value),
        b === 1 ? rows[lead][j] : r.mul(`${label}-scale-pivot-${j + 1}`, b, rows[lead][j])));
    }
  }
  return { r, rows, pivots };
}
function explainThreeVariableStep(s: Step): string {
  if (opSym[s.op]) {
    const label = s.op === "multiply" ? "Multiply to scale a coefficient or substitute a known value" : s.op === "subtract" ? "Subtract to remove a term" : "Divide by the remaining coefficient";
    return `${label}: ${Q(Number(s.inputs[0]))} ${opSym[s.op]} ${pq(Number(s.inputs[1]))} = ${Q(Number(s.value))}`;
  }
  return String(s.value);
}
const whyThreeVariableStep = (s: Step): string[] =>
  s.op === "multiply" ? ["Scale the equation or substitute the known value, keeping the sign."] :
  s.op === "subtract" ? ["Subtracting the scaled terms cancels the selected variable or leaves the term still to solve."] :
  s.op === "divide" ? ["Once only one variable remains, divide both sides by its non-zero coefficient."] :
  ["Swap equations when needed to use a non-zero coefficient, then combine them without changing their solutions."];

// arith-ops@1: the families whose solutions show every signed operation explain those steps in one line each
const OPS: Record<string, Record<string, [string, string]>> = {
  alsys: SYS_OPS, altria: SHOE_OPS, aldisk: DISK_OPS, alsym: SYM_OPS, alcoll: COLL_OPS, alrem: REM_OPS, alfack: FACK_OPS, almid: MID_OPS,
  // arith-ops@2
  alpmul: PMUL_OPS, alpdiv: SYNTH_OPS, alcub: { ...SYNTH_OPS, ...PAIR_OPS }, allcm: PAIR_OPS, alratl: PAIR_OPS, alratx: PAIR_OPS,
  alcompx: COMPX_OPS, alsysw: SYS_OPS, alpsq: PSQ_OPS, aladd: ADD_OPS, almono: MONO_OPS, alldiv: LDIV_OPS, alsplit: SPLIT_OPS,
  algcd3: { ...PAIR_OPS, ...TRIPLE_OPS }, alglp: { ...LINTIMES_OPS, ...SYNTH_OPS, ...PAIR_OPS }, alrop: { ...PAIR_OPS, ...ROP_OPS }, alsump: SUMP_OPS,
  aldist: {
    "across-squared": ["Across squared", "Square the across side by multiplying it by itself: two negatives give a positive."],
    "up-squared": ["Up squared", "Square the up side the same way; a square is never negative."],
  },
  alchord: {
    "halve-chord": ["Half the chord", "The perpendicular from the centre divides the chord into equal halves, so divide its length by two."],
    "four-times-square": ["Move the factor inside the square root", "Doubling a square root multiplies the number under it by four, because two squared is four."],
    "radius-squared": ["The radius squared", "The radius is the longest side of the right triangle; square it by multiplying it by itself."],
    "other-squared": ["The other side squared", "Square the known shorter side the same way."],
    "difference": ["Take the squares away", "The radius is the hypotenuse, so the unknown side squared is radius² minus the other side squared."],
  },
  alquad: QUAD_OPS,
  alform: {
    "two-u": ["Sum of the zeros: 2 × the whole-number part", "Adding the two zeros, the + √ and the − √ cancel, leaving the whole-number part twice. Keep the sign: 2 times a negative is negative."],
    "u-squared": ["The whole-number part squared", "The product of the zeros is a difference of two squares: the whole-number part squared take away the number under the √. Square it first; two negatives give a positive."],
    "u2-minus-v": ["Product of the zeros: take away the number under the √", "(√ of a number) × (√ of the same number) is that number, and it is taken away."],
    "b-coefficient": ["The x coefficient: (−1) × sum", "In x² − (sum)x + (product) the sum is taken away, so the x coefficient is the sum with its sign changed."],
  },
  alkcase: { "k-value": ["m times the first coefficient", "The second equation is m times the first, so the matching coefficient is m times as big, with its sign."] },
  // slip-visibility@1
  algcd: PAIR_OPS,
  alsysx: {
    "undo-sum": ["The sum of the two unknowns", "Divide by the number the sum was multiplied by, to undo it."],
    "undo-difference": ["The difference of the two unknowns", "Divide by the number the difference was multiplied by, to undo it."],
    "add-equations": ["Add the two equations", "Adding the sum and the difference cancels one unknown and leaves twice the other."],
    "subtract-equations": ["Subtract the two equations", "Subtracting the difference from the sum cancels the unknown that has the same sign in both. The other unknown is left twice."],
    "x-value": ["Halve it", "Twice the first unknown is known, so divide by 2."],
    "y-value": ["Halve it", "Twice the second unknown is known, so divide by 2."],
    "ages-vw": ["Open the bracket", "v(y − w) is vy − vw: multiply the times by the years."],
    "ages-sum": ["Put the ages together", "Substituting x = vy − vw + w into x + y = S gives (v + 1)y = S + vw − w; first add vw."],
    "ages-top": ["Take away the years", "Then take away w to finish the right-hand side."],
    "ages-times": ["How many times y", "vy and y together make (v + 1) lots of y."],
    "ages-y": ["The son's age", "Divide both sides by v + 1 to leave y on its own."],
    "ages-x": ["The father's age", "The two ages add to the sum, so take the son's age away."],
  },
};
B12.splice(0, B12.length, ...B12.map((d) => (OPS[d.id] ? withOps(d, OPS[d.id]) : d)));
