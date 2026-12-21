/**
 * answer-feedback@1: what the learner reads straight after ONE wrong answer. One answer cannot show why it was given, so the feedback
 * never states the learner's reasoning ("The third interior angle was found instead."). It says what is known (this value is one a
 * common mix-up gives) and keeps the mathematics of the modelled explanation (the principle that gives the right answer). The modelled
 * explanation itself stays available to educators, labelled as a possibility (teacher-evidence@1).
 */
import { misconceptionOf, type Question } from "./content";

export const ANSWER_FEEDBACK = "answer-feedback@1" as const;
export const MIXUP_NOTE = "This answer is one that a common mix-up gives, so check each step.";

/** a clause that states what was done ("… was added", "… were taken as …") or the learner's state: an unobserved claim */
const CLAIM = /\b(was|were|is not yet reliable|are not yet reliable|looked)\b/i;

/** the mathematical principle(s) of a modelled explanation, without the clauses that say what the learner did */
export function principleOf(says: string): string | null {
  const clauses = says.split(/(?<=[.;:])\s+/).map((c) => c.trim()).filter(Boolean);
  // a clause that only refers back to a dropped claim ("They are not:", "It is …" right after it) goes with it
  const kept = clauses.filter((c, i) => !CLAIM.test(c) && !(i > 0 && CLAIM.test(clauses[i - 1]) && /^(they|it|this|that|these)\b/i.test(c)));
  if (!kept.length) return null;
  const text = kept.join(" ").replace(/[;:]$/, ".");
  // notation keeps its case: n(A × B), f(2), x = 3, log 5 and sin x are not capitalised as if they began a sentence
  return MATH_START.test(text) ? text : text.charAt(0).toUpperCase() + text.slice(1);
}

/** a principle that opens on mathematics: a function or set count (n(…), f(…)), a lone letter other than the words "a" and
 *  "i" (x = 3, k is …), a letter fused to a number or power (x², 3x is handled by the digit), or a named function (log, sin …) */
export const MATH_START = /^(?:[a-z](?=\(|[²³ⁿ⁻⁰¹⁴-⁹]|\d)|[b-hj-z](?![a-z])|(?:log|ln|sin|cos|tan|sec|cosec|cot|lim|dy|dx|d\/dx)(?![a-z]))/;

/** the neutral feedback for a wrong answer that a modelled mix-up predicts; null when no modelled mix-up gives this answer */
export function answerFeedback(q: Question, raw: string): { note: string; principle: string | null } | null {
  const m = misconceptionOf(q, raw);
  if (!m) return null;
  // The added-price misconception has a counting-on explanation in the child's
  // feedback. Keep the diagnosis record and the question's wrong-answer models unchanged.
  if (q.id.startsWith("gen:abchange:") && m.hypothesis === "conceptual")
    return { note: MIXUP_NOTE, principle: "Start at the price and count up to the money paid. Add the jumps, not the two amounts." };
  return { note: MIXUP_NOTE, principle: principleOf(m.says) };
}
