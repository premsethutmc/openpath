// Run after the family Dockerfile's Year build. Only the account and its synthetic ledger are fixtures.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { question } from '../../packages/learning/src/content.ts';
import { boardFor } from '../../packages/learning/src/curricula.ts';
import { make, learnerState } from '../../packages/learning/src/session.ts';
import { rehearse, slipById } from '../../packages/learning/src/lab/rehearsal.ts';

test('the family practice recovery uses the live diagnostic immediately when the topic revision lacks approval', async () => {
  const learner = '00000000-0000-4000-8000-000000000470';
  const skill = 'MATH.trigonometry.identities';
  const qid = 'gen:ansecpt:4,1,0,0';
  const year = '2026-27';
  const at = new Date().toISOString();
  const enrol = make.enrol({ learnerId: learner, sessionId: 'synthetic-setup', at }, 10, year, boardFor('tn', 10));
  const attempts = rehearse(qid, slipById('trigSameConjugate')).run.events.filter(e => e.record === 'attempt').slice(0, 1);
  assert.equal(attempts.length, 1);
  const events = [enrol, ...attempts.map(e => ({ ...e, learnerId: learner }))];
  const release = learnerState(learner, events, Date.now()).release;
  const bundle = new URL('../dist-english/year/', import.meta.url);
  const js = await readFile(new URL('app.js', bundle), 'utf8');
  assert.ok(!js.includes('OPENPATH_INTERNAL_TOPIC_DEMO'));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    await page.route('**/*', async route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/year/' || /^\/year\/[a-zA-Z0-9_.-]+$/.test(path)) {
        const file = path.slice(6) || 'index.html';
        return route.fulfill({ path: new URL(file, bundle).pathname });
      }
      const reply = json => route.fulfill({ json });
      if (path === '/api/account/') return reply({ authenticated: true, accounts: true });
      if (path === '/api/pupils/') return reply({ pupils: [{ id: learner, display_name: 'Synthetic learner' }] });
      if (path.endsWith('/events/')) {
        if (route.request().method() === 'POST') {
          const event = route.request().postDataJSON().event;
          events.push(event);
          return route.fulfill({ status: 201, json: { count: events.length, at: event.at } });
        }
        return reply({ count: events.length, events });
      }
      return route.fulfill({ status: 404, json: {} });
    });
    const cursor = 'openpath.curriculum-practice@1:' + [learner, year, release.hash, skill].join(':');
    await page.addInitScript(({ cursor, qid, response }) => {
      localStorage.setItem(cursor, JSON.stringify({ qid, hint: false, fb: { qid, response, right: false } }));
    }, { cursor, qid, response: attempts[0].response });
    await page.goto('http://family.test/year/?practice=curriculum&stage=practice&skill=' + skill + '&learner=' + learner);
    await page.getByRole('button', { name: 'Find out what went wrong' }).click({ timeout: 25000 });
    await page.getByText(question('gen:ansecpt:3,2,1,3').prompt, { exact: true }).waitFor();
    assert.ok(!events.some(e => e.context === 'topic-check:' + qid));
    assert.ok(!events.some(e => e.record === 'teach' && e.strategy === 'reciprocal_pair'));
  } finally { await browser.close(); }
});
