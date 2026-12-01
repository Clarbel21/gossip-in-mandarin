'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const levels = import('../server/levels/index.mjs');

function fixture({ episodes, ratings, spoken, reviewed, solid }, level = 5) {
  const episodeLevels = {};
  const expressionLevels = {};
  const state = { version: 2, level, expressions: {}, episodesDone: [], episodeFeedback: {} };
  for (let i = 0; i < episodes; i++) {
    const id = `series-${i}`;
    episodeLevels[id] = level;
    state.episodesDone.push(id);
    if (ratings[i])
      state.episodeFeedback[id] = {
        rating: ratings[i],
        at: `2026-12-${String(i + 1).padStart(2, '0')}T08:00:00Z`,
      };
  }
  for (let i = 0; i < Math.max(spoken, reviewed); i++) {
    const id = `expr:${i}`;
    expressionLevels[id] = level;
    state.expressions[id] = {
      reviews: i < reviewed ? 3 : 0,
      interval: i < solid ? 7 : 6,
      usedInSpeech: i < spoken ? 1 : 0,
    };
  }
  return { state, index: { episodeLevels, expressionLevels } };
}

const easy = Array(5).fill('easy');
const standard = {
  episodes: 8,
  ratings: ['ok', 'easy', 'ok', 'hard', 'easy'],
  spoken: 20,
  reviewed: 20,
  solid: 15,
};
const vectors = [
  [{}, [true, true, true, true]],
  [{ episodes: 7 }, [false, true, true, true]],
  [{ ratings: ['hard', 'hard', 'ok', 'ok', 'ok'] }, [true, false, true, true]],
  [{ ratings: easy, spoken: 19 }, [true, true, false, true]],
  [{ ratings: easy, reviewed: 14, solid: 14 }, [true, true, true, false]],
  [{ ratings: easy, solid: 14 }, [true, true, true, false]],
  [
    { episodes: 3, ratings: ['hard', 'hard', 'hard'], spoken: 2, reviewed: 0, solid: 0 },
    [false, false, false, false],
  ],
  [{ ratings: ['easy', 'easy', 'easy'], solid: 16 }, [true, true, true, true]],
];

vectors.forEach(([overrides, expected], i) => {
  test(`readiness vector ${i + 1} from docs/levels.md`, async () => {
    const { readiness } = await levels;
    const { state, index } = fixture({ ...standard, ...overrides });
    const [A, B, C, D] = expected;
    const passed = expected.filter(Boolean).length;
    assert.deepEqual(readiness(state, 5, index), {
      A,
      B,
      C,
      D,
      ready: passed === 4,
      stretch: passed === 3,
    });
  });
});

test('placement matches all five examples and stops on the first failed clip', async () => {
  const { placementResult } = await levels;
  const clip = (level, rating, correct = 2) => ({ level, rating, correct });
  const start = [clip(5, 'easy'), clip(6, 'ok')];
  assert.deepEqual(placementResult([...start, clip(7, 'ok')]), {
    suggested: 7,
    supportMode: false,
  });
  assert.deepEqual(placementResult([...start, clip(7, 'ok', 1)]), {
    suggested: 6,
    supportMode: false,
  });
  assert.deepEqual(placementResult([clip(5, 'ok'), clip(6, 'hard'), clip(7, 'easy')]), {
    suggested: 5,
    supportMode: false,
  });
  assert.deepEqual(placementResult([clip(5, 'hard')]), { suggested: 5, supportMode: true });
  assert.deepEqual(placementResult([clip(5, 'easy', 1)]), { suggested: 5, supportMode: true });
});

test('level 6 uses higher thresholds and excludes ratings from stretch episodes', async () => {
  const { readiness, progress } = await levels;
  const { state, index } = fixture({ ...standard, episodes: 10, spoken: 25 }, 6);
  state.episodesDone.push('stretch');
  state.episodeFeedback.stretch = { rating: 'hard', at: '2026-12-12T00:00:00Z' };
  index.episodeLevels.stretch = 7;
  assert.equal(readiness(state, 6, index).ready, true);
  assert.equal(readiness(state, 7, index).ready, false);
  assert.equal(progress(state, index).counts.hard, 1);
  state.expressions['expr:24'].usedInSpeech = 0;
  assert.equal(readiness(state, 6, index).stretch, true);
});

test('suggestions are opt-in, daily and snoozable; stretch picks every fourth start', async () => {
  const { progress, confirmLevel, snoozeLevelUp, advanceLevelUpSnooze } = await levels;
  const { state, index } = fixture(standard);
  const today = '2026-12-01';
  assert.equal(progress(state, index, { today }).suggestion.level, 6);
  assert.equal(progress(state, index, { today, lastSuggestedOn: today }).suggestion, null);
  const snoozed = snoozeLevelUp(state);
  assert.equal(progress(snoozed, index, { today }).suggestion, null);
  assert.equal(advanceLevelUpSnooze(snoozed, state.episodesDone[0]), snoozed);
  assert.equal(advanceLevelUpSnooze(snoozed, 'next').levelUpSnoozeUntilEpisodes, 2);
  assert.equal(confirmLevel(state, 7, today).level, 7);
  assert.equal(state.level, 5);
  assert.throws(() => confirmLevel(state, 4, today), /Level must be/);

  const stretch = fixture({ ...standard, episodes: 7 });
  stretch.index.episodeLevels.next = 6;
  assert.equal(
    progress(stretch.state, stretch.index, { nextStartNumber: 3 }).stretchEpisodeId,
    null,
  );
  assert.equal(
    progress(stretch.state, stretch.index, { nextStartNumber: 4 }).stretchEpisodeId,
    'next',
  );
  stretch.state.episodesDone.push('next');
  assert.equal(
    progress(stretch.state, stretch.index, { nextStartNumber: 8 }).stretchEpisodeId,
    null,
  );
});

test('three latest hard ratings suggest support or a step down without changing the level', async () => {
  const { progress } = await levels;
  for (const level of [5, 6, 7]) {
    const { state, index } = fixture(
      { ...standard, ratings: ['easy', 'easy', 'hard', 'hard', 'hard'] },
      level,
    );
    const suggestion = progress(state, index).suggestion;
    assert.equal(suggestion.kind, level === 5 ? 'support' : 'ease-off');
    assert.equal(suggestion.level, Math.max(5, level - 1));
    assert.equal(state.level, level);
  }
});

test('expression indexes fall back to curriculum and then episode level', async () => {
  const { buildLevelIndex } = await levels;
  const index = buildLevelIndex(
    [{ id: 'ep', level: 5, targets: [{ id: 'a', level: 7 }, { id: 'b' }, { id: 'c' }] }],
    [
      { id: 'a', level: 5 },
      { id: 'b', level: 6 },
    ],
  );
  assert.deepEqual(index, { episodeLevels: { ep: 5 }, expressionLevels: { a: 7, b: 6, c: 5 } });
});

test('recording feedback is immutable and updates listening comfort', async () => {
  const { recordEpisodeFeedback, readiness } = await levels;
  const { state, index } = fixture({ ...standard, ratings: [] });
  const rated = recordEpisodeFeedback(state, state.episodesDone[0], 'easy', '2026-12-01T08:00:00Z');
  assert.equal(readiness(state, 5, index).B, false);
  assert.equal(readiness(rated, 5, index).B, true);
  assert.deepEqual(state.episodeFeedback, {});
});
