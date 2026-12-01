'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

process.env.LLM_API_KEY = '';
const { createApp } = require('../server');
const reference = require('../content/episodes/office-01/001.json');

let server;
let base;
test.before(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/episodes`;
});
test.after(() => server.close());

test('lists committed episodes in stable ID order without credentials', async () => {
  const response = await fetch(base);
  assert.equal(response.status, 200);
  const { episodes } = await response.json();
  const ids = episodes.map(({ id }) => id);
  assert.ok(ids.includes('office-01-001') && ids.includes('office-01-002'));
  assert.deepEqual(ids, [...ids].sort());
});

test('serves an exact episode and rejects unknown or malformed IDs', async () => {
  const response = await fetch(`${base}/office-01-001`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), reference);
  assert.equal((await fetch(`${base}/office-01-123`)).status, 404);
  assert.equal((await fetch(`${base}/..%2Foffice-01-001`)).status, 404);
});

test('next episode serves the committed library without a generation key', async () => {
  const response = await fetch(`${base}/next`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ seriesId: 'office-01', after: 1 }),
  });
  assert.equal(response.status, 200);
  const { episode, source, personalized } = await response.json();
  assert.equal(episode.id, 'office-01-002');
  assert.equal(source, 'library');
  assert.equal(personalized, false);
});
