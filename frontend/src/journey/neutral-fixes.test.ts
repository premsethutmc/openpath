/**
 * The 16 misconception-targeted explanations in served modules (none of their families declares contrast evidence): the correct teaching
 * is kept, the claim about what the learner did is reworded as a common mix-up (no screen says "… was added" / "what went wrong"), and
 * each is pending educator review with a new revision. None needed to be withheld: every one teaches correct mathematics once the claim
 * sentence is reworded.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contentHash, explanationRegistry } from "../../../packages/learning/src/explanation-review";
import { modules } from "../../../packages/learning/src/content";
import { recordedReview } from "./registry-fixtures";

const REVIEWED_TOPIC_LESSONS = ["metal_outside_cavity", "scale_base_and_height", "recover_length_scale", "label_legs_from_theta"];
const COUNT_UP = "MATH.measurement.money-change#worked_steps";
const SIXTEEN = ["fix_shaded_to_unshaded", "fix_count_only", "fix_middle_not_doubled", "fix_middle_sign", "fix_mean_for_median", "fix_one_middle", "fix_colours_equally_likely",
  "fix_assume_tens_read", "fix_assume_tens", "fix_added_both", "fix_added_both_taken", "fix_took_away_again", "fix_same_operation_add", "fix_same_operation_take", "fix_subtract_coefficient", "fix_add_for_multiply"];
/** the claim sentences these screens used to open with (what the learner was said to have done) */
const OLD_CLAIMS = ["The shaded squares were put over", "Only the shaded squares were counted", "The middle term was written as ab", "The mean was worked out",
  "Each colour was taken as", "Each line was taken as", "Both numbers you can see were added", "The number was taken away a second time",
  "The same operation was done again", "The number next to x was taken away", "The number was added instead of multiplied"];
/** two screens never made a claim (they state the mathematics only) and are unchanged apart from the title */
const NO_CLAIM = new Set(["fix_middle_sign", "fix_one_middle"]);

test("the 16 targeted explanations: correct teaching kept, no claim about the learner, registered for review", () => {
  const found = modules.flatMap((m) => m.strategies.filter((s) => s.addresses).map((s) => ({ m, s })));
  const countUp = found.filter(({ m, s }) => `${m.competency}#${s.id}` === COUNT_UP);
  assert.deepEqual(countUp.map(({ s }) => s.addresses), ["stopped-at-ten"]);
  const countCoins = found.filter(({ m, s }) => m.competency === "MATH.measurement.money-totals" && s.id === "spot_the_mistake");
  assert.deepEqual(countCoins.map(({ s }) => s.addresses), ["count-coins"]);
  const moneyLessons = [...countUp, ...countCoins];
  assert.deepEqual(found.filter(x => !moneyLessons.includes(x)).map(x => x.s.id).sort(), [...SIXTEEN, ...REVIEWED_TOPIC_LESSONS].sort(), "every targeted explanation is accounted for");
  for (const { m, s } of found.filter(x => moneyLessons.includes(x) || REVIEWED_TOPIC_LESSONS.includes(x.s.id))) {
    const entry = explanationRegistry().entries.find(e => e.competency === m.competency && e.strategy === s.id);
    const revision = entry?.revisions.find(r => r.contentHash === contentHash(m.competency, s));
    // registered; an approval of it is a genuine independent one (the reviewer did not write it)
    assert.ok(revision, s.id);
    if (revision.status === "approved") { assert.equal(revision.provenance.source, "independent-ai"); assert.notEqual(revision.reviewer, revision.authorship?.author); }
  }
  const reg = JSON.parse(readFileSync(new URL("../../../content/learning/explanation-review.v1.json", import.meta.url), "utf8")).entries as { competency: string; strategy: string; revisions: { status: string }[] }[];
  for (const { m, s } of found.filter(x => SIXTEEN.includes(x.s.id))) {
    for (const sc of s.screens.filter((x) => x.role === "misconception")) {
      assert.doesNotMatch(sc.title, /what went wrong/i, `${s.id}: ${sc.title}`);
      for (const line of sc.text) assert.ok(!OLD_CLAIMS.some((c) => line.includes(c)), `${s.id}: ${line}`);
      if (!NO_CLAIM.has(s.id)) assert.match(sc.text[0], /^A common mix-up is to /, s.id);
      assert.ok(sc.math?.some((l) => /^Not .*, but /.test(l)), `${s.id}: the right value is still worked out`);
    }
    assert.ok(s.screens.some((x) => x.role !== "misconception"), `${s.id}: the solved-correctly part is kept`);
    const r = reg.find((x) => x.competency === m.competency && x.strategy === s.id)!;
    recordedReview(m.competency, s.id); // the exact current revision is registered, whatever reviewers decided
    assert.ok(r.revisions.length >= 2, `${s.id}: reworded content is a new revision (the earlier one no longer applies)`);
  }
});
