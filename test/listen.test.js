'use strict';

// The microphone keeps going through pauses and stops when the speaker has finished.

const test = require('node:test');
const assert = require('node:assert/strict');

const load = () => import('../web/src/tts/listen.mjs');

/** A recogniser we drive by hand. */
function fake() {
  const rec = {
    starts: 0,
    stops: 0,
    start() { rec.starts++; rec.onstart?.(); },
    stop() { rec.stops++; rec.onend?.(); },
    hear(...parts) { rec.onresult({ resultIndex: 0, results: parts.map((t) => Object.assign([{ transcript: t }], { isFinal: false })) }); },
  };
  return rec;
}

test('a pause in the middle of the sentence does not end the recording', async (t) => {
  const { listen } = await load();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const rec = fake();
  const ended = [];
  listen(rec, { pause: 2500, onEnd: (s) => ended.push(s) });
  rec.hear('我妈又要');
  t.mock.timers.tick(2000);
  assert.equal(rec.stops, 0);
  rec.hear('我妈又要', '给我介绍对象了');
  t.mock.timers.tick(2400);
  assert.deepEqual(ended, []);
  t.mock.timers.tick(200);
  assert.deepEqual(ended, ['我妈又要给我介绍对象了']);
});

test('when the browser stops early it is started again and nothing is lost', async (t) => {
  const { listen } = await load();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const rec = fake();
  const ended = [];
  let shown = '';
  listen(rec, { onText: (s) => { shown = s; }, onEnd: (s) => ended.push(s) });
  rec.hear('我妈又要');
  rec.onerror({ error: 'no-speech' });
  rec.onend();
  assert.equal(rec.starts, 2);
  rec.hear('给我介绍对象了');
  assert.equal(shown, '我妈又要给我介绍对象了');
  t.mock.timers.tick(3000);
  assert.deepEqual(ended, ['我妈又要给我介绍对象了']);
  assert.equal(rec.starts, 2);
});

test('it ends at once when the sentence is complete, on stop, and on a real error', async (t) => {
  const { listen } = await load();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const ended = [];
  const a = fake();
  listen(a, { isComplete: (s) => s === '好的', onEnd: (s) => ended.push(s) });
  a.hear('好的');
  t.mock.timers.tick(350);
  const b = fake();
  const mic = listen(b, { onEnd: (s) => ended.push(s) });
  b.hear('等');
  mic.stop();
  const c = fake();
  const errors = [];
  listen(c, { onError: (e) => errors.push(e), onEnd: (s) => ended.push(s) });
  c.onerror({ error: 'not-allowed' });
  c.onend();
  t.mock.timers.tick(20000);
  assert.deepEqual(ended, ['好的', '等', '']);
  assert.deepEqual(errors, ['not-allowed']);
  assert.equal(c.starts, 1);
});

test('silence from the start gives up after a while, even if the browser never answers', async (t) => {
  const { listen } = await load();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const rec = fake();
  rec.stop = () => {};
  const ended = [];
  listen(rec, { patience: 12000, onEnd: (s) => ended.push(s) });
  t.mock.timers.tick(12000);
  t.mock.timers.tick(1500);
  assert.deepEqual(ended, ['']);
});

test('half a sentence is not enough to be graded', async () => {
  const { saidEnough } = await load();
  const sentence = '我妈又要给我介绍对象了，我都不想去。';
  assert.equal(saidEnough('我们又要', sentence), false);
  assert.equal(saidEnough('我妈又要给我介绍队长了我都不想去', sentence), true);
});
