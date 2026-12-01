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
  const a = pickFocus(c, { level: 5, seed: 'uni-01-4', words: { 5: 2, 6: 1 }, grammar: 2 });
  const b = pickFocus(c, { level: 5, seed: 'uni-01-4', words: { 5: 2, 6: 1 }, grammar: 2 });
  assert.deepEqual(a, b);
  assert.deepEqual(a.words.map((w) => w.word).sort(), ['尴尬', '来头']);
  assert.deepEqual(a.grammar.map((g) => g.id), ['g6-b']);
});
