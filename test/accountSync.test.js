'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const load = () => import('../web/src/state/cloud.mjs');

function memory() {
  const data = new Map();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  };
}

/** A tiny stand-in for the account service: one user, one row. */
function service() {
  const s = { row: null, tokens: 0, valid: '', refresh: '', calls: [], refreshStatus: 200 };
  const reply = (status, body) => ({ ok: status < 300, status, json: async () => body });
  const session = () => {
    s.tokens += 1;
    s.valid = `access-${s.tokens}`;
    s.refresh = `refresh-${s.tokens}`;
    return {
      access_token: s.valid,
      refresh_token: s.refresh,
      expires_in: 3600,
      user: { id: 'u1', email: 'a@example.com' },
    };
  };
  s.fetch = async (url, { method, headers, body }) => {
    const { pathname, searchParams: q } = new URL(url);
    const data = body && JSON.parse(body);
    s.calls.push(`${method} ${pathname} ${q.get('select') ?? ''}`.trim());
    if (pathname.endsWith('/token')) {
      if (q.get('grant_type') === 'password') {
        return data.password === 'right'
          ? reply(200, session())
          : reply(400, { error_code: 'invalid_credentials' });
      }
      if (s.refreshStatus !== 200) return reply(s.refreshStatus, {});
      return data.refresh_token === s.refresh ? reply(200, session()) : reply(400, {});
    }
    if (pathname.endsWith('/signup')) {
      return reply(200, { id: 'u1', email: data.email, identities: s.taken ? [] : [{}] });
    }
    if (pathname.endsWith('/user')) return reply(200, { id: 'u1', email: 'a@example.com' });
    if (pathname.endsWith('/logout')) return reply(204, {});
    if (headers.Authorization !== `Bearer ${s.valid}`) return reply(401, {});
    if (method === 'GET') return reply(200, s.row ? [structuredClone(s.row)] : []);
    if (method === 'POST') {
      if (s.row) return reply(409, {});
    } else if (q.get('revision') !== `eq.${s.row?.revision}`) return reply(200, []);
    s.row = data;
    return reply(200, [{ revision: data.revision }]);
  };
  return s;
}

async function setup() {
  const { createCloud } = await load();
  const server = service();
  const clock = { now: 0 };
  const device = (storage = memory()) =>
    createCloud({
      url: 'https://x.test',
      key: 'public',
      storage,
      fetch: server.fetch,
      now: () => clock.now,
    });
  return { server, clock, device };
}

test('two devices share progress and a stale save is refused', async () => {
  const { server, device } = await setup();
  const laptop = device();
  const phone = device();
  assert.equal(await laptop.read(), null);
  assert.equal(server.calls.length, 0, 'signed out: nothing is sent');
  await laptop.signIn('a@example.com', 'right');
  assert.deepEqual(await laptop.read(), { revision: 0, state: null });
  assert.equal(await laptop.write(0, { n: 1 }), 'saved');
  await phone.signIn('a@example.com', 'right');
  assert.equal(await phone.write(0, { n: 9 }), 'conflict');
  assert.equal((await phone.read()).state.n, 1);
  assert.equal(await phone.write(1, { n: 2 }), 'saved');
  assert.equal(server.row.revision, 2);
});

test('unchanged progress is not downloaded again', async () => {
  const { server, device } = await setup();
  const laptop = device();
  await laptop.signIn('a@example.com', 'right');
  await laptop.write(0, { n: 1 });
  server.calls.length = 0;
  assert.equal((await laptop.read()).state.n, 1);
  assert.deepEqual(server.calls, ['GET /rest/v1/learner_state revision']);
  server.row = { revision: 5, state: { n: 5 } };
  assert.equal((await laptop.read()).state.n, 5);
});

test('a sign-in renews itself once, survives an outage and ends when refused', async () => {
  const { server, clock, device } = await setup();
  const storage = memory();
  const phone = device(storage);
  await phone.signIn('a@example.com', 'right');
  clock.now = 4000 * 1000;
  await Promise.all([phone.read(), phone.read()]);
  assert.equal(server.tokens, 2);
  clock.now *= 3;
  server.refreshStatus = 503;
  await assert.rejects(phone.read());
  assert.ok(phone.account(), 'an outage does not sign you out');
  server.refreshStatus = 400;
  assert.equal(await phone.read(), null);
  assert.equal(phone.account(), null);
});

test('signing out during a renewal stays signed out', async () => {
  const { clock, device } = await setup();
  const phone = device();
  await phone.signIn('a@example.com', 'right');
  clock.now = 4000 * 1000;
  const reading = phone.read();
  await phone.signOut();
  assert.equal(await reading, null);
  assert.equal(phone.account(), null);
});

test('sign-in problems come back as messages for the learner', async () => {
  const { device } = await setup();
  await assert.rejects(device().signIn('a@example.com', 'wrong'), /邮箱或密码不对/);
});

test('email links are read from the address', async () => {
  const { readEmailLink } = await load();
  assert.equal(readEmailLink(''), null);
  const tail = '#access_token=t&refresh_token=r&expires_in=3600&type=';
  const tokens = { token: 't', refreshToken: 'r', expiresIn: 3600 };
  assert.deepEqual(readEmailLink(`${tail}recovery`), { kind: 'recovery', ...tokens });
  assert.deepEqual(readEmailLink(`${tail}signup`), { kind: 'confirmed', ...tokens });
  assert.deepEqual(readEmailLink('#error=x&error_code=otp_expired'), { kind: 'expired' });
});

test("a confirmation link signs in only the browser that asked, never into someone else's account", async () => {
  const { device } = await setup();
  const link = { kind: 'confirmed', token: 'mail', refreshToken: 'r', expiresIn: 3600 };
  const other = device();
  assert.equal(await other.acceptLink(link), false);
  assert.equal(other.account(), null);
  const asked = device();
  assert.equal(await asked.signUp('A@example.com', 'long-enough', 'https://app.test/'), 'check-email');
  assert.equal(asked.pendingEmail(), 'A@example.com');
  assert.equal(await asked.acceptLink(link), true);
  assert.equal(asked.account().email, 'a@example.com');
  assert.equal(asked.pendingEmail(), '');
});

test('signing up again with the right password just signs in', async () => {
  const { server, device } = await setup();
  server.taken = true;
  const phone = device();
  assert.equal(await phone.signUp('a@example.com', 'right', 'https://app.test/'), 'signed-in');
  await assert.rejects(device().signUp('a@example.com', 'wrong', 'https://app.test/'), /已经有账号了，但密码不对/);
});

test('key order does not count as a change', async () => {
  const { sameState } = await load();
  assert.ok(sameState({ a: 1, b: { c: [1, 2], d: 2 } }, { b: { d: 2, c: [1, 2] }, a: 1 }));
  assert.ok(!sameState({ a: [1, 2] }, { a: [2, 1] }));
  assert.ok(!sameState({ a: 1 }, null));
});

test('studying on a second device before it syncs keeps the streak', async () => {
  const { mergeLearner } = await import('../web/src/state/mergeLearner.mjs');
  const at = (current, lastDay) => ({
    version: 2,
    level: 5,
    expressions: {},
    episodesDone: [],
    streak: { current, lastDay },
  });
  const merge = (a, b) => mergeLearner(a, b).streak.current;
  const laptop = at(9, '2026-12-23');
  assert.equal(merge(laptop, at(1, '2026-12-24')), 10);
  assert.equal(merge(at(1, '2026-12-24'), laptop), 10);
  assert.equal(merge(at(10, '2026-12-24'), laptop), 10, 'merging again adds nothing');
  assert.equal(merge(laptop, at(1, '2026-12-25')), 1, 'a missed day still resets it');
  assert.equal(merge(laptop, at(0, '')), 9);
});
