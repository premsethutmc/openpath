# Keeping rehearsal evidence current

## Migration and frozen audit

The December 13 queue correction and its original 33-key audit remain intact. The version 1
capture and the December 13 matched comparison are unchanged. Version 2 was generated from the
JSON emitted in the two original hosted jobs, not reconstructed from lesson names.

| Evidence | Hosted run/job | Exact checkout | Raw report digest |
|---|---|---|---|
| Original 33-key audit capture | [48810941200 / 150073836584](https://github.com/premsethutmc/openpath/actions/runs/48810941200/job/150073836584) | `d2691b4dc1fc5e22ee03a7f26a0f3996e684e027` | `sha256:5d92ee1bd86e495222fb715adc58dfdceebaa911889eea4ebf3ac43a3bd253a9` |
| December 13 selected replay (candidate) | [49127184314 / 151121590877](https://github.com/premsethutmc/openpath/actions/runs/49127184314/job/151121590877) | `b1a96b62f7b616030de50f56b6a43f18e370b26d` | `sha256:6e7edc38921fdb44b803941c5474409ec6b925eadf79ed4d87c28f97df691be1` |

Both have **1,051** matched question-and-slip cases, TN Class 10, seed 2026, 14 per skill, and the
same cohort digest. Each reports **692 timely successes and 216 referrals**. The December 13 control
job and report comparison remain linked in [the matched audit](explanation-review-priority-rehearsal.v1.json).
That control run was not added as a third exposure capture.

I reran the original generator separately from the tree of audited head
`4f4482b3c73713490cec56ed4474c73430510316`. Its report matched the committed one byte for byte.
Then I compared the new CLI report field by field: **all 33 reconciliation rows** including complete hashes, reviewer
eligibility, excluded sessions, author commits and old/new ranks, **all 1,184 existing queue rows** on those same
fields, and the diagnostics agree exactly. The three excluded current revisions are already approved:
`MATH.algebra.sets#venn`, `MATH.number.proportion#worked_steps`, and
`MATH.probability.sample-space#tree`. The other **30** are actionable. The start-of-work main
`866a0f438470411ac8eb3f39774ae82f4e26ffa8` had the same tree as the audited head, so there was no
legitimate population difference to account for on this base.

### Main advanced while the draft was being checked

Main merged the separate lesson-rewrite PR #567 at `eb7e8d92044fef4f5f4fd103ad552eea7e8bdd3d`.
On that registry, keeping exactly the same captures puts **59 of 1,216** eligible revisions in the
historical tier: **35** seen at their current hash and **24** seen only at a predecessor hash.
The reconciliation now has **57** obsolete keys and **54** actionable replacements; the original 33
are still present. The three exclusions are the same. The old exact-hash-only ranks of the original
30 actionable rows move after the newly eligible lessons enter the queue; their corrected ranks,
hashes and reviewer fields remain the same. The new report retains every existing field of the
upstream queue and all of its reconciliation rows on this registry. This is a registry-only
comparison using pinned evidence, not a claim that the rewritten lessons were rehearsed.

The full [machine reconciliation](explanation-review-priority.v1.json) uses a version 2 schema at its
existing path. It keeps the selected counts (`currentLearners` / `currentEpisodes`) separate from
`historicalCurrentLearners` / `historicalCurrentEpisodes`. A row can be current observed, current
historical only, predecessor only, or unobserved. Each predecessor remains a full hash with its own counts.
Unknown hashes, retired explanations, malformed references and non-explanation pages stay diagnostic only.

## Reproducibility

See [the review guide](../LESSON_REVIEW_GUIDE.md#refreshing-rehearsal-usage) for ingestion.
Run `queue` twice without flags to reproduce the current output byte for byte. To inspect the exact
December 13 evidence cut without reading the mutable owner report, use this command with the same
registry, authorship and manifest (from `frontend/`):

```sh
node --import tsx ../packages/learning/scripts/explanation-attribution.ts queue \
  --pinned github-actions:premsethutmc/openpath:49127184314:151121590877 \
  --queue-out /tmp/openpath-dec13-queue.md --audit-out /tmp/openpath-dec13-audit.json
```

Pinned output intentionally says “explicitly pinned,” so its freshness label differs from normal generation.
Jobs from incompatible cohorts can be archived but cannot add to this ranking. A listed case is a simulated
question-and-slip case, not an actual pupil. Episodes retain repeated observations from different verified jobs;
no claim is made about deduplication of teaching episodes across revisions. The same raw report can be
produced by distinct hosted jobs; in that event the artifact does not, by itself, identify a unique execution.

## Recovery and verification

The change is confined to the queue script, its evidence helper, CLI tests, generated review documents and
the owner log. The recovery import graph, both rule and scorer implementations, lesson content, grader and
rehearsal's checked-in scorecard are unchanged. Existing repair-evidence invariants are tested separately.
This is a queue-only change, so no new matched learner run was required by CLAUDE.md. The pinned prior matched
comparison has zero lost timely successes and zero new referrals; it does not itself log durable repair markers.

The generator validates the supplied copy of the standard GitHub job log offline. It does not discover or attest
new runs by calling GitHub. An operator must ingest each new candidate job, and an unrecognized checked-in
report stops ordinary generation rather than silently reusing pinned evidence.
