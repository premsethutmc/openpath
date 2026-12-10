/**
 * Families b33 (families@2): reasoning that used to have no generated questions.
 *   aacstr  Class 1   counting strategies: count in 2s, 5s or 10s; count on; start from the bigger number; count again
 *   afwin   Class 6   winning strategies, the move: answer your friend's move; the first number to say in a race to a target
 *   afwhy   Class 6   winning strategies, the reason: who wins with best play; why the "make a full round" rule always works
 *   airrn   Class 9–10 irrationality proofs, in numbers: the prime that ends up dividing both a and b; a number that shows
 *                      "m divides a², so m divides a" can fail when m has a repeated prime factor
 *   airrs   Class 9–10 irrationality proofs, the steps: the next line of the proof that √p is irrational; isolating √p
 *   asjust  Class 12  justify a multi-concept solution: the second-derivative test, area when a curve dips below the axis,
 *                      a system by its determinant, and why checking a few cases proves nothing
 * A whole proof or a written justification is still marked by an educator (written.ts); these questions practise its
 * parts, each with one answer a computer can check. All wording is OpenPath's own.
 */
import type { Bug, Def, Step, Value, Visual } from "../family-kit";
import { simpson } from "../family-kit";
import { divisionFiled } from "../step-model";

const CNT = "MATH.reasoning.explain-counting";
const WIN = "MATH.reasoning.winning-strategies";
const IRR = "MATH.number.irrationality-proofs";
const SYN = "MATH.reasoning.synthesis";

const none = () => null;
const st = (competency: string) => (id: string, op: string, inputs: (number | string)[], value: Value): Step => ({ id, op, competency, inputs, value });
const NAMES = ["Anu", "Ravi", "Meena", "Arjun", "Kavya", "Imran", "Divya", "Karthik", "Lakshmi", "Sam"];
const name = (k: number) => NAMES[((k % NAMES.length) + NAMES.length) % NAMES.length];
const m = (v: number) => (v < 0 ? `−${Math.abs(v)}` : String(v));
/** Explanations that predict the right answer, nothing, or the same wrong answer twice are dropped. */
const differ = (answer: Value, list: Bug[], ok: (v: Value) => boolean = () => true): Bug[] => {
  const seen = new Set<string>([String(answer)]);
  return list.filter((b) => {
    if (b.predict === null || !ok(b.predict)) return false;
    const key = String(b.predict);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
/** A fixed order for a question's options (the same question always shows the same order; questions differ). */
const turn = (seed: number, n: number) => ((seed % n) + n) % n;
function arrange<T>(items: T[], seed: number): T[] {
  const k = turn(seed, items.length);
  return items.map((_, i) => items[(i + k) % items.length]);
}
const isPrime = (n: number) => {
  if (!Number.isInteger(n) || n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};
/** Prime factors with their powers, smallest prime first: 72 → [[2, 3], [3, 2]]. */
const factorPowers = (n: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let p = 2; n > 1; p++) {
    let e = 0;
    while (n % p === 0) { n /= p; e++; }
    if (e) out.push([p, e]);
  }
  return out;
};
const factorText = (n: number) => factorPowers(n).flatMap(([p, e]) => Array(e).fill(String(p))).join(" × ");
const isSquare = (n: number) => Number.isInteger(Math.sqrt(n));

// ===================================================================================================== aacstr (Class 1)
// [form, a, b]
//   form 0  count in a's (a = 2, 5 or 10): b rows of a dots
//   form 1  count on: a in the bag, b more in the picture
//   form 2  a + b by counting on: which number to start from (the bigger one)
//   form 3  a counts the stars one way and gets b; counting the other way gives the same number
const cstrAnswer = ([f, a, b]: number[]) => (f === 0 ? a * b : f === 1 ? a + b : f === 2 ? Math.max(a, b) : b);
const CS = st(CNT);

// ===================================================================================================== afwin, afwhy (Class 6)
const upTo = (k: number) => (k === 2 ? "1 or 2" : `${Array.from({ length: k - 1 }, (_, i) => i + 1).join(", ")} or ${k}`);
/** Positions of a take-away game (take 1 to k, the last to take wins): true when the player to move can win. Worked out
 *  from 0 upwards, one position at a time (the independent check of every game answer). */
const winsFrom = (n: number, k: number): boolean[] => {
  const w: boolean[] = [false];
  for (let x = 1; x <= n; x++) {
    let can = false;
    for (let t = 1; t <= Math.min(k, x); t++) if (!w[x - t]) can = true;
    w.push(can);
  }
  return w;
};
const WS = st(WIN);
// afwin [form, n, k, t]
//   form 0  piles: you left your friend n counters (a multiple of k + 1); they took t; how many do you take?
//   form 1  race to n: say 1 to k numbers in a turn, counting up from 1; whoever says n wins; the last number you say first
const winAnswer = ([f, n, k, t]: number[]) => (f === 0 ? k + 1 - t : n % (k + 1));
// afwhy [form, n, k]
//   form 0  who wins a pile of n (take 1 to k, last counter wins) with best play: the first or the second player
//   form 1  why leaving a multiple of k + 1 always wins (n is that multiple): the reason that works for every move
const WHY_REASONS = (k: number, n: number) => [
  { text: `Whatever my friend takes, from 1 to ${k}, I take enough to make ${k + 1} for the round. So after each of my turns the pile is again a multiple of ${k + 1}, until it is 0.`, rule: "complete" as const },
  { text: `I always take ${k}, the most I am allowed, so the pile goes down as fast as it can.`, rule: "most" as const },
  { text: `I played this game once from ${n} counters and won, so leaving ${n} always wins.`, rule: "once" as const },
  { text: `I take the same number as my friend took, so we always take the same amount.`, rule: "copy" as const },
];
/** Whether a reply rule, used after every move of the friend, wins from a pile of n left to the friend (every reply of
 *  the friend tried). A rule that is not a rule for every move ("it worked once") wins nothing. */
const ruleWins = (rule: "complete" | "most" | "copy" | "once", n: number, k: number): boolean => {
  if (rule === "once") return false;
  const reply = (t: number) => (rule === "complete" ? k + 1 - t : rule === "most" ? k : t);
  const go = (pile: number): boolean => {
    // the friend moves from `pile`; every move must leave me a reply that keeps me winning
    for (let t = 1; t <= Math.min(k, pile); t++) {
      const left = pile - t;
      if (left === 0) return false; // the friend took the last counter
      const r = reply(t);
      if (r < 1 || r > k || r > left) return false;
      if (left - r === 0) continue; // I took the last counter
      if (!go(left - r)) return false;
    }
    return true;
  };
  return go(n);
};

// ===================================================================================================== airrn, airrs (Class 9–10)
const IS = st(IRR);
/** airrn form 0: the prime the proof for √n uses: the smallest prime that appears an odd number of times in n. */
const oddPrime = (n: number) => factorPowers(n).find(([, e]) => e % 2 === 1)?.[0] ?? 0;
/** airrn form 1: the smallest a with m | a² (each prime of m to half its power, rounded up); it is less than m. */
const smallestRoot = (m: number) => factorPowers(m).reduce((a, [p, e]) => a * p ** Math.ceil(e / 2), 1);
const PRIMES_S = [2, 3, 5, 7, 11, 13, 17, 19];
/** The proof that √p is irrational, line by line: [text, the lines it follows from]. */
const proofLines = (p: number): [string, number[]][] => [
  [`Suppose √${p} = a/b, where a and b are whole numbers with no common factor and b ≠ 0.`, []],
  [`Squaring, ${p} = a²/b², so a² = ${p}b².`, [1]],
  [`So ${p} divides a². Since ${p} is prime, ${p} divides a.`, [2]],
  [`So a = ${p}c for some whole number c.`, [3]],
  [`Then (${p}c)² = ${p}b², so ${p * p}c² = ${p}b² and b² = ${p}c².`, [2, 4]],
  [`So ${p} divides b², and since ${p} is prime, ${p} divides b.`, [5]],
  [`So ${p} divides both a and b. This contradicts "no common factor", so √${p} is irrational.`, [1, 3, 6]],
];
/** The slip a learner makes at each next line (a line that does not follow), by the line asked for (2 to 7). */
const slipLine = (p: number, next: number) =>
  [
    "",
    "",
    `Squaring, ${p} = a²/b, so a² = ${p}b.`,
    `So ${p} divides b². Since ${p} is prime, ${p} divides b.`,
    `So a = c/${p} for some whole number c.`,
    `Then ${p}c² = ${p}b², so b² = c².`,
    `So b = ${p}c, and b is a multiple of a.`,
    `So ${p} divides both a and b, which shows that √${p} is rational.`,
  ][next];
type Opt = { text: string; line: number | null };
const nextOptions = (p: number, s: number): Opt[] => {
  const L = proofLines(p);
  const after = s + 2 <= 7 ? { text: L[s + 1][0], line: s + 2 } : { text: L[1][0], line: 2 };
  return arrange([{ text: L[s][0], line: s + 1 }, after, { text: slipLine(p, s + 1), line: null }, { text: `So √${p} is rational.`, line: null }], p * 7 + s);
};
/** airrs form 1: a + b√p = r, so √p = …: four ways of undoing it, with the value each gives in terms of r. */
const isolateOptions = (p: number, a: number, b: number): { text: string; at: (r: number) => number; ok: boolean }[] => {
  const den = b < 0 ? `(−${-b})` : String(b);
  return arrange([
    { text: `√${p} = (r − ${a})/${den}`, at: (r: number) => (r - a) / b, ok: true },
    { text: `√${p} = (r + ${a})/${den}`, at: (r: number) => (r + a) / b, ok: false },
    { text: `√${p} = (${a} − r)/${den}`, at: (r: number) => (a - r) / b, ok: false },
    { text: `√${p} = ${den}(r − ${a})`, at: (r: number) => b * (r - a), ok: false },
  ], p + a * 3 + b);
};
const surdText = (p: number, a: number, b: number) => `${a} ${b < 0 ? "−" : "+"} ${Math.abs(b)}√${p}`;

// ===================================================================================================== asjust (Class 12)
const YS = st(SYN);
type Why = { text: string; tag: string };
// form 0: f(x) = x³ − 3a²x + c at x₀ = a (s = 0) or −a (s = 1)
const STATIONARY: Why[] = [
  { text: "A local minimum, because f″ is positive there", tag: "min-second" },
  { text: "A local maximum, because f″ is negative there", tag: "max-second" },
  { text: "A local maximum, because f′ is 0 there", tag: "max-first" },
  { text: "A local minimum, because f′ is 0 there", tag: "min-first" },
];
const cubic = (a: number, c: number) => (x: number) => x * x * x - 3 * a * a * x + c;
const polyText = (a: number, c: number) => `x³ − ${3 * a * a}x${c === 0 ? "" : c > 0 ? ` + ${c}` : ` − ${-c}`}`;
// form 1: y = x(x − a) from 0 to b
const areaPlans = (a: number, b: number): (Why & { value: () => number })[] => {
  const f = (x: number) => x * (x - a);
  const I = (lo: number, hi: number) => simpson(f, lo, hi, 400);
  return [
    { text: `Split at x = ${a}: the curve is below the x-axis from 0 to ${a} and above it after that, so the area is −∫₀^${a} y dx + ∫_${a}^${b} y dx`, tag: "split", value: () => -I(0, a) + I(a, b) },
    { text: `The curve is below the x-axis all the way from 0 to ${b}, so the area is −∫₀^${b} y dx`, tag: "below", value: () => -I(0, b) },
    { text: `The area is ∫₀^${b} y dx as it is: an integral always gives the area`, tag: "as-is", value: () => I(0, b) },
    { text: `Only the part above the x-axis counts, so the area is ∫_${a}^${b} y dx`, tag: "above-only", value: () => I(a, b) },
  ];
};
// form 2: x + py = e and kx + qy = g
const SYSTEM: Why[] = [
  { text: "Exactly one solution, because the determinant is not 0", tag: "one" },
  { text: "No solution: the determinant is 0 and the two equations contradict each other", tag: "none" },
  { text: "Infinitely many solutions: the determinant is 0 and one equation is a multiple of the other", tag: "many" },
];
const systemOf = ([, p, k, c]: number[]) => {
  const kind = c % 3, e = 1 + Math.floor(c / 3);
  return { p, k, e, q: kind === 0 ? k * p + 1 : k * p, g: kind === 1 ? k * e + 1 : kind === 0 ? k * e + 1 : k * e, kind };
};
const eqText = (a: number, b: number, r: number) => `${a === 1 ? "" : a}x + ${b === 1 ? "" : b}y = ${r}`;
// form 3: n² + n + c is prime for every whole number n?
const CS3 = [5, 11, 17, 41];
const quad = (c: number) => (n: number) => n * n + n + c;
const counterOf = ([, ci, j]: number[]) => {
  const c = CS3[ci], q = quad(c);
  const bad: number[] = [];
  for (let n = 3; bad.length <= j; n++) if (!isPrime(q(n))) bad.push(n);
  const n0 = bad[j];
  // the three values of n nearest the counterexample (3 or more) that give a prime: the claim holds there
  const good: number[] = [];
  for (let d = 1; good.length < 3; d++) for (const n of [n0 - d, n0 + d]) if (good.length < 3 && n >= 3 && isPrime(q(n))) good.push(n);
  return { c, n0, opts: arrange([n0, ...good].sort((x, y) => x - y), ci + j).map((v) => ({ v })) };
};

export const B33: Def[] = [
  // ===================================================================================================== aacstr
  {
    id: "aacstr",
    arity: 3,
    title: "Quick ways to count",
    competency: CNT,
    type: "integer",
    mc: true,
    parse: none,
    reject: ([f, a, b]) => {
      const ok =
        f === 0 ? [2, 5, 10].includes(a) && b >= 2 && a * b <= (a === 10 ? 50 : 20) && b <= 10
        : f === 1 ? a >= 4 && a <= 15 && b >= 1 && b <= 4 && a + b <= 20
        : f === 2 ? a >= 1 && b >= 1 && a <= 9 && b <= 9 && Math.abs(a - b) >= 3 && a + b <= 18
        : f === 3 ? a === 0 && b >= 5 && b <= 20
        : false;
      return ok ? null : "Count in 2s or 5s up to 20 and in 10s up to 50; count on up to 20; start from the bigger of two numbers up to 9; count again (5 to 20).";
    },
    prompt: ([f, a, b]) =>
      f === 0 ? `The dots in the picture are in rows of ${a}. Count them in ${a}s. How many dots are there?`
      : f === 1 ? `There are ${a} mangoes in the bag. The dots in the picture are the mangoes next to the bag. Start at ${a} and count on. How many mangoes are there in all?`
      : f === 2 ? `You want to find ${a} + ${b} by counting on. Which number is it quickest to start from?`
      : `${name(a)} counts the dots in the picture from left to right and gets ${b}. ${name(a + 1)} counts the same dots from right to left. What number does ${name(a + 1)} get?`,
    figure: ([f, a, b]) => (f === 0 ? { type: "dots", count: a * b, perRow: a } : f === 1 ? { type: "dots", count: b } : f === 3 ? { type: "dots", count: b, perRow: b > 10 ? 10 : b } : null),
    solve: ([f, a, b]) => {
      if (f === 0) {
        // count in a's: a, 2a, 3a … one row at a time
        const steps: Step[] = [];
        let total = a;
        for (let r = 2; r <= b; r++) { steps.push(CS(`row${r}`, "add", [total, a], total + a)); total += a; }
        return { steps, answer: total };
      }
      if (f === 1) {
        const steps: Step[] = [];
        let at = a;
        for (let i = 1; i <= b; i++) { steps.push(CS(`on${i}`, "add", [at, 1], at + 1)); at++; }
        return { steps, answer: at };
      }
      if (f === 2) return { steps: [CS("bigger", "compare", [a, b], Math.max(a, b))], answer: Math.max(a, b) };
      return { steps: [CS("same", "recall", [b], b)], answer: b };
    },
    // independent: the rows times the dots in a row; the two numbers put together; the larger by comparison; the count
    validate: ([f, a, b], v) => v === (f === 0 ? a * b : f === 1 ? b + a : f === 2 ? (a > b ? a : b) : b),
    bugs: (p) => {
      const [f, a, b] = p;
      const ans = cstrAnswer(p);
      const C = CNT;
      return differ(ans, f === 0
        ? [
            { id: "counted-rows", kind: "conceptual", competency: C, says: `The rows were counted, not the dots. Each row has ${a} dots, so say ${a}, ${2 * a}, ${3 * a} … one row at a time.`, predict: b },
            { id: "one-row-short", kind: "procedural", competency: C, says: "One row was left out. Touch each row as you say its number.", predict: a * (b - 1) },
            { id: "last-in-ones", kind: "procedural", competency: C, says: `The last row was counted as 1 more instead of ${a} more.`, predict: a * (b - 1) + 1 },
          ]
        : f === 1
          ? [
              { id: "start-counts", kind: "procedural", competency: C, says: `The ${a} was counted again as the first mango. Say ${a}, then count on: ${a + 1} for the first mango outside.`, predict: a + b - 1 },
              { id: "forgot-bag", kind: "conceptual", competency: C, says: "Only the mangoes outside the bag were counted. The ones in the bag count too.", predict: b },
              { id: "one-extra", kind: "procedural", competency: C, says: "One mango was counted twice. Touch each mango once.", predict: a + b + 1 },
            ]
          : f === 2
            ? [
                { id: "first-number", kind: "conceptual", competency: C, says: `It is quicker to start from the bigger number, ${Math.max(a, b)}, and count on the smaller one. Starting from ${Math.min(a, b)} means counting on ${Math.max(a, b)}.`, predict: Math.min(a, b) },
                { id: "gave-total", kind: "conceptual", competency: C, says: "The question asks where to start counting, not the answer of the sum.", predict: a + b },
              ]
            : [
                { id: "counted-twice", kind: "procedural", competency: C, says: "One dot was counted twice. The same dots give the same number from either end.", predict: b + 1 },
                { id: "missed-one", kind: "procedural", competency: C, says: "One dot was missed. The same dots give the same number from either end.", predict: b - 1 },
              ], (v) => typeof v === "number" && v >= 0);
    },
    distractors: (p) => { const v = cstrAnswer(p); return [v + 1, v + 2, Math.max(0, v - 1)]; },
    variants: () => [],
    word: ([f, a, b]) =>
      f === 0 ? `${name(a + b)} puts sweets on ${b} plates, ${a} on each plate. ${name(a + b)} counts them in ${a}s. How many sweets are there?`
      : f === 1 ? `${name(a)} has ${a} marbles in a box and ${b} more in a hand. ${name(a)} says ${a} and counts on. How many marbles are there in all?`
      : f === 2 ? `${name(a)} has ${a} pencils and ${name(b + 3)} has ${b}. To find how many pencils they have together by counting on, which number is it quickest to start from?`
      : `${name(a)} counts the children in a line from the front and gets ${b}. ${name(a + 1)} counts the same children from the back. What number does ${name(a + 1)} get?`,
    stepWhy: (s) =>
      s.id.startsWith("row") ? ["Every row has the same number of dots, so we can say the next number in the pattern instead of counting each dot."]
      : s.id.startsWith("on") ? ["We already know how many are in the bag, so we do not count them again. We say the next number for each new mango."]
      : s.id === "bigger" ? ["Counting on from the bigger number leaves fewer numbers to count, so there is less to say and less to slip on."]
      : ["The same things give the same number however we count them, as long as we touch each one once."],
    explain: (s) =>
      s.id.startsWith("row") ? `One more row: ${s.inputs[0]} + ${s.inputs[1]} = ${s.value}`
      : s.id.startsWith("on") ? `Count on one: ${s.inputs[0]} + 1 = ${s.value}`
      : s.id === "bigger" ? `The bigger number is ${s.value}, so start there`
      : `The same dots, so the same number: ${s.value}`,
    domain: [[0, 3], [0, 15], [1, 20]],
    difficulty: ([f, a, b]) => (f === 3 ? 1 : f === 2 ? 1 : f === 0 ? (a === 2 ? 1 : 2) : b >= 3 ? 2 : 1),
    teach: {
      idea: "There are quick ways to count. When things come in equal groups, count in 2s, 5s or 10s. When you already know how many are in one part, say that number and count on. However you count, the same things give the same number.",
      method: "Choose the quick way that fits, then do it one step at a time. For groups, touch one group at a time and say the next number: 2, 4, 6, 8. To count on, say the number you know, then one more for each new thing: 7 … 8, 9, 10. To check a count, count again from the other end: the number stays the same.",
      visual: ([f, a, b]) => (f === 0 ? { type: "dots", count: a * b, perRow: a } : f === 1 ? { type: "numberline", from: Math.max(0, a - 2), to: a + b + 1, jumps: Array.from({ length: b }, (_, i) => [a + i, a + i + 1]) } : f === 2 ? { type: "numberline", from: Math.max(a, b) - 1, to: a + b + 1, jumps: Array.from({ length: Math.min(a, b) }, (_, i) => [Math.max(a, b) + i, Math.max(a, b) + i + 1]) } : { type: "dots", count: b, perRow: b > 10 ? 10 : b }),
      alternatives: [
        { id: "hop_on", title: "Hop along the number line", kind: "procedural", text: ["Put your finger on the number you know.", "Hop one step for each new thing, and say each number you land on.", "The last number you land on is how many there are."], visual: ([f, a, b]) => (f === 1 ? { type: "numberline", from: Math.max(0, a - 2), to: a + b + 1, jumps: Array.from({ length: b }, (_, i) => [a + i, a + i + 1]) } : null), applies: ([f]) => f === 1 },
        { id: "groups", title: "Count the groups, not the dots", kind: "conceptual", text: ["Look at one row. How many dots are in it?", "Say that number for the first row, then add the same again for every next row.", "Say the numbers out loud: they make a pattern."], visual: ([f, a, b]) => (f === 0 ? { type: "dots", count: a * b, perRow: a } : null), applies: ([f]) => f === 0 },
      ],
    },
    limits: "Counting in 2s and 5s up to 20 and in 10s up to 50, counting on up to 20; explaining a strategy in words is shown and practised, not marked.",
  },
  // ===================================================================================================== afwin
  {
    id: "afwin",
    arity: 4,
    title: "The winning move: answer your friend, or race to a number",
    competency: WIN,
    type: "integer",
    mc: true,
    parse: none,
    reject: ([f, n, k, t]) => {
      const ok = f === 0 ? k >= 2 && k <= 5 && n >= k + 1 && n <= 30 && n % (k + 1) === 0 && t >= 1 && t <= k
        : f === 1 ? k >= 2 && k <= 4 && n >= 10 && n <= 30 && n % (k + 1) !== 0 && t === 0
        : false;
      return ok ? null : "Piles up to 30 left as a multiple of k + 1 (k from 2 to 5); races to 10–30 saying 1 to k numbers (k from 2 to 4).";
    },
    prompt: ([f, n, k, t]) =>
      f === 0
        ? `Two players take turns to take ${upTo(k)} counters from a pile. Whoever takes the last counter wins. You have just left your friend ${n} counters. Your friend takes ${t}, which leaves the pile in the picture. How many should you take now to be sure of winning?`
        : `Two players count up from 1 in turns. On each turn a player says ${upTo(k)} numbers, going on from where the other stopped. Whoever says ${n} wins. You go first. What is the last number you should say on your first turn to be sure of winning?`,
    solve: ([f, n, k, t]) => {
      if (f === 0) return { steps: [WS("round", "add", [1, k], k + 1), WS("reply", "subtract", [k + 1, t], k + 1 - t)], answer: k + 1 - t };
      const r = n % (k + 1);
      return { steps: [WS("round", "add", [1, k], k + 1), WS("first", "remainder", [n, k + 1], r)].map((s) => (s.op === "remainder" ? { ...s, competency: divisionFiled(WIN, n, k + 1) } : s)), answer: r };
    },
    // independent: work out every position from 0 upwards (win or lose for the player to move); a right move is legal and
    // leaves the other player a losing position
    validate: ([f, n, k, t], v) => {
      if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > k) return false;
      if (f === 0) { const left = n - t; return v <= left && !winsFrom(left, k)[left - v]; }
      // saying up to v leaves the other player to reach n from v: the same as a pile of n − v
      return v < n && !winsFrom(n - v, k)[n - v];
    },
    bugs: ([f, n, k, t]) => {
      const ans = winAnswer([f, n, k, t]);
      return differ(ans, f === 0
        ? [
            { id: "copy-move", kind: "conceptual", competency: WIN, says: `Taking the same as your friend does not keep the pile safe. Make the round add up to ${k + 1}: your friend's ${t} and your ${k + 1 - t}.`, predict: t },
            { id: "take-most", kind: "conceptual", competency: WIN, says: `Taking the most you can (${k}) does not always win. Leave your friend a multiple of ${k + 1} again.`, predict: k },
            { id: "round-of-k", kind: "conceptual", competency: WIN, says: `A round is ${k + 1}, not ${k}: the smallest move and the largest move, 1 + ${k}, always fit in one round.`, predict: k - t },
          ]
        : [
            { id: "groups-of-k", kind: "conceptual", competency: WIN, says: `The safe numbers go back from ${n} in steps of ${k + 1}, not ${k}: whatever the other player says, you can finish the round of ${k + 1}.`, predict: n % k === 0 ? null : n % k },
            { id: "say-most", kind: "conceptual", competency: WIN, says: `Saying as many numbers as you can (${k}) is not a plan. Aim for a safe number: ${n}, ${n - (k + 1)}, ${n - 2 * (k + 1)} …`, predict: k },
          ], (v) => typeof v === "number" && v >= 1 && v <= 30);
    },
    distractors: ([f, n, k, t]) => { const a = winAnswer([f, n, k, t]); return Array.from({ length: k }, (_, i) => i + 1).filter((x) => x !== a).concat([k + 1]); },
    variants: () => [],
    figure: ([f, n, , t]) => (f === 0 ? { type: "dots", count: n - t, perRow: 10 } : null),
    word: ([f, n, k, t]) =>
      f === 0
        ? `${name(n)} and ${name(n + t)} play with a heap of beads. They take turns to pick up ${upTo(k)} beads, and whoever picks up the last bead wins. ${name(n)} has just left ${n} beads. ${name(n + t)} picks up ${t}. How many should ${name(n)} pick up now to be sure of winning?`
        : `${name(n)} and ${name(n + k)} race up the steps of a temple tank by counting: each turn a player climbs ${upTo(k)} steps, counting on from where the other stopped. Whoever reaches step ${n} wins. ${name(n)} goes first. On which step should ${name(n)} stop on the first turn to be sure of winning?`,
    stepWhy: (s) =>
      s.id === "round" ? ["Whatever your friend does (from 1 up to the most allowed), you can always make the two turns together add up to the same total. That total is one round."]
      : s.id === "reply" ? ["Your move finishes the round, so after your turn the pile is a multiple of the round again, and your friend is stuck in the same spot."]
      : ["Counting back from the winning number in whole rounds gives the safe numbers. What is left over at the start is how far you must go to reach the first safe number."],
    explain: (s) =>
      s.id === "round" ? `One round is the smallest move plus the largest move: 1 + ${s.inputs[1]} = ${s.value}`
      : s.id === "reply" ? `Finish the round: ${s.inputs[0]} − ${s.inputs[1]} = ${s.value}`
      : `${s.inputs[0]} ÷ ${s.inputs[1]} leaves remainder ${s.value}: say up to ${s.value}`,
    domain: [[0, 1], [3, 30], [2, 5], [0, 5]],
    difficulty: ([f, n, k]) => (f === 0 ? (k <= 3 ? 1 : 2) : n > 20 || k === 4 ? 3 : 2),
    teach: {
      idea: "Work backwards from the winning moment. A safe number is one you want to leave for your friend: from it, whatever they do, you can get back to the next safe number. The safe numbers go up in steps of one round: the smallest move plus the largest move.",
      method: "Find the round: 1 + the most you may take. After your friend's move, take enough to complete the round. At the start, take what is left over when the total is split into whole rounds.",
      visual: ([f, n, , t]) => (f === 0 ? { type: "dots", count: n - t, perRow: 10 } : null),
      alternatives: [
        { id: "small_first", title: "Play tiny games first", kind: "conceptual", text: ["Play with 1, 2, 3 … counters and write W (the player to move wins) or L (loses) under each number.", "A number is W when you can move to an L. The L numbers come every round: leave your friend an L."], visual: ([, , k]) => ({ type: "table", head: ["Counters", ...Array.from({ length: 2 * (k + 1) + 1 }, (_, i) => String(i))], rows: [["Player to move", ...Array.from({ length: 2 * (k + 1) + 1 }, (_, i) => (i % (k + 1) === 0 ? "L" : "W"))]] }) },
      ],
    },
    limits: "One pile or one count, taking or saying 1 to k each turn; the player who finishes wins. Writing the whole argument is marked by an educator.",
  },
  // ===================================================================================================== afwhy
  {
    id: "afwhy",
    arity: 3,
    title: "Who wins, and why the strategy always works",
    competency: WIN,
    type: "choice",
    parse: none,
    reject: ([f, n, k]) => {
      const ok = f === 0 ? k >= 2 && k <= 5 && n >= k + 2 && n <= 30
        : f === 1 ? k >= 2 && k <= 5 && n % (k + 1) === 0 && n >= 2 * (k + 1) && n <= 30
        : false;
      return ok ? null : "Piles of up to 30 counters, taking 1 to k (k from 2 to 5).";
    },
    choices: ([f, n, k]) => (f === 0 ? ["The player who goes first", "The player who goes second"] : arrange(WHY_REASONS(k, n), n + k).map((r) => r.text)),
    prompt: ([f, n, k]) =>
      f === 0
        ? `A pile has ${n} counters. Two players take turns to take ${upTo(k)} counters, and whoever takes the last counter wins. If both play as well as they can, who wins?`
        : `In a game, players take turns to take ${upTo(k)} counters from a pile, and whoever takes the last counter wins. Meena says: "If I leave my friend ${n} counters, I can always win." Which reason shows she is right for every move her friend can make?`,
    solve: ([f, n, k]) => {
      const r = n % (k + 1);
      const steps = [WS("round", "add", [1, k], k + 1), { ...WS("left", "remainder", [n, k + 1], r), competency: divisionFiled(WIN, n, k + 1) }];
      if (f === 0) return { steps: [...steps, WS("decide", "decide", [r], r === 0 ? 1 : 0)], answer: r === 0 ? 1 : 0 };
      const ans = arrange(WHY_REASONS(k, n), n + k).findIndex((x) => x.rule === "complete");
      return { steps: [...steps, WS("rule", "decide", [r], ans)], answer: ans };
    },
    // independent: form 0 works out every position from 0 upwards; form 1 plays each reason as a rule against every move
    // the friend can make, from the pile Meena leaves
    validate: ([f, n, k], v) => {
      if (f === 0) return v === (winsFrom(n, k)[n] ? 0 : 1);
      const r = arrange(WHY_REASONS(k, n), n + k)[v as number];
      return !!r && ruleWins(r.rule, n, k) && arrange(WHY_REASONS(k, n), n + k).filter((x) => ruleWins(x.rule, n, k)).length === 1;
    },
    bugs: ([f, n, k]) => {
      if (f === 0) {
        const second = n % (k + 1) === 0;
        return [
          second
            ? { id: "first-always", kind: "conceptual", competency: WIN, says: `Going first does not always win. ${n} is a multiple of ${k + 1}, so whatever the first player takes, the second can finish the round and keep it a multiple of ${k + 1}.`, predict: 0 }
            : { id: "groups-of-k", kind: "conceptual", competency: WIN, says: `The rounds are ${k + 1}, not ${k}. ${n} is not a multiple of ${k + 1}, so the first player takes the remainder and then finishes every round.`, predict: 1 },
        ];
      }
      const rs = arrange(WHY_REASONS(k, n), n + k);
      const at = (rule: string) => rs.findIndex((x) => x.rule === rule);
      return [
        { id: "one-game", kind: "conceptual", competency: WIN, says: "Winning one game does not show it always works. A reason must cover every move the friend could make.", predict: at("once") },
        { id: "take-most", kind: "conceptual", competency: WIN, says: `Always taking ${k} lets the friend choose the remainder. Try it: the friend can take so that you are the one left with a multiple of ${k + 1}.`, predict: at("most") },
        { id: "copy", kind: "conceptual", competency: WIN, says: `Copying the friend makes rounds of 2, 4, 6 …, not ${k + 1}. Only a full round of ${k + 1} keeps the pile safe.`, predict: at("copy") },
      ];
    },
    variants: () => [],
    figure: ([f, n]) => (f === 0 ? { type: "dots", count: n, perRow: 10 } : null),
    word: ([f, n, k]) =>
      f === 0
        ? `${name(n)} and ${name(n + k)} share a heap of ${n} tamarind seeds. Taking turns, each picks up ${upTo(k)} seeds, and whoever picks up the last seed wins. If both play as well as they can, who wins?`
        : `${name(n)} and ${name(n + 1)} play with a heap of shells: in turn each picks up ${upTo(k)} shells, and whoever picks up the last shell wins. ${name(n)} says: "If I leave you ${n} shells, I can always win." Which reason shows ${name(n)} is right for every move?`,
    stepWhy: (s) =>
      s.id === "round" ? ["Whatever one player takes, the other can make the two turns add up to the same total. That total is one round."]
      : s.id === "left" ? ["Split the pile into whole rounds. What is left over decides who can reach the safe numbers first."]
      : s.id === "decide" ? ["With nothing left over, the first player cannot reach a safe number; the second player finishes every round. With something left over, the first player takes it and is safe."]
      : ["A reason must work for every move the friend makes, not only in one game. Finishing each round is the one rule that does that."],
    explain: (s) =>
      s.id === "round" ? `One round: 1 + ${s.inputs[1]} = ${s.value}`
      : s.id === "left" ? `${s.inputs[0]} ÷ ${s.inputs[1]} leaves ${s.value}`
      : s.id === "decide" ? (s.inputs[0] === 0 ? "Nothing is left over, so the second player wins by finishing every round" : `${s.inputs[0]} is left over: the first player takes it, then finishes every round`)
      : "Finishing every round keeps the pile a multiple of the round, whatever the friend does",
    domain: [[0, 1], [4, 30], [2, 5]],
    difficulty: ([f, n, k]) => (f === 1 ? 2 : n <= 12 && k <= 3 ? 1 : 2),
    teach: {
      idea: "A strategy is a rule for every move the other player could make, not a lucky game. In a take-away game the rule is: finish each round, so the pile is a multiple of the round after your turn.",
      method: "Round = 1 + the most you may take. If the pile is a multiple of the round, the second player wins (they finish every round); otherwise the first player takes the remainder and then finishes every round.",
      visual: ([f, n]) => (f === 0 ? { type: "dots", count: n, perRow: 10 } : null),
      alternatives: [
        { id: "test_every_move", title: "Test the rule on every move", kind: "conceptual", text: ["List every move your friend could make: take 1, take 2, … up to the most.", "For each one, write the move your rule makes, and check that the round is complete.", "If every line works, the rule always wins; one game is only one line of the list."] },
      ],
    },
    limits: "One pile, take 1 to k, the last counter wins. Explaining the strategy in one's own words is marked by an educator.",
  },
  // ===================================================================================================== airrn
  {
    id: "airrn",
    arity: 2,
    title: "Irrationality proofs in numbers: the prime that clashes, and a false step",
    competency: IRR,
    type: "integer",
    mc: true,
    parse: none,
    reject: ([f, n]) => {
      const ok = f === 0 ? n >= 2 && n <= 99 && !isSquare(n) : f === 1 ? n >= 4 && n <= 100 && smallestRoot(n) < n : false;
      return ok ? null : "√n for n from 2 to 99, not a perfect square; m from 4 to 100 with a repeated prime factor.";
    },
    prompt: ([f, n]) =>
      f === 0
        ? `To prove that √${n} is irrational, suppose √${n} = a/b with a and b whole numbers with no common factor, so a² = ${n}b². Every prime occurs an even number of times in a square. Which is the smallest prime that occurs an odd number of times in the prime factorisation of ${n}, making the two sides impossible to match?`
        : `A proof says: "${n} divides a², so ${n} divides a." What is the smallest whole number a for which ${n} divides a² but ${n} does not divide a?`,
    solve: ([f, n]) => {
      if (f === 0) return { steps: [IS("factorise", "factorise", [n], factorText(n)), IS("odd", "read", [factorText(n)], oddPrime(n))], answer: oddPrime(n) };
      // each prime of n, taken half as many times as in n (rounded up): their product is the smallest a with n | a²
      const steps: Step[] = [IS("factorise", "factorise", [n], factorText(n))];
      const halves = factorPowers(n).flatMap(([p, e]) => Array(Math.ceil(e / 2)).fill(p) as number[]);
      steps.push(IS("half", "read", [factorText(n)], halves.join(" × ")));
      let a = halves[0];
      for (let i = 1; i < halves.length; i++) { steps.push(IS(`build${i}`, "multiply", [a, halves[i]], a * halves[i])); a *= halves[i]; }
      steps.push(IS("square", "multiply", [a, a], a * a), IS("check", "divide", [a * a, n], (a * a) / n), IS("answer", "read", [a], a));
      return { steps, answer: a };
    },
    // independent: form 0 takes the largest square out of n and the smallest prime left; form 1 tries a = 1, 2, 3 … in turn
    validate: ([f, n], v) => {
      if (typeof v !== "number") return false;
      if (f === 0) {
        let free = n;
        for (let d = Math.floor(Math.sqrt(n)); d >= 2; d--) if (free % (d * d) === 0) { free = free / (d * d); break; }
        for (let d = 2; d * d <= free; d++) while (free % (d * d) === 0) free /= d * d;
        let p = 2;
        while (free % p !== 0) p++;
        return v === p;
      }
      for (let a = 1; a <= n; a++) if ((a * a) % n === 0 && a % n !== 0) return v === a;
      return false;
    },
    bugs: ([f, n]) => {
      if (f === 0) {
        const small = factorPowers(n)[0][0];
        return differ(oddPrime(n), [
          { id: "smallest-factor", kind: "conceptual", competency: IRR, says: `${small} appears an even number of times in ${n} = ${factorText(n)}. The proof needs a prime that is left over when ${n} is split into a square times the rest.`, predict: small },
          { id: "n-itself", kind: "conceptual", competency: IRR, says: `The answer must be a prime. Factor ${n} and choose the smallest prime whose count is odd.`, predict: n },
        ], (v) => typeof v === "number" && v >= 2);
      }
      const a = smallestRoot(n);
      return differ(a, [
        { id: "n-itself", kind: "conceptual", competency: IRR, says: `${n} divides ${n}, so a = ${n} does not show the step is false. We need ${n} to divide a² but not a.`, predict: n },
        { id: "square-root-only", kind: "procedural", competency: IRR, says: `Each prime of ${n} = ${factorText(n)} must appear in a at least half as often as in ${n}, rounded up.`, predict: isSquare(n) ? null : Math.floor(Math.sqrt(n)) },
        { id: "rad", kind: "procedural", competency: IRR, says: `Taking each prime once is not always enough: a² must contain all of ${factorText(n)}.`, predict: factorPowers(n).reduce((x, [p]) => x * p, 1) },
      ], (v) => typeof v === "number" && v >= 1);
    },
    distractors: ([f, n]) => (f === 0 ? [2, 3, 5, 7, 11].filter((p) => p !== oddPrime(n)) : [smallestRoot(n) * 2, smallestRoot(n) + 1, n]),
    variants: () => [],
    stepWhy: (s) =>
      s.id === "factorise" ? ["Writing the number as a product of primes lets us count the copies of each prime."]
      : s.id === "odd" ? ["In a² each prime has an even count. In n × b² a prime with an odd count in n still has an odd count after adding its even count in b². The counts cannot match."]
      : s.id === "half" ? ["In a², every prime of a appears twice. So a needs each prime of the number at least half as many times, rounded up."]
      : s.id === "square" ? ["We square a to check that the number really divides a²."]
      : s.id === "check" ? ["A whole-number result shows the number divides a². Since a is smaller than the number, it cannot divide a: the step fails."]
      : s.id === "answer" ? ["This a is the smallest one: every possible a must contain at least the required number of copies of each prime, so it must be a multiple of their product."]
      : ["Multiplying the primes together builds the number a."],
    explain: (s) =>
      s.id === "factorise" ? `Prime factors: ${s.inputs[0]} = ${s.value}`
      : s.id === "odd" ? `The smallest prime that appears an odd number of times is ${s.value}`
      : s.id === "half" ? `Half of each prime's count, rounded up: ${s.value}`
      : s.id === "square" ? `a² = ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`
      : s.id === "check" ? `${s.inputs[0]} ÷ ${s.inputs[1]} = ${s.value}, a whole number`
      : s.id === "answer" ? `So a = ${s.value}`
      : `Multiply: ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`,
    domain: [[0, 1], [2, 100]],
    difficulty: ([f, n]) => (f === 0 ? (isPrime(n) ? 1 : oddPrime(n) === factorPowers(n)[0][0] ? 2 : 3) : factorPowers(n).length > 1 ? 3 : 2),
    teach: {
      idea: "If a prime divides a², it divides a: squaring doubles each prime’s count and introduces no new primes. This also works for 6. If 6 divides a², both 2 and 3 divide a, so 6 divides a. It can fail with a repeated prime factor: 4 divides 2² but does not divide 2.",
      method: "Write n as a product of primes. Choose the smallest prime with an odd count in n. Its count in n × b² is odd, whereas its count in a² is even. For a number m with a repeated prime, a = the primes of m each taken half as often (rounded up) shows 'm divides a², so m divides a' is false.",
      alternatives: [
        { id: "count_primes", title: "Count each prime twice", kind: "conceptual", text: ["Write a as a product of primes. In a² the number of copies of each prime is doubled.", "So if a prime divides a², it was already in a.", "If 6 divides a², its distinct primes 2 and 3 both divide a, so their product divides a too.", "But 4 = 2 × 2 can divide a² = 2 × 2 when a = 2: 4 does not divide 2. A number that is not prime can fail."] },
      ],
    },
    limits: "The prime the contradiction uses, and a counterexample to the step for a non-prime; a whole proof is written and marked by an educator.",
  },
  // ===================================================================================================== airrs
  {
    id: "airrs",
    arity: 4,
    title: "Irrationality proofs: the next line, and isolating the surd",
    competency: IRR,
    type: "choice",
    parse: none,
    reject: ([f, p, s, t]) => {
      const ok = f === 0 ? PRIMES_S.includes(p) && s >= 1 && s <= 6 && t === 0
        : f === 1 ? [2, 3, 5, 7].includes(p) && s >= 1 && s <= 6 && Math.abs(t) >= 2 && Math.abs(t) <= 5
        : false;
      return ok ? null : "√p for primes up to 19 (the next line), and a + b√p with p = 2, 3, 5 or 7, a from 1 to 6, b from ±2 to ±5.";
    },
    choices: ([f, p, s, t]) => (f === 0 ? nextOptions(p, s).map((o) => o.text) : isolateOptions(p, s, t).map((o) => o.text)),
    prompt: ([f, p, s, t]) =>
      f === 0
        ? `A proof that √${p} is irrational begins. ${proofLines(p).slice(0, s).map(([x], i) => `Line ${i + 1}: ${x}`).join(" ")} Which line comes next?`
        : `We know that √${p} is irrational. To prove that ${surdText(p, s, t)} is irrational, suppose ${surdText(p, s, t)} = r, where r is rational. Which line correctly makes √${p} the subject?`,
    solve: ([f, p, s, t]) => {
      if (f === 0) {
        const ans = nextOptions(p, s).findIndex((o) => o.line === s + 1);
        return { steps: [IS("given", "read", [s], proofLines(p)[s - 1][0]), IS("next", "deduce", [proofLines(p)[s - 1][0]], proofLines(p)[s][0]), IS("pick", "decide", [s + 1], ans)], answer: ans };
      }
      const ans = isolateOptions(p, s, t).findIndex((o) => o.ok);
      return { steps: [IS("subtract", "rearrange", [surdText(p, s, t), s], `${m(t)}√${p} = r − ${s}`), IS("divide", "rearrange", [`r − ${s}`, t], `√${p} = (r − ${s})/${t < 0 ? `(${m(t)})` : t}`), IS("pick", "decide", [t], ans)], answer: ans };
    },
    // independent: form 0 checks which option is a line of the proof that follows from the lines shown (and is not one of
    // them); form 1 puts r = a + b√p back into each option and keeps the one that gives √p
    validate: ([f, p, s, t], v) => {
      if (typeof v !== "number") return false;
      if (f === 0) {
        const L = proofLines(p);
        const shown = new Set(Array.from({ length: s }, (_, i) => i + 1));
        const follows = (o: Opt) => o.line !== null && !shown.has(o.line) && L[o.line - 1][1].every((d) => shown.has(d));
        const opts = nextOptions(p, s);
        return opts.filter(follows).length === 1 && !!opts[v] && follows(opts[v]);
      }
      const r = s + t * Math.sqrt(p);
      const good = isolateOptions(p, s, t).map((o) => Math.abs(o.at(r) - Math.sqrt(p)) < 1e-9);
      return good.filter(Boolean).length === 1 && good[v] === true;
    },
    bugs: ([f, p, s, t]) => {
      if (f === 0) {
        const opts = nextOptions(p, s);
        const at = (pred: (o: Opt) => boolean) => opts.findIndex(pred);
        return [
          { id: "skipped-step", kind: "procedural", competency: IRR, says: s <= 5 ? "That line is true, but it needs a line that has not been written yet. Each line must follow from the lines above it." : "That line was already written. The proof needs the next new step: the clash.", predict: at((o) => o.line !== null && o.line !== s + 1) },
          { id: "slip", kind: "procedural", competency: IRR, says: s === 1 ? "Squaring a/b gives a²/b²: both top and bottom are squared." : s === 2 ? `a² = ${p}b² shows ${p} divides a², not b². b comes later.` : s === 3 ? `"${p} divides a" means a = ${p} × (a whole number).` : s === 4 ? `(${p}c)² is ${p}c × ${p}c = ${p * p}c²: the ${p} is squared too.` : s === 5 ? `b² = ${p}c² says ${p} divides b²; it does not say b = ${p}c.` : `${p} dividing both a and b clashes with "no common factor": that proves √${p} is irrational, not rational.`, predict: at((o) => o.line === null && !o.text.startsWith("So √")) },
          { id: "jump-to-end", kind: "conceptual", competency: IRR, says: "A proof by contradiction does not end by deciding √p is rational; it ends by reaching something impossible, which shows the assumption was false.", predict: at((o) => o.text.startsWith("So √")) },
        ];
      }
      const opts = isolateOptions(p, s, t);
      const at = (pre: string) => opts.findIndex((o) => o.text.startsWith(`√${p} = ${pre}`));
      return [
        { id: "sign-slip", kind: "procedural", competency: IRR, says: `Moving ${s} to the other side subtracts it: ${t}√${p} = r − ${s}.`, predict: at(`(r + ${s})`) },
        { id: "order-slip", kind: "procedural", competency: IRR, says: `It is r − ${s}, not ${s} − r: ${s} is taken away from both sides.`, predict: at(`(${s} − r)`) },
        { id: "multiply-not-divide", kind: "procedural", competency: IRR, says: `√${p} is multiplied by ${t}, so divide by ${t} to undo it.`, predict: opts.findIndex((o) => !o.text.includes("/")) },
      ];
    },
    variants: () => [],
    word: ([f, p, s, t]) =>
      f === 0
        ? `Kavya is checking a classmate's proof that √${p} is irrational. It begins. ${proofLines(p).slice(0, s).map(([x], i) => `Line ${i + 1}: ${x}`).join(" ")} Which line should come next?`
        : `Imran wants to show that the value of ${surdText(p, s, t)} is irrational, given that √${p} is irrational. He supposes the expression equals a rational number r. Which line correctly makes √${p} the subject?`,
    stepWhy: (s) =>
      s.id === "given" ? ["Each new line of a proof may only use the lines already written, so we start from the last one."]
      : s.id === "next" ? ["The next line is the one that follows from what is already written, with no gap and no slip."]
      : s.id === "subtract" ? ["To get √p by itself we undo what was done to it, in reverse order: first the number added, then the multiplying."]
      : s.id === "divide" ? ["√p is multiplied by a number, so dividing both sides by it leaves √p alone."]
      : ["Compare the line we worked out with the options and choose the one that matches."],
    explain: (s) =>
      s.id === "given" ? `The last line so far: ${s.value}`
      : s.id === "next" ? `It follows: ${s.value}`
      : s.id === "subtract" ? `Take ${s.inputs[1]} from both sides: ${s.value}`
      : s.id === "divide" ? `Divide both sides by ${m(Number(s.inputs[1]))}: ${s.value}`
      : "Choose that line",
    domain: [[0, 1], [2, 19], [1, 6], [-5, 5]],
    difficulty: ([f, , s, t]) => (f === 0 ? (s <= 2 ? 1 : s <= 4 ? 2 : 3) : t < 0 ? 3 : 2),
    teach: {
      idea: "Every line of a proof must follow from the lines above it. In the proof for √p the chain is: assume a/b in lowest terms, square, p divides a, a = pc, p divides b, and the clash with 'no common factor'.",
      method: "To prove a + b√p irrational, suppose it equals a rational r, make √p the subject (subtract a, then divide by b), and say why (r − a)/b is rational: that would make √p rational, which is false.",
      alternatives: [
        { id: "line_by_line", title: "What does each line need?", kind: "procedural", text: ["For each line, ask: which earlier line does it use?", "Squaring needs line 1; 'p divides a' needs a² = pb²; 'p divides b' needs b² = pc².", "A line whose reason is not yet written cannot come next."] },
      ],
    },
    limits: "The proof for √p (p prime) line by line, and isolating √p in a + b√p; writing the whole proof is marked by an educator.",
  },
  // ===================================================================================================== asjust
  {
    id: "asjust",
    arity: 4,
    title: "Justify a step in a multi-concept solution",
    competency: SYN,
    type: "choice",
    parse: none,
    reject: ([f, a, b, c]) => {
      const ok = f === 0 ? a >= 1 && a <= 4 && (b === 0 || b === 1) && c >= -5 && c <= 5
        : f === 1 ? a >= 2 && a <= 6 && b >= 1 && b <= 10 && b !== a && 2 * b !== a && c === 0
        : f === 2 ? a >= 1 && a <= 5 && b >= 2 && b <= 4 && c >= 0 && c <= 8
        : f === 3 ? a >= 0 && a <= 3 && b >= 0 && b <= 2 && c === 0
        : false;
      return ok ? null : "Stationary points of x³ − 3a²x + c; area under x(x − a); a 2 × 2 system; n² + n + c.";
    },
    choices: (p) => {
      const [f, a, b, c] = p;
      if (f === 0) return arrange(STATIONARY, a + b + c).map((w) => w.text);
      if (f === 1) return arrange(areaPlans(a, b), a + b).map((w) => w.text);
      if (f === 2) return arrange(SYSTEM, a + b + c).map((w) => w.text);
      return counterOf(p).opts.map((o) => `n = ${o.v}`);
    },
    prompt: (p) => {
      const [f, a, b, c] = p;
      if (f === 0) { const x0 = b === 0 ? a : -a; return `A solution studies f(x) = ${polyText(a, c)}. It finds f′(x) = 3x² − ${3 * a * a}, which is 0 at x = ${a} and x = −${a}. What does f have at x = ${m(x0)}, and what is the correct reason?`; }
      if (f === 1) return `A solution must find the area between the curve y = x(x − ${a}) and the x-axis from x = 0 to x = ${b}. Which plan is correct, with the right reason?`;
      if (f === 2) { const s = systemOf(p); return `A solution looks at the equations ${eqText(1, s.p, s.e)} and ${eqText(s.k, s.q, s.g)}. Which conclusion is correct, with the right reason?`; }
      const { c: cc } = counterOf(p);
      return `A student checks n = 0, 1 and 2 and claims: "n² + n + ${cc} is prime for every whole number n." Which value of n shows the claim is false?`;
    },
    solve: (p) => {
      const [f, a, b, c] = p;
      if (f === 0) {
        const x0 = b === 0 ? a : -a;
        const ans = arrange(STATIONARY, a + b + c).findIndex((w) => w.tag === (x0 > 0 ? "min-second" : "max-second"));
        return { steps: [YS("second", "differentiate", [`3x² − ${3 * a * a}`], "6x"), YS("six", "multiply", [3, 2], 6), YS("at", "multiply", [6, x0], 6 * x0), YS("sign", "compare", [6 * x0, 0], x0 > 0 ? "positive" : "negative"), YS("decide", "decide", [6 * x0], x0 > 0 ? "a local minimum, because f″ is positive there" : "a local maximum, because f″ is negative there")], answer: ans };
      }
      if (f === 1) {
        const ans = arrange(areaPlans(a, b), a + b).findIndex((w) => w.tag === (b > a ? "split" : "below"));
        return { steps: [YS("roots", "solve", [`x(x − ${a}) = 0`], `x = 0 or x = ${a}`), YS("sign", "compare", [b, a], b > a ? `the curve crosses the axis at x = ${a}` : `the curve stays below the axis up to x = ${b}`), YS("decide", "decide", [b, a], b > a ? `split at x = ${a} and count the part below the axis as positive` : `the area is −∫₀^${b} y dx, as the curve is below the axis all the way`)], answer: ans };
      }
      if (f === 2) {
        const s = systemOf(p);
        const det = s.q - s.p * s.k;
        const tag = det !== 0 ? "one" : s.g === s.k * s.e ? "many" : "none";
        const ans = arrange(SYSTEM, a + b + c).findIndex((w) => w.tag === tag);
        return { steps: [YS("pq", "multiply", [s.p, s.k], s.p * s.k), YS("det", "subtract", [s.q, s.p * s.k], det), ...(det === 0 ? [YS("scale", "multiply", [s.e, s.k], s.e * s.k), YS("compare", "compare", [s.e * s.k, s.g], s.e * s.k === s.g ? "the same" : "different")] : []), YS("decide", "decide", [det], tag === "one" ? "exactly one solution, because the determinant is not 0" : tag === "many" ? "infinitely many solutions: one equation is a multiple of the other" : "no solution: the equations contradict each other")], answer: ans };
      }
      const { c: cc, n0, opts } = counterOf(p);
      const ans = opts.findIndex((o) => o.v === n0);
      const sq = n0 * n0;
      return { steps: [YS("square", "multiply", [n0, n0], sq), YS("plus-n", "add", [sq, n0], sq + n0), YS("plus-c", "add", [sq + n0, cc], sq + n0 + cc), YS("factor", "factorise", [sq + n0 + cc], factorText(sq + n0 + cc)), YS("decide", "decide", [n0], `n = ${n0} breaks the claim`)], answer: ans };
    },
    // independent, by a different method for each kind: compare f near x₀ and take a second difference; integrate |y|
    // numerically and compare with each plan; solve the system by elimination; test each n for a factor
    validate: (p, v) => {
      if (typeof v !== "number") return false;
      const [f, a, b, c] = p;
      if (f === 0) {
        const x0 = b === 0 ? a : -a, g = cubic(a, c), h = 1e-3;
        const isMin = g(x0 - h) > g(x0) && g(x0 + h) > g(x0), isMax = g(x0 - h) < g(x0) && g(x0 + h) < g(x0);
        const second = (g(x0 + h) - 2 * g(x0) + g(x0 - h)) / (h * h);
        const w = arrange(STATIONARY, a + b + c)[v];
        if (!w) return false;
        const [kind, reason] = w.tag.split("-");
        return reason === "second" && ((kind === "min" && isMin && second > 0) || (kind === "max" && isMax && second < 0));
      }
      if (f === 1) {
        // where y changes sign on (0, b), found by bisection; |y| integrated piece by piece
        const y = (x: number) => x * (x - a);
        const cuts = [0];
        for (let i = 1; i <= 200; i++) {
          let lo = (b * (i - 1)) / 200, hi = (b * i) / 200;
          if (y(hi) === 0 && hi < b) cuts.push(hi);
          else if (y(lo) * y(hi) < 0) { for (let r = 0; r < 80; r++) { const mid = (lo + hi) / 2; if (y(lo) * y(mid) <= 0) hi = mid; else lo = mid; } cuts.push((lo + hi) / 2); }
        }
        cuts.push(b);
        let area = 0;
        for (let i = 1; i < cuts.length; i++) area += Math.abs(simpson(y, cuts[i - 1], cuts[i], 400));
        const plans = arrange(areaPlans(a, b), a + b);
        const ok = plans.map((w) => Math.abs(w.value() - area) < 1e-6);
        // the plan's reason must also be true: the curve's sign on (0, b) as it says
        const below = (x: number) => x * (x - a) < 0;
        const crosses = below(Math.min(a, b) / 2) && b > a && !below((a + b) / 2);
        const tag = plans[v]?.tag;
        return ok.filter(Boolean).length === 1 && ok[v] && (tag === "split" ? crosses : tag === "below" ? below(b / 2) && b < a : false);
      }
      if (f === 2) {
        const s = systemOf(p);
        // elimination: take k × (first) from the second
        const yCoef = s.q - s.k * s.p, rhs = s.g - s.k * s.e;
        const tag = yCoef !== 0 ? "one" : rhs === 0 ? "many" : "none";
        return arrange(SYSTEM, a + b + c)[v]?.tag === tag;
      }
      const { c: cc, opts } = counterOf(p);
      const composite = (x: number) => { for (let d = 2; d < x; d++) if (x % d === 0) return true; return false; };
      const bad = opts.map((o) => composite(o.v * o.v + o.v + cc));
      return bad.filter(Boolean).length === 1 && bad[v] === true;
    },
    bugs: (p) => {
      const [f, a, b, c] = p;
      if (f === 0) {
        const opts = arrange(STATIONARY, a + b + c), at = (t: string) => opts.findIndex((w) => w.tag === t);
        const x0 = b === 0 ? a : -a;
        return [
          { id: "first-derivative-enough", kind: "conceptual", competency: SYN, says: "f′ = 0 only says the tangent is flat. It can be a maximum, a minimum or neither; the sign of f″ there decides.", predict: at(x0 > 0 ? "min-first" : "max-first") },
          { id: "wrong-kind", kind: "conceptual", competency: SYN, says: "f″ > 0 means the curve bends upwards like a cup: a minimum. f″ < 0 bends downwards: a maximum.", predict: at(x0 > 0 ? "max-second" : "min-second") },
          { id: "flat-means-max", kind: "conceptual", competency: SYN, says: "A flat tangent is not always the top of a hill. Check the sign of f″ before naming it.", predict: at(x0 > 0 ? "max-first" : "min-first") },
        ];
      }
      if (f === 1) {
        const opts = arrange(areaPlans(a, b), a + b), at = (t: string) => opts.findIndex((w) => w.tag === t);
        return [
          { id: "integral-is-area", kind: "conceptual", competency: SYN, says: "An integral counts the part below the x-axis as negative. Area is never negative, so find where the curve is below the axis first.", predict: at("as-is") },
          { id: "drop-below", kind: "conceptual", competency: SYN, says: "The part below the x-axis still has area. Count it as a positive amount.", predict: at("above-only") },
          b > a
            ? { id: "all-below", kind: "procedural", competency: SYN, says: `y = x(x − ${a}) is 0 at x = ${a}; after that both factors are positive, so the curve is above the axis.`, predict: at("below") }
            : { id: "split-outside", kind: "procedural", competency: SYN, says: `The curve crosses the axis at x = ${a}, which is beyond ${b}. On 0 to ${b} it is below the axis the whole way, so there is nothing to split.`, predict: at("split") },
        ];
      }
      if (f === 2) {
        const opts = arrange(SYSTEM, a + b + c), at = (t: string) => opts.findIndex((w) => w.tag === t);
        const s = systemOf(p);
        const kind = s.kind;
        return [
          kind === 0
            ? { id: "det-zero-guess", kind: "conceptual", competency: SYN, says: "Work out the determinant before deciding: here it is not 0, so the lines cross once.", predict: at("none") }
            : { id: "det-zero-is-none", kind: "conceptual", competency: SYN, says: "A determinant of 0 alone does not decide between no solution and infinitely many. Compare the right-hand sides too.", predict: at(kind === 1 ? "many" : "none") },
          { id: "always-one", kind: "conceptual", competency: SYN, says: "Two equations in two unknowns do not always have exactly one solution: check the determinant.", predict: kind === 0 ? null : at("one") },
        ].filter((x) => x.predict !== null) as Bug[];
      }
      const { c: cc, opts, n0 } = counterOf(p);
      const small = opts.findIndex((o) => o.v < n0);
      return [
        { id: "first-prime-check", kind: "conceptual", competency: SYN, says: `That n gives a prime, so it agrees with the claim. Look for an n where n² + n + ${cc} has a factor.`, predict: small >= 0 ? small : null },
      ];
    },
    variants: () => [],
    word: (p) => {
      const [f, a, b, c] = p;
      if (f === 0) { const x0 = b === 0 ? a : -a; return `A firm models its daily cost (in thousands of rupees) by f(x) = ${polyText(a, c)}, for a setting x of its machine. An analyst finds f′(x) = 3x² − ${3 * a * a}, which is 0 at x = ${a} and x = −${a}. What does f have at x = ${m(x0)}, and what is the correct reason?`; }
      if (f === 1) return `A landscape designer draws a pond's edge as y = x(x − ${a}) (metres), with the bank along the x-axis, from x = 0 to x = ${b}. To find the area between the edge and the bank, which plan is correct, with the right reason?`;
      if (f === 2) { const s = systemOf(p); return `At a school fair, x is the price of a juice and y the price of a samosa (in rupees). One stall's record gives ${eqText(1, s.p, s.e)}; another's gives ${eqText(s.k, s.q, s.g)}. Which conclusion about the prices is correct, with the right reason?`; }
      const { c: cc } = counterOf(p);
      return `Lakshmi notices that n² + n + ${cc} is prime for n = 0, 1 and 2, and says it is prime for every whole number n. Which value of n shows she is wrong?`;
    },
    stepWhy: (s) =>
      s.id === "second" ? ["The second derivative tells us which way the curve bends at a flat point: up like a cup, or down like a hill."]
      : s.id === "six" ? ["Differentiating 3x² brings the power 2 down to multiply the 3."]
      : s.id === "at" ? ["We need the second derivative at this very point, so we put the value of x into 6x."]
      : s.id === "sign" && typeof s.value === "string" && s.value.includes("axis") ? ["Where y is below the x-axis, the integral counts that part as negative, so we must know where the curve crosses."]
      : s.id === "sign" ? ["A positive second derivative means a minimum and a negative one a maximum; the reason must be the sign, not only that f′ is 0."]
      : s.id === "roots" ? ["The curve meets the x-axis where y = 0. Between those points it is on one side of the axis."]
      : s.id === "pq" || s.id === "det" ? ["The determinant tells whether the two lines cross at exactly one point (not 0) or are parallel or the same line (0)."]
      : s.id === "scale" || s.id === "compare" ? ["When the determinant is 0 the left sides are multiples of each other; comparing the right sides tells parallel lines (no solution) from the same line (infinitely many)."]
      : s.id === "square" || s.id === "plus-n" || s.id === "plus-c" ? ["To test the claim at one value of n we work out the number n² + n + c."]
      : s.id === "factor" ? ["A number with a factor other than 1 and itself is not prime, so this one value breaks the claim. A few checks that work prove nothing; one that fails disproves it."]
      : ["Choose the option whose conclusion and reason both match what we have worked out."],
    explain: (s) =>
      s.id === "second" ? `Differentiate again: f″(x) = ${s.value}`
      : s.id === "six" ? `3 × 2 = ${s.value}`
      : s.id === "at" ? `f″ at this point: ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`
      : s.id === "sign" && s.op === "compare" && typeof s.value === "string" && (s.value === "positive" || s.value === "negative") ? `So f″ is ${s.value} there`
      : s.id === "sign" ? `Compare: ${s.value}`
      : s.id === "roots" ? `The curve meets the axis where ${s.value}`
      : s.id === "pq" ? `The y-coefficient of the first equation times the x-coefficient of the second: ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`
      : s.id === "det" ? `Determinant = 1 × ${s.inputs[0]} − ${s.inputs[1]} = ${s.value}`
      : s.id === "scale" ? `The first equation times ${s.inputs[1]} has right side ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`
      : s.id === "compare" ? `The right sides are ${s.value}`
      : s.id === "square" ? `n × n = ${s.inputs[0]} × ${s.inputs[1]} = ${s.value}`
      : s.id === "plus-n" ? `Add n: ${s.inputs[0]} + ${s.inputs[1]} = ${s.value}`
      : s.id === "plus-c" ? `Add ${s.inputs[1]}: ${s.inputs[0]} + ${s.inputs[1]} = ${s.value}`
      : s.id === "factor" ? `${s.inputs[0]} = ${s.value}, so it is not prime`
      : `So: ${s.value}`,
    domain: [[0, 3], [0, 6], [0, 10], [-5, 8]],
    difficulty: ([f]) => (f === 3 ? 1 : f === 0 ? 2 : 3),
    teach: {
      idea: "A solution that joins several ideas is only as good as the reason for each step. Name the rule that makes the step true: the sign of f″ for a maximum or minimum, the sign of y for an area, the determinant and the right-hand sides for a system. A few examples that work never prove a claim for all cases; one that fails disproves it.",
      method: "For each step ask: which rule allows it, and is that rule's condition true here? Work the condition out (f″ at the point, where y changes sign, the determinant, a factor) and keep the option whose conclusion and reason both fit.",
      alternatives: [
        { id: "check_the_condition", title: "Check the rule's condition", kind: "conceptual", text: ["Every rule has a condition: f″(x₀) > 0 for a minimum, y ≥ 0 for ∫ to be the area, det ≠ 0 for one solution.", "Work the condition out with the numbers of the question.", "A reason whose condition you have not checked is not a reason."] },
      ],
    },
    limits: "Choosing the justified step in four kinds of Class 12 solution; writing a full justification in words is marked by an educator.",
  },
];
