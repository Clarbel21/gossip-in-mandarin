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

test('every character has a recorded voice of their own gender, different from every other', async () => {
  const { castGender } = await casting;
  const voices = readJson('scripts/voices/cast.json');
  const clips = new Map();
  for (const file of fs.readdirSync(path.join(ROOT, 'content/series'))) {
    const series = readJson(`content/series/${file}`);
    for (const c of series.cast) {
      const voice = voices[c.id];
      assert.ok(voice, `${series.id}: ${c.id} has no voice in scripts/voices/cast.json`);
      assert.equal(voice.gender, castGender(c), `${c.id} has the wrong gender`);
      assert.ok(voice.says, `${c.id}: write down what the reference clip says`);
      const clip = fs.readFileSync(path.join(ROOT, `scripts/voices/refs/${c.id}.flac`)).toString('base64');
      assert.ok(!clips.has(clip), `${c.id} and ${clips.get(clip)} share a voice`);
      clips.set(clip, c.id);
    }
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
