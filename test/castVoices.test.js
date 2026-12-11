'use strict';

// Voice ↔ portrait gender (Clarine, 2026-12-11: "the picture is a girl but the
// sound is a man"). Fails if any character's voice gender doesn't match its
// portrait, or if browser voice casting gives anyone the wrong gender.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const mod = import('../web/src/tts/castVoices.mjs');

function portraitGenders() {
  const src = fs.readFileSync(path.join(ROOT, 'web/src/components/CharacterAvatar.tsx'), 'utf8');
  const out = {};
  for (const m of src.matchAll(/^\s*(\w+): \{ female: (true|false)\b/gm)) {
    out[m[1]] = m[2] === 'true' ? 'female' : 'male';
  }
  return out;
}

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

const seriesDir = path.join(ROOT, 'content/series');
const series = fs.readdirSync(seriesDir).filter((f) => f.endsWith('.json'))
  .map((f) => readJson(path.join(seriesDir, f)));

test('every series character has a portrait and a voice of the same gender', async () => {
  const { neuralVoiceGender } = await mod;
  const portraits = portraitGenders();
  assert.ok(Object.keys(portraits).length >= 9, 'could not read LOOKS from CharacterAvatar.tsx');
  for (const s of series) {
    for (const c of s.cast) {
      const voice = neuralVoiceGender(c.voice);
      assert.ok(voice, `${s.id}/${c.id}: voice ${c.voice} is not a zh-CN Xiao*/Yun* neural voice`);
      assert.ok(portraits[c.id], `${s.id}/${c.id}: no portrait entry in LOOKS`);
      assert.equal(voice, portraits[c.id], `${s.id}/${c.id} (${c.name}): portrait is ${portraits[c.id]} but voice ${c.voice} is ${voice}`);
    }
  }
});

test('every episode uses the series bible voice for each character', () => {
  const bible = {};
  for (const s of series) for (const c of s.cast) bible[`${s.id}/${c.id}`] = c.voice;
  const epRoot = path.join(ROOT, 'content/episodes');
  for (const sid of fs.readdirSync(epRoot)) {
    for (const f of fs.readdirSync(path.join(epRoot, sid)).filter((x) => x.endsWith('.json'))) {
      const ep = readJson(path.join(epRoot, sid, f));
      for (const c of ep.cast) {
        if (!c.voice) continue;
        assert.equal(c.voice, bible[`${sid}/${c.id}`], `${sid}/${f}: ${c.id} voice differs from the series bible`);
      }
    }
  }
});

test('browser voice names map to the right gender', async () => {
  const { browserVoiceGender: g } = await mod;
  assert.equal(g('Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)'), 'female');
  assert.equal(g('Microsoft Yunxi Online (Natural) - Chinese (Mainland)'), 'male');
  assert.equal(g('Microsoft Kangkang - Chinese (Simplified, PRC)'), 'male');
  assert.equal(g('Microsoft Huihui - Chinese (Simplified, PRC)'), 'female');
  assert.equal(g('Google 普通话（中国大陆）'), 'female');
  assert.equal(g('Tingting'), 'female');
  assert.equal(g('Li-mu'), 'male');
  assert.equal(g('Reed (Chinese (China mainland))'), 'male');
  assert.equal(g('Chinese China'), null);
});

const DEVICES = {
  edge: ['Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)', 'Microsoft Xiaoyi Online (Natural) - Chinese (Mainland)',
    'Microsoft Yunjian Online (Natural) - Chinese (Mainland)', 'Microsoft Yunxi Online (Natural) - Chinese (Mainland)',
    'Microsoft Yunxia Online (Natural) - Chinese (Mainland)', 'Microsoft Yunyang Online (Natural) - Chinese (Mainland)'],
  chromeWindows: ['Google 普通话（中国大陆）', 'Microsoft Huihui - Chinese (Simplified, PRC)',
    'Microsoft Kangkang - Chinese (Simplified, PRC)', 'Microsoft Yaoyao - Chinese (Simplified, PRC)'],
  mac: ['Tingting', 'Li-mu', 'Yu-shu', 'Reed (Chinese (China mainland))', 'Flo (Chinese (China mainland))'],
  // old phones often ship a single female Mandarin voice
  femaleOnly: ['Tingting'],
};

test('every character gets a voice of their own gender on common devices', async () => {
  const { castVoices, browserVoiceGender, castGender } = await mod;
  for (const [device, names] of Object.entries(DEVICES)) {
    const pool = names.map((name) => ({ name }));
    for (const s of series) {
      const picks = castVoices(s.cast, pool);
      for (const c of s.cast) {
        const p = picks[c.id];
        const want = castGender(c);
        const got = browserVoiceGender(pool[p.index].name);
        if (p.match === 'cross') {
          assert.equal(device, 'femaleOnly', `${device}: ${c.id} borrowed the other gender although one was installed`);
          assert.ok(want === 'male' ? p.pitch < 0.8 : p.pitch > 1.2, `${device}: ${c.id} borrowed voice not pitch-shifted`);
        } else {
          assert.equal(got, want, `${device}/${s.id}: ${c.id} (${want}) got ${pool[p.index].name}`);
        }
      }
    }
  }
});

test('Edge gets the exact series voice when it has it', async () => {
  const { castVoices } = await mod;
  const pool = DEVICES.edge.map((name) => ({ name }));
  const uni = series.find((s) => s.id === 'uni-01');
  const picks = castVoices(uni.cast, pool);
  assert.match(pool[picks.tingting.index].name, /Xiaoyi/);
  assert.match(pool[picks.akai.index].name, /Yunjian/);
  assert.match(pool[picks.laowang.index].name, /Yunxia/);
});

test('same-gender speakers sharing one voice get different pitches', async () => {
  const { castVoices } = await mod;
  const pool = [{ name: 'Tingting' }, { name: 'Li-mu' }];
  const picks = castVoices([
    { id: 'a', voice: 'zh-CN-YunxiNeural' }, { id: 'b', voice: 'zh-CN-YunjianNeural' }, { id: 'c', voice: 'zh-CN-XiaoyiNeural' },
  ], pool);
  assert.equal(picks.a.index, picks.b.index);
  assert.notEqual(picks.a.pitch, picks.b.pitch);
  assert.equal(pool[picks.c.index].name, 'Tingting');
});

test('empty voice list gives null', async () => {
  const { castVoices } = await mod;
  assert.deepEqual(castVoices([{ id: 'a', voice: 'zh-CN-XiaoyiNeural' }], []), { a: null });
});
