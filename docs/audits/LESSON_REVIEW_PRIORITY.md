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
