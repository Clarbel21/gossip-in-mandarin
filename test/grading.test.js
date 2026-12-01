'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { createGrader, episodeExclusions, loadGrader } = require('../server/grading');

const fixture = path.join(__dirname, 'fixtures', 'hsk30.json');
const grade = loadGrader(fixture);

test('advanced spoken idioms contribute character weight per nonoverlapping occurrence', () => {
  const create = createGrader(
    ['我', '拆', '台', '了'].map((word) => ({ word, level: 1 })),
    { spoken: [{ term: '拆台', level: 6 }, { term: '拆台了', level: 7 }, { term: '我', level: 5 }] },
  );
  const result = create('我拆台了。又拆台。', 5);
  // 3 + 2 characters from the two idioms, plus 1 unknown 又 and 1 known 我.
  assert.equal(result.challengeShare, 6 / 7);
  assert.deepEqual(result.unknown, ['又']);
  assert.equal(result.knownCoverage, 6 / 7);
  assert.equal(create('我拆台了', 5, { exclude: ['拆台'] }).challengeShare, 0);
});

function withoutTimestamp(result) {
  const { gradedAt, ...report } = result;
  assert.equal(new Date(gradedAt).toISOString(), gradedAt);
  return report;
}

test('three level-1 words are fully covered and punctuation is ignored', () => {
  assert.deepEqual(withoutTimestamp(grade('我喜欢苹果。', 1)), {
    knownCoverage: 1,
    challengeShare: 0,
    coverageByLevel: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1 },
    aboveLevel: [],
    unknown: [],
  });
});

test('three level-1 words, one level-5 word and one advanced word', () => {
  assert.deepEqual(withoutTimestamp(grade('我喜欢苹果。尴尬！敷衍！', 5)), {
    knownCoverage: 0.8,
    challengeShare: 0.2,
    coverageByLevel: { 1: 0.6, 2: 0.6, 3: 0.6, 4: 0.6, 5: 0.8, 6: 0.8, 7: 1 },
    aboveLevel: ['敷衍'],
    unknown: [],
  });
});

test('unknown words lower coverage and repeated words count per occurrence', () => {
  assert.deepEqual(withoutTimestamp(grade('苹果、苹果、香蕉，香蕉。OK 2026', 4)), {
    knownCoverage: 2 / 6,
    challengeShare: 4 / 6,
    coverageByLevel: Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((level) => [level, 2 / 6])),
    aboveLevel: [],
    unknown: ['香', '蕉'],
  });
});

test('empty Chinese input and missing vocabulary have explicit results', () => {
  assert.deepEqual(withoutTimestamp(grade('OK 123！', 5)), {
    knownCoverage: 0,
    challengeShare: 0,
    coverageByLevel: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
    aboveLevel: [],
    unknown: [],
  });
  assert.throws(
    () => loadGrader(path.join(__dirname, 'missing.json')),
    /Could not load HSK vocabulary/,
  );
  assert.throws(() => grade('苹果', 8), /Target level/);
});

test('challenge share uses a fixed HSK 5 cutoff after exclusions', () => {
  const result = grade('我、尴尬、来头、敷衍、敷衍、蕉、小林。OK 2026', 7, {
    exclude: ['敷衍', '小林'],
  });
  assert.equal(result.challengeShare, 2 / 4);
  assert.equal(result.knownCoverage, 3 / 4);
  assert.deepEqual(result.aboveLevel, []);
  assert.deepEqual(result.unknown, ['蕉']);
  assert.equal(grade('我、敷衍、敷衍', 7).challengeShare, 2 / 3);
});

test('这人来头不小啊 counts 来头 as one above-level word', () => {
  const result = grade('这人来头不小啊', 5);
  assert.equal(result.knownCoverage, 5 / 6);
  assert.deepEqual(result.aboveLevel, ['来头']);
  assert.deepEqual(result.unknown, []);
});

test('我这个月房租刚交完 finds known words in the verb-complement pair', () => {
  const result = grade('我这个月房租刚交完', 5);
  assert.equal(result.knownCoverage, 1);
  assert.deepEqual(result.unknown, []);
});

test('八字还没一撇的事，传来传去… grades the repeated verb and skips the supplied target', () => {
  const result = grade('八字还没一撇的事，传来传去…', 3, { exclude: ['八字还没一撇'] });
  assert.equal(result.knownCoverage, 4 / 6);
  assert.deepEqual(result.aboveLevel, ['传']);
  assert.deepEqual(result.unknown, []);
});

test('你心里不发毛吗 reunites 发毛 across ICU word boundaries', () => {
  const result = grade('你心里不发毛吗', 5);
  assert.equal(result.knownCoverage, 4 / 5);
  assert.deepEqual(result.aboveLevel, ['发毛']);
  assert.deepEqual(result.unknown, []);
});

test('episode exclusions resolve review IDs and remove selected terms and names', () => {
  const episode = require('./fixtures/grading-episode.json');
  const series = require('./fixtures/grading-series.json');
  const expressions = require('./fixtures/grading-expressions.json');
  const exclude = episodeExclusions(episode, { series, expressions });
  assert.deepEqual(exclude, ['尴尬', '敷衍', '小林', '丽丽', 'Kevin']);
  assert.deepEqual(episodeExclusions(episode), ['尴尬', '小林']);
  assert.equal(grade('小林，丽丽和Kevin：尴尬！敷衍！苹果', 5, { exclude }).knownCoverage, 0.5);

  const result = spawnSync(
    process.execPath,
    [
      path.join(__dirname, '../scripts/grade.js'),
      path.join(__dirname, 'fixtures/grading-episode.json'),
      '--vocab',
      fixture,
      '--series',
      path.join(__dirname, 'fixtures/grading-series.json'),
      '--expressions',
      path.join(__dirname, 'fixtures/grading-expressions.json'),
    ],
    { encoding: 'utf8' },
  );
  assert.equal(result.status, 0, result.error?.message || result.stderr);
  assert.deepEqual(
    withoutTimestamp(JSON.parse(result.stdout)),
    withoutTimestamp(
      grade(episode.lines.map(({ text }) => text).join('\n'), episode.level, { exclude }),
    ),
  );
});

test('office-01/002 skips unresolved review IDs and excludes known review terms', () => {
  const first = require('../content/episodes/office-01/001.json');
  const episode = require('../content/episodes/office-01/002.json');
  const targetsAndCast = [...episode.targets.map(({ term }) => term), ...episode.cast.map(({ name }) => name)];
  assert.ok(episode.reviewTargets.includes('expr:shuo-bu-ding'));
  assert.deepEqual(episodeExclusions(episode), targetsAndCast);
  const termsById = new Map(first.targets.map(({ id, term }) => [id, term]));
  const reviewed = episode.reviewTargets.map((id) => termsById.get(id)).filter(Boolean);
  assert.ok(reviewed.includes('说不定'));
  assert.deepEqual(episodeExclusions(episode, { termsById }), [
    ...episode.targets.map(({ term }) => term), ...reviewed, ...episode.cast.map(({ name }) => name),
  ]);
});
