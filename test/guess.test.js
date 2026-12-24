'use strict';

// "你猜 TA 接下来说什么？" (web/src/lesson/guess.mjs) over the whole library.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../content/episodes');
const episodes = fs.readdirSync(root).flatMap((s) => fs.readdirSync(path.join(root, s))
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(path.join(root, s, f), 'utf8'))));

test('almost every episode has a guess, and the marked answer is the real next line', async () => {
  const { buildGuess } = await import('../web/src/lesson/guess.mjs');
  let without = 0;
  for (const ep of episodes) {
    const g = buildGuess(ep, episodes);
    if (!g) { without++; continue; }
    assert.ok(g.at > 0 && g.at < ep.lines.length, ep.id);
    assert.equal(g.options.length, 3, ep.id);
    assert.equal(new Set(g.options).size, 3, ep.id);
    assert.equal(g.options[g.answer], ep.lines[g.at].text, ep.id);
    assert.equal(g.speaker, ep.lines[g.at].speaker, ep.id);
    const here = ep.lines.map((l) => l.text);
    g.options.forEach((o, i) => { if (i !== g.answer) assert.ok(!here.includes(o), `${ep.id}: wrong option is in the episode`); });
  }
  assert.ok(without <= episodes.length * 0.05, `${without} episodes have no guess`);
});

test('a show with nothing to compare against gets no guess instead of a broken one', async () => {
  const { buildGuess } = await import('../web/src/lesson/guess.mjs');
  assert.equal(buildGuess(episodes[0], [episodes[0]]), null);
});
