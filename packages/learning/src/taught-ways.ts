/**
 * taught-ways@1: step help that works a question the way its lesson teaches it. The steps inside a question type feed
 * diagnosis and are left as they are; these are only what the child is shown ("Work it with me", "I'm stuck").
 */
import type { Worked } from "./worked-out";
import { scaledTriple } from "./pythagoras-triples";

type Way = { name: string; steps: Worked[] };
const n = (v: number) => (v < 0 ? `−${-v}` : String(v));
/** a number after an operation sign: a negative one goes in brackets */
const par = (v: number) => (v < 0 ? `(${n(v)})` : String(v));
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
/** a term on its own: 3y, y, −y */
const term = (c: number, v: string) => `${c === 1 ? "" : c === -1 ? "−" : n(c)}${v}`;
/** a term that follows another: " + 3y", " − y" */
const more = (c: number, v = "") => (c === 0 ? "" : ` ${c < 0 ? "−" : "+"} ${Math.abs(c) === 1 && v ? "" : Math.abs(c)}${v}`);
const order = (steps: Worked[]): Worked[] => steps.map((s, i) => ({ ...s, next: `${i === 0 ? "First" : i === steps.length - 1 ? "Last" : "Next"}: ${s.next}` }));

/** x² + px + q = 0: the two numbers that multiply to q and add to p, the brackets, then each bracket is 0. */
function twoNumbers([p, q]: number[]): Way[] {
  const r = Math.sqrt(p * p - 4 * q), roots = [(-p - r) / 2, (-p + r) / 2];
  const zero = (root: number) => ({ text: root === 0 ? "x" : `x${more(-root)}`, root });
  const [a, b] = roots.map(zero);
  const both = `the solutions are ${n(roots[0])} and ${n(roots[1])}`;
  const is0 = (f: { text: string; root: number }) => (f.root === 0 ? "The first factor is x, so x is 0" : `${f.text} is 0 when x is ${n(f.root)}`);
  const ask = (f: { text: string; root: number }) => (f.root === 0 ? {} : { ask: { lead: `${f.text} is 0 when x =`, value: n(f.root) } });
  if (q === 0) {
    const other = roots[0] === 0 ? b : a;
    return [{ name: "Two brackets", steps: order([
      { next: "both terms have x. Take x out.", shown: `x² ${p < 0 ? "−" : "+"} ${term(Math.abs(p), "x")} is x(${other.text}).` },
      { next: "a product is 0 only when one of its factors is 0. Start with x.", shown: "One solution is x itself being 0." },
      { next: `now the bracket: when is ${other.text} equal to 0?`, shown: `${is0(other)}, so ${both}.`, ...ask(other) },
    ]) }];
  }
  const pair = [-roots[0], -roots[1]], low = Math.min(...pair);
  return [{ name: "Two brackets", steps: order([
    { next: `find two numbers that multiply to ${n(q)} and add to ${n(p)}.`, shown: `${par(pair[0])} × ${par(pair[1])} = ${n(q)}, and ${n(pair[0])} + ${par(pair[1])} = ${n(p)}.`,
      ask: { lead: `Two numbers multiply to ${n(q)} and add to ${n(p)}. The smaller one is`, value: n(low) } },
    { next: "write each number in a bracket with x.", shown: `(${a.text})(${b.text}) is equal to 0.` },
    { next: `a product is 0 only when one of its factors is 0. When is ${a.text} equal to 0?`, shown: `${is0(a)}.`, ...ask(a) },
    { next: `now the other bracket: when is ${b.text} equal to 0?`, shown: `${is0(b)}, so ${both}.`, ...ask(b) },
  ]) }];
}

interface Eq { c: [number, number]; r: number }
const V = ["x", "y"] as const;
const eq = (e: Eq) => `${e.c[0] ? term(e.c[0], "x") : ""}${e.c[0] ? more(e.c[1], "y") : term(e.c[1], "y")} = ${n(e.r)}`;
const left = (e: Eq, s: number[]) => `${e.c[0] === 1 ? "" : `${n(e.c[0])} × `}${e.c[0] === 1 ? n(s[0]) : par(s[0])}${e.c[1] < 0 ? " − " : " + "}${Math.abs(e.c[1]) === 1 ? "" : `${Math.abs(e.c[1])} × `}${par(s[1])}`;
const closing = (e: Eq, which: string, s: number[]): Worked => ({ next: `check the pair in the ${which} equation too.`, shown: `${left(e, s)} = ${n(e.r)}, which is right. The solution is (${n(s[0])}, ${n(s[1])}).`, ask: { lead: `${left(e, s)} =`, value: n(e.r) } });
const divide = (c: number, r: number, v: string): Worked[] => (c === 1 ? [] : [{ next: `divide both sides by ${n(c)} to find ${v}.`, shown: `${v} = ${n(r)} ÷ ${par(c)} = ${n(r / c)}` }]);

function elimination(e1: Eq, e2: Eq, s: number[]): Way {
  // the letter that is quickest to remove: one that already matches, then one that needs a single multiplication
  const plan = [1, 0].map((k) => { const [a, b] = [Math.abs(e1.c[k]), Math.abs(e2.c[k])], l = (a * b) / gcd(a, b); return { k, m: [l / a, l / b], l }; })
    .sort((p, q) => p.m.filter((x) => x > 1).length - q.m.filter((x) => x > 1).length || p.l - q.l)[0];
  const { k, m, l } = plan, gone = V[k], o = 1 - k, kept = V[o];
  const scaled = [e1, e2].map((e, i): Eq => ({ c: [e.c[0] * m[i], e.c[1] * m[i]], r: e.r * m[i] }));
  const steps: Worked[] = [];
  [e1, e2].forEach((e, i) => { if (m[i] > 1) steps.push({ next: `make the ${gone} terms match. Multiply every term of the ${i ? "second" : "first"} equation by ${m[i]}.`, shown: `${eq(e)} becomes ${eq(scaled[i])}.`, ask: { lead: `Multiply every term of ${eq(e)} by ${m[i]}. The right side becomes ${par(e.r)} × ${m[i]} =`, value: n(scaled[i].r) } }); });
  const [f, g] = scaled, take = Math.sign(f.c[k]) === Math.sign(g.c[k]), sign = take ? -1 : 1, word = take ? "−" : "+";
  const c = f.c[o] + sign * g.c[o], r = f.r + sign * g.r;
  steps.push({ next: take ? `both equations have ${term(f.c[k], gone)}. Take the second equation away from the first.` : `one has ${term(l, gone)} and the other has ${term(-l, gone)}. Add the two equations.`,
    shown: `The ${gone} terms go. ${kept} terms: ${term(f.c[o], kept)} ${word} ${g.c[o] < 0 ? `(${term(g.c[o], kept)})` : term(g.c[o], kept)}. Right sides: ${n(f.r)} ${word} ${par(g.r)}. This leaves ${term(c, kept)} = ${n(r)}.`,
    ask: { lead: `The ${gone} terms go. Right sides: ${n(f.r)} ${word} ${par(g.r)} =`, value: n(r) } });
  steps.push(...divide(c, r, kept));
  const known = e1.c[o] * s[o], rest = e1.r - known;
  steps.push({ next: `put ${kept} = ${n(s[o])} into the first equation, ${eq(e1)}.`, shown: `${term(e1.c[o], kept)} is ${n(known)}, so ${term(e1.c[k], gone)} = ${n(e1.r)} − ${par(known)} = ${n(rest)}.`, ask: { lead: `${term(e1.c[o], kept)} is ${n(known)}, so ${term(e1.c[k], gone)} = ${n(e1.r)} − ${par(known)} =`, value: n(rest) } });
  steps.push(...divide(e1.c[k], rest, gone), closing(e2, "second", s));
  return { name: "Elimination", steps: order(steps) };
}

function substitution(e1: Eq, e2: Eq, s: number[]): Way | null {
  const at = [1, -1].flatMap((u) => [e1, e2].flatMap((e, i) => [0, 1].filter((k) => e.c[k] === u).map((k) => ({ i, k, u }))))[0];
  if (!at) return null;
  const { i, k, u } = at, from = i ? e2 : e1, into = i ? e1 : e2, v = V[k], w = V[1 - k];
  const P = u * from.r, Q = -u * from.c[1 - k], rule = P === 0 ? term(Q, w) : `${n(P)}${more(Q, w)}`;
  const a = into.c[k], b = into.c[1 - k], c = a * Q + b, r = into.r - a * P;
  const open = `${a === 1 ? "" : a === -1 ? "−" : n(a)}(${rule})${more(b, w)}`;
  const steps: Worked[] = [
    { next: `make ${v} the subject of the ${i ? "second" : "first"} equation, ${eq(from)}.`, shown: `${v} is ${rule}.` },
    { next: `put ${rule} in place of ${v} in the other equation, ${eq(into)}, and multiply out the bracket.`, shown: `${open} = ${n(into.r)} becomes ${P === 0 ? term(a * Q, w) : `${n(a * P)}${more(a * Q, w)}`}${more(b, w)} = ${n(into.r)}.`,
      ...(Math.abs(a) === 1 || P === 0 ? { ask: { lead: `${open} = ${n(into.r)}. Outside the bracket times ${term(Q, w)} gives how many ${w}?`, value: n(a * Q) } } : { ask: { lead: `${open} = ${n(into.r)}. Multiply out: ${n(a)} × ${par(P)} =`, value: n(a * P) } }) },
    { next: `put the ${w} terms together${P === 0 ? "" : `, and move ${n(a * P)} to the other side`}.`, shown: P === 0 ? `This leaves ${term(c, w)} = ${n(r)}.` : `${term(c, w)} = ${n(into.r)} − ${par(a * P)} = ${n(r)}`, ...(P === 0 ? { ask: { lead: `${term(a * Q, w)}${more(b, w)} is how many ${w}?`, value: n(c) } } : {}) },
    ...divide(c, r, w),
    { next: `put ${w} = ${n(s[1 - k])} back to find ${v}.`, shown: `${v} = ${P === 0 ? "" : `${n(P)} ${Q < 0 ? "−" : "+"} `}${P === 0 ? n(Q) : Math.abs(Q)} × ${par(s[1 - k])} = ${n(s[k])}` },
    closing(into, i ? "first" : "second", s),
  ];
  return { name: "Substitution", steps: order(steps) };
}
function pairOfEquations([a1, b1, a2, b2, x, y]: number[]): Way[] {
  const e1: Eq = { c: [a1, b1], r: a1 * x + b1 * y }, e2: Eq = { c: [a2, b2], r: a2 * x + b2 * y }, s = [x, y], sub = substitution(e1, e2, s);
  return [elimination(e1, e2, s), ...(sub ? [sub] : [])];
}

/** One zero of x² + kx + c is given: put it in for x, and the polynomial is 0. */
function putTheZeroIn([mode, a, s]: number[]): Way[] | null {
  if (mode !== 2 || a === 0) return null;
  const c = a * s, sum = a * a + c, ak = term(a, "k");
  const steps: Worked[] = [
    { next: `a zero makes the polynomial 0. Put ${n(a)} in place of x.`, shown: `${par(a)}² ${a < 0 ? "−" : "+"} ${term(Math.abs(a), "k")}${more(c)} is 0, and ${par(a)}² is ${a * a}.`, ask: { lead: `${par(a)}² ${a < 0 ? "−" : "+"} ${term(Math.abs(a), "k")}${more(c)} is 0. Work out ${par(a)}² =`, value: String(a * a) } },
    { next: "add the plain numbers.", shown: `${a * a} + ${par(c)} = ${n(sum)}` },
    { next: `what must ${ak} be, to make 0 with ${n(sum)}?`, shown: `${ak} = ${n(-sum)}` , ask: { lead: `${ak} and ${n(sum)} add to 0, so ${ak} =`, value: n(-sum) } },
    ...divide(a, -sum, "k"),
  ];
  return [{ name: "Put the zero in", steps: order(steps) }];
}

/** The root of a two-digit square: which tens, which last digits, then the middle. Small roots are known facts. */
function rootByLastDigit([r]: number[]): Way[] | null {
  if (r < 13 || r > 99 || r % 10 === 0) return null;
  const q = r * r, t = Math.floor(r / 10) * 10, d = q % 10, tens: Worked = { next: "find the two tens it lies between.", shown: `${t} × ${t} = ${t * t} and ${t + 10} × ${t + 10} = ${(t + 10) ** 2}, so the root is between ${t} and ${t + 10}.` };
  if (d === 5) return [{ name: "Tens, then the last digit", steps: order([tens,
    { next: `the number ends in 5. Which last digit gives that?`, shown: "Only 5 × 5 = 25 ends in 5, so the root ends in 5.", ask: { lead: "A square that ends in 5 has a root that ends in", value: "5" } },
    { next: "put the two facts together, and check.", shown: `${r} × ${r} = ${q}, so the root is ${r}.`, ask: { lead: `The root is between ${t} and ${t + 10} and ends in 5. It is`, value: String(r) } }]) }];
  const lo = { 1: 1, 4: 2, 9: 3, 6: 4 }[d]!, hi = 10 - lo, mid = t + 5, up = r > mid;
  return [{ name: "Tens, then the last digit", steps: order([tens,
    { next: `the number ends in ${d}. Which last digits give that?`, shown: `${lo} × ${lo} = ${lo * lo} and ${hi} × ${hi} = ${hi * hi} end in ${d}, so the root ends in ${lo} or ${hi}.` },
    { next: `test the middle, ${mid}, to choose.`, shown: `${mid} × ${mid} = ${mid * mid}. ${q} is ${up ? "more" : "less"} than that, so the root is ${up ? "more" : "less"} than ${mid}.`, ask: { lead: `${mid} × ${mid} =`, value: String(mid * mid) } },
    { next: "choose, and check.", shown: `${r} × ${r} = ${q}, so the root is ${r}.`, ask: { lead: `The root is between ${up ? mid : t} and ${up ? t + 10 : mid} and ends in ${lo} or ${hi}. It is`, value: String(r) } }]) }];
}

/** Take away by counting up from the smaller number: to the next ten, then on. */
export function countingUp([a, b]: number[]): Way {
  const ten = Math.ceil(b / 10) * 10, j1 = ten - b, j2 = a - ten;
  const first: Worked = { next: `start at ${b}. Jump to the next ten.`, shown: `From ${b} to ${ten} is a jump of ${j1}.`, ask: { lead: `From ${b} to ${ten} is a jump of`, value: String(j1) } };
  return { name: "Counting up", steps: order(j2 === 0 ? [first, { next: `have you reached ${a}?`, shown: `Yes, ${ten} is the end, so the answer is ${j1}.` }]
    : [first, { next: `now jump from ${ten} to ${a}.`, shown: `From ${ten} to ${a} is a jump of ${j2}.`, ask: { lead: `From ${ten} to ${a} is a jump of`, value: String(j2) } }, { next: "add the two jumps.", shown: `${j1} + ${j2} = ${j1 + j2}` }]) };
}


// ---------------------------------------------------------------- Baudhayana–Pythagoras (pythagoras-reconstruction@1)
const SQRT = "MATH.number.square-roots";
const root = (sq: number, r: number, u: string, what: string): Worked => ({ next: `${what} is the side of a square of ${sq}. Find the number that, multiplied by itself, makes ${sq}.`, shown: `√${sq} = ${r}, because ${r} × ${r} = ${sq}. ${what.charAt(0).toUpperCase()}${what.slice(1)} is ${r}${u ? ` ${u}` : ""}.`, needs: SQRT, ask: { lead: `√${sq} =`, value: String(r) } });
const square = (x: number, which: string): Worked => ({ next: `square ${which}: multiply ${x} by itself.`, shown: `${x} × ${x} = ${x * x}`, ask: { lead: `${x} × ${x} =`, value: String(x * x) } });
/** A missing side of a right triangle [a, b, f] (legs a < b; f 0 the hypotenuse, 1 the leg a, 2 the leg b): by the squares,
 *  and, where the triangle is a multiple of a taught triple, by scaling that triple. */
function pythagoras([a, b, f]: number[]): Way[] {
  // the help is shared by the question and its word form (cm or m), so lengths are given without a unit
  const unit = "";
  const c = Math.round(Math.sqrt(a * a + b * b)), k = f === 1 ? b : a, want = f === 1 ? a : f === 2 ? b : c;
  const squares: Way = { name: "Squares and a square root", steps: order(f === 0 ? [
    square(a, `one shorter side, ${a}`),
    square(b, `the other shorter side, ${b}`),
    { next: "the square on the hypotenuse is the two smaller squares put together. Add them.", shown: `${a * a} + ${b * b} = ${c * c}`, ask: { lead: `${a * a} + ${b * b} =`, value: String(c * c) } },
    root(c * c, c, unit, "the hypotenuse"),
  ] : [
    square(c, `the hypotenuse, ${c} (the side across from the right angle)`),
    square(k, `the shorter side you know, ${k}`),
    { next: "the hypotenuse's square is the two smaller squares together, so take away the square you know.", shown: `${c * c} − ${k * k} = ${want * want}`, ask: { lead: `${c * c} − ${k * k} =`, value: String(want * want) } },
    root(want * want, want, unit, "the missing side"),
  ]) };
  const hit = scaledTriple(a, b);
  if (!hit) return [squares];
  const { triple: [x, y, z], k: m } = hit, part = (v: number, w: number) => `${v} = ${m} × ${w}`;
  const known = f === 0 ? [[a, x], [b, y]] : [[c, z], f === 1 ? [b, y] : [a, x]];
  const asked = f === 0 ? z : f === 1 ? x : y;
  const scale: Way = { name: "Scale a known triple", steps: order([
    m === 1 ? { next: `compare the sides you know with the triples you know: ${x}-${y}-${z}, …`, shown: `${known.map(([v]) => v).join(" and ")} are sides of the ${x}-${y}-${z} triangle itself.` }
      : { next: `find a number that divides both sides you know. Divide each by it.`, shown: `${known.map(([v, w]) => part(v, w)).join(" and ")}.`, ask: { lead: `${known[0][0]} ÷ ${known[0][1]} =`, value: String(m) } },
    { next: `recognise the triple: ${x}, ${y}, ${z} is a right-angled triple.`, shown: `${x} × ${x} + ${y} × ${y} = ${x * x} + ${y * y} = ${z * z}, and ${z} × ${z} = ${z * z}.` },
    { next: m === 1 ? "the missing side is the third number of the triple." : `this triangle is ${m} times the ${x}-${y}-${z} triangle: every side is ${m} times as long. Multiply the missing side of the triple by ${m}.`, shown: m === 1 ? `The missing side is ${asked}.` : `${m} × ${asked} = ${m * asked}. The missing side is ${m * asked}.`, ...(m === 1 ? {} : { ask: { lead: `${m} × ${asked} =`, value: String(m * asked) } }) },
  ]) };
  return [squares, scale];
}
/** The converse [t, kind, order, ctx]: sides listed in any order; is it right-angled? */
function converse(sides: number[]): Way[] {
  const [p, q, L] = [...sides].sort((u, v) => u - v), sum = p * p + q * q, right = sum === L * L;
  return [{ name: "Test the longest side", steps: order([
    { next: "find the longest side. If there is a right angle, it is across from this side.", shown: `The sides are ${sides.join(", ")}. The longest is ${L}.`, ask: { lead: "The longest side is", value: String(L) } },
    { next: "square the two shorter sides and add the squares.", shown: `${p} × ${p} + ${q} × ${q} = ${p * p} + ${q * q} = ${sum}`, ask: { lead: `${p * p} + ${q * q} =`, value: String(sum) } },
    square(L, "the longest side"),
    { next: "compare. Equal means a right angle across from the longest side. Not equal, even by 1, means no right angle.", shown: right ? `${sum} = ${L * L}, so the triangle is right-angled.` : `${sum} is not ${L * L}, so the triangle is not right-angled.` },
  ]) }];
}
/** Triples by a rule [mode, m, n]: modes 0 and 1 from the even member 2m (the question gives 2m, not m); 2–4 with m and n. */
function tripleRule([mode, m, n]: number[]): Way[] {
  if (mode <= 1) {
    const sq = m * m, big = sq + 1, small = sq - 1;
    return [{ name: "From the even member 2m", steps: order([
      { next: `the even member is 2m, which is 2 times m. Halve it to find m.`, shown: `${2 * m} ÷ 2 = ${m}, so m = ${m}.`, ask: { lead: `${2 * m} ÷ 2 =`, value: String(m) } },
      square(m, `m = ${m}`),
      mode === 0 ? { next: "the largest member is m² + 1. Add 1.", shown: `${sq} + 1 = ${big}`, ask: { lead: `${sq} + 1 =`, value: String(big) } }
        : { next: "the other smaller member is m² − 1. Take away 1.", shown: `${sq} − 1 = ${small}`, ask: { lead: `${sq} − 1 =`, value: String(small) } },
      { next: "check the triple: the squares of the two smaller numbers add up to the square of the largest.", shown: `The triple is ${2 * m}, ${small}, ${big}: ${(2 * m) ** 2} + ${small * small} = ${big * big} = ${big} × ${big}.` },
    ]) }];
  }
  const m2 = m * m, n2 = n * n, t = [m2 - n2, 2 * m * n, m2 + n2], name = ["m² − n²", "2mn", "m² + n²"][mode - 2], v = t[mode - 2];
  const work = mode === 3 ? { next: "2mn means 2 × m × n. Multiply.", shown: `2 × ${m} × ${n} = ${v}`, ask: { lead: `2 × ${m} × ${n} =`, value: String(v) } }
    : { next: mode === 2 ? "m² − n²: take n² away from m²." : "m² + n²: add the two squares.", shown: `${m2} ${mode === 2 ? "−" : "+"} ${n2} = ${v}`, ask: { lead: `${m2} ${mode === 2 ? "−" : "+"} ${n2} =`, value: String(v) } };
  return [{ name: "Put m and n in", steps: order([
    ...(mode === 3 ? [] : [square(m, `m = ${m}`), square(n, `n = ${n}`)]),
    work,
    { next: `check: the three members are ${t.join(", ")}. The squares of the two smaller add to the square of the largest.`, shown: `${mode === 3 ? `m² − n² = ${m2} − ${n2} = ${t[0]} and m² + n² = ${m2} + ${n2} = ${t[2]}. ` : ""}${t[0]} × ${t[0]} + ${t[1]} × ${t[1]} = ${t[0] ** 2} + ${t[1] ** 2} = ${t[0] ** 2 + t[1] ** 2} = ${t[2]} × ${t[2]}. So ${name} = ${v}.` },
  ]) }];
}

const WAYS: Record<string, (p: number[], prompt: string) => Way[] | null> = { quad: twoNumbers, alsys: pairOfEquations, ahzk: putTheZeroIn, root: rootByLastDigit,
  ahpyth: (p) => pythagoras(p), ahgen: tripleRule,
  // the sides as the question lists them (in cm), in that order
  ahconv: (_p, prompt) => { const sides = [...prompt.matchAll(/(\d+) cm/g)].map((x) => Number(x[1])); return sides.length === 3 ? converse(sides) : null; } };
export const taughtWays = (family: string, params: number[], prompt = ""): Way[] | null => (Object.prototype.hasOwnProperty.call(WAYS, family) ? WAYS[family](params, prompt) : null);
/** The only ways here that stand alone: the type's own steps are the same work in other words, not a second way. */
export const TAUGHT_ALONE = ["Two brackets", "Elimination", "Put the zero in", "Tens, then the last digit", "Squares and a square root", "Test the longest side", "From the even member 2m", "Put m and n in"];
/** Lessons that teach a way other than the usual one: their own questions open on it. */
export const LESSON_WAY: Record<string, string> = { "MATH.algebra.linear-systems#substitution": "Substitution", "MATH.number.subtraction-regroup#count_up": "Counting up", "MATH.geometry.pythagoras#triples": "Scale a known triple" };
