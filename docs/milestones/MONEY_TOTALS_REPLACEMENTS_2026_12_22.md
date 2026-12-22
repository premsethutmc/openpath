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

Local validation: 26 focused tests pass, including real guided/check replacement selection, diagnosis of both errors, two fresh unaided repair checks and independent negative controls. Two browser tests pass at 320px and 393px in a real demonstration build without an approval fixture. Each new picture label remains at least 12px after scaling. The assembled chapter retains all six examples when candidates are reordered and at Grades 1, 2 and 3.

Full regeneration, typechecking, the broader suites and the matched Class 10 rehearsal remain separate gates. Local large concurrent runs were interrupted by the environment's memory limit; interrupted runs are not passing evidence. Remaining results belong to the final generated head, not merely this source commit.

The new producer is Codex. Run attribution on the final committed head before assigning reviewer eligibility: preserve every previous contributor and flag mixed or unresolved lineage rather than attributing the whole history to the latest writer. Codex must not approve this implementation.

Freshness also compares actual worked coin collections across families. The four-coin ₹16 collection shown by the equivalent-amount lesson is not a fresh money-total check merely because it has an `aamoney` ID. It is excluded from static checks, live follow-ups and post-lesson repair evidence. This records exposure only and never grants credit.
