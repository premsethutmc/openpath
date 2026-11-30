## Findings and limits (written by hand, 30 Nov 2026)

This part is written by hand and included in the generated report. Everything after it is generated.

### What changed from version 1

| # | Correction asked for | What was done |
| --: | --- | --- |
| 1 | audit-error, unsupported, insufficient-coverage | Three classifications a family gets instead of a verdict. A sampler that throws, zero samples, a form that will not build, unsampled solution shapes and calculations seen only once can no longer be "no arithmetic". |
| 2 | Per-family, per-operation ratchet | `hidden-arithmetic-baseline.v2.json` records every hidden and every exposed calculation of every family, and how far recovery follows each exposed one. The test fails on one more hidden calculation, one more form affected, one lost step, or one calculation followed less far, in any family. |
| 3 | No suppression by `needs` | Removed. Declared needs are compared with the calculations found and both directions are reported. |
| 4 | Signs and provenance | Every number keeps its sign, its source and its role (identifier, index, count, fraction, quantity, result). A minus written between two terms is the operation, never a sign. |
| 5 | No 50% threshold | A calculation is accepted when verified, however rare. The rate is kept as a priority only. |
| 6 | Branches, forms, figures | Every solution shape of a family is sampled (the rarest ones first when there are too many), with the operation keys inside each shape; typed, word and multiple-choice forms are built; table figures are read with their column meanings. |
| 7 | Effective placement | Reported apart from the class the competency is introduced in. 100 families differ; `apcode` and `aqsym` are introduced in Class 10 and placed in Class 12, and stay there (tested). |
| 8 | Exposed, tagged, assessable, recoverable | Four levels, measured for every exposed calculation by running the production functions. |
| 9 | The pipeline as one chain | `arithmetic-pipeline.ts`: the step's tag or `uses`, `questionSupports`, `opKey`, the step check's own candidate list and its selection, each read from the function that does it. |
| 10 | Multi-digit, fractions, decimals; the two-key cut | Production change, see below. |

### What changed in the app (item 10)

- A step that multiplies by a multi-digit number, divides by long division, adds or subtracts with a carry or borrow (both numbers two digits, or one three), or works with a decimal or a fraction now records that arithmetic skill, as signed steps already did. Only when that skill is taught in an earlier class than the question's own skill. A single times-table fact inside another skill's step is still not escalated (unchanged, by the earlier decision that a plain fact is far more often right than the cause).
- Those skills have exact-operation keys: multiplying by a one-digit number or by two digits and more; dividing by a one-digit or a longer divisor; a carry; a borrow; decimal add, subtract, multiply, divide; fraction add, subtract, multiply, divide.
- The step check looked at only the first two operation keys of a support, in step order. 4,814 questions in 49 families have more than two. It now looks at four.
- Question ids, prompts, answers and options are unchanged. Steps gain a `uses` field; nothing else in a question moves.

### False positives and false negatives

- **Version 1 false positives.** 77 of the 221 families it listed are not confirmed. Twelve are now clean (exposed or no-arithmetic), among them `abcupord` (it divided 10 cups by 5 cups and called the result container 2). The other 65 are unknown, not cleared.
- **Version 1 false negatives.** 256 families with a verified hidden calculation were not on its list: calculations in rare branches, sums that regroup, decimals and fractions (it only looked for products, quotients and signed sums).
- **Version 2 precision.** I read 40 findings drawn at random. 37 were right. Two kinds of mistake were then fixed (a counted value treated as calculated; the top or bottom of a given fraction treated as new). One kind remains and cannot be removed by this method: an identity that holds in every question but is not the calculation the learner performs (`apgms`: reported 320 ÷ 4 = 80 where the step works 20 × 4 = 80). In such a step arithmetic is hidden either way; the numbers named can be wrong. Expect about 1 finding in 20 to 40 to be of this kind.
- **Version 2 false negatives, known.** (a) A step that names arithmetic and writes its result as text ("row 1 of A" × "columns of B", `apcode` decode and encode) is *unsupported*, not hidden: the audit knows arithmetic happens and cannot list the operations. (b) A result made by two operations whose numbers come from different steps is not derived. (c) A number that follows a minus between two terms is never evidence of signed arithmetic. (d) A shape with a single candidate cannot verify anything.
- **Unknown.** 295 families unsupported and 69 with insufficient coverage: a third of the bank has no verdict. They are listed below with the reason.

### What the pipeline check found

- 343 exposed times-table facts are filed under the question's own skill and stop there (by design, see above).
- 84 positive sums and differences that regroup are filed under another arithmetic skill, usually integer addition (`disc`: 144 − 8 = 136 is filed as integer addition), so they are checked as a sign case they are not.
- **Missing diagnostic questions.** Fraction multiply and divide (40 calculations), fraction add (5), decimal add and subtract (19) and decimal multiply (19) are now tagged, but no question of those skills shows that one operation as a step, so nothing can be asked on its own. This is the largest gap left for Class 10 (grouped statistics class marks, ogive quartiles, combined solids).
- `cdist` (distance between two points): the step `up` states (−1) − 3 = 4. The value is the size, not the result. Reported, not changed.

### What the end-to-end recoveries showed

Four scripted learners, each with one slip, driven through the shipped engine (`arithmetic-recovery.test.ts`).

| Problem | Slip | Before | After |
| --- | --- | --- | --- |
| Matrix product (Class 10) | drops the minus in a product with one negative factor | found, taught integer multiplication, returned, solved after help | the same |
| Discriminant | subtracts a negative as a positive | found, taught integer addition, returned, solved after help | the same |
| Grouped mean, Σfd, learner already "shown" on integer addition | adds a negative and a positive wrongly | third sign case never asked; taught the grouped mean instead; 38 steps; ended with a teacher | third sign case asked and wrong twice; taught integer addition; returned; solved after help |
| Midpoint with a half | drops the half when halving an odd number | decimals were not linked to the question at all | decimal division asked on its own, wrong twice; taught decimal multiplication and division; returned; solved after help |
| Combined solid, 539/6 + 385/6 | adds tops and bottoms | not reachable | not reachable: the addition is one text step. Asserted as a gap so it is not mistaken for covered. |

One weakness was seen in every long run of this work: after the lesson had been given and checked, recovery did not go straight back to the problem. It first checked every other skill the problem touches (8 more questions in the grouped-mean run, 19 in the midpoint run). Fixed since by return-after-repair@1 (`packages/learning/src/intervention.ts`): once the skill that got the lesson has come out right on the learner's own, the problem comes back at once, and the other skills are looked at only if it is still wrong. Both runs now have no question on another skill between the lesson and the return, and the tests assert that.

### Not changed, on purpose

- Version 1 (`hidden-arithmetic.ts`, its baseline and its report) is untouched and still passes. It can be retired once version 2 is accepted.
- No question family was edited. Every hidden calculation in the work list is still hidden.
- Four `packages/learning` tests fail on `main` before this change and still fail (two in `question-supports.test.ts`, the ratchets in `teaching-contract.test.ts` and `teaching-stage2.test.ts`). They are not part of this work.
