'use strict';

// HSK word drills (contracts §9): every HSK 5/6 word the stories don't use has a
// drill, so the app teaches 100% of both lists. Each drill is well formed.
const test = require('node:test');
const assert = require('node:assert/strict');
const { buildCoverage, appCoverage, loadVocab, loadGrammar, loadDrills } = require('../server/coverage');
const { listEpisodes } = require('../server/episodeLibrary');

const drills = loadDrills();
const vocab = loadVocab();

test('every drill is a real HSK 5/6 word with an example that uses it', () => {
  const byWord = new Map(vocab.filter((w) => w.level === 5 || w.level === 6).map((w) => [w.word, w]));
  const ids = new Set();
  for (const d of drills) {
    assert.equal(d.id, `hsk:${d.term}`);
    assert.ok(!ids.has(d.id), `duplicate ${d.id}`);
    ids.add(d.id);
    const v = byWord.get(d.term);
    assert.ok(v, `${d.term} is not an HSK 5/6 word`);
    assert.equal(d.level, v.level, `${d.term} level`);
    for (const k of ['pinyin', 'meaningEn', 'example', 'exampleEn']) assert.ok(d[k] && d[k].trim(), `${d.term} needs ${k}`);
    assert.ok(d.example.includes(d.term), `${d.term}: example must contain the word`);
    assert.ok(d.example.length <= 40, `${d.term}: example too long`);
    assert.ok(['neutral', 'written'].includes(d.register), `${d.term}: register`);
  }
});

test('stories + drills cover 100% of HSK 5 and HSK 6 words', async () => {
  const story = buildCoverage({ episodes: await listEpisodes(), vocab, grammar: loadGrammar() });
  const app = appCoverage(story, drills);
  for (const level of [5, 6]) {
    assert.deepEqual(app[level].uncovered.map((w) => w.word), [], `HSK ${level} words with no story and no drill`);
  }
});
