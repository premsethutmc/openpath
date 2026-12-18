import { modules } from "./content";
import { LESSON_WAY } from "./taught-ways";

let ways: Map<string, string> | null = null;
/** taught-ways@1: the way of working taught by the lesson this question is an example, try or check of; null when the usual way. */
export function lessonWay(qid: string): string | null {
  if (!ways) {
    ways = new Map();
    for (const m of modules) for (const s of m.strategies) {
      const way = LESSON_WAY[`${m.competency}#${s.id}`];
      if (way) for (const q of [...s.screens.map((x) => x.instance), s.guided, s.check]) if (q) ways.set(q.replace(/:(mc|w)$/, ""), way);
    }
  }
  return ways.get(qid.replace(/:(mc|w)$/, "")) ?? null;
}
