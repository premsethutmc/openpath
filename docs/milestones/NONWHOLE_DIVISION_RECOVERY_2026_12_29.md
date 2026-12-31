# Non-whole division recovery — 29 December 2026

Base: main `529e5aa91255b0ee2ee3939e2a0687630dc66061`, exact tree `bdbe2aa1916373d2b2a3a63c4af4def1c13fa4d0`. The matched, completed #618 candidate rehearsal at `dc422da998e9d75f99d3b95923e3f4e2000b2e63` had exactly this tree (TN Class 10, seed 2026, 14 per skill, real child-facing settings, 1,051 pairs, recovery-outcome@2, eight-question budget). Report SHA-256 `565571ed53618a6f16b8509ec2e56974dfca918e769ca3b179920c128d654ccd`. 731 timely (all independently returned correct), 189 referrals, 162 runtime repair markers. The immutable final #618 evidence is the control, not the December 11 owner card.

## Read-only triage of all 37 halfOdd nonpasses

23 never found the gap, 11 no fitting lesson, 3 no fresh check. The independent worker's firing operands and actual displayed family steps were examined, not only tags. Several benchmark cases genuinely use different correct methods; changing the taught method to reproduce the simulator's calculation would be wrong.

| Observed route | Cases | Scope |
|---|---:|---|
| Ordered-pair equations (apcarteq) normalize a row by 2 in the worker; displayed elimination never requires that non-whole quotient | 2 | No artificial operation; control |
| Similar areas (amsarea) worker divides larger area by smaller; displayed method simplifies both areas by a common factor, then scales using whole ratios | 2 | No artificial operation; control |
| Geometric series aogpinf:13,1,3 displays 13/3 ÷ 13 = 1/3; probe was fraction multiplication with internal division | 1 | Exact rational division probe |
| Frustum amfrust:2,4,1,1,6 / 2,5,1,0,7 / 2,2,2,0,16 / 2,1,3,0,19: numerator exceeds WDIVF's admitted range, so probe fell through to fraction multiplication | 4 | Bounded valid non-whole proxy division |
| Cylinder aicylv:1,18,1: supplied diameter 7; conversion to r=3.5 was absent | 1 | Add actual conversion; no change for radius-given form |
| Combined-solid volume amcube:2,1,26,1,0 and 0,1,24,1,0; ammodel:3,4,0,19: exact fractional quotient was left as a number rather than exposed as division | 3 | Name the existing quotient with exact fraction display |
| ansecpt:4,1,0,0 / 7,2,1,3 / 9,8,1,0: two unreadable answers to same follow-up | 3 | Preserve bounded unreadable route; do not count unreadable as proof |
| asfam:1,-3,2,7,2,4: signed slope −1/2, worker truncates a positive division during alternate working | 1 | Needs separate signed/rational method analysis |
| anratio five, antwo four, anheight six: irrational/surd quotient evaluated numerically by the worker, not a simple finite decimal or rational division | 15 | Do not replace exact radicals by floored approximations or force unrelated fraction lesson |
| avdirv, amsph: gap found but lesson does not meet scorer's all-affected-quotients requirement | 2 | Retain scoring. Trace fit and cascaded errors separately |
| ammodel two, antable one: fitted lesson, terminating checks or other check mismatch | 3 | Retain two-check evidence and scorer; investigate check shapes separately |

Total 37. The candidate is intentionally a narrow first batch, not a claim that all 37 are production defects or that all will recover. No change to the worker, scoring, budgets, eligibility rules or approvals.

## Implementation and tests

- `step-first.ts`: when a positive division on an exact rational yields a non-terminating fraction, reuse a small exact whole-number representation if available; when the operands are outside the admitted probe range, choose a valid distinct probe on the same side of 1. Keep ordinary in-range choices unchanged and bound the search. The ordinary grading, syllabus, freshness and check gates still govern each question.
- `fam/b09.ts`: show radius = diameter ÷ 2 in diameter-given cylinder variants only, leaving answer and misconceptions unchanged.
- `fam/b13.ts`: opt in to exposing the remaining fraction division in combined-solid volume/model calculations; show exact rational rather than rounded decimal.
- Independent tests check admitted standalone divisions, the two valid alternative-method controls, radius-vs-diameter, and actual post-lesson checks/return. Existing family tests now expect the extra precise fraction step.
- Exploratory source-head traces: frustum 5411 → 5412 and GP 13 → 39/2, both return in four questions after the wrong answer; combined hollow cube 17488 → 104917/6 in six; ice-cream model 9650 → 28952/3 in four. Cylinder correctly returns independently in five after a fitting lesson plus two terminating division questions, but retains a scoring nonpass because the initial truncated radius causes a second non-terminating quotient in the worker. No claim of a timely pass or verified repair for that case.
- Final regenerated CI and all 1,051 pairwise results still pending. No approval, merge or deploy.

### Preliminary regression and correction
The 170-case pre-regeneration subset (all halfOdd and affected-family slips) initially gave 118 → 129 timely cases: 12 gains, one loss, 36 → 27 referrals, no new referrals. The one lost pass, amcube:0,1,24,1,0 topsBottoms, became late (8 → 9) because the new fraction-division probe preceded the existing fraction-add probe. The actual submitted answer 14363/7 is exactly (13824+539)/(1+6), rather than the correct 83483/6. The narrow ordering correction recognizes that exact final fraction-add prediction only from an independent typed wrong answer and prioritizes the addition probe ahead of the division probe. It does not teach on that prediction, change the limit, or modify evidence; correct/unrelated answers and a missing final operation do not match. The targeted regression test now restores the original eight-question pass, while the three new division paths retain their two fresh checks. All six focused tests passed; full final-head CI and matched rehearsal still required.
