'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../server');

let server;
let base;
test.before(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
test.after(() => server.close());

const post = (route, body) =>
  fetch(`${base}/${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

test('placement exposes all three clips, scores original indices and leaves speech unscored', async () => {
  const response = await fetch(`${base}/placement`);
  const { clips } = await response.json();
  assert.deepEqual(
    clips.map(({ level }) => level),
    [5, 6, 7],
  );
  assert.ok(clips.every(({ questions }) => questions.every((q) => !Object.hasOwn(q, 'answer'))));
  const answers = [5, 6, 7].map((level) => ({
    level,
    rating: 'ok',
    answers: require(`../content/placement/hsk${level}.json`).questions.map(({ answer }) => answer),
  }));
  const result = await post('placement', { clips: answers, sample: '换成我的话……' });
  assert.equal(result.status, 200);
  const report = await result.json();
  assert.equal(report.suggested, 7);
  assert.equal(report.placement.sample, '换成我的话……');
  assert.equal((await post('placement', { clips: [answers[1]] })).status, 400);

  const failFirst = await post('placement', {
    clips: [{ ...answers[0], rating: 'hard' }, ...answers.slice(1)],
  });
  const stopped = await failFirst.json();
  assert.equal(stopped.supportMode, true);
  assert.equal(stopped.placement.clips.length, 1);
});

test('progress GET returns fresh counts and POST scores a client snapshot', async () => {
  const fresh = await (await fetch(`${base}/progress`)).json();
  assert.equal(fresh.counts.episodes, 0);
  const result = await post('progress', {
    state: {
      version: 2,
      level: 5,
      episodesDone: ['office-01-001'],
      expressions: { 'expr:chen-zhu-qi': { usedInSpeech: 1, reviews: 3, interval: 7 } },
      episodeFeedback: { 'office-01-001': { rating: 'ok', at: '2026-12-01T08:00:00Z' } },
    },
  });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('cache-control'), 'no-store');
  const { counts, readiness } = await result.json();
  assert.equal(counts.episodes, 1);
  assert.equal(counts.spoken, 1);
  assert.equal(counts.solid, 1);
  assert.equal(readiness.B, true);
  assert.equal((await post('progress', { state: {} })).status, 400);
});
