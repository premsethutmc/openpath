/**
 * Families b34 (families@2, constructions@1): ruler-and-compasses constructions, Classes 6–10, as questions a computer can
 * mark. A free drawing cannot be checked by a machine, so each question asks what the construction gives, or what the
 * next step of it is: the length or angle it makes, the radius the compasses are opened to, the point that is joined.
 *   cnbas   Class 6   the middle of a segment, adding and taking away lengths with compasses, halving an angle, a diameter
 *   cntri   Class 7   triangles from three sides (SSS), from two angles and the side between (ASA), right triangles (RHS)
 *   cnquad  Class 8   parallelograms, rhombuses from their diagonals, rectangles from a side and a diagonal, the fourth angle
 *   cnbis   Class 9   bisecting the angle between two constructed rays, repeated bisection, points on a perpendicular bisector
 *   cnroot  Class 9   √n on the number line (the right triangle and the arc), the square-root spiral, the semicircle method
 *   cnscl   Class 10  a triangle similar to a given one at a scale factor m/n: its sides, and the points on the ray
 *
 * Every question carries its picture: a construction drawn by the diagram engine (figure-marks.ts, with compass arcs).
 * Every `validate` builds the construction in coordinates, the way the compasses do (crossing circles, equal steps along
 * a ray, parallel lines), and measures the answer on it: a different method from `solve`, which uses the rule.
 * All wording is OpenPath's own.
 */
import type { Bug, Def, Step, Value, Visual } from "../family-kit";
import { near } from "../family-kit";
import { stepModel } from "../step-model";

const BAS = "MATH.geometry.basic-constructions";
const TRI = "MATH.geometry.construction-triangles";
const QUAD = "MATH.geometry.construction-quadrilaterals";
const BIS = "MATH.geometry.constructions-bisectors";
const ROOT = "MATH.number.root-length-construction";
const SCL = "MATH.geometry.scaled-construction";

const none = () => null;
const inBox = (p: number[], d: [number, number][]) => p.length === d.length && p.every((v, i) => Number.isInteger(v) && v >= d[i][0] && v <= d[i][1]);
const gate = (d: [number, number][], keep: (p: number[]) => boolean, why: string) => (p: number[]) => (inBox(p, d) && keep(p) ? null : why);
const Bg = (id: string, kind: Bug["kind"], competency: string, says: string, predict: Bug["predict"]): Bug => ({ id, kind, competency, says, predict });
/** Keep explanations whose prediction is a real, positive, different answer (and only the first of equal ones). */
const differ = (answer: Value, list: Bug[]): Bug[] => {
  const seen = new Set<string>([String(answer)]);
  return list.filter((b) => {
    if (typeof b.predict !== "number" || !Number.isFinite(b.predict) || b.predict <= 0) return false;
    const k = String(Math.round(b.predict * 1e9) / 1e9);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};
const fmt = (x: number) => String(Math.round(x * 1e9) / 1e9);
const step = (w: Record<string, string[]>) => (s: Step) => w[s.id] ?? w[s.id.replace(/\d+$/, "")] ?? null;
const r9 = (x: number) => Math.round(x * 1e9) / 1e9;
/** A family whose stored parameters are steps (an angle in tens of degrees stored as 7 for 70°): every function that reads
 * the mathematics gets the real values from `real`; the domain, keep, reject and variants work on the stored steps. */
const stepped = (d: Def, real: (p: number[]) => number[]): Def => {
  const w = <T,>(fn: ((p: number[]) => T) | undefined) => (fn ? (p: number[]) => fn(real(p)) : undefined);
  return { ...d, prompt: w(d.prompt)!, solve: w(d.solve)!, validate: (p, v) => d.validate(real(p), v), bugs: w(d.bugs)!, distractors: w(d.distractors), figure: w(d.figure), difficulty: w(d.difficulty) };
};

// ---------------------------------------------------------------- the construction, in coordinates (for validate)

type P = [number, number];
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const ray = (deg: number, r = 1, from: P = [0, 0]): P => [from[0] + r * Math.cos((deg * Math.PI) / 180), from[1] + r * Math.sin((deg * Math.PI) / 180)];
/** Where two compass circles cross (centre, radius each): the crossing above the line of centres first. */
const circles = (c1: P, r1: number, c2: P, r2: number): [P, P] | null => {
  const d = dist(c1, c2);
  if (d === 0 || d > r1 + r2 + 1e-12 || d < Math.abs(r1 - r2) - 1e-12) return null;
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const [ux, uy] = [(c2[0] - c1[0]) / d, (c2[1] - c1[1]) / d];
  const m: P = [c1[0] + a * ux, c1[1] + a * uy];
  return [[m[0] - h * uy, m[1] + h * ux], [m[0] + h * uy, m[1] - h * ux]];
};
/** Where the lines p + t·d and q + u·e meet. */
const meet = (p: P, d: P, q: P, e: P): P => {
  const t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / (d[0] * e[1] - d[1] * e[0]);
  return [p[0] + t * d[0], p[1] + t * d[1]];
};
/** The angle at Q between QA and QB, in degrees (measured, as with a protractor). */
const angleAt = (Q: P, A: P, B: P) => {
  const [u, v] = [sub(A, Q), sub(B, Q)];
  return (Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))))) * 180) / Math.PI;
};
/** The bisector of the angle at O between rays at p° and q°, as the compasses find it: an arc of radius 3 from O cuts the
 * arms, equal arcs of radius 4 from those two points cross at X (the crossing inside the angle). */
const bisectPoint = (p: number, q: number): P => {
  const [A, B] = [ray(p, 3), ray(q, 3)];
  return circles(A, 4, B, 4)!.sort((s, t) => Math.hypot(...t) - Math.hypot(...s) || t[1] - s[1])[0];
};
/** The direction of that bisector, in degrees from the first arm's line. */
const bisectWithCompasses = (p: number, q: number): number => {
  const X = bisectPoint(p, q);
  let d = (Math.atan2(X[1], X[0]) * 180) / Math.PI;
  if (d < -1e-9) d += 360;
  return d;
};
/** The other side of a right triangle, measured: build it from its three sides with the compasses (SSS) and check the
 * angle between the two shorter sides is 90°. */
const rightWith = (leg: number, other: number, hyp: number) => {
  const C = circles([0, 0], other, [0, leg], hyp);
  return !!C && Math.abs(angleAt([0, 0], [0, leg], C[0]) - 90) < 1e-6;
};

// ---------------------------------------------------------------- pictures: a construction for the diagram engine

type Part =
  | { p: "point"; at: P; label?: string; side?: string }
  | { p: "segment"; from: P; to: P; dashed?: boolean; accent?: boolean; ticks?: 1 | 2 | 3 }
  | { p: "arc"; at: P; r: number; from: number; to: number; accent?: boolean }
  | { p: "circle"; at: P; r: number; dashed?: boolean }
  | { p: "right"; at: P; a: P; b: P }
  | { p: "text"; at: P; s: string; accent?: boolean };
/** Place a construction drawn in centimetres (y upwards) into the diagram box, as large as fits; the arcs keep their angles. */
function drawing(says: string, parts: Part[], w = 320, h = 200): Visual {
  const pts: P[] = [];
  for (const q of parts) {
    if (q.p === "point" || q.p === "text") pts.push(q.at);
    else if (q.p === "segment") pts.push(q.from, q.to);
    else if (q.p === "right") pts.push(q.at);
    else if (q.p === "circle") pts.push([q.at[0] - q.r, q.at[1] - q.r], [q.at[0] + q.r, q.at[1] + q.r]);
    else for (let t = q.from; t <= q.to + 1e-9; t += Math.max(1, (q.to - q.from) / 24)) pts.push(ray(t, q.r, q.at));
  }
  const xs = pts.map((x) => x[0]), ys = pts.map((x) => x[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const M = 26;
  const k = Math.min((w - 2 * M) / Math.max(x1 - x0, 1e-6), (h - 2 * M) / Math.max(y1 - y0, 1e-6));
  const ox = (w - k * (x1 - x0)) / 2, oy = (h - k * (y1 - y0)) / 2;
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const S = (a: P): [number, number] => [r2(ox + k * (a[0] - x0)), r2(h - oy - k * (a[1] - y0))];
  const out = parts.map((q) => {
    if (q.p === "point" || q.p === "text") return { ...q, at: S(q.at) };
    if (q.p === "segment") return { ...q, from: S(q.from), to: S(q.to) };
    if (q.p === "right") return { ...q, at: S(q.at), a: S(q.a), b: S(q.b) };
    return { ...q, at: S(q.at), r: r2(k * q.r) };
  });
  return { type: "diagram", w, h, says, parts: out } as Visual;
}
/** A short compass arc through point X, drawn from centre C (±span degrees either side of X). */
const arcThrough = (C: P, X: P, span = 14, accent = false): Part => {
  const t = (Math.atan2(X[1] - C[1], X[0] - C[0]) * 180) / Math.PI;
  return { p: "arc", at: C, r: dist(C, X), from: t - span, to: t + span, accent };
};
const mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const lbl = (a: P, b: P, s: string, off = 0.45): Part => {
  const [dx, dy] = sub(b, a), d = Math.hypot(dx, dy) || 1;
  const m = mid(a, b);
  return { p: "text", at: [m[0] - (dy / d) * off, m[1] + (dx / d) * off], s };
};

// ---------------------------------------------------------------- Pythagorean triples used by the right-angle questions

/** [leg, leg, hypotenuse], small enough to draw in a notebook. */
const TRIPLES: [number, number, number][] = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [12, 16, 20], [7, 24, 25], [20, 21, 29]];
const legsOf = (i: number, swap: number): [number, number, number] => { const [a, b, c] = TRIPLES[i]; return swap ? [b, a, c] : [a, b, c]; };

// ================================================================ cnbas: Class 6

const BAS_ANGLES = [60, 90, 120, 180];
const basAnswer = ([f, a, b]: number[]) => (f === 0 ? a / 2 : f === 1 ? a + b : f === 2 ? a - b : f === 3 ? BAS_ANGLES[a] / 2 : 2 * a);

const cnbas: Def = {
  id: "cnbas",
  arity: 3,
  title: "What a ruler-and-compasses construction gives (Class 6)",
  competency: BAS,
  type: "fraction",
  decimals: true,
  mc: true,
  parse: none,
  domain: [[0, 4], [0, 14], [0, 11]],
  keep: ([f, a, b]) =>
    f === 0 ? a >= 3 && b === 0
    : f === 1 || f === 2 ? a >= 3 && a <= 12 && b >= 2 && b < a
    : f === 3 ? a <= 3 && b === 0
    : a >= 2 && a <= 10 && b === 0,
  reject: (p) => gate([[0, 4], [0, 14], [0, 11]], (q) => cnbas.keep!(q), "Forms 0–4 with lengths a notebook can hold.")(p),
  prompt: ([f, a, b]) =>
    f === 0 ? `Draw AB = ${a} cm. With centre A and then centre B, and the same radius (more than half of AB), draw arcs above and below AB. Join the two points where the arcs cross; this line meets AB at M. How long is AM, in cm?`
    : f === 1 ? `Draw a line and mark a point P on it. Open the compasses to ${a} cm and mark Q on the line from P. Then open them to ${b} cm and, from Q, mark R further along the line, away from P. How long is PR, in cm?`
    : f === 2 ? `Draw a line and mark a point P on it. Open the compasses to ${a} cm and mark Q on the line from P. Then open them to ${b} cm and, from Q, mark R back towards P. How long is PR, in cm?`
    : f === 3 ? `Construct ${a === 0 ? "an angle of 60° with compasses (an arc from the corner, then the same arc from where it cuts the arm)" : a === 1 ? "an angle of 90° at a point on a line" : a === 2 ? "an angle of 120° with compasses (two equal steps of the same arc)" : "a straight angle (a point on a straight line)"}. Then bisect it with compasses. What is each of the two equal angles, in degrees?`
    : `Open the compasses to ${a} cm, put the point at O and draw a circle. A straight line through O meets the circle at A and B. How long is AB, in cm?`,
  solve: ([f, a, b]) => {
    const m = stepModel(BAS);
    if (f === 0) m.divide("half", a, 2);
    else if (f === 1) m.add("sum", a, b);
    else if (f === 2) m.subtract("difference", a, b);
    else if (f === 3) { m.named("start", "read-angle", [BAS_ANGLES[a]], BAS_ANGLES[a]); m.divide("half", BAS_ANGLES[a], 2); }
    else m.multiply("diameter", a, 2);
    return { steps: m.steps, answer: m.steps.at(-1)!.value as number };
  },
  // the construction in coordinates: crossing arcs, points marked with the compasses, measured
  validate: ([f, a, b], v) => {
    const x = Number(v);
    if (f === 0) {
      const [U, D] = circles([0, 0], 0.8 * a, [a, 0], 0.8 * a)!;
      const M = meet(U, sub(D, U), [0, 0], [1, 0]);
      return near(dist([0, 0], M), x);
    }
    if (f === 1 || f === 2) {
      const Q: P = [a, 0];
      const R: P = [Q[0] + (f === 1 ? b : -b), 0];
      return near(dist([0, 0], R), x);
    }
    if (f === 3) {
      const t = BAS_ANGLES[a];
      return near(bisectWithCompasses(0, t), x);
    }
    const [A, B] = [ray(35, a), ray(215, a)];
    return near(dist(A, B), x);
  },
  bugs: ([f, a, b]) =>
    differ(basAnswer([f, a, b]), f === 0
      ? [Bg("whole-not-half", "conceptual", BAS, "AM is only half of AB: the line through the crossing arcs cuts AB into two equal parts.", a), Bg("doubled", "procedural", BAS, "The length was doubled; M is the middle, so AM is half of AB.", 2 * a)]
      : f === 1 ? [Bg("went-back", "conceptual", BAS, "R was marked back towards P; going on away from P adds the two lengths.", a - b), Bg("only-second", "procedural", BAS, "Only QR was measured; PR runs from P, so it is PQ and QR together.", b)]
      : f === 2 ? [Bg("added-instead", "conceptual", BAS, "Going back towards P takes QR away from PQ; it does not add it.", a + b), Bg("only-second", "procedural", BAS, "Only QR was measured; PR is what is left of PQ after going back.", b)]
      : f === 3 ? [Bg("whole-angle", "conceptual", BAS, "Bisecting cuts the angle into two equal parts; each part is half of it.", BAS_ANGLES[a]), Bg("third", "procedural", BAS, "A bisector makes two equal angles, not three.", BAS_ANGLES[a] / 3)]
      : [Bg("radius-only", "conceptual", BAS, "The compasses were opened to the radius; AB goes right across through O, so it is two radii.", a), Bg("radius-squared", "procedural", BAS, "The diameter is the radius twice (r + r), not r × r.", a * a)]),
  distractors: (p) => { const x = basAnswer(p); return [x + 1, x + 2, Math.max(0.5, x - 1)]; },
  variants: ([f, a, b]) => [[f, f === 3 ? (a + 1) % 4 : a + 1 > 10 ? a - 1 : a + 1, b]].filter((q) => cnbas.keep!(q)),
  explain: (s) =>
    s.id === "half" ? `Half of ${s.inputs[0]}: ${s.inputs[0]} ÷ 2 = ${fmt(s.value as number)}`
    : s.id === "sum" ? `Going on along the line adds the lengths: ${s.inputs[0]} + ${s.inputs[1]} = ${s.value}`
    : s.id === "difference" ? `Going back takes the second length away: ${s.inputs[0]} − ${s.inputs[1]} = ${s.value}`
    : s.id === "start" ? `The angle constructed first is ${s.value}°`
    : `The diameter is two radii: ${s.inputs[0]} × 2 = ${s.value}`,
  stepWhy: step({
    half: ["The bisector cuts its segment or angle into two equal parts, so each part is half."],
    sum: ["The compasses copy each length exactly; marking on, away from P, puts the two lengths end to end."],
    difference: ["Marking back towards P lays the second length on top of the first, so what is left is the difference."],
    start: ["First see which angle the compasses made; the bisector halves that angle."],
    diameter: ["Every point of the circle is one radius from O, and A and B are on opposite sides of O."],
  }),
  difficulty: ([f, a]) => (f === 4 || f === 1 ? 1 : f === 2 || (f === 0 && a % 2 === 0) ? 2 : 3) as 1 | 2 | 3,
  figure: ([f, a, b]) => {
    if (f === 0) {
      const [U, D] = circles([0, 0], 0.8 * a, [a, 0], 0.8 * a)!;
      return drawing(`A segment AB of ${a} cm. Equal arcs from A and from B cross above and below it, and the line through the two crossings meets AB at M.`, [
        { p: "segment", from: [0, 0], to: [a, 0] }, arcThrough([0, 0], U, 16), arcThrough([0, 0], D, 16), arcThrough([a, 0], U, 16), arcThrough([a, 0], D, 16),
        { p: "segment", from: U, to: D, dashed: true, accent: true }, { p: "point", at: [0, 0], label: "A", side: "w" }, { p: "point", at: [a, 0], label: "B", side: "e" }, { p: "point", at: [a / 2, 0], label: "M", side: "se" }, { p: "text", at: [a / 4, -0.09 * a], s: `${a} cm` },
      ]);
    }
    if (f === 1 || f === 2) {
      const R = f === 1 ? a + b : a - b, end = Math.max(a, R) + 1;
      return drawing(`A line with P marked. An arc of radius ${a} cm from P marks Q; an arc of radius ${b} cm from Q marks R, ${f === 1 ? "further on, away from P" : "back towards P"}.`, [
        { p: "segment", from: [-1, 0], to: [end, 0] }, arcThrough([0, 0], [a, 0], 12), arcThrough([a, 0], [R, 0], 25, true),
        { p: "point", at: [0, 0], label: "P", side: "s" }, { p: "point", at: [a, 0], label: "Q", side: "s" }, { p: "point", at: [R, 0], label: "R", side: "n" },
      ], 320, 140);
    }
    if (f === 3) {
      const t = BAS_ANGLES[a], A = ray(0, 3), B = ray(t, 3), X = bisectPoint(0, t);
      const arm = (d: number): P => ray(d, 4.2);
      return drawing(`An angle of ${t}° at O. An arc from O cuts both arms; equal arcs from those two points cross, and the line from O through the crossing bisects the angle.`, [
        { p: "segment", from: t === 180 ? arm(180) : [0, 0], to: arm(0) }, ...(t === 180 ? [] : [{ p: "segment", from: [0, 0], to: arm(t) } as Part]),
        { p: "arc", at: [0, 0], r: 3, from: -6, to: t + 6 }, arcThrough(A, X, 12), arcThrough(B, X, 12), { p: "segment", from: [0, 0], to: ray(t / 2, Math.hypot(...X) + 0.5), dashed: true, accent: true },
        { p: "point", at: [0, 0], label: "O", side: "s" }, { p: "text", at: t === 180 ? ray(140, 1.5) : ray(t * 0.22, 1.6), s: `${t}°` },
      ]);
    }
    return drawing(`A circle drawn with the compasses opened to ${a} cm, centre O. A straight line through O meets the circle at A and B.`, [
      { p: "circle", at: [0, 0], r: a }, { p: "segment", from: ray(200, a), to: ray(20, a), accent: true }, { p: "segment", from: [0, 0], to: ray(110, a), dashed: true }, lbl([0, 0], ray(110, a), `${a} cm`, 0.12 * a),
      { p: "point", at: [0, 0], label: "O", side: "s" }, { p: "point", at: ray(200, a), label: "A", side: "w" }, { p: "point", at: ray(20, a), label: "B", side: "e" },
    ]);
  },
  teach: {
    idea: "Compasses keep one distance fixed: every point of an arc is the radius away from its centre. So compasses copy lengths exactly, and a point on two equal arcs is the same distance from both centres.",
    method: "Read the construction step by step. Copying lengths along a line adds them (going on) or takes one away (going back). Two pairs of equal arcs from the ends of a segment, or from the arms of an angle, give a line that cuts it into two equal halves.",
    alternatives: [
      { id: "fold", title: "Fold the paper", kind: "conceptual", text: ["Fold a paper strip so that A lands exactly on B. The crease crosses the strip at its middle, at a right angle.", "The crossing arcs find the same crease without folding: both crossing points are equally far from A and B."] },
      { id: "string", title: "Compasses are a string", kind: "conceptual", text: ["Tie a pencil to a string and hold the other end still: the pencil draws a circle, always one string-length away.", "That is why opening the compasses to 5 cm and drawing from a point marks every place exactly 5 cm away."] },
    ],
  },
  limits: "Segments to 14 cm, sums and differences of two copied lengths, halving 60°, 90°, 120° and a straight angle, circles to 10 cm; drawing the figure itself is a written task.",
};

// ================================================================ cntri: Class 7

const triAnswer = ([f, a, b, c]: number[]) => (f === 0 ? b : f === 1 ? c : f === 2 ? a + b - 1 : f === 3 ? 180 - b - c : legsOf(a, b)[1]);
const triOk = (a: number, b: number, c: number) => a + b > c && b + c > a && a + c > b;

const cntri: Def = stepped({
  id: "cntri",
  arity: 4,
  title: "Constructing triangles: the next step and what it gives (Class 7)",
  competency: TRI,
  type: "integer",
  mc: true,
  parse: none,
  domain: [[0, 4], [0, 12], [0, 12], [0, 12]],
  keep: ([f, a, b, c]) =>
    f <= 1 ? a >= 4 && a <= 9 && b >= 3 && b <= 9 && c >= 3 && c <= 9 && new Set([a, b, c]).size === 3 && triOk(a, b, c)
    : f === 2 ? a >= 3 && a <= 12 && b >= 2 && b <= a && c === 0
    : f === 3 ? a >= 4 && a <= 9 && b >= 3 && c >= 3 && b + c <= 15 && b !== c
    : a <= 7 && b <= 1 && c === 0,
  reject: (p) => gate([[0, 4], [0, 12], [0, 12], [0, 12]], (q) => cntri.keep!(q), "Forms 0–4: sides 3–9 cm, angles in tens, right triangles from small triples.")(p),
  cap: 400,
  prompt: ([f, a, b, c]) =>
    f <= 1 ? `Construct triangle ABC with AB = ${a} cm, BC = ${b} cm and CA = ${c} cm. You have drawn AB. To find C, you draw an arc with centre ${f === 0 ? "B" : "A"}. To how many cm do you open the compasses?`
    : f === 2 ? `Meena constructs a triangle with sides of ${a} cm and ${b} cm, using compasses for the third side. If the third side is a whole number of centimetres, what is the longest it can be so that the two arcs still cross?`
    : f === 3 ? `Construct triangle ABC with AB = ${a} cm, ∠A = ${b}° and ∠B = ${c}°. The two rays meet at C. Measure ∠C. How many degrees is it?`
    : (() => { const [, l, h] = legsOf(a, b); return `Construct a right triangle PQR with the right angle at Q, hypotenuse PR = ${h} cm and side PQ = ${legsOf(a, b)[0]} cm. ${l > 12 ? "(Use 1 mm for each cm if your page is small.) " : ""}Measure QR. How long is it, in cm?`; })(),
  solve: ([f, a, b, c]) => {
    const m = stepModel(TRI);
    if (f === 0) m.named("radius", "read", ["BC", b], b);
    else if (f === 1) m.named("radius", "read", ["CA", c], c);
    else if (f === 2) { const s = m.add("sum", a, b); m.subtract("longest", s, 1); }
    else if (f === 3) { m.named("total", "recall", ["angles of a triangle"], 180); const r = m.subtract("rest", 180, b); m.subtract("third", r, c); }
    else {
      const [l, q, h] = legsOf(a, b);
      const hh = m.multiply("hyp-sq", h, h), ll = m.multiply("leg-sq", l, l), d = m.subtract("other-sq", hh, ll);
      m.named("root", "root", [d.value], q);
    }
    return { steps: m.steps, answer: m.steps.at(-1)!.value as number };
  },
  validate: ([f, a, b, c], v) => {
    const x = Number(v);
    if (f <= 1) {
      // the arc of radius x from the chosen centre must pass through the real C (found from the other two sides)
      const C = circles([0, 0], c, [a, 0], b)![0];
      return near(dist(f === 0 ? [a, 0] : [0, 0], C), x);
    }
    if (f === 2) {
      // arcs of radius b (from one end) and x (from the other) on a base of a must cross; x + 1 must not
      const crosses = (t: number) => circles([0, 0], b, [a, 0], t) !== null && a + b > t && t + b > a && t + a > b;
      return Number.isInteger(x) && crosses(x) && !crosses(x + 1);
    }
    if (f === 3) {
      const C = meet([0, 0], ray(b), [a, 0], ray(180 - c));
      return Math.abs(angleAt(C, [0, 0], [a, 0]) - x) < 1e-6;
    }
    const [l, , h] = legsOf(a, b);
    return x > 0 && rightWith(l, x, h);
  },
  bugs: ([f, a, b, c]) => {
    const ans = triAnswer([f, a, b, c]);
    if (f <= 1) return differ(ans, [Bg("base-again", "conceptual", TRI, "AB is already drawn; the arc from a corner uses the side that starts at that corner.", a), Bg("other-corner", "procedural", TRI, f === 0 ? "That length belongs to the arc from A (CA); from B the radius is BC." : "That length belongs to the arc from B (BC); from A the radius is CA.", f === 0 ? c : b)]);
    if (f === 2) return differ(ans, [Bg("equal-sum", "conceptual", TRI, "With the third side equal to the two others added, the arcs only touch on the line: the triangle goes flat. It must be shorter.", a + b), Bg("difference", "conceptual", TRI, "The difference is the shortest the third side can nearly be, not the longest.", a - b)]);
    if (f === 3) return differ(ans, [Bg("added", "procedural", TRI, "The two given angles were added; ∠C is what is left of 180° after them.", b + c), Bg("from-90", "conceptual", TRI, "The angles of a triangle add up to 180°, not 90°.", 90 - b - c), Bg("one-angle", "procedural", TRI, "Only one angle was taken from 180°; both must be.", 180 - b)]);
    const [l, q, h] = legsOf(a, b);
    return differ(ans, [Bg("added-sides", "conceptual", TRI, "The hypotenuse and a side were added; in a right triangle hypotenuse² = side² + side², so the other side² = hyp² − side².", h + l), Bg("subtracted-sides", "procedural", TRI, "The lengths were taken away without squaring them first.", h - l), Bg("no-root", "procedural", TRI, "That is QR², not QR: take its square root.", q * q)]);
  },
  distractors: (p) => { const x = triAnswer(p); return [x + 1, x + 2, Math.max(1, x - 1)]; },
  variants: ([f, a, b, c]) => [[f, a + 1, b, c]].filter((q) => cntri.keep!(q)),
  explain: (s) =>
    s.id === "radius" ? `The arc from that corner has radius ${s.inputs[0]} = ${s.value} cm`
    : s.id === "sum" ? `Add the two sides: ${s.inputs[0]} + ${s.inputs[1]} = ${s.value}`
    : s.id === "longest" ? `The third side must be shorter than that sum: ${s.inputs[0]} − 1 = ${s.value}`
    : s.id === "total" ? "The three angles of a triangle add up to 180°"
    : s.id === "rest" ? `Take away ∠A: ${s.inputs[0]} − ${s.inputs[1]} = ${s.value}`
    : s.id === "third" ? `Take away ∠B: ${s.inputs[0]} − ${s.inputs[1]} = ${s.value}`
    : s.id === "hyp-sq" ? `Square the hypotenuse: ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`
    : s.id === "leg-sq" ? `Square the side you know: ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`
    : s.id === "other-sq" ? `The other side squared: ${s.inputs[0]} − ${s.inputs[1]} = ${s.value}`
    : `Its square root: √${s.inputs[0]} = ${s.value}`,
  stepWhy: step({
    radius: ["C is the side's length away from that corner, so the compasses are opened to that side."],
    sum: ["The two arcs can only cross if the third side is shorter than the other two put together."],
    longest: ["The sum itself makes the arcs just touch on the line, with no triangle; one less is the longest whole number that works."],
    total: ["However the triangle is drawn, its three angles together make a straight angle, 180°."],
    rest: ["What the angles at A and B leave over is the angle at C."],
    third: ["What the angles at A and B leave over is the angle at C."],
    "hyp-sq": ["In a right triangle the square on the hypotenuse equals the squares on the other two sides together."],
    "leg-sq": ["Take away the square of the side you know to leave the square of the other."],
    "other-sq": ["This is QR × QR."],
    root: ["The side is the number that, multiplied by itself, gives this square."],
  }),
  difficulty: ([f]) => (f <= 1 ? 1 : f === 3 ? 2 : 3),
  figure: ([f, a, b, c]) => {
    if (f <= 1) {
      const C = circles([0, 0], c, [a, 0], b)![0];
      return drawing(`Completed construction for reference: the base AB of ${a} cm is drawn, and arcs from A and from B cross at C.`, [
        { p: "segment", from: [0, 0], to: [a, 0] }, arcThrough([0, 0], C, 14, f === 1), arcThrough([a, 0], C, 14, f === 0), { p: "segment", from: [0, 0], to: C, dashed: true }, { p: "segment", from: [a, 0], to: C, dashed: true },
        { p: "point", at: [0, 0], label: "A", side: "w" }, { p: "point", at: [a, 0], label: "B", side: "e" }, { p: "point", at: C, label: "C", side: "n" }, lbl([0, 0], [a, 0], `${a} cm`, -0.5),
      ]);
    }
    if (f === 2) {
      const C = circles([0, 0], b, [a, 0], a + b - 1)![0];
      return drawing(`A side of ${a} cm with an arc of radius ${b} cm from one end; the third side is the radius of the arc from the other end.`, [
        { p: "segment", from: [0, 0], to: [a, 0] }, arcThrough([0, 0], C, 20), arcThrough([a, 0], C, 20, true), { p: "point", at: [0, 0], side: "w" }, { p: "point", at: [a, 0], side: "e" }, lbl([0, 0], [a, 0], `${a} cm`, -0.5),
      ]);
    }
    if (f === 3) {
      const C = meet([0, 0], ray(b), [a, 0], ray(180 - c));
      return drawing(`A base AB of ${a} cm, a ray from A at ${b}° and a ray from B at ${c}°, meeting at C.`, [
        { p: "segment", from: [0, 0], to: [a, 0] }, { p: "segment", from: [0, 0], to: C }, { p: "segment", from: [a, 0], to: C },
        { p: "arc", at: [0, 0], r: 0.9, from: 0, to: b }, { p: "arc", at: [a, 0], r: 0.9, from: 180 - c, to: 180 },
        { p: "point", at: [0, 0], label: "A", side: "w" }, { p: "point", at: [a, 0], label: "B", side: "e" }, { p: "point", at: C, label: "C", side: "n" },
        { p: "text", at: ray(b / 2, 1.6), s: `${b}°` }, { p: "text", at: ray(180 - c / 2, 1.6, [a, 0]), s: `${c}°` },
      ]);
    }
    const [l, q, h] = legsOf(a, b);
    return drawing(`A right angle at Q, P on the upright arm ${l} cm from Q, and an arc of radius ${h} cm from P cutting the other arm at R.`, [
      { p: "segment", from: [0, 0], to: [q * 1.15, 0] }, { p: "segment", from: [0, 0], to: [0, l] }, { p: "right", at: [0, 0], a: [0, l], b: [q, 0] }, arcThrough([0, l], [q, 0], 8, true), { p: "segment", from: [0, l], to: [q, 0], dashed: true },
      { p: "point", at: [0, 0], label: "Q", side: "sw" }, { p: "point", at: [0, l], label: "P", side: "w" }, { p: "point", at: [q, 0], label: "R", side: "s" }, lbl([0, 0], [0, l], `${l} cm`, 0.1 * Math.max(l, q)), lbl([0, l], [q, 0], `${h} cm`, -0.1 * Math.max(l, q)),
    ]);
  },
  teach: {
    idea: "A triangle is fixed by three sides (SSS), two sides and the angle between them (SAS), two angles and the side between them (ASA), or, in a right triangle, the hypotenuse and one side (RHS). With that data the construction has only one answer.",
    method: "Draw one side first. Then find the third corner from the two ends of it: with compasses (an arc of the right radius from each end) or with angles (a ray from each end). Where the two arcs or rays cross is the corner.",
    alternatives: [
      { id: "sticks", title: "Three sticks", kind: "conceptual", text: ["Lay a stick for AB. Hold a stick of length BC at B and swing it: its end draws an arc. Do the same with CA at A.", "The two ends can meet in only one place above AB: that is C. If the two short sticks together are not longer than AB, they cannot meet at all."] },
    ],
  },
  limits: "Sides of 3–9 cm and angles in tens of degrees; right triangles from eight whole-number triples; drawing the triangle itself is a written task.",
}, ([f, a, b, c]) => (f === 3 ? [f, a, 10 * b, 10 * c] : [f, a, b, c]));

// ================================================================ cnquad: Class 8

const quadAnswer = ([f, a, b, c]: number[]) => (f === 0 ? 180 - c : f === 1 ? 2 * (a + b) : f === 2 ? legsOf(a, b)[2] : f === 3 ? legsOf(a, b)[1] : 360 - a - b - c);

const cnquad: Def = stepped({
  id: "cnquad",
  arity: 4,
  title: "Constructing quadrilaterals: what the finished figure gives (Class 8)",
  competency: QUAD,
  type: "integer",
  mc: true,
  parse: none,
  domain: [[0, 4], [0, 28], [0, 28], [0, 28]],
  keep: ([f, a, b, c]) =>
    f <= 1 ? a >= 3 && a <= 9 && b >= 3 && b <= 9 && a !== b && (f === 1 ? c === 0 : c >= 8 && c <= 28 && c !== 18)
    : f <= 3 ? a <= 7 && b <= 1 && c === 0
    : [a, b, c].every((x) => x >= 10 && x <= 28) && a + b + c >= 40 && a + b + c <= 62,
  reject: (p) => gate([[0, 4], [0, 28], [0, 28], [0, 28]], (q) => cnquad.keep!(q), "Forms 0–4: sides 3–9 cm, angles in fives, rhombuses and rectangles from whole-number triples.")(p),
  cap: 400,
  prompt: ([f, a, b, c]) =>
    f === 0 ? `Construct parallelogram ABCD with AB = ${a} cm, BC = ${b} cm and ∠B = ${c}°. Measure ∠C of the finished parallelogram. How many degrees is it?`
    : f === 1 ? `Construct parallelogram ABCD with AB = ${a} cm and BC = ${b} cm (any angle at B). Using compasses you mark D so that CD = AB and AD = BC. What is the perimeter of ABCD, in cm?`
    : f === 2 ? (() => { const [p, q] = legsOf(a, b); return `Construct rhombus ABCD with diagonals AC = ${2 * p} cm and BD = ${2 * q} cm: draw AC, construct its perpendicular bisector, and mark B and D on it. Measure the side AB. How long is it, in cm?`; })()
    : f === 3 ? (() => { const [p, , h] = legsOf(a, b); return `Construct rectangle ABCD with AB = ${p} cm and diagonal AC = ${h} cm: draw AB, construct a right angle at B, and cut the upright arm with an arc of radius ${h} cm from A. Measure BC. How long is it, in cm?`; })()
    : `Ravi constructs quadrilateral PQRS with ∠P = ${a}°, ∠Q = ${b}° and ∠R = ${c}°. Measure ∠S. How many degrees is it?`,
  solve: ([f, a, b, c]) => {
    const m = stepModel(QUAD);
    if (f === 0) { m.named("straight", "recall", ["co-interior angles of a parallelogram"], 180); m.subtract("angle", 180, c); }
    else if (f === 1) { const s = m.add("half", a, b); m.multiply("perimeter", s, 2); }
    else if (f === 2) {
      const [p, q, h] = legsOf(a, b);
      const hp = m.divide("half-ac", 2 * p, 2), hq = m.divide("half-bd", 2 * q, 2);
      const sp = m.multiply("sq-ac", hp, hp), sq = m.multiply("sq-bd", hq, hq), t = m.add("side-sq", sp, sq);
      m.named("root", "root", [t.value], h);
    } else if (f === 3) {
      const [p, q, h] = legsOf(a, b);
      const hh = m.multiply("hyp-sq", h, h), pp = m.multiply("leg-sq", p, p), d = m.subtract("other-sq", hh, pp);
      m.named("root", "root", [d.value], q);
    } else {
      m.named("total", "recall", ["angles of a quadrilateral"], 360);
      const s = m.add("pq", a, b), t = m.add("pqr", s, c);
      m.subtract("angle", 360, t);
    }
    return { steps: m.steps, answer: m.steps.at(-1)!.value as number };
  },
  validate: ([f, a, b, c], v) => {
    const x = Number(v);
    if (f <= 1) {
      // B at the origin, A along the line, C at angle ∠B; D = A + (C − B), found with the compasses: the crossing of an arc
      // of radius AB from C and an arc of radius BC from A, on the far side of AC from B
      const B: P = [0, 0], A: P = [a, 0], C = ray(f === 0 ? c : 70, b);
      const D = circles(C, a, A, b)!.sort((s, t) => dist(t, B) - dist(s, B))[0];
      return f === 0 ? Math.abs(angleAt(C, B, D) - x) < 1e-6 : near(dist(A, B) + dist(B, C) + dist(C, D) + dist(D, A), x);
    }
    if (f === 2) {
      const [p, q] = legsOf(a, b);
      // the diagonals cross at their middles at right angles
      return near(dist([-p, 0], [0, q]), x);
    }
    if (f === 3) {
      const [p, , h] = legsOf(a, b);
      return x > 0 && rightWith(p, x, h);
    }
    // the turning: walking round a quadrilateral turns 360°, and the turn at each corner is 180° − its angle
    return near(180 - a + (180 - b) + (180 - c) + (180 - x), 360);
  },
  bugs: ([f, a, b, c]) => {
    const ans = quadAnswer([f, a, b, c]);
    if (f === 0) return differ(ans, [Bg("opposite-not-next", "conceptual", QUAD, "∠C is next to ∠B, not opposite it. Angles next to each other in a parallelogram add up to 180°; only opposite angles are equal.", c), Bg("from-360", "procedural", QUAD, "Two angles next to each other add up to 180°, not 360°.", 360 - c)]);
    if (f === 1) return differ(ans, [Bg("two-sides", "conceptual", QUAD, "Only two sides were added; a parallelogram has four, two of each length.", a + b), Bg("multiplied", "procedural", QUAD, "The sides were multiplied; the perimeter is the distance round, so the sides are added.", a * b)]);
    if (f === 2) { const [p, q, h] = legsOf(a, b); return differ(ans, [Bg("whole-diagonals", "conceptual", QUAD, "The diagonals of a rhombus cut each other in half; the side joins two half-diagonals, not two whole ones.", 2 * h), Bg("added-halves", "procedural", QUAD, "The half-diagonals meet at a right angle, so the side comes from side² = half² + half², not from adding them.", p + q)]); }
    if (f === 3) { const [p, q, h] = legsOf(a, b); return differ(ans, [Bg("added-sides", "procedural", QUAD, "BC² = AC² − AB²: the diagonal and the side were added instead.", h + p), Bg("subtracted-sides", "procedural", QUAD, "The lengths were taken away without squaring them first.", h - p), Bg("no-root", "procedural", QUAD, "That is BC², not BC.", q * q)]); }
    return differ(ans, [Bg("from-180", "conceptual", QUAD, "The angles of a quadrilateral add up to 360°, not 180° (it splits into two triangles).", 180 - a - b - c), Bg("two-angles", "procedural", QUAD, "All three angles must be taken from 360°.", 360 - a - b)]);
  },
  distractors: (p) => { const x = quadAnswer(p); return [x + 5, x + 10, Math.max(1, x - 5)]; },
  variants: ([f, a, b, c]) => [[f, a, b + 1, c]].filter((q) => cnquad.keep!(q)),
  explain: (s) =>
    s.id === "straight" ? "Angles next to each other in a parallelogram add up to 180°"
    : s.id === "total" ? "The four angles of a quadrilateral add up to 360°"
    : s.id === "angle" ? `What is left: ${s.inputs[0]} − ${s.inputs[1]} = ${s.value}`
    : s.id === "half" ? `One long side and one short side: ${s.inputs[0]} + ${s.inputs[1]} = ${s.value}`
    : s.id === "perimeter" ? `There are two of each: ${s.inputs[0]} × 2 = ${s.value}`
    : s.id.startsWith("half-") ? `Half the diagonal: ${s.inputs[0]} ÷ 2 = ${s.value}`
    : s.id.startsWith("sq-") ? `Square it: ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`
    : s.id === "side-sq" ? `Add the squares: ${s.inputs[0]} + ${s.inputs[1]} = ${s.value}`
    : s.id === "hyp-sq" ? `Square the diagonal: ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`
    : s.id === "leg-sq" ? `Square the side you know: ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`
    : s.id === "other-sq" ? `The other side squared: ${s.inputs[0]} − ${s.inputs[1]} = ${s.value}`
    : s.id === "pq" ? `Add the first two angles: ${s.inputs[0]} + ${s.inputs[1]} = ${s.value}`
    : s.id === "pqr" ? `Add the third: ${s.inputs[0]} + ${s.inputs[1]} = ${s.value}`
    : `Its square root: √${s.inputs[0]} = ${s.value}`,
  stepWhy: step({
    straight: ["AB and DC are parallel, and BC crosses them; the two angles on the same side of BC are co-interior, so together they make 180°."],
    total: ["A diagonal cuts the quadrilateral into two triangles, and each triangle's angles make 180°."],
    angle: ["What the known angles leave over is the angle asked for."],
    half: ["Opposite sides of a parallelogram are equal, so going round is AB + BC twice."],
    perimeter: ["Opposite sides of a parallelogram are equal, so going round is AB + BC twice."],
    "half-ac": ["The diagonals of a rhombus cut each other in half, at right angles."],
    "half-bd": ["The diagonals of a rhombus cut each other in half, at right angles."],
    "sq-ac": ["Each side is the hypotenuse of a right triangle whose other sides are two half-diagonals."],
    "sq-bd": ["Each side is the hypotenuse of a right triangle whose other sides are two half-diagonals."],
    "side-sq": ["The square on the hypotenuse is the two squares together."],
    "hyp-sq": ["The diagonal is the hypotenuse of the right triangle ABC."],
    "leg-sq": ["Take away the square of the side you know to leave the square of the other."],
    "other-sq": ["This is BC × BC."],
    pq: ["Add the angles you know, two at a time."],
    pqr: ["Add the angles you know, two at a time."],
    root: ["The side is the number that, multiplied by itself, gives this square."],
  }),
  difficulty: ([f]) => (f === 1 ? 1 : f === 0 || f === 4 ? 2 : 3),
  figure: ([f, a, b, c]) => {
    if (f <= 1) {
      const ang = f === 0 ? c : 70, A: P = [a, 0], C = ray(ang, b), D: P = [C[0] + a, C[1]];
      return drawing(`Parallelogram ABCD: AB = ${a} cm along the bottom${f === 0 ? `, ∠B = ${c}°` : ""}, BC = ${b} cm; D is found with arcs from C and from A.`, [
        { p: "segment", from: [0, 0], to: A }, { p: "segment", from: [0, 0], to: C }, { p: "segment", from: C, to: D, dashed: true }, { p: "segment", from: A, to: D, dashed: true }, arcThrough(C, D, 12), arcThrough(A, D, 12),
        ...(f === 0 ? [{ p: "arc", at: [0, 0], r: 0.8, from: 0, to: c } as Part, { p: "text", at: ray(c / 2, 1.5), s: `${c}°` } as Part] : []),
        { p: "point", at: [0, 0], label: "B", side: "sw" }, { p: "point", at: A, label: "A", side: "se" }, { p: "point", at: C, label: "C", side: "nw" }, { p: "point", at: D, label: "D", side: "ne" },
      ]);
    }
    if (f === 2) {
      const [p, q] = legsOf(a, b);
      return drawing(`A rhombus ABCD: the diagonal AC of ${2 * p} cm across, and the diagonal BD of ${2 * q} cm along its perpendicular bisector, crossing at the middle.`, [
        { p: "segment", from: [-p, 0], to: [p, 0] }, { p: "segment", from: [0, -q], to: [0, q], dashed: true }, { p: "right", at: [0, 0], a: [p, 0], b: [0, q] },
        { p: "segment", from: [-p, 0], to: [0, q], accent: true }, { p: "segment", from: [0, q], to: [p, 0] }, { p: "segment", from: [p, 0], to: [0, -q] }, { p: "segment", from: [0, -q], to: [-p, 0] },
        { p: "point", at: [-p, 0], label: "A", side: "w" }, { p: "point", at: [0, q], label: "B", side: "n" }, { p: "point", at: [p, 0], label: "C", side: "e" }, { p: "point", at: [0, -q], label: "D", side: "s" },
      ]);
    }
    if (f === 3) {
      const [p, q, h] = legsOf(a, b);
      return drawing(`AB of ${p} cm, a right angle at B, and an arc of radius ${h} cm from A cutting the upright arm at C.`, [
        { p: "segment", from: [0, 0], to: [p, 0] }, { p: "segment", from: [p, 0], to: [p, q * 1.15] }, { p: "right", at: [p, 0], a: [0, 0], b: [p, q] }, arcThrough([0, 0], [p, q], 8, true), { p: "segment", from: [0, 0], to: [p, q], dashed: true },
        { p: "point", at: [0, 0], label: "A", side: "sw" }, { p: "point", at: [p, 0], label: "B", side: "se" }, { p: "point", at: [p, q], label: "C", side: "e" }, lbl([0, 0], [p, 0], `${p} cm`, -0.08 * Math.max(p, q)),
      ]);
    }
    return drawing(`Quadrilateral PQRS with ∠P = ${a}°, ∠Q = ${b}° and ∠R = ${c}°, drawn to those angles; ∠S is to be measured.`, (() => {
      // Circumscribe a unit circle. At an interior angle θ each tangent from the
      // vertex to its point of contact has length cot(θ/2).
      const tangent = (degrees: number) => 1 / Math.tan(degrees * Math.PI / 360);
      const Q: P = [tangent(a) + tangent(b), 0];
      const R = ray(180 - b, tangent(b) + tangent(c), Q);
      const S = ray(a, tangent(a) + tangent(360 - a - b - c));
      return [
        { p: "segment", from: [0, 0], to: Q }, { p: "segment", from: Q, to: R }, { p: "segment", from: R, to: S }, { p: "segment", from: S, to: [0, 0] },
        { p: "point", at: [0, 0], label: "P", side: "sw" }, { p: "point", at: Q, label: "Q", side: "se" }, { p: "point", at: R, label: "R", side: "ne" }, { p: "point", at: S, label: "S", side: "nw" },
      ] as Part[];
    })());
  },
  teach: {
    idea: "A quadrilateral needs five measurements to be fixed (a diagonal splits it into two triangles). Special quadrilaterals need fewer, because their properties supply the rest: opposite sides of a parallelogram are equal, the diagonals of a rhombus cut each other in half at right angles, every angle of a rectangle is 90°.",
    method: "Build it as triangles: draw one triangle from the data, then fix the last corner with two arcs or a ray. To find a length or angle of the finished figure, use the property the construction relied on.",
    alternatives: [
      { id: "two-triangles", title: "Two triangles", kind: "conceptual", text: ["Draw a diagonal: the quadrilateral is two triangles sharing it.", "That is why the angles add up to 2 × 180° = 360°, and why a quadrilateral is constructed one triangle at a time."] },
    ],
  },
  limits: "Parallelograms with sides 3–9 cm, rhombuses and rectangles from eight whole-number triples, angles in fives; drawing the figure itself is a written task.",
}, ([f, a, b, c]) => (f === 0 ? [f, a, b, 5 * c] : f === 4 ? [f, 5 * a, 5 * b, 5 * c] : [f, a, b, c]));

// ================================================================ cnbis: Class 9

/** Angles a learner constructs with compasses alone (from 0°, 60° and 90° and halving). */
const CANG = [0, 30, 45, 60, 90, 120, 135, 150, 180];
const DOUBLE = [60, 90, 120, 180];
const bisAnswer = ([f, a, b]: number[]) => (f === 0 ? CANG[a] + (CANG[b] - CANG[a]) / 2 : f === 1 ? DOUBLE[a] / 2 ** b : f === 2 ? legsOf(a, b)[2] : f === 3 ? 180 - a / 2 : legsOf(a, b)[2] / 2);

const cnbis: Def = {
  id: "cnbis",
  arity: 3,
  title: "Perpendicular and angle bisectors: what they give (Class 9)",
  competency: BIS,
  type: "fraction",
  decimals: true,
  mc: true,
  parse: none,
  domain: [[0, 4], [0, 170], [0, 8]],
  keep: ([f, a, b]) =>
    f === 0 ? a < b && b <= 8
    : f === 1 ? a <= 3 && b >= 1 && b <= 3
    : f === 2 || f === 4 ? a <= 7 && b <= 1
    : a % 10 === 0 && a >= 20 && a <= 170 && b === 0,
  reject: (p) => gate([[0, 4], [0, 170], [0, 8]], (q) => cnbis.keep!(q), "Forms 0–4: angles made with compasses, whole-number triples.")(p),
  prompt: ([f, a, b]) =>
    f === 0 ? (CANG[a] === 0 ? `${CANG[b] === 180 ? "Mark O on a straight line, with A on one side and B on the other, so ∠AOB is a straight angle. Bisect it" : `At O on a line OA, construct ∠AOB = ${CANG[b]}° with compasses, and then bisect it`}. What angle does the bisector make with OA, in degrees?` : `At O on a line OA, construct a ray at ${CANG[a]}° to OA and another at ${CANG[b]}° to OA, both with compasses. Bisect the angle between the two rays. What angle does the bisector make with OA, in degrees?`)
    : f === 1 ? `Construct an angle of ${DOUBLE[a]}° with compasses, then bisect it, ${b === 1 ? "once" : b === 2 ? "and bisect one of the halves again" : "bisect one half, and bisect one of the new parts once more"}. What is the smallest angle you made, in degrees?`
    : f === 2 ? (() => { const [p, q] = legsOf(a, b); return `AB = ${2 * p} cm. Construct the perpendicular bisector of AB, meeting it at M, and mark P on it ${q} cm from M. How far is P from A, in cm?`; })()
    : f === 3 ? `∠AOB = ${a}°. Construct its bisector OC, and extend AO beyond O to D. How many degrees is ∠COD?`
    : (() => { const [p, q] = legsOf(a, b); return `Triangle ABC has a right angle at B, AB = ${p} cm and BC = ${q} cm. Construct the perpendicular bisectors of its sides; they meet at O, the centre of the circle through A, B and C. What is the radius of that circle, in cm?`; })(),
  solve: ([f, a, b]) => {
    const m = stepModel(BIS);
    if (f === 0) {
      const [p, q] = [CANG[a], CANG[b]];
      if (p === 0) m.divide("half", q, 2);
      else { const d = m.subtract("between", q, p), h = m.divide("half", d, 2); m.add("bisector", p, h); }
    } else if (f === 1) {
      let t = DOUBLE[a];
      for (let i = 1; i <= b; i++) t = m.divide(i === b ? "half" : `half${i}`, t, 2).value;
    } else if (f === 2) {
      const [p, q, h] = legsOf(a, b);
      const hm = m.divide("am", 2 * p, 2), s1 = m.multiply("am-sq", hm, hm), s2 = m.multiply("pm-sq", q, q), t = m.add("pa-sq", s1, s2);
      m.named("root", "root", [t.value], h);
    } else if (f === 3) {
      m.named("straight", "recall", ["a straight angle"], 180);
      const h = m.divide("half", a, 2);
      m.subtract("rest", 180, h);
    } else {
      const [p, q, h] = legsOf(a, b);
      const s1 = m.multiply("ab-sq", p, p), s2 = m.multiply("bc-sq", q, q), t = m.add("ac-sq", s1, s2);
      m.named("hyp", "root", [t.value], h);
      m.divide("radius", h, 2);
    }
    return { steps: m.steps, answer: m.steps.at(-1)!.value as number };
  },
  validate: ([f, a, b], v) => {
    const x = Number(v);
    if (f === 0) return near(bisectWithCompasses(CANG[a], CANG[b]), x);
    if (f === 1) { let hi = DOUBLE[a]; for (let i = 0; i < b; i++) hi = bisectWithCompasses(0, hi); return near(hi, x); }
    if (f === 2) {
      const [p, q] = legsOf(a, b);
      const [U] = circles([0, 0], 2 * p, [2 * p, 0], 2 * p)!; // the perpendicular bisector, from equal arcs
      const dir = sub(U, [p, 0]), L = Math.hypot(...dir), P: P = [p + (dir[0] / L) * q, (dir[1] / L) * q];
      return near(dist(P, [0, 0]), x);
    }
    if (f === 3) { const C = ray(bisectWithCompasses(0, a), 1); return Math.abs(angleAt([0, 0], C, [-1, 0]) - x) < 1e-6; }
    const [p, q] = legsOf(a, b);
    const A: P = [0, p], B: P = [0, 0], C: P = [q, 0];
    // the crossing of two perpendicular bisectors (of AB and BC), each from equal arcs
    const [u1, d1] = circles(A, p, B, p)!, [u2, d2] = circles(B, q, C, q)!;
    const O = meet(u1, sub(d1, u1), u2, sub(d2, u2));
    return near(dist(O, A), x) && near(dist(O, B), x) && near(dist(O, C), x);
  },
  bugs: ([f, a, b]) => {
    const ans = bisAnswer([f, a, b]);
    if (f === 0) { const [p, q] = [CANG[a], CANG[b]]; return differ(ans, [Bg("half-gap-only", "conceptual", BIS, "Half the gap between the rays was found, but the bisector is measured from OA: add the lower ray's angle.", (q - p) / 2), Bg("half-top", "procedural", BIS, "The larger angle was halved; the bisector halves the angle between the two rays, not the angle from OA.", q / 2), Bg("half-sum-wrong", "procedural", BIS, "The two angles were added without halving.", p + q)]); }
    if (f === 1) return differ(ans, [Bg("bisected-once", "procedural", BIS, "Each bisection halves the angle again; count every halving.", DOUBLE[a] / 2), Bg("subtracted", "conceptual", BIS, "Bisecting halves an angle; it does not take a fixed amount away.", DOUBLE[a] - 2 * b)]);
    if (f === 2) { const [p, q, h] = legsOf(a, b); return differ(ans, [Bg("added", "procedural", BIS, "AM and MP meet at a right angle, so PA² = AM² + MP²; they are not simply added.", p + q), Bg("pm-only", "conceptual", BIS, "PM is how far P is from AB, not from A.", q), Bg("no-root", "procedural", BIS, "That is PA², not PA.", h * h)]); }
    if (f === 3) return differ(ans, [Bg("half-only", "conceptual", BIS, "∠COD is on the other side of OC; it is 180° take away ∠AOC.", a / 2), Bg("no-half", "procedural", BIS, "OC halves ∠AOB, so ∠AOC is half of it before taking it from 180°.", 180 - a)]);
    const [, , h] = legsOf(a, b);
    return differ(ans, [Bg("diameter", "conceptual", BIS, "AC is a diameter of the circle (the right angle stands on it); the radius is half of it.", h), Bg("half-leg", "procedural", BIS, "The centre is the middle of the hypotenuse, not of a shorter side.", legsOf(a, b)[1] / 2)]);
  },
  distractors: (p) => { const x = bisAnswer(p); return [x + 5, x + 10, Math.max(1, x - 5)]; },
  variants: ([f, a, b]) => [[f, a, b + 1]].filter((q) => cnbis.keep!(q)),
  explain: (s) =>
    s.id === "between" ? `The angle between the rays: ${s.inputs[0]} − ${s.inputs[1]} = ${s.value}`
    : s.id.startsWith("half") ? `Halve it: ${fmt(s.inputs[0] as number)} ÷ 2 = ${fmt(s.value as number)}`
    : s.id === "bisector" ? `Measure from OA: ${s.inputs[0]} + ${fmt(s.inputs[1] as number)} = ${fmt(s.value as number)}`
    : s.id === "am" ? `M is the middle of AB: ${s.inputs[0]} ÷ 2 = ${s.value}`
    : s.id.endsWith("-sq") && s.op === "multiply" ? `Square it: ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`
    : s.id.endsWith("-sq") ? `Add the squares: ${s.inputs[0]} + ${s.inputs[1]} = ${s.value}`
    : s.id === "straight" ? "A straight line makes an angle of 180°"
    : s.id === "rest" ? `What is left of the straight angle: ${s.inputs[0]} − ${fmt(s.inputs[1] as number)} = ${fmt(s.value as number)}`
    : s.id === "radius" ? `The radius is half the hypotenuse: ${s.inputs[0]} ÷ 2 = ${fmt(s.value as number)}`
    : `Its square root: √${s.inputs[0]} = ${s.value}`,
  stepWhy: step({
    between: ["The bisector halves the angle between the two rays, so first find that angle."],
    half: ["A bisector cuts an angle (or a segment) into two equal parts."],
    bisector: ["The bisector starts from the lower ray, which is already this far round from OA."],
    am: ["The perpendicular bisector crosses AB at its middle, at a right angle."],
    "am-sq": ["P, M and A make a right triangle with the right angle at M."],
    "pm-sq": ["P, M and A make a right triangle with the right angle at M."],
    "pa-sq": ["The square on PA is the two squares together."],
    "ab-sq": ["The hypotenuse AC comes from the two shorter sides."],
    "bc-sq": ["The hypotenuse AC comes from the two shorter sides."],
    "ac-sq": ["The square on AC is the two squares together."],
    hyp: ["The side is the number that, multiplied by itself, gives this square."],
    root: ["The length is the number that, multiplied by itself, gives this square."],
    straight: ["∠AOC and ∠COD sit side by side on the straight line AD."],
    rest: ["∠AOC and ∠COD together make the straight angle."],
    radius: ["In a right triangle the perpendicular bisectors meet at the middle of the hypotenuse, which is equally far from all three corners."],
  }),
  difficulty: ([f, a, b]) => (f === 3 || (f === 0 && CANG[a] === 0) ? 1 : f === 1 && b === 1 ? 1 : f === 4 ? 3 : 2),
  figure: ([f, a, b]) => {
    if (f === 0) {
      const [p, q] = [CANG[a], CANG[b]], d = bisectWithCompasses(p, q), X = bisectPoint(p, q);
      return drawing(`Two rays from O, at ${p}° and ${q}° to OA, with the arcs that bisect the angle between them.`, [
        { p: "segment", from: q === 180 ? ray(180, 4.2) : [0, 0], to: ray(0, 4.2) }, ...(p ? [{ p: "segment", from: [0, 0], to: ray(p, 4.2) } as Part] : []), ...(q < 180 ? [{ p: "segment", from: [0, 0], to: ray(q, 4.2) } as Part] : []),
        { p: "arc", at: [0, 0], r: 3, from: p - 4, to: q + 4 }, arcThrough(ray(p, 3), X, 10), arcThrough(ray(q, 3), X, 10),
        { p: "segment", from: [0, 0], to: ray(d, Math.max(4.6, Math.hypot(...X) + 0.5)), dashed: true, accent: true }, { p: "point", at: [0, 0], label: "O", side: "s" }, { p: "point", at: ray(0, 4.2), label: "A", side: "s" },
      ]);
    }
    if (f === 1) {
      const t = DOUBLE[a];
      return drawing(`An angle of ${t}° at O, with ${b} successive bisection${b === 1 ? "" : "s"} toward the horizontal arm; dashed rays show the results.`, [
        { p: "segment", from: t === 180 ? ray(180, 4) : [0, 0], to: ray(0, 4) }, ...(t < 180 ? [{ p: "segment", from: [0, 0], to: ray(t, 4) } as Part] : []), { p: "arc", at: [0, 0], r: 1.2, from: 0, to: t },
        ...Array.from({ length: b }, (_, i): Part => ({ p: "segment", from: [0, 0], to: ray(t / 2 ** (i + 1), 4), dashed: true, accent: i + 1 === b })), { p: "point", at: [0, 0], label: "O", side: "s" }, { p: "text", at: ray(t / 2 + 20, 1.9), s: `${t}°` },
      ]);
    }
    if (f === 2 || f === 4) {
      const [p, q] = legsOf(a, b);
      if (f === 2) return drawing(`A segment AB of ${2 * p} cm with its perpendicular bisector through the middle M, and P on the bisector ${q} cm from M.`, [
        { p: "segment", from: [0, 0], to: [2 * p, 0] }, { p: "segment", from: [p, -0.3 * q], to: [p, 1.15 * q], dashed: true }, { p: "right", at: [p, 0], a: [2 * p, 0], b: [p, q] }, { p: "segment", from: [0, 0], to: [p, q], accent: true },
        { p: "segment", from: [0, 0], to: [p, 0], ticks: 1 }, { p: "segment", from: [p, 0], to: [2 * p, 0], ticks: 1 },
        { p: "point", at: [0, 0], label: "A", side: "w" }, { p: "point", at: [2 * p, 0], label: "B", side: "e" }, { p: "point", at: [p, 0], label: "M", side: "se" }, { p: "point", at: [p, q], label: "P", side: "e" },
      ]);
      const h = legsOf(a, b)[2];
      return drawing(`A right triangle with the right angle at B, AB = ${p} cm and BC = ${q} cm, with two perpendicular bisectors meeting at O and the circle through A, B and C.`, [
        { p: "segment", from: [0, 0], to: [0, p] }, { p: "segment", from: [0, 0], to: [q, 0] }, { p: "segment", from: [0, p], to: [q, 0] }, { p: "right", at: [0, 0], a: [0, p], b: [q, 0] }, { p: "circle", at: [q / 2, p / 2], r: h / 2, dashed: true },
        { p: "segment", from: [0, p / 2], to: [0.7 * q, p / 2], dashed: true }, { p: "segment", from: [q / 2, 0], to: [q / 2, 0.7 * p], dashed: true },
        { p: "point", at: [0, p], label: "A", side: "nw" }, { p: "point", at: [0, 0], label: "B", side: "sw" }, { p: "point", at: [q, 0], label: "C", side: "se" }, { p: "point", at: [q / 2, p / 2], label: "O", side: "ne" },
      ]);
    }
    const d = a / 2;
    return drawing(`An angle AOB of ${a}° with its bisector OC, and AO extended beyond O to D.`, [
      { p: "segment", from: ray(180, 4), to: ray(0, 4) }, { p: "segment", from: [0, 0], to: ray(a, 4) }, { p: "segment", from: [0, 0], to: ray(d, 4.4), dashed: true, accent: true }, { p: "arc", at: [0, 0], r: 1, from: 0, to: a },
      { p: "point", at: [0, 0], label: "O", side: "s" }, { p: "point", at: ray(0, 4), label: "A", side: "s" }, { p: "point", at: ray(a, 4), label: "B", side: "n" }, { p: "point", at: ray(d, 4.4), label: "C", side: "n" }, { p: "point", at: ray(180, 4), label: "D", side: "s" },
    ]);
  },
  teach: {
    idea: "Every point on the perpendicular bisector of AB is equally far from A and B, and every point on the bisector of an angle is equally far from its two arms. Compasses find these lines by making equal distances.",
    method: "To bisect an angle, cut both arms with one arc from the corner, then draw equal arcs from those two points; the line from the corner through their crossing halves the angle. Angles such as 75° or 105° are halfway between two angles you can already construct (60° and 90°, 90° and 120°).",
    alternatives: [
      { id: "halfway", title: "Halfway between two rays", kind: "procedural", text: ["Find the angle between the two rays: the larger take away the smaller.", "Halve it, and add the smaller ray's angle: that is where the bisector points, measured from the first arm."] },
    ],
  },
  limits: "Angles from 0°, 30°, 45°, 60°, 90°, 120°, 135°, 150° and 180°; lengths from eight whole-number triples; drawing the bisectors themselves is a written task.",
};

// ================================================================ cnroot: Class 9

const isSquare = (n: number) => Number.isInteger(Math.sqrt(n));
const rootAnswer = ([f, a, b]: number[]) => (f === 0 ? a * a + b * b : f === 1 ? b : f === 2 ? (a + 1) / 2 : f === 3 ? (a - 1) / 2 : a + 1);

const cnroot: Def = {
  id: "cnroot",
  arity: 3,
  title: "√n on the number line: the right triangle, the spiral and the semicircle (Class 9)",
  competency: ROOT,
  type: "fraction",
  decimals: true,
  mc: true,
  parse: none,
  domain: [[0, 4], [1, 20], [0, 7]],
  keep: ([f, a, b]) =>
    f <= 1 ? a <= 7 && b >= 1 && !isSquare(a * a + b * b)
    : f <= 3 ? a >= 2 && a <= 15 && b === 0
    : a >= 2 && a <= 20 && !isSquare(a) && !isSquare(a + 1) && b === 0,
  reject: (p) => gate([[0, 4], [1, 20], [0, 7]], (q) => cnroot.keep!(q), "Forms 0–4: legs 1–7 units, x from 2 to 15, the spiral to √21.")(p),
  prompt: ([f, a, b]) =>
    f === 0 ? `On the number line, O is 0 and A is ${a}. At A, construct a perpendicular AB = ${b} unit${b === 1 ? "" : "s"}. With centre O and radius OB, draw an arc cutting the number line at P. P is the point √n. What is n?`
    : f === 1 ? `Selvi wants to mark √${a * a + b * b} on the number line. She takes O at 0 and A at ${a}, and constructs a perpendicular AB at A. How long must AB be, in units, so that the arc from O through B cuts the line at √${a * a + b * b}?`
    : f === 2 ? `To construct √${a}: draw AB = ${a} cm, and BC = 1 cm on the same line. Bisect AC to find its middle O, and draw a semicircle on AC. What is the radius of the semicircle, in cm?`
    : f === 3 ? `To construct √${a}: draw AB = ${a} cm and BC = 1 cm on the same line, find the middle O of AC and draw a semicircle on AC. The perpendicular to AC at B meets the semicircle at D, and BD = √${a}. How far is O from B, in cm?`
    : `In the square-root spiral, each new triangle has its right angle at the end of the last line, with a side of 1 unit. If the last line from the centre is √${a} units long, the next one is √n units long. What is n?`,
  solve: ([f, a, b]) => {
    const m = stepModel(ROOT);
    if (f === 0) { const s1 = m.multiply("oa-sq", a, a), s2 = m.multiply("ab-sq", b, b); m.add("ob-sq", s1, s2); }
    else if (f === 1) { const n = a * a + b * b, s1 = m.multiply("oa-sq", a, a), d = m.subtract("ab-sq", n, s1); m.named("root", "root", [d.value], b); }
    else if (f === 2) { const ac = m.add("ac", a, 1); m.divide("radius", ac, 2); }
    else if (f === 3) { const ac = m.add("ac", a, 1), r = m.divide("radius", ac, 2); m.subtract("ob", r, 1); }
    else { m.named("square", "read", [`√${a} × √${a}`], a); m.add("next", a, 1); }
    return { steps: m.steps, answer: m.steps.at(-1)!.value as number };
  },
  validate: ([f, a, b], v) => {
    const x = Number(v);
    if (f === 0 || f === 1) {
      // B measured from O, and the arc carries that length down to the line at P
      const B: P = [a, f === 0 ? b : x];
      const OP = dist([0, 0], B);
      return f === 0 ? Number.isInteger(x) && near(OP * OP, x) : x > 0 && near(OP * OP, a * a + b * b);
    }
    if (f === 2 || f === 3) {
      // A at 0, B at a, C at a + 1: the middle of AC from crossing arcs, then measured
      const [U, D] = circles([0, 0], a + 1, [a + 1, 0], a + 1)!;
      const O = meet(U, sub(D, U), [0, 0], [1, 0]);
      const r = dist(O, [0, 0]);
      // and the construction works: D on the semicircle above B has BD² = a
      const BD = Math.sqrt(r * r - (a - O[0]) ** 2);
      return near(BD * BD, a) && near(f === 2 ? r : Math.abs(a - O[0]), x);
    }
    // walk the spiral: each step adds a unit side at right angles to the last line
    let p: P = [1, 0];
    for (let i = 1; i < a; i++) { const L = Math.hypot(...p); p = [p[0] - p[1] / L, p[1] + p[0] / L]; }
    const L = Math.hypot(...p), q: P = [p[0] - p[1] / L, p[1] + p[0] / L];
    return near(q[0] * q[0] + q[1] * q[1], x);
  },
  bugs: ([f, a, b]) => {
    const ans = rootAnswer([f, a, b]);
    if (f === 0) return differ(ans, [Bg("added-lengths", "conceptual", ROOT, "OB is the hypotenuse of a right triangle, so OB² = OA² + AB²; the lengths are not simply added.", a + b), Bg("added-then-squared", "procedural", ROOT, "Each side is squared first, then the squares are added; (a + b)² is too big.", (a + b) ** 2)]);
    if (f === 1) { const n = a * a + b * b; return differ(ans, [Bg("subtracted-lengths", "conceptual", ROOT, "AB² = n − OA²: the square of OA is taken away, not OA itself.", n - a), Bg("no-root", "procedural", ROOT, "That is AB², not AB.", n - a * a)]); }
    if (f === 2) return differ(ans, [Bg("diameter", "conceptual", ROOT, "AC is the diameter; the radius is half of it.", a + 1), Bg("forgot-bc", "procedural", ROOT, "AC is AB and BC together: the 1 cm must be added before halving.", a / 2)]);
    if (f === 3) return differ(ans, [Bg("radius", "conceptual", ROOT, "That is OA, the radius; B is 1 cm in from C, so OB is the radius take away 1.", (a + 1) / 2), Bg("forgot-bc", "procedural", ROOT, "AC is AB and BC together: the 1 cm must be added before halving.", a / 2 - 1)]);
    return differ(ans, [Bg("added-root", "conceptual", ROOT, "The new line is the hypotenuse: its square is the last line's square (" + a + ") plus 1² — the lengths are not added.", (Math.sqrt(a) + 1) ** 2 === Math.round((Math.sqrt(a) + 1) ** 2) ? (Math.sqrt(a) + 1) ** 2 : null), Bg("doubled", "procedural", ROOT, "One unit side adds 1 to the square, not doubles it.", 2 * a), Bg("plus-two", "procedural", ROOT, "The side is 1 unit, and 1² = 1: the square grows by 1.", a + 2)]);
  },
  distractors: (p) => { const x = rootAnswer(p); return [x + 1, x + 2, Math.max(0.5, x - 1)]; },
  variants: ([f, a, b]) => [[f, a + 1, b]].filter((q) => cnroot.keep!(q)),
  explain: (s) =>
    s.id === "oa-sq" ? `Square OA: ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`
    : s.id === "ab-sq" && s.op === "multiply" ? `Square AB: ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`
    : s.id === "ab-sq" ? `AB² is what is left: ${s.inputs[0]} − ${s.inputs[1]} = ${s.value}`
    : s.id === "ob-sq" ? `Add the squares: ${s.inputs[0]} + ${s.inputs[1]} = ${s.value}, so OP = OB = √${s.value}`
    : s.id === "root" ? `Its square root: √${s.inputs[0]} = ${s.value}`
    : s.id === "ac" ? `AC is AB and BC together: ${s.inputs[0]} + ${s.inputs[1]} = ${s.value}`
    : s.id === "radius" ? `The radius is half of AC: ${s.inputs[0]} ÷ 2 = ${fmt(s.value as number)}`
    : s.id === "ob" ? `B is 1 cm in from C: ${fmt(s.inputs[0] as number)} − 1 = ${fmt(s.value as number)}`
    : s.id === "square" ? `The last line squared is ${s.value}`
    : `Add the new side's square, 1 × 1 = 1: ${s.inputs[0]} + ${s.inputs[1]} = ${s.value}`,
  stepWhy: step({
    "oa-sq": ["O, A and B make a right triangle with the right angle at A, so OB² = OA² + AB²."],
    "ab-sq": ["O, A and B make a right triangle with the right angle at A, so OB² = OA² + AB²."],
    "ob-sq": ["The arc keeps the length OB, so P is as far from 0 as B is: OP = OB."],
    root: ["AB is the number that, multiplied by itself, gives this square."],
    ac: ["The semicircle stands on the whole of AC."],
    radius: ["The middle of a diameter is the centre, and the radius is half the diameter."],
    ob: ["Then OD² − OB² = BD², and that works out to the number you wanted the root of."],
    square: ["A square root times itself gives the number back."],
    next: ["Each triangle of the spiral has a right angle, so the new line² = last line² + 1²."],
  }),
  difficulty: ([f]) => (f === 0 || f === 4 ? 1 : f === 1 || f === 2 ? 2 : 3),
  figure: ([f, a, b]) => {
    if (f <= 1) {
      const B: P = [a, b], R = Math.hypot(a, b), end = Math.ceil(R) + 1;
      const parts: Part[] = [{ p: "segment", from: [-0.5, 0], to: [end, 0] }];
      for (let i = 0; i <= end; i++) parts.push({ p: "text", at: [i, -0.55], s: String(i) });
      parts.push({ p: "segment", from: [a, 0], to: B }, { p: "right", at: [a, 0], a: [0, 0], b: B }, { p: "segment", from: [0, 0], to: B, dashed: true }, { p: "arc", at: [0, 0], r: R, from: 0, to: (Math.atan2(b, a) * 180) / Math.PI, accent: true },
        { p: "point", at: [0, 0], label: "O", side: "nw" }, { p: "point", at: [a, 0], label: "A", side: "nw" }, { p: "point", at: B, label: "B", side: "n" }, { p: "point", at: [R, 0], label: "P", side: "ne" });
      return drawing(`A number line with O at 0 and A at ${a}; a perpendicular AB at A${f === 0 ? ` of ${b} units` : ""}, and an arc from O through B coming down to the line at P.`, parts, 320, 170);
    }
    if (f <= 3) {
      const r = (a + 1) / 2, O: P = [r, 0], D: P = [a, Math.sqrt(a)];
      return drawing(`A line with AB = ${a} cm and BC = 1 cm, the semicircle on AC with centre O, and the perpendicular at B meeting it at D.`, [
        { p: "segment", from: [0, 0], to: [a + 1, 0] }, { p: "arc", at: O, r, from: 0, to: 180 }, { p: "segment", from: [a, 0], to: D, accent: true }, { p: "right", at: [a, 0], a: [0, 0], b: D },
        { p: "point", at: [0, 0], label: "A", side: "sw" }, { p: "point", at: [a, 0], label: "B", side: "s" }, { p: "point", at: [a + 1, 0], label: "C", side: "se" }, { p: "point", at: O, label: "O", side: "s" }, { p: "point", at: D, label: "D", side: "ne" },
      ], 320, 190);
    }
    // the spiral up to √(a + 1). From √17 on it goes past one full turn and the newest lines cross the first triangles,
    // as the textbook spiral does; the new line is the one dashed and accented, so it is still the one read.
    const parts: Part[] = [];
    let p: P = [1, 0];
    parts.push({ p: "segment", from: [0, 0], to: p });
    for (let i = 1; i <= a; i++) {
      const L = Math.hypot(...p), q: P = [p[0] - p[1] / L, p[1] + p[0] / L];
      parts.push({ p: "segment", from: p, to: q }, { p: "segment", from: [0, 0], to: q, dashed: i < a ? false : true, accent: i === a });
      p = q;
    }
    parts.push({ p: "point", at: [0, 0], side: "s" });
    return drawing(`The square-root spiral: right triangles with a side of 1 unit each, built on one another round a centre, up to the line after √${a}.`, parts, 260, 220);
  },
  teach: {
    idea: "In a right triangle, hypotenuse² = side² + side². So a right triangle with sides 2 and 1 has a hypotenuse of √5. Swing that hypotenuse down onto the number line with compasses and you have marked √5 exactly.",
    method: "For any positive whole n, mark AB = n and BC = 1 on the same ray. Draw a semicircle on diameter AC. The perpendicular at B meets it at D, and BD² = AB × BC = n. Transfer BD from zero onto the positive number line with compasses. A shortcut when two known lengths have squares adding to n is to construct them as perpendicular legs and transfer their hypotenuse.",
    alternatives: [
      { id: "swing", title: "Swing the slanting side down", kind: "conceptual", text: ["The slanting side OB may fall between whole-unit ruler marks, but compasses can carry it.", "Open them from O to B and turn the arc down to the number line: the length stays the same, so the point is √n from 0."] },
      { id: "semicircle", title: "The semicircle way", kind: "conceptual", text: ["For √x: AB = x and BC = 1 on a line, a semicircle on AC, and a perpendicular at B up to the semicircle at D.", "With centre O, OD is the radius (x + 1)/2 and OB = |x − 1|/2, so BD² = OD² − OB² = x."] },
    ],
  },
  limits: "Right triangles with whole sides 1–7, the semicircle method for whole numbers 2–15, the spiral to √21; drawing on the number line itself is a written task.",
};

// ================================================================ cnscl: Class 10

const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : x);
const sclOk = (m: number, n: number) => m !== n && gcd(m, n) === 1 && 3 * m >= n && m <= 3 * n;
const SUBS = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];
const sclAnswer = ([f, s, m, n]: number[]) => (f === 0 ? (s * m) / n : f === 1 ? Math.max(m, n) : f === 2 ? n : m);

const cnscl: Def = {
  id: "cnscl",
  arity: 4,
  title: "A triangle similar to a given one at a scale factor (Class 10)",
  competency: SCL,
  type: "fraction",
  decimals: true,
  mc: true,
  parse: none,
  domain: [[0, 3], [0, 14], [1, 9], [2, 9]],
  keep: ([f, s, m, n]) => sclOk(m, n) && (f === 0 ? s >= 3 && s <= 14 && (s * m) % n === 0 && (s * m) / n <= 18 : s === 0),
  reject: (p) => gate([[0, 3], [0, 14], [1, 9], [2, 9]], (q) => cnscl.keep!(q), "Forms 0–3; scale factors m/n in lowest terms between 1/3 and 3.")(p),
  prompt: ([f, s, m, n]) =>
    f === 0 ? `Construct a triangle similar to triangle ABC with its sides ${m}/${n} of the corresponding sides of ABC. If BC = ${s} cm, how long is the matching side BC′ of the new triangle, in cm?`
    : `To construct a triangle A′BC′ whose sides are ${m}/${n} of those of triangle ABC, draw a ray BX below BC. ${f === 1 ? "You will mark equal steps along it with the compasses." : "Equal steps B₁, B₂, … have been marked along it."} ${f === 1 ? "What is the fewest number of points you need to mark?" : f === 2 ? `Which point do you join to C? Give the subscript of the point.` : `You join B${SUBS[n]} to C. Through which point do you draw the line parallel to B${SUBS[n]}C, to meet ${m > n ? "BC extended beyond C" : "BC"} at C′? Give the subscript of the point.`}`,
  solve: ([f, s, m, n]) => {
    const r = stepModel(SCL);
    if (f === 0) { const one = r.divide("part", s, n); r.multiply("side", one, m); }
    else if (f === 1) r.named("count", "compare", [m, n], Math.max(m, n));
    else if (f === 2) r.named("join", "read", ["the bottom number", n], n);
    else r.named("parallel", "read", ["the top number", m], m);
    return { steps: r.steps, answer: r.steps.at(-1)!.value as number };
  },
  // the construction in coordinates: equal steps along BX, the join, the parallel, and where it meets BC (Thales)
  validate: ([f, s, m, n], v) => {
    const x = Number(v);
    const len = f === 0 ? s : 6, B: P = [0, 0], C: P = [len, 0], X = (k: number): P => ray(-35, 1.3 * k);
    if (f === 0) { const Cn = meet(X(m), sub(C, X(n)), B, [1, 0]); return near(dist(B, Cn), x); }
    if (!Number.isInteger(x) || x < 1) return false;
    if (f === 1) return m <= x && n <= x && !(m <= x - 1 && n <= x - 1); // both points used must be marked, and no more
    // joining B_x to C and drawing the parallel through B_y must give BC′ = (m/n)·BC
    const scaleWith = (join: number, par: number) => dist(B, meet(X(par), sub(C, X(join)), B, [1, 0])) / len;
    return f === 2 ? near(scaleWith(x, m), m / n) : near(scaleWith(n, x), m / n);
  },
  bugs: ([f, s, m, n]) => {
    const ans = sclAnswer([f, s, m, n]);
    if (f === 0) return differ(ans, [Bg("upside-down", "conceptual", SCL, `The scale factor was used upside down; the new side is ${m}/${n} of the old one, so divide by ${n} and multiply by ${m}.`, r9((s * n) / m)), Bg("added", "procedural", SCL, "The difference between the numbers of the scale factor was added; scaling multiplies.", s + m - n > 0 && s + m - n !== ans ? s + m - n : null)]);
    if (f === 1) return differ(ans, [Bg("smaller", "procedural", SCL, "You need both B_m and B_n on the ray, so mark as many points as the larger of the two numbers.", Math.min(m, n)), Bg("both", "procedural", SCL, "The steps are counted along one ray; B_m and B_n are on it together, not one after the other.", m + n)]);
    if (f === 2) return differ(ans, [Bg("swapped", "conceptual", SCL, "C is joined to the point for the bottom number of the scale factor (the old triangle's share); the top number gives the parallel.", m)]);
    return differ(ans, [Bg("swapped", "conceptual", SCL, "The parallel goes through the point for the top number (the new triangle's share); the bottom number is the one joined to C.", n)]);
  },
  distractors: (p) => { const x = sclAnswer(p); return [x + 1, x + 2, Math.max(1, x - 1)]; },
  variants: ([f, s, m, n]) => [[f, s, n, m]].filter((q) => cnscl.keep!(q)),
  explain: (s) =>
    s.id === "part" ? `One share of BC: ${s.inputs[0]} ÷ ${s.inputs[1]} = ${fmt(s.value as number)}`
    : s.id === "side" ? `Take that many shares: ${fmt(s.inputs[0] as number)} × ${s.inputs[1]} = ${fmt(s.value as number)}`
    : s.id === "count" ? `Mark up to the larger of ${s.inputs[0]} and ${s.inputs[1]}: ${s.value} points`
    : s.id === "join" ? `Join the point for the bottom number to C: B${s.value}`
    : `Draw the parallel through the point for the top number: B${s.value}`,
  stepWhy: step({
    part: ["A scale factor m/n cuts each side into n equal shares and keeps m of them."],
    side: ["A scale factor m/n cuts each side into n equal shares and keeps m of them."],
    count: ["Both of the points used, one for each number of the scale factor, must be on the ray."],
    join: ["Bₙ is n equal steps from B. Joining Bₙ to C gives the direction of the parallel through Bₘ."],
    parallel: ["A line parallel to a side cuts the other sides in the same ratio, so it meets BC at m shares out of n: the new length."],
  }),
  difficulty: ([f, , m, n]) => (f === 0 ? (m < n ? 2 : 3) : f === 1 ? 1 : 2),
  figure: ([f, s, m, n]) => {
    const len = f === 0 ? s : 6, k = Math.max(m, n);
    const X = (i: number): P => ray(-35, 0.9 * len * i / k);
    const A: P = [0.35 * len, 0.6 * len], C: P = [len, 0], B: P = [0, 0];
    const marks: Part[] = [];
    if (f !== 1) for (let i = 1; i <= k; i++) {
      marks.push(arcThrough(X(i - 1), X(i), 10), { p: "point", at: X(i), label: `B${SUBS[i]}`, side: i % 2 ? "s" : "ne" });
    }
    if (f > 0) {
      const stage = f === 1 ? "The auxiliary ray is ready to mark." : f === 2 ? "The equal steps are marked; the join to C comes next." : `B${SUBS[n]} has been joined to C; the parallel comes next.`;
      return drawing(`Triangle ABC and ray BX. ${stage}`, [
        { p: "segment", from: B, to: C }, { p: "segment", from: B, to: A }, { p: "segment", from: A, to: C },
        { p: "segment", from: B, to: X(k + 1) }, ...marks,
        ...(f === 3 ? [{ p: "segment", from: X(n), to: C, dashed: true } as Part] : []),
        { p: "point", at: B, label: "B", side: "w" }, { p: "point", at: A, label: "A", side: "n" },
        { p: "point", at: C, label: "C", side: "e" }, { p: "point", at: X(k + 1), label: "X", side: "e" },
      ]);
    }
    const Cn = meet(X(m), sub(C, X(n)), B, [1, 0]), An = meet(B, A, Cn, sub(A, C));
    const parts: Part[] = [
      { p: "segment", from: [0, 0], to: [Math.max(len, Cn[0]) * 1.05, 0] }, { p: "segment", from: [0, 0], to: A }, { p: "segment", from: A, to: [len, 0] }, { p: "segment", from: [0, 0], to: X(k + 0.6) },
      { p: "segment", from: X(n), to: [len, 0], dashed: true }, { p: "segment", from: X(m), to: Cn, dashed: true, accent: true }, { p: "segment", from: Cn, to: An, accent: true },
      { p: "point", at: [0, 0], label: "B", side: "w" }, { p: "point", at: A, label: "A", side: "n" }, { p: "point", at: [len, 0], label: "C", side: m < n ? "e" : "n" }, { p: "point", at: Cn, label: "C′", side: m < n ? "n" : "ne" }, { p: "point", at: An, label: "A′", side: "e" },
    ];
    parts.push(...marks);
    if (m > n) parts.push({ p: "segment", from: A, to: An, accent: true });
    return drawing(`Triangle ABC with a ray BX below BC marked in ${k} equal steps; a line from one step to C and a parallel line from another step to C′ on ${m > n ? "BC extended beyond C, with BA extended beyond A to A′" : "BC"}, with A′C′ parallel to AC.`, parts);
  },
  teach: {
    idea: "Equal steps along a ray, joined to C, and a line parallel to that join cut BC in the same ratio (the basic proportionality theorem). So the parallel through step m, when step n is joined to C, makes BC′ exactly m/n of BC.",
    method: "For a scale factor m/n: draw a ray BX at an acute angle below BC, mark the larger of m and n equal steps on it, join B_n to C, and draw the line through B_m parallel to B_nC to meet BC (extended if m > n) at C′. Then draw the line through C′ parallel to CA to meet BA (extended beyond A if m > n) at A′.",
    alternatives: [
      { id: "shares", title: "Shares of a side", kind: "procedural", text: ["The scale factor m/n means: cut each side into n equal shares and take m of them.", "Divide the side by n to find one share, then multiply by m."] },
    ],
  },
  limits: "Scale factors in lowest terms between 1/3 and 3 with numbers up to 9; drawing the triangle itself is a written task.",
};

export const B34: Def[] = [cnbas, cntri, cnquad, cnbis, cnroot, cnscl];

/** The construction drawing helpers, for the construction lessons' pictures (content/learning/written-modules.v1.json is
 * written from them by hand-run scripts; the pictures are checked by the diagram engine like any other). */
export const CONSTRUCTION_KIT = { drawing, arcThrough, circles, ray, bisectPoint, meet };
