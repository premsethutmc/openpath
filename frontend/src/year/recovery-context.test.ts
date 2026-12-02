import test from 'node:test';
import assert from 'node:assert/strict';
import { learnerState, make } from '../../../packages/learning/src/session';
import { recovery } from '../../../packages/learning/src/intervention';
import { boardFor } from '../../../packages/learning/src/curricula';
import { useReviewFixture } from '../../../packages/learning/src/evidence';
import type { LearningActivity, LearningRecord } from '../../../packages/learning/src/records';

test('persistent wrong retry teaches its own skill without recursively reopening recovery', () => {
  useReviewFixture({ items: [], all: true, releasedAt: '2020-01-01T00:00:00Z' });
  try {
    const learner = 'recovery-context', session = 'learn:recovery-context:1';
    let now = Date.parse('2026-01-01T00:00:00Z');
    const ctx = () => ({ learnerId: learner, sessionId: session, at: new Date(++now).toISOString() });
    const events: LearningRecord[] = [make.enrol(ctx(), 12, '2026-27', boardFor('cbse', 12)!)];
    // Reduced counterfactual: prerequisites are answered correctly, but the
    // original substitution error persists on the retry. No teaching is forged.
    const responses: [string, string, LearningActivity, string?][] = [
      ['gen:subst:0,1,1,1', '1', 'diagnostic'],
      ['gen:pow:5,4', '625', 'check'], ['gen:pow:5,3', '125', 'practice'],
      ['gen:subst:2,3,2,3', '65/4', 'diagnostic'], ['gen:subst:1,2,1,2', '7/3', 'diagnostic'],
      ['gen:pint:2,4,7,1', '42', 'diagnostic'], ['gen:pint:1,4,11,1', '165/2', 'diagnostic'],
      ['gen:linev:8,2,7', '58', 'diagnostic'], ['gen:linev:6,6,3', '24', 'diagnostic'],
      ['gen:dpow:6,4,3', '648', 'diagnostic'], ['gen:dpow:9,5,3', '3645', 'diagnostic'],
      ['fa-d1', '5/8', 'diagnostic'], ['fa-d2', '3/10', 'diagnostic'],
      ['gen:afletter:3,2,7', '2m + 7', 'diagnostic'], ['gen:afletter:2,10,1', '10n', 'diagnostic'],
      ['mt-d1', '56', 'diagnostic'], ['mt-d2', '42', 'diagnostic'],
      // step-model@1: F(u) ÷ 4 is a true decimal step now (14641 − 1296 = 13345, then 13345 ÷ 4 = 3336.25), so column subtraction, long division and decimal work are supports that are answered right too
      ['gen:aidmul:57,1,14,1', '7.98', 'diagnostic'], ['gen:aidmul:21,2,51,2', '0.1071', 'diagnostic'], ['gen:aidmul:44,2,48,1', '2.112', 'diagnostic'],
      ['gen:adcol3:497,308,0', '805', 'diagnostic'], ['gen:adcol3:725,260,1', '465', 'diagnostic'], ['gen:adcol3:854,670,1', '184', 'diagnostic'],
      ['gen:aiddiv:48,1,25,0', '4.8', 'diagnostic'],
      ['gen:addr:66,15', '81', 'diagnostic'], ['gen:addr:19,37', '56', 'diagnostic'], ['gen:addr:36,18', '54', 'diagnostic'],
      ['gen:acsub2:81,22', '59', 'diagnostic'], ['gen:acsub2:97,58', '39', 'diagnostic'], ['gen:acsub2:81,55', '26', 'diagnostic'],
      ['gen:adexp:6,0,6,5', '6065', 'diagnostic'], ['gen:adexp:0,4,6,7', '467', 'diagnostic'], ['gen:adexp:3,0,4,4', '3044', 'diagnostic'],
      ['gen:aifmul:1,8,9,5,11', '85/99', 'diagnostic'], ['gen:aifmul:2,1,5,11,12', '121/60', 'diagnostic'], ['gen:aifmul:1,4,5,6,7', '54/35', 'diagnostic'],
      ['gen:aeind:5,7,6,19', '507699', 'diagnostic'], ['gen:aeind:3,6,4,14', '306450', 'diagnostic'], ['gen:aeind:5,0,9,8', '500919', 'diagnostic'],
      ['fa-d1', '5/8', 'diagnostic'], ['fa-d2', '3/10', 'diagnostic'],
      ['gen:afletter:3,2,7', '2m + 7', 'diagnostic'], ['gen:afletter:2,10,1', '10n', 'diagnostic'], ['gen:afletter:0,5,1', 'n + 5', 'diagnostic'],
      ['gen:dpow:6,4,3', '648', 'diagnostic'], ['gen:dpow:9,5,3', '3645', 'diagnostic'], ['gen:dpow:6,3,4', '288', 'diagnostic'],
      ['gen:ldiv:65,7', '65', 'diagnostic'], ['gen:ldiv:90,5', '90', 'diagnostic'], ['gen:ldiv:56,5', '56', 'diagnostic'],
      ['gen:agdec:174,129,1', '16.11', 'diagnostic'], ['gen:agdec:77,582,0', '13.52', 'diagnostic'], ['gen:agdec:169,141,1', '15.49', 'diagnostic'],
      ['gen:subst:2,3,2,3', '65/4', 'original', 'recovery:gen:subst:2,3,2,3'],
    ];
    for (const [qid, response, activity, context] of responses) events.push(make.attempt(ctx(), qid, response, activity, { context }));
    const snapshot = structuredClone(events);
    const state = learnerState(learner, events, now, { currentSession: session });
    const r = recovery('gen:subst:2,3,2,3', state.records, state.evidence, now, session);
    assert.equal(r.phase, 'teach');
    assert.equal(r.active, 'MATH.calculus.integration-methods');
    assert.equal(state.module(r.active!).phase, 'recover', 'default historical selection is unchanged');
    const owned = state.module(r.active!, true);
    assert.equal(owned.phase, 'strategy');
    assert.ok(owned.question);
    assert.equal(state.records.teaching.length, 0);
    assert.deepEqual(events, snapshot);
    assert.deepEqual(learnerState(learner, structuredClone(events), now, { currentSession: session }).module(r.active!, true), owned);
  } finally { useReviewFixture(null); }
});
