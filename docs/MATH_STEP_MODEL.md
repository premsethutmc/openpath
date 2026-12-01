# The step model: the working is the calculation (step-model@1)

This is the one plan for this work. It is updated alongside the code. The generated audit is
`docs/audits/STEP_MODEL.md`.

## The problem

Every question family produces a question, an answer and steps. The answer was always computed and independently
validated, so answers are right. The steps were written next to it by hand, and nothing checked them. A step could say
`add(0, 5) = 2.5`, or `multiply("Σfx") = 340`, and the question would still pass every test, because only the answer
was tested.

Diagnosis, prerequisite recovery and mastery evidence all read the steps. With wrong or opaque steps they cannot tell
whether a child who answers 3.5 slipped on the addition, the division or the idea of a midpoint. The hidden-arithmetic
audits (v1 and v2), the declared `needs`, and the detectors were trying to infer, from outside, the arithmetic that
the steps should have stated. That is why each audit produced a long list, and each fix was a patch.

## The contract

`packages/learning/src/step-model.ts`.

- **Arithmetic steps are checked.** A step whose `op` is `add`, `subtract`, `multiply`, `divide`, `quotient`,
  `remainder` or `power` claims that its value is that operation of its inputs. The claim is worked out, not trusted.
  The inputs must be numbers, there must be the right number of them, and the result must be exactly true.
- **Other steps are named.** Every other op (read, compare, lcm, regroup, factorise, differentiate …) claims no
  arithmetic. Arithmetic inside a named operation must be shown as arithmetic steps of its own.
- **The answer is the last step.** In a migrated family, a numeric answer equals the value of the last step. The answer
  is the result of the working, not a second calculation beside it. Choice-type answers (an option's position) are
  exempt.
- **The builder.** `stepModel(competency)` builds arithmetic steps whose values are computed from their operands.
  `from` records which earlier step each operand came from. New families should use it.

## Enforcement

`frontend/src/learning/step-model.test.ts`, run by CI's frontend test shards:

1. Families in `STEP_MODEL_FAMILIES` (`packages/learning/src/step-model-audit.ts`) must be clean on up to 400 questions
   each.
2. Every family is checked on 30 questions. No family may have more broken steps than
   `content/learning/step-model-baseline.v1.json`. Fewer also fails until the baseline is regenerated, so it always
   reflects the code. Regenerate it with
   `node --import tsx ../packages/learning/scripts/step-model-audit.ts` from `frontend/`.

Note: the `packages/learning/src/*.test.ts` files, including the hidden-arithmetic ratchet, are not run by CI (the
shards only run `frontend/src/**`). This contract's test is placed in `frontend/src` for that reason.

## Rules for migrating a family

- Questions must not change. Prompts, answers, options, pictures, wrong-answer predictions and question ids stay the
  same. Before and after is compared for every candidate of every migrated family, in the typed, multiple-choice and
  word forms.
- Each step is one operation a learner actually performs. A borrow is two steps (the next place gives 1 away, this
  place regroups). A class mark is the ends added, then halved. A percentage of a whole is the part × 100, then ÷ the
  whole.
- `explain` and `stepWhy` are updated for every new step id.
- Hidden-arithmetic declarations and detector special cases for a migrated family are no longer needed. They are
  removed when the detectors are retired (step 4 below).

## Order of work

1. **Done (1 Dec 2026).** The contract, the builder, the audit, the ratchet. 31 pilot families across statistics,
   fractions, percentages, whole-number arithmetic and division, algebra, geometry, coordinates and vectors (listed in
   the audit). Main had 304 families breaking the contract; 273 remain. Squares are written as `x × x` and powers as
   repeated multiplication, so recovery's existing checks (times tables, signed products) apply to them. An exact long
   division stays a `divide` step, so diagnostic questions for division keep their source.
2. **Next: every operand derived, two numbers per step.** The pilot steps are true, but some operands are still
   written in rather than derived. For example, the factor 7 in `rename: 3 × 7` is 42 ÷ 6 worked out in the code, and
   sums of three or more numbers are one step. Recovery checks a step with two numbers in and one out, so the contract
   tightens to: an arithmetic step takes two operands, and each operand is a number given in the question or the
   result of an earlier step (`from`). The old hidden-arithmetic detector reports exactly these cases for the pilot
   families. Its baselines were re-recorded with `--accept` and that reason, because the families' steps were wrong or
   opaque before and could not be evaluated at all.
3. **Then.** The remaining `wrong` families (80), largest first. Most are a single mislabelled step: a whole-number
   quotient written as `divide`, a percentage missing its × 100, a perimeter written as one addition.
4. **Then.** The `opaque` families (178). Most use an arithmetic op as a label for a method step with text inputs
   ("row 1 of A" × "columns of B", "Σfx"). Each becomes a named step plus the arithmetic shown underneath, as
   `matrixProductSteps` already does for entries.
5. **Then.** With every family clean, `op` becomes a closed vocabulary, and recovery reads operations straight from the
   steps. The hidden-arithmetic detector, its baselines and the `needs` declarations are retired.
6. **Curriculum expansion stays frozen** until step 4 is done. Teaching and lesson work is unaffected.

## Paused

The hidden-arithmetic patch line (PR #426 and further rounds) is paused. It adds declarations beside the steps, which
this contract replaces. PR #421's independent arithmetic check overlaps with `checkStep` and is kept for reference.
