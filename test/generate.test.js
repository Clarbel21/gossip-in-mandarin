'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { generateEpisode } = require('../scripts/generate');
const { checkGate } = require('../server/agents/episodeWriter');
const episode = require('../content/episodes/office-01/001.json');

test('retries once with the gate feedback and reuses the plan (no new showrunner call)', async () => {
  const reports = [0.069, 0.07];
  const seen = [];
  const writer = async ({ difficultyFeedback, outline }) => {
    seen.push({ difficultyFeedback, outline });
    return { episode, outline: { plan: 1 }, gate: checkGate(5, { challengeShare: reports.shift() }) };
  };
  assert.equal(await generateEpisode({}, { writer }), episode);
  assert.equal(seen.length, 2);
  assert.equal(seen[0].difficultyFeedback, undefined);
  assert.equal(seen[0].outline, undefined);
  assert.match(seen[1].difficultyFeedback, /too easy/);
  assert.deepEqual(seen[1].outline, { plan: 1 });
});

test('fails after two rejected drafts and reports the last gate reason', async () => {
  let calls = 0;
  const writer = async () => {
    calls++;
    return { episode, gate: checkGate(5, { challengeShare: 0.14 }) };
  };
  await assert.rejects(generateEpisode({}, { writer }), /after 2 attempts: too hard/);
  assert.equal(calls, 2);
});

test('rejects invalid and ungraded output without retrying', async () => {
  let calls = 0;
  const invalid = async () => {
    calls++;
    return { episode: { ...episode, lines: [] }, gate: { ok: true } };
  };
  await assert.rejects(generateEpisode({}, { writer: invalid }), /failed validation/);
  assert.equal(calls, 1);
  await assert.rejects(
    generateEpisode({}, { writer: async () => ({ episode, gate: checkGate(5, {}) }) }),
    /difficulty was not checked/,
  );
});

test('CLI protects existing files and rejects episode numbers outside the series plan', () => {
  const run = (...args) =>
    spawnSync(process.execPath, [path.join(__dirname, '../scripts/generate.js'), ...args], {
      encoding: 'utf8',
      env: { ...process.env, LLM_API_KEY: '' },
    });
  const existing = run('office-01', '1');
  assert.equal(existing.status, 1);
  assert.match(existing.stderr, /already exists/);
  const unplanned = run('office-01', '999');
  assert.equal(unplanned.status, 1);
  assert.match(unplanned.stderr, /has no episode 999/);
  assert.match(run('../office-01', '3').stderr, /Usage/);
});
