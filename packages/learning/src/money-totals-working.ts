/** Checks authored money working against the question itself, independently of the blueprint's written steps.
 * The existing solver and scorer stay authoritative for answers; this contract also checks every running total,
 * the coin counts, and the exact collection or jumps shown to the child. It does not approve the explanation. */
import type { Module, Screen, Strategy } from "./content";
import { inPool, phaseOf, problemKeyOf, problemOf, type Problem } from "./families";
import { moneyCollectionAliases } from "./teaching-exposure";

/** Static assessment freshness must compare actual coins, including those taught by the chapter's other families. */
export function moneyTotalsAssessmentProblems(m: Module, s: Strategy): string[] {
  if (m.competency !== "MATH.measurement.money-totals" || !m.chapterRecheck ||
      !["chapter", "check_what_it_uses", "spot_the_mistake"].includes(s.id)) return [];
  const shown = new Set(moneyCollectionAliases([...m.chapter, ...m.strategies.flatMap(st => st.screens)]).map(problemKeyOf));
  return [["guided",s.guided],["check",s.check]].filter(([,id]) => shown.has(problemKeyOf(id)))
    .map(([label]) => `${label} repeats a worked money collection under another question ID`);
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const additions = (xs: number[], start = 0): string[] => {
  const out: string[] = [];
  for (const value of xs) { out.push(`₹${start} + ₹${value} = ₹${start + value}`); start += value; }
  return out;
};
const sums = (text: string) => [...text.matchAll(/₹(\d+)/g)].map(m => Number(m[1]));

export function moneyTotalsWorkingProblems(screen: Screen, strategy: Strategy, p: Problem): string[] {
  const issues: string[] = [];
  const part = strategy.screens.indexOf(screen);
  const chapter = strategy.id === "chapter";
  if (!["chapter", "check_what_it_uses", "spot_the_mistake"].includes(strategy.id) ||
      screen.working?.lesson !== strategy.id || screen.working.part !== part)
    issues.push("the working must belong to this lesson and screen in order");
  if (strategy.screens.some((sc, i) => sc.working?.lesson !== strategy.id || sc.working.part !== i))
    issues.push("every screen needs its ordered working marker");
  if (chapter && (!same(strategy.screens.map(sc => problemOf(sc.instance ?? "")?.family),
    ["aamoney", "aamake", "aamake", "aaways", "aaways", "abcost"]) ||
    strategy.screens[3]?.instance !== strategy.screens[4]?.instance ||
    problemOf(strategy.screens[1]?.instance ?? "")?.params[1] !== 0 ||
    !problemOf(strategy.screens[2]?.instance ?? "")?.params[1]))
    issues.push("the chapter must teach totals, both making cases, both equal collections, and two prices");
  if (!chapter && (strategy.screens.length !== 1 || p.family !== "aamoney"))
    issues.push("this repair lesson must teach one money-total example");

  let asked = p.family === "aamake" ? p.prompt.replace(/ \([^)]*\)/g, "").trim() : p.prompt;
  let lines: string[] = [];
  let items: number[] | null = null;
  const w = screen.widget;
  if (p.family === "aamoney") {
    items = p.figure?.type === "coins" ? p.figure.items as number[] : null;
    if (items) {
      lines = additions(items);
      if (String(total(items)) !== p.answer) issues.push("the collection must give the checked answer");
      if (total(items) > 20) issues.push("introductory examples must stay within twenty rupees");
    }
  } else if (p.family === "aamake") {
    const [amount, bi, ci] = p.params, start = [0, 10, 20, 50][bi], coin = [1, 2, 5, 10][ci];
    const count = (amount - start) / coin;
    if (amount > 20) issues.push("introductory examples must stay within twenty rupees");
    items = [...(start ? [start] : []), ...Array<number>(count).fill(coin)];
    lines = [...(start ? [`Start with ₹${start}.`] : []), ...additions(Array<number>(count).fill(coin), start)
      .map((line, i) => `Coin ${i + 1}: ${line}`), `${count} ₹${coin} coins ${start ? "were added." : `make ₹${amount}.`}`];
    if (String(count) !== p.answer) issues.push("the final answer must count the added coins, not rupees");
  } else if (p.family === "aaways") {
    const shown = p.figure?.type === "coins" ? p.figure.items as number[] : [];
    const right = p.options?.["ABCD".indexOf(p.answer)];
    if (!right || !shown.length) issues.push("the equivalent collection must be the checked option");
    items = part === 3 ? shown : sums(right ?? "");
    if (part === 4) asked = `How much is ${items.map(n => `₹${n}`).join(" + ")} altogether?`;
    lines = [...additions(items), `This collection makes ₹${total(items)}.`];
    if (total(items) !== total(shown)) issues.push("the two pictures must make the same amount");
    if (total(items) > 20) issues.push("introductory examples must stay within twenty rupees");
  } else if (p.family === "abcost") {
    const [a, b] = p.params, start = Math.max(a, b), extra = Math.min(a, b);
    lines = [`Start at ₹${start}.`, ...additions(Array<number>(extra).fill(1), start), `₹${start} + ₹${extra} = ₹${start + extra}`];
    const jumps = Array.from({ length: extra }, (_, i) => [start + i, start + i + 1]);
    if (w?.type !== "numberline" || w.from !== start || w.to !== start + extra || w.step !== 1 || w.fontSize !== 24 ||
        !same(w.ticks, Array.from({ length: extra + 1 }, (_, i) => start + i)) ||
        !same(w.jumps, jumps) || !same(w.jumpLabels, Array(extra).fill("+₹1")))
      issues.push("the prices picture must count on from the larger price, one rupee per jump");
    if (String(start + extra) !== p.answer) issues.push("the two prices must give the checked answer");
  } else issues.push("unsupported kind of money working");
  if (!same(screen.math, [asked, ...lines])) issues.push("the question and every running total must match in order");
  if (items && (w?.type !== "coins" || !same(w.items, items) || w.fontSize !== 22)) issues.push("the picture must show exactly this collection with readable values");
  if (screen.why?.length !== lines.length || screen.why.some(s => !s.trim())) issues.push("each line needs a reason");
  if (!inPool(p.id)) issues.push("the example must be released");

  const shownKeys = new Set(strategy.screens.flatMap(sc => sc.instance ? [problemKeyOf(sc.instance)] : []));
  const assessment = [strategy.guided, strategy.check];
  if (new Set(assessment.map(problemKeyOf)).size !== 2 || assessment.some(id => shownKeys.has(problemKeyOf(id))))
    issues.push("guided and check questions must be fresh, distinct problems");
  for (const [id, phase] of [[strategy.guided, "practice"], [strategy.check, "check"]] as const) {
    const task = problemOf(id);
    if (task?.family !== "aamoney" || !inPool(id) || phaseOf(id) !== phase) {
      issues.push(`the ${phase} question must use the released money-total partition`); continue;
    }
    const count = task.bugs.find(b => b.id === "count-coins")?.predict;
    const missed = task.bugs.find(b => b.id === "missed-one")?.predict;
    if (typeof count !== "number" || typeof missed !== "number" || new Set([Number(task.answer), count, missed]).size !== 3)
      issues.push(`the ${phase} question must distinguish counting pieces from leaving one out`);
    if (Number(task.answer) > 20) issues.push("introductory checks must stay within twenty rupees");
  }
  return issues;
}
