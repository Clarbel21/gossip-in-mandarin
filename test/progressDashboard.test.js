'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const model = import('../web/src/progress/model.mjs');
const today = '2026-12-01';
const learner = {
  version: 2,
  level: 5,
  episodesDone: ['demo-001'],
  episodeFeedback: { 'demo-001': { rating: 'ok', at: '2026-11-30T05:00:00Z' } },
  streak: { current: 3, lastDay: '2026-11-30' },
  expressions: {
    explicit: { interval: 7, reviews: 3, usedInSpeech: 3, lastUsed: '2026-11-30' },
    curriculum: { interval: 6, reviews: 3, usedInSpeech: 1 },
    fallback: { interval: 7, reviews: 2, usedInSpeech: 0 },
    unknown: { interval: 0, reviews: 0, usedInSpeech: 1 },
  },
  placement: { sample: 'Private transcript' },
};

test('dashboard distinguishes saved, solid and spoken expressions by HSK level', async () => {
  const { createProgressModel, pathToHsk7 } = await model;
  const local = createProgressModel(
    [{ id: 'demo-001', level: 5, targets: [{ id: 'explicit', level: 7 }, { id: 'fallback' }, { id: 'curriculum' }] }],
    [{ id: 'explicit', level: 5 }, { id: 'curriculum', level: 6 }],
  );
  const summary = local(learner, today);
  assert.deepEqual(summary.byLevel, [
    { level: 5, saved: 1, solid: 0, spoken: 0 },
    { level: 6, saved: 1, solid: 0, spoken: 1 },
    { level: 7, saved: 1, solid: 1, spoken: 1 },
    { level: null, saved: 1, solid: 0, spoken: 1 },
  ]);
  assert.equal(summary.spoken, 3);
  assert.equal(summary.uses, 5);
  assert.equal(summary.streak, 3);
  assert.equal(local(learner, '2026-12-02').streak, 0);
  assert.equal(summary.report.counts.spoken, 2);
  assert.deepEqual(pathToHsk7(summary.report), { completed: 1, met: 1 });
});

test('path starts at the confirmed level and finishes at HSK 7', async () => {
  const { createProgressModel, pathToHsk7 } = await model;
  const local = createProgressModel([], []);
  const fresh = { ...learner, episodesDone: [], expressions: {}, streak: { current: 0, lastDay: '' } };
  assert.deepEqual(local(fresh, today).byLevel, []);
  assert.deepEqual(pathToHsk7(local(fresh, today).report), { completed: 0, met: 0 });
  assert.deepEqual(pathToHsk7(local({ ...fresh, level: 6 }, today).report), { completed: 4, met: 0 });
  assert.deepEqual(pathToHsk7(local({ ...fresh, level: 7 }, today).report), { completed: 8, met: 4 });
});

test('progress sends a minimal personalized snapshot through POST', async () => {
  const { createProgressModel, fetchProgress } = await model;
  const report = createProgressModel([], [])(learner, today).report;
  const { signal } = new AbortController();
  const result = await fetchProgress(learner, today, signal, async (url, options) => {
    assert.equal(url, '/api/progress');
    assert.equal(options.method, 'POST');
    assert.equal(options.signal, signal);
    const payload = JSON.parse(options.body);
    assert.equal(payload.today, today);
    assert.deepEqual(payload.state.episodeFeedback, learner.episodeFeedback);
    assert.deepEqual(payload.state.expressions.explicit, { interval: 7, reviews: 3, usedInSpeech: 3 });
    assert.equal(payload.state.placement, undefined);
    assert.equal(payload.state.streak, undefined);
    return { ok: true, json: async () => report };
  });
  assert.deepEqual(result, report);
});

test('failed or invalid API responses leave the local dashboard usable', async () => {
  const { createProgressModel, fetchProgress } = await model;
  for (const request of [
    async () => { throw new Error('offline'); },
    async () => ({ ok: false }),
    async () => ({ ok: true, json: async () => ({ level: 5 }) }),
    async () => ({ ok: true, json: async () => { throw new SyntaxError('HTML response'); } }),
  ]) {
    assert.equal(await fetchProgress(learner, today, undefined, request), null);
  }
  assert.equal(createProgressModel([], [])(learner, today).spoken, 3);
});
