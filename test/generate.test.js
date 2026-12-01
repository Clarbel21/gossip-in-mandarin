'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { generateEpisode } = require('../scripts/generate');
const { checkGate } = require('../server/agents/episodeWriter');
const episode = require('../content/episodes/office-01/001.json');

test('retries both sides of the gate and feeds each failure into the next write', async () => {
  const reports = [0.069, 0.131, 0.07];
  const feedback = [];
  const writer = async ({ difficultyFeedback }) => {
    feedback.push(difficultyFeedback);
    const share = reports.shift();
    return { episode, gate: checkGate(5, { challengeShare: share }) };
  };
  assert.equal(await generateEpisode({}, { writer }), episode);
  assert.equal(feedback.length, 3);
  assert.equal(feedback[0], undefined);
  assert.match(feedback[1], /too easy/);
  assert.match(feedback[2], /too hard/);
});

test('fails after three rejected drafts and reports the last gate reason', async () => {
  let calls = 0;
  const writer = async () => {
    calls++;
    return { episode, gate: checkGate(5, { challengeShare: 0.14 }) };
  };
  await assert.rejects(generateEpisode({}, { writer }), /after 3 attempts: too hard/);
  assert.equal(calls, 3);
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
