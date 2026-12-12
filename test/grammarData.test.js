'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const grammar = require('../data/curriculum/grammar.json');

const countByLevel = (level) => grammar.filter((point) => point.level === level);

test('grammar.json contains the complete official HSK 5, HSK 6 and HSK 7–9 lists', () => {
  assert.equal(countByLevel(5).length, 71);
  assert.equal(countByLevel(6).length, 67);
  assert.equal(countByLevel(4).length, 24);
  assert.equal(countByLevel(7).length, 148);
  assert.equal(grammar.length, 310);
  // HSK 7–9 rows keep their official row number (426–573), one entry each.
  const nos = countByLevel(7).map((point) => point.officialNo);
  assert.deepEqual(nos, Array.from({ length: 148 }, (_, i) => 426 + i));
});

test('every grammar point has a unique, level-prefixed id and a unique name', () => {
  const ids = grammar.map((point) => point.id);
  const names = grammar.map((point) => point.name);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(names).size, names.length);
  for (const point of grammar) {
    assert.match(point.id, new RegExp(`^g${point.level}-[a-z0-9-]+$`), point.id);
  }
});

test('every grammar point has our own one-line summary and a level index link', () => {
  for (const point of grammar) {
    assert.ok(point.name.trim(), point.id);
    assert.ok(point.nameEn.trim(), point.id);
    assert.ok(point.cgwName.trim(), point.id);
    assert.match(point.summary, /[\u3400-\u9fff]/, point.id);
    assert.ok(!point.summary.includes('\n'), point.id);
    assert.ok(point.summary.length >= 8, point.id);
    const levelIndex = `https://resources.allsetlearning.com/chinese/grammar/HSK${point.level}_grammar_points`;
    const fallbackIndex = 'https://resources.allsetlearning.com/chinese/grammar/C1_grammar_points';
    assert.ok(point.link === levelIndex || (point.level === 7 && point.link === fallbackIndex), point.id);
  }
});
