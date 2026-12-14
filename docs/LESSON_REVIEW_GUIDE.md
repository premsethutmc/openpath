# Lesson review guide (independent reviewer brief)

Who may decide a lesson revision: never the writer. A Claude-written revision may be decided by **Codex**, or by a
**Claude session that wrote none of it** (independent-session@1, owner decision 12 Dec 2026). A Codex-written revision may
be decided by any Claude session. The queue, `docs/LESSON_REVIEW_QUEUE.md`, lists every decidable revision in priority
order and names on each row who may decide it ("any session except S1, S2": the legend at the top gives the full session
ids). If your session id is excluded on a row, skip that row. Rows with unresolved authorship are not listed: nobody may
decide them.

Your session id is the `session_…` part of the `Claude-Session:` trailer your commits carry. Use that exact id everywhere
below. `decide`, and later `check` and CI, verify it from git; a decision recorded under any other session is refused.

## The standard (every lesson, no sampling)

For each row, in queue order:

1. **Read what the child sees.** Every screen of the lesson, every worked step, the guided question and the independent
   check question with their answers. Text: `node --import tsx scripts/explanation-review-packet.mts /tmp/lesson.md --ids '<id>'`
   (from `frontend/`). Rendered: the child's view `/year/#try-skill=<competency>` (local app: `npm run dev` in
   `frontend/`). Pictures (scenes, figure marks) are part of the lesson: check what they show matches the words.
2. **Recompute every calculation** yourself: each arithmetic and algebra statement, each step of a worked example, the
   answers of the guided and check questions. One wrong number, sign or unit is `revision_required`.
3. **It teaches the step.** The lesson teaches its own idea (its title), in order, without skipping a step a child of that
   class needs; it says why the step works, not only what to do.
4. **The check is fresh and discriminating.** The check question is not a screen's example or the guided question with
   new names; the slip the lesson warns about gives a wrong answer to it (so passing it shows the step was learnt).
5. **Class-appropriate language.** Words and sentence length suit the earliest class that meets the skill (queue column
   "earliest class"); no undefined terms; no adult phrasing.
6. **Engine rules (CLAUDE.md, "One engine for pictures and interactions").** A teaching picture or anything the child
   taps, drags or slides is a scene of the scene engine; a still question picture is a figure-marks case; no lesson draws
   its own SVG. A violation is `revision_required` (say which rule).
7. **Automatic checks.** `teachingEligibility` must pass: `decide` refuses an approval otherwise. If it fails, record
   `revision_required` only when you also found the fault by reading; otherwise leave the row and say so in your report.

Approve only when 1–7 all hold. Otherwise `revision_required` with the exact fault (screen, step, the wrong and right
value). Never edit a lesson's content in the session that reviews it: any edit makes a new revision and puts your
session into its lineage, so you could no longer review it.

## Commands (from `frontend/`, full git history)

```
# 1. state of the registry and queue
node --import tsx ../packages/learning/scripts/explanation-review.ts status

# 2. per row (id, author, author commit and hash from the queue row; hash is the part after sha256:)
node --import tsx scripts/explanation-review-packet.mts /tmp/lesson.md --ids '<id>'
node --import tsx ../packages/learning/scripts/explanation-review.ts decide '<id>' --status <approved|revision_required> \
  --reviewer Claude --session <your session_… id> --author <author> --author-commit <author commit> \
  --hash sha256:<hash> --note "<what was checked: numbers recomputed, the slip the check catches; or the exact fault>"

# 3. commit the registry change; the commit's ONLY Claude-Session trailer must be your session
git commit -am "Review: <ids> (independent Claude session)" \
  -m "Co-Authored-By: Claude <noreply@anthropic.com>" -m "Claude-Session: https://claude.ai/code/<your session_… id>"

# 4. verify (refuses a decision whose commit does not carry your session, or whose lesson your session wrote)
node --import tsx ../packages/learning/scripts/explanation-review.ts check
```

Priority: section 1 of the generated queue first (historical Class 10 demand, most distinct simulated cases first),
then section 2 (directly assigned in Class 10 first, then by earliest class). Commit decisions in small batches, each commit
carrying only your own session trailer; open a pull request for them (CLAUDE.md), with an entry in
`content/owner/changes.v1.json` linking `/owner/` and each approved skill's `/year/#try-skill=<competency>`.

`decide` re-traces the lesson's authorship from git (the first run evaluates history once and caches it), re-reads the
sessions that wrote it from the commits' trailers, and refuses when they differ from the recorded evidence, when your
session is among them, when authorship is unresolved, when the hash is stale, or when an approval fails the teaching checks.

## Refreshing rehearsal usage

The queue uses `docs/audits/explanation-usage-captures.v2.json`. Keep the original audit and the December 13
matched evidence; never replace the manifest with a new two-file snapshot. Rehearsal evidence affects ordering only.
It is not a lesson review and does not change what any learner is taught.

From `frontend/`, download the original log for the successful Class 10 candidate job. Keep its numeric run
and job IDs from GitHub (a rerun creates a new job ID). Ingest the job, then commit the manifest and the two
generated outputs together:

```sh
gh run view <run-id> --repo premsethutmc/openpath --job <job-id> --log > /tmp/rehearsal-job.log
node --import tsx ../packages/learning/scripts/explanation-attribution.ts queue --record-captures   --execution github-actions:premsethutmc/openpath:<run-id>:<job-id> --job-log /tmp/rehearsal-job.log
node --import tsx ../packages/learning/scripts/explanation-attribution.ts queue
```

Use the ordinary, no-override Rehearsal workflow. The queue extracts the checked-out source, configuration
and exact JSON artifact from the log. It validates the cohort and observations; a copied log under a different
job ID is refused. If your log viewer omits the report markers, use GitHub's decoded job log rather than the web
page text. Verify the GitHub job link before ingesting: offline log evidence is not a signed attestation, so do not
substitute a hand-written log or assert that the CLI queries GitHub. `--rehearsal` can cross-check externally supplied
JSON; cosmetic differences do not count twice. Use the exact emitted JSON bytes when updating the checked-in report.

Ordinary generation stops if the checked-in Class 10 rehearsal is unknown to the manifest. A manifest may have
a verified newer compatible job even while the owner card still points at a known older artifact; the output
identifies both. `--archive-other-cohort` explicitly stores an incompatible job out of the active usage tier.
It cannot make different questions, configurations or grade populations comparable. `queue --pinned <execution-id>`
uses the selected historical cut and bypasses the checked-in report check for reproduction only; omit the ID after
`--pinned` to use the manifest selection. Use the same registry and authorship state (and manifest) to reproduce
a historical queue; a later approval can legitimately remove a row. Never ingest the control side of a matched
development replay unless it is intentionally part of the evidence set.
