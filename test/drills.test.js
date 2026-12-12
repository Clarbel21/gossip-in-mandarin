'use strict';

// HSK drills (contracts §9): every HSK 5, 6 and 7–9 word the stories don't use has
// a drill, and every HSK 7–9 grammar point is in a story or a grammar drill, so the
// app teaches 100% of all three bands. Each drill is well formed.
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildCoverage, appCoverage, loadVocab, loadGrammar, loadDrills, loadGrammarDrills, isOfficial } = require('../server/coverage');
const { listEpisodes } = require('../server/episodeLibrary');

const drills = loadDrills();
const grammarDrills = loadGrammarDrills();
const vocab = loadVocab();
const grammar = loadGrammar();

function checkShape(d, label) {
  for (const k of ['pinyin', 'meaningEn', 'example', 'exampleEn']) assert.ok(d[k] && d[k].trim(), `${label} needs ${k}`);
  assert.ok(d.example.includes(d.term), `${label}: example must contain the term`);
  assert.ok(d.example.length <= 40, `${label}: example too long`);
  assert.ok(['neutral', 'written'].includes(d.register), `${label}: register`);
}

// A few HSK 5/6 drills predate the official flag (data/vocab/SOURCE.md) and stay as
// harmless extras; every HSK 7–9 drill must be on the official list.
test('every word drill is a real HSK 5/6/7–9 word with an example that uses it', () => {
  const byWord = new Map(vocab.filter((w) => [5, 6, 7].includes(w.level)).map((w) => [w.word, w]));
  const ids = new Set();
  for (const d of drills) {
    assert.equal(d.id, `hsk:${d.term}`);
    assert.ok(!ids.has(d.id), `duplicate ${d.id}`);
    ids.add(d.id);
    const v = byWord.get(d.term);
    assert.ok(v, `${d.term} is not an HSK 5/6/7–9 word`);
    assert.equal(d.level, v.level, `${d.term} level`);
    if (d.level === 7) assert.ok(isOfficial(v), `${d.term} is not on the official HSK 7–9 list`);
    checkShape(d, d.term);
  }
});

test('every grammar drill is an HSK 7–9 grammar point', () => {
  const byId = new Map(grammar.filter((g) => g.level === 7).map((g) => [g.id, g]));
  const ids = new Set();
  for (const d of grammarDrills) {
    assert.equal(d.id, `gram:${d.grammarId}`);
    assert.ok(!ids.has(d.id), `duplicate ${d.id}`);
    ids.add(d.id);
    assert.ok(byId.has(d.grammarId), `${d.grammarId} is not an HSK 7–9 grammar point`);
    assert.equal(d.level, 7);
    checkShape(d, d.grammarId);
  }
});

test('stories + drills cover 100% of HSK 5, 6 and 7–9 words and grammar', async () => {
  const story = buildCoverage({ episodes: await listEpisodes(), vocab, grammar });
  const app = appCoverage(story, drills, grammarDrills);
  for (const level of [5, 6, 7]) {
    assert.deepEqual(app[level].uncovered.map((w) => w.word), [], `HSK ${level} words with no story and no drill`);
    assert.deepEqual(app[level].grammar.uncovered.map((g) => g.id), [], `HSK ${level} grammar with no story and no drill`);
  }
});
