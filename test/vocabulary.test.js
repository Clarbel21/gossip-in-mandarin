'use strict';

const test = require('node:test');
const assert = require('node:assert');
const {
  CURATED_EXPRESSIONS,
  selectCuratedExpressions,
  detectUsedExpressions,
} = require('../server/vocabulary');

test('curated vocabulary is original app data with enough choices', () => {
  assert.ok(CURATED_EXPRESSIONS.length >= 8);
  for (const item of CURATED_EXPRESSIONS) {
    assert.ok(item.term && item.pinyin && item.meaningZh && item.example);
  }
});

test('selection accepts only curated unique terms and caps at five', () => {
  const terms = CURATED_EXPRESSIONS.slice(0, 6).map((item) => item.term);
  const selected = selectCuratedExpressions([terms[0], terms[0], ...terms.slice(1), '不存在']);
  assert.equal(selected.length, 5);
  assert.equal(new Set(selected.map((item) => item.term)).size, 5);
});

test('used-expression detection records exact expressions in learner speech', () => {
  const expressions = CURATED_EXPRESSIONS.slice(0, 3);
  const used = detectUsedExpressions(`这真的说不过去，不过我心里有数。`, expressions);
  assert.deepEqual(used, ['说不过去']);
});
