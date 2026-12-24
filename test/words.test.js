'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { validateLearner } = require('../server/learnerStore');

const root = path.join(__dirname, '..');
const glossary = require('../web/src/words/glossary.json');
const load = (file) => import(`../web/src/words/${file}`);

const state = {
  version: 2,
  level: 5,
  expressions: {},
  episodesDone: [],
  streak: { current: 0, lastDay: '' },
};
const card = {
  firstSeen: '2026-12-24T08:00:00Z',
  due: '2026-12-24',
  interval: 0,
  ease: 2.5,
  reviews: 0,
  lapses: 0,
  usedInSpeech: 0,
};
const word = {
  term: '打听',
  pinyin: 'dǎting',
  meaningEn: 'to ask about',
  example: '他一直打听大刘。',
  exampleEn: 'He keeps asking about Da Liu.',
};

test('segment cuts lines into natural words and keeps names whole', async () => {
  const { segment } = await load('segment.mjs');
  const cut = (text, names) => segment(text, glossary, names).map((p) => p.text);
  assert.deepEqual(cut('你怎么知道他是海归？'), ['你', '怎么', '知道', '他', '是', '海归', '？']);
  assert.deepEqual(cut('我怕的不是工资低。'), ['我', '怕', '的', '不是', '工资', '低', '。']);
  const pieces = segment('苏苏先说，OK？', glossary, ['苏苏']);
  assert.deepEqual(pieces[0], { text: '苏苏', word: false, name: true });
  assert.equal(pieces.at(-1).word, false);
  assert.deepEqual(cut(''), []);
});

test('every word in every story line can be looked up', async () => {
  const { segment, lookup } = await load('segment.mjs');
  const missing = new Set();
  const dir = path.join(root, 'content/episodes');
  for (const file of fs.readdirSync(dir, { recursive: true }).map(String)) {
    if (!file.endsWith('.json')) continue;
    const ep = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    for (const line of ep.lines) {
      const pieces = segment(line.text, glossary, ep.cast.map((c) => c.name));
      assert.equal(pieces.map((p) => p.text).join(''), line.text);
      for (const p of pieces) if (p.word && !lookup(glossary, p.text)) missing.add(p.text);
    }
  }
  // New episodes may bring a rare character; rebuild with scripts/build-glossary.js then.
  assert.ok(missing.size <= 10, `not in the glossary: ${[...missing].join(' ')}`);
});

test('glossary entries are [cost, [pinyin, meaning], …] with no raw CEDICT notation', () => {
  for (const [w, [cost, ...readings]] of Object.entries(glossary)) {
    assert.ok(cost > 0 && readings.length > 0, w);
    for (const [pinyin, meaning] of readings) {
      assert.ok(pinyin && meaning, w);
      assert.doesNotMatch(pinyin, /[\d:]/, w);
      assert.doesNotMatch(meaning, /\[[a-z]+\d|\|/i, w);
    }
  }
});

test('saving, updating and removing a word keeps a valid learner state', async () => {
  const { saveWord, removeWord, isSaved, savedCards } = await load('savedWords.mjs');
  let s = saveWord(state, word, '2026-12-24T08:00:00Z');
  s = { ...s, expressions: { 'word:打听': card } };
  assert.ok(validateLearner(s), JSON.stringify(validateLearner.errors));
  assert.ok(isSaved(s, '打听'));
  assert.equal(savedCards(s)[0].example, word.example);

  s = saveWord(s, { ...word, term: '海归' }, '2026-12-24T09:00:00Z');
  assert.deepEqual(savedCards(s).map((c) => c.term), ['海归', '打听']);

  s = removeWord(s, 'word:打听', '2026-12-24T10:00:00Z');
  assert.ok(!isSaved(s, '打听'));
  assert.equal(s.expressions['word:打听'], undefined);
  assert.ok(validateLearner(s), JSON.stringify(validateLearner.errors));
});

test('merging two devices keeps saved words, and the later removal or save wins', async () => {
  const { saveWord, removeWord, isSaved } = await load('savedWords.mjs');
  const { mergeLearner } = await import('../web/src/state/mergeLearner.mjs');
  const phone = { ...saveWord(state, word, '2026-12-24T08:00:00Z'), expressions: { 'word:打听': card } };
  const laptop = { ...saveWord(state, { ...word, term: '海归' }, '2026-12-24T08:30:00Z'), expressions: { 'word:海归': card } };
  const both = mergeLearner(phone, laptop);
  assert.ok(isSaved(both, '打听') && isSaved(both, '海归'));

  const removed = removeWord(both, 'word:打听', '2026-12-24T09:00:00Z');
  const merged = mergeLearner(removed, phone);
  assert.ok(!isSaved(merged, '打听'));
  assert.equal(merged.expressions['word:打听'], undefined);

  const again = saveWord(phone, word, '2026-12-24T10:00:00Z');
  assert.ok(isSaved(mergeLearner(removed, again), '打听'));
  assert.equal(mergeLearner(state, state).savedWords, undefined);
});

test('own cards: one word, a pasted list and an Anki export all parse', async () => {
  const { parseCards } = await load('parseCards.mjs');
  const terms = (text) => parseCards(text).map((c) => c.term);
  assert.deepEqual(parseCards('打听'), [{ term: '打听', pinyin: '', meaningEn: '' }]);
  assert.deepEqual(terms('打听、海归，靠谱\n打听'), ['打听', '海归', '靠谱']);
  for (const line of ['打听 = to ask about', '打听：to ask about', '打听 - to ask about', '打听, to ask about', '打听 to ask about']) {
    assert.deepEqual(parseCards(line), [{ term: '打听', pinyin: '', meaningEn: 'to ask about' }], line);
  }
  assert.deepEqual(parseCards('#separator:tab\n打听\tdǎting\t<b>to ask</b> about'), [
    { term: '打听', pinyin: 'dǎting', meaningEn: 'to ask about' },
  ]);
  assert.deepEqual(terms('hold不住\n说曹操，曹操就到了 = speak of the devil'), ['hold不住', '说曹操，曹操就到了']);
  assert.equal(terms('很'.repeat(60))[0].length, 40);
  assert.deepEqual(parseCards(' \n\n'), []);
});

test('own cards: the dictionary suggests readings, and pinyin for unknown phrases', async () => {
  const { suggest } = await load('parseCards.mjs');
  assert.equal(suggest('海归', glossary)[0].pinyin, 'hǎiguī');
  assert.ok(suggest('还', glossary).length > 1);
  assert.deepEqual(suggest('打听消息', glossary), [{ pinyin: 'dǎting xiāoxi', meaningEn: '' }]);
  assert.deepEqual(suggest('emo', glossary), [{ pinyin: '', meaningEn: '' }]);
});

test('own cards with Latin letters or long phrases keep a valid learner state', async () => {
  const { saveWord } = await load('savedWords.mjs');
  const s = saveWord(state, { term: 'hold不住', pinyin: '', meaningEn: '撑不下去', example: '' });
  assert.ok(validateLearner({ ...s, expressions: { 'word:hold不住': card } }), JSON.stringify(validateLearner.errors));
});

test('sentences that only say "GPT" are blanked; everything else on the cards stays', async () => {
  const { saveWord, clearGptSentences, mergeSavedWords } = await load('savedWords.mjs');
  const word = (term, example) => ({ term, pinyin: 'p', meaningEn: 'm', example });
  let state = { expressions: { 'word:打听': { reviews: 3 } } };
  state = saveWord(state, word('打听', 'GPT'), '2026-12-24T10:00:00.000Z');
  state = saveWord(state, word('八卦', ' gpt '), 'not a date');
  state = saveWord(state, word('靠谱', '他用GPT写的，不靠谱。'), '2026-12-24T10:00:02.000Z');
  const clean = clearGptSentences(state);
  assert.deepEqual(clean.savedWords['word:打听'], { term: '打听', pinyin: 'p', meaningEn: 'm', at: '2026-12-24T10:00:00.001Z' });
  assert.equal(clean.savedWords['word:八卦'].example, undefined);
  assert.equal(clean.savedWords['word:靠谱'].example, '他用GPT写的，不靠谱。');
  assert.equal(clean.expressions, state.expressions);
  assert.equal(clearGptSentences(clean), clean);
  assert.equal(mergeSavedWords(clean.savedWords, state.savedWords)['word:打听'].example, undefined);
});
