/**
 * sequence-audit@2 (graph-audit 1.1.4): the remaining unclassified mandatory edges of graph 1.1.0 and the unclassified
 * expansion@1 relations, judged by the mathematics the learner must do. Recovery only: the mandatory graph is unchanged.
 */
import { expect, test } from "bun:test";
import { graph, relations, walkSupports } from "./graph.ts";
import audit from "../../../content/learning/graph-audit.v1.json";

const M = (s: string) => `MATH.${s}`;
const reach = (id: string, depth = 3) => walkSupports(M(id), depth).map((s) => s.id);
const typeOf = (target: string, from: string) => relations().get(M(target))?.find((r) => r.from === M(from))?.type;

test("the graph loads with the 1.1.4 audit", () => {
  expect(audit.version).toBe("1.1.4");
  expect(graph.version).toContain("audit@1.1.4");
  expect(relations().size).toBeGreaterThan(200);
});

test("sequence-order artefacts are no longer followed", () => {
  expect(reach("measurement.circle-area")).not.toContain(M("measurement.cube-volume"));
  expect(reach("number.real-numbers")).not.toContain(M("number.compound-interest"));
  expect(reach("algebra.polynomials")).not.toContain(M("algebra.inverse-proportion"));
  expect(reach("number.euclid-algorithm")).not.toContain(M("number.radicals"));
  expect(reach("trigonometry.radians")).not.toContain(M("trigonometry.heights-distances"));
  expect(reach("geometry.euclidean")).not.toContain(M("geometry.solid-views"));
  expect(reach("reasoning.logic", 1)).not.toContain(M("reasoning.model-selection"));
  expect(reach("probability.chance-language")).not.toContain(M("number.addition"));
});

test("reversed relations are disputed", () => {
  expect(typeOf("geometry.parallel-angles", "geometry.triangle-properties")).toBe("disputed");
  expect(typeOf("calculus.continuity", "calculus.derivatives")).toBe("disputed");
  expect(typeOf("probability.total-probability", "probability.bayes")).toBe("disputed");
  expect(typeOf("sets-relations.cartesian-product", "algebra.relations")).toBe("disputed");
  expect(typeOf("number.rounding", "reasoning.estimate-check")).toBe("disputed");
  expect(reach("calculus.continuity")).not.toContain(M("calculus.derivatives"));
});

test("adding within 20 is trivial under trigonometry and vectors, and not followed", () => {
  expect(typeOf("trigonometry.ratios", "number.addition")).toBe("trivial");
  expect(typeOf("vectors.algebra", "number.addition")).toBe("trivial");
  expect(graph.supportsOf(M("trigonometry.ratios"))).not.toContain(M("number.addition"));
});

test("a competency left without a followed relation gets the real support instead", () => {
  expect(graph.supportsOf(M("geometry.parallel-angles"))).toEqual([M("geometry.angle-pairs")]);
  expect(graph.supportsOf(M("calculus.continuity"))).toEqual([M("calculus.limits")]);
  expect(graph.supportsOf(M("geometry.quadrilaterals"))).toEqual([M("geometry.triangle-properties")]);
  expect(graph.supportsOf(M("measurement.circle-area")).sort()).toEqual([M("geometry.circles"), M("measurement.area-squares")]);
});

test("mathematically needed edges stay mandatory and the unaudited view is unchanged", () => {
  expect(typeOf("trigonometry.ratios", "geometry.similarity")).toBe("mandatory");
  expect(typeOf("algebra.determinants", "algebra.matrices")).toBe("mandatory");
  expect(graph.prerequisitesOf(M("geometry.parallel-angles"))).toContain(M("geometry.triangle-properties"));
  expect(walkSupports(M("calculus.continuity"), 1, { audit: false }).map((s) => s.id)).toContain(M("calculus.derivatives"));
});
