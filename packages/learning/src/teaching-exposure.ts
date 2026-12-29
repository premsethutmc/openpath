import { moduleFor, type Module, type Screen, type Strategy } from './content';
import { exposureKey, pool, problemOf } from './families';
import type { LearnerRecords } from './records';

/** A worked money collection is already solved even if it came from a different family (e.g. another way to make ₹16).
 * These are aliases of existing released total questions, never new attempts or independent evidence. */
export function moneyCollectionAliases(screens: readonly Pick<Screen, 'widget'>[]): string[] {
  const key = (xs: unknown) => Array.isArray(xs) && xs.length && xs.every(x => typeof x === 'number' && Number.isFinite(x))
    ? [...xs].sort((a,b) => b-a).join(',') : null;
  const shown = new Set(screens.flatMap(sc => sc.widget?.type === 'coins' ? [key(sc.widget.items)] : []).filter(Boolean));
  if (!shown.size) return [];
  return pool('aamoney').items.filter(p => p.figure?.type === 'coins' && shown.has(key(p.figure.items))).map(p => p.id);
}

/** An equivalent-amount question prints the original collection and the matching alternative; neither is a fresh total. */
export function questionExposureIds(id: string): string[] {
  const p = problemOf(id.replace(/:(mc|w)$/, ''));
  if (p?.family !== 'aaways') return [id];
  const right = p.options?.['ABCD'.indexOf(p.answer)] ?? '';
  const items = [...right.matchAll(/₹(\d+)/g)].map(m => Number(m[1]));
  return [id, ...moneyCollectionAliases([{widget:p.figure}, {widget:{type:'coins',items}}])];
}

/** The examples actually held by a lesson, including solved money collections printed under another question ID. */
export function lessonExposureIds(m: Module, strategy?: Strategy): string[] {
  const screens = [...m.chapter, ...(strategy?.screens ?? [])];
  return [...new Set([strategy?.guided, ...screens.map(sc => sc.instance),
    ...(m.competency === 'MATH.measurement.money-totals' ? moneyCollectionAliases(screens) : [])]
    .filter((id): id is string => !!id).flatMap(questionExposureIds))];
}
/** Conservative display exposure, separate from attempts and independent evidence. */
export function taughtExposureKeys(records: LearnerRecords, before = '\uffff'): Set<string> {
  const seen = new Set<string>();
  for (const t of records.teaching.filter((t) => t.at < before)) {
    const m = moduleFor(t.competency);
    if (!m) continue;
    const strategy = m.strategies.find((s) => s.id === t.strategy);
    for (const id of lessonExposureIds(m, strategy)) seen.add(exposureKey(id));
  }
  return seen;
}
