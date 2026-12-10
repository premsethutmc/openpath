/**
 * auqsplit worked examples, every admissible instance: the worked-example verifier (familySteps in teaching-contract.ts) against
 * an oracle that shares nothing with it or with the family's validator. The oracle expands (ax + b)(cx + d) to Ax² + Bx + C in
 * BigInt and decides the root pair by Vieta: two written rationals are the roots exactly when their sum is −B/A and their
 * product is C/A. No float, no substitution, no code from the family.
 */
import { expect, test } from "bun:test";
import { FAMILIES, problemOf } from "./families";
import { familySteps } from "./teaching-contract";

type Q = [top: bigint, bottom: bigint];
const DOMAIN: [number, number][] = [[1, 6], [-9, 9], [1, 6], [-9, 9]];
/** The oracle's own reading of "n/q, n/q" (either minus sign). */
const read = (text: string): Q[] => text.replace(/−/g, "-").split(",").map((t) => { const [n, q = "1"] = t.trim().split("/"); return [BigInt(n), BigInt(q)] as Q; });
/** Two rationals are the roots of Ax² + Bx + C: sum −B/A and product C/A, cross-multiplied. */
const vieta = ([a, b, c, d]: number[], roots: Q[]) => {
  if (roots.length !== 2) return false;
  const A = BigInt(a) * BigInt(c), B = BigInt(a) * BigInt(d) + BigInt(b) * BigInt(c), C = BigInt(b) * BigInt(d);
  const [[n1, q1], [n2, q2]] = roots;
  return q1 > 0n && q2 > 0n && A * (n1 * q2 + n2 * q1) === -B * q1 * q2 && A * n1 * n2 === C * q1 * q2;
};
const admissible = () => {
  const def = FAMILIES.get("auqsplit")!, out: number[][] = [];
  for (let a = DOMAIN[0][0]; a <= DOMAIN[0][1]; a++) for (let b = DOMAIN[1][0]; b <= DOMAIN[1][1]; b++) for (let c = DOMAIN[2][0]; c <= DOMAIN[2][1]; c++) for (let d = DOMAIN[3][0]; d <= DOMAIN[3][1]; d++) {
    if (def.keep!([a, b, c, d]) && !def.reject([a, b, c, d])) out.push([a, b, c, d]);
  }
  return out;
};
const verified = (p: NonNullable<ReturnType<typeof problemOf>>, change: { answer?: string; final?: string }) => {
  const steps = change.final === undefined ? p.steps : p.steps.map((s, i) => (i === p.steps.length - 1 ? { ...s, value: change.final! } : s));
  return familySteps({ ...p, answer: change.answer ?? p.answer, steps })?.worked.verified;
};
const w = ([n, q]: Q) => (q === 1n ? `${n}` : `${n}/${q}`);

test("the family's declared domain is the one this file enumerates", () => {
  expect(FAMILIES.get("auqsplit")!.domain).toEqual(DOMAIN);
});

test("all 1,414 admissible auqsplit instances: stored answer and final step are the Vieta roots, and the verifier agrees", () => {
  const all = admissible();
  expect(all.length).toBe(1414);
  let reversedFinal = 0;
  for (const params of all) {
    const p = problemOf(`gen:auqsplit:${params.join(",")}`)!, at = params.join(",");
    expect(p, at).not.toBeNull();
    const stored = read(p.answer), final = read(String(p.steps.at(-1)!.value));
    expect(vieta(params, stored), `stored ${at}`).toBe(true);
    expect(vieta(params, final), `final ${at}`).toBe(true);
    expect(stored[0][0] * stored[1][1] !== stored[1][0] * stored[0][1], `distinct ${at}`).toBe(true);
    if (w(stored[0]) !== w(final[0])) reversedFinal++;
    expect(verified(p, {}), at).toBe(true);
  }
  // the family writes its final step in bracket order and its stored answer sorted: the reversed case really occurs
  expect(reversedFinal).toBeGreaterThan(0);
});

test("all 1,414 instances: a missing, repeated, or wrong root is refused on the stored side, the final side, and both", () => {
  let checked = 0;
  for (const params of admissible()) {
    const p = problemOf(`gen:auqsplit:${params.join(",")}`)!, at = params.join(",");
    const [r1, r2] = read(p.answer);
    const off: Q = [r2[0] + r2[1], r2[1]]; // r2 + 1
    const bad = [w(r1), w(r2), `${w(r1)},${w(r1)}`, `${w(r2)},${w(r2)}`, `${w(r1)},${w([r1[0] * 2n, r1[1] * 2n])}`, `${w(r1)},${w(off)}`, `${w(r1)},${w([-r2[0], r2[1]])}`, `${w(r1)},${w(r2)},${w(r2)}`];
    for (const value of bad) {
      // the oracle refuses each mutation too, so the mutation set is itself checked
      expect(vieta(params, read(value)), `oracle ${at}: ${value}`).toBe(false);
      expect(verified(p, { answer: value }), `stored ${at}: ${value}`).toBe(false);
      expect(verified(p, { final: value }), `final ${at}: ${value}`).toBe(false);
      expect(verified(p, { answer: value, final: value }), `both ${at}: ${value}`).toBe(false);
      checked += 3;
    }
    // and the true pair survives reordering and an equal fraction on either side
    for (const value of [`${w(r2)}, ${w(r1)}`, `${w([r1[0] * 3n, r1[1] * 3n])},${w(r2)}`]) {
      expect(verified(p, { answer: value }), `stored ${at}: ${value}`).toBe(true);
      expect(verified(p, { final: value }), `final ${at}: ${value}`).toBe(true);
    }
  }
  expect(checked).toBe(1414 * 8 * 3);
});
