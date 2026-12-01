'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const modelPromise = import('../web/src/progress/model.mjs');
const levelsPromise = import('../server/levels/index.mjs');

const today = '2026-12-01';

function fixture() {
  const card = (overrides) => ({
    firstSeen: '2026-11-20T08:00:00Z',
    due: '2026-12-10',
    interval: 1,
    ease: 2.5,
    reviews: 1,
    lapses: 0,
    usedInSpeech: 0,
    ...overrides,
  });
  const state = {
    version: 2,
    level: 5,
    episodesDone: ['office-01-001', 'office-01-002'],
    expressions: {
      'expr:aa': card({ reviews: 4, interval: 7, usedInSpeech: 1, lapses: 1, due: '2026-12-02', lastUsed: '2026-11-30T08:00:00Z' }),
      'expr:bb': card({ reviews: 3, interval: 3, due: '2026-12-03' }),
      'expr:cc': card({ reviews: 1, due: '2026-11-30' }),
    },
    episodeFeedback: {
      'office-01-001': { rating: 'ok', at: '2026-11-30T08:00:00Z' },
      'office-01-002': { rating: 'hard', at: '2026-12-01T08:00:00Z' },
    },
    streak: { current: 3, lastDay: today },
  };
  const episodes = [
    { id: 'office-01-001', level: 5, title: 'One', targets: [{ id: 'expr:aa', level: 5 }] },
    { id: 'office-01-002', level: 5, title: 'Two', targets: [{ id: 'expr:bb' }] },
    { id: 'office-01-003', level: 6, title: 'Three', targets: [{ id: 'expr:cc', level: 6 }] },
  ];
  const spoken = [
    { id: 'expr:aa', level: 5 },
    { id: 'expr:bb', level: 5 },
    { id: 'expr:cc', level: 6 },
  ];
  return { state, episodes, spoken };
}

test('local level index matches the API index', async () => {
  const model = await modelPromise;
  const { buildLevelIndex } = await levelsPromise;
  const { episodes, spoken } = fixture();
  assert.deepEqual(model.buildIndex(episodes, spoken), buildLevelIndex(episodes, spoken));
});

test('local progress reproduces the API response for the dashboard cases', async () => {
  const model = await modelPromise;
  const { progress } = await levelsPromise;
  const { state, episodes, spoken } = fixture();
  const index = model.buildIndex(episodes, spoken);
  assert.deepEqual(model.localProgress(state, index, { today }), progress(state, index, { today }));

  const readyState = {
    ...state,
    episodesDone: Array.from({ length: 8 }, (_, i) => `office-01-${String(i + 1).padStart(3, '0')}`),
  };
  const expressions = {};
  for (let i = 0; i < 20; i++) {
    expressions[`expr:${i}`] = {
      reviews: 3, interval: 7, usedInSpeech: 1, lapses: 0,
      due: '2026-12-10', firstSeen: '2026-11-01T08:00:00Z', ease: 2.5,
    };
  }
  readyState.expressions = expressions;
  readyState.episodeFeedback = {
    'office-01-001': { rating: 'ok', at: '2026-11-30T08:00:00Z' },
  };
  const readyIndex = model.buildIndex([], Object.keys(expressions).map((id) => ({ id, level: 5 })));
  readyIndex.episodeLevels = Object.fromEntries(readyState.episodesDone.map((id) => [id, 5]));
  assert.deepEqual(
    model.localProgress(readyState, readyIndex, { today }),
    progress(readyState, readyIndex, { today }),
  );

  const top = { ...state, level: 7 };
  assert.deepEqual(model.localProgress(top, index, { today }), progress(top, index, { today }));
});

test('dashboard shows levels, speech use, streak, due cards and the HSK 7 path', async () => {
  const model = await modelPromise;
  const { state, episodes, spoken } = fixture();
  const index = model.buildIndex(episodes, spoken);
  const api = model.localProgress(state, index, { today });
  const view = model.buildDashboard({
    learner: state, progress: api, index, episodes,
    terms: { 'expr:aa': '说白了', 'expr:bb': '说到底', 'expr:cc': '趁' },
    today,
  });

  assert.deepEqual(view.byLevel.map(({ level, known, spoken: said, available }) => [level, known, said, available]), [
    [5, 2, 1, 2],
    [6, 1, 0, 1],
    [7, 0, 0, 0],
  ]);
  assert.equal(view.speechUse.total, 3);
  assert.equal(view.speechUse.used, 1);
  assert.equal(view.speechUse.never, 2);
  assert.equal(view.speechUse.recent[0].term, '说白了');
  assert.deepEqual(view.streak, { current: 3, lastDay: today, activeToday: true });
  assert.equal(view.episodes.total, 2);
  assert.deepEqual(view.episodes.withTitles.map(({ title }) => title), ['One', 'Two']);
  assert.equal(view.due, 1);

  assert.equal(view.readiness.passed, 1);
  assert.equal(view.pathTo7.percent, 13);
  assert.equal(view.pathTo7.next, 6);
  assert.deepEqual(view.pathTo7.steps.map(({ signals }) => signals), [1, 0, 0]);
  assert.deepEqual(view.signals.map(({ key, passed }) => [key, passed]), [
    ['A', false], ['B', true], ['C', false], ['D', false],
  ]);
  assert.match(view.signals[0].detail, /2\/8/);
  assert.equal(view.source, null);
});

test('top band shows a finished path and no next level', async () => {
  const model = await modelPromise;
  const { state, episodes, spoken } = fixture();
  const index = model.buildIndex(episodes, spoken);
  const top = { ...state, level: 7 };
  const view = model.buildDashboard({ learner: top, progress: model.localProgress(top, index, { today }), index, today });
  assert.equal(view.pathTo7.percent, 100);
  assert.equal(view.pathTo7.next, null);
  assert.equal(view.suggestion, null);
});
