# Money totals: three replacement lessons

Base: `c142c042737eefff5c0c641360fa5ed15728447b` (includes #626 and #628). Implementation by Codex. No review decision, merge or deployment is part of this change.

## Where to look

- Child: `/year/#try-skill=MATH.measurement.money-totals`.
- Owner: `/owner/` and `/owner/#changes`.
- Curriculum preview: `/curriculum/?preview=1#b=cbse&g=1&c=MATH.measurement.money-totals`.
- Source: the `MATH.measurement.money-totals` template extension in `content/learning/blueprints.v1.json`.

## Teaching

The chapter, `check_what_it_uses` and `spot_the_mistake` replace the revisions sent back in #626. The old rejected revisions and review notes remain in the registry. New revisions are pending independent review.

The chapter keeps all its previous kinds of task, now in six short screens:

| Screen | Money / prices | Complete working |
|---|---|---|
| Add values | ₹2, ₹2, ₹2 | 0, 2, 4, 6 |
| Make an amount | Five ₹2 coins make ₹10 | Every addition, with coin counts 1–5 |
| Start with money given | ₹10 coin, then four ₹2 coins | 10, 12, 14, 16, 18; answer is four added coins |
| One collection | ₹5, ₹5, ₹2, ₹2, ₹2 | 0, 5, 10, 12, 14, 16 |
| Another collection | ₹5, ₹5, ₹5, ₹1 | 0, 5, 10, 15, 16 |
| Two prices | ₹7 and ₹12 | Start at 12; seven unit additions reach 19 |

The prerequisite lesson adds `[5,2,1]` one coin at a time. The misconception lesson repairs “3 coins means ₹3” using `[10,2,1]`: 0, 10, 12, 13. It separately explains that stopping at 12 omits the last coin.

These introductory examples and follow-ups stay within ₹20. The family's `big` parameter and `difficulty` are not treated as grade labels. No grade rules, question generators, diagnostic predictions, scorer, recovery budget or two-check threshold changed.

| Lesson | Guided (practice partition) | Independent (check partition) | Correct / count pieces / omit last |
|---|---|---|---|
| Chapter | `gen:aamoney:8,0` | `gen:aamoney:5,0` | 11 / 3 / 10 |
| Prerequisite | `gen:aamoney:10,0` | `gen:aamoney:30,0` | 7 / 3 / 6 |
| Mistake | `gen:aamoney:16,0` | `gen:aamoney:28,0` | 17 / 4 / 16 |

The live selectors replace an exposed guided item with a fresh question. Format aliases are one problem, not fresh evidence. The existing two-check repair mechanism is tested with two distinct post-lesson typed checks; hints, solutions, retries, guided answers, earlier answers, worked examples and duplicate formats cannot supply the second check. Retention questions stay in their partition.

## Preservation and checks

The approved `line` strategy is unchanged, including every screen field, example, guided/check IDs and its review record:

`sha256:973f99a5f2d5b07cdd8b84f32acebcb77e7eceaf4f0e152f0c7bbdae9ed38fe7`

Its jumps remain 0→20→30→31→32→33. The undecided `worked_steps` strategy and the module's diagnostic, practice, transfer and retention lists are also unchanged.

An independent arithmetic checker checks the static blueprint against the actual question: all intermediate additions, added-coin counts, both equivalent collections, unit jumps from the larger price, exact pictures, reasons, fresh partitions and distinct error predictions. Passing it is not educational approval.

The existing lesson assembler now retains all screens of a checked chapter and their bound instances. A question may be explained across two chapter screens without allowing an assessment or another strategy's reserved question to be borrowed. The second equivalent-collection screen has its own displayed question; the coin-making questions omit the reference to a table so the renderer keeps the actual coin picture. The picture engine accepts an optional bounded label size; existing pictures retain their defaults.

Tests include independent literal expected workings and mutations that remove a step, change a collection without changing its sum, omit a repeated coin, confuse coins with rupees, count starting money as added money, start from the smaller price, remove a jump, reuse an exposure, draw from retention, collide an error prediction with the correct answer, remove a working marker or shrink the money labels. Browser tests reveal every worked step at 320px and 393px and check actual drawn values and overflow.

Local validation on source `705a4128f2340ff96b6d9c9b3058e4379c002ac7`:

- 26 focused tests pass, including the actual guided/check selectors, diagnosis of both errors, two fresh unaided repair checks and independent negative controls.
- The combined money/teaching-contract run passes 62 tests; the existing repair-evidence suite passes 11.
- Two browser tests pass at 320px and 393px on the updated source in a real demonstration build without an approval fixture. Each new picture label remains at least 12px after scaling.
- All six chapter examples remain bound to their own questions when candidates are reordered and at Grades 1, 2 and 3.
- All 19 owner-page and shared-picture-engine tests pass. The frontend and English TypeScript projects pass.
- The selector boundary passes with 23 registered readers and no offline-research or test imports. The new helper only records exposure; it does not serve questions or grant credit.

The full learning run found a stale grader-input manifest before regeneration and the new pool reader missing from the selector inventory. The inventory declaration was added and its boundary check passed; recheck the regenerated grader manifest. The 3 GB local maths integration typecheck exhausted its heap. Earlier large concurrent runs also hit the environment's memory limit; interrupted runs are not passing evidence.

The workspace then went offline, interrupting both matched Class 10 rehearsals and the full learning suite. No completed matched-rehearsal result, zero-regression claim or full-suite pass is recorded. Final-head maths integration typechecking, full CI and a complete matched current-main/candidate rehearsal remain gates. Rehearse both sides with `--class 10 --per-skill 14 --seed 2026 --jobs 1`, preserving cohort `independent-workers@2`, scoring `recovery-outcome@2`, the eight-question budget and all 1,051 question/slip identities. Compare each pair for lost timely successes, new referrals and longer unsuccessful routes; do not substitute aggregate counts or historical reports for this comparison.

Remote generation and recertification passed in [run 50980988992](https://github.com/premsethutmc/openpath/actions/runs/50980988992), producing `d679bbf5683704e258a5a0a03225f68f9e657836`. A semantic comparison against the base confirms that only the money-totals module changed; every historical revision is unchanged; exactly these three pending revisions supersede their rejected predecessors; and the protected strategies, reviews and question inventories are identical. The grader bundle and manifest were refreshed. This is not a full-suite pass or a completed recovery rehearsal.

| Replacement | New content hash |
|---|---|
| `chapter` | `sha256:c326376735e86befcbda3183226e81ced46b68d3dcf0d2378b2c9993784b8adb` |
| `check_what_it_uses` | `sha256:9ff57a79f985ce4be11cc222aa440b34c2d0ea94cbbc30fa3601fe679f2a44b6` |
| `spot_the_mistake` | `sha256:aad66d0c7955ff762f33691e3ea8eaeeb57eb011b9dd4707f44a525e8b03a1c5` |

The new producer is Codex. Run attribution on the final committed head before assigning reviewer eligibility: preserve every previous contributor and flag mixed or unresolved lineage rather than attributing the whole history to the latest writer. Codex must not approve this implementation.

Freshness also compares actual worked coin collections across families. The four-coin ₹16 collection shown by the equivalent-amount lesson is not a fresh money-total check merely because it has an `aamoney` ID. It is excluded from static checks, live follow-ups and post-lesson repair evidence. This records exposure only and never grants credit.


## Verification continuation (22 December)

Draft [#629](https://github.com/premsethutmc/openpath/pull/629) was opened at `dd18a44db4fb6a1b3c82c391e9efdbf7dd78f538` against exact main `c142c042737eefff5c0c641360fa5ed15728447b`.

- [CI run 51058136657](https://github.com/premsethutmc/openpath/actions/runs/51058136657): full learning suite completed on Bun 1.4.4 with 2,373 pass, 0 fail (2,414 tests across 151 files); frontend build/typecheck, English, backend and production browser passed. Frontend shards 8 and 9 failed, so the aggregate is not green.
- Shard 8's test treated the quoted wrong answer “3 coins, so ₹3.” as a truncated prompt. The local test fix checks that exact response, full displayed prompt and answer 13 separately; other lessons retain the original test. Shard 9's inventory now explicitly checks the exact money-totals mistake lesson's `count-coins` target and current registration. Both files' six tests passed with Node. The patch is not on the remote branch: push approval was cancelled.
- The existing `authorship-dump.mts` computed baseline and candidate hashes from actual modules. Only the three target hashes differ; protected `line` and `worked_steps` hashes match. The registry diff appends exactly three pending revisions and changes no historical revision. The existing attribution evaluator completed a five-commit delta audit from the matched baseline. Earlier verified revisions were authored by Claude; both source commits are marked Codex, the regeneration bot first materialized the three new hashes, and the ordinary head preserves them. This delta plus the historical report is not a full 807-commit lineage retrace. Preserve prior contributors; do not assign approval eligibility based on this partial evidence.
- The manually dispatched GitHub rehearsal could not be started with the available connection. A local fallback planned all 1,051 pairs (TN Class 10, seed 2026, 14 problems per skill, one worker); the last observed progress was 420 of 1,051 baseline cases at 19:06 IST. At 19:10 IST the process session was missing (unknown process ID), no matching worker was visible and neither report directory contained a completed report. The candidate rehearsal never started. This is an interrupted run, not passing recovery evidence. The matched candidate had not started. No recovery-preservation pass is claimed.

No lessons were approved, merged or deployed. No recovery routes, scoring, budgets or approval gates were altered in the verification fixes.
