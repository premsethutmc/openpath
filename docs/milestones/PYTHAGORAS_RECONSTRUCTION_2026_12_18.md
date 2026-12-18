# Pythagoras reconstruction, 2026-12-18

Follows review #587 (all Pythagoras explanations sent back) and the 2026-11-10 AI audit. Draft PR #589, stacked on #582
(picture preservation and taught-way help). Nothing here is approved, merged or deployed. Synthetic learners show
behaviour only, not real learning.

## Explanations and revisions

All six keep their identities (`MATH.geometry.pythagoras#<id>`). Each new revision is `pending_review`. No approval was
carried over, and the rejected revisions stay in each record's history.

| Explanation | New revision | Rejected revision kept |
|---|---|---|
| chapter | `sha256:4f071581157e25c3cc6bb34c709261a3c5fc2ba768da5a56e50b59dc2d3e0f14` | `sha256:7d92f0157766…` |
| worked_steps | `sha256:f61f49471e291d6d319e3bf9d1fdc49e8330ccfd87936fc1a387f5da25db7538` | `sha256:46309b50f550…`, `sha256:00c4b0426c58…` |
| squares_on_sides | `sha256:e57f2a31d47c98e822f74d7192dbfbdc3172a2355455f43257ecc9edf0adee4e` | `sha256:37df0a7d9446…` |
| triples | `sha256:70eaca8bd0083867eb703d62cc6577d60b30dfdfdc27281f18f2392445b68b77` | `sha256:5006b90a5721…` |
| spot_the_mistake | `sha256:dfa90039e2922c89e24cfb53798c2727e902701ed47751f497f2db458e980814` | `sha256:a63ad000f54d…` |
| check_what_it_uses | `sha256:b96c281a42647fb60eb26d5cb2279563788099d0cf475768a52a2f7982683074` | `sha256:63c3a1d5450d…` |

Authorship is Claude: commits aa9674bc, 5642f2de, 17671eeb and 4f828bf7, recorded by `explanation-attribution.ts attribute`. These commits
carry no `Claude-Session` trailer because this session's id was not available to it. So the contributing sessions
cannot be sealed, and the independent-review exclusions are as follows. **Codex may review. No Claude session can yet
be shown to be independent**, because the writing session is unknown. If the owner gives this session's id, the
records can be resealed so that any other Claude session may review.

## Method → worked example → assessment

| Method | Worked (lesson: example) | Assessed by |
|---|---|---|
| ahpyth:hypotenuse | chapter 12,16→20 (after a concept section on a turned 40-42-58 triangle with its squares); squares_on_sides 20,48→52; check_what_it_uses 54,72→90 | chapter check 13,84→85; squares guided 32,60→68; follow-ups |
| ahpyth:shorter side | chapter 50,48→14; worked_steps 40,32→24; squares 60,48→36; spot_the_mistake 45,27→36; check_what_it_uses 5,4→3 | chapter guided 73,55→48; worked_steps guided 70,42→56 + check 78,72→30; squares check 95,76→57; mistake guided 80,48→64 + check 55,44→33; prerequisite guided 25,24→7 + check 50,40→30 |
| triple-scale (3-4-5, 5-12-13, 8-15-17, 7-24-25 only) | triples 24,45→51 (3 × 8-15-17); 65,60→25 (5 × 5-12-13) | triples guided 75,72→21 (3 × 7-24-25), check 45,60→75 (15 × 3-4-5) |
| pythagoras-converse | chapter 15,25,20 yes and 3,4,6 no; triples 20,21,29 yes and 14,5,12 no | ahconv practice, transfer, delayed check |
| triple-rule-2m (2m given) | chapter 2m = 8 → 15; triples 2m = 12 → 35 | ahgen 2m practice |
| triple-rule-mn (m > n ≥ 1) | chapter m = 5, n = 3 → 30; triples m = 4, n = 3 → 7 | ahgen m,n transfer |

`worked_steps` maps the shorter side only. The converse and triple sections it used to carry are removed, not declared.
Triple recognition has no general fallback, so its map is `triple-scale:*`. It covers only multiples of the four
triples it teaches (triple-scale@1).

## Engine changes (each tested)

- **squares@1** (`scene.ts`, `scene-figures.ts`): a right triangle with a true square on each side, built in four taps,
  and turnable. Its geometry is checked by `squaresProblems`. No new component, and the SVG allowlist is unchanged.
- **distinct-scene@1** (`teaching-contract.ts`): the lesson page drew each kind of picture once, so later squares
  pictures were dropped as repeats. A scene, or a labelled triangle of other lengths, is now a repeat only of itself.
- **taught-ways@2**: help for ahpyth (squares and a square root, or scaling a known triple), ahconv and ahgen, with child
  wording for every operation. The guided question after a lesson opens on that lesson's way, including a fresh
  question the engine picked; a way remembered from elsewhere never overrides it.
- **Method alignment**: triple-scale@1; taught-union@1 (a method another lesson taught still counts, unless an answer
  given alone has gone wrong since); replay-history@1 (superseded maps are kept, so old records replay as they were);
  method-gap-lesson@1 (a follow-up needing an untaught method gets the lesson that teaches it, not a run of checks).
- **method-first@1**: in recovery, a lesson whose map covers the question that went wrong is tried first.
- **freshness@2**: ahpyth `problemKey`, so the same triangle asked for another side counts as the same problem. A
  listed follow-up whose problem was already answered is skipped.
- **general-replacement@1** (`library.ts`): a replacement of a general template lesson may show examples from any of
  the module's families. Its guided and check questions stay in the declared family.

## Evidence

- Oracles (`pythagoras-reconstruction.test.ts`) recompute every released item without the families' solvers. ahpyth:
  156 items, 52 per branch, plus the choice and word forms, by exhaustive search. ahconv: 360 items, every kind, order
  and setting, by trying every ordering of the sides. ahgen: 146 items, all five members, built from the definitions,
  with no degenerate triple. All match.
- Negative controls, each executed: a removed worked example, a text-only rule and a title-plus-formula are not
  evidence; corrupted square geometry (moved corner, square over the triangle, square off its side, angle not 90°,
  no whole hypotenuse) is refused; a swapped formula and a subtraction of sides fail recomputation; the pre-#582
  picture rule loses the squares picture and the current one keeps it; a leaked check, a check repeated across lessons
  and a diagnostic reused as guided are refused at build; a check that is no multiple of a taught triple is
  incompatible; a writing session reviewing is refused, unknown sessions refuse every Claude reviewer, and Codex stays
  allowed.
- Journeys: TN and CBSE Grade 8 learners reach verified with no pause. Every follow-up comes after a lesson teaching its
  method, the hypotenuse, shorter side, converse and both triple rules are each assessed, and no problem is asked twice.

## Recovery rehearsal

The final candidate was 2122bb3e (run 50310636255). The control was 6905aaf6, the #582 head this PR is stacked on. Both used seed 2026, 14 per
skill, cohort independent-workers@2, the same workflow and the same runner image, with the same cohort in every class.

| Class | Control timely / pairs | Candidate | Lost timely | New referrals | Cases changed |
|---|---|---|---|---|---|
| 4 | 143 / 310 | 143 | 0 | 0 | 0 |
| 5 | 273 / 490 | 274 | 0 | 0 | 2 (1 now timely: `gen:avfwq:8,11,7,1`) |
| 6 | 360 / 584 | 361 | 0 | 0 | 5 (1 now timely: `gen:avfwq:8,11,7,1`) |
| 7 | 302 / 593 | 302 | 0 | 0 | 0 |
| 8 | 315 / 474 | 315 | 0 | 0 | 5 (no outcome change) |
| 9 | 322 / 545 | 322 | 0 | 0 | 0 |
| 10 | 716 / 1,051 | 716 | 0 | 0 | 8 (no outcome change) |

Class 10 referrals stay at 209. The scoring is unchanged and still requires a fresh unaided check and the original question
back within eight questions. The eight changed Class 10 cases are these:
- Two converse slips are checked on 29,0,2,0 rather than 10,0,1,0.
- Two triple-rule slips now get a fresh triple check.
- One referred m,n case asks more questions before it is referred: 26 rather than 19.
- Three circle-tangent cases that were already late take one more question: 9 rather than 8.

Earlier candidates of this PR lost 4 timely Class 10 cases and 1 in Class 5. In those cases a triple-rule slip was first given
the shorter-side lesson, and the triple lesson was never given because it failed a teaching check. Both causes were fixed
before this run: method-first@1, and a triples lesson that passes the checks.

Baseline reconciliation: 705/1,051 was main after #574 (17 Dec). #576 raised it to 716/1,051, which the owner accepted.
Current main cc107c6 and the control 6905aaf6 both give 716/1,051 timely and 209 referred, with every case identical (run
50221411108).

## Limitations

- The ahgen question text still says "whole numbers m > n". The lessons state m > n ≥ 1. Changing question text
  re-certifies the family and was left out.
- The template's own follow-up lists are inherited: ahpyth 16-63-65 is both practice and transfer. The engine now
  skips the second (freshness@2), but the list itself is unchanged.
- When a lesson is given because a follow-up needed its method (method-gap-lesson@1), the module's follow-ups assess
  it. Its own reserved guided and check questions are used when it is the first lesson.
- Screens are checked at 390 px for the step-by-step lesson only (before and after, plus the squares picture).
- Every new revision needs an independent review before any approval.
