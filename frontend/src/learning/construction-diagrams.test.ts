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
