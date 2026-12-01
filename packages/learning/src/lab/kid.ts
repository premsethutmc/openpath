/**
 * hidden-arithmetic@2: a scripted learner for end-to-end recovery tests, driven through the shipped engine by LabRun.
 *
 * Unlike a lab child (./slips.ts) it does not work questions from their words. It has ONE arithmetic slip, written here as its
 * own arithmetic. It answers:
 *   staged      an answer a test sets for one asking of one question;
 *   computed    a family the test gives a worker for (the maths written out in the test, on the kid's arithmetic), or a written
 *               calculation in the prompt ("(−13) × 7 = ?", "Work out (−8) × 4 − (−60) ÷ (−4)"), slip included;
 *   key         any other question right, from the answer key. This is the scripted part: such an answer shows nothing about the
 *               engine, and no test asserts on it. A question of the slip's own skill that the kid cannot work is answered "?"
 *               (unreadable: no credit, no penalty), never right from the key.
 * A lesson on the slip's skill repairs the slip (an assumption the tests state).
 */
import { question } from "../content";
import { graph } from "../graph";
import type { Response } from "./slips";

export type KidOp = "multiply" | "divide" | "add" | "subtract";
export interface KidSlip { id: string; skill: string; faulty: (op: KidOp, a: number, b: number) => number | null }
/** the kid's own arithmetic: one operation, with its slip */
export type Arith = (op: KidOp, a: number, b: number) => number;
/** how the kid works one family of question: from the question's parameters and what it shows, with the kid's arithmetic */
export type Worker = (params: number[], f: Arith, shown: { prompt: string; figure?: unknown }) => string;
const EXACT: Record<KidOp, (a: number, b: number) => number> = { multiply: (a, b) => a * b, divide: (a, b) => a / b, add: (a, b) => a + b, subtract: (a, b) => a - b };
const SYMBOL: Record<string, KidOp> = { "×": "multiply", "÷": "divide", "+": "add", "−": "subtract", "-": "subtract" };
/**
 * A written calculation in a prompt ("(−8) × 4 − (−60) ÷ (−4)", "56 ÷ 7 = ?") worked with the kid's arithmetic: brackets first,
 * × and ÷ before + and −, left to right. null when the prompt is not just a calculation.
 */
export function workOut(prompt: string, f: Arith): number | null {
  const m = /(?:^|[^\d(−-])((?:\(?\s*[−-]?\d+(?:\.\d+)?\s*\)?)(?:\s*[×÷+−]\s*\(?\s*[−-]?\d+(?:\.\d+)?\s*\)?)+)/.exec(` ${prompt}`);
  // not a written fraction (1 8/9 × 5/11), a power or a missing number: those are not this kid's plain calculations
  if (/\d\s*\/\s*\d|\^|²|³|√/.test(prompt)) return null;
  if (!m || /[a-z]\s*[×÷+−=]|[×÷+−]\s*[a-z]|□|_/i.test(prompt.replace(/Work out|What is|Find|Calculate|Choose one/gi, ""))) return null;
  const toks = m[1].match(/\(|\)|[×÷+−-]|\d+(?:\.\d+)?/g)!;
  let i = 0;
  const atom = (): number => {
    if (toks[i] === "(") { i++; const v = sum(); i++; return v; }
    if (toks[i] === "−" || toks[i] === "-") { i++; return -atom(); }
    return Number(toks[i++]);
  };
  const product = (): number => { let v = atom(); while (toks[i] === "×" || toks[i] === "÷") { const op = SYMBOL[toks[i++]]; v = f(op, v, atom()); } return v; };
  const sum = (): number => { let v = product(); while (toks[i] === "+" || toks[i] === "−" || toks[i] === "-") { const op = SYMBOL[toks[i++]]; v = f(op, v, product()); } return v; };
  const v = sum();
  return i === toks.length && Number.isFinite(v) ? v : null;
}
/**
 * arithmetic-check@1: a written sum or difference of two fractions ("3/8 + 2/8 = ?", "Which equals 2/5 + 1/5?"), worked with the kid's
 * arithmetic on the two values and written back as a fraction in lowest terms (the slip decides what the kid gets). null when the
 * prompt is not just that.
 */
export function fractionSum(prompt: string, f: Arith): string | null {
  const m = /^\s*(?:Which equals\s+)?(\d+)\/(\d+)\s*([+−-])\s*(\d+)\/(\d+)\s*(?:=\s*)?\?/.exec(prompt);
  if (!m) return null;
  const v = f(m[3] === "+" ? "add" : "subtract", Number(m[1]) / Number(m[2]), Number(m[4]) / Number(m[5]));
  for (let d = 1; d <= 1000; d++) if (Math.abs(v * d - Math.round(v * d)) < 1e-9) { const n = Math.round(v * d); return d === 1 ? String(n) : `${n}/${d}`; }
  return null;
}
const norm = (t: string) => t.replace(/−/g, "-").replace(/\s+/g, "");
export class Kid {
  active = new Map<string, KidSlip>();
  lessons: string[] = [];
  /** answers set for the n-th time a question is asked (0: the first) */
  staged: Map<string, string[]>;
  asked = new Map<string, number>();
  workers: Record<string, Worker>;
  constructor(slip: KidSlip, o: { staged?: Record<string, string[]>; workers?: Record<string, Worker> } = {}) { this.active.set(slip.id, slip); this.staged = new Map(Object.entries(o.staged ?? {})); this.workers = o.workers ?? {}; }
  taught(competency: string) {
    this.lessons.push(competency);
    const t = graph.byId.has(competency) ? graph.evidenceTarget(competency) : competency;
    for (const s of [...this.active.values()]) if (s.skill === t || s.skill === competency) this.active.delete(s.id);
  }
  forget() {}
  answer(qid: string): Response {
    const n = this.asked.get(qid) ?? 0;
    this.asked.set(qid, n + 1);
    const st = this.staged.get(qid)?.[n];
    if (st !== undefined) return { text: st, provenance: "staged" };
    const q = question(qid);
    const fired = new Set<string>();
    const f: Arith = (op, a, b) => { for (const s of this.active.values()) { const v = s.faulty(op, a, b); if (v !== null) { fired.add(s.id); return v; } } return EXACT[op](a, b); };
    const letter = (text: string) => { const i = (q.options ?? []).findIndex((o) => norm(o) === norm(text)); return i >= 0 ? "ABCD"[i] : text; };
    const g = /^gen:([a-z0-9]+):(-?\d+(?:,-?\d+)*)/.exec(qid);
    if (g && this.workers[g[1]]) {
      const text = this.workers[g[1]](g[2].split(",").map(Number), f, { prompt: q.prompt, figure: (q as { figure?: unknown }).figure });
      return { text: q.type === "choice" ? letter(text) : text, provenance: "computed", fired: [...fired], route: `worker ${g[1]}` };
    }
    const fr = fractionSum(q.prompt, f);
    if (fr !== null) return { text: q.type === "choice" ? letter(fr) : fr, provenance: "computed", fired: [...fired], route: "written fraction sum" };
    const v = workOut(q.prompt, f);
    if (v !== null) { const text = String(Math.round(v * 1e6) / 1e6); return { text: q.type === "choice" ? letter(text) : text, provenance: "computed", fired: [...fired], route: "written calculation" }; }
    const own = graph.byId.has(q.competency) ? graph.evidenceTarget(q.competency) : q.competency;
    if ([...this.active.values()].some((s) => s.skill === own)) return { text: "?", provenance: "unsupported", note: "a question of the slip's skill the kid cannot work" };
    return { text: String(q.answer), provenance: "memorized", note: "from the answer key (scripted)" };
  }
}
