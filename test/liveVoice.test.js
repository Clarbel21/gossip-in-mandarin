// The live voice for AI chat replies (web/src/tts/live).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const text = import('../web/src/tts/live/text.mjs');

test('stage directions, emoji and markdown are not read out', async () => {
  const { speakable } = await text;
  assert.equal(speakable('（笑）**真的**假的？😂 [叹气]'), '真的假的？');
  assert.equal(speakable('周五3点，KTV见'), '周五3点，KTV见');
});

test('a reply is read sentence by sentence, with nothing lost', async () => {
  const { sentences } = await text;
  assert.deepEqual(sentences('也是哦，你这么一说我心里舒服多了。不过我还是担心，万一他生气呢'),
    ['也是哦，你这么一说我心里舒服多了。', '不过我还是担心，万一他生气呢。']);
  assert.deepEqual(sentences('哈哈！那你明天怎么跟他说？'), ['哈哈！那你明天怎么跟他说？']);
  const long = '他先是说自己没看见，后来又说看见了但是忘了，再后来干脆说是我没说清楚，最后居然还怪到我头上来了';
  const parts = sentences(long);
  assert.ok(parts.length > 1);
  assert.equal(parts.join('').replace(/。/g, ''), long);
  assert.deepEqual(sentences('（笑）😂……'), []);
});

test('the tokenizer joins the best pair first and spells unknown characters in bytes', async () => {
  const { tokenizer } = await text;
  const pieces = [0, '你说', '说吧', '▁', '你', '说', '吧', '▁你说'];
  const encode = tokenizer(pieces, 100);
  assert.deepEqual(encode('你说吧'), [7, 6]);
  assert.deepEqual(encode('说吧'), [3, 2]);
  assert.deepEqual(encode('吧龘'), [3, 6, ...[...Buffer.from('龘')].map((b) => 100 + b)]);
});

test('the service worker leaves the 190 MB voice files to the voice worker', () => {
  const sw = read('web/public/sw.js');
  const live = read('web/src/tts/live/liveVoice.ts');
  const cache = live.match(/const CACHE = '([^']+)'/)[1];
  assert.ok(cache.startsWith(sw.match(/const LIVE = '([^']+)'/)[1]), 'or an update deletes the download');
  assert.match(sw, /voices\/live\/`\)\) return/);
});
