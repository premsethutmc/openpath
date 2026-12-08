# Where the questions go in a slow recovery

Measured on `main` at `4e60f3c` (after #482), Tamil Nadu Classes 1–9, seed 2026, 14 presentations per skill.
Reproduce from `frontend/`:

```
for c in 1 2 3 4 5 6 7 8 9; do node --import tsx ../packages/learning/scripts/class10-rehearsal.ts --class $c --seed 2026 --per-skill 14 --report-dir /tmp/s1/c$c; done
node --import tsx ../packages/learning/scripts/recovery-budget-study.ts --reports /tmp/s1
```

Measurement only. Nothing in recovery, lessons, approval or scoring was changed to produce this.

## The starting point

3,061 simulated mistakes; 1,241 found, taught, checked and returned within 8 questions. The 1,820 others:

| Outcome | Cases |
|---|---:|
| Found, taught, checked and returned, but after more than 8 questions | 728 |
| Did not find the gap | 706 |
| Did not get back to the original question after the check | 190 |
| No fresh, unaided check passed after the lesson | 100 |
| No fitting lesson | 96 |

In 624 of the 1,820 the simulated learner could not answer at least one question it was asked, which is a limit of the rehearsal.

This study is about the first row: 728 recoveries that work and are too long.

## What a slow recovery spends its questions on

The scorer needs three questions: the one that exposes the slip, one fresh unaided check after the fitting lesson, and the original question again. The 728 slow recoveries take 14.1 on average (most often 11 to 13).

| Stage | Questions per case | What they are |
|---|---:|---|
| Before the slip shows | 2.9 | 1.7 on other skills, 0.9 on the original question's own skill, 0.4 on the slip's skill with numbers where the slip does not show |
| The question that exposes the slip | 1.0 | |
| **Between the slip showing and the fitting lesson** | **5.7** | **2.3 more on the same skill (1.8 of them answered wrong again), 3.5 on other skills** |
| After the fitting lesson | 4.1 | the check, 2.0 further questions on the same skill, 0.1 on other skills, and the return |
| Returns to the original question before the lesson | 0.3 | answered wrong again |

### The largest block: after the slip has already shown

- In 616 of 728 cases the learner is asked the slip's own skill again before any lesson, and gets it wrong again 1.8 times on average. The commonest shapes between the exposing question and the lesson are "wrong again, other skills, wrong again" (153 cases), "wrong again, other skills, wrong twice more, one right" (105) and "wrong twice more" (71).
- In 556 of 728 cases other skills are asked in that gap: 3.5 questions per case over all 728, mostly the slip skill's prerequisites (place value in tens 372 questions, large numbers 322, addition 292, times tables 292, equal groups 224, addition with regrouping 188, integers 172). **In 555 of those 556 cases every one of those questions was answered right.**

### A lesson that does not fit, shown first

In 157 cases a lesson on another skill is shown before the fitting one, and 11.1 questions pass from that lesson to the fitting lesson. The commonest:

| Shown first | Fitting lesson | Cases | Questions lost |
|---|---|---:|---:|
| unit fractions | fraction comparison | 18 | 6.0 |
| unit conversions | computing with measures | 18 | 14.0 |
| place value in tens | addition with regrouping | 17 | 7.9 |
| long division | multi-digit multiplication | 16 | 6.0 |
| pattern rules (three times) | times tables | 15 | 20.0 |
| the coordinate plane | transformations | 13 | 9.6 |
| place value in tens | large numbers | 10 | 8.0 |

### After the fitting lesson

The usual endings are "one right, the check, one more right, return" (248 cases), "one right, the check, return" (240) and "the check, two more right, return" (98).

## What each change would be worth

Estimates: each line removes the named questions from the recorded run and assumes the rest of the run is unchanged. A real change has to be rehearsed to get the real figure.

| If these questions were not asked | Slow cases that would be within 8 |
|---|---:|
| Everything between the slip showing and the fitting lesson | 463 of 728 |
| Other-skill and own-skill questions before the slip shows | 168 |
| The questions that follow a lesson that does not fit | 152 |
| Other-skill questions before the slip shows | 103 |
| Extra same-skill questions after the lesson (not the check or the return) | 80 |

## What this points to

1. **Teach when the slip has shown.** Once a probe on a skill is answered wrong unaided, asking that skill again before teaching costs 2.3 questions and the learner fails 1.8 of them. This is the single largest saving and it is also the part a child would feel most.
2. **Check prerequisites after the lesson fails, not before it.** The prerequisite questions between the slip and the lesson cost 3.5 questions and were all answered right in 555 of 556 cases where they were asked.
3. **Order of the first lesson.** 157 cases teach a neighbouring skill first.

Points 1 and 2 together are the 463.

## What this study cannot tell

- Every simulated learner has exactly one slip. A prerequisite check therefore always looks wasted here. A real child may have a deeper gap, so point 2 is an argument for moving the prerequisite walk to after a failed check, not for removing it.
- The 8-question budget is the scorer's. A recovery of 11 questions that ends with the child solving the original question still helped the child.
- Carry and borrow slips that end as "did not find the gap" are not in the 728. Relabelling experiments (#485) showed many of them become slow recoveries of this same shape once the regrouping skill is probed, so the same two changes should reach part of the 706, but that was not measured here.
