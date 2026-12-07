/**
 * Independent rehearsal methods for Tamil Nadu Classes 1–9: fractions, decimals and percentages, measurement, geometry
 * and data handling. Used for Classes 1–9 only; the Class 10 registry and slip list are untouched.
 *
 * Honesty rules, the same as ./rehearsal-workers-foundations.ts: a worker reads only what the learner sees (the prompt
 * and the offered choices) and works it on the learner's own arithmetic `f`. It never reads a question's parameters,
 * answer key, worked steps or predicted misconceptions. A shape it does not recognise is "?" (never guessed), and a
 * question that can only be read from its picture is left unrehearsed. A slip is the learner's own wrong method,
 * written out here; `mistake(id)` says whether this learner has it.
 */
import { workOut, type Arith, type KidOp, type Mistake, type Worker } from "./kid";

type Slip = { id: string; skill: string; accepts: string[]; label: string; example: string; faulty: (op: KidOp, a: number, b: number) => number | null };
const NUMBER = "MATH.number.", MEASURE = "MATH.measurement.", GEOMETRY = "MATH.geometry.", STATS = "MATH.statistics.";
const method = (id: string, skill: string, label: string, example: string, accepts: string[] = []): Slip => ({ id, skill, label, example, accepts: [skill, ...accepts], faulty: () => null });

export const measureSlips: Slip[] = [
  // ── fractions, decimals, percentages ──
  method("equivAddSame", `${NUMBER}equivalent-fractions`, "adding the same number to the top and the bottom", "1/8 = 41/48"),
  method("lowestOnce", `${NUMBER}equivalent-fractions`, "dividing top and bottom once and stopping", "12/18 in lowest terms is 6/9"),
  method("likeSameNumerator", `${NUMBER}equivalent-fractions`, "calling fractions with the same numerator like fractions", "7/9 and 7/12 are like fractions"),
  method("fractionOfDivideOnly", `${NUMBER}fraction-of-collection`, "dividing by the denominator and stopping", "3/8 of 32 is 4", [`${NUMBER}fraction-models`, `${NUMBER}unit-fractions`, `${NUMBER}fraction-multiply`]),
  method("wholeTimesBoth", `${NUMBER}fraction-multiply`, "multiplying the top and the bottom by the whole number", "9 × 2/12 = 18/108"),
  method("biggerDenominatorBigger", `${NUMBER}fraction-comparison`, "taking the fraction with the bigger denominator as the bigger fraction", "5/11 is more than 5/6"),
  method("mixedParts", `${NUMBER}mixed-fractions`, "adding the whole number to the numerator, or swapping quotient and remainder", "7 3/10 = 10/10; 11/4 = 3 2/4"),
  method("fracDivNoFlip", `${NUMBER}fraction-product`, "multiplying instead of dividing by a fraction", "9/10 ÷ 5/9 = 45/90"),
  method("standardFormSignOnly", `${NUMBER}rational-numbers`, "making the denominator positive without cancelling common factors", "−18/−30 in standard form is 18/30"),
  method("negativeBySize", `${NUMBER}rational-numbers`, "comparing negative numbers by their size", "−4/3 is greater than −1/6"),
  method("fractionDigitsAsDecimal", `${NUMBER}decimal-tenths`, "writing the numerator and denominator on either side of the point", "2/5 = 2.5"),
  method("decimalAsWhole", `${NUMBER}decimal-tenths`, "comparing the digits after the point as whole numbers", "2.45 is greater than 2.5"),
  method("decimalFractionUnsimplified", `${NUMBER}decimal-tenths`, "leaving a decimal fraction unsimplified", "0.42 in simplest form is 42/100"),
  method("decimalAlignRight", `${NUMBER}decimal-operations`, "lining decimals up on the right instead of at the point", "6.3 + 7.62 = 8.25"),
  method("unitsIgnored", `${NUMBER}decimal-operations`, "working with two units without changing one of them", "5.8 L + 650 mL = 655.8", [`${MEASURE}unit-conversions`]),
  method("percentPointOnce", `${NUMBER}percent-intro`, "moving the point one place instead of two for a percentage", "0.17 = 1.7%; 40% = 4"),
  // ── measurement ──
  method("areaPerimeterSwap", `${MEASURE}rectangle-area`, "finding the perimeter for the area, or the area for the perimeter", "a 7 cm by 9 cm rectangle has area 32", [`${MEASURE}rectangle-perimeter`, `${MEASURE}area-squares`, `${MEASURE}perimeter-intro`]),
  method("perimeterHalf", `${MEASURE}rectangle-perimeter`, "adding one length and one width for the perimeter", "11 cm by 5 cm has perimeter 16 cm", [`${MEASURE}perimeter-intro`, `${MEASURE}area-squares`]),
  method("mixedUnitNoCarry", `${MEASURE}compute-with-measures`, "working each unit on its own without regrouping", "3 m 65 cm + 2 m 95 cm = 5 m 160 cm"),
  method("convertWrongWay", `${MEASURE}unit-conversions`, "multiplying where the conversion divides", "725 cm = 72500 m", [`${MEASURE}length-conversion`, `${MEASURE}money-decimals`]),
  method("convertNoScale", `${MEASURE}unit-conversions`, "adding the two parts without converting the bigger unit", "5 g 405 mg = 410 mg", [`${MEASURE}length-conversion`, `${MEASURE}money-decimals`]),
  method("volumeAdd", `${MEASURE}cube-volume`, "adding the three edges for a volume", "8 by 7 by 4 holds 19 cubes", [`${MEASURE}volume-cubes`]),
  method("halfForgotten", `${MEASURE}triangle-area`, "leaving out the half in an area formula", "a triangle with base 29 and height 3 has area 87", [`${MEASURE}parallelogram-rhombus-area`, `${MEASURE}trapezium-area`]),
  method("slantForHeight", `${MEASURE}parallelogram-rhombus-area`, "using the slanting side as the height", "base 20, slant 6, height 5: area 120"),
  method("pathOneSide", `${MEASURE}trapezium-area`, "taking the path width off once instead of on both sides", "28 by 17 with a 3 m path inside leaves 25 by 14"),
  method("diameterAsRadius", `${MEASURE}circle-area`, "using the diameter as the radius", "a wheel of diameter 84 cm has circumference 2 × 22/7 × 84"),
  method("hourIsHundred", `${MEASURE}elapsed-time`, "treating an hour as 100 minutes", "15:40 to 16:20 is 80 minutes, written 0 h 80 min", [`${MEASURE}24-hour-clock`, `${MEASURE}time-unit-conversion`]),
  method("pmNoTwelve", `${MEASURE}24-hour-clock`, "leaving a p.m. hour unchanged in 24-hour time", "4:15 p.m. is 04:15", [`${MEASURE}clock`]),
  // ── geometry ──
  method("slideSwapAxes", `${GEOMETRY}transformations`, "moving the wrong coordinate", "(10, 8) slid 4 left is (10, 4)", ["MATH.coordinate.cartesian"]),
  method("reflectSwap", `${GEOMETRY}transformations`, "reflecting the other coordinate", "(9, 3) in the line y = 5 is (1, 3)"),
  method("oneBaseOnly", `${GEOMETRY}solid-views`, "counting one end of a prism, or leaving out a pyramid's apex", "a decagonal prism has 11 faces and 10 vertices", [`${GEOMETRY}polyhedra-euler`]),
  method("eulerNoTwo", `${GEOMETRY}polyhedra-euler`, "leaving the 2 out of Euler's formula", "22 faces and 33 edges give 11 vertices"),
  method("verticalSupplement", `${GEOMETRY}angle-pairs`, "mixing up the angle opposite and the angle next to it", "two lines cross at 53°: the angle next to it is 53°"),
  method("suppCompSwap", `${GEOMETRY}angle-pairs`, "mixing up supplementary and complementary", "the supplement of 38° is 52°"),
  method("congruenceByName", `${GEOMETRY}congruence`, "matching vertices in alphabetical order instead of the order written", "ABC ≅ RQP, so PQ matches AB"),
  method("coInteriorEqual", `${GEOMETRY}parallel-angles`, "taking co-interior angles as equal, or alternate angles as adding to 180°", "co-interior angles (4x + 10)° and (2x + 8)° are equal"),
  method("incentreNoHalf", `${GEOMETRY}triangle-concurrency`, "using the whole angles where the bisectors give halves", "∠B = 30°, ∠C = 110°: ∠BIC = 180° − 140°"),
  method("triangleSum360", `${GEOMETRY}triangle-properties`, "taking the angles of a triangle to add up to 360°", "73° and 22° leave 265°"),
  method("exteriorSupplement", `${GEOMETRY}triangle-properties`, "taking the exterior angle from 180° instead of using the two opposite angles", "opposite angles 69° and 29°: exterior angle 82°"),
  method("radiusDiameterSwap", `${GEOMETRY}circles`, "halving for the diameter, or doubling for the radius", "radius 15 cm: diameter 7.5 cm"),
  // ── data handling ──
  method("meanNoDivide", `${STATS}averages-intro`, "giving the total as the mean", "the mean of 1, 4, 8 and 11 is 24"),
  method("meanMissingIsMean", `${STATS}averages-intro`, "giving the mean as the missing number", "mean 24, four numbers given: the fifth is 24"),
  method("medianUnsorted", `${STATS}median-mode`, "taking the middle of the list as it is written", "the median of 65, 48, 17, 78, 18, 8, 7 is 78"),
  method("modeIsLargest", `${STATS}median-mode`, "giving the largest value as the mode", "the mode of 9, 5, 7, 5 is 9"),
  method("classUpperIncluded", `${STATS}grouped-data`, "counting the upper limit in a class instead of the lower", "20 is counted in 10–20", [`${STATS}histograms`]),
  method("piePercent", `${STATS}pie-charts`, "using 100 where a full turn is 360°", "252° of 30 students is 75.6"),
  method("quadrantClockwise", "MATH.coordinate.cartesian", "numbering the quadrants clockwise", "(3, −4) is in quadrant II"),
  method("midpointDifference", "MATH.coordinate.distance-intro", "halving the difference of the coordinates for the midpoint", "the midpoint of (−6, −3) and (4, −4) is (5, −1/2)"),
];

// ───────────────────────────── reading and writing numbers ─────────────────────────────
const NUM = String.raw`\d+(?:,\d+)*(?:\.\d+)?`;
const num = (s: string) => Number(s.replace(/,/g, "").replace(/−/g, "-"));
const nums = (s: string) => (s.match(new RegExp(NUM, "g")) ?? []).map(num);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const whole = (x: number) => Math.abs(x - Math.round(x)) < 1e-9;
/** a value as a fraction in lowest terms (denominator up to 5000); null when it is not one */
function rat(x: number): [number, number] | null { if (!Number.isFinite(x)) return null; for (let d = 1; d <= 5000; d++) if (whole(x * d)) return [Math.round(x * d), d]; return null; }
/** a whole number or a fraction in lowest terms ("-4/7") */
const fr = (x: number) => { const r = rat(x); return r ? (r[1] === 1 ? String(r[0]) : `${r[0]}/${r[1]}`) : "?"; };
/** a mixed number when it is more than 1 ("2 3/4"), else as `fr` */
const mixed = (x: number) => { const r = rat(x); if (!r) return "?"; if (r[1] === 1 || Math.abs(r[0]) < r[1]) return fr(x); const w = Math.trunc(r[0] / r[1]); return `${w} ${Math.abs(r[0]) - Math.abs(w) * r[1]}/${r[1]}`; };
const dec = (x: number) => (Number.isFinite(x) ? String(Math.round(x * 1e6) / 1e6) : "?");
const money = (paise: number) => (Number.isFinite(paise) && whole(paise) ? (Math.round(paise) / 100).toFixed(2) : "?");
const tuple = (xs: (number | string)[]) => `(${xs.join(", ")})`;
/** a written rational: "−12/21", "−18/−30", "2 1/8", "(−1/7)", "7", "2.5" */
function val(src: string): number {
  const s = src.replace(/[()]/g, "").replace(/−/g, "-").trim();
  const m = /^(-?\d+) (\d+)\/(\d+)$/.exec(s); if (m) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  const q = /^(-?\d+)\/(-?\d+)$/.exec(s); if (q) return Number(q[2]) === 0 ? NaN : Number(q[1]) / Number(q[2]);
  return /^-?\d+(?:\.\d+)?$/.test(s) ? Number(s) : NaN;
}
const RAT = String.raw`\(?−?\d+(?: \d+\/\d+|\/−?\d+)?\)?`;
const FRAC = String.raw`(\d+)\/(\d+)`;
const choose = (options: readonly string[] | undefined, test: (o: string) => boolean) => { const hit = (options ?? []).filter(test); return hit.length === 1 ? hit[0] : "?"; };
const firstChoice = (options: readonly string[] | undefined, test: (o: string) => boolean) => (options ?? []).find(test) ?? "?";
const sign = (a: number, b: number) => (a < b ? "<" : a > b ? ">" : "=");
const OP: Record<string, KidOp> = { "+": "add", "−": "subtract", "-": "subtract", "×": "multiply", "÷": "divide" };
const ORDINAL = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth"];
const COUNT: Record<string, number> = { three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };
/** how many of the small unit make one of the big unit */
const SCALE: Record<string, number> = { "m>cm": 100, "km>m": 1000, "cm>mm": 10, "kg>g": 1000, "g>mg": 1000, "L>mL": 1000, "l>ml": 1000, "h>min": 60, "min>s": 60, "rupees>paise": 100 };
const UNIT: Record<string, string> = { metres: "m", metre: "m", centimetres: "cm", kilometres: "km", millimetres: "mm", kilograms: "kg", grams: "g", milligrams: "mg", litres: "L", millilitres: "mL", hours: "h", minutes: "min", seconds: "s" };
const short = (u: string) => UNIT[u] ?? u;
const scale = (big: string, small: string) => SCALE[`${short(big)}>${short(small)}`] ?? NaN;
/** units in time and the calendar: how many of the first make one of the second */
const IN: Record<string, number> = { "hours>day": 24, "minutes>hour": 60, "seconds>minute": 60, "months>year": 12, "days>week": 7, "paise>rupee": 100, "centimetres>metre": 100, "grams>kilogram": 1000, "millilitres>litre": 1000, "metres>kilometre": 1000 };
const SIDES: Record<string, number> = { dodecagon: 12, triangle: 3, triangular: 3, square: 4, rectangular: 4, quadrilateral: 4, pentagon: 5, pentagonal: 5, hexagon: 6, hexagonal: 6, heptagon: 7, heptagonal: 7, octagon: 8, octagonal: 8, nonagon: 9, nonagonal: 9, decagon: 10, decagonal: 10 };
const MONTH_DAYS: Record<string, number> = { January: 31, March: 31, April: 30, May: 31, June: 30, July: 31, August: 31, September: 30, October: 31, November: 30, December: 31 };
const sum = (f: Arith, xs: number[]) => xs.slice(1).reduce((t, x) => f("add", t, x), xs[0]);
/** a point "(−1, −2)" */
const point = (s: string) => { const m = /\((−?\d+), (−?\d+)\)/.exec(s); return m ? [num(m[1]), num(m[2])] : null; };
/** a·x + b in a bracket: "4x − 5", "x + 46" */
function linear(src: string): { a: number; b: number } | null {
  const m = /^\s*(\d*)x(?:\s*([+−])\s*(\d+))?\s*$/.exec(src); if (!m) return null;
  return { a: m[1] === "" ? 1 : Number(m[1]), b: m[3] ? (m[2] === "+" ? 1 : -1) * Number(m[3]) : 0 };
}
/** a times of day "4:05 a.m." in minutes after midnight; with the slip a p.m. hour keeps its number */
const clock12 = (h: number, m: number, half: string, miss: Mistake) => ((half === "p.m." && h !== 12 && !miss("pmNoTwelve") ? h + 12 : half === "a.m." && h === 12 ? 0 : h) * 60 + m);
const pad = (n: number) => String(n).padStart(2, "0");
/** two lengths of a rectangle from "17 m long and 11 m wide" or "7 cm by 9 cm" */
const sides2 = (p: string) => { const m = new RegExp(`(${NUM}) c?m (?:long and|by) (${NUM}) c?m`).exec(p); return m ? [num(m[1]), num(m[2])] : null; };
const perimeter = (f: Arith, [l, w]: number[], miss: Mistake) => (miss("areaPerimeterSwap") ? f("multiply", l, w) : miss("perimeterHalf") ? f("add", l, w) : f("multiply", 2, f("add", l, w)));
const area = (f: Arith, [l, w]: number[], miss: Mistake) => (miss("areaPerimeterSwap") ? f("multiply", 2, f("add", l, w)) : f("multiply", l, w));
/** a decimal sum or difference worked in columns: scaled to whole numbers, worked on the learner's arithmetic, scaled back */
function decimalColumns(f: Arith, op: KidOp, a: string, b: string, alignRight: boolean): number {
  const places = (s: string) => (s.split(".")[1] ?? "").length, p = Math.max(places(a), places(b));
  const digits = (s: string) => Number(s.replace(".", "")) * (alignRight ? 1 : 10 ** (p - places(s)));
  return f(op, digits(a), digits(b)) / 10 ** p;
}

export const measureWorkers: Record<string, Worker> = {
  // ── fractions ──
  // equal fractions: the top and the bottom are scaled by the same number; the slip adds the same number to both
  eqfrac: (_p, f, q, miss) => {
    const m = /^(\d+|□)\/(\d+|□) = (\d+|□)\/(\d+|□)$/.exec(q.prompt.trim()); if (!m || m.slice(1).filter((x) => x === "□").length !== 1) return "?";
    const [n1, d1, n2, d2] = m.slice(1).map((x) => (x === "□" ? NaN : Number(x)));
    const [from, to, other] = Number.isNaN(n2) ? [d1, d2, n1] : Number.isNaN(d2) ? [n1, n2, d1] : Number.isNaN(n1) ? [d2, d1, n2] : [n2, n1, d2];
    if (miss("equivAddSame")) return fr(to >= from ? f("add", other, f("subtract", to, from)) : f("subtract", other, f("subtract", from, to)));
    return fr(to >= from ? f("multiply", other, f("divide", to, from)) : f("divide", other, f("divide", from, to)));
  },
  // a fraction of a number: divide by the denominator, then multiply by the numerator; the slip stops after dividing
  adfcol: (_p, f, q, miss) => { const m = new RegExp(`What is ${FRAC}(?: \\([a-z -]+\\))? of (\\d+)\\?`).exec(q.prompt); return m ? fractionOf(f, +m[1], +m[2], +m[3], miss) : "?"; },
  adshade: (_p, f, q, miss) => { const m = new RegExp(`has (\\d+) equal squares\\. How many squares must be shaded to show ${FRAC}(?: \\([a-z -]+\\))? of the grid\\?`).exec(q.prompt); return m ? fractionOf(f, +m[2], +m[3], +m[1], miss) : "?"; },
  adfmeas: (_p, f, q, miss) => {
    const a = new RegExp(`^How many (\\w+) are there in ${FRAC} of an? (\\w+)\\?`).exec(q.prompt), size = a ? IN[`${a[1]}>${a[4]}`] : NaN;
    if (a) return Number.isNaN(size) || size === undefined ? "?" : fractionOf(f, +a[2], +a[3], size, miss);
    const b = new RegExp(`^What is ${FRAC} of ₹(${NUM})\\?`).exec(q.prompt); return b ? fractionOf(f, +b[1], +b[2], num(b[3]), miss) : "?";
  },
  achalfof: (_p, f, q, miss) => {
    const m = /^There are (\d+) \w+ in the picture\. How many is (half|a quarter|one quarter|three quarters) of them\?/.exec(q.prompt); if (!m) return "?";
    const [n, d] = m[2] === "half" ? [1, 2] : m[2] === "three quarters" ? [3, 4] : [1, 4]; return fractionOf(f, n, d, +m[1], miss);
  },
  fadd: (_p, f, q) => { const m = new RegExp(`^${FRAC} ([+−]) ${FRAC} = \\?`).exec(q.prompt); return m ? fr(f(OP[m[3]], +m[1] / +m[2], +m[4] / +m[5])) : "?"; },
  avfas: (_p, f, q) => { const m = new RegExp(`^(${RAT}) ([+−]) (${RAT}) = \\?`).exec(q.prompt); return m ? mixed(f(OP[m[2]], val(m[1]), val(m[3]))) : "?"; },
  // a whole number times a fraction multiplies the top only; the slip multiplies top and bottom
  fmulw: (_p, f, q, miss) => { const m = new RegExp(`^(\\d+) × ${FRAC} = \\?`).exec(q.prompt); return m ? timesFraction(f, +m[1], +m[2], +m[3], miss) : "?"; },
  avfwq: (_p, f, q, miss) => {
    const of = new RegExp(`^There are (\\d+) \\w+ in a \\w+ and ${FRAC} of them`).exec(q.prompt); if (of) return fractionOf(f, +of[2], +of[3], +of[1], miss);
    const each = new RegExp(`^Each \\w+ of \\w+ is ${FRAC} m long\\. How many metres do (\\d+) such`).exec(q.prompt); return each ? timesFraction(f, +each[3], +each[1], +each[2], miss) : "?";
  },
  avlike: (_p, _f, q, miss) => {
    const m = /^Which pair are (like|unlike) fractions\?/.exec(q.prompt); if (!m) return "?";
    const same = (o: string) => { const x = [...o.matchAll(new RegExp(FRAC, "g"))]; return x.length === 2 && (miss("likeSameNumerator") ? x[0][1] === x[1][1] : x[0][2] === x[1][2]); };
    return miss("likeSameNumerator") ? firstChoice(q.options, (o) => same(o) === (m[1] === "like")) : choose(q.options, (o) => same(o) === (m[1] === "like"));
  },
  adfcmp: (_p, _f, q, miss) => compareFractions(q.prompt, miss),
  adfcmpu: (_p, _f, q, miss) => compareFractions(q.prompt, miss),
  adford: (_p, _f, q, miss) => orderFractions(q.prompt, miss),
  adfordu: (_p, _f, q, miss) => orderFractions(q.prompt, miss),
  agmix: (_p, _f, q, miss) => { const m = new RegExp(`^Write ${FRAC} as a mixed number`).exec(q.prompt); if (!m || +m[1] <= +m[2]) return "?"; const w = Math.floor(+m[1] / +m[2]), r = +m[1] % +m[2]; return r === 0 ? String(w) : miss("mixedParts") ? `${r} ${w}/${m[2]}` : mixed(+m[1] / +m[2]); },
  agimp: (_p, f, q, miss) => { const m = new RegExp(`^Write the mixed number (\\d+) ${FRAC} as an improper fraction`).exec(q.prompt); return m ? `${miss("mixedParts") ? f("add", +m[1], +m[2]) : f("add", f("multiply", +m[1], +m[3]), +m[2])}/${m[3]}` : "?"; },
  agclass: (_p, _f, q) => {
    const m = new RegExp(`^What kind of number is (?:(\\d+) )?${FRAC}\\?`).exec(q.prompt); if (!m) return "?";
    return choose(q.options, (o) => o === (m[1] ? "a mixed number" : +m[2] >= +m[3] ? "an improper fraction" : "a proper fraction"));
  },
  avlow: (_p, _f, q, miss) => {
    const m = new RegExp(`^Write ${FRAC} in its lowest terms\\.`).exec(q.prompt); if (!m) return "?";
    const g = gcd(+m[1], +m[2]); let once = 1; for (let p = 2; p <= g; p++) if (g % p === 0) { once = p; break; }
    const by = miss("lowestOnce") ? once : g; return +m[2] / by === 1 ? String(+m[1] / by) : `${+m[1] / by}/${+m[2] / by}`;
  },
  ajrstd: (_p, _f, q, miss) => {
    const m = /^Write (−?)(\d+)\/(−?)(\d+) in standard form/.exec(q.prompt); if (!m) return "?";
    return miss("standardFormSignOnly") ? `${(m[1] === "−") !== (m[3] === "−") ? "-" : ""}${m[2]}/${m[4]}` : fr(val(`${m[1]}${m[2]}/${m[3]}${m[4]}`));
  },
  ajrq: (_p, f, q, miss) => { const m = new RegExp(`^Work out (${RAT}) ([+−×÷]) (${RAT})\\.`).exec(q.prompt); if (!m) return "?"; const a = val(m[1]), b = val(m[3]); return fr(m[2] === "÷" && miss("fracDivNoFlip") ? f("multiply", a, b) : f(OP[m[2]], a, b)); },
  aifdiv: (_p, f, q, miss) => divideFractions(q.prompt, f, miss),
  aiwdiv: (_p, f, q, miss) => divideFractions(q.prompt, f, miss),
  aifmul: (_p, f, q) => { const m = new RegExp(`^(${RAT}) × (${RAT}) = \\?`).exec(q.prompt); return m ? fr(f("multiply", val(m[1]), val(m[2]))) : "?"; },
  aifword: (_p, f, q, miss) => {
    const part = new RegExp(`holds (\\d+) kg of \\w+\\. \\w+ uses ${FRAC} of the packet\\. How many kg`).exec(q.prompt); if (part) return timesFraction(f, +part[1], +part[2], +part[3], miss);
    const share = new RegExp(`has (\\d+) litres of \\w+ and pours it into glasses that each hold ${FRAC} litre\\. How many glasses`).exec(q.prompt);
    return share ? fr(f(miss("fracDivNoFlip") ? "multiply" : "divide", +share[1], +share[2] / +share[3])) : "?";
  },
  adfbuild: (_p, f, q) => { const m = new RegExp(`^How many pieces of 1\\/(\\d+) make ${FRAC}\\?`).exec(q.prompt); return m && m[1] === m[3] ? fr(f("divide", +m[2] / +m[3], 1 / +m[1])) : "?"; },
  adfunit: (_p, f, q, miss) => { const m = new RegExp(`is ${FRAC} of a metre long\\. A \\w+ is exactly (\\d+) strips long\\. How long`).exec(q.prompt); return m ? timesFraction(f, +m[3], +m[1], +m[2], miss) : "?"; },
  agnl: (_p, f, q) => { const m = new RegExp(`makes (\\d+) equal jumps of ${FRAC} along the number line`).exec(q.prompt); return m ? mixed(f("multiply", +m[1], +m[2] / +m[3])) : "?"; },
  // the k-th of n equal parts to the right of a whole number; the number halfway between two is half their sum
  ajrline: (_p, f, q) => {
    const m = /gap between (−?\d+) and (−?\d+) is divided into (\d+) equal parts\. The point P is the (\w+) division mark to the (right|left) of (−?\d+)\./.exec(q.prompt);
    if (m) { const k = ORDINAL.indexOf(m[4]) + 1; return k < 1 || m[6] !== (m[5] === "right" ? m[1] : m[2]) ? "?" : fr(f(m[5] === "right" ? "add" : "subtract", num(m[6]), k / +m[3])); }
    const h = new RegExp(`halfway between (${RAT}) and (${RAT})\\.`).exec(q.prompt); return h ? fr(f("divide", f("add", val(h[1]), val(h[2])), 2)) : "?";
  },
  ajrcq: (_p, _f, q, miss) => {
    const m = new RegExp(`^Compare (${RAT}) and (${RAT})\\.`).exec(q.prompt); if (!m) return "?";
    const size = (s: string) => (miss("negativeBySize") ? Math.abs(val(s)) : val(s)), a = size(m[1]), b = size(m[2]);
    return choose(q.options, (o) => (a === b ? /are equal/.test(o) : o.startsWith(`${a > b ? m[1] : m[2]} is greater`)));
  },
  amnline: (_p, f, q) => {
    const m = new RegExp(`^Find \\|(${RAT}) − (${RAT})\\|\\.`).exec(q.prompt) ?? new RegExp(`^How far apart are (${RAT}) and (${RAT}) on the number line\\?`).exec(q.prompt);
    return m ? fr(Math.abs(f("subtract", val(m[1]), val(m[2])))) : "?";
  },
  ajinv: (_p, f, q) => { const m = new RegExp(`^What is the additive inverse of (${RAT})\\?`).exec(q.prompt); return m ? fr(f("multiply", -1, val(m[1]))) : "?"; },

  // ── decimals and percentages ──
  agfdec: (_p, f, q, miss) => {
    const m = new RegExp(`^Which (decimal|percentage) is equal to ${FRAC}\\?`).exec(q.prompt); if (!m) return "?";
    if (miss("fractionDigitsAsDecimal")) return choose(q.options, (o) => o === (m[1] === "decimal" ? `${m[2]}.${m[3]}` : `${m[2]}${m[3]}%`));
    const v = f("divide", +m[2], +m[3]); return choose(q.options, (o) => (m[1] === "decimal" ? /^\d+(\.\d+)?$/.test(o) && Math.abs(Number(o) - v) < 1e-9 : /^\d+(\.\d+)?%$/.test(o) && Math.abs(Number(o.slice(0, -1)) - v * 100) < 1e-9));
  },
  aedfrl: (_p, f, q, miss) => {
    const m = new RegExp(`(?:holds|pays ₹|buys) ?(?:(\\d+) )?${FRAC} .*Write this \\w+ in \\w+ as a decimal\\.`).exec(q.prompt); if (!m) return "?";
    if (miss("fractionDigitsAsDecimal")) return m[1] ? `${m[1]}.${m[2]}` : `${m[2]}.${m[3]}`;
    return dec(f("add", m[1] ? +m[1] : 0, f("divide", +m[2], +m[3])));
  },
  aedlike: (_p, _f, q) => {
    const places = (s: string) => (s.split(".")[1] ?? "").length;
    if (/Which pair are like decimals\?/.test(q.prompt)) return choose(q.options, (o) => { const x = o.match(/\d+\.\d+/g) ?? []; return x.length === 2 && places(x[0]) === places(x[1]); });
    const m = /^Which of these decimals is equivalent to (\d+\.\d+)/.exec(q.prompt); return m ? choose(q.options, (o) => /^\d+\.\d+$/.test(o) && o !== m[1] && Number(o) === Number(m[1])) : "?";
  },
  // the whole parts first, then tenths, then hundredths; the slip reads the digits after the point as a whole number
  aedecc: (_p, _f, q, miss) => {
    const m = /^Which number is (greater|smaller): (\d+\.\d+) or (\d+\.\d+)\?/.exec(q.prompt); if (!m) return "?";
    const key = (s: string) => (miss("decimalAsWhole") ? Number(s.split(".")[0]) * 1e6 + Number(s.split(".")[1]) : Number(s)), first = key(m[2]) > key(m[3]);
    return (m[1] === "greater") === first ? m[2] : m[3];
  },
  aedpv: (_p, _f, q) => {
    const m = /^What is the place value of the digit (\d) in (\d+)\.(\d+)\?/.exec(q.prompt); if (!m) return "?";
    const whole_ = m[2], frac_ = m[3], at = (whole_ + frac_).indexOf(m[1]); if (at < 0 || (whole_ + frac_).lastIndexOf(m[1]) !== at) return "?";
    const place = +m[1] * (at < whole_.length ? 10 ** (whole_.length - 1 - at) : 1 / 10 ** (at - whole_.length + 1));
    return choose(q.options, (o) => /^\d+(\.\d+)?$/.test(o) && Math.abs(Number(o) - place) < 1e-12);
  },
  aedfr: (_p, _f, q, miss) => {
    const m = /^Write (0\.\d+) as a fraction in its simplest form\./.exec(q.prompt); if (!m) return "?";
    const places = m[1].length - 2, top = Number(m[1].slice(2)), bottom = 10 ** places, g = miss("decimalFractionUnsimplified") ? 1 : gcd(top, bottom);
    return choose(q.options, (o) => o === `${top / g}/${bottom / g}`);
  },
  agpfrac: (_p, _f, q) => { const m = /^Write (\d+\.\d+) as a fraction in its simplest form\./.exec(q.prompt); return m ? mixed(Number(m[1])) : "?"; },
  // decimals are added and subtracted in columns with the points in line; the slip lines them up on the right
  agdec: (_p, f, q, miss) => {
    const m = /^Work out (\d+(?:\.\d+)?) ([+−]) (\d+(?:\.\d+)?)\.$/.exec(q.prompt);
    if (m) return dec(decimalColumns(f, OP[m[2]], m[1], m[3], miss("decimalAlignRight")));
    const v = workOut(q.prompt, f); return v === null ? "?" : dec(v);
  },
  // money in rupees and paise, worked in paise in columns
  agrupee: (_p, f, q) => moneySum(q.prompt, f),
  acmoneyadd: (_p, f, q) => moneySum(q.prompt, f),
  acmoneymul: (_p, f, q) => {
    const share = /^(\d+) .* cost ₹(\d+\.\d\d) altogether\. What does one .* cost\?/.exec(q.prompt); if (share) return money(f("divide", Math.round(Number(share[2]) * 100), +share[1]));
    const m = new RegExp(`costs ₹(\\d+\\.\\d\\d)\\. What do (\\d+) .* cost\\?`).exec(q.prompt); return m ? money(f("multiply", Math.round(Number(m[1]) * 100), +m[2])) : "?";
  },
  agchange: (_p, f, q) => {
    const m = /for ₹(\d+\.\d\d) and .* for ₹(\d+\.\d\d), and pays with a ₹(\d+) note\. How much change/.exec(q.prompt); if (!m) return "?";
    return money(f("subtract", +m[3] * 100, f("add", Math.round(Number(m[1]) * 100), Math.round(Number(m[2]) * 100))));
  },
  // a big unit and a small unit together: change the small one first; the slip works the two numbers as they stand
  agmeas: (_p, f, q, miss) => {
    const m = /(\d+(?:\.\d+)?) (L|km|kg)\b.*?(\d+) (mL|m|g)\b/.exec(q.prompt); if (!m || Number.isNaN(scale(m[2], m[4])) || !new RegExp(`in (?:litres|km|kg)\\?$`).test(q.prompt.trim())) return "?";
    const takes = /pours out|is left|still to go|has already|uses/.test(q.prompt), adds = /adds|total|altogether|and \d+ (?:g|mL|m) of/.test(q.prompt); if (takes === adds) return "?";
    if (miss("unitsIgnored")) return dec(f(takes ? "subtract" : "add", Number(m[1]), +m[3]));
    const size = scale(m[2], m[4]); return dec(f(takes ? "subtract" : "add", Math.round(Number(m[1]) * size), +m[3]) / size);
  },
  aefpct: (_p, f, q, miss) => {
    const shift = miss("percentPointOnce") ? 10 : 100;
    const a = new RegExp(`^Write ${FRAC} as a percentage\\.`).exec(q.prompt); if (a) return dec(f("multiply", f("divide", +a[1], +a[2]), shift));
    const b = /^Write (\d+\.\d+) as a percentage\./.exec(q.prompt); return b ? dec(f("multiply", Number(b[1]), shift)) : "?";
  },
  agpct: (_p, f, q, miss) => { const a = new RegExp(`^Write ${FRAC} as a percentage\\.`).exec(q.prompt); return a ? dec(f("multiply", f("divide", +a[1], +a[2]), miss("percentPointOnce") ? 10 : 100)) : "?"; },
  agpctd: (_p, f, q, miss) => { const m = /^Write (\d+(?:\.\d+)?)% as a decimal\./.exec(q.prompt); return m ? dec(f("divide", Number(m[1]), miss("percentPointOnce") ? 10 : 100)) : "?"; },
  aerdec: (_p, _f, q, miss) => {
    const m = /^Round (\d+\.\d+) to (?:the nearest (whole number|tenth|hundredth)|(one|two) decimal places?)\./.exec(q.prompt); if (!m) return "?";
    const unit = m[2] === "whole number" ? 1 : m[2] === "tenth" || m[3] === "one" ? 10 : 100, x = Number(m[1]) * unit;
    return dec((miss("roundDown") ? Math.floor(x + 1e-9) : Math.round(x + 1e-9)) / unit);
  },
  // a fraction in lowest terms ends as a decimal exactly when its denominator has no prime factor but 2 and 5
  amterm: (_p, _f, q) => {
    const m = new RegExp(`what kind of decimal expansion ${FRAC} has\\.`).exec(q.prompt); if (!m) return "?";
    let d = +m[2] / gcd(+m[1], +m[2]); for (const p of [2, 5]) while (d % p === 0) d /= p;
    return choose(q.options, (o) => (d === 1 ? /^It terminates/.test(o) : /a block of digits that repeats/.test(o)));
  },
  amplaces: (_p, _f, q) => {
    const m = new RegExp(`^${FRAC} has a terminating decimal expansion\\. After how many decimal places`).exec(q.prompt); if (!m) return "?";
    let d = +m[2] / gcd(+m[1], +m[2]), twos = 0, fives = 0; while (d % 2 === 0) { d /= 2; twos++; } while (d % 5 === 0) { d /= 5; fives++; }
    return d === 1 ? String(Math.max(twos, fives)) : "?";
  },

  // ── measurement ──
  rect: (_p, f, q, miss) => { const s = sides2(q.prompt); return s && /What is its area/.test(q.prompt) ? fr(area(f, s, miss)) : "?"; },
  rperim: (_p, f, q, miss) => { const s = sides2(q.prompt); return s && /What is its perimeter/.test(q.prompt) ? fr(perimeter(f, s, miss)) : "?"; },
  avfence: (_p, f, q, miss) => { const s = sides2(q.prompt), m = /Fencing costs ₹(\d+) per metre\. What does it cost to fence the garden all the way round/.exec(q.prompt); return s && m ? fr(f("multiply", perimeter(f, s, miss), +m[1])) : "?"; },
  aeperar: (_p, f, q, miss) => {
    const s = sides2(q.prompt); if (!s) return "?";
    if (/needed to go once round/.test(q.prompt)) return fr(perimeter(f, s, miss));
    return /(?:1 cm squares|squares? \w* of side 1 m|square mats of side 1 m|square tiles of side 1 m) .*needed to cover/.test(q.prompt) ? fr(area(f, s, miss)) : "?";
  },
  adpreg: (_p, f, q) => {
    const a = /^The perimeter of an? (?:regular |equilateral )(\w+) is (\d+) cm\. All its sides are equal\. How long is one side/.exec(q.prompt); if (a) return SIDES[a[1]] ? fr(f("divide", +a[2], SIDES[a[1]])) : "?";
    const b = /^All the sides of the (?:regular )?(\w+) in the picture are equal, and one side is (\d+) cm\. What is its perimeter/.exec(q.prompt); return b && SIDES[b[1]] ? fr(f("multiply", SIDES[b[1]], +b[2])) : "?";
  },
  // two measures in mixed units: change to the small unit, work, change back; the slip works each unit on its own
  aemix: (_p, f, q, miss) => {
    const m = /^(Add|Subtract): (\d+) (\w+) (\d+) (\w+) [+−] (\d+) \3 (\d+) \5\./.exec(q.prompt), size = m ? scale(m[3], m[5]) : NaN; if (!m || Number.isNaN(size)) return "?";
    const op: KidOp = m[1] === "Add" ? "add" : "subtract";
    if (miss("mixedUnitNoCarry")) return tuple([f(op, +m[2], +m[6]), op === "add" ? f("add", +m[4], +m[7]) : Math.abs(f("subtract", Math.max(+m[4], +m[7]), Math.min(+m[4], +m[7])))]);
    const total = f(op, +m[2] * size + +m[4], +m[6] * size + +m[7]); return total < 0 || !whole(total) ? "?" : tuple([Math.floor(total / size), total % size]);
  },
  aedivm: (_p, f, q, miss) => {
    const m = /^Divide (\d+) (\w+) (\d+) (\w+) into (\d+) equal parts\./.exec(q.prompt), size = m ? scale(m[2], m[4]) : NaN; if (!m || Number.isNaN(size)) return "?";
    if (miss("mixedUnitNoCarry")) return tuple([Math.floor(+m[1] / +m[5]), Math.floor(f("divide", +m[3], +m[5]))]);
    const each = f("divide", +m[1] * size + +m[3], +m[5]); return whole(each) ? tuple([Math.floor(each / size), Math.round(each) % size]) : "?";
  },
  // a smaller unit written in a bigger one divides; the slip multiplies
  aeconvd: (_p, f, q, miss) => convertDown(q.prompt, f, miss),
  acdecu: (_p, f, q, miss) => convertDown(q.prompt, f, miss),
  aeconv: (_p, f, q, miss) => { const m = /^(\d+) (\w+) (\d+) (\w+) = how many \4\?/.exec(q.prompt), size = m ? scale(m[2], m[4]) : NaN; return !m || Number.isNaN(size) ? "?" : fr(miss("convertNoScale") ? f("add", +m[1], +m[3]) : f("add", f("multiply", +m[1], size), +m[3])); },
  acmcm: (_p, f, q, miss) => splitUnits(q.prompt, f, miss),
  acmmkm: (_p, f, q, miss) => splitUnits(q.prompt, f, miss),
  aeconvu: (_p, _f, q) => { const m = /^(\d+) (\w+) = how many (\w+) and \2\?/.exec(q.prompt), size = m ? scale(m[3], m[2]) : NaN; return !m || Number.isNaN(size) ? "?" : tuple([Math.floor(+m[1] / size), +m[1] % size]); },
  abkgg: (_p, _f, q) => { const m = /^Write (\d+) g in kilograms and grams\./.exec(q.prompt); return m ? tuple([Math.floor(+m[1] / 1000), +m[1] % 1000]) : "?"; },
  aecf: (_p, f, q) => {
    const a = /^1 (\w+) = (\d+(?:\.\d+)?) cm\. .* is (\d+) \1(?:es|s) across\. How many centimetres/.exec(q.prompt); if (a) return dec(f("multiply", Number(a[2]), +a[3]));
    const b = /1 US dollar is worth ₹(\d+(?:\.\d+)?)\. How many rupees is (\d+) dollars\?/.exec(q.prompt); return b ? dec(f("multiply", Number(b[1]), +b[2])) : "?";
  },
  aeparts: (_p, f, q) => { const m = /^How many \w+ of (\d+) (\w+) together make (\d+) (\w+)\?/.exec(q.prompt), size = m ? scale(m[4], m[2]) : NaN; return !m || Number.isNaN(size) ? "?" : fr(f("divide", f("multiply", +m[3], size), +m[1])); },
  aewcmp: (_p, f, q) => { const m = /box: (\d+) (\w+) (\d+) (\w+) ☐ (\d+) \4\?/.exec(q.prompt), size = m ? scale(m[2], m[4]) : NaN; return !m || Number.isNaN(size) ? "?" : sign(f("add", f("multiply", +m[1], size), +m[3]), +m[5]); },
  acmcmp: (_p, f, q) => {
    const m = /^Which is longer: (\d+) m (\d+) cm or (\d+) cm\?/.exec(q.prompt); if (!m) return "?";
    const a = f("add", f("multiply", +m[1], 100), +m[2]), b = +m[3];
    return choose(q.options, (o) => (a === b ? /same length/.test(o) : o === `${a > b ? `${m[1]} m ${m[2]} cm` : `${m[3]} cm`} is longer`));
  },
  acpaise: (_p, f, q, miss) => {
    const a = /^How many paise are there in ₹(\d+) and (\d+) paise\?/.exec(q.prompt); if (a) return fr(miss("convertNoScale") ? f("add", +a[1], +a[2]) : f("add", f("multiply", +a[1], 100), +a[2]));
    const b = /^How many paise make ₹(\d+)\.(\d\d)\?/.exec(q.prompt); return b ? fr(miss("convertNoScale") ? f("add", +b[1], +b[2]) : f("add", f("multiply", +b[1], 100), +b[2])) : "?";
  },
  acp2r: (_p, f, q, miss) => { const m = new RegExp(`^Change (${NUM}) paise into rupees\\.`).exec(q.prompt); return m ? money(miss("convertWrongWay") ? f("multiply", f("multiply", num(m[1]), 100), 100) : num(m[1])) : "?"; },
  aicvol: (_p, f, q, miss) => { const m = /is (\d+) cm long, (\d+) cm wide and (\d+) cm high\. What is its volume/.exec(q.prompt); return m ? fr(volume(f, [+m[1], +m[2], +m[3]], miss)) : "?"; },
  vol: (_p, f, q, miss) => { const m = /built from 1 cm cubes: (\d+) long, (\d+) wide and (\d+) high\. How many cubes is that\?/.exec(q.prompt); return m ? fr(volume(f, [+m[1], +m[2], +m[3]], miss)) : "?"; },
  aicap: (_p, f, q, miss) => { const m = /is (\d+) cm long, (\d+) cm wide and (\d+) cm deep\. How many litres/.exec(q.prompt); return m ? fr(f("divide", volume(f, [+m[1], +m[2], +m[3]], miss), 1000)) : "?"; },
  aitsa: (_p, f, q) => { const m = /is (\d+) cm long, (\d+) cm wide and (\d+) cm high\. Find its total surface area/.exec(q.prompt); if (!m) return "?"; const [l, w, h] = [+m[1], +m[2], +m[3]]; return fr(f("multiply", 2, sum(f, [f("multiply", l, w), f("multiply", w, h), f("multiply", h, l)]))); },
  ailsa: (_p, f, q) => { const m = /is (\d+) m long, (\d+) m wide and (\d+) m high\. Find the total area of its four walls/.exec(q.prompt); return m ? fr(f("multiply", f("multiply", 2, +m[3]), f("add", +m[1], +m[2]))) : "?"; },
  aipack: (_p, f, q) => { const m = /cubes of edge (\d+) cm can be packed into a box (\d+) cm long, (\d+) cm wide and (\d+) cm high/.exec(q.prompt); if (!m) return "?"; const fit = (x: string) => Math.floor(+x / +m[1]); return fr(f("multiply", f("multiply", fit(m[2]), fit(m[3])), fit(m[4]))); },
  // half of base × height; the slip leaves the half out
  aitri: (_p, f, q, miss) => {
    const m = new RegExp(`base of (${NUM}) cm and a height of (${NUM}) cm\\. Find its area`).exec(q.prompt) ?? new RegExp(`meet at the right angle are (${NUM}) cm and (${NUM}) cm\\. Find its area`).exec(q.prompt); if (!m) return "?";
    const product = f("multiply", num(m[1]), num(m[2])); return dec(miss("halfForgotten") ? product : f("divide", product, 2));
  },
  aitrih: (_p, f, q, miss) => { const m = new RegExp(`^A triangle has an area of (${NUM}) cm² and a (?:base|height) of (${NUM}) cm\\.`).exec(q.prompt); return m ? dec(f("divide", miss("halfForgotten") ? num(m[1]) : f("multiply", 2, num(m[1])), num(m[2]))) : "?"; },
  aipara: (_p, f, q, miss) => {
    const a = new RegExp(`base of (${NUM}) cm, slanting sides of (${NUM}) cm and a height of (${NUM}) cm\\. Find its area`).exec(q.prompt); if (a) return dec(f("multiply", num(a[1]), num(miss("slantForHeight") ? a[2] : a[3])));
    const around = new RegExp(`base of (${NUM}) cm, slanting sides of (${NUM}) cm and a height of (${NUM}) cm\\. Find its perimeter`).exec(q.prompt); if (around) return dec(f("multiply", 2, f("add", num(around[1]), num(around[2]))));
    const b = new RegExp(`^A parallelogram has an area of (${NUM}) cm² and a (?:base|height) of (${NUM}) cm\\.`).exec(q.prompt); return b ? dec(f("divide", num(b[1]), num(b[2]))) : "?";
  },
  airhomb: (_p, f, q, miss) => {
    const a = new RegExp(`^The diagonals of a rhombus are (${NUM}) cm and (${NUM}) cm long\\. Find its area`).exec(q.prompt); if (a) { const p = f("multiply", num(a[1]), num(a[2])); return dec(miss("halfForgotten") ? p : f("divide", p, 2)); }
    const b = new RegExp(`^A rhombus has an area of (${NUM}) cm²\\. One diagonal is (${NUM}) cm long\\.`).exec(q.prompt); return b ? dec(f("divide", miss("halfForgotten") ? num(b[1]) : f("multiply", 2, num(b[1])), num(b[2]))) : "?";
  },
  aitrap: (_p, f, q, miss) => { const m = new RegExp(`parallel sides of (${NUM}) cm and (${NUM}) cm, and the distance between them is (${NUM}) cm\\. Find its area`).exec(q.prompt); if (!m) return "?"; const p = f("multiply", f("add", num(m[1]), num(m[2])), num(m[3])); return dec(miss("halfForgotten") ? p : f("divide", p, 2)); },
  aisplit: (_p, f, q, miss) => {
    const half = (x: number) => (miss("halfForgotten") ? x : f("divide", x, 2));
    const a = new RegExp(`trapezium has an area of (${NUM}) m²\\. Its parallel sides are (${NUM}) m and (${NUM}) m\\. How far apart`).exec(q.prompt);
    if (a) return dec(f("divide", miss("halfForgotten") ? num(a[1]) : f("multiply", 2, num(a[1])), f("add", num(a[2]), num(a[3]))));
    const b = new RegExp(`AC = (${NUM}) m, and the perpendicular distances from B and from D to AC are (${NUM}) m and (${NUM}) m`).exec(q.prompt);
    if (b) return dec(half(f("multiply", num(b[1]), f("add", num(b[2]), num(b[3])))));
    const d = new RegExp(`trapezium with parallel sides (${NUM}) m and (${NUM}) m, which are (${NUM}) m apart\\. Levelling the field costs ₹(${NUM}) per m²\\. What is the total cost`).exec(q.prompt);
    if (d) return dec(f("multiply", half(f("multiply", f("add", num(d[1]), num(d[2])), num(d[3]))), num(d[4])));
    const c = new RegExp(`rectangle (${NUM}) m wide and (${NUM}) m high with a triangle on top, (${NUM}) m high, standing on the whole width\\. Find the area`).exec(q.prompt);
    return c ? dec(f("add", f("multiply", num(c[1]), num(c[2])), half(f("multiply", num(c[1]), num(c[3]))))) : "?";
  },
  // a path all round, inside: the whole rectangle less the part left in the middle (the path width comes off both ends)
  aipath: (_p, f, q, miss) => {
    const m = /is (\d+) m long and (\d+) m wide\. A path (\d+) m wide runs all round (?:it, just (inside) its edge|its (outside))\. Find the area of the path/.exec(q.prompt); if (!m) return "?";
    const off = miss("pathOneSide") ? +m[3] : f("multiply", 2, +m[3]), whole_ = f("multiply", +m[1], +m[2]);
    return m[4] ? fr(f("subtract", whole_, f("multiply", f("subtract", +m[1], off), f("subtract", +m[2], off)))) : fr(f("subtract", f("multiply", f("add", +m[1], off), f("add", +m[2], off)), whole_));
  },
  // one turn is the circumference, π × diameter
  aiwheel: (_p, f, q, miss) => {
    const turn = (d: number) => f("divide", f("multiply", 22, miss("diameterAsRadius") ? f("multiply", 2, d) : d), 7);
    const a = /diameter of (\d+) cm\. How far does it roll in (\d+) full turns, in metres\? \(Take π = 22\/7\.\)/.exec(q.prompt); if (a) return dec(f("divide", f("multiply", turn(+a[1]), +a[2]), 100));
    const b = /diameter of (\d+) cm\. How many full turns does it make in rolling (\d+(?:\.\d+)?) m\? \(Take π = 22\/7\.\)/.exec(q.prompt); return b ? dec(f("divide", f("multiply", Number(b[2]), 100), turn(+b[1]))) : "?";
  },
  airing: (_p, f, q) => { const m = /radius of (\d+) m\. A path (\d+) m wide runs all the way round its outside\. Taking π = 3\.14, find the area of the path/.exec(q.prompt); if (!m) return "?"; const R = f("add", +m[1], +m[2]); return dec(f("multiply", 3.14, f("subtract", f("multiply", R, R), f("multiply", +m[1], +m[1])))); },
  adday: (_p, f, q) => {
    const m = /^How many (\w+) are there in (\d+) (\w+?)s?(?: (\d+) (\w+?)s?)?\?/.exec(q.prompt), size = m ? IN[`${m[1]}>${m[3]}`] : undefined; if (!m || !size) return "?";
    if (m[4] && `${m[5]}s` !== m[1]) return "?";
    return fr(m[4] ? f("add", f("multiply", +m[2], size), +m[4]) : f("multiply", +m[2], size));
  },
  // sixty of the small unit make one of the big unit; the slip takes a hundred
  addur: (_p, f, q, miss) => {
    const size = miss("hourIsHundred") ? 100 : 60;
    const a = /^Write (\d+) (seconds|minutes) in (?:minutes and seconds|hours and minutes)\./.exec(q.prompt); if (a) return tuple([Math.floor(+a[1] / size), +a[1] % size]);
    const b = [...q.prompt.matchAll(/(\d+) (min|h) (\d+) (s|min)\b/g)]; if (b.length !== 2 || b[0][2] !== b[1][2] || !/total time|whole journey/.test(q.prompt)) return "?";
    const small = f("add", +b[0][3], +b[1][3]), big = f("add", +b[0][1], +b[1][1]); return tuple([f("add", big, Math.floor(small / size)), small % size]);
  },
  adrace: (_p, _f, q) => {
    const m = /Who was the (slowest|fastest)\?/.exec(q.prompt); if (!m) return "?";
    const runs = [...q.prompt.matchAll(/(\w+) took (?:(\d+) min )?(\d+) s/g)].map((r) => ({ name: r[1], t: (r[2] ? +r[2] * 60 : 0) + +r[3] })); if (runs.length < 2) return "?";
    const pick = runs.reduce((a, b) => ((m[1] === "slowest" ? b.t > a.t : b.t < a.t) ? b : a)); return choose(q.options, (o) => o === pick.name);
  },
  aeel24: (_p, f, q, miss) => {
    const m = /^How much time passes from (\d+):(\d\d) to (\d+):(\d\d) on the same day\?/.exec(q.prompt); if (!m) return "?";
    if (miss("hourIsHundred")) { const d = f("subtract", +m[3] * 100 + +m[4], +m[1] * 100 + +m[2]); return tuple([Math.floor(d / 100), d % 100]); }
    const d = f("subtract", +m[3] * 60 + +m[4], +m[1] * 60 + +m[2]); return d < 0 ? "?" : tuple([Math.floor(d / 60), d % 60]);
  },
  acelhm: (_p, f, q) => {
    const m = /starts at (\d+):(\d\d) (a\.m\.|p\.m\.) and lasts (?:(\d+) hours? )?(?:(\d+) minutes)?\. At what time does it end\?/.exec(q.prompt); if (!m || (!m[4] && !m[5])) return "?";
    const end = f("add", +m[1] * 60 + +m[2], (m[4] ? +m[4] * 60 : 0) + (m[5] ? +m[5] : 0)), h = Math.floor(end / 60) % 12; return tuple([h === 0 ? 12 : h, end % 60]);
  },
  aet24: (_p, _f, q, miss) => { const m = /^Write (\d+):(\d\d) (a\.m\.|p\.m\.) in 24-hour time\./.exec(q.prompt); if (!m) return "?"; const t = clock12(+m[1], +m[2], m[3], miss); return tuple([Math.floor(t / 60), t % 60]); },
  ab24h: (_p, _f, q, miss) => twelveAndTwentyFour(q.prompt, q.options, miss),
  aeampm: (_p, _f, q, miss) => twelveAndTwentyFour(q.prompt, q.options, miss),
  agspd: (_p, f, q) => { const m = /(?:walks|travels|cycles|runs|rides) (\d+) (?:metres|km) in (\d+) (?:minutes|hours), .*How many (?:metres|km) does \w+ (?:walk|travel|cycle|run|ride) in 1 (?:minute|hour)\?/.exec(q.prompt); return m ? fr(f("divide", +m[1], +m[2])) : "?"; },
  aacalmo: (_p, f, q) => {
    const m = /^Today is (\d+) (\w+)\. \w+'s birthday is on (\d+) (\w+)\. How many days from today until the birthday\?/.exec(q.prompt); if (!m) return "?";
    if (m[2] === m[4]) return fr(f("subtract", +m[3], +m[1]));
    const months = Object.keys(MONTH_DAYS), next = m[2] === "December" ? "January" : months[months.indexOf(m[2]) + 1];
    return MONTH_DAYS[m[2]] && (next === m[4] || (m[2] === "January" && m[4] === "February")) ? fr(f("add", f("subtract", MONTH_DAYS[m[2]], +m[1]), +m[3])) : "?";
  },
  abchange: (_p, f, q) => { const m = /costs ₹(\d+)\. You pay with the ₹(\d+) (?:note|coin) in the picture\. How much change/.exec(q.prompt); return m ? fr(f("subtract", +m[2], +m[1])) : "?"; },
  abenough: (_p, f, q) => {
    const m = /has ₹(\d+) and wants to buy .* for ₹(\d+) and .* for ₹(\d+)\. Is the money enough\?/.exec(q.prompt); if (!m) return "?";
    const cost = f("add", +m[2], +m[3]); return choose(q.options, (o) => o === (cost === +m[1] ? "It is exactly enough" : cost < +m[1] ? "It is more than enough" : "It is not enough"));
  },

  // ── geometry ──
  aetrans: (_p, f, q, miss) => slide(/^The point P is at (\(−?\d+, −?\d+\))\. Slide it (.+?)\. Where is it now\?/.exec(q.prompt), f, miss),
  ahmove: (_p, f, q, miss) => slide(/^Start at the point (\(−?\d+, −?\d+\))\. Move (.+?)\. Which point do you reach\?/.exec(q.prompt), f, miss),
  // the image is as far on the other side of the mirror line; the slip changes the other coordinate
  aerefl: (_p, f, q, miss) => {
    const m = /point P is at (\(−?\d+, −?\d+\)) and the mirror line is ([xy]) = (−?\d+)\. Reflect P/.exec(q.prompt), p = m && point(m[1]); if (!m || !p) return "?";
    const k = num(m[3]), flipY = (m[2] === "y") !== miss("reflectSwap"), image = (v: number) => f("subtract", f("multiply", 2, k), v);
    return tuple(flipY ? [p[0], image(p[1])] : [image(p[0]), p[1]]);
  },
  aisolid: (_p, f, q, miss) => solid(q.prompt, f, miss),
  aipolyc: (_p, f, q, miss) => solid(q.prompt, f, miss),
  // faces + vertices = edges + 2; the slip leaves out the 2
  aieuler: (_p, f, q, miss) => {
    const get = (name: string) => { const m = new RegExp(`(\\d+) ${name}`).exec(q.prompt); return m ? +m[1] : null; }, F = get("faces"), V = get("vertices"), E = get("edges"), two = miss("eulerNoTwo") ? 0 : 2;
    if (!/Using Euler's formula/.test(q.prompt) || [F, V, E].filter((x) => x === null).length !== 1) return "?";
    return fr(E === null ? f("subtract", f("add", F!, V!), two) : f("add", f("subtract", E, F ?? V!), two));
  },
  afcross: (_p, f, q, miss) => {
    const rest = /One of the angles is (\d+)°\. What do the other three angles add up to/.exec(q.prompt); if (rest) return fr(f("subtract", 360, +rest[1]));
    const m = /One of the angles is (\d+)°\. What is (?:an|the) angle (next to it|opposite)/.exec(q.prompt); if (!m) return "?";
    return (m[2] === "next to it") !== miss("verticalSupplement") ? fr(f("subtract", 180, +m[1])) : m[1];
  },
  afpair: (_p, f, q, miss) => { const m = /^Two angles are (supplementary|complementary)\. One of them is (\d+)°\./.exec(q.prompt); return m ? fr(f("subtract", (m[1] === "supplementary") !== miss("suppCompSwap") ? 180 : 90, +m[2])) : "?"; },
  // congruent triangles are named with matching vertices in the same order; the slip matches them alphabetically
  ahcong: (_p, _f, q, miss) => {
    const m = /Triangle ([A-Z]{3}) ≅ triangle ([A-Z]{3})\. What is (?:the length of ([A-Z]{2})|∠([A-Z]))/.exec(q.prompt); if (!m) return "?";
    const second = miss("congruenceByName") ? [...m[2]].sort().join("") : m[2], back = (c: string) => m[1][second.indexOf(c)];
    if (m[3]) { const a = back(m[3][0]), b = back(m[3][1]); const s = new RegExp(`(?:${a}${b}|${b}${a}) = (\\d+) cm`).exec(q.prompt); return s ? s[1] : "?"; }
    const s = new RegExp(`∠${back(m[4])} = (\\d+)°`).exec(q.prompt); return s ? s[1] : "?";
  },
  // alternate and corresponding angles are equal; co-interior angles add up to 180°. The slip swaps the two rules
  ahparx: (_p, f, q, miss) => {
    const m = /A pair of (alternate interior|alternate exterior|corresponding|co-interior) angles measure \((.+?)\)° and \((.+?)\)°\. What is x\?/.exec(q.prompt), a = m && linear(m[2]), b = m && linear(m[3]); if (!m || !a || !b) return "?";
    const equal = (m[1] !== "co-interior") !== miss("coInteriorEqual");
    return equal ? (a.a === b.a ? "?" : fr(f("divide", f("subtract", b.b, a.b), f("subtract", a.a, b.a)))) : fr(f("divide", f("subtract", f("subtract", 180, a.b), b.b), f("add", a.a, b.a)));
  },
  ahpar: (_p, f, q, miss) => {
    const m = /One of the angles .* is (\d+)°\. What is the size of its (corresponding|alternate|alternate interior|co-interior|vertically opposite) angle/.exec(q.prompt); if (!m) return "?";
    if (m[2] === "vertically opposite") return m[1];
    return (m[2] !== "co-interior") !== miss("coInteriorEqual") ? m[1] : fr(f("subtract", 180, +m[1]));
  },
  // the bisectors halve ∠B and ∠C, so ∠BIC = 180° − (∠B + ∠C) ÷ 2 = 90° + ∠A ÷ 2
  awinc: (_p, f, q, miss) => {
    const whole_ = miss("incentreNoHalf"), half = (x: number) => (whole_ ? x : f("divide", x, 2));
    const bc = /∠B = (\d+)° and ∠C = (\d+)°\. The bisectors .* Find ∠BIC/.exec(q.prompt); if (bc) return fr(f("subtract", 180, half(f("add", +bc[1], +bc[2]))));
    const a = /∠A = (\d+)°\. The bisectors .* Find ∠BIC/.exec(q.prompt); if (a) return fr(f("add", 90, half(+a[1])));
    const back = /∠BIC = (\d+)°\. Find ∠A/.exec(q.prompt); return back ? fr(whole_ ? f("subtract", +back[1], 90) : f("multiply", 2, f("subtract", +back[1], 90))) : "?";
  },
  ahtri: (_p, f, q, miss) => { const m = /^Two angles of a triangle are (\d+)° and (\d+)°/.exec(q.prompt); return m && /third angle/.test(q.prompt) ? fr(f("subtract", f("subtract", miss("triangleSum360") ? 360 : 180, +m[1]), +m[2])) : "?"; },
  // an exterior angle is the sum of the two interior opposite angles
  ahext: (_p, f, q, miss) => {
    const wrong = miss("exteriorSupplement");
    const a = /The two interior angles opposite the exterior angle are (\d+)° and (\d+)°\. What is the exterior angle/.exec(q.prompt); if (a) { const s = f("add", +a[1], +a[2]); return fr(wrong ? f("subtract", 180, s) : s); }
    const b = /The exterior angle is (\d+)° and one of the two interior opposite angles is (\d+)°\. What is the other/.exec(q.prompt); return b ? fr(wrong ? f("subtract", f("subtract", 180, +b[1]), +b[2]) : f("subtract", +b[1], +b[2])) : "?";
  },
  aecirc: (_p, f, q, miss) => {
    const m = /^A circle has a (radius|diameter) of (\d+) cm\. How long is its (diameter|radius)/.exec(q.prompt); if (!m || m[1] === m[3]) return "?";
    return dec(f((m[1] === "radius") !== miss("radiusDiameterSwap") ? "multiply" : "divide", +m[2], 2));
  },
  aiquad: (_p, f, q) => { const m = /^In quadrilateral [A-Z]{4}, ∠[A-Z] = (\d+)°, ∠[A-Z] = (\d+)° and ∠[A-Z] = (\d+)°\. Find ∠[A-Z]/.exec(q.prompt); return m ? fr(f("subtract", 360, sum(f, [+m[1], +m[2], +m[3]]))) : "?"; },
  // a shape with n matching positions in a full turn looks the same every 360° ÷ n
  afrot: (_p, f, q) => {
    const m = /(?:wheel with (\d+) identical spokes|regular (\w+)) .* At what angle, in degrees, does it look the same for the (\d+)(?:st|nd|rd|th) time\?/.exec(q.prompt), n = m ? (m[1] ? +m[1] : SIDES[m[2]]) : 0;
    if (m) return n ? fr(f("multiply", +m[3], f("divide", 360, n))) : "?";
    const shape = /^(?:A wheel with (\d+) identical spokes|A (?:regular (\w+)|(square))\b.*?) is turned about its centre\. What is the smallest angle/.exec(q.prompt), k = shape ? (shape[1] ? +shape[1] : SIDES[shape[2] ?? shape[3]]) : 0;
    if (shape) return k ? fr(f("divide", 360, k)) : "?";
    const order = /^What is the order of rotational symmetry of a (?:regular (\w+)|(square))\b/.exec(q.prompt), sides = order ? SIDES[order[1] ?? order[2]] : 0;
    return sides ? String(sides) : "?";
  },

  // ── data handling ──
  mean4: (_p, f, q, miss) => { const m = /^What is the mean of ([\d, ]+) and (\d+)\?/.exec(q.prompt); if (!m) return "?"; const xs = [...nums(m[1]), +m[2]], total = sum(f, xs); return fr(miss("meanNoDivide") ? total : f("divide", total, xs.length)); },
  // the total is the mean times how many; the missing number is the total less the others
  avmiss: (_p, f, q, miss) => {
    const m = /^The mean of (\w+) numbers is (\d+)\. \w+ of them are ([\d, ]+)\./.exec(q.prompt), n = m ? COUNT[m[1]] : 0; if (!m || !n) return "?";
    const xs = nums(m[3]); if (xs.length !== n - 1) return "?";
    const last = miss("meanMissingIsMean") ? +m[2] : f("subtract", f("multiply", +m[2], n), sum(f, xs));
    if (/What is the (?:fifth|sixth|fourth|last|other|missing) number\?/.test(q.prompt)) return fr(last);
    return /What is the deviation of the \w+ number from the mean\?/.test(q.prompt) ? fr(f("subtract", last, +m[2])) : "?";
  },
  akmed: (_p, f, q, miss) => {
    const m = /^Find the median of these numbers: ([\d, ]+)\./.exec(q.prompt); if (!m) return "?";
    const xs = miss("medianUnsorted") ? nums(m[1]) : nums(m[1]).sort((a, b) => a - b), k = xs.length;
    return dec(k % 2 ? xs[(k - 1) / 2] : f("divide", f("add", xs[k / 2 - 1], xs[k / 2]), 2));
  },
  akmode: (_p, _f, q, miss) => {
    const m = /: ([\d, ]+)\. What is the mode\?/.exec(q.prompt); if (!m) return "?";
    const xs = nums(m[1]); if (miss("modeIsLargest")) return String(Math.max(...xs));
    const count = (v: number) => xs.filter((x) => x === v).length, best = Math.max(...xs.map(count)), modes = [...new Set(xs.filter((x) => count(x) === best))];
    return modes.length === 1 ? String(modes[0]) : "?";
  },
  anfreq: (_p, _f, q, miss) => classFrequency(q.prompt, miss),
  akhtab: (_p, _f, q, miss) => classFrequency(q.prompt, miss),
  ahquad: (_p, _f, q, miss) => {
    const m = /^In which quadrant does the point (\(−?\d+, −?\d+\)) lie\?/.exec(q.prompt), p = m && point(m[1]); if (!p || p[0] === 0 || p[1] === 0) return "?";
    const n = p[0] > 0 ? (p[1] > 0 ? 1 : 4) : p[1] > 0 ? 2 : 3; return String(miss("quadrantClockwise") ? ({ 1: 1, 2: 4, 3: 3, 4: 2 } as Record<number, number>)[n] : n);
  },
  // a sector's angle is its share of 360°; the slip uses 100
  afpieang: (_p, f, q, miss) => {
    const turn = miss("piePercent") ? 100 : 360;
    const a = /of (\d+) students\. The \w+ sector makes an angle of (\d+)° at the centre\. How many students/.exec(q.prompt); if (a) return dec(f("divide", f("multiply", +a[1], +a[2]), turn));
    const b = /^In a class of (\d+) students, (\d+) chose .* what angle \(in degrees\)/.exec(q.prompt); return b ? dec(f("divide", f("multiply", +b[2], turn), +b[1])) : "?";
  },
  almid: (_p, f, q, miss) => {
    const a = /^Find the midpoint of the segment joining A(\(−?\d+, −?\d+\)) and B(\(−?\d+, −?\d+\))\./.exec(q.prompt), p = a && point(a[1]), r = a && point(a[2]);
    if (p && r) return tuple([0, 1].map((i) => fr(f("divide", miss("midpointDifference") ? f("subtract", r[i], p[i]) : f("add", p[i], r[i]), 2))));
    const b = /^M(\(−?\d+, −?\d+\)) is the midpoint of the segment AB, and A is (\(−?\d+, −?\d+\))\. Find B\./.exec(q.prompt), mid = b && point(b[1]), from = b && point(b[2]);
    return mid && from ? tuple([0, 1].map((i) => fr(f("subtract", f("multiply", 2, mid[i]), from[i])))) : "?";
  },
  // mode = 3 × median − 2 × mean
  anempir: (_p, f, q) => {
    const get = (name: string) => { const m = new RegExp(`the ${name} is (\\d+(?:\\.\\d+)?)`).exec(q.prompt); return m ? Number(m[1]) : null; }, mean = get("mean"), median = get("median"), mode = get("mode");
    const want = /estimate the (mean|median|mode)\./.exec(q.prompt); if (!want || !/empirical relation/.test(q.prompt)) return "?";
    if (want[1] === "median" && mean !== null && mode !== null) return dec(f("divide", f("add", mode, f("multiply", 2, mean)), 3));
    if (want[1] === "mean" && median !== null && mode !== null) return dec(f("divide", f("subtract", f("multiply", 3, median), mode), 2));
    return want[1] === "mode" && mean !== null && median !== null ? dec(f("subtract", f("multiply", 3, median), f("multiply", 2, mean))) : "?";
  },
};

function fractionOf(f: Arith, n: number, d: number, of: number, miss: Mistake): string {
  const part = f("divide", of, d); return fr(miss("fractionOfDivideOnly") || n === 1 ? part : f("multiply", part, n));
}
function timesFraction(f: Arith, k: number, n: number, d: number, miss: Mistake): string {
  return miss("wholeTimesBoth") ? `${f("multiply", k, n)}/${f("multiply", k, d)}` : fr(f("multiply", k, n / d));
}
/** fractions are compared by their size; the slip takes the bigger denominator as the bigger fraction (then the bigger numerator) */
const fractionKey = (n: number, d: number, miss: Mistake) => (miss("biggerDenominatorBigger") ? d * 1000 + n : n / d);
function compareFractions(prompt: string, miss: Mistake): string {
  const m = new RegExp(`^Which fraction is (smaller|greater|larger|bigger): ${FRAC}(?: \\([a-z -]+\\))? or ${FRAC}(?: \\([a-z -]+\\))?\\? Write that fraction\\.`).exec(prompt); if (!m) return "?";
  const a = fractionKey(+m[2], +m[3], miss), b = fractionKey(+m[4], +m[5], miss); if (a === b) return "?";
  return (m[1] === "smaller") === a < b ? `${m[2]}/${m[3]}` : `${m[4]}/${m[5]}`;
}
function orderFractions(prompt: string, miss: Mistake): string {
  const m = /^Write these fractions in order from the (smallest to the largest|largest to the smallest): ([\d\/, ]+)\./.exec(prompt); if (!m) return "?";
  const xs = [...m[2].matchAll(new RegExp(FRAC, "g"))].map((x) => ({ text: x[0], key: fractionKey(+x[1], +x[2], miss) })).sort((a, b) => a.key - b.key);
  return xs.length < 2 ? "?" : tuple((m[1].startsWith("largest") ? xs.reverse() : xs).map((x) => x.text));
}
function divideFractions(prompt: string, f: Arith, miss: Mistake): string {
  const m = new RegExp(`^(${RAT}) ÷ (${RAT}) = \\?`).exec(prompt); return m ? fr(f(miss("fracDivNoFlip") ? "multiply" : "divide", val(m[1]), val(m[2]))) : "?";
}
function moneySum(prompt: string, f: Arith): string {
  const m = /^₹(\d+\.\d\d) ([+−]) ₹(\d+\.\d\d) = \?/.exec(prompt); return m ? money(f(OP[m[2]], Math.round(Number(m[1]) * 100), Math.round(Number(m[3]) * 100))) : "?";
}
function convertDown(prompt: string, f: Arith, miss: Mistake): string {
  if (/= how many \w+\?/.test(prompt)) return splitUnits(prompt, f, miss);
  const m = new RegExp(`^Write (${NUM}) (\\w+) in (\\w+),? ?\\(?as a decimal\\)?\\.`).exec(prompt), size = m ? scale(m[3], m[2]) : NaN; if (!m || Number.isNaN(size)) return "?";
  return dec(f(miss("convertWrongWay") ? "multiply" : "divide", num(m[1]), size));
}
function splitUnits(prompt: string, f: Arith, miss: Mistake): string {
  const a = new RegExp(`^(${NUM}) (\\w+) = (\\d+) (\\w+) and how many \\2\\?`).exec(prompt), sa = a ? scale(a[4], a[2]) : NaN;
  if (a && !Number.isNaN(sa)) return fr(f("subtract", num(a[1]), f("multiply", +a[3], sa)));
  const one = new RegExp(`^(${NUM}) (\\w+) = how many (\\w+)\\?`).exec(prompt);
  if (one) { const up = scale(one[3], one[2]), down = scale(one[2], one[3]); return !Number.isNaN(up) ? dec(f(miss("convertWrongWay") ? "multiply" : "divide", num(one[1]), up)) : !Number.isNaN(down) ? dec(f("multiply", num(one[1]), down)) : "?"; }
  const b = /^(\d+) (\w+) (\d+) (\w+) = how many (\w+)\?/.exec(prompt), sb = b ? scale(b[2], b[4]) : NaN; if (!b || Number.isNaN(sb) || short(b[5]) !== short(b[4])) return "?";
  return fr(miss("convertNoScale") ? f("add", +b[1], +b[3]) : f("add", f("multiply", +b[1], sb), +b[3]));
}
const volume = (f: Arith, [l, w, h]: number[], miss: Mistake) => (miss("volumeAdd") ? f("add", f("add", l, w), h) : f("multiply", f("multiply", l, w), h));
function twelveAndTwentyFour(prompt: string, options: readonly string[] | undefined, miss: Mistake): string {
  const to24 = /^What is (\d+):(\d\d) (a\.m\.|p\.m\.) in the 24-hour clock\?/.exec(prompt);
  if (to24) { const t = clock12(+to24[1], +to24[2], to24[3], miss); return choose(options, (o) => o === `${pad(Math.floor(t / 60))}:${pad(t % 60)}`); }
  const to12 = /(\d\d):(\d\d) \(24-hour (?:clock|time)\)\./.exec(prompt); if (!to12 || !/12-hour clock/.test(prompt)) return "?";
  const h = +to12[1], hour = h % 12 === 0 ? 12 : h % 12; return choose(options, (o) => o === `${hour}:${to12[2]} ${h < 12 ? "a.m." : "p.m."}`);
}
/** right and up add, left and down take away; the slip moves the other coordinate */
function slide(m: RegExpExecArray | null, f: Arith, miss: Mistake): string {
  const p = m && point(m[1]); if (!m || !p) return "?";
  for (const move of m[2].split(/ and |, then /)) {
    const s = /^(\d+) units? (?:to the )?(left|right|up|down)$/.exec(move.trim()); if (!s) return "?";
    const axis = ((s[2] === "left" || s[2] === "right") !== miss("slideSwapAxes")) ? 0 : 1;
    p[axis] = f(s[2] === "right" || s[2] === "up" ? "add" : "subtract", p[axis], +s[1]);
  }
  return tuple(p.map((v) => String(v)));
}
/** a prism on an n-sided base has n + 2 faces, 2n vertices and 3n edges; a pyramid has n + 1, n + 1 and 2n */
function solid(prompt: string, f: Arith, miss: Mistake): string {
  const one = miss("oneBaseOnly");
  const a = /^How many (faces|vertices|edges) does an? (\w+) (prism|pyramid) have\?/.exec(prompt), n = a ? SIDES[a[2]] : 0;
  if (a) {
    if (!n) return "?";
    if (a[3] === "prism") return fr(a[1] === "faces" ? f("add", n, one ? 1 : 2) : a[1] === "vertices" ? (one ? n : f("multiply", 2, n)) : one ? f("multiply", 2, n) : f("multiply", 3, n));
    return fr(a[1] === "edges" ? (one ? n : f("multiply", 2, n)) : one ? n : f("add", n, 1));
  }
  const net = /^A net is made of (1|2) (\w+?)s? and (\d+) (?:rectangles|triangles)\. When it is folded up into a solid, how many (faces|vertices|edges) does the solid have\?/.exec(prompt);
  if (net) { const sides = SIDES[net[2]]; return sides === +net[3] ? solid(`How many ${net[4]} does a ${net[2]} ${net[1] === "2" ? "prism" : "pyramid"} have?`, f, miss) : "?"; }
  const b = /^A (prism|pyramid) has (\d+) (faces|vertices|edges)\. How many sides does its base have\?/.exec(prompt); if (!b) return "?";
  const k = +b[2];
  if (b[1] === "prism") return fr(b[3] === "faces" ? f("subtract", k, one ? 1 : 2) : b[3] === "vertices" ? (one ? k : f("divide", k, 2)) : f("divide", k, one ? 2 : 3));
  return fr(b[3] === "edges" ? (one ? k : f("divide", k, 2)) : one ? k : f("subtract", k, 1));
}
/** how many values fall in a class that includes its lower limit but not its upper; the slip includes the upper instead */
function classFrequency(prompt: string, miss: Mistake): string {
  const data = /are: ([\d, ]+)\./.exec(prompt), cls = /frequency of the class (\d+)–(\d+)\?/.exec(prompt.trim()); if (!data || !cls || !/includes (?:\d+|its lower limit) but not/.test(prompt)) return "?";
  const lo = +cls[1], hi = +cls[2]; return String(nums(data[1]).filter((x) => (miss("classUpperIncluded") ? x > lo && x <= hi : x >= lo && x < hi)).length);
}
