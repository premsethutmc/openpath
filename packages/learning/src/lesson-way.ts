import { modules } from "./content";
import { LESSON_WAY } from "./taught-ways";
import { helpMethods } from "./step-help";

let ways: Map<string, string> | null = null;
/** taught-ways@1: the way of working taught by the lesson this question is an example, try or check of; null when the usual way. */
export function lessonWay(qid: string): string | null {
  if (!ways) {
    ways = new Map();
    for (const m of modules) for (const s of m.strategies) {
      const way = LESSON_WAY[`${m.competency}#${s.id}`];
      // only the lesson's questions that can be worked that way (a lesson may also show other kinds: the converse in "Spot a triple")
      if (way) for (const q of [...s.screens.map((x) => x.instance), s.guided, s.check]) if (q && helpMethods(q).includes(way)) ways.set(q.replace(/:(mc|w)$/, ""), way);
    }
  }
  return ways.get(qid.replace(/:(mc|w)$/, "")) ?? null;
}
/** taught-ways@2: the way a lesson teaches, for any question asked straight after it (a fresh guided question the engine
 *  picked in place of the lesson's own): its special way, or null for the usual way. A remembered choice from another
 *  lesson never overrides it. */
export const lessonWayOf = (competency: string, strategy: string): string | null => LESSON_WAY[`${competency}#${strategy}`] ?? null;

/** taught-ways@2: which way the help opens on. After a lesson: the way that lesson taught (its own name, else the usual
 *  way, first): never a way remembered from another lesson. Otherwise the lesson the question belongs to, then the way the
 *  child last chose on this device. */
export function openingWay(methods: string[], qid: string, way?: string | null, remembered: () => string | null = () => { try { return localStorage.getItem("openpath-way"); } catch { return null; } }): number {
  if (way !== undefined) return Math.max(0, methods.indexOf(way ?? ""));
  const taught = methods.indexOf(lessonWay(qid) ?? "");
  if (taught >= 0) return taught;
  const i = methods.indexOf(remembered() ?? "");
  return i > 0 ? i : 0;
}
