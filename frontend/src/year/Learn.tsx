import { barGraphMarks } from "../../../packages/learning/src/lesson-marks";
import { MarksSvg } from "./Scene";
import { contentEligibility, topicReferral } from "../../../packages/learning/src/explanation-review";
import { teachingEligibility } from "../../../packages/learning/src/teaching-contract";
import { releaseOf } from "../../../packages/learning/src/review";
import { geometryTask } from '../../../packages/learning/src/geometry-task';
/**
 * The learning views of My Learning Year: one skill module (Explore → Strategy → Chapter → Practise → Verify), the
 * recovery from a problem the learner is stuck on, and a single question (a challenge or a problem fragment).
 * Every decision comes from the shared engine (moduleState, recovery); these views only show it and record answers.
 */
import { plainAnswer } from "../../../packages/learning/src/plain-answer";
import { supportStep } from "../../../packages/learning/src/support-ladder";
import { checkWorkingLines } from "../../../packages/learning/src/line-check";
import { MORE_KEYS, typeKey } from "./working-keys";
import { scheduleNote } from "../../../packages/learning/src/due-display";
import { useEffect, useMemo, useState, useRef } from "react";
import {useResume} from "./resume";
import { Figure, describe, legacyStripKind, legacyStrips, stripsFor } from "./Figure";
import { SketchPad } from "./SketchPad";
import { ScenePlayer } from "./Scene";
import type { Scene } from "../../../packages/learning/src/scene";
import { GuessFirst, PlayFirst, RecipeLesson } from "./Recipe";
import { lessonPictures, screenPictures } from "./guess-picture";
import { Explore } from "./Explore";
import { StepCoach, classOfSkill } from "./StepCoach";
import { WhereUsed } from "./WhereUsed";
import { TermText } from "./Terms";
import { MatrixAnswer } from "./MatrixAnswer";
import { LiftHelp, StartHere, SteppedMath, whyTaps } from "./StartHere";
import { understandingOf } from "../../../packages/learning/src/foundations";
import { ScribblePad } from "./ScribblePad";
import { useOwnExample } from "./OwnNumbers";
import { LongDivisionPaper, divisionOf } from "./LongDivisionPaper";
import { WorkedByYou } from "./WorkedByYou";
import { SmallAsk as StepHelp } from "./SmallAsk";
import { ownIt } from "../../../packages/learning/src/taught";
import { helpMethods, stepsHelp } from "../../../packages/learning/src/step-help";
import { lessonWayOf } from "../../../packages/learning/src/lesson-way";
import { recipeFor } from "../../../packages/learning/src/recipe";
import { practiceScene, sceneForQuestion, sceneIsPicture } from "../../../packages/learning/src/scenes";
import { HANDWRITING_ENABLED } from "../writing/features";
import { writtenTask } from "../../../packages/learning/src/written";
import { moduleFor, needsMarking } from "../../../packages/learning/src/content";
import { creditOf } from "../../../packages/learning/src/grade";
import { question, type Question, type Screen, type Strategy } from "../../../packages/learning/src/content";
import { answerFeedback } from "../../../packages/learning/src/answer-feedback";
import { rightAnswer, type SkillEvidence } from "../../../packages/learning/src/evidence";
import { sitting, tiring } from "../../../packages/learning/src/session-fatigue";
import { graph } from "../../../packages/learning/src/graph";
import { guessOf, problemOf, stepWhys } from "../../../packages/learning/src/families";
import { retriesLeft, reviewStrategy as reviewStrategyFor, familyOf, investigateContext, moduleState, recovery, type Established, type ModulePhase } from "../../../packages/learning/src/intervention";
import { decide } from "../../../packages/learning/src/session";
import { prepRight, type PrepAsk } from "../../../packages/learning/src/prep";
import { compose, kidQuestion, type Ask as KidAsk, type PlacesAsk } from "../../../packages/learning/src/kid-say";
// deep-recovery@0 in a module (RESEARCH, research builds only, default off: deep-recovery-flag.ts; MODULE-RECOVERY.md)
import { deepRecoveryOn, deepPathwayAllowed, DEEP_EVALUATION } from "./deep-recovery-flag";
import { deepModuleState } from "../learning/deep-module";
import { DEEP_GOAL_POLICY } from "../learning/deep-goal";
import { afterHelpOf, qualifyReason, skillLabel } from "../learning/deep-evidence";
import { DeepRecovery } from "./DeepRecovery";
import { DeepModuleHandoff } from "./DeepRecoveryHandoff";
// the build constant is read here directly (as in Main.tsx) so a shipped bundle folds this to false and never reads ?deep
declare const OPENPATH_DEEP_RECOVERY: boolean;
const DEEP_MODULE = typeof OPENPATH_DEEP_RECOVERY !== "undefined" && OPENPATH_DEEP_RECOVERY === true && deepRecoveryOn();
import type { Assessment } from "../../../packages/learning/src/assessment";
import { workingFeedback } from "../journey/renderer-adapter";
import type { GradingDecision } from "../../../packages/learning/src/grading/decision";
import { Icon } from "./icons";
import type { LearnerRecords, LearningActivity, ServerDecision } from "../../../packages/learning/src/records";
import { currentEnrolment } from "../../../packages/learning/src/records";
import { authoritativeView } from "../../../packages/learning/src/grading/view";
import { semanticsOf } from "../../../packages/learning/src/grading/parse";
import { examplesFor, SYNTAX } from "../../../packages/learning/src/grading/syntax";
import { KID, kidName } from "./kid";
import { FeedbackBox } from "./Feedback";
import { checkLines, simplerFor } from "../../../packages/learning/src/working";

import { mx } from "./MatrixText";
export const LETTERS = ["A", "B", "C", "D"];

export interface Ctx {
  records: LearnerRecords;
  module?: (competency: string, withinRecovery?: boolean) => ReturnType<typeof moduleState>;
  evidence: (id: string) => SkillEvidence;
  now: number;
  session: string;
  saving: boolean;
  answer: (qid: string, response: string, activity: LearningActivity, o?: { hints?: number; context?: string; working?: string[]; clarifications?: number }) => Promise<boolean>;
  /** `episode` (research, deep-recovery@0): the recovery that delivered this lesson; omitted everywhere else */
  teach: (competency: string, strategy: string, rule: string, o?: { episode?: string }) => Promise<boolean>;
  /** understanding@1: a finished round of a start-here idea's questions (what was done; never evidence of the skill) */
  understand?: (competency: string, concept: string, round: number, asked: number, firstTry: number) => Promise<boolean>;
  /** the server's recorded decision for the answer just saved (authoritative); null when the server recorded none */
  recorded?: () => ServerDecision | null;
}
export const STATUS_WORD: Record<SkillEvidence["status"], string> = {
  verified: "Verified",
  transfer: "Shown on your own, also on new problems",
  independent: "Shown on your own",
  review: "Review needed",
  guided: "Learning (with help so far)",
  exposure: "Started",
  not_started: "Not started",
};
export const statusClass = (s: SkillEvidence["status"]) => (s === "verified" ? "verified" : s === "independent" || s === "transfer" ? "shown" : s === "not_started" ? "not_started" : "active");

const FLOW = ["Explore", "Strategy", "Chapter", "Practise", "Verify"] as const;
/** What each step is, in a learner's words. */
const KID_FLOW_WORDS: Record<(typeof FLOW)[number], string> = { Explore: "Let's see what you know", Strategy: "The idea", Chapter: "How to do it", Practise: "On your own", Verify: "Check again later" };
/** kid-steps@1: the child's words follow what the step actually is: practice with hints is not "on your own", and the
 *  practice after it is not yet the check that comes back later */
const kidStepWord = (p: ModulePhase, step: number) => (p === "guided" ? "Practise with help" : p === "check" ? "On your own" : p === "retention" ? "Check again later" : step === 4 ? "More practice" : KID_FLOW_WORDS[FLOW[step]]);
const FLOW_WORDS: Record<(typeof FLOW)[number], string> = { Explore: "Find your starting point", Strategy: "See the idea", Chapter: "Learn the method", Practise: "Practise on your own", Verify: "Check it again later" };
const flowIndex = (p: ModulePhase) => (p === "explore" || p === "recover" ? 0 : p === "strategy" ? 1 : p === "chapter" ? 2 : p === "guided" || p === "check" ? 3 : 4);
const activityOf = (phase: ModulePhase, q: Question): LearningActivity =>
  phase === "explore" ? "diagnostic" : phase === "strategy" ? "probe" : phase === "guided" ? "guided" : phase === "check" ? "check" : phase === "retention" ? "retention" : q.role === "transfer" ? "transfer" : "practice";
/** The example under an answer box: the format's own first example, except that a list of whole numbers that are not
 *  negative is shown as "4, 9" (a list example with a negative number looked wrong under a question about primes). */
function exampleFor(q: { type: string; answer?: string }): string {
  const sem = semanticsOf({ type: q.type as never, answer: q.answer ?? "" });
  const first = examplesFor(sem)[0] ?? "12";
  return sem.kind === "solution-set" && !/-/.test(q.answer ?? "") && !/[a-z]/i.test(q.answer ?? "") ? "4, 9" : first;
}
/** kid-look@1: what a right answer says (picked by the question, so it does not flicker on a re-render) */
const CHEERS = [{ word: "Correct! Well done.", emoji: "🎉" }, { word: "Yes, that's right!", emoji: "⭐" }, { word: "Brilliant!", emoji: "🌟" }, { word: "Spot on!", emoji: "✨" }];
const COUNTS: Record<LearningActivity, string> = {
  diagnostic: "On your own · a short check to find the starting point",
  probe: "On your own · what you already know",
  guided: "Practice with help · a hint is there if you want it",
  check: "On your own · no hints",
  practice: "On your own",
  transfer: "On your own · a new kind of problem",
  retention: "On your own · delayed check",
  original: "On your own",
  challenge: "On your own · enrichment",
};

export interface Fb {
  qid: string;
  response: string;
  right: boolean;
  working?: string[];
  activity?: LearningActivity;
  /** assessment@1: the decision behind `right`. credit null = undecided: the answer is saved, not marked wrong, and not counted either way. */
  assessment?: Assessment;
  decision?: ServerDecision;
}

const ANSWER_LABEL: Record<string, string> = {
  integer: "Your answer (a whole number)",
  fraction: "Your answer (a fraction such as 3/4, or a decimal)",
  set: "Your answers, separated by a comma",
  polynomial: "Your answer (an expression in x)",
  exact: "Your answer (exact: use √ or sqrt, fractions, letters)",
  roots: "Your answers, separated by a comma (exact)",
  tuple: "Your answer, in brackets, e.g. (3, −2)",
  matrix: "Your answer, row by row, e.g. [[1, 2], [3, 4]]",
  interval: "Your answer, e.g. x > 3, or −1 < x ≤ 4, or (−∞, 2]",
  ratio: "Your answer, e.g. 3:4",
  mixed: "Your answer as a mixed number, e.g. 3 2/5",
  expression: "Your answer (an expression: sin, cos, ln, e^x, ^ for powers)",
  antiderivative: "Your answer (+ C may be written or not)",
};
/** How to type an answer: examples generated from the strict parser's own accepted syntax (grading/syntax.ts; each is tested to parse as shown). */
function SyntaxHelp({ q }: { q: { type: string; answer?: string } }) {
  const sem = semanticsOf({ type: q.type, answer: q.answer ?? "" });
  const g = SYNTAX.find((x) => x.kind === sem.kind);
  if (!g) return null;
  return (
    <details className="syntax-help">
      <summary>How to type it</summary>
      <p>Accepted: {examplesFor(sem).map((e, i) => <span key={i}>{i ? ", " : ""}<code>{e}</code></span>)}</p>
      {g.notAccepted.length > 0 && <p>Not accepted: {g.notAccepted.map((x, i) => <span key={i}>{i ? "; " : ""}<code>{x.text}</code> ({x.why})</span>)}</p>}
    </details>
  );
}
/** working-steps@1: a child writes her working one line per box, with × ÷ keys. In practice each line is checked as she
 *  goes (a true calculation gets a tick; a slip says what it should be); in a test nothing is marked until the end.
 *  next-step@1: the next empty line is there as soon as the last one has something in it (up to eight lines), so there
 *  is no button to ask for it; Enter moves to it. */
const KEYS = ["×", "÷", "+", "−", "=", "(", ")"];
/** line-check@1: the keys a question beyond arithmetic needs under its working (an unknown, a power, a root, an integral) */
const beyondArithmetic = (competency: string) => /algebra|calculus|trig|function|equation|polynomial|quadratic|coordinate|logarithm/i.test(competency);
function WorkingSteps({ value, setValue, check, more = false }: { value: string; setValue: (v: string) => void; check: boolean; more?: boolean }) {
  const typed = value ? value.split("\n") : [""];
  // the box for the next step is always waiting under the last one written
  const lines = typed[typed.length - 1].trim() && typed.length < 8 ? [...typed, ""] : typed;
  const [focus, setFocus] = useState(0);
  const [done, setDone] = useState<Set<number>>(new Set());
  // live@1: a step is looked at as soon as the child pauses on a finished calculation (… = a number), not only on leaving
  // the box; all of it on the device (nothing is fetched or saved for it)
  const pause = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settle = (i: number, text: string) => {
    if (pause.current) clearTimeout(pause.current);
    // … = a number, or (line-check@1) a finished line with an unknown, a bracket or limits at its end
    if (/=\s*-?\d+(?:\.\d+)?\s*$/.test(text) || /=.*[\dxyC)\]²³°]\s*$/.test(text)) pause.current = setTimeout(() => setDone((d) => new Set(d).add(i)), 700);
  };
  const put = (ls: string[]) => setValue(ls.join("\n"));
  const insert = (k: string) => put(lines.map((l, i) => (i === focus ? typeKey(l, k) : l)));
  const mark = (i: number) => {
    if (!check || !done.has(i)) return null;
    const r = checkWorkingLines(lines)[i] ?? { state: "unreadable" };
    if (r.state === "right") return <span className="ws-mark ok" aria-label="Right">✓</span>;
    if (r.state === "wrong") {
      // a smaller question about the same numbers where one can be made; otherwise the plain note
      const smaller = simplerFor(lines[i]);
      if (smaller) return <StepHelp key={lines[i]} ask={smaller} />;
      const m = r.why?.match(/^(.*) is (.*), but (.*) is .*$/); return <span className="ws-mark bad">{m && /^[-−\d.,\s]+$/.test(m[3]) ? `${m[1]} is ${m[2]}, not ${m[3]}` : r.why ?? "Check this step"}</span>;
    }
    return null;
  };
  return (
    <div className="ws">
      {lines.map((l, i) => (
        <div key={i} className="ws-line">
          <span className="ws-n">{i + 1}</span>
          <input aria-label={`Step ${i + 1}`} inputMode="text" autoComplete="off" value={l} placeholder={i === 0 ? "e.g. 90 × 7 = 630" : ""}
            onFocus={() => setFocus(i)} onBlur={() => setDone(new Set(done).add(i))}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setDone(new Set(done).add(i)); const next = e.currentTarget.closest(".ws")?.querySelectorAll<HTMLInputElement>(".ws-line input")[i + 1]; if (next) { setFocus(i + 1); next.focus(); } } }}
            onChange={(e) => { put(lines.map((x, j) => (j === i ? e.target.value : x))); const d = new Set(done); d.delete(i); setDone(d); settle(i, e.target.value); }} />
          {mark(i)}
        </div>
      ))}
      <div className="ws-keys">
        {[...KEYS, ...(more ? MORE_KEYS : [])].map((k) => <button key={k} type="button" className="ws-key" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(k)}>{k}</button>)}
      </div>
      <p className="small muted">{check ? "One step per line. Each line gets a tick when it's right." : "One step per line. It's checked with your answer at the end."}</p>
    </div>
  );
}

/** test-later@1: which activities are a test (answers marked at the end) and which are practice (marked straight away) */
const isTest = (a: LearningActivity) => a !== "guided" && a !== "practice";
/** session-fatigue@1: late in a sitting that is going downhill (against its own start), a gentle offer of a short break.
 *  Once per sitting; "Keep going" closes it. It marks nothing. */
const breakOffered = new Set<string>();
function BreakNote({ records, onBreak }: { records: LearnerRecords; onBreak: () => void }) {
  const [, redraw] = useState(0);
  const s = sitting(records.attempts), key = s[0]?.at ?? "";
  const why = tiring(records.attempts, rightAnswer);
  if (!why || !key || breakOffered.has(key)) return null;
  const close = () => { breakOffered.add(key); redraw((x) => x + 1); };
  return (
    <div className="kid-break" role="note" aria-label="Time for a break?">
      <p><b>Time for a short break? 🧃</b> {why === "slow" ? "These are taking longer than they did at the start." : "A few have gone wrong in a row, and that often means a tired brain."} Ten minutes away, a stretch and some water help. Everything is saved.</p>
      <div className="kid-break-actions"><button className="secondary" onClick={() => { close(); onBreak(); }}>Take a break</button> <button className="link" onClick={close}>Keep going</button></div>
    </div>
  );
}

/** test-later@1: an answer held for the end of a test; `marks` are the server's line verdicts on its working (✓ checked,
 *  ✗ the first line that does not follow, null not checked), `why` the reason for the ✗ */
type Held = { qid: string; response: string; right: boolean; working?: string[]; marks?: ("ok" | "bad" | null)[]; why?: string };
function serverMarks(f: { qid: string; decision?: unknown }): Pick<Held, "marks" | "why"> {
  const d = f.decision as (GradingDecision & { decidedBy?: string; questionId?: string }) | undefined;
  if (!d || d.decidedBy !== "server" || d.questionId !== f.qid || !d.working || d.working.status === "none" || d.working.status === "unsupported") return {};
  const j = workingFeedback(d); if (!j) return {};
  return { marks: j.steps.map((st) => (st.verified ? "ok" : st.badge === "invalid" ? "bad" : null)), ...(d.working.firstInvalid?.reason ? { why: d.working.firstInvalid.reason } : {}) };
}
function TestReview({ held, onDone }: { held: Held[]; onDone: () => void }) {
  const right = held.filter((h) => h.right).length;
  return (
    <div className="stack test-review">
      <div className={`feedback ${right === held.length ? "good kid-cheer" : "kid-soft"}`} role="status">
        {/* one question on its own reads as one answer, not as "0 of 1 right" */}
        <strong>{held.length === 1 ? (right ? "That's right! 🎉" : "Not quite.") : right === held.length ? "All right! 🎉" : `${right} of ${held.length} right`}</strong>
        <p>{held.length === 1 ? (right ? "Well done." : "Here's how it went. Ask for the steps one at a time.") : right === held.length ? "Every answer was right." : "Here's how each one went. Tap for the steps on the ones to look at again."}</p>
      </div>
      <ol className="review-list">
        {held.map((h, i) => {
          const q = question(h.qid);
          const k = safeKid(q);
          const mix = h.right ? null : answerFeedback(q, h.response);
          return (
            <li key={`${h.qid}-${i}`} className={h.right ? "ok" : "bad"}>
              <p className="review-q">{mx(k?.say ?? q.prompt)}</p>
              <p className="review-a">{h.right ? "✓" : "✗"} Your answer: <b>{h.response || "—"}</b>{h.right ? "" : ` · Right answer: ${q.answer}`}</p>
              {!!h.working?.length && (
                <ol className="review-working" aria-label="Your working">
                  {h.marks ? h.working.map((l, j) => <li key={j}>{l} {h.marks![j] === "ok" ? <span className="ws-mark ok">✓</span> : h.marks![j] === "bad" ? <span className="ws-mark bad">← {h.why ?? "check this step"}</span> : null}</li>)
                  : h.working.map((l, j) => { const c = checkLines(h.working!)[j]; const m = c.why?.match(/^(.*) is (.*), but (.*) is .*$/); return <li key={j}>{l} {c.state === "right" ? <span className="ws-mark ok">✓</span> : c.state === "wrong" ? <span className="ws-mark bad">← {m ? `${m[1]} is ${m[2]}, not ${m[3]}` : "check this step"}</span> : null}</li>; })}
                </ol>
              )}
              {mix && <p className="kid-slip"><b>That's a common slip.</b>{mix.principle ? ` ${mix.principle}` : ""}</p>}
              {!h.right && <StepByStep solution={q.solution} />}
            </li>
          );
        })}
      </ol>
      <div className="actions sticky"><button className="primary" onClick={onDone}>Carry on</button></div>
    </div>
  );
}

/** help-steps@1: after a wrong answer a child sees the working one step at a time, asking for each (she does the
 *  thinking between them), instead of the whole solution at once. */
const solutionSteps = (t: string) => t.split(/(?<=[.!?])\s+(?=\S)/).map((x) => x.trim()).filter(Boolean);
function StepByStep({ solution }: { solution: string }) {
  const steps = solutionSteps(solution);
  const [shown, setShown] = useState(0);
  return (
    <div className="kid-steps">
      {shown > 0 && <ol>{steps.slice(0, shown).map((x, i) => <li key={i}>{x}</li>)}</ol>}
      {shown < steps.length && (
        <button type="button" className="secondary" onClick={() => setShown(shown + 1)}>
          {shown === 0 ? (steps.length === 1 ? "Show me how" : "Show me the first step") : shown === steps.length - 1 ? "Show the last step" : "Show the next step"}
        </button>
      )}
      {shown === 0 && <p className="small muted">Try it again in your head first. Then ask for one step at a time.</p>}
    </div>
  );
}

/** kid-say@1: a lesson's words for a child: the first sentence of each part, the rest one tap away ("Tell me more"). */
const KID_TITLES: Record<string, string> = { "The method": "How to do it", "The idea": "The big idea", "A common wrong answer": "Watch out for this" };
const kidTitle = (t: string) => KID_TITLES[t] ?? t;
const firstSentence = (t: string) => { const m = t.match(/^.+?[.!?](?=\s+[A-Z(])/); return m && m[0].length < t.length ? [m[0], t.slice(m[0].length).trim()] : [t, ""]; };
/** fold@2: text is folded only for young readers (Classes 1 to 5) and only when there is enough to fold: a single short
 *  line behind "Tell me more" is a tap for nothing, and an older learner reads the whole explanation. */
const FOLD_AT_LEAST = 140;
function KidText({ text, fold = true, competency }: { text: string[]; fold?: boolean; competency?: string }) {
  const split = text.map(firstSentence);
  const worth = fold && split.map(([, rest]) => rest).join(" ").length >= FOLD_AT_LEAST;
  const parts = worth ? split : text.map((t) => [t, ""] as [string, string]);
  const more = parts.map(([, rest]) => rest).filter(Boolean);
  return (
    <>
      {parts.map(([head], k) => <TermText key={k} text={head} competency={competency} />)}
      {more.length > 0 && (
        <details className="kid-more">
          <summary>Tell me more</summary>
          {more.map((t, k) => <TermText key={k} text={t} competency={competency} />)}
        </details>
      )}
    </>
  );
}
/** money-piles@1: in a test a picture that can be worked with is only shown (tests stay free of help). */
const still = <T extends { type?: string }>(v: T, test: boolean): T => (test && v.type === "money" ? { ...v, still: true } : v);
const safeKid = (q: Question) => { try { return kidQuestion(q); } catch { return null; } };
/** kid-say@1: the answer shaped the way the question suggests (₹ before, a unit after, m and cm boxes, tap to order,
 * tap one); it hands back the same answer string the typed box would. */
export function KidAnswer({ ask, answer, type, setValue, disabled }: { ask: KidAsk | PlacesAsk | PrepAsk; answer: string; type: string; setValue: (v: string) => void; disabled: boolean }) {
  const [parts, setParts] = useState<string[]>([]);
  const put = (next: string[], done: boolean) => { setParts(next); setValue(done ? compose(ask, next, answer, type) : ""); };
  if (ask.kind === "tap")
    return (
      <div className="kid-taps" role="radiogroup" aria-label="Choose one">
        {ask.items.map((x) => (
          <button key={x.label} type="button" role="radio" aria-checked={parts[0] === x.value} className={`kid-tap ${parts[0] === x.value ? "picked" : ""}`} disabled={disabled} onClick={() => put([x.value], true)}>{x.label}</button>
        ))}
      </div>
    );
  if (ask.kind === "order") {
    const name = (x: string) => (ask.prefix ? `${ask.prefix} ${x}` : x);
    const left = ask.items.filter((x) => !parts.includes(x));
    return (
      <div className="kid-order">
        <div className="kid-taps" aria-label="Numbers to put in order">
          {left.map((x) => <button key={x} type="button" className="kid-tap" disabled={disabled} onClick={() => { const n = [...parts, x]; put(n, n.length === ask.items.length); }}>{name(x)}</button>)}
        </div>
        <ol className="kid-slots" aria-label={`Your order, ${ask.first} first`}>
          {ask.items.map((_, i) => (
            <li key={i}>{parts[i] ? <button type="button" className="kid-tap placed" disabled={disabled} aria-label={`Take back ${name(parts[i])}`} onClick={() => put(parts.filter((_, j) => j !== i), false)}>{name(parts[i])}</button> : <span className="kid-slot" />}</li>
          ))}
        </ol>
        <p className="small muted">Tap them in order, {ask.first} first. Tap one again to take it back.</p>
      </div>
    );
  }
  // draw@1: turn an arm on the protractor (5° steps); the answer is the angle between the two arms
  if (ask.kind === "turn") {
    const arm = parts[0] === undefined ? (ask.fixed === 0 ? 90 : 90) : ask.fixed === 0 ? Number(parts[0]) : 180 - Number(parts[0]);
    const set = (inner: number) => { const a = Math.max(0, Math.min(180, inner)); put([String(Math.abs(a - ask.fixed))], true); };
    return (
      <div className="kid-draw">
        <Figure v={{ type: "protractor", arms: [ask.fixed, arm] } as never} />
        <input type="range" min={0} max={180} step={5} value={arm} disabled={disabled} aria-label="Turn the arm" onChange={(e) => set(Number(e.target.value))} style={{ width: "100%" }} />
        <div className="kid-taps">
          <button type="button" className="kid-tap" disabled={disabled} onClick={() => set(arm + 5)}>◀ 5°</button>
          <button type="button" className="kid-tap" disabled={disabled} onClick={() => set(arm - 5)}>5° ▶</button>
        </div>
      </div>
    );
  }
  // draw@1: raise and lower each bar on the scale; the answer is the list of bar heights
  if (ask.kind === "bars") {
    const h = ask.labels.map((_, i) => Number(parts[i] ?? 0));
    const setBar = (i: number, lines: number) => { const n = h.map((v, j) => (j === i ? Math.max(0, Math.min(ask.lines, lines)) * ask.step : v)); put(n.map(String), n.every((v) => v > 0)); };
    const W = 60 * ask.labels.length + 50, H = 230;
    return (
      <div className="kid-draw">
        <MarksSvg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 420 }} role="img" aria-label="Your bar graph" marks={barGraphMarks(ask.labels, h, ask)} />
        <div className="kid-bars">
          {ask.labels.map((l, i) => (
            <div key={l} className="kid-taps" aria-label={`Bar for ${l}`}>
              <span>{l}</span>
              <button type="button" className="kid-tap" disabled={disabled} aria-label={`Lower the bar for ${l}`} onClick={() => setBar(i, h[i] / ask.step - 1)}>−</button>
              <button type="button" className="kid-tap" disabled={disabled} aria-label={`Raise the bar for ${l}`} onClick={() => setBar(i, h[i] / ask.step + 1)}>+</button>
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (ask.kind === "money")
    return (
      <div className="kid-fields">
        {["rupees", "paise"].map((l, i) => (
          <label key={l} className="kid-unit">
            <input aria-label={`Your answer: ${l}`} inputMode="numeric" autoComplete="off" value={parts[i] ?? ""} disabled={disabled} onChange={(e) => { const n = [0, 1].map((j) => (j === i ? e.target.value.replace(/\D/g, "") : parts[j] ?? "")); put(n, n.every((x) => x.trim())); }} />
            <span>{l}</span>
          </label>
        ))}
      </div>
    );
  if (ask.kind === "prep") {
    // prep@1: the steps before the answer are checked as they are typed; the answer box comes when they are done
    // a learner who does not need the steps can leave them: the answer box is then all there is (parts[2n+1] keeps it)
    const n = ask.steps.length, ok = (i: number) => prepRight(ask.steps[i], parts[i] ?? ""), skipped = parts[2 * n + 1] === "skip", all = skipped || ask.steps.every((_, i) => ok(i));
    const tries = (i: number) => Number(parts[n + 1 + i] ?? "0");
    const setPart = (i: number, v: string) => { const next = Array.from({ length: 2 * n + 2 }, (_, j) => (j === i ? v : parts[j] ?? "")); put(next, false); };
    const judge = (i: number) => { if (!(parts[i] ?? "").trim() || ok(i)) return; const next = Array.from({ length: 2 * n + 2 }, (_, j) => (j === n + 1 + i ? String(tries(i) + 1) : parts[j] ?? "")); put(next, false); };
    return (
      <div className="kid-prep" data-testid="kid-prep">
        {/* one at a time: a later step can show what an earlier one asked for (the common denominator) */}
        {!skipped && ask.steps.map((st, i) => (ask.steps.slice(0, i).every((_, j) => ok(j)) ? (
          <div key={st.lead} className="step-entry" data-prep={ok(i) ? "right" : tries(i) ? "wrong" : "asked"}>
            <label>
              <span>{st.lead}</span>
              <input aria-label={`First: ${st.lead}`} inputMode="decimal" autoComplete="off" value={parts[i] ?? ""} disabled={disabled || ok(i)} onChange={(e) => setPart(i, e.target.value)} onBlur={() => judge(i)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); judge(i); } }} />
              {st.after && <span className="step-unit">{st.after}</span>}
              {ok(i) && <span className="ws-mark ok" role="status">Yes.</span>}
            </label>
            {!ok(i) && tries(i) > 0 && <p className="kid-note" role="status">{tries(i) > 1 ? st.tell : st.why}</p>}
          </div>
        ) : null))}
        {all && (
          <label className="kid-prep-then">
            <span>{skipped ? "Your answer:" : ask.then}</span>
            <input aria-label="Your answer" inputMode={/[/ ]/.test(answer) ? "text" : "decimal"} autoComplete="off" value={parts[n] ?? ""} disabled={disabled} onChange={(e) => { const next = Array.from({ length: 2 * n + 2 }, (_, j) => (j === n ? e.target.value : parts[j] ?? "")); setParts(next); setValue(e.target.value.trim() ? compose(ask, [e.target.value], answer, type) : ""); }} />
          </label>
        )}
        {!all && <button type="button" className="link" data-testid="prep-skip" onClick={() => { const next = Array.from({ length: 2 * n + 2 }, (_, j) => (j === 2 * n + 1 ? "skip" : parts[j] ?? "")); put(next, false); }}>I can do it without these steps</button>}
      </div>
    );
  }
  if (ask.kind === "places") {
    // places@1: every seat needs its digit before the number can be checked, so an empty place has to be given its zero
    const full = (n: string[]) => ask.seats.every((x, j) => (n[j] ?? "").length === x.width || (j === 0 && (n[j] ?? "").length >= 1 && (n[j] ?? "").length <= x.width));
    // said once the last seat is reached with a seat still unfilled (not while the child is still typing along)
    const some = !!(parts[ask.seats.length - 1] ?? "") && !full(parts);
    return (
      <div>
        <div className="kid-fields kid-places">
          {ask.seats.map((x, i) => (
            <label key={x.label} className="kid-unit">
              <input aria-label={`${x.label}: ${x.width} digit${x.width === 1 ? "" : "s"}`} inputMode="numeric" autoComplete="off" maxLength={x.width} style={{ ["--seats" as never]: `${x.width * 0.95 + 1.1}em` }} placeholder={"·".repeat(x.width)} value={parts[i] ?? ""} disabled={disabled} onChange={(e) => { const n = ask.seats.map((_, j) => (j === i ? e.target.value.replace(/\D/g, "").slice(0, x.width) : parts[j] ?? "")); put(n, full(n)); }} />
              <span>{x.label}</span>
            </label>
          ))}
        </div>
        {some && <p className="kid-note" role="status">Every seat needs a digit. Which seats are empty? An empty seat holds 0.</p>}
      </div>
    );
  }
  if (ask.kind === "fields")
    return (
      <div className="kid-fields">
        {ask.labels.map((l, i) => (
          <label key={l} className="kid-unit">
            <input aria-label={`Your answer: ${l}`} inputMode="numeric" autoComplete="off" value={parts[i] ?? ""} disabled={disabled} onChange={(e) => { const n = ask.labels.map((_, j) => (j === i ? e.target.value : parts[j] ?? "")); put(n, n.every((x) => x.trim())); }} />
            <span>{l}</span>
          </label>
        ))}
      </div>
    );
  const unit = ask.kind === "box" ? ask : { before: undefined, after: undefined };
  const slash = ask.kind === "box" && (/\//.test(answer) || type === "mixed");
  return (
    <label className="kid-unit">
      {unit.before && <span>{unit.before}</span>}
      <input aria-label="Your answer" inputMode={ask.kind === "product" || slash ? "text" : "decimal"} autoComplete="off" placeholder={ask.kind === "product" ? "e.g. 2 × 3 × 3" : slash ? "e.g. 3/5" : "Your answer"} value={parts[0] ?? ""} disabled={disabled} onChange={(e) => put([e.target.value], !!e.target.value.trim())} />
      {unit.after && <span>{unit.after}</span>}
      {/* answer-keys@1: a phone's keyboards hide "/" behind a symbols page, so an answer that is a fraction gets its own key */}
      {slash && <button type="button" className="secondary kid-key" aria-label="Type a fraction bar" disabled={disabled} onClick={() => { const v = `${parts[0] ?? ""}/`; put([v], !!v.trim()); }}>/</button>}
    </label>
  );
}

/** An answer box for any question type. */
export function AnswerInput({ q, value, setValue, disabled }: { q: Pick<Question, "type" | "options" | "picks"> & { id?: string; answer?: string }; value: string; setValue: (v: string) => void; disabled: boolean }) {
  // pick@1: the answer is one of the values the question shows: tap it (submits exactly what typing it would)
  if (q.picks?.length)
    return (
      <div className="options picks" role="radiogroup" aria-label="Tap your answer">
        {q.picks.map((o, i) => (
          <button key={i} type="button" role="radio" aria-checked={value === o.value} className={`option ${value === o.value ? "picked" : ""}`} disabled={disabled} onClick={() => setValue(o.value)}>
            <span>{o.label}</span>
          </button>
        ))}
      </div>
    );
  if (q.type === "choice")
    return (
      <div className="options" role="radiogroup" aria-label="Choose one answer">
        {q.options!.map((o, i) => (
          <button key={i} type="button" role="radio" aria-checked={value === LETTERS[i]} className={`option ${value === LETTERS[i] ? "picked" : ""}`} disabled={disabled} onClick={() => setValue(LETTERS[i])}>
            <span className="letter">{LETTERS[i]}</span>
            <span>{mx(o)}</span>
          </button>
        ))}
      </div>
    );
  const task = q.type === "written" && q.id ? writtenTask(q.id) : null;
  if (task?.answer === "drawing" && !HANDWRITING_ENABLED)
    return <p role="note">This task requires a drawing or construction and is unavailable with keyboard input. It has not been changed to a final-answer question. Previously saved work remains available for educator review.</p>;
  if (task?.answer === "drawing")
    return <div className="field">Your drawing (an educator will look at it and mark it)<SketchPad value={value} onChange={setValue} canvas={task.canvas} disabled={disabled} /></div>;
  if (q.type === "written")
    return (
      <label className="field">
        Your written answer (an educator will read and mark it)
        <textarea aria-label="Your answer" rows={6} maxLength={4000} value={value} disabled={disabled} onChange={(e) => setValue(e.target.value)} />
      </label>
    );
  // matrix-entry@1: a child builds a matrix answer as a grid of boxes; nothing but numbers is typed
  if (KID && q.type === "matrix") return <MatrixAnswer value={value} setValue={setValue} disabled={disabled} />;
  const label = ANSWER_LABEL[q.type] ?? "Your answer";
  return (
    <label className="field">
      {/* a child gets the example in the box, not a label and a typing guide */}
      {!KID && label}
      <input aria-label="Your answer" inputMode={q.type === "integer" ? "numeric" : "text"} autoComplete="off" value={value} disabled={disabled} onChange={(e) => setValue(e.target.value)} placeholder={`e.g. ${exampleFor(q)}`} />
      {!KID && <SyntaxHelp q={q} />}
    </label>
  );
}

export function Feedback({ fb, onNext, label = "Continue", onRetry, onInvestigate }: { fb: Fb; onNext: () => void; label?: string; onRetry?: (hint:boolean) => void; onInvestigate?: () => void }) {
  const q = question(fb.qid);
  if (needsMarking(q))
    return (
      <div className="stack enter">
        <div className="feedback" role="status">
          <strong>Sent to be marked.</strong>
          <p>An educator will read your answer and mark it against the criteria. It counts only once it is marked correct; you will see the mark and the feedback under “Written work”.</p>
          <p className="small muted">{q.solution}</p>
        </div>
        <div className="actions sticky"><button className="primary" onClick={onNext}>{label}</button></div>
      </div>
    );
  const undecided = fb.assessment ? fb.assessment.credit === null : false;
  // answer-feedback@1: one answer cannot show why it was given: what is known about the answer, and the mathematics, never a claim
  const mixup = fb.right || undecided ? null : answerFeedback(q, fb.response);
  const trusted = fb.decision?.decidedBy === "server" && fb.decision.questionId === fb.qid ? fb.decision as unknown as GradingDecision : null;
  const judged = trusted ? workingFeedback(trusted) : null;
  // scenes@1: after a wrong answer, where the worked solution is shown (never before a retry: the scene states the answer),
  // the same question is also shown as its interactive scene
  const scene = !fb.right && !undecided && !onRetry ? sceneForQuestion(fb.qid) : null;
  return (
    <div className="stack enter">
      <div className={`feedback ${undecided ? "" : fb.right ? "good" : "bad"}${KID && !undecided ? (fb.right ? " kid-cheer" : " kid-soft") : ""}`} role="status">
        {KID && fb.right && !undecided && <span className="kid-burst" aria-hidden="true">{CHEERS[fb.qid.length % CHEERS.length].emoji}</span>}
        <strong>{undecided ? "Saved, not marked." : KID ? (fb.right ? CHEERS[fb.qid.length % CHEERS.length].word : "Not quite.") : fb.right ? "Right." : "Not this time."}</strong>
        {undecided && <p>{fb.assessment!.feedback.message}</p>}
        {!undecided && fb.assessment?.evidence.firstError && <p>{fb.assessment.feedback.message}</p>}
        {mixup && (KID
          ? <p className="kid-slip" data-feedback="answer-feedback@1"><b>That's a common slip.</b>{mixup.principle ? ` ${mixup.principle}` : " Check each step."}</p>
          : <p data-feedback="answer-feedback@1">{mixup.note}{mixup.principle ? ` ${mixup.principle}` : ""}</p>)}
        {fb.assessment?.clarification?.kind === "show-step" && !fb.working?.length && <p className="small muted">{fb.assessment.clarification.prompt}</p>}
        {(!onRetry || fb.right) && (KID ? (fb.right ? <details className="kid-why"><summary>How it works</summary><p>{q.solution}</p></details> : (stepsHelp(fb.qid) ? <StepCoach key={fb.qid} qid={fb.qid} opener="Show me how, one step at a time" /> : <StepByStep key={fb.qid} solution={q.solution} />)) : <p>{q.solution}</p>)}
        {scene && <ScenePlayer key={fb.qid} scene={scene} />}
        {onRetry && !fb.right && <><p>{KID ? "Have another go, or ask for a hint." : "Your answer and working are saved. A wrong answer alone does not tell us why."}</p><button className="secondary" onClick={()=>onRetry(false)}>Try again</button> <button className="link" onClick={()=>onRetry(true)}>Give me a hint</button></>}
      </div>
      {!!fb.working?.length && <div className={`feedback ${trusted?.working?.status === "invalid" ? "bad" : ""}`} role="note" aria-label="Your working">
        <strong>Your working</strong>
        <p>{judged?.message ?? "Your working is saved. It has not been marked right or wrong. Show an intermediate step or review a supported lesson; no method mastery is claimed."}</p>
        <ol>{fb.working.map((line,i)=><li key={i}>{mx(line)}{judged?.steps[i] && <span className="small"> — {judged.steps[i].verified ? "Checked" : judged.steps[i].badge === "invalid" ? "Check this step" : "Not checked"}</span>}</li>)}</ol>
      </div>}
      {/* adaptive loop: a wrong answer on a problem OpenPath can reason about opens the same recovery as "I'm stuck" */}
      {onInvestigate && !fb.right && !undecided ? <button className="secondary wide" onClick={onInvestigate}>Find out what went wrong</button> : null}
      <div className="actions sticky">
        <button className="primary" onClick={onNext}>{onRetry && !fb.right ? "Continue with another question" : label}</button>
      </div>
    </div>
  );
}

/** One question: answer, see feedback. */
/** `way`: the way the lesson just taught works it (taught-ways@2; see StepCoach), where the question follows a lesson. */
export function Ask({ qid, activity, ctx, onAnswered, context, hintAllowed = false, heading, resumeKey, previous, showHint = false, way }: { qid: string; activity: LearningActivity; ctx: Ctx; onAnswered?: (fb: Fb) => void; context?: string; hintAllowed?: boolean; heading?: string; resumeKey?: string; previous?: Fb; showHint?: boolean; way?: string | null }) {
  const q = question(qid);
  const [value, setValue] = useResume(resumeKey && `${resumeKey}:answer`, previous?.response ?? "");
  const [hint, setHint] = useResume(resumeKey && `${resumeKey}:hint`, showHint);
  const [working, setWorking] = useResume(resumeKey && `${resumeKey}:working`, previous?.working?.join("\n") ?? "");
  // ldiv-shown@1: a long-division question in practice shows the written layout ("6 ) 348") straight away, each step for
  // the child to enter; it counts as help only when a step is asked to be shown
  const longDiv = hintAllowed && KID && q.type !== "written" && !q.picks?.length && !!stepsHelp(qid) && helpMethods(qid)[0] === "Long division";
  const [workingOpen,setWorkingOpen] = useResume(resumeKey && `${resumeKey}:working-open`, !!working || longDiv);
  const [asked, setAsked] = useState(0);
  const [clarify, setClarify] = useState<string | null>(null);
  const submitting = useRef(false);
  // nothing to work out when the answer is tapped from the ones shown
  const workable = q.type !== "written" && !q.picks?.length;
  // one-help@1: "I'm stuck" and "Work it out step by step" are one place. Being stuck opens the working with the next
  // step asked there (a box to fill); a step the child cannot do is shown by its "Help" button, and the next one loads.
  // Typing one's own working is not help; asking for a step is, and is recorded as before.
  const [coachAsked, setCoach] = useResume(resumeKey && `${resumeKey}:coach`, false);
  const coach = coachAsked || longDiv;
  const ldivPaper = useMemo(() => (KID && q.type !== "written" && !q.picks?.length && !!stepsHelp(qid) && helpMethods(qid)[0] === "Long division" ? divisionOf(q.prompt) : null), [qid]); // eslint-disable-line react-hooks/exhaustive-deps
  const canCoach = hintAllowed && KID && workable && !!stepsHelp(qid);
  // help-count@1: how many steps were shown is kept with the answer (the record allows 0 to 5), so "needed one step"
  // and "needed every step" are not the same evidence
  const [helped, setHelped] = useState(0);
  const usedStep = () => { setHint(true); setHelped((n) => Math.min(5, n + 1)); };
  const askHelp = () => { setCoach(true); setWorkingOpen(true); setHint(true); };
  // together@1: a walk-through question opens with the step help already asked for; each step is the child's to type
  useEffect(() => { if (context === "together" && canCoach && !coach) askHelp(); }, [qid]); // eslint-disable-line react-hooks/exhaustive-deps
  // kid-say@1: the child build shows each generated question as one short ask (wording and answer shape only)
  const kq = KID && q.type !== "written" ? safeKid(q) : null;
  // support-ladder@1: a question that names its aids is asked with less of them as the child gets that kind right
  // alone (coins → columns → the bare question); a test is always bare. The step below can be asked for: the answer
  // then counts as helped.
  // scene-aid@2: a question whose own scene is the idea done by hand (rounding on a number line) offers it first, then its
  // still picture, then the bare question
  const sceneAid = useMemo(() => (KID && kq && !kq.aids ? practiceScene(qid) : null), [qid]); // eslint-disable-line react-hooks/exhaustive-deps
  const aids = kq?.aids ?? (sceneAid ? [{ name: sceneAid.kind === "numberline" ? "number line to move" : "picture to move", figure: sceneAid as never }, ...(kq?.figure ? [{ name: sceneAid.kind === "numberline" ? "number line" : "picture", figure: kq.figure }] : [])] : undefined);
  const famKey = qid.split(":").slice(0, 2).join(":") + ":";
  const autoStep = useMemo(() => {
    if (!aids) return 0;
    if (isTest(activity)) return aids.length;
    const tried = ctx.records.attempts.filter((a) => a.questionId.startsWith(famKey) && !isTest(a.activity)).map((a) => ({ right: creditOf(a.questionId, a.response) === true, helped: a.hints > 0 || a.solution || a.n > 1 }));
    return supportStep(tried, aids.length);
    // the step is settled when the question opens: saving its own answer must not change the picture under the child
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qid]);
  const [lower, setLower] = useResume(resumeKey && `${resumeKey}:support`, 0);
  const step = Math.max(0, autoStep - lower);
  const figure = aids ? aids[step]?.figure : kq ? kq.figure : q.figure;
  // an aid can also be a way of answering (the place-value chart); it fades to the question's own box like a picture
  const ask = aids?.[step]?.ask ?? kq?.ask;
  if (DEEP_EVALUATION && !releaseOf(qid)) return <p role="note" data-evaluation-stop="review-required">This question needs educator review before evaluation. Nothing is counted as solved.</p>;
  return (
    <div className="qcard enter" key={qid} data-qid={qid}>
      {heading && <p className="eyebrow">{heading}</p>}
      {!KID && <span className="counted">{COUNTS[activity]}</span>}
      <p className="prompt">{mx(kq ? kq.say : q.prompt)}</p>
      {figure && ((figure as { type?: string }).type === "scene"
        ? <ScenePlayer key={`${qid}:${step}`} scene={figure as unknown as Scene} />
        : <Figure v={still(figure, isTest(activity))} />)}
      {aids && step > 0 && !isTest(activity) && <p><button type="button" className="link" data-testid="support-down" onClick={() => setLower(lower + 1)}>Show me the {aids[step - 1].name}</button></p>}
      {kq?.note && <p className="kid-note">{kq.note}</p>}
      {kq && ask && q.type !== "choice" && !q.picks?.length && (ask.kind !== "box" || ask.before || ask.after || ["integer", "fraction", "exact", "mixed"].includes(q.type))
        ? <KidAnswer key={`${qid}:${step}`} ask={ask} answer={q.answer} type={q.type} setValue={setValue} disabled={ctx.saving} />
        : <AnswerInput q={kq?.options ? { ...q, options: kq.options } : q} value={value} setValue={setValue} disabled={ctx.saving} />}
      {clarify && <p className={KID ? "recipe-reply" : "small"} role="status">{clarify}</p>}
      {workable && (
        <details className="working" open={workingOpen}>
          {/* Save activation before a queued native toggle can race editing/reload.
              Summary still supplies native focus and Enter/Space activation. */}
          <summary onClick={e=>{e.preventDefault();setWorkingOpen(!workingOpen);}}>{KID ? <>Work it out step by step{!workingOpen && <span className="working-inside"> · rough work and help inside</span>}</> : "Show your working (optional)"}</summary>
          <p className="small">{geometryTask(qid)?.labels}</p>
          {KID && coach && canCoach ? null : KID ? <WorkingSteps value={working} setValue={setWorking} check={activity === "guided" || activity === "practice"} more={beyondArithmetic(q.competency)} /> : <textarea aria-label="Your working" rows={3} value={working} onChange={(e) => setWorking(e.target.value)} placeholder={"One step per line, e.g.\n7 × 5 + 7 × 3 = 35 + 21 = 56"} />}
          {!KID && <p className="small muted">Any correct way is fine. Your working is kept with your answer; it does not change how the answer counts.</p>}
          {canCoach && (coach
            ? <StepCoach key={qid} qid={qid} way={way} shown onUsed={usedStep} />
            : <button type="button" className="secondary coach-help" data-testid="working-help" onClick={askHelp}><span aria-hidden="true">✋ </span>Help me with the next step</button>)}
          {/* one-place@1: everything for working a question out sits here: the steps, help, and the rough-work pad */}
          {!canCoach && hintAllowed && KID && <StepCoach key={qid} qid={qid} way={way} onUsed={usedStep} />}
          {/* ldiv-paper@1: a division gets its long-division layout as blank paper wherever the step help is not filling it
              in (in a test above all); like the pad it is never read */}
          {KID && !(coach && canCoach) && ldivPaper && <LongDivisionPaper key={`ldp:${qid}`} {...ldivPaper} />}
          {/* scribble@1: scratch paper, never read; like paper on the desk it is there in tests too */}
          {KID && <ScribblePad key={qid} />}
        </details>
      )}
      {(hint || showHint) && !(coach && canCoach && !q.hint && !showHint) && <aside className="hint" aria-label="Contextual help"><p>{q.hint ?? "Look at the explanation and try one part at a time."}</p>{showHint && <p>{q.solution}</p>}</aside>}
      <div className="actions">
        {hintAllowed && q.hint && !hint && <button className="secondary" type="button" onClick={() => setHint(true)}>Show a hint</button>}
        {/* step-help@1: in practice with help, a stuck child asks for one rung at a time; using it is recorded as help (a hint) */}
        {/* help for a question with working lives inside "Work it out step by step"; a tapped answer keeps it here */}
        {!workable && hintAllowed && KID && <StepCoach key={qid} qid={qid} way={way} onUsed={usedStep} />}
        <button
          className="primary"
          disabled={(!value.trim() && !working.trim()) || ctx.saving || (q.type === "written" && writtenTask(q.id)?.answer === "drawing" && !HANDWRITING_ENABLED)}
          onClick={async () => {
            if (submitting.current) return;
            // plain-answer@1: "7 birds" for "How many birds…?" is the number 7 (never a unit, never a word the question does not use)
            const sent = plainAnswer(q.prompt, q.type, value);
            const lines = working.split("\n").map((l) => l.trim()).filter(Boolean);
            // calculus-working@1: a calculus derivation may run to 100 lines of 200 characters
            const [maxLines, maxChars] = /calculus|differentia|integra|limit/.test(q.competency) ? [100, 200] : [8, 80];
            if (lines.length > maxLines || lines.some((line) => line.length > maxChars)) { setClarify(`Your work is still here. Use at most ${maxLines} lines, with at most ${maxChars} characters per line, before checking.`); return; }
            // one decision per submission (assessment@1): the answer box is graded first; an unreadable answer gets ONE short clarification, then it is saved as undecided
            const preview = needsMarking(q) ? null : decide(qid, sent, lines, asked);
            // ask-first@1 (the child build): an answer that cannot be read is not sent. The child is shown how to write it and
            // tries again at once; nothing is recorded, so writing "7 birds" twice can no longer pause the skill (pause@1
            // counts unreadable answers that were sent). Elsewhere the first unreadable answer is recorded as before.
            if (KID && preview?.clarification && preview.credit === null && preview.feedback.kind === "clarify") { setClarify(`${preview.clarification.prompt} Nothing has been sent yet: change your answer and tap Check again.`); return; }
            submitting.current = true;
            let ok: boolean;
            try { ok = await ctx.answer(qid, sent, activity, { hints: Math.max(helped, hint || showHint || lower > 0 ? 1 : 0), ...(context ? { context } : {}), ...(lines.length ? { working: lines } : {}), ...(asked ? { clarifications: asked } : {}) }); } finally { submitting.current = false; }
            if (!ok) return;
            // release check A: show the server's recorded decision, never a conflicting preview of the unified grader
            const a = authoritativeView(preview, ctx.recorded?.() ?? null);
            if (a?.clarification && a.credit === null && a.feedback.kind === "clarify") { setAsked(asked + 1); setClarify(a.clarification.prompt); return; }
            setClarify(null);
            onAnswered?.({ qid, response: sent, activity, ...(ctx.recorded?.() ? { decision: ctx.recorded()! } : {}), right: a ? a.credit === true : creditOf(qid, sent) === true, ...(a ? { assessment: a } : {}), ...(lines.length ? { working: lines } : {}) });
          }}
        >
          {ctx.saving ? "Saving…" : "Check"}
        </button>
      </div>
      {KID && <FeedbackBox key={`feedback:${qid}`} where={qid} />}
    </div>
  );
}

export function Picture({ w, competency }: { w: NonNullable<Screen["widget"]>; competency?: string }) {
  // visuals@2: strips that state both fractions (bottomShaded / labels) are drawn by Figure (equal wholes, independent shading).
  // Legacy strips (top, bottom, shaded) state only the first fraction: the existing two-row picture with the derived equivalent
  // shading is kept only in an equivalence lesson, when that shading is exact; otherwise Figure says so in text (no guessed picture).
  // scene-aid@1: a picture the child moves (a question's own aid) is played, not drawn still
  if ((w as { type?: string }).type === "scene") return <ScenePlayer scene={w as unknown as Scene} />;
  if (w.type !== "strips" && w.type !== "array") return <Figure v={w} />;
  if (w.type === "strips") {
    const v = stripsFor(w, competency);
    if (!legacyStrips(v) || legacyStripKind(v) !== "equivalent") return <Figure v={v} />;
    const row = (n: number, shaded: number) => (
      <div className="strip" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {Array.from({ length: n }, (_, i) => <span key={i} className={i < shaded ? "on" : ""} />)}
      </div>
    );
    const top = w.top ?? 2;
    const bottom = w.bottom ?? 4;
    const shaded = w.shaded ?? 1;
    return (
      <figure className="strips" role="img" aria-label={describe(v)}>
        {row(top, shaded)}
        {row(bottom, (shaded * bottom) / top)}
      </figure>
    );
  }
  const rows = w.rows ?? 3;
  const cols = w.cols ?? 4;
  return (
    <figure className="array" style={{ gridTemplateColumns: `repeat(${cols}, 14px)` }} aria-label={`${rows} rows of ${cols} dots${w.split ? `, split after ${w.split}` : ""}`}>
      {Array.from({ length: rows * cols }, (_, i) => {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const second = w.split ? (rows >= cols ? r >= w.split : c >= w.split) : false;
        return <i key={i} className={second ? "second" : ""} />;
      })}
    </figure>
  );
}

export function Lesson({ s, onDone, saving, resumeKey, doneLabel = "Try it", competency, opening = false, grade = null }: { s: Strategy | { title: string; screens: Screen[] }; onDone: () => void; saving: boolean; resumeKey?: string; doneLabel?: string; competency?: string; opening?: boolean; grade?: number | null }) {
  const [stored, setI] = useResume(resumeKey, 0);
  // lesson-tools@1 (owner, 26 Nov 2026): in the child's lesson the method stays on screen and the extras (the worked
  // example, the scribble pad) are buttons that each add their panel, several at once; the question pinned above them
  const [tools, setTools] = useState<{ at: string; example: boolean | null; pad: boolean; small: boolean }>({ at: "", example: null, pad: false, small: false });
  // recipe@1: the opening lesson of a new skill that has a lesson recipe starts with it (question, guess, missions, name,
  // when to use it); of the written sections only the worked examples follow. Other lessons of the skill (another way of
  // explaining after a mistake, a review) are unchanged. Nothing in a recipe is evidence.
  const recipe = opening && competency && "id" in s ? recipeFor(competency) : null;
  const [recipeDone, setRecipeDone] = useResume<boolean>(resumeKey && recipe ? `${resumeKey}:recipe@1` : undefined, false);
  const screens = recipe ? s.screens.filter((x) => x.role === "worked-example") : s.screens;
  const i = Number.isInteger(stored) && stored >= 0 && stored < screens.length ? stored : 0;
  // own-numbers@1: the numbers of the example's question are tiles the child can change (replaces "What if the numbers change?")
  const ownEx = useOwnExample(KID ? screens[i]?.instance ?? null : null, competency);
  const m = competency ? moduleFor(competency) : null;
  if ("id" in s && s.requiresEducatorApproval && (!m || !contentEligibility(m, s, { competency: m.competency, mode: "supervised-evaluation", usage: "lesson" }).independentlyApproved))
    return <p role="note">{topicReferral}</p>;
  if (DEEP_EVALUATION && (!m || !("id" in s) || !contentEligibility(m, s, { competency: competency!, mode: "supervised-evaluation", usage: "lesson" }).independentlyApproved))
    return <p role="note" data-evaluation-stop="review-required">This explanation needs educator review before evaluation. Your place is saved.</p>;
  // with no worked example to follow, the recipe is the whole lesson (and is what a learner sees on coming back to it)
  if (recipe && (recipeDone !== true || !screens.length)) return <><RecipeLesson recipe={recipe} grade={grade} resumeKey={resumeKey && `${resumeKey}:recipe-step@1`} doneLabel={screens.length ? "Next" : doneLabel} onDone={() => { setRecipeDone(true); if (!screens.length) { setI(0); onDone(); } }} />{KID && <WhereUsed competency={competency} />}</>;
  const raw = screens[i];
  // kid-say@1: a worked example about a generated question reads (and pictures) the way the question will
  const kq = KID && raw.instance ? safeKid(question(raw.instance)) : null;
  const swap = (t: string) => (t === question(raw.instance!).prompt ? kq!.say : t);
  const sc = kq ? { ...raw, text: raw.text.map(swap), math: raw.math?.map(swap) } : raw;
  const last = i === screens.length - 1;
  // scenes@2: a section about a generated question gets that question's interactive scene (its own numbers), under any picture
  const scene = raw.instance ? sceneForQuestion(raw.instance) : null;
  // guess-first@1: in a new skill's opening lesson, the working of an example opens after a guess at its answer
  // play-first@1: where the example has a picture to move, that comes first instead (it would give a guess away)
  const play = opening && !!competency && !!scene && !!sc.math;
  const guess = !play && opening && competency && raw.instance && sc.math ? guessOf(raw.instance) : null;
  // guess-picture@1: before a guess only the question's own picture shows; the lesson's teaching picture (a worked
  // layout that would give the answer away) waits with the working
  const own = raw.instance ? ((kq?.figure ?? question(raw.instance).figure) as typeof raw.widget | undefined) : undefined;
  // no-spoiler@1: a teaching picture that shows the answer waits until the child has done the steps
  const byYou = KID && !!raw.instance && !!stepsHelp(raw.instance);
  const asked = byYou ? question(raw.instance!) : null;
  // lesson-own-picture@1: the question's picture stands with the question; the lesson's own comes with the working
  const two = kq ? screenPictures(raw.widget, question(raw.instance!).figure as typeof raw.widget | undefined, kq.figure as typeof raw.widget | undefined, kq.say, String(question(raw.instance!).answer)) : { own: null, lesson: raw.widget ?? null };
  const pics = lessonPictures(!!guess || !!two.own, guess ? own : two.own ?? own, two.lesson, byYou, asked ? String(asked.answer) : "", asked?.prompt ?? "");
  const later = !!pics.withWorking;
  const picture = pics.before && <Picture w={pics.before} competency={competency} />;
  const laterPicture = pics.withWorking && <Picture w={pics.withWorking} competency={competency} />;
  // explore@1: under the working of an example, its own numbers can be changed (lessons only)
  // lesson-interactions@1 (the child build): the working of an example is done by the learner, step by step, and not only read
  const afterPicture = pics.after && <Picture w={pics.after} competency={competency} />;
  const working = !sc.math ? (later ? laterPicture : null) : <>{later && laterPicture}{byYou ? <><div className="formula"><span>{mx(sc.math[0])}</span></div>{/* step-scene@1: the lift above the child's own steps (Class 1–5 adding and taking away) */}<LiftHelp key={`lift:${raw.instance}`} qid={raw.instance!} onOpen={() => whyTaps.record?.(competency ?? "", sc.title ?? s.title, -1)} /><WorkedByYou key={raw.instance} qid={raw.instance!} after={afterPicture || undefined} />{/* scribble@2: rough work beside a lesson's steps is the lesson's Scribble button (lesson-tools@1) */}</> : raw.instance && sc.math.length >= 3 ? <SteppedMath lines={sc.math} whys={stepWhys(raw.instance)} qid={raw.instance} onWhy={(step) => whyTaps.record?.(competency ?? "", sc.title ?? s.title, step)} /> : <div className="formula">{sc.math.map((m, k) => <span key={k}>{mx(m)}</span>)}</div>}{raw.instance && !KID && <Explore key={raw.instance} qid={raw.instance} />}</>;
  const here = `${s.title}-${i}`;
  const t = tools.at === here ? tools : { at: here, example: null, pad: false, small: false };
  const set = (p: Partial<typeof t>) => setTools({ ...t, ...p });
  const showPicture = !(play && raw.instance && sceneIsPicture(raw.instance)) && !!picture;
  const hasExample = !!(showPicture || scene || sc.math || later);
  // a screen that is only its example (no words to read) opens on it
  const exampleOpen = hasExample && (t.example ?? !sc.text.join("").trim());
  // lesson-pin@1: the example's question (and its own still picture) stays pinned while the steps scroll under it; the
  // guess no longer says the question again
  const pin = KID && exampleOpen && raw.instance ? (guess ? guess.prompt : kq?.say ?? question(raw.instance).prompt) : null;
  const pinPicture = !!pin && showPicture;
  const example = <>{showPicture && !pinPicture && picture}{scene && !play && <ScenePlayer key={raw.instance} scene={scene} />}{play ? <PlayFirst key={raw.instance} scene={scene!} competency={competency!}>{working}</PlayFirst> : guess ? <GuessFirst key={raw.instance} guess={guess} competency={competency!} pinned={!!pin}>{working}</GuessFirst> : working}</>;
  const pills: { id: "example" | "pad"; label: string; on: boolean; go: () => void }[] = [
    ...(hasExample ? [{ id: "example" as const, label: "Example", on: exampleOpen, go: () => set({ example: !exampleOpen }) }] : []),
    { id: "pad" as const, label: "Scribble", on: t.pad, go: () => set({ pad: !t.pad }) },
  ];
  return (
    <div className="stack enter" key={here}>
      <div className="panel lesson">
        <p className="eyebrow">{s.title}{screens.length > 1 ? ` · ${i + 1} of ${screens.length}` : ""}</p>
        <h3>{KID ? kidTitle(sc.title) : sc.title}</h3>
        {KID ? <KidText competency={competency} fold={(grade ?? classOfSkill(competency) ?? 1) <= 5} text={sc.text} /> : sc.text.map((t, k) => <p key={k}>{mx(t)}</p>)}
        {sc.tip && KID && <p className="hint">{mx(sc.tip)}</p>}
        {KID ? (
          <>
            {pin && (
              <div className="lesson-pin" data-small={t.small ? "yes" : "no"} data-testid="lesson-pin">
                <div className="lesson-pin-head"><span className="eyebrow">The question</span><button type="button" className="link" onClick={() => set({ small: !t.small })}>{t.small ? "Show bigger" : "Make smaller"}</button></div>
                <p className="lesson-pin-ask">{ownEx ? ownEx.line(pin) : mx(pin)}</p>
                {ownEx?.note}
                {pinPicture && <div className="lesson-pin-picture">{picture}</div>}
              </div>
            )}
            {exampleOpen && <div className="lesson-part" data-part="example">{ownEx?.explored ? (
              <div className="explore" data-explore="changed">
                {ownEx.explored.figure && <Figure v={ownEx.explored.figure} />}
                <ol className="recipe-steps">{ownEx.explored.steps.map((t, k) => <li key={k}>{mx(t)}</li>)}</ol>
                <p className="recipe-reply right" role="status">Answer: {mx(ownEx.explored.answer)}</p>
                {ownEx.back}
              </div>
            ) : example}</div>}
            {t.pad && <div className="lesson-part" data-part="pad"><ScribblePad key={`pad:${here}`} startOpen onHide={() => set({ pad: false })} /></div>}
            {!exampleOpen && !t.pad && <p className="small muted lesson-tools-note">Tap a button below to open it. You can open both.</p>}
            <FeedbackBox key={here} where={`lesson:${competency ?? ""}:${"id" in s ? s.id : "lesson"}:${i + 1}${raw.instance ? `:${raw.instance}` : ""}`.replace(/[^A-Za-z0-9:_.,\-/ ]/g, "")} />
            <div className="lesson-tools" role="group" aria-label="Open in this lesson">
              {pills.map((b) => <button key={b.id} type="button" className="lesson-tool" aria-pressed={b.on} data-testid={`lesson-tool-${b.id}`} onClick={b.go}>{b.on ? "✓ " : ""}{b.label}</button>)}
            </div>
          </>
        ) : (
          <>
            {example}
            {sc.tip && <p className="hint">{mx(sc.tip)}</p>}
          </>
        )}
      </div>
      {/* below-the-work@1: in the child's lesson the button comes after the steps; it never floats over them */}
      <div className={KID ? "actions" : "actions sticky"}>
        {i > 0 && <button className="secondary" onClick={() => setI(i - 1)}>Back</button>}
        <button className="primary" disabled={saving} onClick={() => (last ? (setI(0), onDone()) : setI(i + 1))}>{last ? (saving ? "Saving…" : doneLabel) : "Next"}</button>
      </div>
      {KID && <WhereUsed competency={competency} />}
    </div>
  );
}

/** lesson-resume@1: a learner-scoped key for lesson positions in a module opened without its own resume key (session ids are
 *  "learn:<learner>:<visit>"; anything else gets no persistence). */
const lessonResumeKey = (session: string, competency: string) => { const m = /^learn:([^:]+):/.exec(session); return m ? `openpath.module-lesson@1:${m[1]}:${competency}` : undefined; };
/** One skill, end to end, as the engine directs. */
export function Module({ competency, ctx, onExit, onLearn, embedded = false, onFeedback, established, resumeKey, sessionMode = false, reviewOnly = false, withinRecovery = false }: { competency: string; ctx: Ctx; onExit: () => void; onLearn?: () => void; embedded?: boolean; onFeedback?: (fb: Fb) => void; established?: Established | null; resumeKey?: string; sessionMode?: boolean; reviewOnly?: boolean; withinRecovery?: boolean }) {
  const [own, setOwn] = useResume<Fb | null>(resumeKey && `${resumeKey}:feedback`, null);
  const [retry, setRetry] = useResume<boolean | "hint">(resumeKey && `${resumeKey}:retry`, false);
  // lesson-resume@1: the screen reached in a lesson (and an open lesson review) survives a reload, per learner and skill
  const lessonKey = resumeKey ?? lessonResumeKey(ctx.session, competency);
  const [reviewOpen, setReviewOpen] = useResume<string | null>(lessonKey && `${lessonKey}:review`, null);
  const [held, setHeld] = useResume<Held[]>(lessonKey && `${lessonKey}:held`, []);
  // teach-first@1: the learner chose "I know this — test me" on a new skill
  const [testMe, setTestMe] = useResume<boolean>(lessonKey && `${lessonKey}:test-me`, false);
  const fb = onFeedback ? null : own;
  const setFb = (f: Fb | null) => (onFeedback ? f && onFeedback(f) : setOwn(f));
  const ev = ctx.evidence(competency);
  const ms = ctx.module && !established ? ctx.module(competency, withinRecovery) : DEEP_MODULE && deepPathwayAllowed(ctx.records) ? deepModuleState(true, competency, ctx.records, ev, ctx.now, ctx.session, established, withinRecovery ? undefined : ctx.evidence) : moduleState(competency, ctx.records, ev, ctx.now, ctx.session, established, withinRecovery ? undefined : ctx.evidence);
  // deep-recovery@0 evidence after help (research switch; learning/deep-evidence.ts): after a deep episode's help the status reads
  // "Solved independently after help" (never the unqualified "Shown on your own"); switch off: the same words as before
  const afterHelp = afterHelpOf(competency, ctx.records, ctx.evidence, ctx.now);
  const statusWord = skillLabel(true, ev.status, STATUS_WORD[ev.status], afterHelp);
  const shownReason = qualifyReason(true, ms.reason, ev.status, afterHelp);
  const name = kidName(competency, graph.get(competency).name);
  const step = flowIndex(ms.phase);
  // skill-steps@1: the five steps are progress, not buttons: a slim bar with one plain line saying where the learner is
  // (the step's own name stays in each item for screen readers and the browser journeys)
  const stepper = (
    <div className="skill-steps">
      <ol className="flow" aria-label="Steps of this skill">
        {FLOW.map((f, k) => (
          <li key={f} className={k === step ? "here" : k < step ? "past" : ""} aria-current={k === step ? "step" : undefined}><span className="sr-only">{f}</span></li>
        ))}
      </ol>
      <p className="skill-steps-caption">Step {step + 1} of {FLOW.length} · {KID ? ms.context === "together" ? "Let's do it together" : kidStepWord(ms.phase, step) : FLOW_WORDS[FLOW[step]]}</p>
    </div>
  );
  const head = (
    <>
      {!embedded && !KID && <p className="eyebrow">Skill</p>}
      {embedded ? <h2>{name}</h2> : <h1>{name}</h1>}
      {!KID && (<div className="year-meta"><span className={`chip status-${ms.requirementsMet === false ? "active" : statusClass(ev.status)}`}>{ms.requirementsMet === false ? "More evidence needed" : statusWord}</span>{afterHelp && <span className="small muted" data-after-help={afterHelp.kind}> {afterHelp.note}</span>}</div>)}
      {stepper}
      {KID && <BreakNote records={ctx.records} onBreak={onExit} />}
    </>
  );
  const lessonModule = moduleFor(competency);
  const reviewStrategy = lessonModule ? reviewStrategyFor(lessonModule, ctx.records, fb?.qid ?? ms.question) : null;
  const reviewOffer = reviewStrategy ? <button className="secondary wide" disabled={ctx.saving} onClick={async () => { if (reviewStrategy && await ctx.teach(competency, reviewStrategy.id, "foundation-lesson-review@1")) setReviewOpen(reviewStrategy.id); }}>{KID ? "Learn it again" : "Review a supported lesson"}</button> : null;
  // the lesson being reviewed is the one that was opened (recorded), even if the question on screen changed since
  const reviewing = reviewOpen ? lessonModule?.strategies.find((x) => x.id === reviewOpen && ctx.records.teaching.some((t) => t.competency === competency && t.strategy === x.id && t.rule === "foundation-lesson-review@1")) : undefined;
  if (reviewing) return <div className="stack">{head}{!KID && <p role="note">Lesson review only. Your earlier answers are saved. This review does not award mastery; further answers in this visit are recorded with help.</p>}<Lesson competency={competency} s={reviewing} resumeKey={lessonKey && `${lessonKey}:review:${reviewing.id}`} doneLabel={KID ? "Let's try again" : "Return to my progress"} saving={false} onDone={() => setReviewOpen(null)} />{!KID && <button className="secondary" onClick={() => setReviewOpen(null)}>Return to my progress</button>}</div>;
  if (reviewOnly) return <div className="stack">{head}<p>This is lesson review, not a mastery check. Your progress is preserved.</p>{reviewOffer ?? <p>No eligible explanation is available for this topic yet.</p>}<button className="secondary" onClick={onExit}>Choose another goal</button></div>;
  // test-later@1 (child build): in a check ("on your own") answers are saved without right or wrong, and marked together
  // when the check ends; practice keeps its feedback straight after each answer
  const curActivity = ms.question ? ms.activity ?? activityOf(ms.phase, question(ms.question)) : null;
  if (KID && held.length && !(ms.question && curActivity && isTest(curActivity)) && !fb)
    return <div className="stack">{head}<TestReview held={held} onDone={() => setHeld([])} /></div>;
  if (fb) return <div className="stack">{head}{retry ? <Ask key={`${fb.qid}:retry`} qid={fb.qid} activity={fb.activity ?? "guided"} ctx={ctx} previous={fb} resumeKey={resumeKey && `${resumeKey}:${fb.qid}`} showHint={retry === "hint"} hintAllowed onAnswered={f=>{setRetry(false);setFb(f);}}/> : <Feedback fb={fb} onNext={() => setFb(null)} onRetry={sessionMode && retriesLeft(ctx.records, fb.qid) > 0 ? hint=>setRetry(hint ? "hint" : true) : undefined}/>}{!retry && !(KID && fb.right) && reviewOffer}</div>;
  if (sessionMode && ms.phase === "retention") return <div className="stack">{head}<p>A delayed check is reserved for a later session. Your completed work is preserved.</p><button className="primary" onClick={onExit}>Next planned competency</button></div>;
  if (sessionMode && ms.question && writtenTask(ms.question)?.answer === "drawing" && !HANDWRITING_ENABLED)
    return <div className="stack">{head}<AnswerInput q={question(ms.question)} value="" setValue={()=>{}} disabled/><button className="secondary" onClick={onExit}>Next planned competency</button></div>;
  if (ms.phase === "unavailable") return <div className="stack">{head}<p className="why">{ms.reason}</p>{reviewOffer}<button className="secondary wide" onClick={onExit}>Back</button></div>;
  // the same investigation as from Practice: the wrong answer is looked into, and the skill it points to is worked on first
  if (ms.phase === "recover" && ms.original) return <div className="stack">{head}{DEEP_MODULE && deepPathwayAllowed(ctx.records) && (!ctx.module || ms.why === DEEP_GOAL_POLICY) /* a learning goal: only the one connected goal (deep-goal.ts) */ ? <DeepRecovery key={ms.original} original={ms.original} ctx={ctx} onExit={onExit} exitLabel="Back" onFeedback={setFb} /> : <Recovery original={ms.original} ctx={ctx} onExit={onExit} embedded onFeedback={setFb} />}</div>;
  if (ms.phase === "chapter" && ms.strategy)
    return (
      <div className="stack">
        {head}
        <p className="why">{ms.reason}</p>
        {/* understanding@1: a learner being taught again whose idea behind the skill is new or shaky meets that idea first */}
        {KID && ["new", "shaky"].includes(understandingOf(competency, ctx.records.understanding).state) && <StartHere again competency={competency} done={ctx.records.understanding} onRound={ctx.understand} />}
        <p className="small muted" role="note" data-content-review={ms.contentReview?.status ?? "unknown"}>{ms.contentReview?.independentlyApproved ? ms.contentReview.label : `${ms.contentReview?.label ?? "Demonstration: this explanation has not been approved by an educator."} ${ms.teachingReview === "machine-checked" ? "It has been checked automatically against its question." : "It has not been checked automatically."}`}</p>
        <Lesson competency={competency} key={ms.strategy.id} resumeKey={lessonKey && `${lessonKey}:lesson:${ms.strategy.id}`} s={ms.strategy} saving={ctx.saving} onDone={() => ctx.teach(competency, ms.strategy!.id, ms.decision?.diagnosis.kind ?? ms.diagnosis?.result ?? "diagnosis")} />
      </div>
    );
  // teach-first@1 (child build): a skill never met before opens on its lesson, not a check. "I know this — test me" skips
  // to the check. The lesson is recorded as teaching (as a chapter's lesson is), so the engine knows it was shown.
  // the idea first: a conceptual lesson for the same part of the skill, when one is eligible; else the usual review lesson
  // the idea first: a lesson that opens on the concept (else the worked steps) for the same part of the skill; never a
  // "spot the mistake" lesson, which is for after a slip
  const fits = (x: (typeof lessonModule & {})["strategies"][number]) => !!lessonModule && !!reviewStrategy && !x.addresses && x.id !== "spot_the_mistake" && x.screens[0]?.role !== "misconception" && (x.scope?.subSkill ?? null) === (reviewStrategy.scope?.subSkill ?? null) && teachingEligibility(lessonModule, x).eligible && contentEligibility(lessonModule, x, { competency, usage: "lesson" }).eligible;
  const firstLesson = lessonModule && reviewStrategy
    ? lessonModule.strategies.find((x) => fits(x) && x.screens[0]?.role === "concept") ?? lessonModule.strategies.find((x) => fits(x) && x.kind === "procedural") ?? lessonModule.strategies.find(fits) ?? reviewStrategy
    : null;
  const neverMet = KID && !ctx.records.attempts.some((a) => a.competency === competency) && !ctx.records.teaching.some((t) => t.competency === competency);
  if (neverMet && !testMe && ms.phase === "explore" && firstLesson)
    return (
      <div className="stack">
        {!embedded && <h1>{name}</h1>}
        <p className="kid-new">✨ New skill. The lesson is just below.</p>
        <StartHere competency={competency} done={ctx.records.understanding} onRound={ctx.understand} />
        <Lesson opening grade={currentEnrolment(ctx.records)?.grade ?? null} competency={competency} key={`first:${firstLesson.id}`} resumeKey={resumeKey && `${resumeKey}:first:${firstLesson.id}`} s={firstLesson} saving={ctx.saving} doneLabel="Let's try" onDone={() => ctx.teach(competency, firstLesson.id, "teach-first@1")} />
        <button className="link kid-skip" onClick={() => setTestMe(true)}>I know this — test me</button>
      </div>
    );
  // "teach me" under a check: the lesson opens here, in the same flow (answers after it count as with help)
  const teachMe = KID && reviewStrategy && (ms.phase === "explore" || ms.phase === "check")
    ? <button className="secondary wide kid-learn" disabled={ctx.saving} onClick={async () => { if (reviewStrategy && await ctx.teach(competency, reviewStrategy.id, "foundation-lesson-review@1")) setReviewOpen(reviewStrategy.id); }}>I don't know this yet — teach me 📖</button>
    : null;
  if (ms.question)
    return (
      <div className="stack">
        {head}
        {!KID && <p className="why">{shownReason}</p>}
        {KID && ms.context === "together" && <p className="kid-saved" role="status">{ms.reason}</p>}
        {KID && held.length > 0 && <p className="kid-saved" role="status">✓ Saved. {held.length} answered — you'll see how you did at the end.</p>}
        <Ask resumeKey={resumeKey && `${resumeKey}:${ms.question}`} key={ms.question} qid={ms.question} activity={ms.activity ?? activityOf(ms.phase, question(ms.question))} ctx={ctx} context={ms.context} hintAllowed={ms.phase === "guided"} way={ms.phase === "guided" && ms.strategy ? lessonWayOf(competency, ms.strategy.id) : undefined} onAnswered={(f) => (KID && curActivity && isTest(curActivity) ? setHeld([...held, { qid: f.qid, response: f.response, right: f.right, ...serverMarks(f), ...(f.working?.length ? { working: f.working } : {}) }]) : setFb(f))} />
        {/* kid-look@1: a child who does not know yet is never left to guess: the lesson is one tap away, before answering */}
        {teachMe ?? (KID && onLearn && (ms.phase === "explore" || ms.phase === "check") && <button className="secondary wide kid-learn" onClick={onLearn}>I don't know this yet — teach me 📖</button>)}
      </div>
    );
  // done or pause
  return (
    <div className="stack">
      {head}
      <div className={`feedback ${ms.phase === "pause" ? "bad" : ms.phase === "waiting" ? "" : "good"}`} role="status">
        <strong>{ms.phase === "pause" ? (KID ? "Let's leave this one for now" : "Let's pause this one") : ms.phase === "waiting" ? "With an educator" : statusWord}</strong>
        <p>{KID && ms.phase === "pause" && shownReason !== topicReferral ? ownIt(shownReason) : shownReason}</p>
        {(() => { const n = scheduleNote(ms, Intl.DateTimeFormat().resolvedOptions().timeZone); return n ? <p className="small" data-handover={ms.handover?.route ?? "retention"}>{n}</p> : null; })()}
        {/* recovery-handoff@0 hook (worker D, research): a module paused by deep recovery hands the stopped episode over */}
        {DEEP_MODULE && ms.phase === "pause" && ms.why?.startsWith("deep-recovery-module@0: ") && <DeepModuleHandoff competency={competency} ctx={ctx} />}
        <p className="small">On your own: {ev.independent.right} right of {ev.independent.total}. With help: {ev.assisted.right} right of {ev.assisted.total}.</p>
      </div>
      {ms.phase === "pause" && reviewOffer}
      {!embedded && <button className="secondary wide" onClick={onExit}>{sessionMode ? "Next planned competency" : "Back to the year"}</button>}
    </div>
  );
}

/** A problem the learner is stuck on: try it, find the supporting skill that is missing, learn it, come back. */
/** The supports to explain to a learner: only relations confirmed all the way from the problem's skill (mandatory edges whose
 *  chain is mandatory too); unconfirmed (plausible, support) relations stay advisory and are not shown as "what this uses". */
function confirmedSupports(start: string, supports: { id: string; via: string | null; type: string; assessable: boolean; depth: number }[]) {
  const reached = new Set([start]);
  return supports.filter((s) => {
    if ((s.type !== "mandatory" && s.type !== "uses") || !reached.has(s.via ?? "")) return false;
    reached.add(s.id);
    return s.assessable;
  });
}
export function Recovery({ original, ctx, onExit, exitLabel = "Back to the year", embedded = false, onFeedback }: { original: string; ctx: Ctx; onExit: () => void; exitLabel?: string; embedded?: boolean; onFeedback?: (fb: Fb) => void }) {
  // Module recovery can end as soon as the saved answer arrives. Keep feedback
  // in the owning module so that unmounting this investigation cannot discard it.
  const [own, setOwn] = useState<Fb | null>(null);
  const fb = onFeedback ? null : own;
  const setFb = (f: Fb | null) => onFeedback ? f && onFeedback(f) : setOwn(f);
  const r = recovery(original, ctx.records, ctx.evidence, ctx.now, ctx.session);
  const q = question(original);
  const trace = (
    <div className="trace" aria-label="What this problem uses">
      {/* only confirmed (mandatory) relations are explained to the learner; unconfirmed ones stay advisory */}
      {confirmedSupports(q.competency, r.supports).map((s) => {
        const e = ctx.evidence(s.id);
        return (
          <div key={s.id} className={`trace-row ${statusClass(e.status)} ${r.active === s.id ? "now" : ""}`}>
            <Icon glyph={e.status === "verified" ? "✓" : e.status === "independent" || e.status === "transfer" ? "★" : e.status === "not_started" ? "○" : e.status === "review" ? "↻" : "◐"} />
            <span className="trace-text"><b>{graph.get(s.id).name}</b><span>{s.assessable ? STATUS_WORD[e.status] : "No questions yet"} · {s.depth === 1 ? "used directly" : `used by ${graph.get(s.via ?? "").name.toLowerCase()}`}</span></span>
          </div>
        );
      })}
    </div>
  );
  // what the investigation found, in plain words (diagnostic@2; the support numbers are relative, not probabilities)
  const finding = r.reasoning && r.reasoning.observed.length > 0 && (
    <div className={`feedback ${r.reasoning.status === "established" ? "good" : "bad"}`} role="note" aria-label="What we think happened">
      <strong>{r.reasoning.status === "established" ? "What we think happened" : r.reasoning.status === "uncertain" ? "Not sure yet" : "Looking into it"}</strong>
      <p>{r.plan?.why ?? r.reason}</p>
      {r.reasoning.status === "uncertain" && !KID && <p className="small">A teacher or parent can look at your working with you.</p>}
    </div>
  );
  if (fb) return <div className="stack"><p className="eyebrow">{fb.qid === original ? "The problem" : graph.get(question(fb.qid).competency).name}</p><Feedback fb={fb} onNext={() => setFb(null)} /></div>;
  if (r.phase === "attempt" || r.phase === "return")
    return (
      <div className="stack">
        <p className="eyebrow">{r.phase === "return" ? "Back to the original problem" : "A problem you are stuck on"}</p>
        <h1>{graph.get(q.competency).name}</h1>
        {finding}
        {r.phase === "return" && <p className="why">{r.reason} A second attempt counts as work with help, not on your own.</p>}
        <Ask qid={original} activity="original" ctx={ctx} context={`recovery:${original}`} onAnswered={setFb} />
      </div>
    );
  if (r.phase === "investigate" && r.question)
    return (
      <div className="stack">
        {/* prove-repair@1 / step-check@1: a proof question and a step check are not an investigation of the mistake */}
        <p className="eyebrow">{r.context?.startsWith("prove:") ? "Show it on a new question" : r.context?.startsWith("step-check:") ? "A quick check on one step" : "Working out what happened"}</p>
        <h1>{graph.get(q.competency).name}</h1>
        <p className="why">{r.reason}</p>
        <Ask key={r.question} qid={r.question} activity="diagnostic" ctx={ctx} context={r.context ?? investigateContext(original)} onAnswered={setFb} />
      </div>
    );
  if ((r.phase === "support" || r.phase === "teach") && r.active)
    return (
      <div className="stack">
        <p className="eyebrow">{r.phase === "teach" ? "Learning the step that went wrong" : "Finding what this problem needs"}</p>
        <h1>{graph.get(q.competency).name}</h1>
        {finding || <p className="why">{r.reason}</p>}
        {trace}
        <div className="panel"><Module key={r.active} competency={r.active} ctx={ctx} onExit={onExit} embedded withinRecovery onFeedback={setFb} established={r.established} /></div>
      </div>
    );
  return (
    <div className="stack">
      <h1>{graph.get(q.competency).name}</h1>
      {finding}
      <div className={`feedback ${r.phase === "escalate" ? "bad" : "good"}`} role="status">
        <strong>{r.phase === "solved" ? "Solved on your own" : r.phase === "solved_on_retry" ? "Solved on a second try" : r.phase === "solved_after_help" ? "Solved after help" : KID ? "Let's leave this one for now" : "Ask for help with this one"}</strong>
        <p>{KID && r.phase === "escalate" && r.reason !== topicReferral ? ownIt(r.reason) : r.reason}</p>
        {r.handover && (() => { const n = scheduleNote(r, Intl.DateTimeFormat().resolvedOptions().timeZone); return n ? <p className="small" data-handover={r.handover.route}>{n}</p> : null; })()}
      </div>
      {trace}
      <button className="secondary wide" onClick={onExit}>{exitLabel}</button>
    </div>
  );
}

/** One question on its own (an enrichment challenge, or a fragment of an advanced problem). */
export function Single({ qid, ctx, onExit, heading, note }: { qid: string; ctx: Ctx; onExit: () => void; heading: string; note?: string }) {
  const [fb, setFb] = useState<Fb | null>(null);
  const done = ctx.records.attempts.find((a) => a.questionId === qid);
  return (
    <div className="stack">
      <p className="eyebrow">{heading}</p>
      {note && <p className="why">{note}</p>}
      {fb ? <Feedback fb={fb} onNext={onExit} label="Back to the year" /> : done ? (
        <>
          <div className={`feedback ${rightAnswer(done) ? "good" : "bad"}`}><strong>Answered: {done.response}</strong><p>{question(qid).solution}</p></div>
          <button className="secondary wide" onClick={onExit}>Back to the year</button>
        </>
      ) : <Ask qid={qid} activity="challenge" ctx={ctx} onAnswered={setFb} />}
    </div>
  );
}
