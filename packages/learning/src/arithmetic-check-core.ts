/**
 * arithmetic-check@1 (core): which arithmetic a question family does, and what recovery can do about each operation.
 *
 * This is an independent check, written against the eleven detector requirements of the hidden-arithmetic@2 corrections
 * brief from the state of main at 43569c5. The production audit is arithmetic-audit.ts (hidden-arithmetic@2, merged while
 * this was written); it follows exposed calculations through the real recovery pipeline. This module shares no code with
 * it. Where the two disagree, docs/audits/ARITHMETIC_CHECK.md lists the difference; neither is silently right.
 *
 * Recovery (step-check.ts, intervention.ts questionSupports) can check a calculation only when a step declares it: two
 * numbers in, one number out, op multiply / divide / add / subtract, the value really that operation of the inputs, AND
 * the step names an arithmetic skill (its competency, or `uses`). This module reads sampled questions and sorts every
 * operation it finds into one of these classes:
 *
 *   own                 a declared step of the family's own arithmetic skill (the question is the check)
 *   checkable           declared, valid, names an arithmetic skill recovery can reach; `recovery` says what recovery actually
 *                       asks about it (see "three questions" below)
 *                       (exact-step: a question on this exact operation exists; whole-skill: the skill as a whole)
 *   tagged-unreachable  declared, valid, names an arithmetic skill, but recovery cannot reach it (no module, or the skill
 *                       starts after the class the question is placed in)
 *   exposed-untagged    declared and valid, recovery would tag the operation, but the step names no arithmetic skill
 *   exposed-no-check    declared and valid, an operation recovery has no check for (a plain positive sum, decimals)
 *   exposed-not-binary  declared and valid as a sum or product of three or more numbers (3 + 3 + 3 + 3 = 12): visible
 *                       arithmetic, but not one operation of two numbers, so recovery cannot check any part of it
 *   invalid-declared    declared as one operation of two numbers, but the value is not that operation of the inputs
 *   reversed-dependency a step is given a number that only a LATER step produces
 *   confirmed-hidden    not declared: a new number that one taggable operation of numbers already in play makes, by the
 *                       same construction in every question of the branch (see "confirmed" below)
 *   hidden-unsupported  as confirmed-hidden, but the operation is one recovery has no check for
 *   suspected           not declared: an operation makes the number, without the evidence to confirm it
 *
 * The rules, against hidden-arithmetic@1 (each is a correctness rule, none is a tuning knob):
 *   signed, origin-aware   every number carries its sign, where it came from, and what it is. −27 and 27 are different
 *                          numbers. Only a minus written between two operands ("x − 27") leaves the sign open.
 *   causal                 a step is judged with what is in play BEFORE it: the prompt, the picture, earlier steps. Nothing a
 *                          later step produces can explain it.
 *   what a number is       a label (Class 5, week 3, an ordinal, a year the family declares), a choice (the answer menu
 *                          "(0, 1 or 2)", an option index), a count or a reading, the parts of a numeral (3 and 4 in 3/4,
 *                          1,22,281 as one number) and a quantity are kept apart. Labels and choices are never operands.
 *                          A numeral whose value is already in play (1/2 for 0.5, 2/4 for 1/2, 50% for 0.5) is a restatement.
 *   zero, one, rationals   nothing is skipped for being small: 5 + (−5) = 0, a product that is 1, 0.3 × 0.2. Chance is ruled out
 *                          by evidence across questions instead (below), not by ignoring small numbers.
 *   pictures and tables    the structured data of a question's picture is given data, with its own provenance.
 *   every finding          a step keeps each distinct finding, not the first.
 *   branches               questions are grouped by the path their working takes (the kinds of step, the family's own case).
 *                          A branch is judged on its own questions; a rare branch is not outvoted by the common one.
 *   unknown                a family that cannot be sampled, or has no branch with enough questions, is unknown, not clean.
 *   declared needs         a family's question-needs@1 is checked against what its questions do, both ways.
 *   placement              the class is the one each question is placed in (level@1 / number-band@2), not where the skill starts.
 *
 * Three questions, answered separately for every finding (a low count of hidden arithmetic answers only the first):
 *   found      is there arithmetic, and is it declared (a step), hidden (confirmed), suspected, or declared wrongly?
 *   recovery   for a declared step of an arithmetic skill: what does recovery actually ask? The production step check is run
 *              on the question after one wrong try (RecoveryView.probe, actual selection, not a key lookup), and the question
 *              it asks is read HERE, from its own prompt, by sameOperation: it must be the same operation (same kind of
 *              numbers, same signs, like or unlike denominators, carrying or not...). "verified" means exactly that.
 *   evidence   were there enough questions (MIN_BRANCH per branch, every candidate built) to say anything? A family with a
 *              thin branch is "unknown" unless something is confirmed hidden: it is never called clean.
 *
 * confirmed: within one branch, the number is new in at least MIN_BRANCH questions, the SAME construction (operation, and the
 * role of each operand: "2nd number of the prompt", "value of step four-q") makes it in every one of them, and the operand
 * values differ between questions. A coincidence of small numbers does not repeat by the same construction on different
 * numbers. A step that declares itself an observation (count, read) can at most be suspected.
 * Limit, stated plainly: only ONE operation is searched. A number made by two or more undeclared operations (b² − 4ac in
 * one step) is counted as `unexplained`, not classified.
 */
import { ARITHMETIC, FR_ADD_LIKE, USES, operationSkill } from "./step-check";
import type { Def, Step, Value } from "./family-kit";

export const VERSION = "arithmetic-check@1";
/** a picture with more numbers than this is a table to read from, not a set of operands */
export const FIGURE_OPERANDS = 12;
/** questions a branch needs before anything in it can be confirmed (or called clean) */
export const MIN_BRANCH = 3;

export type Kind = "quantity" | "part" | "count" | "reading" | "label" | "choice";
/** One number as written, with what it is and where it came from. */
export interface Num {
  v: number;
  /** "operator": written after a minus between two operands ("x − 27"): 27 or −27 */
  sign: "definite" | "operator";
  kind: Kind;
  /** provenance, stable across questions of a branch: "prompt#1", "figure.values#2", "step:four-q.out#0", "answer#0" */
  slot: string;
  percent?: true;
  /** numerator and denominator of a fraction numeral */
  parts?: [number, number];
}
export type Verdict = "exposed" | "partly-hidden" | "hidden" | "no-arithmetic" | "unknown";
export type Cls = "own" | "checkable" | "tagged-unreachable" | "exposed-untagged" | "exposed-no-check" | "exposed-not-binary" | "invalid-declared" | "reversed-dependency" | "confirmed-hidden" | "hidden-unsupported" | "suspected";
export type Confidence = "high" | "medium" | "low";
/** One question as the detector reads it. Everything here is data; nothing is computed by the detector's subject. */
export interface Sample {
  /** the parameter fixture */
  params: number[];
  prompt: string;
  /** the structured data of the question's picture or table */
  figure?: unknown;
  steps: (Pick<Step, "id" | "op" | "competency" | "inputs" | "value"> & { uses?: string })[];
  answer: Value;
  /** the class this question is placed in (null: no particular class) */
  grade: number | null;
  /** the question's id (for actual selection; fixtures may leave it out) */
  qid?: string;
  /** the family's own name for this kind of question (teach.caseOf) */
  caseOf?: string;
  /** numbers the family declares as labels (number-band@2 `labels`) */
  labels?: readonly number[];
}
/** What recovery can reach: injected, so the detector is tested without the content it audits. */
export interface RecoveryView {
  /** the skill a competency is evidence for */
  target: (competency: string) => string;
  /** recovery has a module for the skill (it can check and teach it) */
  assessable: (skill: string) => boolean;
  /** the class the skill starts in (null: not known) */
  startGrade: (skill: string) => number | null;
  /** what recovery actually asks about this step of this question (actual selection: see arithmetic-check.ts) */
  probe: (qid: string, step: string, skill: string) => Probe;
}
/** What the production step check asked, after one wrong try at the question, about one step's operation. */
export interface Probe {
  /** asked: it asked `question` on this step's key. no-probe: it asks nothing on this key (no askable question).
   *  beyond-limit: the key is past the keys the check looks at. not-a-support: recovery does not check this skill for the question. */
  status: "asked" | "no-probe" | "beyond-limit" | "not-a-support";
  question?: string;
  prompt?: string;
  key?: string | null;
  /** the questions asked (and answered right) on earlier keys before this one */
  before?: string[];
}
export type Found = "declared" | "hidden" | "suspected" | "invalid" | "none";
/** verified: asked, and the asked question's own prompt is the same operation. other-operation: asked, and it is not.
 *  unverified: asked, but its prompt is not a plain calculation this file can read. own: the question is the check.
 *  no-skill: the step names no arithmetic skill. unreachable: the skill cannot be asked in this class. */
export type RecoveryStatus = "verified" | "inverse-fact" | "other-operation" | "unverified" | "no-probe" | "beyond-limit" | "not-a-support" | "own" | "no-skill" | "unreachable" | "none";
export interface RecoveryCheck { status: RecoveryStatus; question?: string; prompt?: string; why?: string }
export interface Row {
  cls: Cls;
  /** kind of step (digits folded), or "answer" */
  step: string;
  /** the number concerned: a slot for a hidden number, the step's value for a declared one */
  target: string;
  /** the operation, written out on the fixture's numbers */
  operation: string;
  op: string;
  /** the construction: operation and operand roles (stable across the branch) */
  construction: string;
  operands: { v: number; from: string }[];
  /** the operation of the operands, computed here (never read from the step) */
  expected: number | null;
  /** what the step declares (declared steps only) */
  declared?: number;
  /** the arithmetic skill recovery would tag the operation with (null: it has no check for it) */
  tag: string | null;
  /** the arithmetic skill the step names (declared steps only) */
  skill?: string | null;
  diagnostic: string;
  /** the three questions, apart */
  found: Found;
  recovery: RecoveryCheck;
  evidence: "sufficient" | "thin";
  confidence: Confidence;
  /** the parameter fixture this row is written out on */
  fixture: number[];
  /** questions of the branch it was seen in */
  seen: number;
  note?: string;
}
export interface BranchReport {
  key: string;
  /** questions sampled in this branch */
  n: number;
  sufficient: boolean;
  /** the lowest class a question of this branch is placed in */
  grade: number | null;
  fixture: number[];
  rows: Row[];
  /** new numbers not classified: no single operation explains them, or one does only by an unrepeated coincidence */
  unexplained: number;
}
export interface FamilyReport {
  id: string;
  competency: string;
  /** the lowest class a sampled question is placed in (placement, not where the skill starts) */
  grade: number | null;
  verdict: Verdict;
  samples: number;
  /** candidates that could not be built */
  failed: number;
  branches: BranchReport[];
  /** kinds of step with confirmed hidden arithmetic (any branch) */
  hiddenSteps: string[];
  suspectedSteps: string[];
  /** declared needs against observed arithmetic */
  contradictions: string[];
  /** how many declared steps (per question, mean) fall in each class */
  recovery: Partial<Record<Cls, number>>;
  /** rows by recovery status (declared steps of an arithmetic skill) */
  checks: Partial<Record<RecoveryStatus, number>>;
  /** enough questions in every branch, every candidate built */
  evidence: "sufficient" | "insufficient";
  /** the arithmetic skills the hidden operations would be tagged with */
  skills: string[];
  example: string | null;
  note?: string;
}

const RESULT: Record<string, (a: number, b: number) => number> = { multiply: (a, b) => a * b, divide: (a, b) => a / b, add: (a, b) => a + b, subtract: (a, b) => a - b };
const SYM: Record<string, string> = { multiply: "×", divide: "÷", add: "+", subtract: "−" };
const OPS = Object.keys(RESULT);
const r9 = (x: number) => Math.round(x * 1e9) / 1e9;
const eq = (a: number, b: number) => Math.abs(a - b) <= 1e-9;
const w = (x: number) => (x < 0 ? `(−${r9(-x)})` : String(r9(x)));
export const fold = (id: string) => id.replace(/\d+/g, "#");

const OPENER = /[(\[{,=:;<>≤≥×÷+*/|-]/;
const LABEL_WORD = /(?:\b(?:Class|Grade|Std|Question|Q|Step|Figure|Fig\.?|Table|Row|Column|Week|Wk|Day|Page|Part|No\.?)\s*)$/i;
/** a step that declares its value an observation or a decision, not a calculation */
const CHOICE_OP = /^(choose|classify|compare|decide|identify|pick|match|select|sort|order|name|conclude|test|check|sign|rule-out)/;
const COUNT_OP = /^(count|tally)/;
const READ_OP = /^(read|recall|measure|locate|find on|find the|note|state|place|use the|start at|draw)/;
const observed = (op: string): Kind | null => (CHOICE_OP.test(op) ? "choice" : COUNT_OP.test(op) ? "count" : READ_OP.test(op) ? "reading" : null);

/**
 * The numbers written in a text. A minus is the sign of the number unless it stands between two operands ("3x − 5": the 5
 * is 5 or −5, sign "operator"). 1,22,281 and 7,545 are one number. 3/4 is one rational number with its two parts. Digits
 * inside a name (x1), an exponent written x^2 and the tail of a decimal are not numbers. A number that names (Class 5,
 * 3rd, week 2, a declared year), an answer menu "(0, 1 or 2)" and an example ("for example (4, 30)") are not quantities.
 */
export function readNumbers(text: string, origin: string, labels: readonly number[] = [], kind: Kind = "quantity"): Num[] {
  const t = text.replace(/−/g, "-").replace(/[   ]/g, " ");
  const spans: [number, number, Kind][] = [];
  for (const m of t.matchAll(/\((?:\d+(?:, ?\d+)*,? or \d+)\)/g)) spans.push([m.index!, m.index! + m[0].length, "choice"]);
  for (const m of t.matchAll(/(?:\bfor example\b|\bwrite\b[^.?!]*?\blike\b)[^?!]*?(?=\.(?:\s|$)|[?!]|$)/gi)) spans.push([m.index!, m.index! + m[0].length, "label"]);
  const out: Num[] = [];
  const re = /(\d{1,3}(?:,\d{2,3})*,\d{3}(?![\d,])|\d+)(\.\d+)?/g;
  let m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(t))) {
    const i = m.index;
    let end = i + m[0].length;
    let j = i - 1;
    if (t[j] === " ") j--;
    const minus = t[j] === "-";
    if (!minus && /[A-Za-z_.^]/.test(t[i - 1] ?? "")) continue;
    let v = Number((m[1].replace(/,/g, "")) + (m[2] ?? ""));
    let sign: Num["sign"] = "definite";
    if (minus) {
      let b = j - 1;
      while (t[b] === " ") b--;
      const before = t[b];
      const spaced = t[j - 1] === " ", after = t[j + 1] === " ";
      // unary: at the start, after an opening bracket or another operator, or "is −5" (space before, none after)
      const unary = before === undefined || OPENER.test(before) || (spaced && !after);
      if (unary) v = -v; else sign = "operator";
    }
    const head = t.slice(0, minus ? j : i);
    const span = spans.find(([a, b]) => i >= a && i < b);
    const ordinal = /^(st|nd|rd|th)\b/.test(t.slice(end));
    let kd: Kind = span ? span[2] : ordinal || LABEL_WORD.test(head) || labels.includes(v) ? "label" : kind;
    const fr = !m[2] && t[i - 1] !== "/" ? /^\/(\d+)(?![\d/]|\.\d)/.exec(t.slice(end)) : null;
    const slot = `${origin}#${k++}`;
    if (fr && Number(fr[1]) !== 0) {
      const d = Number(fr[1]);
      end += fr[0].length;
      re.lastIndex = end;
      out.push({ v: v / d, sign, kind: kd, slot, parts: [v, d] });
      if (kd === "quantity") out.push({ v, sign, kind: "part", slot: `${slot}.n` }, { v: d, sign: "definite", kind: "part", slot: `${slot}.d` });
      continue;
    }
    const n: Num = { v, sign, kind: kd, slot };
    if (t[end] === "%") n.percent = true;
    out.push(n);
  }
  return out;
}
/** The numbers in a step's input or value, or an answer: a number, a list, or text. */
export function numbersOf(v: unknown, origin: string, kind: Kind = "quantity"): Num[] {
  if (typeof v === "number") return Number.isFinite(v) ? [{ v, sign: "definite", kind, slot: `${origin}#0` }] : [];
  if (typeof v === "string") return readNumbers(v, origin, [], kind);
  if (Array.isArray(v)) { let k = 0; return v.flatMap((x) => numbersOf(x, origin, kind)).map((n) => ({ ...n, slot: n.slot.replace(/#\d+/, `#${k++}`) })); }
  return [];
}
const LABEL_KEY = /^(labels?|head|title|name|note|as|kind|type|unit|caption|key)$/;
/** The structured data of a picture or table: numbers under a naming key (labels, head, title) are labels, the rest are given quantities. */
export function figureNumbers(fig: unknown, path = "figure", label = false): Num[] {
  if (fig === null || fig === undefined) return [];
  if (typeof fig === "number") return Number.isFinite(fig) ? [{ v: fig, sign: "definite", kind: label ? "label" : "quantity", slot: path }] : [];
  if (typeof fig === "string") return readNumbers(fig, path, [], label ? "label" : "quantity");
  if (Array.isArray(fig)) return fig.flatMap((x, i) => figureNumbers(x, `${path}[${i}]`, label));
  if (typeof fig === "object") return Object.entries(fig as Record<string, unknown>).flatMap(([key, x]) => figureNumbers(x, `${path}.${key}`, label || (LABEL_KEY.test(key) && key !== "key")));
  return [];
}

const usable = (n: Num) => n.kind !== "label" && n.kind !== "choice";
/** Is x a number already in play: the same signed value (a sign left open by a written subtraction matches either), or the
 *  same quantity in another representation (a percentage and its hundredths). */
const sameAs = (x: Num, k: Num) => {
  if (!usable(k)) return false;
  const open = x.sign === "operator" || k.sign === "operator";
  const one = (a: number, b: number) => eq(a, b) || (open && eq(Math.abs(a), Math.abs(b)));
  return one(x.v, k.v) || (!!x.percent !== !!k.percent && (x.percent ? one(x.v / 100, k.v) : one(x.v, k.v / 100)));
};
const known = (x: Num, pool: Num[]) => pool.some((k) => sameAs(x, k));

const place = (slot: string) => slot.replace(/\.in\d+#.*$|#.*$/, "");
export interface Derivation { op: string; a: Num; b: Num; v: number; tag: string | null; construction: string }
/** Every single operation of two numbers in play that makes x. Identities (× 1, ÷ 1, + 0, − 0) are not calculations; a
 *  number with itself is a calculation only as a product (a square). Labels and choices are never operands. */
export function derive(x: Num, own: Num[], pool: Num[]): Derivation[] {
  const plain = deriveWith(x, own, pool, false);
  // "9 − 5" is 9 take away 5: the 5 is read as written. Only when nothing makes the number that way is the term read as
  // negative (the −7 of "x² − 7x"), so a plain subtraction is never dressed up as signed arithmetic.
  return plain.length ? plain : deriveWith(x, own, pool, true);
}
function deriveWith(x: Num, own: Num[], pool: Num[], negativeTerms: boolean): Derivation[] {
  const seen = new Set<string>(), xs: Num[] = [];
  const each = (n: Num): Num[] => (n.sign === "operator" ? [{ ...n, v: negativeTerms ? -Math.abs(n.v) : Math.abs(n.v), sign: "definite" }] : [n]);
  for (const n of [...own, ...pool].filter(usable).flatMap(each)) { const key = `${n.slot}|${r9(n.v)}`; if (!seen.has(key) && xs.length < 48) { seen.add(key); xs.push(n); } }
  const out: Derivation[] = [], got = new Set<string>();
  for (const op of OPS)
    for (const a of xs)
      for (const b of xs) {
        if (a.slot === b.slot && (op !== "multiply" || a.v !== b.v)) continue;
        if ((op === "multiply" && (a.v === 1 || b.v === 1)) || (op === "divide" && (b.v === 1 || b.v === 0)) || ((op === "add" || op === "subtract") && b.v === 0) || (op === "add" && a.v === 0)) continue;
        // a fraction's own parts divided are the fraction itself or its reciprocal: a representation, not a calculation
        if (op === "divide" && a.slot !== b.slot && a.slot.replace(/\.[nd]$/, "") === b.slot.replace(/\.[nd]$/, "")) continue;
        // n ÷ n = 1 and n − n = 0 are calculations where one step is handed the two numbers side by side ("5 − 5").
        // Anywhere else they are the same number met twice (a prompt that names it twice, a step restating it).
        if ((op === "divide" || op === "subtract") && a.v === b.v && !(a.slot.startsWith("step:") && place(a.slot) === place(b.slot))) continue;
        const v = RESULT[op](a.v, b.v);
        if (!Number.isFinite(v) || !(eq(v, x.v) || (x.sign === "operator" && eq(Math.abs(v), Math.abs(x.v))))) continue;
        const construction = `${op}(${a.slot}, ${b.slot})`;
        // a × b and b × a, a + b and b + a are one construction
        const canon = op === "multiply" || op === "add" ? `${op}(${[a.slot, b.slot].sort().join(", ")})` : construction;
        if (got.has(canon)) continue;
        got.add(canon);
        out.push({ op, a, b, v, tag: operationSkill({ op, inputs: [a.v, b.v], value: v }), construction: canon });
      }
  return out;
}

interface Hit { step: string; target: string; x: Num; ders: Derivation[]; observational: boolean; later: boolean }
interface Declared { id: string; step: string; op: string; a: number; b: number; value: number; expected: number; valid: boolean; tag: string | null; skill: string | null; cls: Cls; diagnostic: string; note?: string }
/** `slots`: every (step, number) examined, new or not: a finding is weighed against the questions that have the number at all */
export interface Scan { hits: Hit[]; declared: Declared[]; unexplained: number; slots: string[] }

const binary = (s: Sample["steps"][number]) => !!RESULT[s.op] && s.inputs.length === 2 && s.inputs.every((x) => typeof x === "number" && Number.isFinite(x)) && typeof s.value === "number";

/** a sum or a product of three or more numbers, declared whole and correct */
const nary = (s: Sample["steps"][number]) => (s.op === "add" || s.op === "multiply") && s.inputs.length >= 3 && s.inputs.every((x) => typeof x === "number" && Number.isFinite(x)) && typeof s.value === "number" && eq((s.inputs as number[]).reduce((t, x) => RESULT[s.op](t, x)), s.value);
/** One declared binary step, as recovery meets it. */
/** the skills recovery has an exact-step check for */
export const RECOVERABLE: ReadonlySet<string> = new Set([...ARITHMETIC, ...USES, FR_ADD_LIKE]);
/**
 * A tag recovery would act on in a question of this class. Signed and whole-number facts and long operations always
 * (operation-tags@1). The wider kinds (multi-digit adding, decimals, fractions: exact-ops@1) only when that skill starts in an
 * earlier class than the question: in a Class 2 addition question, 47 + 38 is the question's own work, not a skill it uses.
 */
export function usableTag(tag: string | null, grade: number | null, view: RecoveryView): string | null {
  if (!tag) return null;
  if (ARITHMETIC.has(tag)) return tag;
  const start = view.startGrade(tag);
  return start !== null && grade !== null && start < grade ? tag : null;
}
function classify(s: Sample["steps"][number], own: string, grade: number | null, view: RecoveryView): Declared {
  const [a, b] = s.inputs as number[], value = s.value as number, expected = RESULT[s.op](a, b);
  const base = { id: s.id, step: fold(s.id), op: s.op, a, b, value, expected };
  if (!eq(expected, value)) return { ...base, valid: false, tag: null, skill: null, cls: "invalid-declared", diagnostic: "none", note: `declares ${w(a)} ${SYM[s.op]} ${w(b)} = ${w(value)}; it is ${w(expected)}` };
  const tag = usableTag(operationSkill(s), grade, view);
  const skill = s.uses ?? view.target(s.competency);
  if (RECOVERABLE.has(skill) && skill === own) return { ...base, valid: true, tag, skill, cls: "own", diagnostic: "the question itself" };
  if (!RECOVERABLE.has(skill)) return { ...base, valid: true, tag, skill: null, cls: tag ? "exposed-untagged" : "exposed-no-check", diagnostic: "none", note: tag ? `recovery would check this as ${tag}, but the step names no arithmetic skill` : "recovery has no check for this operation" };
  const start = view.startGrade(skill);
  if (!view.assessable(skill)) return { ...base, valid: true, tag, skill, cls: "tagged-unreachable", diagnostic: "none", note: `${skill} has no module recovery can use` };
  if (grade !== null && start !== null && start > grade) return { ...base, valid: true, tag, skill, cls: "tagged-unreachable", diagnostic: "none", note: `${skill} starts in class ${start}; the question is placed in class ${grade}` };
  return { ...base, valid: true, tag, skill, cls: "checkable", diagnostic: "step check" };
}

// ------------------------------------------------------------------------------------------ same operation, read independently
const stepOperandOf = (v: number, skill: string | null) => stepOperand(v, skill);
type Kind2 = "integer" | "decimal" | "fraction";
interface Operand { v: number; kind: Kind2; den: number }
const isWhole = (x: number) => Math.abs(x - Math.round(x)) <= 1e-9;
const smallDen = (x: number) => { for (let d = 1; d <= 1000; d++) if (isWhole(x * d)) return d; return 0; };
const placesOf = (x: number) => { for (let k = 0; k <= 6; k++) if (isWhole(x * 10 ** k)) return k; return 7; };
const FRACTION_SKILLS = /fraction/, DECIMAL_SKILLS = /decimal/;
/** a step's operand: what kind of number it is, from its value (and, for a number that is not whole, the step's own skill:
 *  0.25 is a decimal in a decimal step, 1/4 in a fraction step) */
function stepOperand(v: number, skill: string | null): Operand {
  if (isWhole(v)) return { v, kind: "integer", den: 1 };
  const fraction = skill ? FRACTION_SKILLS.test(skill) || (!DECIMAL_SKILLS.test(skill) && placesOf(v) > 4) : placesOf(v) > 4;
  return { v, kind: fraction ? "fraction" : "decimal", den: fraction ? smallDen(v) : 1 };
}
/** a written operand: "−13", "(−13)", "7.25", "3/8", "1 5/8" */
function writtenOperand(t: string): Operand | null {
  const u = t.replace(/[()\s]+$/g, "").replace(/^[(\s]+/, "").replace(/−/g, "-").trim();
  let m = /^(-?)(?:(\d+) )?(\d+)\/(\d+)$/.exec(u);
  if (m) { const sign = m[1] ? -1 : 1, den = Number(m[4]); return { v: sign * (Number(m[2] ?? 0) + Number(m[3]) / den), kind: "fraction", den }; }
  m = /^-?\d+(?:\.\d+)?$/.exec(u);
  if (m) { const v = Number(u); return { v, kind: u.includes(".") ? "decimal" : "integer", den: 1 }; }
  return null;
}
const OPERAND = String.raw`\(?\s*[−-]?\s*(?:\d+ \d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*\)?`;
const CALC = [new RegExp(String.raw`^\s*(${OPERAND})\s*([×÷+−])\s*(${OPERAND})\s*=\s*\?`), new RegExp(String.raw`(?:^|\b)(?:[Ww]ork out|[Ww]hat is|[Ff]ind|[Cc]alculate)\s+(${OPERAND})\s*([×÷+−])\s*(${OPERAND})(?=\s*(?:[.?,]|$|using|by|with|in))`)];
const OP_OF: Record<string, string> = { "×": "multiply", "÷": "divide", "+": "add", "−": "subtract" };
/** a plain calculation written in a prompt, read here (not by step-check.ts) */
export function readCalculation(prompt: string): { op: string; a: Operand; b: Operand } | null {
  for (const re of CALC) {
    const m = re.exec(prompt);
    if (!m) continue;
    const a = writtenOperand(m[1]), b = writtenOperand(m[3]);
    if (a && b) return { op: OP_OF[m[2]], a, b };
  }
  return null;
}
const regroups = (op: string, a: number, b: number) => { for (let x = Math.round(a), y = Math.round(b); x > 0 || y > 0; x = Math.floor(x / 10), y = Math.floor(y / 10)) if (op === "add" ? (x % 10) + (y % 10) >= 10 : x % 10 < y % 10) return true; return false; };
const digits = (x: number) => String(Math.round(Math.abs(x))).length;
const sg = (x: number) => (x < 0 ? "-" : "+");
/**
 * What makes two calculations the same operation for a learner, written out here so recovery is checked against it:
 *   fractions   + and −: like denominators, unlike, or one whole number; × and ÷: by a whole number or by a fraction
 *   decimals    + and −: the same number of decimal places, different places, or with a whole number; × and ÷: by a whole or a decimal
 *   signed      × and ÷: how many of the two numbers are negative; + and −: a − b with b positive is a + (−b); subtracting a
 *               negative is its own operation; then the sign of each number
 *   whole       ×: a fact (both up to 12), by a one-digit number, or by a longer one; ÷: a fact, a whole quotient by a one-digit
 *               or a longer divisor, or a quotient that is not whole; + and −: carrying or borrowing or not
 */
export function shapeOf(op: string, a: Operand, b: Operand): string {
  if (a.kind === "fraction" || b.kind === "fraction") {
    if (op === "add" || op === "subtract") return `fraction ${op} ${a.kind !== "fraction" || b.kind !== "fraction" ? "with a whole number" : a.den === b.den ? "like denominators" : "unlike denominators"}`;
    return `fraction ${op} ${a.kind !== "fraction" || b.kind !== "fraction" ? "by a whole number" : "by a fraction"}`;
  }
  if (a.kind === "decimal" || b.kind === "decimal") {
    if (op === "add" || op === "subtract") return `decimal ${op} ${a.kind !== "decimal" || b.kind !== "decimal" ? "with a whole number" : placesOf(a.v) === placesOf(b.v) ? "same places" : "different places"}`;
    return `decimal ${op} ${a.kind !== "decimal" || b.kind !== "decimal" ? "by a whole number" : "by a decimal"}`;
  }
  const value = RESULT[op](a.v, b.v);
  if (op === "multiply" || op === "divide") {
    if (a.v < 0 || b.v < 0) return `signed ${op} ${(a.v < 0 ? 1 : 0) + (b.v < 0 ? 1 : 0)} negative`;
    // × or ÷ by 10, 100, 1000: moving digits (place value), not a written multiplication or division
    if ((b.v >= 10 && /^10+$/.test(String(b.v))) || (op === "multiply" && a.v >= 10 && /^10+$/.test(String(a.v)))) return `whole ${op} by a power of ten`;
    if (op === "multiply") return `whole multiply ${a.v <= 12 && b.v <= 12 ? "fact" : Math.min(digits(a.v), digits(b.v)) === 1 ? "by one digit" : "by more digits"}`;
    if (!isWhole(value)) return "whole divide not whole";
    return `whole divide ${b.v <= 12 && value <= 12 ? "fact" : digits(b.v) === 1 ? "by one digit" : "by more digits"}`;
  }
  if (op === "subtract" && b.v < 0) return `signed subtract a negative from ${sg(a.v)}`;
  const c = op === "subtract" ? -b.v : b.v;
  if (a.v < 0 || c < 0) return `signed add ${sg(a.v)}${sg(c)}`;
  return `whole ${op} ${regroups(op, a.v, b.v) ? "regrouping" : "no regrouping"}`;
}
/** Is the question recovery asked the same operation as the step? Read from the question's own prompt. */
export function sameOperation(step: { op: string; a: number; b: number; skill: string | null }, prompt: string): { verdict: "same" | "inverse" | "other" | "unreadable"; step: string; probe: string } {
  const st = shapeOf(step.op, stepOperand(step.a, step.skill), stepOperand(step.b, step.skill));
  const c = readCalculation(prompt);
  if (!c) return { verdict: "unreadable", step: st, probe: "" };
  const pr = shapeOf(c.op, c.a, c.b);
  if (pr === st) return { verdict: "same", step: st, probe: pr };
  // 21 ÷ 7 asked as 3 × 7: the same table fact, the other way round (kept apart: it is not the division itself)
  const inverse = st === "whole divide fact" && pr === "whole multiply fact" && [c.a.v, c.b.v].sort().join() === [step.b, step.a / step.b].sort().join();
  return { verdict: inverse ? "inverse" : "other", step: st, probe: pr };
}
/** recovery for one declared step, from the probe the production step check asked */
export function recoveryOf(d: { id: string; cls: Cls; op: string; a: number; b: number; skill: string | null; note?: string }, qid: string | undefined, view: RecoveryView): RecoveryCheck {
  if (d.cls === "own") return { status: "own" };
  if (d.cls === "tagged-unreachable") return { status: "unreachable", why: d.note };
  if (d.cls !== "checkable") return { status: d.cls === "invalid-declared" ? "none" : "no-skill" };
  if (!qid) return { status: "none", why: "no question id: the step check cannot be run" };
  const p = view.probe(qid, d.id, d.skill!);
  if (p.status !== "asked") return { status: p.status, why: p.key ? `key ${p.key}` : undefined };
  const v = sameOperation(d, p.prompt ?? "");
  return { status: v.verdict === "same" ? "verified" : v.verdict === "inverse" ? "inverse-fact" : v.verdict === "other" ? "other-operation" : "unverified", question: p.question, prompt: (p.prompt ?? "").slice(0, 80), why: v.verdict === "unreadable" ? `step: ${v.step}; the question is not a plain calculation` : `step: ${v.step}; asked: ${v.probe}` };
}

/** One question, read in order: what is declared, and which new numbers an undeclared operation makes. */
export function scan(q: Sample, own: string, view: RecoveryView, constants: ReadonlySet<string> = new Set()): Scan {
  // seen: every number met so far (is this number new?). ground: the numbers an operation may start from: what the
  // question gives, the method's constants, and what steps have produced. A number a step is handed from nowhere is seen
  // from then on, but it is not ground: explaining another number by it would be circular.
  const fig = figureNumbers(q.figure);
  const seen: Num[] = [...readNumbers(q.prompt, "prompt", q.labels ?? []), ...fig];
  // a big table (a calendar, a timetable) is data to read from: its cells are known numbers, but two arbitrary cells are
  // not operands (neighbouring cells of any regular table differ by 1 or 7 in every question). A step names the cells it uses.
  const ground: Num[] = fig.filter(usable).length > FIGURE_OPERANDS ? seen.filter((n) => !fig.includes(n)) : [...seen];
  const hits: Hit[] = [], declared: Declared[] = [], decided: Num[] = [], slots: string[] = [];
  let unexplained = 0;
  // what each step PRODUCES: the numbers of its value that are not among its own inputs (a step that writes its input
  // out again restates it; it does not produce it)
  const later = q.steps.map((s) => { const ins = s.inputs.flatMap((x) => numbersOf(x, "in")); return numbersOf(s.value, "later").filter((v) => !known(v, ins)); });
  const assembled = (x: Num, pool: Num[]) => !!x.parts && x.parts.every((p) => known({ v: p, sign: "definite", kind: "quantity", slot: "" }, pool));
  const look = (x: Num, ownNums: Num[], step: string, observational: boolean, laterVals: Num[], handed: Num[] = []) => {
    slots.push(`${step}|${x.slot}`);
    // the step's own inputs make its value whatever their origin (a conversion factor it is handed: 2 × 100); a number
    // handed from nowhere is not combined with numbers from elsewhere
    const own2 = handed.length ? derive(x, [...ownNums, ...handed], []) : [];
    const all = [...own2, ...derive(x, ownNums, ground).filter((d) => !own2.some((o) => o.construction === d.construction))];
    // writing 3/4 from a 3 and a 4 in play forms a numeral; it is not a division
    const ders = all.filter((d) => !(x.parts && d.op === "divide" && eq(d.a.v, x.parts[0]) && eq(d.b.v, x.parts[1])));
    // a number only a later step produces is a dependency the wrong way round, whatever else could also make it
    const isLater = known(x, laterVals);
    if (ders.length || isLater) hits.push({ step, target: x.slot, x, ders, observational, later: isLater });
    else unexplained++;
  };
  // the parts of a numeral that restates a number in play (2/4 for 1/2), or is put together from numbers in play, are not new
  const restated = (x: Num, done: Set<string>) => done.has(x.slot.replace(/\.[nd]$/, ""));
  const targets = (vals: Num[], pool: Num[], ownNums: Num[], step: string, observational: boolean, handed: Num[] = []) => {
    const done = new Set<string>();
    for (const x of vals) {
      if (!usable(x)) continue;
      if (x.kind === "part" ? restated(x, done) : known(x, pool) || assembled(x, pool)) { done.add(x.slot); slots.push(`${step}|${x.slot}`); continue; }
      if (!known(x, pool)) look(x, ownNums, step, observational, [], handed);
      else slots.push(`${step}|${x.slot}`);
    }
  };
  q.steps.forEach((s, i) => {
    const id = fold(s.id), obs = observed(s.op);
    const ins = s.inputs.flatMap((x, k) => numbersOf(x, `step:${id}.in${k}`));
    const laterVals = later.slice(i + 1).flat();
    const given: Num[] = [];
    for (const x of ins) {
      // given: shown or made before; a constant of the method (the 4 of 4ac: methodConstants); a 0 or 1 the question does
      // not write (the coefficient of x², "+ 0"). Anything else a step is handed is a number from nowhere.
      // A term handed over with its sign changed (moved across "=") is a rearrangement of a number in play.
      if (x.kind !== "quantity" || known(x, seen) || constants.has(x.slot) || x.v === 0 || x.v === 1 || known({ ...x, v: -x.v }, seen)) { given.push(x); continue; }
      look(x, [], id, false, laterVals);
    }
    const vals = numbersOf(s.value, `step:${id}.out`, obs ?? "quantity");
    // a declared operation explains its own value (an invalid one is reported as such, not searched again)
    if (binary(s)) declared.push(classify(s, own, q.grade, view));
    else if (nary(s)) declared.push({ id: s.id, step: id, op: s.op, a: s.inputs[0] as number, b: s.inputs[1] as number, value: s.value as number, expected: s.value as number, valid: true, tag: null, skill: null, cls: "exposed-not-binary", diagnostic: "none", note: `${(s.inputs as number[]).map(w).join(` ${SYM[s.op]} `)} = ${w(s.value as number)}: ${s.inputs.length} numbers in one step` });
    else if (obs !== "choice") targets(vals, [...seen, ...ins], given, id, obs !== null, ins.filter((x) => x.kind === "quantity" && !given.includes(x)));
    seen.push(...ins, ...vals);
    ground.push(...given, ...vals);
    // an answer that restates a step's decision or count (how many solutions: 2) is that step's value, not a new number
    decided.push(...vals.filter((v) => !usable(v)).map((v) => ({ ...v, kind: "quantity" as Kind })));
  });
  if (!(typeof q.answer === "string" && /^[A-D]$/.test(q.answer))) targets(numbersOf(q.answer, "answer"), [...seen, ...decided], [], "answer", false);
  return { hits, declared, unexplained, slots };
}

/** The constants of a method: a number a step is given that is the same in every question of the branch (the 4 of 4ac, the
 *  100 of a percentage, the 2 of a half). They are part of the method, not numbers to be explained. With one question
 *  nothing can be told apart from a constant; such a branch is short of questions and reported as that. */
export function methodConstants(list: Sample[]): Set<string> {
  const vals = new Map<string, Set<number>>();
  for (const q of list) for (const s of q.steps) s.inputs.forEach((x, k) => { for (const n of numbersOf(x, `step:${fold(s.id)}.in${k}`)) vals.set(n.slot, new Set([...(vals.get(n.slot) ?? []), r9(n.v)])); });
  return new Set([...vals].filter(([, v]) => v.size === 1).map(([slot]) => slot));
}
const branchKey = (q: Sample) => `${q.caseOf ? `${q.caseOf}: ` : ""}${[...new Set(q.steps.map((s) => `${fold(s.id)}:${s.op}`))].join(" ") || "(no steps)"}`;
const lowest = (gs: (number | null)[]) => { const xs = gs.filter((g): g is number => g !== null); return xs.length ? Math.min(...xs) : null; };
const NO_ARITH = (needs: string[]) => !needs.some((c) => ARITHMETIC.has(c) || /^MATH\.number\.(integer|multi|long|multiplication)/.test(c));

/** The verdict on a family from its sampled questions. `failed`: candidates that could not be built. */
export function judge(def: Pick<Def, "id" | "competency" | "needs">, qs: Sample[], view: RecoveryView, failed = 0): FamilyReport {
  const own = view.target(def.competency);
  const groups = new Map<string, Sample[]>();
  for (const q of qs) groups.set(branchKey(q), [...(groups.get(branchKey(q)) ?? []), q]);
  const recovery: Partial<Record<Cls, number>> = {};
  const branches: BranchReport[] = [...groups].map(([key, list]) => {
    const constants = methodConstants(list);
    const scans = list.map((q) => scan(q, own, view, constants));
    const branchGrade = lowest(list.map((q) => q.grade));
    for (const sc of scans) for (const h of sc.hits) for (const d of h.ders) d.tag = usableTag(d.tag, branchGrade, view);
    const rows: Row[] = [];
    let coincidences = 0;
    // ---- declared steps: one row per (step, class, skill), on the first question that shows it
    const evidence = list.length >= MIN_BRANCH ? "sufficient" : "thin";
    const dec = new Map<string, { d: Declared; fixture: number[]; qid?: string; seen: Set<number> }>();
    scans.forEach((sc, i) => sc.declared.forEach((d) => {
      recovery[d.cls] = (recovery[d.cls] ?? 0) + 1 / qs.length;
      // one row per operation as a learner meets it: the same step on numbers of another shape is another row
      const shape = d.cls === "checkable" ? shapeOf(d.op, stepOperandOf(d.a, d.skill), stepOperandOf(d.b, d.skill)) : "";
      const k = `${d.step}|${d.cls}|${d.skill}|${shape}`;
      const e = dec.get(k) ?? { d, fixture: list[i].params, qid: list[i].qid, seen: new Set<number>() };
      e.seen.add(i);
      dec.set(k, e);
    }));
    for (const { d, fixture, qid, seen } of dec.values())
      rows.push({ found: d.cls === "invalid-declared" ? "invalid" : "declared", recovery: recoveryOf(d, qid, view), evidence, cls: d.cls, step: d.step, target: `step:${d.step}.out`, operation: `${w(d.a)} ${SYM[d.op]} ${w(d.b)} = ${w(d.expected)}`, op: d.op, construction: `${d.op}(step:${d.step}.in0, step:${d.step}.in1)`, operands: [{ v: d.a, from: `step:${d.step}.in0` }, { v: d.b, from: `step:${d.step}.in1` }], expected: r9(d.expected), declared: d.value, tag: d.tag, skill: d.skill, diagnostic: d.diagnostic, confidence: "high", fixture, seen: seen.size, ...(d.note ? { note: d.note } : {}) });
    // ---- undeclared numbers: by (step, target), judged on this branch's questions only
    const by = new Map<string, { hit: Hit; i: number }[]>();
    scans.forEach((sc, i) => sc.hits.forEach((hit) => { const k = `${hit.step}|${hit.target}`; by.set(k, [...(by.get(k) ?? []), { hit, i }]); }));
    const present = new Map<string, Set<number>>();
    scans.forEach((sc, i) => sc.slots.forEach((k) => present.set(k, new Set([...(present.get(k) ?? []), i]))));
    for (const hs of by.values()) {
      const first = hs[0], questions = new Set(hs.map((h) => h.i)).size;
      // every question of the branch, on different numbers: a dependency, not a constant a later value happens to equal
      const sure = hs.every((h) => h.hit.later) && questions === list.length && (list.length === 1 || new Set(hs.map((h) => r9(h.hit.x.v))).size >= 2);
      if (sure || hs.every((h) => h.hit.later && !h.hit.ders.length)) {
        // in a few questions only: a constant that a later value happens to equal there
        if (!sure && questions * 2 < list.length) { coincidences++; continue; }
        rows.push({ found: sure ? "invalid" : "suspected", recovery: { status: "none" }, evidence, cls: sure ? "reversed-dependency" : "suspected", ...(sure ? {} : { note: "a later step makes this number in some questions; it may be a constant" }), step: first.hit.step, target: first.hit.target, operation: `${w(first.hit.x.v)} is used here, and only a later step produces it`, op: "none", construction: `later(${first.hit.target})`, operands: [], expected: null, tag: null, diagnostic: "none", confidence: !sure ? "low" : questions >= MIN_BRANCH ? "high" : "medium", fixture: list[first.i].params, seen: questions });
        continue;
      }
      const withDers = hs.filter((h) => h.hit.ders.length);
      if (!withDers.length) continue;
      // the constructions every question of the branch (where the number is new) agrees on
      let common = new Set(withDers[0].hit.ders.map((d) => d.construction));
      for (const h of withDers.slice(1)) { const here = new Set(h.hit.ders.map((d) => d.construction)); common = new Set([...common].filter((c) => here.has(c))); }
      const all = withDers.length === hs.length;
      const pick = (c: string) => withDers.map((h) => ({ d: h.hit.ders.find((d) => d.construction === c)!, i: h.i }));
      // prefer a construction recovery would tag, then one from the step's own inputs
      const ranked = [...common].map((c) => ({ c, uses: pick(c) })).sort((a, b) => Number(b.uses.some((u) => u.d.tag)) - Number(a.uses.some((u) => u.d.tag)) || (b.c.split(`step:${first.hit.step}.in`).length - a.c.split(`step:${first.hit.step}.in`).length) || a.c.localeCompare(b.c));
      const best = ranked[0];
      const varied = best ? new Set(best.uses.map((u) => `${r9(u.d.a.v)},${r9(u.d.b.v)}`)).size : 0;
      // new in most of the questions that have the number at all: where it is usually a restatement, the few misses are a
      // number the question does not write (an implied coefficient), not a calculation
      const has = present.get(`${first.hit.step}|${first.hit.target}`)?.size ?? questions;
      const mostly = questions * 2 >= has;
      // a step that calls itself an observation (count, read) is believed, unless its own two inputs make its value by
      // one operation in every question: count(3, 4) → 12 is 3 × 4 whatever it is called
      const ownOnly = !!best && best.c.split(`step:${first.hit.step}.in`).length === 3;
      const confirmed = !!best && all && questions >= MIN_BRANCH && varied >= 2 && mostly && (!first.hit.observational || ownOnly);
      const use = best ? (best.uses.find((u) => u.d.tag) ?? best.uses[0]) : { d: withDers[0].hit.ders.find((d) => d.tag) ?? withDers[0].hit.ders[0], i: withDers[0].i };
      const tagged = best ? best.uses.some((u) => u.d.tag) : !!use.d.tag;
      const cls: Cls = confirmed ? (tagged ? "confirmed-hidden" : "hidden-unsupported") : "suspected";
      if (!confirmed) {
        // suspected needs evidence of its own, or every coincidence of small numbers would be listed:
        //   one construction in every question, short of confirmation only for a stated reason (too few questions and the
        //   construction is the step's own inputs; an observation step; operands that do not vary), or
        //   one construction, on varied operands, in at least half the questions where the number is new
        const whole = !!best && all && mostly && (questions >= MIN_BRANCH || ownOnly);
        const counts = new Map<string, Set<string>>();
        for (const h of withDers) for (const d of h.hit.ders) counts.set(d.construction, new Set([...(counts.get(d.construction) ?? []), `${h.i}:${r9(d.a.v)},${r9(d.b.v)}`]));
        const half = mostly && [...counts.values()].some((v) => new Set([...v].map((x) => x.split(":")[0])).size * 2 >= questions && new Set([...v].map((x) => x.split(":")[1])).size >= 2 && questions >= MIN_BRANCH);
        if (!whole && !half) { coincidences++; continue; }
      }
      const why = confirmed ? undefined : first.hit.observational ? "the step declares an observation (count, read); the number is also this operation" : questions < MIN_BRANCH ? `seen in ${questions} question${questions === 1 ? "" : "s"} of the branch (${MIN_BRANCH} needed)` : !mostly ? `new in ${questions} of the ${has} questions that have this number` : !best || !all ? "no one construction makes it in every question" : "the operands do not vary between questions";
      rows.push({ found: confirmed ? "hidden" : "suspected", recovery: { status: "none", why: "not a step: recovery cannot ask about it" }, evidence, cls, step: first.hit.step, target: first.hit.target, operation: `${w(use.d.a.v)} ${SYM[use.d.op]} ${w(use.d.b.v)} = ${w(use.d.v)}`, op: use.d.op, construction: use.d.construction, operands: [{ v: use.d.a.v, from: use.d.a.slot }, { v: use.d.b.v, from: use.d.b.slot }], expected: r9(use.d.v), tag: use.d.tag, diagnostic: use.d.tag ? "none until it is a step of its own" : "none", confidence: confirmed ? (questions >= 5 && varied >= 3 ? "high" : "medium") : "low", fixture: list[use.i].params, seen: questions, ...(why ? { note: why } : {}) });
    }
    return { key, n: list.length, sufficient: list.length >= MIN_BRANCH, grade: lowest(list.map((q) => q.grade)), fixture: list[0].params, rows, unexplained: scans.reduce((n, s) => n + s.unexplained, 0) + coincidences };
  });
  for (const k of Object.keys(recovery) as Cls[]) recovery[k] = Math.round(recovery[k]! * 10) / 10;
  const rows = branches.flatMap((b) => b.rows);
  const has = (...c: Cls[]) => rows.some((r) => c.includes(r.cls));
  const hidden = rows.filter((r) => r.cls === "confirmed-hidden");
  const exposed = has("own", "checkable", "tagged-unreachable", "exposed-untagged", "exposed-no-check", "exposed-not-binary");
  // ---- declared needs against what the questions do (question-needs@1)
  const contradictions: string[] = [];
  if (def.needs) {
    const named = [...new Set(rows.filter((r) => r.cls === "checkable" || r.cls === "tagged-unreachable").map((r) => r.skill!))];
    const wouldTag = [...new Set(rows.filter((r) => r.cls === "confirmed-hidden" || r.cls === "exposed-untagged").map((r) => r.tag!))];
    if (NO_ARITH(def.needs) && named.length) contradictions.push(`declares needs with no arithmetic, but its steps name ${named.sort().join(", ")} (recovery then ignores the declared needs)`);
    if (NO_ARITH(def.needs) && wouldTag.length) contradictions.push(`declares needs with no arithmetic, but its questions do ${wouldTag.sort().join(", ")}`);
    const seenSkills = new Set([...named, ...wouldTag, ...rows.filter((r) => r.cls === "own").map((r) => r.skill!)]);
    for (const n of def.needs.filter((c) => RECOVERABLE.has(view.target(c)) && !seenSkills.has(view.target(c)))) contradictions.push(`declares it needs ${n}, but no sampled question does that arithmetic`);
  }
  const thin = branches.filter((b) => !b.sufficient);
  // not enough evidence: no questions, a candidate that could not be built, or ANY branch short of MIN_BRANCH questions. Only
  // something confirmed hidden elsewhere can be said of such a family; it is never called clean.
  const unknownWhy = !qs.length ? "no question could be sampled" : failed ? `${failed} candidate${failed === 1 ? "" : "s"} could not be built` : thin.length ? `${thin.length} branch${thin.length === 1 ? " has" : "es have"} fewer than ${MIN_BRANCH} questions` : null;
  const checks: Partial<Record<RecoveryStatus, number>> = {};
  for (const r of rows) if (r.found === "declared" && r.recovery.status !== "no-skill") checks[r.recovery.status] = (checks[r.recovery.status] ?? 0) + 1;
  const verdict: Verdict = hidden.length ? (exposed ? "partly-hidden" : "hidden") : unknownWhy ? "unknown" : exposed ? "exposed" : "no-arithmetic";
  const ex = hidden[0] ?? null;
  return {
    id: def.id, competency: def.competency, grade: lowest(qs.map((q) => q.grade)), verdict, samples: qs.length, failed, branches,
    hiddenSteps: [...new Set(hidden.map((r) => r.step))].sort(),
    suspectedSteps: [...new Set(rows.filter((r) => r.cls === "suspected").map((r) => r.step))].sort(),
    contradictions, recovery, checks, evidence: unknownWhy ? "insufficient" : "sufficient",
    skills: [...new Set(hidden.map((r) => r.tag!))].sort(),
    example: ex ? `${ex.step} (${ex.fixture.join(", ")}): hides ${ex.operation}` : null,
    ...(unknownWhy ? { note: unknownWhy } : {}),
  };
}

export const hides = (r: FamilyReport) => r.verdict === "hidden" || r.verdict === "partly-hidden";
/** The defects of a family the ratchet holds still, as stable keys (no numbers: the construction, not the fixture). */
export function defectKeys(r: FamilyReport): string[] {
  const keys = r.branches.flatMap((b) => b.rows.filter((x) => x.cls === "confirmed-hidden" || x.cls === "invalid-declared" || x.cls === "reversed-dependency").map((x) => `${x.cls} ${x.step} ${x.construction}`));
  // recovery that asks about another operation, or nothing, on a declared arithmetic step
  const rec = r.branches.flatMap((b) => b.rows.filter((x) => x.recovery.status === "other-operation" || x.recovery.status === "no-probe").map((x) => `recovery ${x.recovery.status} ${x.step} ${x.skill} ${(x.recovery.why ?? "").replace(/^step: /, "")}`));
  return [...new Set([...keys, ...rec, ...r.contradictions.map((c) => `contradiction ${c}`), ...(r.verdict === "unknown" ? ["unknown"] : [])])].sort();
}
/** The ratchet file: every family with a defect today, and exactly which defects. */
export interface Baseline { version: string; counts: Record<Verdict, number>; families: Record<string, { verdict: Verdict; defects: string[] }> }
export function baselineOf(rs: FamilyReport[]): Baseline {
  const counts = { exposed: 0, "partly-hidden": 0, hidden: 0, "no-arithmetic": 0, unknown: 0 } as Record<Verdict, number>;
  for (const r of rs) counts[r.verdict]++;
  const families: Baseline["families"] = {};
  for (const r of [...rs].sort((a, b) => a.id.localeCompare(b.id))) { const defects = defectKeys(r); if (defects.length) families[r.id] = { verdict: r.verdict, defects }; }
  return { version: VERSION, counts, families };
}
/**
 * The ratchet. `worse`: a defect today that the baseline does not record, in a new family OR in one already listed (a
 * listed family cannot gain a hidden operation, an invalid step or a contradiction and stay inside the baseline).
 * `stale`: a recorded defect that is gone (lower the baseline, so it cannot come back unseen).
 */
export function compare(base: Baseline, rs: FamilyReport[]): { worse: string[]; stale: string[] } {
  const worse: string[] = [], stale: string[] = [];
  const now = new Map(rs.map((r) => [r.id, defectKeys(r)]));
  for (const [id, keys] of now) { const had = new Set(base.families[id]?.defects ?? []); for (const k of keys) if (!had.has(k)) worse.push(`${id}: ${k}`); }
  for (const [id, f] of Object.entries(base.families)) { const cur = new Set(now.get(id) ?? []); for (const k of f.defects) if (!cur.has(k)) stale.push(`${id}: ${k}`); }
  return { worse, stale };
}
