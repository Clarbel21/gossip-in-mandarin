'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { loadGrader } = require('../server/grading');

const fixture = path.join(__dirname, 'fixtures', 'hsk30.json');
const grade = loadGrader(fixture);

test('three level-1 words are fully covered and punctuation is ignored', () => {
  assert.deepEqual(grade('我喜欢苹果。', 1), {
    coverageByLevel: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1 },
    aboveLevel: [],
    unknown: [],
  });
});

test('three level-1 words, one level-5 word and one advanced word', () => {
  assert.deepEqual(grade('我喜欢苹果。尴尬！敷衍！', 5), {
    coverageByLevel: { 1: 0.6, 2: 0.6, 3: 0.6, 4: 0.6, 5: 0.8, 6: 0.8, 7: 1 },
    aboveLevel: ['敷衍'],
    unknown: [],
  });
});

test('unknown words lower coverage and repeated words count per occurrence', () => {
  assert.deepEqual(grade('苹果、苹果、香蕉，香蕉。OK 2026', 4), {
    coverageByLevel: { 1: 0.5, 2: 0.5, 3: 0.5, 4: 0.5, 5: 0.5, 6: 0.5, 7: 0.5 },
    aboveLevel: [],
    unknown: ['香蕉'],
  });
});

test('empty Chinese input and missing vocabulary have explicit results', () => {
  assert.deepEqual(grade('OK 123！', 5), {
    coverageByLevel: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
    aboveLevel: [],
    unknown: [],
  });
  assert.throws(() => loadGrader(path.join(__dirname, 'missing.json')), /Could not load HSK vocabulary/);
  assert.throws(() => grade('苹果', 8), /Target level/);
});

test('CLI uses the Episode v2 level and the configured vocabulary path', () => {
  const result = spawnSync(
    process.execPath,
    [
      path.join(__dirname, '../scripts/grade.js'),
      path.join(__dirname, 'fixtures/grading-episode.json'),
      '--vocab',
      fixture,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.error?.message || result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), grade('我喜欢苹果。\n尴尬！敷衍！', 5));
});
