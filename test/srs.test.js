'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const scheduler = import('../server/srs/index.mjs');
const fresh = Object.freeze({
  firstSeen: '2026-11-29T08:00:00Z',
  due: '2026-11-29',
  interval: 0,
  ease: 2.5,
  reviews: 0,
  lapses: 0,
  usedInSpeech: 0,
});

test('first successful review uses Zcode’s initial intervals', async () => {
  const { schedule } = await scheduler;
  assert.deepEqual(schedule(fresh, 'good', '2026-11-29'), {
    ...fresh,
    interval: 1,
    reviews: 1,
    due: '2026-11-30',
  });
  assert.equal(schedule(fresh, 'hard', '2026-11-29').interval, 1);
  const easy = schedule(fresh, 'easy', '2026-11-29');
  assert.equal(easy.interval, 3);
  assert.equal(easy.due, '2026-12-02');
});

test('intervals grow with successive good grades and hard grows more slowly', async () => {
  const { schedule } = await scheduler;
  const first = schedule(fresh, 'good', '2026-11-29');
  const second = schedule(first, 'good', first.due);
  const third = schedule(second, 'good', second.due);
  assert.deepEqual([first.interval, second.interval, third.interval], [1, 3, 8]);
  assert.equal(schedule(third, 'hard', third.due).interval, 10);
});

test('a lapse resets the interval and a relearned card restarts at one day', async () => {
  const { schedule } = await scheduler;
  const card = { ...fresh, interval: 10, reviews: 4, lapses: 1 };
  const lapsed = schedule(card, 'again', '2026-11-29');
  assert.deepEqual(lapsed, {
    ...card,
    interval: 0,
    ease: 2.3,
    reviews: 5,
    lapses: 2,
    due: '2026-11-29',
  });
  assert.equal(schedule(lapsed, 'good', lapsed.due).interval, 1);
});

test('again and hard respect the 1.3 ease floor', async () => {
  const { schedule } = await scheduler;
  for (const grade of ['again', 'hard']) {
    assert.equal(schedule({ ...fresh, ease: 1.35 }, grade, '2026-11-29').ease, 1.3);
  }
});

test('each confirmed speech use adds one day without mutating the card', async () => {
  const { recordSpeechUse, schedule } = await scheduler;
  const card = Object.freeze(schedule(fresh, 'good', '2026-11-29'));
  const used = recordSpeechUse(card, '2026-11-29', '2026-11-29T08:05:00Z');
  assert.deepEqual(used, {
    ...card,
    usedInSpeech: 1,
    lastUsed: '2026-11-29T08:05:00Z',
    interval: 2,
    due: '2026-12-01',
  });
  assert.equal(recordSpeechUse(used, '2026-12-10', '2026-12-10T08:05:00Z').due, '2026-12-11');
  assert.equal(schedule(used, 'good', used.due).usedInSpeech, 1);
});

test('dueToday includes overdue cards and calendar math includes leap day', async () => {
  const { dueToday, schedule } = await scheduler;
  const next = schedule(fresh, 'good', '2028-02-28');
  assert.equal(next.due, '2028-02-29');
  assert.deepEqual(
    dueToday(
      { expressions: { overdue: fresh, today: next, future: { ...next, due: '2028-03-01' } } },
      '2028-02-29',
    ),
    ['overdue', 'today'],
  );
});
