'use strict';

// Recorded voices: every character has a voice of the right gender, and the
// player and the recorder agree on which text a recording belongs to.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const recordings = import('../web/src/tts/recordingCues.mjs');
const casting = import('../web/src/tts/castVoices.mjs');

test('every character has a recorded voice of their own gender, different from the rest of their show', async () => {
  const { castGender } = await casting;
  const voices = readJson('scripts/voices/cast.json');
  for (const file of fs.readdirSync(path.join(ROOT, 'content/series'))) {
    const series = readJson(`content/series/${file}`);
    const used = series.cast.map((c) => {
      const voice = voices[c.id];
      assert.ok(voice, `${series.id}: ${c.id} has no voice in scripts/voices/cast.json`);
      assert.equal(voice.startsWith('zf_') ? 'female' : 'male', castGender(c), `${c.id} sounds like the wrong gender`);
      return voice;
    });
    assert.equal(new Set(used).size, used.length, `${series.id}: two characters share a voice`);
  }
});

test('scriptHash matches the recorder (scripts/voices/record.py text_hash)', async () => {
  const { scriptHash } = await recordings;
  assert.equal(scriptHash([{ speaker: 'dayu', text: '谁喝了？' }, { speaker: 'aqing', text: '不是我……' }]), '3afb4cba');
  assert.notEqual(scriptHash([{ speaker: 'dayu', text: '谁喝的？' }]), scriptHash([{ speaker: 'dayu', text: '谁喝了？' }]));
});

test('lineAt and lineEnd follow the cues', async () => {
  const { lineAt, lineEnd } = await recordings;
  const cues = [0, 2.5, 6];
  assert.equal(lineAt(cues, 0), 0);
  assert.equal(lineAt(cues, 2.4), 0);
  assert.equal(lineAt(cues, 2.5), 1);
  assert.equal(lineAt(cues, 99), 2);
  assert.ok(lineEnd({ cues, seconds: 9 }, 0) < 2.5);
  assert.equal(lineEnd({ cues, seconds: 9 }, 2), 9);
});
