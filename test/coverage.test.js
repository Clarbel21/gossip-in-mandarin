'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildCoverage, pickFocus } = require('../server/coverage');

const vocab = [
  { word: '宿舍', pinyin: 'sùshè', en: 'dorm', level: 5 },
  { word: '消息', pinyin: 'xiāoxi', en: 'news', level: 5 },
  { word: '尴尬', pinyin: 'gāngà', en: 'awkward', level: 5 },
  { word: '敷衍', pinyin: 'fūyǎn', en: 'perfunctory', level: 6 },
  { word: '嘛', pinyin: 'ma', en: 'particle', level: 6 },
  { word: '来头', pinyin: 'láitou', en: 'background', level: 6 },
];
const grammar = [
  { id: 'g5-a', name: 'A', summary: 'a', level: 5 },
  { id: 'g6-b', name: 'B', summary: 'b', level: 6 },
];
const episodes = [
  { lines: [{ text: '他回宿舍了，消息也不回。' }], targets: [{ term: '敷衍' }], focus: { words: [], grammar: ['g5-a'] } },
];

test('coverage counts words that appear in lines or target terms, and tagged grammar', () => {
  const c = buildCoverage({ episodes, vocab, grammar });
  assert.equal(c.words[5].covered, 2);
  assert.equal(c.words[5].total, 3);
  assert.deepEqual(c.words[5].uncovered.map((w) => w.word), ['尴尬']);
  assert.equal(c.words[6].covered, 1);
  assert.equal(c.grammar[5].covered, 1);
  assert.deepEqual(c.grammar[6].uncovered.map((g) => g.id), ['g6-b']);
});

test('pickFocus picks only uncovered items, prefers multi-character words, and is deterministic', () => {
  const c = buildCoverage({ episodes, vocab, grammar });
  const a = pickFocus(c, { level: 6, seed: 'uni-01-4', words: { 5: 2, 6: 1 }, grammar: 2 });
  const b = pickFocus(c, { level: 6, seed: 'uni-01-4', words: { 5: 2, 6: 1 }, grammar: 2 });
  assert.deepEqual(a, b);
  assert.deepEqual(a.words.map((w) => w.word).sort(), ['尴尬', '来头']);
  assert.deepEqual(a.grammar.map((g) => g.id), ['g6-b']);
});

test('focusLevel stays on HSK 5 until most HSK 5 words and grammar are covered', () => {
  const { focusLevel } = require('../server/coverage');
  const cov = (w5, g5) => ({ words: { 5: { covered: w5, total: 100 } }, grammar: { 5: { covered: g5, total: 10 } } });
  assert.equal(focusLevel(cov(10, 2)), 5);
  assert.equal(focusLevel(cov(90, 5)), 5);
  assert.equal(focusLevel(cov(60, 10)), 5);
  assert.equal(focusLevel(cov(85, 9)), 6);
});

test('pickFocus in the HSK 5 phase picks only HSK 5 words and grammar', () => {
  const c = buildCoverage({ episodes: [], vocab, grammar });
  const f = pickFocus(c, { level: 5, seed: 'x' });
  assert.ok(f.words.length > 0);
  assert.ok(f.words.every((w) => w.level === 5));
  assert.ok(f.grammar.every((g) => g.level === 5));
});
