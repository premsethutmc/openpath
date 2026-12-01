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
- **Missing diagnostic questions.** Fraction multiply and divide (40 calculations), fraction add (5), decimal add and subtract (19) and decimal multiply (19) are now tagged, but no question of those skills shows that one operation as a step, so nothing can be asked on its own. This is the largest gap left for Class 10 (grouped statistics class marks, ogive quartiles, combined solids). *Closed on 30 Nov 2026 by the change described in the last section below.*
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

### Fraction and decimal step checks (written-numbers@1, 30 Nov 2026)

The 83 calculations above that were tagged but could not be asked about are now recoverable (level 3): fraction multiply and divide 40, fraction add and subtract 5, decimal add and subtract 19, decimal multiply 19.

- **Cause.** The questions existed. `agdec` ("Work out 7.7 + 5.82."), `aidmul` ("5.7 × 1.4 = ?"), `faddu` ("1/5 + 3/8 = ?") and `fmulw` ("5 × 4/7 = ?") show no step for their own calculation: their method steps work in whole numbers or in text (the digits, then the decimal places; a common denominator, then the tops). Decimal division worked only because "120 ÷ 25 = ?" happens to be written in whole numbers, which the prompt reader understood.
- **Change.** A plain calculation written with decimals or fractions in a prompt is now read as a step of the question (`writtenStep` in `step-check.ts`, used by `questionSteps`), as whole-number prompts already were. A calculation written with fractions is marked as such, so 1/5 + 3/8 is fraction addition although 0.2 and 0.375 end as decimals; `specOf` has the same switch. Whole-number prompts are read exactly as before and are still asked first (a step 7 ÷ 2 is still checked with "120 ÷ 25 = ?").
- **One family edited: `fmulw`.** It gains one step, `over`: "20 pieces of size 1/7: 20 ÷ 7 = 20/7". The audit had this division as a *hidden* calculation of `fmulw` (`result`: 6 ÷ 4 = 1.5); it is now exposed and the family moves from partly-hidden to exposed. Prompts, answers, options and the other steps are unchanged. Re-certified.
- **Limits, said plainly.**
  - No question of "multiply fractions by whole numbers" reads "35 ÷ 12 = ?". A fraction quotient is checked with "5 × 4/7 = ?", whose last step is a division of that kind (20 ÷ 7). The same question carries the key for the product. A learner who slips on the product and not on the division is still counted wrong on the division key. A family that asks "35 ÷ 12 = ? (as a fraction)" would be the exact check; adding one needs new question ids and is not done here.
  - The fraction keys are coarse. `FR:multiply` covers a whole number times a fraction and a fraction times a fraction (3/8 × 2/7 in a probability tree); it is checked with a whole number times a fraction, the only kind this skill has. Fraction times fraction belongs to `fraction-product`, which a step cannot record yet. `FR:add` covers 5 + 35/12 and is checked with two unlike fractions.
  - `DP:multiply` and `DP:divide` include multiplying and dividing by 10, 100, 1000 (`aidp10`), which is a different procedure from 5.7 × 1.4.
  - A step still carries numbers. 6 ÷ 4 = 1.5 inside `fmulw` is, by its numbers, a decimal quotient filed under fractions: it stays at level 0 and gets no fraction key. Only a prompt can say its numbers are written as fractions.
- **End to end.** Rhombus, area 10.5 cm², one diagonal 3 cm (`gen:airhomb:3,7,1`), learner who drops the point in a product (2 × 10.5 = 210): before, nothing was asked about the product. After: "5.7 × 1.4 = ?" and "0.21 × 0.51 = ?" asked alone and wrong, one lesson on decimal multiplication and division, back to the rhombus, right and alone, solved after help.

### Class 10 round (exposed@3, 30 Nov 2026)

The first edit of question families from this work list. It supersedes "No question family was edited" above, the `cdist` line under the pipeline findings, and the last row of the recoveries table.

- **Done (13 families).** `disc` (b × b), `cdist` (the real differences; each square), `ahzk` (the multiplication and the sign reversal), `angstep` (class width and its half), `amcombv`, `amcombs` (every part, the slant height, the final sum), `amcube`, `ammodel` (the final sum or difference, a decimal part divided out), `amrecast` (the rod's length; partly), `auapis`, `auapln`, `auaps`, `ajzero`. Class 10 families with a verified hidden calculation: 52 → 40. Verified hidden calculations in them: 142 → 107. Ids, prompts, answers, options and bugs of every pool question are unchanged.
- **Combined solid, 539/6 + 385/6.** Now recoverable at the level of the skill: the sum is a step filed under fraction addition; a learner who adds tops and bottoms is asked a fraction addition alone (1/5 + 3/8), is wrong twice, is taught fraction addition, returns and solves the solid. Still missing: a question on the same operation (same denominators); the questions asked have unlike denominators.
- **A rule of the ratchet changed (unmasked@1).** "hidden" takes precedence over "cannot tell" when a family is classified, and the ratchet ranked "cannot tell" as worse than "hidden". So a family that lost every verified hidden calculation but still has steps the audit cannot read (`cdist`'s square root, the cancelling steps of `amcube`) counted as a regression. It no longer does when no verified hidden calculation is left; a new hidden operation, a new opaque step and a lost exposure are still regressions. Seven of the families above depend on this rule.
- **Blocked: `aqogive`.** The class-width step (100 − 80 = 20) is honest and was written, but adding it changes which questions the audit samples, and two operations that are still steps are no longer seen (lost-exposure). Reverted; it needs either an accepted baseline entry or a sampler that keeps every operation kind.
- **Left: `amrecast`** keeps four findings. A step whose input equals the answer is dropped so the help's cue cannot give the answer away (cue-guard), and the calculation it showed is then hidden again.
- **Not attempted, by kind.** Identities the audit reads as calculations (n ÷ n = 1 for a leading coefficient 1: `aldisk`, `aodkr`, `apmeq`, `alquad`, `alsump`). Two routes to one number in the same help (`auqcs`: exposing (4c − b²) ÷ 4 creates the identities of c − b²/4). Fraction and decimal families owned by other work. The rest of the list was not reached.

### Class 10, second round (exposed@4, 1 Dec 2026)

- **Done (27 families).** Signed: `almeth` (x = r ÷ k; both cross-multiplication divisions), `aodk` (the condition writes (−b)², b × b is its step; b² ÷ 4a before it is cut down; a prerequisite bug for the sign slip in b × b), `alsump` (a and b read from the series, a × a, b × b, 2a × b), `alquad` (the shoelace sum, one product, difference and running total at a time), `auqsplit` (each pair's common factor and divisions, each bracket set to 0; a prerequisite bug for the sign slip in the second pair), `alform` (2 × u, u × u − v, (−1) × sum). Multi-digit and decimal: `aqogive`, `amsimang`, `amtang`, `amtquad`, `ancomps`, `antable`, `angmode`, `auqwp`, `anidsimp`, `amctan`, `aqgst`, `angmean`, `amsim`, `amalt`, `ambpt`, `ambptc`, `amsarea`, `amrecast`. Fractions: `ancomp`, `anunion`, `ansecpt`. Also `ampyrv` (not on the list), whose one finding went with the guard change below. Ids, prompts, answers, options and the released pool are unchanged.
- **`aqogive` and the audit's sample (every-sig@1).** Inside a solution shape the audit takes one question per *set* of operation keys, and a times-table fact is part of the key (MT:3x4). A family with many steps has many sets, so the eight picks can miss the few questions where an operation that is still a step occurs (a division by a one-digit class frequency; 12 ÷ 2 in `alquad`). Adding a step then "lost" an exposure the family still has. Making the sample complete for everything at once was tried: it surfaces 64 findings in 35 families that the sample never reached (real hidden calculations, not caused by this change), so it cannot go in without a decision. The change made: a question with an exposed operation the picks miss is added as a *census* question. It adds that exposed operation and nothing else (no hidden calculation, opaque step, law, coverage or placement), so no family's findings change because it was censused; the test in `arithmetic-audit.test.ts` shows both. `aqogive`'s class-width step is back, and the two operations reported lost in #424 are still seen.
- **The cue guard (cue-guard@2).** A step whose input is the answer was left out of B13 families so its cue ("multiply 16 by 16") could not give the answer away. That hid the calculation (`amrecast`, `amsarea`, `amtang`). The robot's own test (answer-in-cue) counts only an answer of three characters or more that the question does not already print; the guard now uses that test, on the typed and the word prompt. Where it still applies, `amrecast` works r²h as r × (r × h) and 4r³ as 4 × r × r × r, which do not name the answer.
- **Not done (13 families), and why.**
  - Identities the audit reads as calculations: `aldisk`, `aodkr` (b ÷ b = 1 inside the discriminant), `apmeq` ((−10) − (−10) = 0). A step "(−10) ÷ (−10) = 1" would only restate the leading coefficient.
  - `auqcs`: two routes to one number in the same help (as in #424).
  - A written fraction read as a division: `ammen` (1/4 is read as 1 ÷ 4 once it is a number in a step; tried and reverted, it added hidden divisions), `amceva` (1 ÷ (1/2 × 1/1)), `amsimc` (the highest common factor 4 is read as 8 ÷ 2), `ajzchk` (the check quotes the sum and product as fractions; its sum and product are already steps over a common denominator).
  - π-times-a-fraction products in sectors and the frustum (`aiwiper`, `amclock`, `amsecinv`, `amfrust`): the parts are text with 22/7 and 3.14; exposing them is the same work as `amcombv` and was not reached.
  - `anratio`: the third side is a surd (3√7); the hidden 1 ÷ 3 is a fraction of surds, not a step on two numbers.
- **Prerequisite bugs.** Only two have a hand-worked wrong answer that leaves options unchanged: `aodk` b-squared-sign (−b² − 4ak = 0, k = −b² ÷ 4a, probe gen:ajimul when b ≤ 15) and `auqsplit` group-sign (roots b/a and −d/c). An `alsump` sign bug was written and removed: the multiple-choice options are built from the bugs' predictions, so it changed options.
