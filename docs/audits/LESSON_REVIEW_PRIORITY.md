# Class 10 lesson review priority

## Proof on the unchanged rehearsal

Base: `a968f1e989d743f77421a2affca53aa68ec271f4`. The input is the unchanged
`content/owner/class10-rehearsal.v1.json` from that commit, not a new rehearsal.

- The previous generator placed only **5** of 1,199 eligible current revisions in its exposure tier.
- The corrected generator places **36** in the historical-demand tier, with the same 1,199 eligible revisions.
- The [baseline reconciliation](explanation-review-priority-baseline.v1.json) classifies all **33** obsolete keys:
  **31** have eligible replacements. `MATH.algebra.sets#venn` and
  `MATH.number.proportion#worked_steps` do not: their exact current revisions are already approved.
- The top historical rows are signed multiplication (112 cases, rank 766 → 1),
  fraction multiplication (70 cases, 581 → 2) and multi-digit multiplication (62 cases, 400 → 3).
  All three have zero exact-current observations in this saved rehearsal.

The ranking is for prioritizing review only. A counted case is a simulated learner, not an actual pupil.
A revision-episode exposure counts a revision once per episode of a case, per capture. The usage arrays
do not carry episode identities across revisions or captures, so the totals are not unique teaching episodes.
When two comparable captures are used, a matched question-and-slip case still counts as one learner per
explanation ID. Exact-current counts and exposure status use the selected capture, not historical demand.
Unregistered hashes, malformed references, retired explanation IDs and lesson pages are diagnostic only.

To reproduce the first proof from a checkout of this draft:

```sh
git show a968f1e989d743f77421a2affca53aa68ec271f4:content/owner/class10-rehearsal.v1.json > /tmp/openpath-review-original.json
cd frontend
node --import tsx ../packages/learning/scripts/explanation-attribution.ts queue \
  --rehearsal /tmp/openpath-review-original.json \
  --queue-out /tmp/openpath-review-original.md \
  --audit-out /tmp/openpath-review-original-audit.json
```

The matched replay is a separate step. It compares current main and this queue-only change on Class 10,
seed 2026, 14 problems per skill. It does not rewrite the owner’s existing learning-outcome scorecard.

### Registry-only recheck after #564

While the pinned comparison was running, main advanced to
`e51d3b01935c3701375bb1b3df9fbbaeb52973fc`. I ran the corrected queue against that registry in a
separate checkout with the same saved capture. It had **1,184** eligible rows, **35** in the historical
tier and **30 of 33** actionable obsolete keys. The additional exclusion is
`MATH.probability.sample-space#tree`: its replacement
`sha256:48f08bfd90a0cb3f846debaf7a09f787cc216bbb1d48d26d0e2d75f2e1bf75c4` was approved in #564.
This is an eligibility recheck, not a new recovery simulation and not a change to the original checkpoint.

The capture guard rejects a replay with one question ID replaced, even if its grade, seed and case
count are unchanged. The unchanged-capture artifacts regenerate byte for byte after this guard.

## Matched exact-revision replay

[Hosted rehearsal #85](https://github.com/premsethutmc/openpath/actions/runs/49127184314) ran both exact commits.

The [comparison](explanation-review-priority-rehearsal.v1.json) matches all 1,051 question/slip cases
on pinned base `a968f1e` and the queue-only draft `b1a96b6`. Every reported per-case field other than elapsed seconds
agrees, including the exact explanation sequences. There were no lost timely recoveries or new referrals
from the queue change. The pinned base and draft each return 692 timely,
with 216 referrals. This is simulation evidence only.

The original checked-in capture and the new replay have 550
different exact explanation sequences. That is a comparison of earlier and current code, not an effect
of this draft. The [usage captures](explanation-usage-captures.v1.json) preserve the canonical observations
from both. Running `queue` without flags regenerates the [refreshed reconciliation](explanation-review-priority.v1.json)
and [queue](../LESSON_REVIEW_QUEUE.md) from those captures and the checked-out registry/authorship report.
