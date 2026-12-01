'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

process.env.LLM_API_KEY = '';
const { createApp } = require('../server');

let server;
let base;
test.before(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/missions`;
});
test.after(() => server.close());

function post(id, body) {
  return fetch(`${base}/${id}/turn`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('mission opener returns the episode question, cast voice and required terms', async () => {
  const response = await fetch(`${base}/office-01-002`);
  assert.equal(response.status, 200);
  const opener = await response.json();
  assert.ok(opener.reply && opener.partner.voice);
  assert.deepEqual(opener.mustUse, [
    { id: 'expr:xin-xu', term: '心虚' },
    { id: 'expr:hu-nong', term: '糊弄' },
  ]);
});

test('demo turns score spoken variants and retain history without calling an LLM', async () => {
  const first = await post('office-01-001', { history: [], userText: '我先去套个近乎。' });
  assert.equal(first.status, 200);
  const turn = await first.json();
  assert.equal(turn.demo, true);
  assert.match(turn.reply, /演示/);
  assert.ok(turn.usedNow.includes('expr:tao-jin-hu'));

  const second = await post('office-01-001', {
    history: [
      { role: 'user', text: '我先去套个近乎。' },
      { role: 'partner', text: turn.reply },
    ],
    userText: '我当时还算沉住了气。',
  });
  const result = await second.json();
  assert.equal(result.turnNumber, 2);
  assert.deepEqual(result.usedNow, ['expr:chen-zhu-qi']);
  assert.ok(result.usedSoFar.includes('expr:tao-jin-hu'));
});

test('invalid histories and unknown episodes return JSON client errors', async () => {
  assert.equal((await fetch(`${base}/missing-001`)).status, 404);
  assert.equal((await post('office-01-001', { history: [null], userText: '你好' })).status, 400);
  assert.equal((await post('office-01-001', { history: [], userText: ' ' })).status, 400);
});
