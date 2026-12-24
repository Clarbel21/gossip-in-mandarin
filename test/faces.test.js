'use strict';

// Characters' faces follow the text (web/src/lesson/faces.mjs), over the whole library.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const mod = import('../web/src/lesson/faces.mjs');
const root = path.join(__dirname, '../content/episodes');
const art = path.join(__dirname, '../web/src/assets/characters');
const episodes = fs.readdirSync(root).flatMap((s) => fs.readdirSync(path.join(root, s))
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(path.join(root, s, f), 'utf8'))));

test('every episode uses at least four different faces, and every face has a picture', async () => {
  const { lineFaces, reaction } = await mod;
  for (const ep of episodes) {
    const used = new Set();
    ep.lines.forEach((l, i) => {
      const faces = lineFaces(l, i);
      assert.equal(faces.reduce((n, f) => n + f.chars, 0), l.text.length, `${ep.id} line ${i + 1}: text without a face`);
      for (const { mood } of faces) {
        used.add(mood);
        assert.ok(fs.existsSync(path.join(art, l.speaker, `${mood}.webp`)), `${l.speaker}/${mood}`);
        for (const seat of [0, 1]) assert.ok(fs.existsSync(path.join(art, l.speaker, `${reaction(mood, seat)}.webp`)));
      }
    });
    assert.ok(used.size >= 4, `${ep.id}: only ${[...used]}`);
  }
});

test('the words decide before the tone does', async () => {
  const { lineFaces, faceFor } = await mod;
  const first = (text, tone) => lineFaces({ text, tone })[0].mood;
  assert.equal(first('我的天，他真来了？', 'thoughtful'), 'shocked');
  assert.equal(first('哈哈哈你也有今天。', 'annoyed'), 'laughing');
  assert.equal(first('他又把我的酸奶喝了。', 'annoyed'), 'annoyed');
  assert.deepEqual(lineFaces({ text: '我的天，他真来了？气死我了，凭什么啊。', tone: 'setup' }).map((f) => f.mood), ['shocked', 'annoyed']);
  assert.equal(faceFor('真没事的话，解释什么？'), 'talking');
  assert.equal(faceFor(undefined, 'neutral'), 'neutral');
});
