# The step model: the working is the calculation (step-model@1)

This is the one plan for this work. It is updated alongside the code. The generated audit is
`docs/audits/STEP_MODEL.md`.

**The step model is the single check of a question's working (3 Dec 2026).** It covers all 1119 question families with
no wrong, opaque or wrong-arity step. The old hidden-arithmetic checker is retired: its detector
(`packages/learning/src/hidden-arithmetic.ts`, `arithmetic-audit.ts`, `scripts/hidden-arithmetic.ts`,
`scripts/arithmetic-audit.ts` and its `--accept`), its baselines (`content/learning/hidden-arithmetic-baseline*.json`),
its reports (`docs/audits/HIDDEN_ARITHMETIC*.md`) and its tests (including the arithmetic ratchet) are removed. A
family's `needs` stays: recovery reads it (`intervention.ts`) for questions whose steps name no other skill. The
curriculum operation table the recovery tests use as an independent oracle now lives in
`packages/learning/src/lab/arith-spec.ts`, and the pipeline stages in `lab/recovery-stages.ts`.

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
3. Families in `DERIVED_FAMILIES` (`step-model-derived.ts`) must also pass `derived@1` (step 2 below) on up to 400
   questions each, in every form.

Note: the `packages/learning/src/*.test.ts` files are not run by CI (the
shards only run `frontend/src/**`). This contract's test is placed in `frontend/src` for that reason.

## Rules for migrating a family

- Questions must not change. Prompts, answers, options, pictures, wrong-answer predictions and question ids stay the
  same. Before and after is compared for every candidate of every migrated family, in the typed, multiple-choice and
  word forms.
- Each step is one operation a learner actually performs. A borrow is two steps (the next place gives 1 away, this
  place regroups). A class mark is the ends added, then halved. A percentage of a whole is the part × 100, then ÷ the
  whole.
- `explain` and `stepWhy` are updated for every new step id.
- Hidden-arithmetic detector special cases are gone with the detector (retired 3 Dec 2026). A family's `needs`
  declaration is still read by recovery and stays.

## Order of work

1. **Done (1 Dec 2026).** The contract, the builder, the audit, the ratchet. 31 pilot families across statistics,
   fractions, percentages, whole-number arithmetic and division, algebra, geometry, coordinates and vectors (listed in
   the audit). Main had 304 families breaking the contract; 273 remain. Squares are written as `x × x` and powers as
   repeated multiplication, so recovery's existing checks (times tables, signed products) apply to them. An exact long
   division stays a `divide` step, so diagnostic questions for division keep their source.
2. **In progress (2 Dec 2026): every operand derived, two numbers per step (`derived@1`).** The pilot steps were true,
   but some operands were written in rather than derived (the factor 7 in `rename: 3 × 7` was 42 ÷ 6 worked out in the
   code), and sums of three or more numbers were one step, while recovery checks two numbers in and one out.
   `derived@1` (`packages/learning/src/step-model-derived.ts`) checks every arithmetic step of a question as the app
   builds it (exposure layers included), in each form it has (typed, multiple choice, word):
   - every operand is a number the question shows (prompt, options, picks or figure; by value with its sign, so
     "3,260", "1,00,000", "−4", "2.5", "3/4", "x²", "∫₅", number words), or the value of an earlier step (a named step's
     value counts: `hcf`, `recall`, a read list of digits), or a constant: 0 (an absent term), 1 and −1, 2 and ½
     (halving, doubling), 10, 100, 1000 (place value, per cent, metric units), 60, 24, 7, 12 (time units);
   - `add`, `subtract` and `multiply` take exactly two operands. `runningSteps` / `StepModel.running` (step-model.ts)
     write a sum as running totals; `avoid` orders them so that no running total before the last is the answer.

   Families in `DERIVED_FAMILIES` must pass on every checked question (`step-model.test.ts`); it applies only to
   Claude's families. All 111 pass (3 Dec 2026: the last 8). `avrsub` shows the first take-away and the count (n ÷ d in
   whole numbers) before d × q; `acp2r`'s paise are the remainder of the same division by 100 (its reviewed lesson's lines
   are unchanged); `akodd` counts the odd numbers before the start (a named `count` step) before squaring that count;
   `asadd3` adds two probabilities at a time. **word-steps@1**: a story form that shows other numbers than the prompt gets
   its own working, `wordSteps(p)` on the family (`family-kit.ts`; null: the prompt's working), built from the story's
   numbers with the same answer as its last step, and checked by step-model@1 and derived@1 like `solve`: `asaddp` and
   `asadd3` work in counts of students and end with the count out of the class; `anmod`'s "80 posts backwards" takes off
   the full circles and counts back from the top post; `ahrec`'s "₹2 is taken out" is a subtraction; `avrem`'s shop finds
   the remainders of the boxes and the sweets first. Recovery's exact-operation keys still read the typed form's steps.
3. **Done (1 Dec 2026).** The 80 `wrong` families. Two side changes: a lesson's worked example whose true working is
   not one chain (180 + 9 after 5% of 180 = 9) is shown with the family's own checked steps instead of being rejected
   (`teaching-presentation.ts`); and 11 exposures of non-exact divisions are gone because those steps are now `quotient`
   (61 ÷ 60 was written as 1). Recovery now reads `quotient` and `remainder` steps (step 2, part one, 2 Dec 2026:
   whole-division@1 in `step-check.ts`): tagged and keyed as an exact division of the same numbers, and the 11 exposures are back. **division-filed@1** (`divisionFiled` in `step-model.ts`, 3 Dec 2026): a quotient or remainder step of Claude's
   families is filed under the times tables when it is a fact (divisor and quotient at most 12) and under long division
   (or integer division, by its numbers) when the family's class comes after Class 4, where long division is taught;
   otherwise it keeps its own skill. Recovery then follows it to the end: 31 quotient/remainder divisions are
   recoverable, against 10 before; 12 stay at level 0 by the class rule (long division in Class 3–4 families: `acp2r`,
   `addur`, `adm2h`, `aepair`, `afriver`, `avrem`) or as `avrsub`'s own Class 2 skill, and two ÷ 1 facts (MT:1x12,
   MT:1x7) have no question to ask. Most are a single mislabelled step: a whole-number
   quotient written as `divide`, a percentage missing its × 100, a perimeter written as one addition.
4. **Done (3 Dec 2026, #451).** The `opaque` families (178). Most use an arithmetic op as a label for a method step with text inputs
   ("row 1 of A" × "columns of B", "Σfx"). Each becomes a named step plus the arithmetic shown underneath, as
   `matrixProductSteps` already does for entries.
5. **Then.** With every family clean, `op` becomes a closed vocabulary, and recovery reads operations straight from the
   steps. Done so far (3 Dec 2026): the hidden-arithmetic detector, its baselines, reports and tests are retired; the
   step model is the single check. `needs` stays while recovery reads it.
6. **Curriculum expansion stays frozen** until step 4 is done. Teaching and lesson work is unaffected.

## Paused

The hidden-arithmetic patch line (PR #426 and further rounds) is closed: its checker is retired. It adds declarations beside the steps, which
this contract replaces. PR #421's independent arithmetic check overlaps with `checkStep` and is kept for reference.

## Part 4: who rebuilds what (Claude and Codex), and how

### Who owns what

| | Claude | Codex |
| --- | --- | --- |
| Families | the 31 pilot families and the 80 `wrong` families (done 1 Dec 2026) | the 192 families below (`opaque` or `arity`, not `wrong`) |
| Family list | `CLAUDE_FAMILIES` in `step-model-audit.ts` | `CODEX_FAMILIES` in `step-model-codex.ts` |
| The contract and its tools | `step-model.ts`, `step-model-audit.ts`, `scripts/step-model-*.ts`, this document's parts 1–3 | never edits these; asks in the PR if one needs to change |
| Tightening the contract (step 2: two operands, every operand derived) | Claude, and only on families already in either list | — |

Ownership is per family, not per file. Both may edit the same `fam/*.ts` file in different families. Rules for that:
- Change only the solve, explain, stepWhy and exposure entries of your own families. Do not reformat other lines.
- Keep pull requests small, one or a few `fam/*.ts` files each.
- Merge `main` into your branch before merging, then regenerate (`node tools/regen.mjs`) and let CI run again.
- If a family you need is owned by the other, leave it and say so in the PR.
- **Say what you are working on.** Before starting a batch, open a draft pull request titled
  `Step model (<Codex|Claude>): <files> — in progress`. Before starting a file, check the open pull requests for it. The
  list of open pull requests is the record of who is working on what right now.

### Codex's families (as of 1 Dec 2026)

- `fam/b01.ts`: aazero
- `fam/b02.ts`: abcurved abkg abneed
- `fam/b03.ts`: acaddten acbalance acelhm acmissing acmoneyadd acstory acstory4 acstory9 actrain
- `fam/b05.ts`: aeconv aeconvu aedivm aemix aemulm aerat aerev expand
- `fam/b06.ts`: affrule afletter afpaint afrot
- `fam/b07.ts`: agbod agdec agfta agmeas agpctd agptest agspdc
- `fam/b08.ts`: ahid ahnth ahparx ahpyr ahvary
- `fam/b09.ts`: aidword aihollow aiwiper
- `fam/b10.ts`: ajbase ajci ajcmul ajrat ajrcmp ajrq ajrstd ajsqm
- `fam/b11.ts`: akcollatz akdig akfmean akscalc akshift aksmag akthink
- `fam/b12.ts`: al3cons al3sys aladd alchord alcub alglp allcm almono alpdeg alpmul alpsq alratl alrop alsump
- `fam/b13.ts`: amceva amclock amfrust ampyrp ampyrs ampyrv amrecast amrop amsecinv amseg amshell amsph amtang amtlen
- `fam/b14.ts`: anfmed angstep anidsimp anpair anratio anstack anstd antree antwo anumean
- `fam/b15.ts`: aoabseq aoagp aobinexp aocq aogpcv aogpuse aomulti aopfint aosub aoven3
- `fam/b16.ts`: apamgm apcode apconj apgms apineq apins apinv2 apinvv apmcost apmlin apmmod apmmul approg aprecip aprot aprrt apsys2 apsys3 apsysw
- `fam/b17.ts`: aqsym aqtrab
- `fam/b18.ts`: arcircle arlogdiff armvlimx arodemod arparabola arparaeq arparam artaylor
- `fam/b19.ts`: asbinmv asbinom ascinv ascloc ascmod asconj ascop asdcos asdemo aslang aslocpar aslocus aspolm asroot assect3 asskew astotp
- `fam/b20.ts`: atang atcexp atdc atdeg atgvar atinv atlin atmdf atmdmean atmdmed atper atpmf atproj atrad atrvmean attorq attotal atvarea atvtp
- `fam/b21.ts`: au3ce auapc auapis auapk auapln aubin aucen audsum audt3 auinv auliinf aulwp aupfr auqcs auqsplit auspd
- `fam/b22.ts`: avdirv avlat avlow avzero
- `fam/b23.ts`: awcen
- `fam/b24.ts`: ajsize
- `fam/b31.ts`: adbarmk
- `families.ts`: dist

A family in this list that Claude's `wrong` batch has also fixed is skipped. Check `docs/audits/STEP_MODEL.md` on `main` first.

### How to rebuild one family

All commands are run from `frontend/`.

1. Before editing:
   `node --import tsx ../packages/learning/scripts/step-model-check.ts --snapshot /tmp/before.json <ids>`
2. See the steps the app builds, including the exposure layers at the end of the file (`put(`, `xop(`, `exposed@`):
   `node --import tsx ../packages/learning/scripts/step-model-check.ts --steps gen:<family>:<params>`
3. Rebuild the working:
   - An arithmetic step (add, subtract, multiply, divide, quotient, remainder, power) has numeric inputs only, and its
     value is exactly that operation of them.
   - A step whose inputs are text ("row 1 of A", "Σfx") is either given its numbers, or becomes a named op (for example
     `matrix-multiply`, `apply-formula`), with the arithmetic shown as steps of its own.
   - Prefer two numbers per step. Squares are written x × x. An exact division stays `divide`. A whole-number quotient
     with a remainder uses `quotient` and `remainder`.
   - A numeric answer equals the value of the last step. Add a named `read` step if needed. Choice answers are exempt.
   - The questions themselves never change.
4. Update `explain` and `stepWhy` for every new step id. Every explanation must contain words, not a bare `3 × 4 = 12`.
5. Check:
   - `--check <ids>`: every family OK.
   - `--compare /tmp/before.json <ids>`: 0 changed.
   - `npm run typecheck`.
   - `node --import tsx --test src/learning/step-model.test.ts src/learning/lesson-checks.test.ts src/learning/child-lab.test.ts`.
   - Recovery must not lose coverage. From `packages/learning`, run
     `bun test src/recovery-pipeline.test.ts src/arithmetic-recovery.test.ts`, and from `frontend/`
     `node --import tsx --test src/journey/whole-division-recovery.test.ts`.
6. Add the ids to `CODEX_FAMILIES`. Then, from `frontend/`:
   - `node --import tsx ../packages/learning/scripts/step-model-audit.ts` (baseline and report)
   - `node tools/regen.mjs` and `tools/recertify.sh` (from the repo root). The slow steps use every core
     (`--jobs N` to limit them; `--jobs 1` is one process). If recertification changed the review registry, run
     `node tools/regen.mjs --check --only coverage` once more: it rewrites `docs/learning-year/COVERAGE.md`.
   - **Or rebuild on GitHub: end a commit message with `[regen]`** and push your branch (never `main`). The
     `Regenerate and re-certify ([regen])` workflow (`.github/workflows/regen-commit.yml`) runs all three commands above
     and pushes a commit "Regenerate and re-certify (regen-commit)" to the same branch (none if nothing changed), which
     starts CI. Pull it before you push again, e.g. `git commit --allow-empty -m "rebuild [regen]" && git push`, wait
     for the workflow, then `git pull`.
   - if `child-lab.test.ts` says the scorecard is out of date, `node --import tsx ../packages/learning/scripts/child-lab.ts`
7. Add an entry at the top of `content/owner/changes.v1.json` with child's-view links (`/year/#try-skill=<competency>`).
   Open the PR, and merge only when every check in `CLAUDE.md` is green.
