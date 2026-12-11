'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const lessonPromise = import('../web/src/lesson/build.mjs');
const EP_DIR = path.join(__dirname, '..', 'content', 'episodes');

function allEpisodes() {
  const out = [];
  for (const series of fs.readdirSync(EP_DIR)) {
    for (const f of fs.readdirSync(path.join(EP_DIR, series))) {
      if (f.endsWith('.json')) out.push(JSON.parse(fs.readFileSync(path.join(EP_DIR, series, f), 'utf8')));
    }
  }
  return out;
}

test('every episode builds a lesson of 8–14 exercises that are all answerable', async () => {
  const { buildLesson, sameText } = await lessonPromise;
  const eps = allEpisodes();
  const pool = eps.flatMap((e) => e.targets);
  assert.ok(eps.length > 10);
  for (const ep of eps) {
    const lesson = buildLesson(ep, pool, ep.id);
    assert.ok(lesson.length >= 8 && lesson.length <= 14, `${ep.id}: ${lesson.length} items`);
    assert.equal(lesson.at(-1).kind, 'speak', `${ep.id} ends on speaking`);
    assert.equal(new Set(lesson.map((x) => x.key)).size, lesson.length);
    for (const x of lesson) {
      if (x.options) {
        assert.ok(x.options.length >= 3, `${ep.id} ${x.kind} has options`);
        assert.equal(new Set(x.options).size, x.options.length, `${ep.id} ${x.kind} options are distinct`);
        assert.ok(x.answer >= 0 && x.answer < x.options.length);
      }
      if (x.kind === 'cloze') {
        const line = x.before + x.options[x.answer] + x.after;
        assert.ok(ep.lines.some((l) => l.text === line) || ep.targets.some((t) => t.example === line), `${ep.id} cloze rebuilds a real line`);
      }
      if (x.kind === 'order') {
        assert.ok(x.tiles.length >= 3 && x.tiles.length <= 7);
        assert.ok(sameText(x.answer.join(''), x.speakText), `${ep.id} order tiles rebuild the line`);
        assert.deepEqual([...x.tiles].sort(), [...x.answer].sort());
      }
    }
  }
});

test('same seed, same lesson', async () => {
  const { buildLesson } = await lessonPromise;
  const ep = allEpisodes()[0];
  assert.deepEqual(buildLesson(ep, [], 'seed'), buildLesson(ep, [], 'seed'));
});

test('speech check ignores punctuation; XP rewards a clean run', async () => {
  const { saidTerm, sameText, lessonXp } = await lessonPromise;
  assert.ok(saidTerm('他这毛病，不能惯着！', '不能惯着'));
  assert.ok(!saidTerm('他这毛病不能管着', '不能惯着'));
  assert.ok(sameText('我也没有哈。会不会', '我也没有哈会不会'));
  assert.equal(lessonXp(10, 10), 25);
  assert.equal(lessonXp(10, 7), 17);
});

test('review builds one graded exercise per due expression, capped', async () => {
  const { buildReview } = await lessonPromise;
  const pool = allEpisodes().flatMap((e) => e.targets);
  const due = pool.slice(0, 20);
  const items = buildReview(due, pool, 'r');
  assert.equal(items.length, 15);
  assert.equal(new Set(items.map((x) => x.exprId)).size, 15);
  for (const x of items) {
    assert.ok(['cloze', 'meaning', 'term'].includes(x.kind));
    assert.equal(new Set(x.options).size, x.options.length);
    assert.ok(x.answer >= 0);
  }
  assert.equal(buildReview(due.slice(0, 2), pool, 'r').length, 2);
});

test('HSK word drill: recognise each word, then use it in its example', async () => {
  const { buildDrill } = await lessonPromise;
  const words = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'content', 'drills', 'hsk-words.json'), 'utf8')).words;
  const set = words.slice(0, 6);
  const items = buildDrill(set, words, 'd');
  assert.equal(items.length, 12);
  assert.deepEqual(items.slice(0, 6).map((x) => x.kind), Array(6).fill('meaning'));
  assert.equal(new Set(items.map((x) => x.key)).size, 12);
  for (const x of items) {
    assert.equal(new Set(x.options).size, x.options.length);
    assert.equal(x.options.length, 4);
    if (x.kind === 'cloze') assert.equal(x.before + x.options[x.answer] + x.after, set.find((w) => w.id === x.exprId).example);
  }
});
