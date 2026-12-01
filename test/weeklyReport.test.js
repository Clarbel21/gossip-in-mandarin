'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const weekly = import('../scripts/weekly_report.mjs');
const levels = import('../server/levels/index.mjs');

const today = '2026-12-01';

function fixture() {
  const state = {
    version: 2,
    level: 5,
    episodesDone: ['office-01-001', 'office-01-002'],
    expressions: {
      'expr:aa': { reviews: 4, lapses: 3, usedInSpeech: 0, interval: 2, due: '2026-12-03' },
      'expr:bb': { reviews: 4, lapses: 1, usedInSpeech: 1, interval: 7, due: '2026-12-02' },
      'expr:cc': { reviews: 2, lapses: 0, usedInSpeech: 0, interval: 1, due: '2026-12-05' },
    },
    episodeFeedback: {
      'office-01-001': { rating: 'ok', at: '2026-11-30T08:00:00Z' },
      'office-01-002': { rating: 'hard', at: '2026-12-01T08:00:00Z' },
    },
  };
  const index = {
    episodeLevels: { 'office-01-001': 5, 'office-01-002': 5 },
    expressionLevels: { 'expr:aa': 5, 'expr:bb': 5, 'expr:cc': 5 },
  };
  const terms = { 'expr:aa': '说白了', 'expr:bb': '说到底', 'expr:cc': '趁' };
  return { state, index, terms };
}

test('report covers episodes, learned vs spoken, lapses, four signals and three goals', async () => {
  const { buildReport } = await weekly;
  const { state, index, terms } = fixture();
  const { markdown, snapshot } = buildReport({ state, index, terms, today });

  assert.match(markdown, /# Weekly progress — 2026-12-01/);
  assert.match(markdown, /Done: 2 total \(HSK 5: 2\)/);
  assert.match(markdown, /Rated in the last 7 days: 2 — easy 0, ok 1, hard 1/);
  assert.match(markdown, /Learned \(in bank\): 3 · spoken at least once: 1 \(33%\)/);
  assert.match(markdown, /\| 说白了 \(expr:aa\) \| 3 \| 4 \| 0 \| 2026-12-03 \|/);
  for (const name of [
    'A Listening volume',
    'B Listening comfort',
    'C Speaking',
    'D Retention',
  ]) {
    assert.ok(markdown.includes(name), `missing signal ${name}`);
  }
  assert.match(markdown, /1\/4 signals met/);
  assert.equal(snapshot.readiness.A, false);
  assert.equal(snapshot.readiness.B, true);

  const goals = markdown
    .split('## 3 goals for next week')[1]
    .trim()
    .split('\n')
    .filter((line) => /^\d\./.test(line));
  assert.equal(goals.length, 3);
  assert.match(goals[0], /Say 19 more HSK 5\+ expressions out loud/);
  assert.ok(goals.some((goal) => goal.includes('lapse card')));
});

test('a fresh GET /api/progress snapshot is replaced by signals recomputed from state', async () => {
  const { resolveProgressSnapshot } = await weekly;
  const { progress } = await levels;
  const { state, index } = fixture();
  const freshGet = progress({ level: 5, episodesDone: [], expressions: {} }, {}, { today });

  const stale = resolveProgressSnapshot(state, freshGet, index, today);
  assert.match(stale.note, /recomputed from exported state/);
  assert.equal(stale.snapshot.counts.episodes, 2);
  assert.equal(stale.snapshot.counts.spoken, 1);

  const evaluated = progress(state, index, { today });
  const matching = resolveProgressSnapshot(state, evaluated, index, today);
  assert.equal(matching.note, 'saved /api/progress snapshot');
  assert.equal(matching.snapshot, evaluated);
});

test('report paths stay inside the git-ignored reports folder', async () => {
  const { reportPath } = await weekly;
  const expected = path.join('data', 'private', 'reports', `weekly-${today}.md`);
  const resolved = reportPath(today);
  assert.ok(resolved.endsWith(expected));
  assert.ok(reportPath(today, path.join('data/private/reports', 'custom.md')).endsWith('custom.md'));
  assert.throws(() => reportPath(today, '../leaked.md'), /must stay inside/);
  assert.throws(() => reportPath(today, path.resolve('docs', 'leak.md')), /must stay inside/);
});

test('learner state validation rejects unusable exports', async () => {
  const { assertLearnerState } = await weekly;
  const { state } = fixture();
  assert.doesNotThrow(() => assertLearnerState(state));
  assert.throws(() => assertLearnerState({ ...state, version: 1 }), /version: 2/);
  assert.throws(() => assertLearnerState({ ...state, level: 3 }), /level must be 5, 6 or 7/);
  assert.throws(
    () => assertLearnerState({ ...state, expressions: { bad: { lapses: -1 } } }),
    /invalid lapses/,
  );
});

test('a bank with no lapses says so and goals never exceed three', async () => {
  const { buildReport } = await weekly;
  const { state, index, terms } = fixture();
  for (const card of Object.values(state.expressions)) card.lapses = 0;
  const { markdown } = buildReport({ state, index, terms, today });
  assert.match(markdown, /No lapses recorded yet/);
  assert.equal(
    markdown.split('## 3 goals for next week')[1].trim().split('\n').filter((line) => /^\d\./.test(line))
      .length,
    3,
  );
});
