/**
 * pythagoras-reconstruction@1 (2026-12-18): what counts as teaching evidence for a Pythagoras lesson, worked out again here
 * from the numbers, independently of the families' own solvers. Used by the Pythagoras tests and their negative controls.
 *
 * A method counts as taught by a lesson only when a screen of that lesson is about a question needing the method (its
 * instance), and that screen's working is a complete, arithmetically true calculation that ends on the question's own
 * answer. A method name in the map, a screen title, a formula or a sentence is not enough.
 */
import { question, type Module, type Screen, type Strategy } from "../../../packages/learning/src/content";
import { problemKeyOf, problemOf } from "../../../packages/learning/src/families";
import { conditionallyCovered, methodRequirements } from "../../../packages/learning/src/method-alignment";
import { scaledTriple } from "../../../packages/learning/src/pythagoras-triples";

const num = (t: string) => Number(t.replace(/,/g, ""));
/** The value of a chain link such as "6 × 6 + 8 × 8" or "√1296": × and ÷ before + and −. null if it is not one. */
export function evaluate(expr: string): number | null {
  const t = expr.trim();
  if (!/^[√\d,.\s×÷+−-]+$/.test(t) || !/\d/.test(t)) return null;
  const terms = t.split(/\s[+−-]\s/), signs = [1, ...[...t.matchAll(/\s([+−-])\s/g)].map((m) => (m[1] === "+" ? 1 : -1))];
  let total = 0;
  for (let i = 0; i < terms.length; i++) {
    const factors = terms[i].split(/\s*([×÷])\s*/);
    let v = 1, op = "×";
    for (const f of factors) {
      if (f === "×" || f === "÷") { op = f; continue; }
      const x = f.trim().startsWith("√") ? Math.sqrt(num(f.trim().slice(1))) : num(f.trim());
      if (!Number.isFinite(x)) return null;
      v = op === "×" ? v * x : v / x;
    }
    total += signs[i] * v;
  }
  return total;
}
const LINK = String.raw`√?\d[\d,]*(?:\s*[×÷+−]\s*√?\d[\d,]*)*`;
/** Every "a = b = c" chain of numbers in a line, and every "a is not b" claim, checked: the false ones. */
export function falseClaims(line: string): string[] {
  const bad: string[] = [];
  for (const m of line.matchAll(new RegExp(`(?<![A-Za-z²³)]\\s*[−+×÷]\\s*)(?<![\\dA-Za-z²³])${LINK}(?:\\s*=\\s*${LINK})+`, "g"))) {
    const vals = m[0].split(/\s*=\s*/).map(evaluate);
    if (vals.some((v) => v === null) || vals.some((v) => Math.abs(v! - vals[0]!) > 1e-9)) bad.push(m[0]);
  }
  for (const m of line.matchAll(/(\d[\d,]*) is not (\d[\d,]*)/g)) if (num(m[1]) === num(m[2])) bad.push(m[0]);
  for (const m of line.matchAll(/(\d[\d,]*), not (?:[\d×\s]+= )?(\d[\d,]*)/g)) if (num(m[1]) === num(m[2])) bad.push(m[0]);
  return bad;
}
/** The question's answer as the working should end on it: the number, or for a yes/no choice the words. */
const answerWords = (id: string): RegExp => {
  const q = question(id), p = problemOf(id.replace(/:(mc|w)$/, ""))!;
  if (q.type === "choice") { const text = (q.options ?? [])["ABCD".indexOf(q.answer)] ?? ""; return /not/.test(text) ? /\bnot right-angled\b/ : /(?<!not )\bright-angled\b/; }
  return new RegExp(`(^|[^\\d])${p.answer}( cm|\\.|$|[^\\d])`);
};
/** problems with a screen as a worked example of its own question */
export function workedProblems(sc: Screen): string[] {
  const out: string[] = [];
  if (!sc.instance || !problemOf(sc.instance.replace(/:(mc|w)$/, ""))) return ["no question of its own"];
  const lines = sc.math ?? [];
  if (lines.length < 3) out.push("fewer than three lines of working");
  if (lines[0] !== question(sc.instance).prompt) out.push("the working does not start from its own question");
  for (const l of lines) out.push(...falseClaims(l).map((c) => `false: ${c}`));
  if (!lines.slice(1).some((l) => answerWords(sc.instance!).test(l))) out.push("the working never reaches the question's answer");
  const w = sc.widget as { type?: string; kind?: string; a?: number; b?: number; ask?: string } | undefined;
  if (w?.type === "scene" && w.kind === "squares") {
    const p = problemOf(sc.instance)!;
    if (p.family !== "ahpyth" || w.a !== p.params[0] || w.b !== p.params[1] || w.ask !== ["c", "a", "b"][p.params[2]]) out.push("its squares picture is of another triangle or asks another side");
  }
  return out;
}
/** The methods a lesson shows a complete worked example of (the requirement of each sound worked screen's question). */
export function demonstrated(s: Strategy): Set<string> {
  const out = new Set<string>();
  for (const sc of s.screens) {
    if (!sc.instance || workedProblems(sc).length) continue;
    for (const r of methodRequirements(sc.instance) ?? []) {
      out.add(r);
      const p = problemOf(sc.instance.replace(/:(mc|w)$/, ""))!;
      if (p.family === "ahpyth" && scaledTriple(p.params[0], p.params[1]) && /\d+ = \d+ × \d+/.test((sc.math ?? []).join(" "))) out.add(r.replace("ahpyth:", "triple-scale:"));
    }
  }
  return out;
}
/** Methods a lesson's map declares that it does not demonstrate (empty: every declared method has its worked example). */
export const undemonstrated = (declared: readonly string[], s: Strategy) => { const d = demonstrated(s); return declared.filter((x) => !d.has(x)); };
/** Whether a question is covered by a list of methods (the map, or what was demonstrated). */
export const coveredBy = (methods: readonly string[], id: string) => (methodRequirements(id) ?? ["?"]).every((x) => methods.includes(x) || conditionallyCovered(methods, x, id));
/** The triangle a question is about (any family), as its sorted sides: for semantic duplicates across families. */
export function triangleOf(id: string): string | null {
  const p = problemOf(id.replace(/:(mc|w)$/, ""));
  if (!p) return null;
  if (p.family === "ahpyth") { const [a, b] = p.params; return [a, b, Math.round(Math.hypot(a, b))].join("-"); }
  const nums = (question(id).prompt.match(/(\d+) cm/g) ?? []).map((x) => parseInt(x, 10));
  if (p.family === "ahconv" && nums.length === 3) return [...nums].sort((x, y) => x - y).join("-");
  if (p.family === "ahgen") { const [mode, m, n] = p.params; const t = mode <= 1 ? [2 * m, m * m - 1, m * m + 1] : [m * m - n * n, 2 * m * n, m * m + n * n]; return t.sort((x, y) => x - y).join("-"); }
  return null;
}
/** Freshness problems of one lesson: its examples, guided and check questions must be different problems and triangles. */
export function freshnessProblems(m: Module, s: Strategy): string[] {
  const ids = [...new Set(s.screens.map((x) => x.instance).filter((x): x is string => !!x)), s.guided, s.check];
  const out: string[] = [];
  const keys = ids.map(problemKeyOf), tris = ids.map(triangleOf);
  keys.forEach((k, i) => keys.indexOf(k) !== i && out.push(`${ids[i]} repeats a problem`));
  tris.forEach((t, i) => t && tris.indexOf(t) !== i && out.push(`${ids[i]} repeats the triangle ${t}`));
  const followUps = [...m.diagnostics, ...m.practice, ...m.transfer, ...m.retention];
  for (const id of ids) for (const f of followUps) if (problemKeyOf(id) === problemKeyOf(f) || (triangleOf(id) && triangleOf(id) === triangleOf(f))) out.push(`${id} is the module's ${f} again`);
  return out;
}
