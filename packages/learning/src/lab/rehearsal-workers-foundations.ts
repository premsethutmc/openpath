/**
 * Independent rehearsal methods for Tamil Nadu Classes 1–9: number foundations, whole-number arithmetic, factors and
 * multiples, proportional reasoning and elementary algebra. Used for Classes 1–9 only; the Class 10 registry and slip list
 * (./rehearsal.ts, ./rehearsal-workers.ts) are untouched.
 *
 * Honesty rules, the same as ./rehearsal-workers.ts: a worker reads only what the learner sees (the prompt and the offered
 * choices) and works it on the learner's own arithmetic `f`. It never reads a question's parameters, answer key, worked
 * steps or predicted misconceptions. A shape it does not recognise is "?" (never guessed). A slip is the learner's own
 * wrong method, written out here; `mistake(id)` says whether this learner has it.
 */
import { workOut, type Arith, type KidOp, type Mistake, type Worker } from "./kid";

type Slip = { id: string; skill: string; accepts: string[]; label: string; example: string; faulty: (op: KidOp, a: number, b: number) => number | null };
const NUMBER = "MATH.number.", ALGEBRA = "MATH.algebra.";
const int = (...xs: number[]) => xs.every(Number.isInteger);
const none = () => null;
const method = (id: string, skill: string, label: string, example: string, accepts: string[] = []): Slip => ({ id, skill, label, example, accepts: [skill, ...accepts], faulty: none });

// ───────────────────────────── slips ─────────────────────────────
/** arithmetic slips: one operation done the learner's wrong way */
const arithmeticSlips: Slip[] = [
  { id: "countOnStart", skill: `${NUMBER}addition`, accepts: [`${NUMBER}addition`], label: "counting on from the starting number itself", example: "8 + 5 = 12 (says 8, 9, 10, 11, 12)",
    faulty: (op, a, b) => (op === "add" && int(a, b) && a >= 2 && b >= 2 && Math.min(a, b) <= 9 && a + b <= 20 ? a + b - 1 : null) },
  { id: "countBackStart", skill: `${NUMBER}subtraction`, accepts: [`${NUMBER}subtraction`], label: "counting back from the starting number itself", example: "11 − 4 = 8 (says 11, 10, 9, 8)",
    faulty: (op, a, b) => (op === "subtract" && int(a, b) && a <= 20 && b >= 2 && b <= 9 && a - b >= 1 ? a - b + 1 : null) },
  { id: "timesZeroKeeps", skill: `${NUMBER}zero`, accepts: [`${NUMBER}zero`], label: "treating multiplying by zero as leaving the number alone", example: "176 × 0 = 176",
    faulty: (op, a, b) => (op === "multiply" && (a === 0) !== (b === 0) ? a + b : null) },
  { id: "negTimesNeg", skill: `${NUMBER}integer-multiply`, accepts: [`${NUMBER}integer-multiply`], label: "keeping the product or quotient of two negative numbers negative", example: "(−12) × (−3) = −36",
    faulty: (op, a, b) => ((op === "multiply" || op === "divide") && a < 0 && b < 0 ? -Math.abs(op === "multiply" ? a * b : a / b) : null) },
  { id: "negMinusPos", skill: `${NUMBER}integer-add`, accepts: [`${NUMBER}integer-add`], label: "subtracting the sizes when a positive number is taken from a negative one", example: "(−28) − 11 = −17",
    faulty: (op, a, b) => (op === "subtract" && a < 0 && b > 0 && Math.abs(a) !== b ? -(Math.abs(a) - b) : null) },
  { id: "quotientZero", skill: `${NUMBER}long-division`, accepts: [`${NUMBER}long-division`], label: "leaving a zero out of a quotient", example: "618 ÷ 6 = 13",
    faulty: (op, a, b) => { if (op !== "divide" || !int(a, b) || a <= 0 || b <= 1 || a % b !== 0) return null; const q = String(a / b), inner = q.slice(1, -1); return inner.includes("0") ? Number(q[0] + inner.replace(/0/g, "") + q.slice(-1)) : null; } },
];
/** method slips: a wrong way of working that a worker below writes out where it applies */
const methodSlips: Slip[] = [
  method("zeroLeads", `${NUMBER}compare-numbers`, "putting zero first when making the smallest number from digits", "the smallest number from 4, 3, 0 is 034"),
  method("orderReversed", `${NUMBER}compare-numbers`, "ordering the wrong way round", "ascending written from the greatest to the smallest", [`${NUMBER}large-numbers`, `${NUMBER}integers`]),
  method("beforeAfterSwap", `${NUMBER}compare-numbers`, "giving the number after when asked for the number before, and the other way round", "the number just before 84 is 85"),
  method("faceValue", `${NUMBER}place-value-tens`, "giving the digit instead of its place value", "the 8 in 87 is worth 8"),
  method("sameOperation", `${ALGEBRA}missing-number`, "doing the operation shown instead of undoing it", "□ + 9 = 28, so □ = 28 + 9"),
  method("equalsMeansAnswer", `${ALGEBRA}equality-inequality`, "writing the result of the other side in the box", "19 − 10 = □ − 2, so □ = 9"),
  method("zeroPlaceholder", `${NUMBER}large-numbers`, "leaving out the zeros that hold empty places", "one lakh one thousand six hundred eighty is 11680"),
  method("evenFirstDigit", `${NUMBER}even-odd`, "judging even or odd from the first digit", "430 is even because 4 is even; 74 is odd because 7 is odd"),
  method("roundDown", `${NUMBER}rounding`, "always rounding down", "4,336 to the nearest ten is 4,330; 4,338 is also 4,330"),
  method("bracketSign", `${NUMBER}operation-properties`, "removing a bracket after a minus without changing the signs inside", "63 − (33 − 18) = 63 − 33 − 18"),
  method("leftToRight", `${NUMBER}order-of-operations`, "working strictly left to right", "6 + 9 ÷ 3 = 15 ÷ 3 = 5"),
  method("lcmIsProduct", `${NUMBER}hcf-lcm`, "taking the product of the numbers as their LCM", "the LCM of 6 and 15 is 90"),
  method("hcfLcmSwap", `${NUMBER}hcf-lcm`, "finding the HCF where the LCM is needed, or the LCM where the HCF is needed", "trains every 20 and 28 minutes next meet after 4 minutes"),
  method("factorsSkipEnds", `${NUMBER}factors-multiples`, "leaving 1 and the number itself out of its factors", "the factors of 12 are 2, 3, 4, 6"),
  method("primeSmallCheck", `${NUMBER}primes`, "calling a number prime once 2, 3 and 5 do not divide it", "91 is prime"),
  method("powerAsProduct", `${NUMBER}exponents`, "reading a power as the base times the index", "19³⁵ is 19 × 35"),
  method("powerOfPowerAdds", `${NUMBER}exponents`, "adding the indices of a power of a power, and multiplying them in a product", "(5³)³ = 5⁶"),
  method("zeroPowerZero", `${NUMBER}exponents`, "taking a zero power as zero", "6⁰ = 0"),
  method("ratioAdditive", `${NUMBER}ratio`, "keeping the difference the same instead of the ratio", "3 : 4 = 15 : 16"),
  method("ratioIgnoresUnits", `${NUMBER}ratio`, "forming a ratio without changing to the same unit", "160 cm to 2 m is 80 : 1"),
  method("percentDivides", `${NUMBER}percentage`, "dividing by the percentage", "35% of 280 is 280 ÷ 35"),
  method("percentAsAmount", `${NUMBER}percentage`, "adding or taking off the percentage as if it were rupees", "₹380 less 80% is ₹300", [`${NUMBER}profit-loss`]),
  method("profitLossDirection", `${NUMBER}profit-loss`, "going back to the cost price in the wrong direction", "sold for ₹105 at a loss of ₹65, so it cost ₹40"),
  method("overheadIgnored", `${NUMBER}profit-loss`, "leaving repair costs out of the cost price", "bought for ₹380, ₹20 repairs, sold for ₹380: no loss"),
  method("simpleForCompound", `${NUMBER}compound-interest`, "taking the same interest every year", "₹40,000 at 2% for 2 years earns 2 × ₹800"),
  method("juxtapose", `${ALGEBRA}variables`, "writing the value beside the coefficient instead of multiplying", "3x at x = 7 is 37"),
  method("sameSide", `${ALGEBRA}linear-intro`, "doing the operation shown instead of undoing it", "x + 11 = 25, so x = 36", [`${ALGEBRA}linear-equations`]),
  method("keepSign", `${ALGEBRA}linear-equations`, "moving a term across the equals sign without changing its sign", "6x + 10 = 34, so 6x = 44", [`${ALGEBRA}linear-rational`, `${ALGEBRA}linear-intro`]),
  method("distributeFirstOnly", `${ALGEBRA}identities-intro`, "multiplying just the first term in a bracket", "3(x + 9) = 3x + 9", [`${ALGEBRA}linear-equations`]),
  method("nthTimesStep", `${ALGEBRA}pattern-rules`, "adding the step once for every position, the first included", "start 24, add 7: the 9th number is 24 + 9 × 7"),
  method("consecutiveDivide", `${ALGEBRA}pattern-rules`, "taking the average as the smallest of consecutive numbers", "five consecutive numbers adding to 170 start at 34"),
  method("rowIsOne", `${ALGEBRA}pattern-rules`, "counting a row down on the hundred grid as one more", "from 3, two rows down is 5"),
  method("expandProductForSum", `${ALGEBRA}identities`, "multiplying the two numbers for the middle term", "(x − 4)(x + 6) has middle term −24x"),
  method("remainderSign", `${ALGEBRA}factor-theorem`, "substituting the number as written in the divisor", "dividing by x − 2, put x = −2"),
  method("strictInclusive", `${ALGEBRA}inequations-intro`, "mixing up < and ≤ at the boundary", "x + 3 < 9 includes x = 6"),
];
export const foundationSlips: Slip[] = [...arithmeticSlips, ...methodSlips];

// ───────────────────────────── reading and writing numbers ─────────────────────────────
const NUM = String.raw`\d+(?:,\d+)*(?:\.\d+)?`;
const num = (s: string) => Number(s.replace(/,/g, "").replace(/−/g, "-"));
/** every unsigned number written in a text, in order ("4,336" is one number; "4, 3, 0" is three) */
const nums = (s: string) => (s.match(new RegExp(NUM, "g")) ?? []).map(num);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;
const whole = (x: number) => Math.abs(x - Math.round(x)) < 1e-9;
/** a whole number, else a fraction in lowest terms, else "?" */
function out(x: number): string {
  if (!Number.isFinite(x)) return "?";
  if (whole(x)) return String(Math.round(x));
  for (let d = 2; d <= 1000; d++) if (whole(x * d)) return `${Math.round(x * d)}/${d}`;
  return "?";
}
const list = (xs: (number | string)[]) => xs.join(", ");
const tuple = (xs: (number | string)[]) => `(${xs.join(", ")})`;
/** the slip's test for a prime: 2, 3 and 5 do not divide it */
const looksPrime = (n: number) => n > 1 && ([2, 3, 5].includes(n) || (n % 2 !== 0 && n % 3 !== 0 && n % 5 !== 0));
/** the first offered choice that passes the learner's test (a learner with a slip stops at the first that looks right) */
const firstChoice = (options: readonly string[] | undefined, test: (o: string) => boolean) => (options ?? []).find(test) ?? "?";
const isPrime = (n: number) => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };
const factorsOf = (n: number) => { const out: number[] = []; for (let d = 1; d <= n; d++) if (n % d === 0) out.push(d); return out; };
const primeFactors = (n: number) => { const out: number[] = []; for (let d = 2; n > 1; d++) while (n % d === 0) { out.push(d); n /= d; } return out; };
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = (s: string) => Number([...s].map((c) => (c === "⁻" ? "-" : SUP.indexOf(c))).join(""));
const SUPS = "⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+";
const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** a number below 100 from its name ("thirty-one", "seventeen"); NaN when it is not one */
function below100(words: string): number {
  const w = words.trim().toLowerCase().split(/[\s-]+/).filter(Boolean);
  if (w.length === 1) return ONES.includes(w[0]) ? ONES.indexOf(w[0]) : TENS.includes(w[0]) ? TENS.indexOf(w[0]) * 10 : NaN;
  if (w.length === 2 && TENS.includes(w[0]) && ONES.indexOf(w[1]) >= 1 && ONES.indexOf(w[1]) <= 9) return TENS.indexOf(w[0]) * 10 + ONES.indexOf(w[1]);
  return NaN;
}
/** percent of an amount on the learner's arithmetic: amount × rate ÷ 100 */
const percentOf = (f: Arith, rate: number, amount: number) => f("divide", f("multiply", amount, rate), 100);
/** pick the offered choice that satisfies a test; "?" unless exactly one does */
const choose = (options: readonly string[] | undefined, test: (o: string) => boolean) => { const hit = (options ?? []).filter(test); return hit.length === 1 ? hit[0] : "?"; };
const sign = (a: number, b: number) => (a < b ? "<" : a > b ? ">" : "=");
/** a polynomial in x as coefficients by degree: "3x³ + 2x² − 5x − 4" → {3: 3, 2: 2, 1: −5, 0: −4}; k marks an unknown coefficient */
function poly(src: string): { c: Record<number, number>; k: number | null } | null {
  const c: Record<number, number> = {}; let k: number | null = null;
  for (const t of src.replace(/−/g, "-").replace(/\s+/g, "").match(/[+-]?[^+-]+/g) ?? []) {
    const m = /^([+-]?)(\d*|k)(?:(x)([²³⁴⁵]?))?$/.exec(t); if (!m) return null;
    const degree = !m[3] ? 0 : m[4] ? SUP.indexOf(m[4]) : 1;
    if (m[2] === "k") { if (k !== null || m[1] === "-") return null; k = degree; continue; }
    if (m[2] === "" && !m[3]) return null;
    c[degree] = (c[degree] ?? 0) + (m[1] === "-" ? -1 : 1) * (m[2] === "" ? 1 : Number(m[2]));
  }
  return { c, k };
}
/** a polynomial worked at a value, term by term from the highest power, on the learner's arithmetic */
function valueAt(c: Record<number, number>, x: number, f: Arith): number {
  let total: number | null = null;
  for (const d of Object.keys(c).map(Number).sort((a, b) => b - a)) {
    let p = 1; for (let i = 0; i < d; i++) p = i === 0 ? x : f("multiply", p, x);
    const term = d === 0 ? c[d] : c[d] === 1 ? p : f("multiply", c[d], p);
    total = total === null ? term : term < 0 ? f("subtract", total, -term) : f("add", total, term);
  }
  return total ?? NaN;
}
/** a·x + b written as "6x + 10", "−4x + 19", "x − 4", "2x" */
function linear(src: string): { a: number; b: number } | null {
  const m = /^\s*([−-]?)(\d*)x(?:\s*([+−-])\s*(\d+))?\s*$/.exec(src); if (!m) return null;
  return { a: (m[1] ? -1 : 1) * (m[2] === "" ? 1 : Number(m[2])), b: m[4] ? (m[3] === "+" ? 1 : -1) * Number(m[4]) : 0 };
}
const signed = (s: string) => num(s.replace(/\s+/g, ""));
/** a list in ascending order, or descending when asked; the wrong way round with the ordering slip */
const ordered = (xs: number[], descending: boolean, miss: Mistake) => { const up = [...xs].sort((a, b) => a - b); return descending !== miss("orderReversed") ? up.reverse() : up; };
/** the next number after a run with a steady step, on the learner's arithmetic */
const stepOn = (f: Arith, prev: number, last: number) => (last >= prev ? f("add", last, f("subtract", last, prev)) : f("subtract", last, f("subtract", prev, last)));
const ORDINAL = ["first", "second", "third", "fourth", "fifth", "sixth"];
const COUNT: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };

export const foundationWorkers: Record<string, Worker> = {
  // ── number foundations ──
  // two groups put together: the number sentence a + b = (the learner's sum)
  aasenadd: (_p, f, q) => { const xs = nums(q.prompt), [a, b] = xs; return xs.length !== 2 || !/ more .*Which number sentence shows how many there are now\?/.test(q.prompt) ? "?" : `${a} + ${b} = ${out(f("add", a, b))}`; },
  // some taken away: the number sentence a − b = (the learner's difference)
  aasensub: (_p, f, q) => { const xs = nums(q.prompt), [a, b] = xs; return xs.length !== 2 || !/Which number sentence shows how many .* (?:left|still [^?]*)\?/.test(q.prompt) ? "?" : `${a} − ${b} = ${out(f("subtract", a, b))}`; },
  // a + ? = total: total − a
  aabond: (_p, f, q) => { const m = /\((\d+) \+ \? = (\d+)\)/.exec(q.prompt); return m ? out(f("subtract", +m[2], +m[1])) : "?"; },
  aastadd: (_p, f, q) => { const xs = nums(q.prompt); return xs.length === 2 && /altogether|in all|in total|more \w+ get on and nobody gets off/.test(q.prompt) ? out(f("add", xs[0], xs[1])) : "?"; },
  aastsub: (_p, f, q) => { const xs = nums(q.prompt); return xs.length === 2 && /left|still/.test(q.prompt) ? out(f("subtract", xs[0], xs[1])) : "?"; },
  aacmp: (_p, _f, q) => { const m = /Which number is (more|less): (\d+) or (\d+)\?/.exec(q.prompt); return m ? String(m[1] === "more" ? Math.max(+m[2], +m[3]) : Math.min(+m[2], +m[3])) : "?"; },
  aanext: (_p, f, q, mistake) => {
    const m = /just (before|after) (\d+)/.exec(q.prompt); if (m) return out(f((m[1] === "before") !== mistake("beforeAfterSwap") ? "subtract" : "add", +m[2], 1));
    const b = /between (\d+) and (\d+)/.exec(q.prompt); return b && +b[2] - +b[1] === 2 ? out(f("add", +b[1], 1)) : "?";
  },
  // the smallest number puts the smallest non-zero digit first; the greatest puts the digits from the largest down
  aadigmax: (_p, _f, q, miss) => {
    const m = /digits ([\d, ]+) exactly once to make the (smallest|greatest) (\d)-digit number/.exec(q.prompt); if (!m) return "?";
    const ds = nums(m[1]).sort((a, b) => a - b); if (ds.length !== +m[3]) return "?";
    if (m[2] === "greatest") return ds.reverse().join("");
    if (ds[0] !== 0 || miss("zeroLeads")) return ds.join("");
    const i = ds.findIndex((d) => d > 0); return i < 0 ? "?" : [ds[i], ...ds.slice(0, i), ...ds.slice(i + 1)].join("");
  },
  aaordx: (_p, _f, q, miss) => { const m = /in (ascending|descending) order \([^)]*\): ([\d, ]+)\./.exec(q.prompt); return m ? list(ordered(nums(m[2]), m[1] === "descending", miss)) : "?"; },
  aaordn: (_p, _f, q, miss) => { const m = /from the (smallest to the biggest|biggest to the smallest): ([\d, ]+)\./.exec(q.prompt); return m ? list(ordered(nums(m[2]), m[1].startsWith("biggest"), miss)) : "?"; },
  aasign: (_p, _f, q) => { const m = new RegExp(`(${NUM}) ☐ (${NUM})\\?`).exec(q.prompt); return m ? sign(num(m[1]), num(m[2])) : "?"; },
  aedesc: (_p, _f, q, miss) => {
    const m = /in (ascending|descending) order \([^)]*\): ([\d, ]+)\. Which number is (\w+)\?/.exec(q.prompt); if (!m || !ORDINAL.includes(m[3])) return "?";
    return String(ordered(nums(m[2]), m[1] === "descending", miss)[ORDINAL.indexOf(m[3])] ?? "?");
  },
  aecmp: (_p, _f, q, miss) => { const m = /in (ascending|descending) order \([^)]*\): ([\d,; ]+)\. Write the list/.exec(q.prompt); return m ? tuple(ordered(m[2].split(";").map(num), m[1] === "descending", miss)) : "?"; },
  ajord: (_p, _f, q, miss) => { const m = /in (increasing|decreasing) order \([^)]*\): ([−\d, ]+)\./.exec(q.prompt); return m ? list(ordered(m[2].split(",").map(signed), m[1] === "decreasing", miss).map((x) => String(x).replace("-", "−"))) : "?"; },
  aaword: (_p, _f, q) => { const m = /Write "([a-z -]+)" as a number/.exec(q.prompt); return m ? out(below100(m[1])) : "?"; },
  // the value of a digit is the digit × its place; the number of tens is the tens digit of a two-digit number
  aadigit: (_p, f, q, miss) => {
    const m = /^In (\d+), what is the value of the digit (\d)\?/.exec(q.prompt);
    if (m) { const at = m[1].indexOf(m[2]); if (at < 0 || m[1].lastIndexOf(m[2]) !== at) return "?"; return miss("faceValue") && at < m[1].length - 1 ? m[2] : out(f("multiply", +m[2], 10 ** (m[1].length - 1 - at))); }
    const t = /^How many tens are there in (\d\d)\?/.exec(q.prompt); return t ? t[1][0] : "?";
  },
  adseq: (_p, f, q) => { const m = /pattern: ([\d,; ]+); \?/.exec(q.prompt); const xs = m ? m[1].split(";").map(num) : []; return xs.length >= 2 ? out(stepOn(f, xs.at(-2)!, xs.at(-1)!)) : "?"; },
  abseq: (_p, f, q) => { const m = /comes next\? ([\d, ]+), \?/.exec(q.prompt); const xs = m ? nums(m[1]) : []; return xs.length >= 2 ? out(stepOn(f, xs.at(-2)!, xs.at(-1)!)) : "?"; },
  // a steady step read from two neighbours that are both shown, then one step on from the number before the gap (or back from the one after)
  abmiss: (_p, f, q) => {
    const m = /missing\? ([\d, ?]+)$/.exec(q.prompt.trim()); if (!m) return "?";
    const xs = m[1].split(",").map((t) => (t.trim() === "?" ? null : num(t))), gap = xs.indexOf(null);
    const i = xs.findIndex((x, k) => x !== null && xs[k + 1] !== null && xs[k + 1] !== undefined); if (gap < 0 || i < 0) return "?";
    const a = xs[i]!, b = xs[i + 1]!;
    if (gap > 0) return out(b >= a ? f("add", xs[gap - 1]!, f("subtract", b, a)) : f("subtract", xs[gap - 1]!, f("subtract", a, b)));
    return out(b >= a ? f("subtract", xs[1]!, f("subtract", b, a)) : f("add", xs[1]!, f("subtract", a, b)));
  },
  ad1000: (_p, f, q) => { const m = /^(\d+) \+ \? = (\d+)\./.exec(q.prompt); return m ? out(f("subtract", +m[2], +m[1])) : "?"; },
  // the whole numbers strictly between a and b: b − a − 1
  adbetw: (_p, f, q) => { const m = new RegExp(`between (${NUM}) and (${NUM})\\?`).exec(q.prompt); return m ? out(f("subtract", f("subtract", num(m[2]), num(m[1])), 1)) : "?"; },
  // lakhs, thousands, hundreds and the rest, each in its own places
  aeind: (_p, _f, q, miss) => {
    const m = /^Write in figures: ([a-z -]+)\./.exec(q.prompt); if (!m) return "?";
    const part = (unit: string, text: string): [number, string] => { const r = new RegExp(`^(.*?) ${unit}\\b ?`).exec(text); return r ? [below100(r[1]), text.slice(r[0].length)] : [0, text]; };
    const [lakh, t1] = part("lakh", m[1]), [thousand, t2] = part("thousand", t1), [hundred, t3] = part("hundred", t2), rest = t3.trim() ? below100(t3) : 0;
    if ([lakh, thousand, hundred, rest].some(Number.isNaN)) return "?";
    return miss("zeroPlaceholder") ? [lakh, thousand, hundred, rest].filter((x) => x > 0).join("") : String(lakh * 100000 + thousand * 1000 + hundred * 100 + rest);
  },
  ajcrore: (_p, _f, q) => {
    const w = /^Write the number "([^"]+)" in figures/.exec(q.prompt);
    if (w) { let v = 0; for (const [, n, unit] of w[1].matchAll(/(\d+) (crore|lakh|thousand|hundred)/g)) v += +n * { crore: 1e7, lakh: 1e5, thousand: 1e3, hundred: 100 }[unit]!; return w[1].replace(/\d+ (crore|lakh|thousand|hundred)/g, "").trim() ? "?" : String(v); }
    const c = /^(\d+) (billion|million) is how many (crore|lakh)\?/.exec(q.prompt);
    return c ? out((+c[1] * (c[2] === "billion" ? 1e9 : 1e6)) / (c[3] === "crore" ? 1e7 : 1e5)) : "?";
  },
  ajmill: (_p, _f, q) => { const m = /^([\d,]+) is .*How many millions is it\?/.exec(q.prompt); return m ? out(num(m[1]) / 1e6) : "?"; },
  ajmilr: (_p, _f, q) => { const m = /^(\d+) (billion|million) is .*How many crore is it\?/.exec(q.prompt); return m ? out((+m[1] * (m[2] === "billion" ? 1e9 : 1e6)) / 1e7) : "?"; },
  aeeven: (_p, _f, q, miss) => {
    const m = /are (even|odd)\? ([\d, ]+)\./.exec(q.prompt); if (!m) return "?";
    const digit = (x: number) => (miss("evenFirstDigit") ? Number(String(x)[0]) : x % 10);
    return list(nums(m[2]).filter((x) => (digit(x) % 2 === 0) === (m[1] === "even")));
  },

  // ── whole-number arithmetic ──
  avrsub: (_p, f, q) => {
    const m = /Start at (\d+) and (?:keep taking|take) away (\d+)/.exec(q.prompt); if (!m || +m[2] < 1) return "?";
    let v = +m[1], times = 0; while (v >= +m[2] && times < 500) { v = f("subtract", v, +m[2]); times++; }
    return /How many times/.test(q.prompt) ? String(times) : /left at the end/.test(q.prompt) ? out(v) : "?";
  },
  divr: (_p, f, q) => { const m = /^(\d+) ÷ (\d+) = (\d+) remainder □/.exec(q.prompt); return m ? out(f("subtract", +m[1], f("multiply", +m[2], +m[3]))) : "?"; },
  avdiv: (_p, f, q) => {
    const d = /divisor (\d+), quotient (\d+) and remainder (\d+)\..*What is the dividend\?/.exec(q.prompt);
    if (d) return out(f("add", f("multiply", +d[1], +d[2]), +d[3]));
    const m = /work out (\d+) ÷ (\d+)\. What is the (quotient|remainder)\?/.exec(q.prompt); if (!m) return "?";
    const quotient = Math.floor(+m[1] / +m[2]);
    return m[3] === "quotient" ? String(quotient) : out(f("subtract", +m[1], f("multiply", +m[2], quotient)));
  },
  // the missing number undoes the operation shown; the slip does the operation shown
  acmissing: (_p, f, q, miss) => {
    const m = /box\? (□|\d+) ([+−×÷]) (□|\d+) = (\d+)/.exec(q.prompt); if (!m || (m[1] === "□") === (m[3] === "□")) return "?";
    const first = m[1] === "□", k = +(first ? m[3] : m[1]), total = +m[4], same = miss("sameOperation");
    if (m[2] === "+") return out(f(same ? "add" : "subtract", total, k));
    if (m[2] === "−") return out(first ? (same ? f("subtract", Math.max(k, total), Math.min(k, total)) : f("add", total, k)) : (same ? f("add", k, total) : f("subtract", k, total)));
    if (m[2] === "×") return out(f(same ? "multiply" : "divide", total, k));
    return out(first ? f(same ? "divide" : "multiply", total, k) : f(same ? "multiply" : "divide", k, total));
  },
  aamul01: (_p, f, q) => {
    const v = workOut(q.prompt, f); if (v !== null) return out(v);
    const m = new RegExp(`(☐|${NUM}) ([×+]) (☐|${NUM}) = (${NUM})`).exec(q.prompt); if (!m || (m[1] === "☐") === (m[3] === "☐")) return "?";
    const k = num(m[1] === "☐" ? m[3] : m[1]); if (m[2] === "×" && k === 0) return "?";
    return out(f(m[2] === "×" ? "divide" : "subtract", num(m[4]), k));
  },
  aernd: (_p, _f, q, miss) => {
    const m = new RegExp(`(${NUM}).*Round this number to the nearest (ten|hundred|thousand)\\.`).exec(q.prompt); if (!m) return "?";
    const unit = { ten: 10, hundred: 100, thousand: 1000 }[m[2]]!, x = num(m[1]); if (!Number.isInteger(x)) return "?";
    return String(miss("roundDown") ? Math.floor(x / unit) * unit : Math.round(x / unit) * unit);
  },
  // a − (b ± c): the bracket first; the slip drops the bracket and keeps the sign inside
  ajbrk: (_p, f, q, miss) => {
    const m = /(\d+) − \((\d+) ([+−]) (\d+)\) = \?/.exec(q.prompt);
    if (!m) { const v = workOut(q.prompt, f); return v === null ? "?" : out(v); }
    const op: KidOp = m[3] === "+" ? "add" : "subtract";
    return out(miss("bracketSign") ? f(op, f("subtract", +m[1], +m[2]), +m[4]) : f("subtract", +m[1], f(op, +m[2], +m[4])));
  },
  // × and ÷ before + and −; the slip works strictly from left to right (only where there is no bracket to respect)
  agbod: (_p, f, q, miss) => {
    const m = /^Work out ((?:\d+)(?: [+−×÷] \d+)+)\.$/.exec(q.prompt);
    if (m && miss("leftToRight")) { const t = m[1].split(" "); let v = +t[0]; for (let i = 1; i < t.length; i += 2) v = f(({ "+": "add", "−": "subtract", "×": "multiply", "÷": "divide" } as Record<string, KidOp>)[t[i]], v, +t[i + 1]); return out(v); }
    const v = workOut(q.prompt, f); return v === null ? "?" : out(v);
  },
  // both sides worked out on the learner's arithmetic, then compared
  ajcmpx: (_p, f, q) => { const m = /box: (.+) □ (.+)$/.exec(q.prompt.trim()); const a = m && workOut(m[1], f), b = m && workOut(m[2], f); return a === null || b === null ? "?" : sign(a, b); },
  accmpx: (_p, f, q) => { const m = /in full: (.+) ○ (.+)$/.exec(q.prompt.trim()); const a = m && workOut(m[1], f), b = m && workOut(m[2], f); return a === null || b === null ? "?" : sign(a, b); },
  // both sides must be worth the same: work out the finished side, then undo the other; the slip writes the finished side's result
  acbalance: (_p, f, q, miss) => {
    const m = /equal\? (.+) = (.+)$/.exec(q.prompt.trim()); if (!m) return "?";
    const boxed = m[1].includes("□") ? m[1] : m[2], done = workOut(m[1].includes("□") ? m[2] : m[1], f), b = /^(□|\d+) ([+−]) (□|\d+)$/.exec(boxed.trim());
    if (done === null || !b || (b[1] === "□") === (b[3] === "□")) return "?";
    if (miss("equalsMeansAnswer")) return out(done);
    const k = +(b[1] === "□" ? b[3] : b[1]);
    return out(b[2] === "+" ? f("subtract", done, k) : b[1] === "□" ? f("add", done, k) : f("subtract", k, done));
  },

  // ── factors and multiples ──
  agfac: (_p, _f, q, miss) => { const m = /^List all the factors of (\d+)\./.exec(q.prompt); if (!m) return "?"; const fs = factorsOf(+m[1]); return list(miss("factorsSkipEnds") ? fs.slice(1, -1) : fs); },
  agcomf: (_p, _f, q, miss) => {
    const m = /common factors of (\d+) and (\d+)\./.exec(q.prompt); if (!m) return "?";
    const own = (n: number) => (miss("factorsSkipEnds") ? factorsOf(n).slice(1, -1) : factorsOf(n)), b = own(+m[2]);
    return list(own(+m[1]).filter((x) => b.includes(x)));
  },
  // where both land: the multiples of both jump sizes, up to the end of the picture
  agjump: (_p, _f, q, miss) => {
    const m = /jumps (\d+) at a time\..*jumps (\d+) at a time\..*up to (\d+)\. List every number/.exec(q.prompt); if (!m) return "?";
    const step = miss("lcmIsProduct") ? +m[1] * +m[2] : lcm(+m[1], +m[2]), hits: number[] = []; for (let v = step; v <= +m[3]; v += step) hits.push(v);
    return list(hits);
  },
  aglcm: (_p, f, q, miss) => { const m = /\(LCM\) of (\d+) and (\d+)\?/.exec(q.prompt); return m ? out(miss("lcmIsProduct") ? f("multiply", +m[1], +m[2]) : lcm(+m[1], +m[2])) : "?"; },
  aglcm3: (_p, f, q, miss) => { const m = /\(LCM\) of (\d+), (\d+) and (\d+)\?/.exec(q.prompt); return m ? out(miss("lcmIsProduct") ? f("multiply", f("multiply", +m[1], +m[2]), +m[3]) : lcm(lcm(+m[1], +m[2]), +m[3])) : "?"; },
  // events that repeat and coincide need the LCM; equal shares with nothing left over need the HCF
  aghlw: (_p, _f, q, miss) => {
    const xs = nums(q.prompt.replace(/\d+ a\.m\./, "")); if (xs.length !== 2) return "?";
    const needsLcm = /next arrive together|next at the gate together|smallest number of each|ring together again|flash together again/.test(q.prompt);
    const needsHcf = /greatest number of|largest number of|longest|biggest/.test(q.prompt);
    if (needsLcm === needsHcf) return "?";
    return String(needsLcm !== miss("hcfLcmSwap") ? lcm(xs[0], xs[1]) : gcd(xs[0], xs[1]));
  },
  // HCF × LCM = the product of the two numbers
  aghlp: (_p, f, q) => {
    const a = /The (HCF|LCM) of (\d+) and (\d+) is (\d+)\..*find their (HCF|LCM)\./.exec(q.prompt);
    if (a && a[1] !== a[5]) return out(f("divide", f("multiply", +a[2], +a[3]), +a[4]));
    const b = /HCF (\d+) and LCM (\d+)\. One of the numbers is (\d+)\. Find the other/.exec(q.prompt);
    return b ? out(f("divide", f("multiply", +b[1], +b[2]), +b[3])) : "?";
  },
  ajpf: (_p, _f, q) => { const m = /^Write (\d+) as a product of prime numbers\./.exec(q.prompt); return m ? list(primeFactors(+m[1])) : "?"; },
  avppf: (_p, _f, q) => { const m = /^Write (\d+) as a product of powers of primes: \d+ = 2ᵃ × 3ᵇ × 5ᶜ × 7ᵈ/.exec(q.prompt); if (!m) return "?"; const ps = primeFactors(+m[1]); return ps.some((p) => p > 7) ? "?" : tuple([2, 3, 5, 7].map((p) => ps.filter((x) => x === p).length)); },
  // from the prime factorisations alone: one divides the other when every prime power of it is in the other
  ajpfdc: (_p, _f, q) => {
    const m = /^A = (.+?) and B = (.+?)\. Using only/.exec(q.prompt); if (!m) return "?";
    const read = (s: string) => { const e: Record<string, number> = {}; for (const t of s.split(" × ")) { const r = new RegExp(`^(\\d+)(${SUPS})?$`).exec(t.trim()); if (!r) return null; e[r[1]] = (e[r[1]] ?? 0) + (r[2] ? sup(r[2]) : 1); } return e; };
    const A = read(m[1]), B = read(m[2]); if (!A || !B) return "?";
    const divides = (x: Record<string, number>, y: Record<string, number>) => Object.keys(x).every((p) => (y[p] ?? 0) >= x[p]);
    const shared = Object.keys(A).some((p) => p in B);
    return choose(q.options, (o) => (divides(A, B) ? /^B is divisible by A/.test(o) : divides(B, A) ? /^A is divisible by B/.test(o) : shared ? /common factor greater than 1/.test(o) : /co-prime/.test(o)));
  },
  agptest: (_p, _f, q, miss) => {
    const a = /largest prime \w+ needs to have tried before saying (\d+) is prime\?/.exec(q.prompt);
    if (a) { let best = NaN; for (let p = 2; p * p <= +a[1]; p++) if (isPrime(p)) best = p; return out(best); }
    const b = /smallest prime factor of (\d+)\?/.exec(q.prompt); if (!b) return "?";
    return miss("primeSmallCheck") ? String([2, 3, 5].find((p) => +b[1] % p === 0) ?? +b[1]) : String(primeFactors(+b[1])[0] ?? "?");
  },
  agtwin: (_p, _f, q, miss) => {
    if (!/Which pair are twin primes\?/.test(q.prompt)) return "?";
    const prime = miss("primeSmallCheck") ? looksPrime : isPrime, twin = (o: string) => { const [a, b] = nums(o); return prime(a) && prime(b) && Math.abs(a - b) === 2; };
    return miss("primeSmallCheck") ? firstChoice(q.options, twin) : choose(q.options, twin);
  },
  aecomp: (_p, _f, q, miss) => {
    const m = /Which of these numbers is (prime|composite)\?/.exec(q.prompt); if (!m) return "?";
    const prime = miss("primeSmallCheck") ? looksPrime : isPrime, fits = (o: string) => /^\d+$/.test(o) && +o > 1 && prime(+o) === (m[1] === "prime");
    return miss("primeSmallCheck") ? firstChoice(q.options, fits) : choose(q.options, fits);
  },
  // every prime needs an even power (a square) or a power that is a multiple of three (a cube)
  ajsqm: (_p, _f, q) => { const m = /smallest whole number that (\d+) must be multiplied by so that the product is a perfect square/.exec(q.prompt); if (!m) return "?"; const ps = primeFactors(+m[1]); return String([...new Set(ps)].reduce((v, p) => v * p ** (ps.filter((x) => x === p).length % 2), 1)); },
  ajcmul: (_p, _f, q) => { const m = /smallest whole number that (\d+) must be multiplied by so that the product is a perfect cube/.exec(q.prompt); if (!m) return "?"; const ps = primeFactors(+m[1]); return String([...new Set(ps)].reduce((v, p) => v * p ** ((3 - (ps.filter((x) => x === p).length % 3)) % 3), 1)); },
  ajcube: (_p, _f, q) => { const m = /^∛\(?(−?\d+)\)? = \?/.exec(q.prompt); if (!m) return "?"; const x = num(m[1]), r = Math.round(Math.cbrt(Math.abs(x))); return r ** 3 === Math.abs(x) ? String(x < 0 ? -r : r) : "?"; },
  root: (_p, _f, q) => { const m = /^√(\d+) = \?/.exec(q.prompt); if (!m) return "?"; const r = Math.round(Math.sqrt(+m[1])); return r * r === +m[1] ? String(r) : "?"; },
  aksqe: (_p, _f, q) => { const m = /^√(\d+) lies between two consecutive whole numbers/.exec(q.prompt); if (!m) return "?"; const r = Math.floor(Math.sqrt(+m[1])); return r * r === +m[1] ? "?" : tuple([r, r + 1]); },
  aksqb: (_p, f, q) => { const m = /between (\d+)² and (\d+)², not counting/.exec(q.prompt); return m && +m[2] === +m[1] + 1 ? out(f("multiply", 2, +m[1])) : "?"; },
  // the laws of indices: a power of a power multiplies the indices, a product adds them, a quotient subtracts them
  ajlaw: (_p, f, q, miss) => {
    const wrong = miss("powerOfPowerAdds");
    const p = new RegExp(`^Write \\((\\d+)(${SUPS})\\)(${SUPS}) as a single power`).exec(q.prompt);
    if (p) return out(f(wrong ? "add" : "multiply", sup(p[2]), sup(p[3])));
    const m = new RegExp(`^Write (\\d+)(${SUPS}) ([×÷]) (\\d+)(${SUPS}) as a single power`).exec(q.prompt); if (!m || m[1] !== m[4]) return "?";
    return out(m[3] === "×" ? f(wrong ? "multiply" : "add", sup(m[2]), sup(m[5])) : f("subtract", sup(m[2]), sup(m[5])));
  },
  // the units digits of the powers of a number repeat in a short cycle
  ajudig: (_p, f, q, miss) => { const m = new RegExp(`units digit of (\\d+)(${SUPS})\\?`).exec(q.prompt); if (!m || sup(m[2]) < 1) return "?"; if (miss("powerAsProduct")) return String(f("multiply", +m[1], sup(m[2])) % 10); let d = 1; for (let i = 0; i < sup(m[2]); i++) d = (d * (+m[1] % 10)) % 10; return String(d); },
  // anything (not zero) to the power zero is 1; the slip takes it as 0
  avzero: (_p, f, q, miss) => {
    const m = /^Find the value of (.+)\.$/.exec(q.prompt); if (!m) return "?";
    let s = m[1].replace(/\([^()]+\)⁰|\d+⁰/g, miss("zeroPowerZero") ? "0" : "1"), bad = false;
    s = s.replace(new RegExp(`(\\d+)(${SUPS})`, "g"), (_t, b: string, e: string) => { const n = sup(e); if (n < 1) { bad = true; return "0"; } let v = +b; for (let i = 1; i < n; i++) v = f("multiply", v, +b); return String(v); });
    if (bad) return "?";
    if (/^\d+$/.test(s.trim())) return s.trim();
    const v = workOut(s, f); return v === null ? "?" : out(v);
  },

  // ── proportional reasoning ──
  // equal ratios: scale both terms by the same number; the slip keeps the same difference
  ajeqr: (_p, f, q, miss) => {
    const m = /box: (\d+) : (\d+) = (□|\d+) : (□|\d+)\./.exec(q.prompt); if (!m || (m[3] === "□") === (m[4] === "□")) return "?";
    const a = +m[1], b = +m[2], second = m[4] === "□", known = +(second ? m[3] : m[4]), from = second ? a : b, to = second ? b : a;
    return out(miss("ratioAdditive") ? (known >= from ? f("add", to, f("subtract", known, from)) : f("subtract", to, f("subtract", from, known))) : f("multiply", f("divide", known, from), to));
  },
  ajrat: (_p, _f, q, miss) => {
    const simplest = (a: number, b: number) => (int(a, b) && a > 0 && b > 0 ? `${a / gcd(a, b)} : ${b / gcd(a, b)}` : "?");
    const m = /^Write the ratio (\d+) : (\d+) in its simplest form/.exec(q.prompt); if (m) return simplest(+m[1], +m[2]);
    const u = /^Write the ratio of (\d+) (\w+) to (\d+) (\w+) in its simplest form/.exec(q.prompt); if (!u) return "?";
    const SMALL: Record<string, [string, number]> = { m: ["cm", 100], km: ["m", 1000], kg: ["g", 1000], l: ["ml", 1000], litres: ["ml", 1000], hours: ["minutes", 60], h: ["min", 60] };
    const same = (n: number, unit: string, other: string) => (unit === other ? n : SMALL[unit]?.[0] === other ? n * SMALL[unit][1] : NaN);
    if (miss("ratioIgnoresUnits") && u[2] !== u[4]) return simplest(+u[1], +u[3]);
    const a = same(+u[1], u[2], u[4]), b = same(+u[3], u[4], u[2]);
    return Number.isNaN(a) ? (Number.isNaN(b) ? "?" : simplest(+u[1], b)) : Number.isNaN(b) ? simplest(a, +u[3]) : simplest(a, b);
  },
  // a : b against c : d by cross-multiplying: a × d against c × b
  ajrcmp: (_p, f, q) => {
    const m = /^Compare the ratios (\d+) : (\d+) and (\d+) : (\d+)\./.exec(q.prompt); if (!m) return "?";
    const left = f("multiply", +m[1], +m[4]), right = f("multiply", +m[3], +m[2]), first = `${m[1]} : ${m[2]}`, second = `${m[3]} : ${m[4]}`;
    return choose(q.options, (o) => (left === right ? /equivalent/.test(o) : o.startsWith(`${left > right ? first : second} is greater`)));
  },
  // the amount for one: the total shared among the count
  ajrate: (_p, f, q) => {
    const xs = nums(q.prompt.replace(/\b1 (hour|kg|km|litre|metre|day|minute)\b|in 1 \w+/g, "")); if (xs.length !== 2 || !/1 hour|1 kg|per km|per day|per hour|1 litre|1 metre|1 day|1 minute|of 1 |for 1 |in 1 /.test(q.prompt)) return "?";
    return out(f("divide", Math.max(xs[0], xs[1]), Math.min(xs[0], xs[1])));
  },
  ajfare: (_p, f, q) => { const xs = nums(q.prompt); return xs.length === 2 && /per km|for every kilometre|per kg|per metre|each|per hour|per litre|per day|every/.test(q.prompt) ? out(f("multiply", xs[0], xs[1])) : "?"; },
  ajbest: (_p, f, q) => {
    const m = /Pack A has (\d+) \w+ for ₹([\d,]+)\. Pack B has (\d+) \w+ for ₹([\d,]+)\. Find the price of one \w+ in the pack that is better value/.exec(q.prompt); if (!m) return "?";
    const a = f("divide", num(m[2]), +m[1]), b = f("divide", num(m[4]), +m[3]); return out(Math.min(a, b));
  },
  pct: (_p, f, q, miss) => { const m = new RegExp(`^What is (\\d+)% of (${NUM})\\?`).exec(q.prompt); return m ? out(miss("percentDivides") ? f("divide", num(m[2]), +m[1]) : percentOf(f, +m[1], num(m[2]))) : "?"; },
  avpctof: (_p, f, q, miss) => {
    const m = new RegExp(`^(Increase|Decrease) ₹?(${NUM}) by (\\d+)%\\.`).exec(q.prompt); if (!m) return "?";
    const amount = num(m[2]), change = miss("percentAsAmount") ? +m[3] : percentOf(f, +m[3], amount);
    return out(f(m[1] === "Increase" ? "add" : "subtract", amount, change));
  },
  ajpl: (_p, f, q, miss) => {
    const m = new RegExp(`buys .* for ₹(${NUM}) and sells it at an? (\\d+)% (profit|loss)\\. What is the selling price`).exec(q.prompt); if (!m) return "?";
    const cost = num(m[1]), change = miss("percentAsAmount") ? +m[2] : percentOf(f, +m[2], cost);
    return out(f(m[3] === "profit" ? "add" : "subtract", cost, change));
  },
  // selling price = cost + profit (or − loss); going back to the cost undoes that
  ajplamt: (_p, f, q, miss) => {
    const m = new RegExp(`(bought|sold) .* for ₹(${NUM}) and made a (profit|loss) of ₹(${NUM})\\. What was the (selling|cost) price`).exec(q.prompt); if (!m || (m[1] === "bought") !== (m[5] === "selling")) return "?";
    const up = m[1] === "bought" ? m[3] === "profit" : (m[3] === "loss") !== miss("profitLossDirection");
    return out(f(up ? "add" : "subtract", num(m[2]), num(m[4])));
  },
  ajdisc: (_p, f, q, miss) => {
    const tax = new RegExp(`costs ₹(${NUM}) before GST\\. GST is (\\d+)%\\. What is the price including GST`).exec(q.prompt);
    const off = new RegExp(`marked ₹(${NUM})\\. The shop gives an? (\\d+)% discount\\. What is the selling price`).exec(q.prompt);
    const m = tax ?? off; if (!m) return "?";
    const price = num(m[1]), change = miss("percentAsAmount") ? +m[2] : percentOf(f, +m[2], price);
    return out(f(tax ? "add" : "subtract", price, change));
  },
  // simple interest = principal × rate × years ÷ 100
  ajsi: (_p, f, q) => {
    const a = new RegExp(`^Find the simple interest on ₹(${NUM}) for (\\d+) years at (\\d+)% per year`).exec(q.prompt);
    if (a) return out(f("divide", f("multiply", f("multiply", num(a[1]), +a[3]), +a[2]), 100));
    const b = new RegExp(`^The simple interest on ₹(${NUM}) at (\\d+)% per year is ₹(${NUM})\\. For how many years`).exec(q.prompt);
    return b ? out(f("divide", num(b[3]), percentOf(f, +b[2], num(b[1])))) : "?";
  },
  // the cost price includes the repairs; profit or loss per cent is on the cost price
  avmarked: (_p, f, q, miss) => {
    const m = new RegExp(`buys .* for ₹(${NUM}), spends ₹(${NUM}) on repairs, and sells it for ₹(${NUM})\\. What is the (profit|loss) per cent\\?`).exec(q.prompt); if (!m) return "?";
    const cost = miss("overheadIgnored") ? num(m[1]) : f("add", num(m[1]), num(m[2])), sold = num(m[3]);
    const change = m[4] === "profit" ? f("subtract", sold, cost) : f("subtract", cost, sold);
    return out(f("divide", f("multiply", change, 100), cost));
  },
  // each year's interest is on the amount at the start of that year; the slip takes the first year's interest every year
  ajci: (_p, f, q, miss) => {
    const grow = new RegExp(`^Find the compound interest on ₹(${NUM}) for (\\d+) years at (\\d+)% per year, compounded annually`).exec(q.prompt);
    const fall = new RegExp(`worth ₹(${NUM}) loses (\\d+)% of its value each year .* What is it worth after (\\d+) years`).exec(q.prompt);
    if (!grow && !fall) return "?";
    const start = num((grow ?? fall)![1]), rate = +(grow ? grow[3] : fall![2]), years = +(grow ? grow[2] : fall![3]); let v = start;
    if (miss("simpleForCompound")) { const each = percentOf(f, rate, start); for (let i = 0; i < years; i++) v = f(grow ? "add" : "subtract", v, each); }
    else for (let i = 0; i < years; i++) v = f(grow ? "add" : "subtract", v, percentOf(f, rate, v));
    return out(grow ? f("subtract", v, start) : v);
  },

  // ── elementary algebra ──
  // a·x + b at a value of x; the slip writes the value beside the coefficient (3x at 7 is 37)
  linev: (_p, f, q, miss) => {
    const m = /^If y = (.+?), what is y when x = (−?\d+)\?/.exec(q.prompt), e = m && linear(m[1]); if (!m || !e) return "?";
    const x = num(m[2]), ax = e.a === 1 ? x : miss("juxtapose") && e.a > 1 && x >= 0 ? Number(`${e.a}${x}`) : f("multiply", e.a, x);
    return out(e.b === 0 ? ax : e.b > 0 ? f("add", ax, e.b) : f("subtract", ax, -e.b));
  },
  // one step: undo what was done to x; the slip does it again
  ahone: (_p, f, q, miss) => {
    const same = miss("sameSide");
    const a = /^Find x: x ([+−÷]) (\d+) = (\d+)\./.exec(q.prompt);
    if (a) { const undo: Record<string, [KidOp, KidOp]> = { "+": ["subtract", "add"], "−": ["add", "subtract"], "÷": ["multiply", "divide"] }; return out(f(undo[a[1]][same ? 1 : 0], +a[3], +a[2])); }
    const b = /^Find x: (\d+)x = (\d+)\./.exec(q.prompt); return b ? out(f(same ? "multiply" : "divide", +b[2], +b[1])) : "?";
  },
  // a·x + b = c: take b across with its sign changed, then divide by a; the slip keeps the sign
  lin: (_p, f, q, miss) => solveLinear(/^Solve (.+?) = (−?\d+)\. What is x\?/.exec(q.prompt), f, miss),
  lneg: (_p, f, q, miss) => solveLinear(/^Solve (.+?) = (−?\d+)\.$/.exec(q.prompt), f, miss),
  // a(x + b) = c·x + d: expand, collect x on the left and numbers on the right
  lbrk: (_p, f, q, miss) => {
    const m = /^Solve (\d+)\(x ([+−]) (\d+)\) = (.+?)\. What is x\?/.exec(q.prompt), r = m && linear(m[4]); if (!m || !r) return "?";
    const a = +m[1], inner = (m[2] === "+" ? 1 : -1) * +m[3], b = miss("distributeFirstOnly") ? inner : f("multiply", a, inner);
    return out(f("divide", f("subtract", r.b, b), f("subtract", a, r.a)));
  },
  ahboth: (_p, f, q, miss) => {
    const m = /^Solve (.+?) = (.+?)\. \(A fraction is fine\.\)/.exec(q.prompt), l = m && linear(m[1]), r = m && linear(m[2]); if (!l || !r || l.a === r.a) return "?";
    return out(f("divide", miss("keepSign") ? f("add", r.b, l.b) : f("subtract", r.b, l.b), f("subtract", l.a, r.a)));
  },
  // the n-th number is the start and (n − 1) steps; the slip takes n steps
  aepat: (_p, f, q, miss) => {
    const m = /starts at (\d+)\. The rule is: (add|subtract) (\d+) each time\..*What is the (\d+)(?:st|nd|rd|th) number in the pattern\?/.exec(q.prompt); if (!m) return "?";
    const steps = miss("nthTimesStep") ? +m[4] : f("subtract", +m[4], 1);
    return out(f(m[2] === "add" ? "add" : "subtract", +m[1], f("multiply", +m[3], steps)));
  },
  aecons: (_p, f, q, miss) => {
    const a = /^(\w+) consecutive numbers add up to (\d+)\. What is the smallest of them\?/.exec(q.prompt), n = a ? COUNT[a[1].toLowerCase()] : 0;
    if (a && n) { if (miss("consecutiveDivide")) return out(f("divide", +a[2], n)); let extra = 0; for (let i = 1; i < n; i++) extra = f("add", extra, i); return out(f("divide", f("subtract", +a[2], extra), n)); }
    const b = /^What is the sum of the (\d+) consecutive numbers starting at (\d+)/.exec(q.prompt); if (!b) return "?";
    let total = +b[2]; for (let i = 1; i < +b[1]; i++) total = f("add", total, +b[2] + i); return out(total);
  },
  aerev: (_p, f, q) => { const m = /^Take (\d+), reverse its digits to get (\d+), and add the two numbers\./.exec(q.prompt); return m && [...m[1]].reverse().join("") === m[2] ? out(f("add", +m[1], +m[2])) : "?"; },
  // on the hundred grid a row down is ten more and a square to the right is one more; the slip counts a row as one
  aehund: (_p, f, q, miss) => {
    const m = /Start at (\d+)\. Move (.+?)\. Which number do you land on\?/.exec(q.prompt); if (!m) return "?";
    let v = +m[1];
    for (const move of m[2].split(/ and then | and /)) {
      const row = /^(\d+) rows? (down|up)$/.exec(move), square = /^(\d+) squares? to the (right|left)$/.exec(move);
      if (row) v = f(row[2] === "down" ? "add" : "subtract", v, miss("rowIsOne") ? +row[1] : f("multiply", +row[1], 10));
      else if (square) v = f(square[2] === "right" ? "add" : "subtract", v, +square[1]);
      else return "?";
    }
    return out(v);
  },
  dist: (_p, f, q, miss) => { const m = /^Expand the bracket: (\d+)\(x ([+−]) (\d+)\) = \d+x ([+−]) □\./.exec(q.prompt); return m && m[2] === m[4] ? out(miss("distributeFirstOnly") ? +m[3] : f("multiply", +m[1], +m[3])) : "?"; },
  // (x + a)(x + b): the middle term is (a + b)x; the slip multiplies
  expand: (_p, f, q, miss) => { const m = /^Expand \(x ([+−]) (\d+)\)\(x ([+−]) (\d+)\) = x² \+ □x/.exec(q.prompt); if (!m) return "?"; const a = (m[1] === "+" ? 1 : -1) * +m[2], b = (m[3] === "+" ? 1 : -1) * +m[4]; return out(f(miss("expandProductForSum") ? "multiply" : "add", a, b)); },
  // x² + sx + p = (x + a)(x + □): the two numbers multiply to p
  factor: (_p, f, q) => {
    const m = /^Factorise: (.+?) = \(x ([+−]) (\d+)\)\(x \+ □\)\./.exec(q.prompt), p = m && poly(m[1]); if (!m || !p || p.k !== null || p.c[2] !== 1) return "?";
    return out(f("divide", p.c[0] ?? 0, (m[2] === "+" ? 1 : -1) * +m[3]));
  },
  alsol2: (_p, f, q) => {
    const m = /^\((−?\d+|x), (−?\d+|y)\) is a solution of the equation (−?\d*)x ([+−]) (\d*)y = (−?\d+)\. Find ([xy])\./.exec(q.prompt); if (!m) return "?";
    const coefficient = (s: string) => (s === "" ? 1 : s === "−" ? -1 : num(s)), a = coefficient(m[3]), b = (m[4] === "+" ? 1 : -1) * coefficient(m[5]), c = num(m[6]);
    if (m[7] === "y" && m[1] !== "x" && m[2] === "y") return out(f("divide", f("subtract", c, f("multiply", a, num(m[1]))), b));
    if (m[7] === "x" && m[1] === "x" && m[2] !== "y") return out(f("divide", f("subtract", c, f("multiply", b, num(m[2]))), a));
    return "?";
  },
  aleval: (_p, f, q) => {
    const z = /^Find the zero of the polynomial p\(x\) = (.+?)\. \(A fraction/.exec(q.prompt), l = z && linear(z[1]);
    if (l) return out(f("divide", f("multiply", -1, l.b), l.a));
    const v = /^Find the value of p\(x\) = (.+?) at x = (−?\d+),/.exec(q.prompt), p = v && poly(v[1]);
    return v && p && p.k === null ? out(valueAt(p.c, num(v[2]), f)) : "?";
  },
  // the remainder on dividing by x − a is p(a); the slip substitutes the number as written
  alrem: (_p, f, q, miss) => {
    const m = /^Find the remainder when p\(x\) = (.+?) is divided by x ([+−]) (\d+)\./.exec(q.prompt), p = m && poly(m[1]); if (!m || !p || p.k !== null) return "?";
    const a = (m[2] === "−") !== miss("remainderSign") ? +m[3] : -+m[3];
    return out(valueAt(p.c, a, f));
  },
  // x − a is a factor when p(a) = 0: work out the rest at a, then the k term must cancel it
  alfack: (_p, f, q) => {
    const m = /^For which value of k is x ([+−]) (\d+) a factor of (.+?)\?/.exec(q.prompt), p = m && poly(m[3]); if (!m || !p || p.k === null) return "?";
    const a = m[1] === "−" ? +m[2] : -+m[2]; let power = 1; for (let i = 0; i < p.k; i++) power = i === 0 ? a : f("multiply", power, a);
    return power === 0 ? "?" : out(f("divide", f("multiply", -1, valueAt(p.c, a, f)), power));
  },
  // each allowed x is tried in the inequality; the slip mixes up < and ≤
  aeineqz: (_p, f, q, miss) => {
    const m = /Solve (.+?) ([<≤]) (−?\d+) and list every x/.exec(q.prompt), l = m && linear(m[1]); if (!m || !l) return "?";
    const range = /x is an integer from (−?\d+) to (−?\d+)\./.exec(q.prompt), wholeNumbers = /^x is a whole number\./.test(q.prompt); if (!range && !wholeNumbers) return "?";
    if (wholeNumbers && l.a <= 0) return "?";
    const lo = range ? num(range[1]) : 0, hi = range ? num(range[2]) : 200, strict = (m[2] === "<") !== miss("strictInclusive"), c = num(m[3]), hits: number[] = [];
    for (let x = lo; x <= hi; x++) { const ax = l.a === 1 ? x : f("multiply", l.a, x), v = l.b === 0 ? ax : l.b > 0 ? f("add", ax, l.b) : f("subtract", ax, -l.b); if (strict ? v < c : v <= c) hits.push(x); }
    return hits.length && hits.length < 150 ? list(hits.map((x) => String(x).replace("-", "−"))) : "?";
  },
  ahidn: (_p, f, q) => { const s = /to work out (\d+)²\./.exec(q.prompt); if (s) return out(f("multiply", +s[1], +s[1])); const m = /to work out (\d+) × (\d+)\./.exec(q.prompt); return m ? out(f("multiply", +m[1], +m[2])) : "?"; },
  // a start and a steady change for every step: start ± rate × steps
  alpred: (_p, f, q) => {
    const xs = nums(q.prompt), down = /drawn from|pays back|loses|burns|uses|spends|melts|falls/.test(q.prompt), up = /plus|puts in another|buys|grows|saves|adds|rises|gains/.test(q.prompt);
    if (xs.length !== 3 || down === up || !/Write a rule \(an expression in t\)/.test(q.prompt)) return "?";
    return out(f(up ? "add" : "subtract", xs[0], f("multiply", xs[1], xs[2])));
  },
  // one or the other: add; one and then another: multiply
  aofund: (_p, f, q) => {
    const one = /^(A [^.]+ has [^.]+)\. In how many ways can .* choose exactly one/.exec(q.prompt), kinds = one ? nums(one[1]) : [];
    if (kinds.length >= 2) return out(kinds.slice(1).reduce((total, k) => f("add", total, k), kinds[0]));
    const via = /There are (\d+) roads from town X to town Y, (\d+) roads from Y to town Z, and (\d+) roads going directly from X to Z\..*either through Y or directly\?/.exec(q.prompt);
    if (via) return out(f("add", f("multiply", +via[1], +via[2]), +via[3]));
    const code = /^How many (\d+)-digit codes can be made from the digits 1 to (\d+) if digits may be repeated\?/.exec(q.prompt); if (!code) return "?";
    let v = +code[2]; for (let i = 1; i < +code[1]; i++) v = f("multiply", v, +code[2]); return out(v);
  },
  ahfib: (_p, f, q) => { const m = /^A sequence begins (\d+), (\d+), and every term after that is the sum of the two terms just before it\. What is term number (\d+)\?/.exec(q.prompt); if (!m || +m[3] < 3) return "?"; let a = +m[1], b = +m[2]; for (let i = 3; i <= +m[3]; i++) [a, b] = [b, f("add", a, b)]; return out(b); },
  // the step between neighbours names the rule
  affrule: (_p, f, q) => {
    const m = /^Look at the sequence ([\d, ]+), … Which rule makes it\?/.exec(q.prompt), xs = m ? nums(m[1]) : []; if (xs.length < 3) return "?";
    if (xs.every((x, i) => i === 0 || x === 2 * xs[i - 1])) return choose(q.options, (o) => /double/.test(o));
    const roots = xs.map((x) => Math.round(Math.sqrt(x))), sides = xs.map((x) => Math.round((Math.sqrt(8 * x + 1) - 1) / 2)), runs = (ks: number[]) => ks.every((k, i) => i === 0 || k === ks[i - 1] + 1);
    if (runs(roots) && xs.every((x, i) => roots[i] ** 2 === x)) return choose(q.options, (o) => /consecutive square numbers/.test(o));
    if (runs(sides) && xs.every((x, i) => (sides[i] * (sides[i] + 1)) / 2 === x)) return choose(q.options, (o) => /consecutive triangular numbers/.test(o));
    if (!xs.every((x, i) => i < 2 || x - xs[i - 1] === xs[1] - xs[0]) || xs[1] <= xs[0]) return "?";
    return `Add ${out(f("subtract", xs[1], xs[0]))} each time`;
  },
};
function solveLinear(m: RegExpExecArray | null, f: Arith, miss: Mistake): string {
  const l = m && linear(m[1]); if (!m || !l || l.a === 0) return "?";
  const c = num(m[2]), rest = l.b === 0 ? c : miss("keepSign") ? (l.b > 0 ? f("add", c, l.b) : f("subtract", c, -l.b)) : l.b > 0 ? f("subtract", c, l.b) : f("add", c, -l.b);
  return out(l.a === 1 ? rest : f("divide", rest, l.a));
}
