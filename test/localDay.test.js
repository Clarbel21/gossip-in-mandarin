'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const load = () => import('../web/src/state/day.mjs');

function inZone(zone, run) {
  const before = process.env.TZ;
  process.env.TZ = zone;
  try {
    run();
  } finally {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  }
}

test('the day changes at midnight on the device, not at 8am', async () => {
  const { localDay } = await load();
  inZone('Asia/Hong_Kong', () => {
    assert.equal(localDay(new Date('2027-01-05T23:59:59')), '2027-01-05');
    assert.equal(localDay(new Date('2027-01-06T00:00:00')), '2027-01-06');
    assert.equal(localDay(new Date('2027-01-06T07:30:00')), '2027-01-06');
  });
  inZone('America/Los_Angeles', () => {
    assert.equal(localDay(new Date('2027-01-05T20:00:00')), '2027-01-05');
  });
});

test('review dates count from the device day, across months and clock changes', async () => {
  const { localDayAfter } = await load();
  inZone('Asia/Hong_Kong', () => {
    assert.equal(localDayAfter(1, new Date('2027-01-31T07:00:00')), '2027-02-01');
    assert.equal(localDayAfter(0, new Date('2027-01-31T00:05:00')), '2027-01-31');
  });
  inZone('America/New_York', () => {
    assert.equal(localDayAfter(1, new Date('2027-03-13T23:30:00')), '2027-03-14');
    assert.equal(localDayAfter(2, new Date('2027-03-13T23:30:00')), '2027-03-15');
  });
});

test('an evening then an early morning keeps the streak; a missed day resets it', async () => {
  const { nextStreak } = await load();
  inZone('Asia/Hong_Kong', () => {
    let streak = nextStreak({ current: 0, lastDay: '' }, new Date('2027-01-05T07:00:00'));
    assert.deepEqual(streak, { current: 1, lastDay: '2027-01-05' });
    streak = nextStreak(streak, new Date('2027-01-05T21:00:00'));
    assert.equal(streak.current, 1);
    streak = nextStreak(streak, new Date('2027-01-06T07:00:00'));
    assert.deepEqual(streak, { current: 2, lastDay: '2027-01-06' });
    // The old UTC days broke here: 7am on the 6th, then 9am on the 7th.
    streak = nextStreak(streak, new Date('2027-01-07T09:00:00'));
    assert.equal(streak.current, 3);
    assert.equal(nextStreak(streak, new Date('2027-01-09T09:00:00')).current, 1);
  });
});

test('flying west never resets the streak', async () => {
  const { nextStreak } = await load();
  inZone('America/Los_Angeles', () => {
    const streak = { current: 9, lastDay: '2027-01-06' };
    assert.deepEqual(nextStreak(streak, new Date('2027-01-05T20:00:00')), streak);
  });
});

test('a streak saved as a UTC day by the old version survives the update', async () => {
  const { nextStreak } = await load();
  // Studied at 7am on the 24th; the old version stored the 23rd.
  const streak = { current: 5, lastDay: '2026-12-23' };
  inZone('Asia/Hong_Kong', () => {
    assert.equal(nextStreak(streak, new Date('2026-12-25T09:00:00')).current, 6);
    assert.equal(nextStreak(streak, new Date('2026-12-26T09:00:00')).current, 1);
  });
  inZone('America/New_York', () => {
    assert.equal(nextStreak(streak, new Date('2026-12-25T09:00:00')).current, 1);
  });
});

test('the web app never takes a calendar day from UTC', () => {
  const root = path.join(__dirname, '..', 'web', 'src');
  const offenders = fs
    .readdirSync(root, { recursive: true })
    .filter((file) => /\.(tsx?|mjs)$/.test(file))
    .filter((file) => /toISOString\(\)\s*\.\s*slice/.test(fs.readFileSync(path.join(root, file), 'utf8')));
  assert.deepEqual(offenders, []);
});
