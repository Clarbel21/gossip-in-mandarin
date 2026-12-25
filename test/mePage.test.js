'use strict';

// 我的: medals, live streak, avatar sync, and the road to the next level.

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateLearner } = require('../server/learnerStore');

const card = {
  firstSeen: '2026-12-20T08:00:00Z', due: '2026-12-26', interval: 7, ease: 2.5,
  reviews: 3, lapses: 0, usedInSpeech: 1,
};
const cards = (n, extra = {}) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`expr:a${i}`, { ...card, ...extra }]));
const state = {
  version: 2, level: 5, expressions: {}, episodesDone: [], streak: { current: 0, lastDay: '' },
};

test('medals are grey at the start, then step up', async () => {
  const { medals } = await import('../web/src/progress/medals.mjs');
  assert.ok(medals(state).every((m) => m.tier === 0 && m.value === 0));
  const got = Object.fromEntries(medals({
    ...state, level: 7, bestStreak: 8, streak: { current: 1, lastDay: '2026-12-25' },
    expressions: { ...cards(14), 'hsk:从而': card }, episodesDone: ['flat-01-001', 'flat-01-002', 'uni-01-001'],
  }).map((m) => [m.id, m]));
  assert.deepEqual([got.episodes.tier, got.episodes.target, got.episodes.note], [1, 10, '听完 10 期升级']);
  assert.equal(got.collector.value, 14);
  assert.equal(got.speaking.value, 15);
  assert.equal(got.shows.value, 2);
  assert.equal(got.streak.tier, 2, 'a broken streak keeps its medal');
  assert.equal(got.graduate.target, null);
});

test('a streak shows as 0 once a day was missed', async () => {
  const { liveStreak } = await import('../web/src/state/day.mjs');
  const streak = { current: 5, lastDay: '2027-01-10' };
  assert.equal(liveStreak(streak, new Date('2027-01-10T20:00:00')), 5);
  assert.equal(liveStreak(streak, new Date('2027-01-11T20:00:00')), 5);
  assert.equal(liveStreak(streak, new Date('2027-01-12T20:00:00')), 0);
  assert.equal(liveStreak(state.streak), 0);
});

test('the later avatar and the longer best streak survive a sync', async () => {
  const { mergeLearner } = await import('../web/src/state/mergeLearner.mjs');
  const a = { ...state, bestStreak: 9, avatar: { id: 'susu', mood: 'smug', at: '2026-12-25T08:00:00Z' } };
  const b = { ...state, bestStreak: 4, avatar: { id: 'akai', mood: 'laughing', at: '2026-12-25T09:00:00Z' } };
  for (const merged of [mergeLearner(a, b), mergeLearner(b, a)]) {
    assert.equal(merged.avatar.id, 'akai');
    assert.equal(merged.bestStreak, 9);
    assert.ok(validateLearner(merged), JSON.stringify(validateLearner.errors));
  }
  assert.ok(!('avatar' in mergeLearner(state, state)));
});

test('the retention goal is only full when the level-up rule holds', async () => {
  const { buildDashboard, localProgress } = await import('../web/src/progress/model.mjs');
  const goal = (solid, weak) => {
    const expressions = { ...cards(solid) };
    for (let i = 0; i < weak; i++) expressions[`expr:b${i}`] = { ...card, interval: 1 };
    const learner = { ...state, expressions };
    const index = { episodeLevels: {}, expressionLevels: Object.fromEntries(Object.keys(expressions).map((id) => [id, 5])) };
    const progress = localProgress(learner, index);
    const { value, target } = buildDashboard({ learner, progress, index, today: '2026-12-25' }).nextLevel.find((g) => g.key === 'D');
    assert.equal(value >= target, progress.readiness.D, `${solid} solid, ${weak} weak`);
  };
  for (const [solid, weak] of [[0, 0], [12, 0], [12, 3], [15, 0], [15, 10], [40, 5]]) goal(solid, weak);
});
