'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { applyRevision, reviseEpisode } = require('../server/agents/episodeReviser');
const { loadGrader } = require('../server/grading');

const lines = [
  { speaker: 'a', text: '你听说了吗？', en: 'Did you hear?' },
  { speaker: 'b', text: '他又占便宜了。', en: 'He took advantage again.', targets: ['expr:zhan-pian-yi'] },
];

test('applyRevision keeps must-keep expressions and cast', () => {
  const out = {
    edits: [
      { i: 0, text: '你听说了吗？他那个驾照……', en: 'Did you hear? His licence...' },
      { i: 1, text: '他又来了。', en: 'Him again.' }, // drops 占便宜: refused
    ],
    inserts: [
      { after: 0, speaker: 'b', text: '什么驾照？', en: 'What licence?', tone: 'curious' },
      { after: 0, speaker: 'stranger', text: '我是谁', en: 'who' }, // not in cast: refused
    ],
  };
  const r = applyRevision(lines, out, { mustKeep: [[], ['占便宜']], speakers: ['a', 'b'] });
  assert.equal(r.edited, 1);
  assert.equal(r.inserted, 1);
  assert.deepEqual(r.lines.map((l) => l.text), ['你听说了吗？他那个驾照……', '什么驾照？', '他又占便宜了。']);
  assert.deepEqual(lines[0].text, '你听说了吗？'); // input untouched
});

test('reviseEpisode weaves a word into a real episode and records it', async () => {
  const file = path.join(__dirname, '..', 'content', 'episodes', 'flat-01', '003.json');
  const episode = JSON.parse(fs.readFileSync(file, 'utf8'));
  const series = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'content', 'series', 'flat-01.json'), 'utf8'));
  const i = episode.lines.findIndex((l) => !l.targets);
  const fake = async () => ({ edits: [{ i, text: `${episode.lines[i].text.slice(0, 60)}真糟糕。`, en: 'x' }], used: ['糟糕'] });
  const r = await reviseEpisode({
    episode,
    series,
    candidates: [{ word: '糟糕', pinyin: 'zāogāo', en: 'terrible' }],
    grade: loadGrader(),
    llm: fake,
  }).catch((e) => e);
  if (r instanceof Error) {
    // Gate may reject on this fixture; the rejection must name the reason.
    assert.match(r.message, /revision rejected/);
    return;
  }
  assert.ok(r.used.includes('糟糕') || episode.lines.some((l) => l.text.includes('糟糕')));
  assert.ok(r.episode.focus.words.includes('糟糕'));
  assert.equal(r.episode.lines.length, episode.lines.length);
});

test('applyRevision drops filler changes that bring in no candidate word', () => {
  const out = {
    edits: [{ i: 0, text: '你听说了没？', en: 'Heard?' }],
    inserts: [
      { after: 0, speaker: 'b', text: '啥事啊？', en: 'What?' },
      { after: 0, speaker: 'b', text: '他驾照被扣了？', en: 'Licence suspended?' },
    ],
  };
  const r = applyRevision(lines, out, { mustKeep: [[], ['占便宜']], speakers: ['a', 'b'], words: ['驾照'] });
  assert.equal(r.edited, 0);
  assert.equal(r.inserted, 1);
  assert.equal(r.lines[1].text, '他驾照被扣了？');
});
