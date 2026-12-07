/**
 * compiler@1 over every board release, in its own file so CI can run it in parts (test-part@1) while the rest of
 * mathematics-completion.test.ts, which is not split, runs once and not once per shard.
 */
import { strict as assert } from "node:assert";
import test from "node:test";
import { boardReleases } from "../../../packages/learning/src/board-releases";
import { CRITERIA, checkCompetency, compileRelease } from "../../../packages/learning/src/compiler";
import { inPart, partLabel } from "../test-part";

// test-part@1: CI compiles the board releases in parts across parallel jobs (all of them when TEST_PART is unset)
test(`compiler@1: twelve criteria from the content itself; nothing is called validated without educator review${partLabel}`, () => {
  const mine = inPart(boardReleases);
  const rows = mine.flatMap(compileRelease);
  assert.ok(mine.length === boardReleases.length ? rows.length > 1000 : rows.length > 0 || mine.length === 0);
  assert.equal(rows.filter((r) => r.class === "validated").length, 0, "nothing is educator-approved in the repository");
  for (const r of rows.filter((x) => x.class === "awaiting")) for (const c of r.competencies) assert.ok(CRITERIA.slice(0, 11).every((k) => checkCompetency(c).met[k]), `${c} is complete`);
  // a competency with no content is never "awaiting"
  const empty = rows.find((r) => r.competencies.length && r.competencies.every((c) => !checkCompetency(c).met.strategy));
  if (empty) assert.notEqual(empty.class, "awaiting");
});
