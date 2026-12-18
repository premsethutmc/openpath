/**
 * pythagoras-triples@1: the right-angled triples the Pythagoras lessons name and teach to recognise (3-4-5, 5-12-13,
 * 8-15-17, 7-24-25), and whether a right triangle is a whole-number multiple of one of them. Used by the lesson's help
 * ("Scale a known triple"), by method alignment (a lesson that teaches only recognising these triples is followed only by
 * questions on them) and by the tests. Plain arithmetic.
 */
export const TAUGHT_TRIPLES: readonly (readonly [number, number, number])[] = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25]];
/** The taught triple a right triangle with shorter sides a < b is a multiple of, and the multiple k (1 for the triple itself). */
export function scaledTriple(a: number, b: number): { triple: readonly [number, number, number]; k: number } | null {
  for (const t of TAUGHT_TRIPLES) if (a % t[0] === 0 && b * t[0] === a * t[1]) return { triple: t, k: a / t[0] };
  return null;
}
