import assert from "node:assert/strict";
import test from "node:test";
import { B34 } from "../../../packages/learning/src/fam/b34";
import { diagramProblems, type DiagramPart } from "../../../packages/learning/src/figure-marks";

type Pt = [number, number];
const distance = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const close = (a: number, b: number, tolerance = 0.03) => assert.ok(Math.abs(a - b) < tolerance, `${a} vs ${b}`);
const bearing = (a: Pt, b: Pt) => Math.atan2(a[1] - b[1], b[0] - a[0]) * 180 / Math.PI;
function labelled(parts: DiagramPart[], name: string): Pt {
  const point = parts.find(x => x.p === "point" && x.label === name);
  assert.ok(point?.p === "point", name);
  return point.at;
}
function edge(parts: DiagramPart[], a: Pt, b: Pt) {
  return parts.some(x => x.p === "segment" && ((distance(a, x.from) < 0.02 && distance(b, x.to) < 0.02) ||
    (distance(b, x.from) < 0.02 && distance(a, x.to) < 0.02)));
}
function verifyScale(parts: DiagramPart[], [f, side, m, n]: number[]) {
  const pt = (name: string) => labelled(parts, name);
  const B = pt("B"), C = pt("C"), A = pt("A");
  const marks = parts.filter(x => x.p === "point" && x.label?.startsWith("B") && x.label !== "B");
  assert.equal(marks.length, f === 1 ? 0 : Math.max(m, n));
  const mark = (i: number) => pt("B" + "₀₁₂₃₄₅₆₇₈₉"[i]);
  for (let i = 1; i <= marks.length; i++) {
    close(distance(B, mark(i)), i * distance(B, mark(1)), 0.15);
    close(bearing(B, mark(i)), bearing(B, mark(1)), 0.08);
  }
  if (f !== 1) assert.equal(edge(parts, mark(n), C), f === 0 || f === 3);
  if (f !== 0) {
    assert.ok(!parts.some(x => x.p === "point" && x.label?.includes("′")));
    return;
  }
  const Ap = pt("A′"), Cp = pt("C′");
  close(distance(B, Cp) * side / distance(B, C), side * m / n);
  close(distance(B, Ap) / distance(B, A), m / n);
  close(bearing(B, Ap), bearing(B, A));
  close(bearing(Ap, Cp), bearing(A, C));
  assert.ok(edge(parts, Ap, Cp) && edge(parts, mark(m), Cp));
  assert.equal(edge(parts, A, Ap), m > n);
}

for (const family of B34) test(family.id + ": measure the published drawing for every legal tuple", () => {
  const domain = family.domain;
  assert.ok(domain, `Missing exhaustive domain for ${family.id}`);
  let count = 0;
  function walk(p: number[], ranges: NonNullable<typeof family.domain>) {
    if (p.length < ranges.length) {
      const [lo, hi] = ranges[p.length];
      for (let i = lo; i <= hi; i++) walk([...p, i], ranges);
      return;
    }
    if (family.reject(p)) return;
    count++;
    const fig = family.figure!(p)!;
    assert.deepEqual(diagramProblems(fig), [], String(p));
    const parts = fig.parts as DiagramPart[];
    if (family.id === "cnscl") verifyScale(parts, p);
    if (family.id === "cnbis" && p[0] === 1) {
      const O = labelled(parts, "O");
      const rays = parts.filter(x => x.p === "segment" && x.dashed);
      assert.equal(rays.length, p[2]);
      rays.forEach((r, i) => {
        assert.ok(r.p === "segment");
        close(distance(O, r.from), 0);
        close(bearing(O, r.to), [60, 90, 120, 180][p[1]] / 2 ** (i + 1));
      });
    }
    if (family.id === "cnbis" && p[0] === 4) {
      const O = labelled(parts, "O"), B = labelled(parts, "B");
      for (const name of ["A", "C"]) {
        const V = labelled(parts, name);
        const mid: Pt = [(V[0] + B[0]) / 2, (V[1] + B[1]) / 2];
        assert.ok(parts.some(r => r.p === "segment" && r.dashed &&
          distance(r.from, mid) < 0.03 && Math.abs(bearing(mid, O) - bearing(mid, r.to)) < 0.05 &&
          distance(mid, O) < distance(mid, r.to)));
        close(distance(O, V), distance(O, B));
      }
    }
    if (family.id === "cnquad" && p[0] === 4) {
      const vertices = [..."PQRS"].map(name => labelled(parts, name));
      const angles = p.slice(1).map(x => x * 5);
      angles.push(360 - angles.reduce((a, b) => a + b, 0));
      vertices.forEach((v, i) => {
        const next = vertices[(i + 1) % 4], prev = vertices[(i + 3) % 4];
        assert.ok(edge(parts, v, next));
        close((bearing(v, prev) - bearing(v, next) + 360) % 360, angles[i], 0.06);
      });
    }
    if (family.id === "cnbas" && p[0] === 3) {
      const O = labelled(parts, "O"), line = parts.find(x => x.p === "segment" && x.accent);
      assert.ok(line?.p === "segment");
      const arcs = parts.filter(x => x.p === "arc" && distance(x.at, O) > 1);
      assert.equal(arcs.length, 2);
      for (const arc of arcs) {
        assert.ok(arc.p === "arc");
        const t = (arc.from + arc.to) * Math.PI / 360;
        const X: Pt = [arc.at[0] + arc.r * Math.cos(t), arc.at[1] - arc.r * Math.sin(t)];
        close(bearing(O, X), bearing(O, line.to));
        assert.ok(distance(O, line.to) >= distance(O, X));
      }
    }
  }
  walk([], domain);
  assert.ok(count > 0);
});

// =====================================================================================================================
// construction-forms@1: every one of the 29 construction forms, measured on the published drawing.
//
// The oracle here is this file. It reads only what a learner is shown: the DiagramPart coordinates in the box (pixels,
// y downwards), the segments, the arcs (centre, radius, the two angles), the labels and the stage the picture stops at.
// It never calls the production construction helpers (CONSTRUCTION_KIT, circles, meet, bisectPoint, legsOf, …): the
// expected lengths and angles are restated below from the question's own numbers, and crossings are found from the
// published arcs with this file's own circle arithmetic.
//
// What these checks establish: the numbers and the order of steps a question asks about are the ones its picture
// shows. What they do not establish: that a learner can carry out the construction with a ruler and compasses. That is
// assessed by the drawn written tasks (content/learning/written.v1.json), which a person marks; see the last test.
// =====================================================================================================================

import { readFileSync } from "node:fs";

type Seg = Extract<DiagramPart, { p: "segment" }>;
type Arc = Extract<DiagramPart, { p: "arc" }>;
type Dot = Extract<DiagramPart, { p: "point" }>;
type Fig = { parts: DiagramPart[]; says: string; w?: number; h?: number };
class Missing extends Error { tag: string; constructor(tag: string) { super(tag); this.tag = tag; } }

const norm = (d: number) => ((d % 360) + 360) % 360;
const turn = (x: number, y: number) => { const d = norm(x - y); return Math.min(d, 360 - d); };
const angleAt = (V: Pt, P: Pt, Q: Pt) => turn(bearing(V, P), bearing(V, Q));
const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const offLine = (a: Pt, b: Pt, x: Pt) => Math.abs(cross(a, b, x)) / Math.max(distance(a, b), 1e-9);
const along = (a: Pt, b: Pt, x: Pt) => ((x[0] - a[0]) * (b[0] - a[0]) + (x[1] - a[1]) * (b[1] - a[1])) / Math.max(distance(a, b) ** 2, 1e-9);
const midpoint = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const polar = (c: Pt, r: number, deg: number): Pt => [c[0] + r * Math.cos(deg * Math.PI / 180), c[1] - r * Math.sin(deg * Math.PI / 180)];
const same = (a: Pt, b: Pt, tol = 0.12) => distance(a, b) < tol;
const inSpan = (deg: number, from: number, to: number, slack = 1.5) => norm(deg - from + slack) <= to - from + 2 * slack;
const arcHits = (arc: Arc, X: Pt, tol = 0.5) => Math.abs(distance(arc.at, X) - arc.r) < tol && inSpan(bearing(arc.at, X), arc.from, arc.to);
/** Where two published circles cross (this file's own arithmetic, in screen pixels). */
function crossings(c1: Pt, r1: number, c2: Pt, r2: number): Pt[] {
  const d = distance(c1, c2);
  if (d < 1e-6 || d > r1 + r2 + 0.05 || d < Math.abs(r1 - r2) - 0.05) return [];
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const u: Pt = [(c2[0] - c1[0]) / d, (c2[1] - c1[1]) / d], m: Pt = [c1[0] + a * u[0], c1[1] + a * u[1]];
  return [[m[0] - h * u[1], m[1] + h * u[0]], [m[0] + h * u[1], m[1] - h * u[0]]];
}
/** A measured length in pixels against an expected number of units at `k` pixels a unit. */
const lenIs = (px: number, units: number, k: number) => Math.abs(px - units * k) < 0.2 + 0.005 * units * k;
const ratioIs = (x: number, want: number) => Math.abs(x - want) < 0.004 + 0.006 * Math.abs(want);
const degIs = (x: number, want: number, tol = 0.35) => Math.abs(x - want) < tol;

class Probe {
  fails = new Set<string>();
  parts: DiagramPart[]; says: string; prompt: string; key: number;
  constructor(parts: DiagramPart[], says: string, prompt: string, key: number) { this.parts = parts; this.says = says; this.prompt = prompt; this.key = key; }
  need(ok: unknown, tag: string) { if (!ok) this.fails.add(tag); return !!ok; }
  get segs() { return this.parts.filter((x): x is Seg => x.p === "segment"); }
  get arcs() { return this.parts.filter((x): x is Arc => x.p === "arc"); }
  get dots() { return this.parts.filter((x): x is Dot => x.p === "point"); }
  get texts() { return this.parts.flatMap(x => x.p === "text" ? [x] : []); }
  pt(name: string): Pt {
    const found = this.dots.filter(x => x.label === name);
    if (found.length !== 1) throw new Missing(`label:${name}`);
    return found[0].at;
  }
  has(name: string) { return this.dots.some(x => x.label === name); }
  seg(a: Pt, b: Pt) { return this.segs.find(s => (same(s.from, a) && same(s.to, b)) || (same(s.from, b) && same(s.to, a))); }
  /** A drawn straight stroke that passes through both points (they may lie inside a longer segment). */
  stroke(a: Pt, b: Pt, pick: (s: Seg) => boolean = () => true) {
    return this.segs.find(s => pick(s) && [a, b].every(x => offLine(s.from, s.to, x) < 0.35 && along(s.from, s.to, x) > -0.004 && along(s.from, s.to, x) < 1.004));
  }
  /** The directions in which drawn strokes leave O (a stroke through O leaves it both ways). */
  rays(O: Pt, pick: (s: Seg) => boolean = () => true) {
    const out: { dir: number; len: number; s: Seg; end: Pt }[] = [];
    for (const s of this.segs) {
      if (!pick(s)) continue;
      if (same(s.from, O)) out.push({ dir: bearing(O, s.to), len: distance(O, s.to), s, end: s.to });
      else if (same(s.to, O)) out.push({ dir: bearing(O, s.from), len: distance(O, s.from), s, end: s.from });
      else if (offLine(s.from, s.to, O) < 0.35 && along(s.from, s.to, O) > 0 && along(s.from, s.to, O) < 1)
        out.push({ dir: bearing(O, s.to), len: distance(O, s.to), s, end: s.to }, { dir: bearing(O, s.from), len: distance(O, s.from), s, end: s.from });
    }
    return out;
  }
  arcsAt(c: Pt) { return this.arcs.filter(x => same(x.at, c)); }
  text(s: string) { return this.texts.some(x => x.s === s); }
  rightAt(v: Pt) { return this.parts.some(x => x.p === "right" && same(x.at, v)); }
  keyIs(measured: number, tag: string, tol = 0.02) { return this.need(Math.abs(measured - this.key) < tol + 0.006 * Math.abs(this.key), tag); }
}

/** The whole-number right triangles the questions use, restated here: [side, side, hypotenuse]. */
const TRIPLES_SPEC: [number, number, number][] = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [12, 16, 20], [7, 24, 25], [20, 21, 29]];
const tripleOf = (i: number, swap: number): [number, number, number] => { const [x, y, z] = TRIPLES_SPEC[i]; return swap ? [y, x, z] : [x, y, z]; };
const CONSTRUCTIBLE = [0, 30, 45, 60, 90, 120, 135, 150, 180], STARTS = [60, 90, 120, 180];
const SUB = "₀₁₂₃₄₅₆₇₈₉";

type Check = (q: Probe, p: number[]) => void;
/** A bisector found with compasses at O between two drawn directions: the arc that cuts the arms, the two equal arcs
 * from those cuts, their crossing, and the dashed line from O through it. Used by cnbas form 3 and cnbis form 0. */
function bisectorWithArcs(q: Probe, O: Pt, dirA: number, dirB: number, id: string) {
  const big = q.arcsAt(O).find(x => inSpan(dirA, x.from, x.to) && inSpan(dirB, x.from, x.to));
  if (!q.need(big, `${id}:arc-cuts-both-arms`)) return;
  const [cutA, cutB] = [polar(O, big!.r, dirA), polar(O, big!.r, dirB)];
  const [arcA, arcB] = [q.arcs.find(x => same(x.at, cutA, 0.3)), q.arcs.find(x => same(x.at, cutB, 0.3))];
  if (!q.need(arcA && arcB, `${id}:arcs-from-arm-cuts`)) return;
  q.need(Math.abs(arcA!.r - arcB!.r) < 0.05, `${id}:equal-radii`);
  const X = crossings(arcA!.at, arcA!.r, arcB!.at, arcB!.r).find(x => arcHits(arcA!, x) && arcHits(arcB!, x));
  const bis = q.rays(O, s => !!s.dashed && !!s.accent);
  q.need(bis.length === 1, `${id}:one-bisector`);
  if (!bis.length) return;
  const half = turn(dirA, dirB) / 2;
  q.need(degIs(turn(bis[0].dir, dirA), half) && degIs(turn(bis[0].dir, dirB), half), `${id}:bisector-halves`);
  if (!q.need(X, `${id}:arcs-cross`)) return;
  q.need(offLine(O, bis[0].end, X!) < 0.6 && along(O, bis[0].end, X!) > 0, `${id}:bisector-through-crossing`);
  q.need(bis[0].len >= distance(O, X!) - 0.3, `${id}:bisector-reaches-crossing`);
  // the defining property: the crossing is the same distance from both arms
  q.need(Math.abs(offLine(O, cutA, X!) - offLine(O, cutB, X!)) < 0.6, `${id}:crossing-equidistant-from-arms`);
}

const FORMS: Record<string, Check[]> = {
  cnbas: [
    (q, [, a]) => {
      const A = q.pt("A"), B = q.pt("B"), M = q.pt("M"), k = distance(A, B) / a;
      q.need(q.seg(A, B), "cnbas0:AB-drawn");
      q.need(offLine(A, B, M) < 0.2 && Math.abs(distance(A, M) - distance(M, B)) < 0.2, "cnbas0:M-midpoint");
      const fromA = q.arcsAt(A), fromB = q.arcsAt(B);
      if (!q.need(fromA.length === 2 && fromB.length === 2 && q.arcs.length === 4, "cnbas0:two-arcs-from-each-end")) return;
      const r = fromA[0].r;
      q.need([...fromA, ...fromB].every(x => Math.abs(x.r - r) < 0.05), "cnbas0:equal-radii");
      q.need(r > distance(A, B) / 2 + 1, "cnbas0:radius-more-than-half");
      const X = crossings(A, fromA[0].r, B, fromB[0].r);
      q.need(X.length === 2 && X.every(x => fromA.some(c => arcHits(c, x)) && fromB.some(c => arcHits(c, x))) && cross(A, B, X[0]) * cross(A, B, X[1]) < 0, "cnbas0:arcs-cross-both-sides");
      const line = q.segs.find(s => s.dashed && s.accent);
      if (!q.need(line, "cnbas0:bisector-drawn")) return;
      q.need(X.length === 2 && X.every(x => offLine(line!.from, line!.to, x) < 0.5 && along(line!.from, line!.to, x) > -0.02 && along(line!.from, line!.to, x) < 1.02), "cnbas0:bisector-through-crossings");
      q.need(degIs(turn(bearing(line!.from, line!.to), bearing(A, B)), 90), "cnbas0:bisector-perpendicular");
      q.need(offLine(line!.from, line!.to, M) < 0.3, "cnbas0:bisector-meets-at-M");
      q.need(q.text(`${a} cm`), "cnbas0:length-label");
      q.keyIs(distance(A, M) / k, "cnbas0:key");
    },
    ...[1, 2].map((f): Check => (q, [, a, b]) => {
      const P = q.pt("P"), Q = q.pt("Q"), R = q.pt("R"), k = distance(P, Q) / a;
      q.need(q.stroke(P, Q) && q.stroke(P, Q) === q.stroke(Q, R) , "cnbas12:points-on-one-line");
      q.need(lenIs(distance(Q, R), b, k), "cnbas12:QR-length");
      const t = along(P, Q, R);
      q.need(offLine(P, Q, R) < 0.2 && (f === 1 ? t > 1 : t > 0 && t < 1), "cnbas12:R-direction");
      q.need(q.arcsAt(P).some(x => arcHits(x, Q, 0.2)), "cnbas12:arc-P-through-Q");
      q.need(q.arcsAt(Q).some(x => arcHits(x, R, 0.2)), "cnbas12:arc-Q-through-R");
      q.keyIs(distance(P, R) / k, "cnbas12:key");
    }),
    (q, [, i]) => {
      const t = STARTS[i], O = q.pt("O"), arms = q.rays(O, s => !s.dashed);
      if (!q.need(arms.length === 2, "cnbas3:two-arms")) return;
      q.need(degIs(turn(arms[0].dir, arms[1].dir), t), "cnbas3:angle-constructed");
      bisectorWithArcs(q, O, arms[0].dir, arms[1].dir, "cnbas3");
      q.need(q.text(`${t}°`), "cnbas3:angle-label");
      const bis = q.rays(O, s => !!s.dashed && !!s.accent)[0];
      if (bis) q.keyIs(turn(bis.dir, arms[0].dir), "cnbas3:key", 0.35);
    },
    (q, [, a]) => {
      const O = q.pt("O"), A = q.pt("A"), B = q.pt("B");
      const c = q.parts.find(x => x.p === "circle" && same(x.at, O));
      if (!q.need(c?.p === "circle", "cnbas4:circle-centred-O") || c?.p !== "circle") return;
      q.need(Math.abs(distance(O, A) - c.r) < 0.1 && Math.abs(distance(O, B) - c.r) < 0.1, "cnbas4:A-B-on-circle");
      q.need(offLine(A, B, O) < 0.15 && along(A, B, O) > 0.45 && along(A, B, O) < 0.55, "cnbas4:AB-through-centre");
      q.need(q.seg(A, B), "cnbas4:AB-drawn");
      q.need(q.rays(O, s => !!s.dashed).some(r => Math.abs(r.len - c.r) < 0.1), "cnbas4:radius-shown");
      q.need(q.text(`${a} cm`), "cnbas4:radius-label");
      q.keyIs(distance(A, B) / (c.r / a), "cnbas4:key");
    },
  ],
  cntri: [
    ...[0, 1].map((f): Check => (q, [, a, b, c]) => {
      const A = q.pt("A"), B = q.pt("B"), C = q.pt("C"), k = distance(A, B) / a;
      q.need(q.seg(A, B), "cntri01:AB-drawn");
      q.need(lenIs(distance(B, C), b, k), "cntri01:side-BC");
      q.need(lenIs(distance(C, A), c, k), "cntri01:side-CA");
      const arcA = q.arcsAt(A).find(x => arcHits(x, C, 0.2)), arcB = q.arcsAt(B).find(x => arcHits(x, C, 0.2));
      q.need(arcA, "cntri01:arc-from-A-through-C");
      q.need(arcB, "cntri01:arc-from-B-through-C");
      q.need(C[1] < A[1] - 4 && offLine(A, B, C) > 4, "cntri01:C-off-the-base");
      q.need(q.text(`${a} cm`), "cntri01:base-label");
      q.need(!q.texts.some(x => x.s !== `${a} cm`), "cntri01:asked-radius-not-printed");
      q.need(/^Completed construction for reference/.test(q.says), "cntri01:says-finished-reference");
      if (!arcA || !arcB) return;
      const asked = f === 0 ? arcB : arcA, other = f === 0 ? arcA : arcB;
      q.need(asked.accent && !other.accent, "cntri01:accent-on-asked-arc");
      q.keyIs(asked.r / k, "cntri01:key");
    }),
    (q, [, a, b]) => {
      const ends = q.dots;
      if (!q.need(ends.length === 2 && ends.every(x => !x.label), "cntri2:two-unnamed-ends")) return;
      const [E, F] = [ends[0].at, ends[1].at], k = distance(E, F) / a;
      q.need(q.seg(E, F), "cntri2:base-drawn");
      q.need(q.text(`${a} cm`), "cntri2:base-label");
      const plain = q.arcs.filter(x => !x.accent), asked = q.arcs.filter(x => x.accent);
      if (!q.need(plain.length === 1 && asked.length === 1, "cntri2:one-arc-from-each-end")) return;
      q.need((same(plain[0].at, E) && same(asked[0].at, F)) || (same(plain[0].at, F) && same(asked[0].at, E)), "cntri2:arcs-centred-on-the-ends");
      q.need(lenIs(plain[0].r, b, k), "cntri2:arc-radius-is-second-side");
      q.need(lenIs(asked[0].r, a + b - 1, k), "cntri2:accent-radius-is-longest-third-side");
      const X = crossings(plain[0].at, plain[0].r, asked[0].at, asked[0].r).filter(x => arcHits(plain[0], x) && arcHits(asked[0], x));
      q.need(X.length >= 1 && X.every(x => offLine(E, F, x) > 1), "cntri2:arcs-cross-off-the-base");
      // one centimetre more and the two arcs could only touch on the line: no triangle
      q.need(Math.abs((asked[0].r / k + 1) - (a + b)) < 0.05, "cntri2:one-more-would-be-flat");
      q.keyIs(asked[0].r / k, "cntri2:key");
    },
    (q, [, , b, c]) => {
      const A = q.pt("A"), B = q.pt("B"), C = q.pt("C");
      q.need(q.seg(A, B) && q.seg(A, C) && q.seg(B, C), "cntri3:triangle-closed");
      q.need(degIs(angleAt(A, B, C), b), "cntri3:angle-at-A");
      q.need(degIs(angleAt(B, A, C), c), "cntri3:angle-at-B");
      const spans = (V: Pt, toBase: Pt) => q.arcsAt(V).some(x => { const e = [norm(x.from), norm(x.to)]; return [bearing(V, toBase), bearing(V, C)].every(d => e.some(y => turn(y, d) < 0.4)); });
      q.need(spans(A, B), "cntri3:angle-arc-at-A");
      q.need(spans(B, A), "cntri3:angle-arc-at-B");
      q.need(q.text(`${b}°`) && q.text(`${c}°`), "cntri3:angle-labels");
      q.need(q.texts.length === 2, "cntri3:asked-angle-not-printed");
      q.keyIs(angleAt(C, A, B), "cntri3:key", 0.35);
    },
    (q, [, i, swap]) => {
      const [l, w, h] = tripleOf(i, swap), Q = q.pt("Q"), P = q.pt("P"), R = q.pt("R"), k = distance(Q, P) / l;
      q.need(degIs(angleAt(Q, P, R), 90) && q.rightAt(Q), "cntri4:right-angle-at-Q");
      q.need(lenIs(distance(Q, R), w, k), "cntri4:other-side");
      q.need(lenIs(distance(P, R), h, k), "cntri4:hypotenuse");
      const arc = q.arcsAt(P).find(x => arcHits(x, R, 0.2));
      q.need(arc?.accent && lenIs(arc.r, h, k), "cntri4:arc-from-P-cuts-arm-at-R");
      q.need(q.stroke(Q, R, s => !s.dashed) && q.stroke(Q, P, s => !s.dashed), "cntri4:arms-drawn");
      q.need(q.seg(P, R)?.dashed, "cntri4:hypotenuse-dashed");
      q.need(q.text(`${l} cm`) && q.text(`${h} cm`) && q.texts.length === 2, "cntri4:only-given-lengths-labelled");
      q.keyIs(distance(Q, R) / k, "cntri4:key");
    },
  ],
  cnquad: [
    ...[0, 1].map((f): Check => (q, [, a, b, ang]) => {
      const B = q.pt("B"), A = q.pt("A"), C = q.pt("C"), D = q.pt("D"), k = distance(B, A) / a;
      q.need(lenIs(distance(B, C), b, k), "cnquad01:side-BC");
      q.need(same(D, [A[0] + C[0] - B[0], A[1] + C[1] - B[1]], 0.25), "cnquad01:parallelogram");
      q.need(Math.abs(distance(C, D) - distance(A, B)) < 0.25 && Math.abs(distance(A, D) - distance(B, C)) < 0.25, "cnquad01:opposite-sides-equal");
      q.need(q.arcsAt(C).some(x => arcHits(x, D, 0.25) && Math.abs(x.r - distance(A, B)) < 0.25), "cnquad01:arc-from-C-radius-AB");
      q.need(q.arcsAt(A).some(x => arcHits(x, D, 0.25) && Math.abs(x.r - distance(B, C)) < 0.25), "cnquad01:arc-from-A-radius-BC");
      q.need(q.seg(B, A) && q.seg(B, C) && q.seg(C, D) && q.seg(A, D), "cnquad01:four-sides-drawn");
      if (f === 0) {
        q.need(degIs(angleAt(B, A, C), ang), "cnquad0:angle-B");
        q.need(q.arcsAt(B).some(x => degIs(x.to - x.from, ang)) && q.text(`${ang}°`), "cnquad0:angle-B-marked");
        q.need(q.texts.length === 1, "cnquad0:asked-angle-not-printed");
        q.keyIs(angleAt(C, B, D), "cnquad0:key", 0.35);
      } else {
        q.need(angleAt(B, A, C) > 20 && angleAt(B, A, C) < 160, "cnquad1:not-flat");
        q.need(q.texts.length === 0, "cnquad1:nothing-printed");
        q.keyIs((distance(A, B) + distance(B, C) + distance(C, D) + distance(D, A)) / k, "cnquad1:key", 0.06);
      }
    }),
    (q, [, i, swap]) => {
      const [p, w, h] = tripleOf(i, swap), A = q.pt("A"), B = q.pt("B"), C = q.pt("C"), D = q.pt("D"), X = midpoint(A, C), k = distance(A, C) / (2 * p);
      q.need(same(midpoint(B, D), X, 0.2), "cnquad2:diagonals-bisect");
      q.need(degIs(turn(bearing(A, C), bearing(B, D)), 90) && q.rightAt(X), "cnquad2:diagonals-perpendicular");
      q.need(lenIs(distance(B, D), 2 * w, k), "cnquad2:second-diagonal-length");
      const sides = [[A, B], [B, C], [C, D], [D, A]] as [Pt, Pt][];
      q.need(sides.every(([u, v]) => q.seg(u, v)), "cnquad2:four-sides-drawn");
      q.need(sides.every(([u, v]) => Math.abs(distance(u, v) - distance(A, B)) < 0.2), "cnquad2:four-equal-sides");
      q.need(q.seg(A, C) && q.seg(B, D)?.dashed, "cnquad2:diagonals-drawn");
      q.need(q.seg(A, B)?.accent && q.segs.filter(s => s.accent).length === 1, "cnquad2:asked-side-marked");
      q.need(q.texts.length === 0, "cnquad2:nothing-printed");
      q.keyIs(distance(A, B) / k, "cnquad2:key");
      q.need(lenIs(distance(A, B), h, k), "cnquad2:side-is-hypotenuse");
    },
    (q, [, i, swap]) => {
      const [p, w, h] = tripleOf(i, swap), A = q.pt("A"), B = q.pt("B"), C = q.pt("C"), k = distance(A, B) / p;
      q.need(degIs(angleAt(B, A, C), 90) && q.rightAt(B), "cnquad3:right-angle-at-B");
      q.need(lenIs(distance(B, C), w, k), "cnquad3:BC");
      q.need(lenIs(distance(A, C), h, k), "cnquad3:diagonal");
      const arc = q.arcsAt(A).find(x => arcHits(x, C, 0.2));
      q.need(arc?.accent && lenIs(arc.r, h, k), "cnquad3:arc-from-A-cuts-arm-at-C");
      q.need(q.seg(A, B) && q.stroke(B, C, s => !s.dashed), "cnquad3:side-and-arm-drawn");
      q.need(q.seg(A, C)?.dashed, "cnquad3:diagonal-dashed");
      q.need(q.text(`${p} cm`) && q.texts.length === 1, "cnquad3:only-given-length-labelled");
      q.keyIs(distance(B, C) / k, "cnquad3:key");
    },
    (q, [, a, b, c]) => {
      const V = [..."PQRS"].map(n => q.pt(n)), want = [a, b, c, 360 - a - b - c];
      q.need(q.segs.length === 4 && V.every((v, i) => q.seg(v, V[(i + 1) % 4])), "cnquad4:four-sides");
      const turns = V.map((v, i) => cross(V[(i + 3) % 4], v, V[(i + 1) % 4]));
      q.need(turns.every(t => t * turns[0] > 0), "cnquad4:convex");
      q.need(V.every((v, i) => i === 3 || degIs(angleAt(v, V[(i + 3) % 4], V[(i + 1) % 4]), want[i])), "cnquad4:given-angles");
      q.need(degIs(angleAt(V[3], V[2], V[0]), want[3]), "cnquad4:fourth-angle");
      q.need(q.texts.length === 0 && q.arcs.length === 0, "cnquad4:asked-angle-not-printed");
      q.keyIs(angleAt(V[3], V[2], V[0]), "cnquad4:key", 0.35);
    },
  ],
  cnbis: [
    (q, [, i, j]) => {
      const [lo, hi] = [CONSTRUCTIBLE[i], CONSTRUCTIBLE[j]], O = q.pt("O"), A = q.pt("A"), base = bearing(O, A);
      const solid = q.rays(O, s => !s.dashed);
      q.need(solid.some(r => turn(r.dir, base + lo) < 0.35), "cnbis0:lower-ray-drawn");
      q.need(solid.some(r => turn(r.dir, base + hi) < 0.35), "cnbis0:upper-ray-drawn");
      q.need(solid.length === (lo === 0 ? 2 : 3), "cnbis0:only-the-stated-rays");
      bisectorWithArcs(q, O, base + lo, base + hi, "cnbis0");
      const bis = q.rays(O, s => !!s.dashed && !!s.accent)[0];
      if (!bis) return;
      q.need(degIs(norm(bis.dir - base), (lo + hi) / 2), "cnbis0:bisector-direction");
      q.keyIs(norm(bis.dir - base), "cnbis0:key", 0.35);
    },
    (q, [, i, n]) => {
      const t = STARTS[i], O = q.pt("O"), arms = q.rays(O, s => !s.dashed), made = q.rays(O, s => !!s.dashed);
      if (!q.need(arms.length === 2 && degIs(turn(arms[0].dir, arms[1].dir), t), "cnbis1:starting-angle")) return;
      q.need(made.length === n, "cnbis1:one-ray-per-bisection");
      // each new ray halves the part next to one fixed arm: t/2, t/4, t/8 from it
      const from = (arm: number) => made.map(r => turn(r.dir, arms[arm].dir)).sort((x, y) => y - x);
      const halves = (arm: number) => from(arm).every((d, s) => degIs(d, t / 2 ** (s + 1)));
      q.need(made.length > 0 && (halves(0) || halves(1)), "cnbis1:successive-halving");
      const all = [...arms, ...made].map(r => norm(r.dir)).sort((x, y) => x - y);
      const gaps = all.slice(1).map((d, s) => d - all[s]).filter(g => g > 0.01);
      const last = made.filter(r => r.s.accent);
      q.need(last.length === 1 && made.every(r => turn(r.dir, arms[halves(0) ? 0 : 1].dir) >= turn(last[0].dir, arms[halves(0) ? 0 : 1].dir) - 0.01), "cnbis1:last-bisector-marked");
      q.need(q.arcsAt(O).some(x => degIs(x.to - x.from, t)) && q.text(`${t}°`), "cnbis1:angle-marked");
      q.need(q.texts.length === 1, "cnbis1:asked-angle-not-printed");
      q.keyIs(Math.min(...gaps), "cnbis1:key", 0.35);
    },
    (q, [, i, swap]) => {
      const [p, w, h] = tripleOf(i, swap), A = q.pt("A"), B = q.pt("B"), M = q.pt("M"), P = q.pt("P"), k = distance(A, M) / p;
      q.need(offLine(A, B, M) < 0.2 && Math.abs(distance(A, M) - distance(M, B)) < 0.2, "cnbis2:M-midpoint");
      q.need(Math.abs(distance(P, A) - distance(P, B)) < 0.25, "cnbis2:P-equidistant");
      q.need(degIs(angleAt(M, A, P), 90) && q.rightAt(M), "cnbis2:PM-perpendicular");
      q.need(lenIs(distance(P, M), w, k), "cnbis2:PM-length");
      q.need(q.stroke(M, P, s => !!s.dashed), "cnbis2:bisector-drawn");
      q.need(q.seg(A, P)?.accent, "cnbis2:PA-marked");
      q.need(q.seg(A, M)?.ticks && q.seg(A, M)?.ticks === q.seg(M, B)?.ticks, "cnbis2:equal-halves-ticked");
      q.need(q.texts.length === 0, "cnbis2:nothing-printed");
      q.keyIs(distance(P, A) / k, "cnbis2:key");
      q.need(lenIs(distance(P, A), h, k), "cnbis2:PA-is-hypotenuse");
    },
    (q, [, a]) => {
      const O = q.pt("O"), A = q.pt("A"), B = q.pt("B"), C = q.pt("C"), D = q.pt("D");
      q.need(degIs(angleAt(O, A, B), a), "cnbis3:angle-AOB");
      q.need(degIs(angleAt(O, A, C), a / 2) && degIs(angleAt(O, C, B), a / 2), "cnbis3:OC-bisects");
      q.need(offLine(A, D, O) < 0.2 && along(A, D, O) > 0.05 && along(A, D, O) < 0.95, "cnbis3:D-on-AO-extended");
      q.need(q.stroke(A, D, s => !s.dashed) && q.stroke(O, B, s => !s.dashed), "cnbis3:arms-drawn");
      q.need(q.stroke(O, C, s => !!s.dashed && !!s.accent), "cnbis3:bisector-drawn");
      q.need(q.arcsAt(O).some(x => degIs(x.to - x.from, a)), "cnbis3:angle-arc");
      q.need(q.texts.length === 0, "cnbis3:nothing-printed");
      q.keyIs(angleAt(O, C, D), "cnbis3:key", 0.35);
    },
    (q, [, i, swap]) => {
      const [p, w, h] = tripleOf(i, swap), A = q.pt("A"), B = q.pt("B"), C = q.pt("C"), O = q.pt("O"), k = distance(A, B) / p;
      q.need(degIs(angleAt(B, A, C), 90) && q.rightAt(B), "cnbis4:right-angle-at-B");
      q.need(lenIs(distance(B, C), w, k) && lenIs(distance(A, C), h, k), "cnbis4:sides");
      q.need(q.seg(A, B) && q.seg(B, C) && q.seg(A, C), "cnbis4:triangle-drawn");
      q.need([A, B, C].every(v => Math.abs(distance(O, v) - distance(O, A)) < 0.2), "cnbis4:O-equidistant");
      q.need(same(O, midpoint(A, C), 0.2), "cnbis4:O-middle-of-hypotenuse");
      const circle = q.parts.find(x => x.p === "circle" && same(x.at, O));
      q.need(circle?.p === "circle" && [A, B, C].every(v => Math.abs(distance(O, v) - circle.r) < 0.2), "cnbis4:circle-through-A-B-C");
      const bisects = (U: Pt, V: Pt) => q.segs.some(s => s.dashed && offLine(s.from, s.to, midpoint(U, V)) < 0.3 && offLine(s.from, s.to, O) < 0.3 &&
        along(s.from, s.to, midpoint(U, V)) > -0.01 && along(s.from, s.to, O) < 1.01 && degIs(turn(bearing(s.from, s.to), bearing(U, V)), 90));
      q.need(bisects(A, B) && bisects(B, C), "cnbis4:perpendicular-bisectors-drawn");
      q.need(q.texts.length === 0, "cnbis4:nothing-printed");
      if (circle?.p === "circle") q.keyIs(circle.r / k, "cnbis4:key");
    },
  ],
  cnroot: [
    ...[0, 1].map((f): Check => (q, [, a, b]) => {
      const O = q.pt("O"), A = q.pt("A"), B = q.pt("B"), P = q.pt("P");
      const ticks = q.texts.filter(x => /^\d+$/.test(x.s)).sort((x, y) => Number(x.s) - Number(y.s));
      if (!q.need(ticks.length >= 3 && ticks.every((x, i) => Number(x.s) === i), "cnroot01:ticks-count-from-0")) return;
      const u = (ticks.at(-1)!.at[0] - ticks[0].at[0]) / (ticks.length - 1);
      q.need(ticks.every((x, i) => Math.abs(x.at[0] - ticks[0].at[0] - i * u) < 0.05 && Math.abs(x.at[1] - ticks[0].at[1]) < 0.05), "cnroot01:ticks-evenly-spaced");
      q.need(Math.abs(O[0] - ticks[0].at[0]) < 0.05, "cnroot01:O-at-0");
      q.need(Math.abs(A[1] - O[1]) < 0.05 && lenIs(A[0] - O[0], a, u) && Math.abs(A[0] - ticks[a].at[0]) < 0.05, "cnroot01:A-at-a");
      q.need(q.stroke(O, P, s => !s.dashed) && q.stroke(O, ticks.at(-1)!.at.map((v, i) => i ? O[1] : v) as Pt), "cnroot01:number-line-drawn");
      q.need(degIs(angleAt(A, O, B), 90) && q.rightAt(A) && q.seg(A, B), "cnroot01:AB-perpendicular-at-A");
      q.need(lenIs(distance(A, B), b, u) && B[1] < A[1], "cnroot01:AB-length");
      const arc = q.arcs.find(x => x.accent);
      q.need(arc && same(arc.at, O), "cnroot01:arc-centred-at-O");
      q.need(arc && arcHits(arc, B, 0.2), "cnroot01:arc-through-B");
      q.need(arc && arcHits(arc, P, 0.2) && Math.abs(distance(O, P) - distance(O, B)) < 0.2, "cnroot01:P-on-arc");
      q.need(Math.abs(P[1] - O[1]) < 0.05 && P[0] > O[0], "cnroot01:P-on-the-line");
      const at = distance(O, P) / u;
      q.need(Math.abs(at - Math.round(at)) > 0.015, "cnroot01:P-between-whole-numbers");
      q.need(q.seg(O, B)?.dashed, "cnroot01:OB-dashed");
      q.need(ratioIs(at * at, a * a + b * b), "cnroot01:OP-squared");
      if (f === 0) q.keyIs(at * at, "cnroot0:key", 0.1);
      else {
        q.need(!/perpendicular AB at A of/.test(q.says), "cnroot1:asked-length-not-described");
        q.keyIs(distance(A, B) / u, "cnroot1:key");
      }
    }),
    ...[2, 3].map((f): Check => (q, [, a]) => {
      const A = q.pt("A"), B = q.pt("B"), C = q.pt("C"), O = q.pt("O"), D = q.pt("D"), u = distance(B, C);
      q.need(offLine(A, C, B) < 0.15 && along(A, C, B) > 0 && along(A, C, B) < 1 && q.seg(A, C), "cnroot23:B-between-A-and-C");
      q.need(lenIs(distance(A, B), a, u), "cnroot23:AB-length");
      q.need(same(O, midpoint(A, C), 0.15), "cnroot23:O-middle-of-AC");
      const semi = q.arcsAt(O)[0];
      q.need(semi && degIs(semi.to - semi.from, 180) && Math.abs(semi.r - distance(O, A)) < 0.15 && turn(semi.from, bearing(O, C)) < 0.4, "cnroot23:semicircle-on-AC");
      q.need(semi && arcHits(semi, D, 0.2) && Math.abs(distance(O, D) - distance(O, A)) < 0.2, "cnroot23:D-on-semicircle");
      q.need(degIs(angleAt(B, A, D), 90) && q.rightAt(B), "cnroot23:BD-perpendicular-at-B");
      q.need(q.seg(B, D)?.accent, "cnroot23:BD-drawn");
      const bd = distance(B, D) / u;
      // the mean proportional: BD² = AB × BC, which is the number whose root is wanted
      q.need(ratioIs(bd * bd, a) && ratioIs(bd * bd, (distance(A, B) / u) * 1), "cnroot23:BD-squared-is-a");
      q.need(q.texts.length === 0, "cnroot23:nothing-printed");
      if (f === 2) q.keyIs(distance(O, A) / u, "cnroot2:key");
      else q.keyIs(distance(O, B) / u, "cnroot3:key");
    }),
    (q, [, a]) => {
      const centre = q.dots;
      if (!q.need(centre.length === 1 && !centre[0].label, "cnroot4:one-centre")) return;
      const O = centre[0].at, spokes = q.rays(O).sort((x, y) => x.len - y.len), sides = q.segs.filter(s => !same(s.from, O) && !same(s.to, O));
      if (!q.need(spokes.length === a + 1, "cnroot4:line-count")) return;
      const u = spokes[0].len;
      q.need(spokes.every((s, i) => ratioIs((s.len / u) ** 2, i + 1)), "cnroot4:line-lengths-are-roots");
      q.need(sides.length === a, "cnroot4:unit-side-count");
      let joined = true, unit = true, square = true, oneWay = true;
      for (let i = 0; i < a; i++) {
        const from = spokes[i].end, to = spokes[i + 1].end, side = q.seg(from, to);
        if (!side) { joined = false; continue; }
        unit &&= Math.abs(distance(from, to) - u) < 0.2;
        square &&= degIs(angleAt(from, O, to), 90, 0.5);
        oneWay &&= cross(O, from, to) * cross(O, spokes[0].end, spokes[1].end) > 0;
      }
      q.need(joined, "cnroot4:sides-join-consecutive-lines");
      q.need(unit, "cnroot4:unit-sides");
      q.need(square, "cnroot4:right-angle-at-each-step");
      q.need(oneWay, "cnroot4:turns-one-way");
      const marked = spokes.filter(s => s.s.accent || s.s.dashed);
      q.need(marked.length === 1 && marked[0] === spokes[a] && marked[0].s.accent && marked[0].s.dashed, "cnroot4:new-line-marked");
      q.need(q.texts.length === 0, "cnroot4:nothing-printed");
      q.keyIs((spokes[a].len / u) ** 2, "cnroot4:key", 0.1);
    },
  ],
  cnscl: [0, 1, 2, 3].map((f): Check => (q, p) => {
    const [, side, m, n] = p, steps = Math.max(m, n), B = q.pt("B"), C = q.pt("C"), A = q.pt("A");
    try { verifyScale(q.parts, p); } catch (e) { if (!(e instanceof assert.AssertionError)) throw e; q.need(false, "cnscl:first-measurements"); }
    q.need(q.seg(B, A) && q.seg(A, C) && q.stroke(B, C, s => !s.dashed), "cnscl:triangle-drawn");
    const marks = q.dots.filter(x => x.label && /^B[₀-₉]+$/.test(x.label));
    const onRay = q.dots.filter(x => !same(x.at, B) && x.label !== "X" && q.segs.some(s => same(s.from, B) && !s.dashed && cross(B, C, s.to) * cross(B, C, A) < 0 && offLine(s.from, s.to, x.at) < 0.3));
    // forms 1 to 3 name the end of the ray X; the finished drawing of form 0 ends it after the last mark
    const end = f === 0 ? (marks.at(-1)?.at ?? B) : q.pt("X");
    q.need(cross(B, C, end) * cross(B, C, A) < 0 && angleAt(B, C, end) > 5 && angleAt(B, C, end) < 85, "cnscl:ray-acute-below-BC");
    q.need(q.stroke(B, end, s => !s.dashed), "cnscl:ray-drawn");
    q.need(onRay.every(x => marks.includes(x)), "cnscl:marks-labelled");
    if (f === 1) {
      q.need(marks.length === 0 && onRay.length === 0 && q.arcs.length === 0, "cnscl1:no-marks-yet");
      q.need(q.segs.length === 4, "cnscl1:nothing-joined-yet");
      q.need(/ready to mark/.test(q.says), "cnscl1:says-stage");
      // marking more than the larger number still works, so the question must ask for the fewest (Codex, 2026-12-10)
      q.need(/fewest number of points/.test(q.prompt), "cnscl1:asks-for-the-fewest");
      return;
    }
    q.need(marks.length === steps && marks.every((x, i) => x.label === "B" + SUB[i + 1]), "cnscl:steps-marked");
    if (marks.length !== steps) return;
    const at = (i: number): Pt => (i === 0 ? B : marks[i - 1].at), step = distance(B, at(1));
    q.need(marks.every((x, i) => Math.abs(distance(at(i), x.at) - step) < 0.15 && offLine(B, at(1), x.at) < 0.2 && along(B, at(1), x.at) > 0), "cnscl:equal-steps-on-the-ray");
    q.need(q.arcs.length === steps && marks.every((x, i) => q.arcsAt(at(i)).some(c => arcHits(c, x.at, 0.2) && Math.abs(c.r - step) < 0.15)), "cnscl:compass-arc-for-each-step");
    const touching = (X: Pt) => q.segs.filter(s => (same(s.from, X) || same(s.to, X)) && !(same(s.from, B) || same(s.to, B)));
    const joins = marks.flatMap(x => touching(x.at));
    if (f === 2) {
      q.need(joins.length === 0 && !q.dots.some(x => x.label?.includes("′")), "cnscl2:no-join-yet");
      q.need(/join to C comes next/.test(q.says), "cnscl2:says-stage");
      return;
    }
    const join = q.seg(at(n), C);
    q.need(join?.dashed, "cnscl:join-from-Bn-to-C");
    if (f === 3) {
      q.need(joins.length === 1 && !q.dots.some(x => x.label?.includes("′")), "cnscl3:no-parallel-yet");
      q.need(/parallel comes next/.test(q.says), "cnscl3:says-stage");
      q.need(/BC extended beyond C/.test(q.prompt) === m > n, "cnscl3:prompt-names-the-extension");
      return;
    }
    const C2 = q.pt("C′"), A2 = q.pt("A′"), par = q.seg(at(m), C2);
    q.need(joins.length === 2 && par?.dashed, "cnscl0:parallel-from-Bm");
    q.need(turn(bearing(at(m), C2), bearing(at(n), C)) < 0.35, "cnscl0:parallel-to-the-join");
    q.need(offLine(B, C, C2) < 0.2, "cnscl0:C′-on-line-BC");
    q.need(m < n ? along(B, C, C2) > 0 && along(B, C, C2) < 1 : along(B, C, C2) > 1, "cnscl0:C′-on-the-correct-side-of-C");
    q.need(q.stroke(B, C2, s => !s.dashed), "cnscl0:BC-drawn-as-far-as-C′");
    q.need(offLine(B, A, A2) < 0.2 && (m < n ? along(B, A, A2) > 0 && along(B, A, A2) < 1 : along(B, A, A2) > 1), "cnscl0:A′-on-line-BA");
    q.need(q.stroke(B, A2) || (q.seg(B, A) && q.seg(A, A2)), "cnscl0:BA-drawn-as-far-as-A′");
    q.need(q.seg(A2, C2) && turn(bearing(A2, C2), bearing(A, C)) < 0.35, "cnscl0:A′C′-parallel-to-AC");
    const ratio = m / n;
    q.need(ratioIs(distance(B, C2) / distance(B, C), ratio) && ratioIs(distance(B, A2) / distance(B, A), ratio) && ratioIs(distance(A2, C2) / distance(A, C), ratio), "cnscl0:all-three-sides-in-ratio");
    q.need(/BC extended beyond C, with BA extended beyond A/.test(q.says) === m > n, "cnscl0:says-names-the-extension");
    q.keyIs(side * distance(B, C2) / distance(B, C), "cnscl0:key", 0.04);
  }),
};

/** The numbers a question states, from its stored tuple (angles are stored in tens or fives of degrees). */
function stated(id: string, p: number[]): number[] {
  if (id === "cntri" && p[0] === 3) return [p[0], p[1], 10 * p[2], 10 * p[3]];
  if (id === "cnquad" && p[0] === 0) return [p[0], p[1], p[2], 5 * p[3]];
  if (id === "cnquad" && p[0] === 4) return [p[0], 5 * p[1], 5 * p[2], 5 * p[3]];
  return p;
}
function verify(id: string, p: number[], fig: Fig, prompt: string, key: number): string[] {
  const q = new Probe(fig.parts, fig.says, prompt, key);
  try { FORMS[id][p[0]](q, stated(id, p)); } catch (e) { if (!(e instanceof Missing)) throw e; q.fails.add(e.tag); }
  return [...q.fails].sort();
}
const familyOf = (id: string) => B34.find(f => f.id === id)!;
function published(id: string, p: number[]) {
  const family = familyOf(id), fig = family.figure!(p)! as unknown as Fig;
  return { fig, prompt: family.prompt(p), key: Number(family.solve(p).answer) };
}
function tuples(ranges: [number, number][], out: number[][] = [], p: number[] = []): number[][] {
  if (p.length === ranges.length) { out.push(p); return out; }
  for (let i = ranges[p.length][0]; i <= ranges[p.length][1]; i++) tuples(ranges, out, [...p, i]);
  return out;
}

// ---------------------------------------------------------------- which tuples are questions (restated, not imported)

const distinct = (...x: number[]) => new Set(x).size === x.length;
const whole = (x: number) => Number.isInteger(x);
const lowest = (m: number, n: number) => { let [x, y] = [m, n]; while (y) [x, y] = [y, x % y]; return x === 1; };
const squareNumber = (n: number) => whole(Math.sqrt(n));
/** The search box of each family and, form by form, the tuples that are questions: this file's own statement of the
 * domains, from each family's published limits. A tuple the family stops admitting, or starts admitting, fails. */
const ADMITTED: Record<string, { box: [number, number][]; forms: ((p: number[]) => boolean)[]; counts: number[] }> = {
  cnbas: {
    box: [[0, 4], [0, 14], [0, 11]], counts: [12, 55, 55, 4, 9],
    forms: [
      ([, a, b]) => a >= 3 && a <= 14 && b === 0,
      ([, a, b]) => a >= 3 && a <= 12 && b >= 2 && b < a,
      ([, a, b]) => a >= 3 && a <= 12 && b >= 2 && b < a,
      ([, a, b]) => a <= 3 && b === 0,
      ([, a, b]) => a >= 2 && a <= 10 && b === 0,
    ],
  },
  cntri: {
    box: [[0, 4], [0, 12], [0, 12], [0, 12]], counts: [150, 150, 65, 300, 16],
    forms: [
      ([, a, b, c]) => a >= 4 && a <= 9 && b >= 3 && b <= 9 && c >= 3 && c <= 9 && distinct(a, b, c) && a + b > c && b + c > a && a + c > b,
      ([, a, b, c]) => a >= 4 && a <= 9 && b >= 3 && b <= 9 && c >= 3 && c <= 9 && distinct(a, b, c) && a + b > c && b + c > a && a + c > b,
      ([, a, b, c]) => a >= 3 && a <= 12 && b >= 2 && b <= a && c === 0,
      ([, a, b, c]) => a >= 4 && a <= 9 && b >= 3 && c >= 3 && b + c <= 15 && b !== c,
      ([, a, b, c]) => a <= 7 && b <= 1 && c === 0,
    ],
  },
  cnquad: {
    box: [[0, 4], [0, 28], [0, 28], [0, 28]], counts: [840, 42, 16, 16, 4645],
    forms: [
      ([, a, b, c]) => a >= 3 && a <= 9 && b >= 3 && b <= 9 && a !== b && c >= 8 && c <= 28 && c !== 18,
      ([, a, b, c]) => a >= 3 && a <= 9 && b >= 3 && b <= 9 && a !== b && c === 0,
      ([, a, b, c]) => a <= 7 && b <= 1 && c === 0,
      ([, a, b, c]) => a <= 7 && b <= 1 && c === 0,
      ([, a, b, c]) => [a, b, c].every(x => x >= 10 && x <= 28) && a + b + c >= 40 && a + b + c <= 62,
    ],
  },
  cnbis: {
    box: [[0, 4], [0, 170], [0, 8]], counts: [36, 12, 16, 16, 16],
    forms: [
      ([, a, b]) => a < b && b <= 8,
      ([, a, b]) => a <= 3 && b >= 1 && b <= 3,
      ([, a, b]) => a <= 7 && b <= 1,
      ([, a, b]) => a % 10 === 0 && a >= 20 && a <= 170 && b === 0,
      ([, a, b]) => a <= 7 && b <= 1,
    ],
  },
  cnroot: {
    box: [[0, 4], [1, 20], [0, 7]], counts: [47, 47, 14, 14, 13],
    forms: [
      ([, a, b]) => a <= 7 && b >= 1 && !squareNumber(a * a + b * b),
      ([, a, b]) => a <= 7 && b >= 1 && !squareNumber(a * a + b * b),
      ([, a, b]) => a >= 2 && a <= 15 && b === 0,
      ([, a, b]) => a >= 2 && a <= 15 && b === 0,
      ([, a, b]) => a >= 2 && a <= 20 && !squareNumber(a) && !squareNumber(a + 1) && b === 0,
    ],
  },
  cnscl: {
    box: [[0, 3], [0, 14], [1, 9], [2, 9]], counts: [80, 36, 36, 36],
    forms: [
      ([, s, m, n]) => m !== n && lowest(m, n) && 3 * m >= n && m <= 3 * n && s >= 3 && s <= 14 && whole(s * m / n) && s * m / n <= 18,
      ...[1, 2, 3].map(() => ([, s, m, n]: number[]) => m !== n && lowest(m, n) && 3 * m >= n && m <= 3 * n && s === 0),
    ],
  },
};

const FORM_COUNT = Object.values(FORMS).reduce((n, list) => n + list.length, 0);

test("construction forms: the six families have 29 forms, each with its own measuring check", () => {
  assert.deepEqual(B34.map(f => f.id), ["cnbas", "cntri", "cnquad", "cnbis", "cnroot", "cnscl"]);
  assert.deepEqual(Object.fromEntries(B34.map(f => [f.id, f.domain![0][1] - f.domain![0][0] + 1])), { cnbas: 5, cntri: 5, cnquad: 5, cnbis: 5, cnroot: 5, cnscl: 4 });
  assert.deepEqual(Object.fromEntries(Object.entries(FORMS).map(([id, list]) => [id, list.length])), { cnbas: 5, cntri: 5, cnquad: 5, cnbis: 5, cnroot: 5, cnscl: 4 });
  assert.equal(FORM_COUNT, 29);
  for (const [i, [x, y, z]] of TRIPLES_SPEC.entries()) assert.equal(x * x + y * y, z * z, `triple ${i}`);
});

for (const family of B34) test(`${family.id}: every form of every admitted tuple, measured on its published parts`, () => {
  const seen = new Map<number, number>();
  for (const p of tuples(family.domain as [number, number][])) {
    if (family.reject(p)) continue;
    seen.set(p[0], (seen.get(p[0]) ?? 0) + 1);
    const { fig, prompt, key } = published(family.id, p);
    assert.deepEqual(diagramProblems(fig as never), [], `${family.id} ${p}`);
    assert.deepEqual(verify(family.id, p, fig, prompt, key), [], `${family.id} ${p}`);
    // the answer the picture was measured against is the one the family marks as right
    assert.equal(family.validate(p, key), true, `${family.id} ${p}: key`);
  }
  assert.equal(seen.size, FORMS[family.id].length, "every form has questions");
});

// ---------------------------------------------------------------- how many questions each family and form admits

test("admitted tuples: each family and each form admits exactly the tuples its limits state", () => {
  const perFamily: Record<string, number> = {};
  for (const family of B34) {
    const want = ADMITTED[family.id];
    assert.deepEqual(family.domain, want.box, `${family.id}: search box`);
    const counts = want.forms.map(() => 0);
    for (const p of tuples(want.box)) {
      const expected = want.forms[p[0]](p);
      assert.equal(family.reject(p) === null, expected, `${family.id} ${p}: ${expected ? "no longer admitted (the domain shrank)" : "newly admitted"}`);
      if (expected) counts[p[0]]++;
    }
    // outside the box nothing is a question
    for (const p of tuples(want.box.map(([lo, hi]) => [lo - 1, hi + 1] as [number, number])))
      if (p.some((v, i) => v < want.box[i][0] || v > want.box[i][1])) assert.notEqual(family.reject(p), null, `${family.id} ${p}: outside the box`);
    assert.deepEqual(counts, want.counts, `${family.id}: tuples per form`);
    perFamily[family.id] = counts.reduce((x, y) => x + y, 0);
  }
  assert.deepEqual(perFamily, FAMILY_TOTALS);
  assert.equal(Object.values(perFamily).reduce((x, y) => x + y, 0), ALL_TUPLES);
});
const FAMILY_TOTALS: Record<string, number> = { cnbas: 135, cntri: 681, cnquad: 5559, cnbis: 96, cnroot: 135, cnscl: 188 };
const ALL_TUPLES = 6794;

// ---------------------------------------------------------------- negative controls
//
// Each control takes a real published drawing, changes it into one that is wrong but still a well-formed diagram (the
// diagram engine accepts it), and shows that the measuring check for that form refuses it, by the assertion named in
// `refusedBy`. "confirmed" controls rebuild a defect this pull request corrected, as the old drawing had it;
// "plausible" controls are mistakes a drawing could make while still looking like a construction.

type Draft = { parts: DiagramPart[]; says: string; prompt: string };
const round2 = (n: number) => Math.round(n * 100) / 100;
const lerp = (a: Pt, b: Pt, t: number): Pt => [round2(a[0] + (b[0] - a[0]) * t), round2(a[1] + (b[1] - a[1]) * t)];
const dot = (d: Draft, name: string) => d.parts.find((x): x is Dot => x.p === "point" && x.label === name)!;
const at = (d: Draft, name: string): Pt => [...dot(d, name).at] as Pt;
const strokes = (d: Draft) => d.parts.filter((x): x is Seg => x.p === "segment");
const curves = (d: Draft) => d.parts.filter((x): x is Arc => x.p === "arc");
/** Redraw an arc, from the same centre and with the same sweep, so that it passes through X. */
function through(arc: Arc, X: Pt) {
  const half = (arc.to - arc.from) / 2, mid = bearing(arc.at, X);
  arc.r = round2(distance(arc.at, X)); arc.from = mid - half; arc.to = mid + half;
}
/** Move a corner: every point and stroke end at `from` goes to `to`; arcs drawn through it are redrawn through `to`. */
function move(d: Draft, from: Pt, to: Pt, arcsToo = true) {
  for (const x of d.parts) {
    if (x.p === "point" && same(x.at, from)) x.at = to;
    else if (x.p === "segment") { if (same(x.from, from)) x.from = to; if (same(x.to, from)) x.to = to; }
    else if (x.p === "arc" && arcsToo && !same(x.at, from) && arcHits(x, from, 0.3)) through(x, to);
  }
}
const drop = (d: Draft, gone: (x: DiagramPart) => boolean) => { d.parts = d.parts.filter(x => !gone(x)); };

type Control = { name: string; origin: "confirmed" | "plausible"; family: string; tuple: number[]; refusedBy: string; change: (d: Draft) => void };
const CONTROLS: Control[] = [
  // ---- defects this pull request corrected, rebuilt as the old drawings had them
  { name: "the bisector stops before the crossing arcs", origin: "confirmed", family: "cnbas", tuple: [3, 0, 0], refusedBy: "cnbas3:bisector-reaches-crossing", change: d => {
    const O = at(d, "O"), line = strokes(d).find(s => s.dashed && s.accent)!, unit = curves(d).find(x => same(x.at, O))!.r / 3;
    line.to = lerp(O, line.to, 5.2 * unit / distance(O, line.to));
  } },
  { name: "the accented arc has the longer given side as its radius, not the longest possible third side", origin: "confirmed", family: "cntri", tuple: [2, 6, 4, 0], refusedBy: "cntri2:accent-radius-is-longest-third-side", change: d => {
    const [plain, asked] = [curves(d).find(x => !x.accent)!, curves(d).find(x => x.accent)!], unit = distance(plain.at, asked.at) / 6;
    plain.from = 10; plain.to = 150;
    const X = crossings(plain.at, plain.r, asked.at, 6 * unit).sort((x, y) => x[1] - y[1])[0];
    through(asked, X);
  } },
  { name: "the finished triangle is described as still being constructed", origin: "confirmed", family: "cntri", tuple: [0, 6, 5, 4], refusedBy: "cntri01:says-finished-reference", change: d => { d.says = d.says.replace("Completed construction for reference", "Triangle ABC being constructed"); } },
  { name: "S is put at a fixed fallback corner, so the fourth angle is not the one asked for", origin: "confirmed", family: "cnquad", tuple: [4, 20, 20, 20], refusedBy: "cnquad4:fourth-angle", change: d => {
    const P = at(d, "P"), Q = at(d, "Q"), unit = distance(P, Q) / 5;
    move(d, at(d, "S"), [round2(P[0] + unit), round2(P[1] - 3 * unit)]);
  } },
  { name: "three bisections drawn as one ray", origin: "confirmed", family: "cnbis", tuple: [1, 1, 3], refusedBy: "cnbis1:one-ray-per-bisection", change: d => {
    const made = strokes(d).filter(s => s.dashed);
    drop(d, x => made.slice(1).includes(x as Seg));
    made[0].accent = true;
  } },
  { name: "the circumcentre is shown without the perpendicular bisectors that find it", origin: "confirmed", family: "cnbis", tuple: [4, 0, 0], refusedBy: "cnbis4:perpendicular-bisectors-drawn", change: d => drop(d, x => x.p === "segment" && !!x.dashed) },
  { name: "the question says the steps are marked but the ray is empty", origin: "confirmed", family: "cnscl", tuple: [2, 0, 3, 5], refusedBy: "cnscl:steps-marked", change: d => drop(d, x => x.p === "arc" || (x.p === "point" && /^B./.test(x.label ?? ""))) },
  { name: "the question says B₃ is joined to C but no join is drawn", origin: "confirmed", family: "cnscl", tuple: [3, 0, 5, 3], refusedBy: "cnscl:join-from-Bn-to-C", change: d => drop(d, x => x.p === "segment" && !!x.dashed) },
  { name: "an enlargement whose question says the parallel meets BC, not BC extended", origin: "confirmed", family: "cnscl", tuple: [3, 0, 5, 3], refusedBy: "cnscl3:prompt-names-the-extension", change: d => { d.prompt = d.prompt.replace("BC extended beyond C", "BC"); } },
  { name: "an enlargement without BA extended to A′", origin: "confirmed", family: "cnscl", tuple: [0, 6, 3, 2], refusedBy: "cnscl0:BA-drawn-as-far-as-A′", change: d => { const A = at(d, "A"), A2 = at(d, "A′"); drop(d, x => x.p === "segment" && same(x.from, A) && same(x.to, A2)); } },
  { name: "an enlargement described as meeting BC itself", origin: "confirmed", family: "cnscl", tuple: [0, 6, 3, 2], refusedBy: "cnscl0:says-names-the-extension", change: d => { d.says = d.says.replace("BC extended beyond C, with BA extended beyond A to A′", "BC"); } },
  { name: "the question asks how many points, not the fewest", origin: "confirmed", family: "cnscl", tuple: [1, 0, 3, 2], refusedBy: "cnscl1:asks-for-the-fewest", change: d => { d.prompt = d.prompt.replace("What is the fewest number of points you need to mark?", "How many points do you need to mark?"); } },
  { name: "the equal steps are drawn without their names", origin: "confirmed", family: "cnscl", tuple: [0, 6, 2, 3], refusedBy: "cnscl:marks-labelled", change: d => { for (const x of d.parts) if (x.p === "point" && /^B./.test(x.label ?? "")) delete x.label; } },

  // ---- mistakes a well-formed drawing could make
  { name: "M a third of the way along AB", origin: "plausible", family: "cnbas", tuple: [0, 8, 0], refusedBy: "cnbas0:M-midpoint", change: d => { dot(d, "M").at = lerp(at(d, "A"), at(d, "B"), 1 / 3); } },
  { name: "the arcs from B drawn with a smaller opening than those from A", origin: "plausible", family: "cnbas", tuple: [0, 8, 0], refusedBy: "cnbas0:equal-radii", change: d => { const B = at(d, "B"); for (const x of curves(d)) if (same(x.at, B)) x.r = round2(x.r * 0.9); } },
  { name: "going on from Q drawn as going back", origin: "plausible", family: "cnbas", tuple: [1, 7, 3], refusedBy: "cnbas12:R-direction", change: d => { const P = at(d, "P"), Q = at(d, "Q"); move(d, at(d, "R"), lerp(P, Q, 4 / 7)); } },
  { name: "going back from Q drawn as going on", origin: "plausible", family: "cnbas", tuple: [2, 7, 3], refusedBy: "cnbas12:R-direction", change: d => { const P = at(d, "P"), Q = at(d, "Q"); move(d, at(d, "R"), lerp(P, Q, 8 / 7)); } },
  { name: "the first arc opened to the second length", origin: "plausible", family: "cnbas", tuple: [1, 7, 3], refusedBy: "cnbas12:arc-P-through-Q", change: d => { const P = at(d, "P"); through(curves(d).find(x => same(x.at, P))!, lerp(P, at(d, "Q"), 3 / 7)); } },
  { name: "the bisector of 120° drawn at 40°", origin: "plausible", family: "cnbas", tuple: [3, 2, 0], refusedBy: "cnbas3:bisector-halves", change: d => { const O = at(d, "O"), line = strokes(d).find(s => s.dashed && s.accent)!; line.to = polar(O, distance(O, line.to) * 0.6, 40).map(round2) as Pt; } },
  { name: "AB a chord that misses the centre", origin: "plausible", family: "cnbas", tuple: [4, 5, 0], refusedBy: "cnbas4:AB-through-centre", change: d => { const O = at(d, "O"), B = at(d, "B"); move(d, B, polar(O, distance(O, B), 60).map(round2) as Pt); } },
  { name: "the triangle built with BC and CA exchanged", origin: "plausible", family: "cntri", tuple: [0, 6, 5, 4], refusedBy: "cntri01:side-BC", change: d => { const A = at(d, "A"), B = at(d, "B"), C = at(d, "C"); move(d, C, [round2(A[0] + B[0] - C[0]), C[1]]); } },
  { name: "the accent on the arc that was not asked about", origin: "plausible", family: "cntri", tuple: [1, 6, 5, 4], refusedBy: "cntri01:accent-on-asked-arc", change: d => { for (const x of curves(d)) x.accent = !x.accent; } },
  { name: "the rays drawn with the two given angles exchanged", origin: "plausible", family: "cntri", tuple: [3, 6, 4, 7], refusedBy: "cntri3:angle-at-A", change: d => { const A = at(d, "A"), B = at(d, "B"), C = at(d, "C"); move(d, C, [round2(A[0] + B[0] - C[0]), C[1]], false); } },
  { name: "the hypotenuse laid along the arm as if it were the other side", origin: "plausible", family: "cntri", tuple: [4, 0, 0, 0], refusedBy: "cntri4:other-side", change: d => { const Q = at(d, "Q"), R = at(d, "R"); move(d, R, lerp(Q, R, 5 / 4)); } },
  { name: "D placed so that CD is shorter than AB (a trapezium)", origin: "plausible", family: "cnquad", tuple: [0, 6, 4, 12], refusedBy: "cnquad01:parallelogram", change: d => { move(d, at(d, "D"), lerp(at(d, "C"), at(d, "D"), 0.6)); } },
  { name: "the perimeter figure drawn as a trapezium", origin: "plausible", family: "cnquad", tuple: [1, 6, 4, 0], refusedBy: "cnquad01:parallelogram", change: d => { move(d, at(d, "D"), lerp(at(d, "C"), at(d, "D"), 0.6)); } },
  { name: "a kite: BD is not cut in half by AC", origin: "plausible", family: "cnquad", tuple: [2, 0, 0, 0], refusedBy: "cnquad2:diagonals-bisect", change: d => { move(d, at(d, "B"), lerp(at(d, "B"), at(d, "D"), 0.2)); } },
  { name: "the arc cuts the arm at the wrong height (a square, not the rectangle asked for)", origin: "plausible", family: "cnquad", tuple: [3, 0, 0, 0], refusedBy: "cnquad3:BC", change: d => { const B = at(d, "B"), C = at(d, "C"); move(d, C, lerp(B, C, 3 / 4)); } },
  { name: "PS drawn too short, so the angles at R and S are not the ones stated", origin: "plausible", family: "cnquad", tuple: [4, 20, 20, 20], refusedBy: "cnquad4:given-angles", change: d => { move(d, at(d, "S"), lerp(at(d, "P"), at(d, "S"), 0.7)); } },
  { name: "the bisector between 60° and 90° drawn at half of 90°", origin: "plausible", family: "cnbis", tuple: [0, 3, 4], refusedBy: "cnbis0:bisector-direction", change: d => { const O = at(d, "O"), line = strokes(d).find(s => s.dashed && s.accent)!; line.to = polar(O, distance(O, line.to) * 0.6, 45).map(round2) as Pt; } },
  { name: "the second bisection of 90° drawn at 30°", origin: "plausible", family: "cnbis", tuple: [1, 1, 2], refusedBy: "cnbis1:successive-halving", change: d => { const O = at(d, "O"), line = strokes(d).find(s => s.dashed && s.accent)!; line.to = polar(O, distance(O, line.to), 30).map(round2) as Pt; } },
  { name: "P off the perpendicular bisector", origin: "plausible", family: "cnbis", tuple: [2, 0, 0], refusedBy: "cnbis2:P-equidistant", change: d => { const P = at(d, "P"); move(d, P, [round2(P[0] + 0.15 * distance(at(d, "A"), at(d, "B"))), P[1]]); } },
  { name: "OC at two thirds of the angle", origin: "plausible", family: "cnbis", tuple: [3, 60, 0], refusedBy: "cnbis3:OC-bisects", change: d => { const O = at(d, "O"), C = at(d, "C"); move(d, C, polar(O, distance(O, C), 40).map(round2) as Pt); } },
  { name: "D not on AO extended", origin: "plausible", family: "cnbis", tuple: [3, 60, 0], refusedBy: "cnbis3:D-on-AO-extended", change: d => { const O = at(d, "O"), D = at(d, "D"); dot(d, "D").at = polar(O, distance(O, D), 160).map(round2) as Pt; } },
  { name: "O at the centroid, with a circle through B only", origin: "plausible", family: "cnbis", tuple: [4, 0, 0], refusedBy: "cnbis4:O-equidistant", change: d => {
    const A = at(d, "A"), B = at(d, "B"), C = at(d, "C"), G: Pt = [round2((A[0] + B[0] + C[0]) / 3), round2((A[1] + B[1] + C[1]) / 3)];
    dot(d, "O").at = G;
    for (const x of d.parts) if (x.p === "circle") { x.at = G; x.r = round2(distance(G, B)); }
  } },
  { name: "the arc swung from A with radius AB, so P is at a + b", origin: "plausible", family: "cnroot", tuple: [0, 2, 1], refusedBy: "cnroot01:arc-centred-at-O", change: d => {
    const O = at(d, "O"), A = at(d, "A"), B = at(d, "B"), arc = curves(d).find(x => x.accent)!;
    arc.at = A; arc.r = round2(distance(A, B)); arc.from = 0; arc.to = 90;
    move(d, at(d, "P"), [round2(A[0] + distance(A, B)), O[1]], false);
  } },
  { name: "P put on the nearest whole number", origin: "plausible", family: "cnroot", tuple: [0, 2, 1], refusedBy: "cnroot01:P-on-arc", change: d => { dot(d, "P").at = at(d, "A"); dot(d, "A").at = at(d, "A"); } },
  { name: "the perpendicular drawn one unit too short", origin: "plausible", family: "cnroot", tuple: [1, 2, 3], refusedBy: "cnroot01:AB-length", change: d => { const A = at(d, "A"), B = at(d, "B"); move(d, B, lerp(A, B, 2 / 3)); } },
  { name: "the semicircle centred on the middle of AB, not of AC", origin: "plausible", family: "cnroot", tuple: [2, 5, 0], refusedBy: "cnroot23:O-middle-of-AC", change: d => {
    const A = at(d, "A"), B = at(d, "B"), O = at(d, "O"), mid = midpoint(A, B).map(round2) as Pt;
    for (const x of curves(d)) if (same(x.at, O)) { x.at = mid; x.r = round2(distance(mid, A)); }
    dot(d, "O").at = mid;
    move(d, at(d, "D"), [B[0], round2(B[1] - 0.2 * distance(A, B))], false);
  } },
  { name: "D at the top of the semicircle, so BD is not perpendicular at B", origin: "plausible", family: "cnroot", tuple: [3, 5, 0], refusedBy: "cnroot23:BD-perpendicular-at-B", change: d => { const O = at(d, "O"); move(d, at(d, "D"), [O[0], round2(O[1] - distance(O, at(d, "A")))], false); } },
  { name: "the newest unit side not at a right angle to the last line", origin: "plausible", family: "cnroot", tuple: [4, 5, 0], refusedBy: "cnroot4:right-angle-at-each-step", change: d => {
    const last = strokes(d).find(s => s.accent)!, tip = [...last.to] as Pt, side = strokes(d).find(s => same(s.to, tip) && !s.accent)!;
    move(d, tip, polar(side.from, distance(side.from, tip), bearing(side.from, tip) + 25).map(round2) as Pt);
  } },
  { name: "one triangle too few: the marked line is the given one, not the next", origin: "plausible", family: "cnroot", tuple: [4, 5, 0], refusedBy: "cnroot4:line-count", change: d => {
    const all = strokes(d), n = all.length;
    drop(d, x => x === all[n - 1] || x === all[n - 2]);
    all[n - 3].dashed = true; all[n - 3].accent = true;
  } },
  { name: "join and parallel exchanged: an enlargement drawn as a reduction", origin: "plausible", family: "cnscl", tuple: [0, 6, 3, 2], refusedBy: "cnscl0:C′-on-the-correct-side-of-C", change: d => {
    const B = at(d, "B"), C = at(d, "C"), A = at(d, "A"), b2 = at(d, "B₂"), b3 = at(d, "B₃"), oldC = at(d, "C′"), oldA = at(d, "A′");
    const C2 = lerp(B, C, 2 / 3), A2 = lerp(B, A, 2 / 3);
    for (const s of strokes(d)) {
      if (same(s.from, b2) && same(s.to, C)) s.from = b3;
      else if (same(s.from, b3) && same(s.to, oldC)) { s.from = b2; s.to = C2; }
    }
    drop(d, x => x.p === "segment" && same(x.from, A) && same(x.to, oldA));
    move(d, oldC, C2, false); move(d, oldA, A2, false);
  } },
  { name: "A′C′ not parallel to AC", origin: "plausible", family: "cnscl", tuple: [0, 6, 2, 3], refusedBy: "cnscl0:A′C′-parallel-to-AC", change: d => { move(d, at(d, "A′"), lerp(at(d, "B"), at(d, "A"), 0.45), false); } },
  { name: "the steps along the ray are not equal", origin: "plausible", family: "cnscl", tuple: [2, 0, 3, 5], refusedBy: "cnscl:equal-steps-on-the-ray", change: d => { dot(d, "B₃").at = lerp(at(d, "B₃"), at(d, "B₄"), 0.3); } },
  { name: "the picture already shows the marks the question asks the learner to count", origin: "plausible", family: "cnscl", tuple: [1, 0, 3, 5], refusedBy: "cnscl1:no-marks-yet", change: d => { const B = at(d, "B"), X = at(d, "X"); for (let i = 1; i <= 5; i++) d.parts.push({ p: "point", at: lerp(B, X, i / 6), label: "B" + SUB[i], side: "s" }); } },
  { name: "the picture already shows the parallel the question asks for", origin: "plausible", family: "cnscl", tuple: [3, 0, 3, 5], refusedBy: "cnscl3:no-parallel-yet", change: d => { d.parts.push({ p: "segment", from: at(d, "B₃"), to: lerp(at(d, "B"), at(d, "C"), 3 / 5), dashed: true, accent: true }); } },
];

test("negative controls: wrong but well-formed drawings are refused by the intended measurement", t => {
  const covered = new Set<string>();
  for (const c of CONTROLS) {
    const { fig, prompt, key } = published(c.family, c.tuple);
    assert.equal(familyOf(c.family).reject(c.tuple), null, `${c.name}: its tuple is a question`);
    assert.deepEqual(verify(c.family, c.tuple, fig, prompt, key), [], `${c.name}: the published drawing passes before it is changed`);
    const d: Draft = { parts: structuredClone(fig.parts), says: fig.says, prompt };
    c.change(d);
    assert.notDeepEqual({ parts: d.parts, says: d.says, prompt: d.prompt }, { parts: fig.parts, says: fig.says, prompt }, `${c.name}: the control changes the drawing`);
    // still a diagram the engine draws: the refusal below is about the mathematics, not the format
    assert.deepEqual(diagramProblems({ ...fig, parts: d.parts, says: d.says } as never), [], `${c.name}: well-formed`);
    const refused = verify(c.family, c.tuple, { ...fig, parts: d.parts, says: d.says }, d.prompt, key);
    assert.ok(refused.includes(c.refusedBy), `${c.name}: expected ${c.refusedBy}, got [${refused.join(", ")}]`);
    covered.add(`${c.family}:${c.tuple[0]}`);
    t.diagnostic(`${c.origin} | ${c.family} form ${c.tuple[0]} (${c.tuple.join(",")}) | ${c.name} | refused by ${c.refusedBy}${refused.length > 1 ? ` (also ${refused.filter(x => x !== c.refusedBy).join(", ")})` : ""}`);
  }
  const all = Object.entries(FORMS).flatMap(([id, list]) => list.map((_, f) => `${id}:${f}`));
  assert.deepEqual(all.filter(x => !covered.has(x)), [], "every form has at least one negative control");
  assert.ok(CONTROLS.filter(c => c.origin === "confirmed").length >= 10 && new Set(CONTROLS.map(c => c.name)).size === CONTROLS.length);
});

// ---------------------------------------------------------------- what these questions do and do not assess

import { DRAWN_ANSWERS_ACCEPTED, withheldDrawings } from "../../../packages/learning/src/written";

test("written checks and practical construction stay separate", () => {
  const read = (file: string) => JSON.parse(readFileSync(new URL(`../../../content/learning/${file}`, import.meta.url), "utf8"));
  const tasks: { id: string; competency: string; answer?: string }[] = read("written.v1.json").tasks;
  const chapters: { competency: string; chapter: { text: string[] }[] }[] = read("written-modules.v1.json").modules;
  const NOTE = "These questions check measurements or construction steps. Draw the construction on paper and ask your teacher to check the arcs, lines and points.";
  for (const family of B34) {
    // the automatic question is answered with a number: a measurement, a count or the name of a step
    assert.ok(family.type === "integer" || family.type === "fraction", `${family.id}: marks a number`);
    for (const p of tuples(family.domain as [number, number][])) if (!family.reject(p)) assert.equal(typeof family.solve(p).answer, "number", `${family.id} ${p}`);
    // … and says so: making the drawing is a separate, written task
    assert.match(family.limits ?? "", /drawing .* is a written task\.$/, `${family.id}: limits`);
    const drawn = tasks.filter(x => x.competency === family.competency && x.answer === "drawing");
    assert.ok(drawn.length >= 1, `${family.id}: the skill has its own drawn task, marked by a person`);
    // a drawing cannot be handed in by keyboard, so no automatic answer here is ever recorded as a drawn construction
    assert.equal(DRAWN_ANSWERS_ACCEPTED, false);
    assert.deepEqual([...(withheldDrawings.get(family.competency) ?? [])].sort(), drawn.map(x => x.id).sort(), `${family.id}: drawn tasks withheld`);
    const chapter = chapters.find(x => x.competency === family.competency);
    assert.ok(chapter?.chapter.some(screen => screen.text.includes(NOTE)), `${family.id}: the chapter tells the learner what the questions check`);
  }
});

test("cnscl: the join step gives the right reason", () => {
  const scl = familyOf("cnscl");
  for (const p of tuples(scl.domain as [number, number][])) {
    if (scl.reject(p) || p[0] !== 2) continue;
    const join = scl.solve(p).steps.find(x => x.id === "join")!;
    const why = (scl.stepWhy!(join) ?? []).join(" ");
    // BₙC meets BC only at C: the join gives the parallel's direction; it does not cut BC into shares (Codex, 2026-12-10)
    assert.match(why, /direction of the parallel/, `${p}`);
    assert.doesNotMatch(why, /cuts BC/, `${p}`);
  }
});
