'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { openLearnerStore, SqliteUnavailableError } = require('../server/learnerStore');
let skipSqlite = false;
try {
  openLearnerStore(':memory:').close();
} catch (error) {
  if (!(error instanceof SqliteUnavailableError)) throw error;
  skipSqlite = 'Optional SQLite driver unavailable';
}

const passphrase = 'test-only study phrase';
process.env.LEARNER_SYNC_PASSPHRASE = passphrase;
process.env.LEARNER_DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
process.env.LLM_API_KEY = '';
const { createApp } = require('../server');

const card = {
  firstSeen: '2026-12-01T08:00:00Z',
  due: '2026-12-02',
  interval: 1,
  ease: 2.5,
  reviews: 1,
  lapses: 0,
  usedInSpeech: 1,
};
const state = {
  version: 2,
  level: 5,
  expressions: { 'expr:shuo-bu-ding': card },
  episodesDone: ['office-01-001'],
  streak: { current: 1, lastDay: '2026-12-01' },
};

let server;
let base;
test.before(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/learner`;
});
test.after(() => server.close());

function request(route, { method = 'GET', cookie, body } = {}) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(`${base}/${route}`, { method, headers, body: JSON.stringify(body) });
}

async function login() {
  const response = await request('session', { method: 'POST', body: { passphrase } });
  assert.equal(response.status, 204);
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Strict/i);
  assert.ok(!cookie.includes(passphrase));
  return cookie.split(';')[0];
}

test(
  'progress needs a legitimate session and rejects invalid payloads',
  { skip: skipSqlite },
  async () => {
    assert.equal((await request('state')).status, 401);
    assert.equal(
      (await request('state', { method: 'PUT', body: { revision: 0, state } })).status,
      401,
    );
    assert.equal(
      (await request('session', { method: 'POST', body: { passphrase: 'wrong' } })).status,
      401,
    );
    const cookie = await login();
    const forged = cookie.slice(0, -1) + (cookie.endsWith('A') ? 'B' : 'A');
    assert.equal((await request('state', { cookie: forged })).status, 401);
    const invalid = await request('state', {
      method: 'PUT',
      cookie,
      body: { revision: 0, state: { version: 2 } },
    });
    assert.equal(invalid.status, 400);
    const logout = await request('session', { method: 'DELETE', cookie });
    assert.equal(logout.status, 204);
    assert.match(logout.headers.get('set-cookie'), /^gim_session=;/);
  },
);

test(
  'two sessions share progress and stale revisions cannot replace it',
  { skip: skipSqlite },
  async () => {
    const laptop = await login();
    const phone = await login();
    const initial = await request('state', { cookie: laptop });
    assert.equal(initial.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await initial.json(), { revision: 0, state: null });
    const write = await request('state', {
      method: 'PUT',
      cookie: laptop,
      body: { revision: 0, state },
    });
    assert.equal(write.status, 200);
    assert.deepEqual(await write.json(), { revision: 1, state });
    const synced = await request('state', { cookie: phone });
    assert.deepEqual(await synced.json(), { revision: 1, state });
  const next = await fetch(`${base.replace('/learner', '')}/episodes/next`, {
    method: 'POST',
    headers: { Cookie: phone, 'Content-Type': 'application/json' },
    body: JSON.stringify({ seriesId: 'office-01' }),
  });
  assert.equal(next.status, 200);
  assert.equal((await next.json()).episode.id, 'office-01-002');
    const stale = await request('state', {
      method: 'PUT',
      cookie: phone,
      body: { revision: 0, state: { ...state, episodesDone: [] } },
    });
    assert.equal(stale.status, 409);
    assert.deepEqual(await (await request('state', { cookie: laptop })).json(), {
      revision: 1,
      state,
    });
  },
);

test('SQLite retains state after closing and reopening the database', { skip: skipSqlite }, (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'gim-learner-'));
  const filename = path.join(directory, 'test.sqlite');
  t.after(() => {
    fs.unlinkSync(filename);
    fs.rmdirSync(directory);
  });
  const first = openLearnerStore(filename);
  try {
    assert.deepEqual(first.write(0, state), { revision: 1, state });
  } finally {
    first.close();
  }
  const reopened = openLearnerStore(filename);
  try {
    assert.deepEqual(reopened.read(), { revision: 1, state });
    assert.equal(reopened.write(0, state), null);
  } finally {
    reopened.close();
  }
});

test('offline merge preserves progress from both devices and is replay-safe', async () => {
  const { mergeLearner } = await import('../web/src/state/mergeLearner.mjs');
  const local = { ...state, expressions: { ...state.expressions, 'expr:tao-jin-hu': card } };
  const newer = { ...card, reviews: 2, lapses: 1, due: '2026-12-01', interval: 0 };
  const remote = {
    ...state,
    expressions: { 'expr:shuo-bu-ding': newer },
    episodesDone: ['office-01-002'],
  };
  const merged = mergeLearner(local, remote);
  assert.deepEqual(merged.episodesDone, ['office-01-001', 'office-01-002']);
  assert.deepEqual(merged.expressions['expr:shuo-bu-ding'], newer);
  assert.deepEqual(merged.expressions['expr:tao-jin-hu'], card);
  assert.deepEqual(mergeLearner(merged, remote), merged);
});

test('synced progress retains the latest manual level and placement fields', async () => {
  const { mergeLearner } = await import('../web/src/state/mergeLearner.mjs');
  const earlier = {
    ...state,
    level: 6,
    levelHistory: [{ level: 6, at: '2026-12-01', reason: 'placement' }],
  };
  const later = {
    ...state,
    levelHistory: [{ level: 5, at: '2026-12-02', reason: 'manual' }],
    episodeFeedback: { 'office-01-001': { rating: 'ok', at: '2026-12-02T08:00:00Z' } },
    placement: {
      takenAt: '2026-12-01T08:00:00Z',
      clips: [{ level: 5, correct: 2, rating: 'ok' }],
      suggested: 5,
    },
    settings: { supportMode: true },
  };
  const result = mergeLearner(earlier, later);
  assert.equal(result.level, 5);
  assert.deepEqual(result.placement, later.placement);
  assert.deepEqual(result.episodeFeedback, later.episodeFeedback);
  assert.equal(result.settings.supportMode, true);
  assert.equal(require('../server/learnerStore').validateLearner(result), true);
});

test('lesson XP validates and merges per day without losing XP', async () => {
  const { validateLearner } = require('../server/learnerStore');
  const { mergeLearner } = await import('../web/src/state/mergeLearner.mjs');
  const a = { ...state, xp: { total: 40, byDay: { '2026-12-10': 25, '2026-12-11': 15 } } };
  const b = { ...state, xp: { total: 30, byDay: { '2026-12-11': 30 }, dailyGoal: 50 } };
  assert.ok(validateLearner(a), JSON.stringify(validateLearner.errors));
  assert.ok(validateLearner(b), JSON.stringify(validateLearner.errors));
  const merged = mergeLearner(a, b);
  assert.deepEqual(merged.xp, { total: 40, byDay: { '2026-12-10': 25, '2026-12-11': 30 }, dailyGoal: 50 });
  assert.ok(validateLearner(merged));
  assert.ok(!validateLearner({ ...state, xp: { total: -1, byDay: {} } }));
});

test('learner state accepts HSK drill word ids next to expression ids', () => {
  const { validateLearner } = require('../server/learnerStore');
  const ok = { ...state, expressions: { ...state.expressions, 'hsk:胡同儿': card, 'hsk:从而': card } };
  assert.ok(validateLearner(ok), JSON.stringify(validateLearner.errors));
  assert.ok(!validateLearner({ ...state, expressions: { 'hsk:abc': card } }));
});
