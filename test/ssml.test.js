'use strict';

// Unit tests for the narration SSML builder (no network).
const test = require('node:test');
const assert = require('node:assert');
const { buildStorySsml } = require('../server/tts');

test('story SSML: chat style, breaks between segments, rate', () => {
  const ssml = buildStorySsml(
    [
      { text: '来，坐，我跟你讲个事儿。', pauseAfterMs: 400 },
      { text: '结果你猜怎么着？', pauseAfterMs: 700 },
      { text: '最后一段。', pauseAfterMs: 0 },
    ],
    { voice: 'zh-CN-XiaoxiaoNeural', speed: 1, useStyle: true }
  );
  assert.ok(ssml.includes("<mstts:express-as style='chat'>"), 'chat style present');
  assert.ok(ssml.includes("<break time='400ms'/>"));
  assert.ok(ssml.includes("<break time='700ms'/>"));
  assert.ok(ssml.includes("voice name='zh-CN-XiaoxiaoNeural'"));
  assert.ok(ssml.includes("rate='+0%'"));
  // no break after the final segment
  assert.ok(!ssml.includes('最后一段。<break'));
});

test('story SSML: normal-speech fallback has no style tag', () => {
  const ssml = buildStorySsml(
    [{ text: '平铺直叙。', pauseAfterMs: 0 }],
    { voice: 'zh-CN-XiaoxiaoNeural', speed: 1.25, useStyle: false }
  );
  assert.ok(!ssml.includes('express-as'));
  assert.ok(ssml.includes("rate='+25%'"));
});

test('story SSML: XML-escapes script text', () => {
  const ssml = buildStorySsml(
    [{ text: '他说"<好>">&', pauseAfterMs: 0 }],
    { voice: 'zh-CN-XiaoxiaoNeural', speed: 1, useStyle: true }
  );
  assert.ok(!ssml.includes('<好>'));
  assert.ok(ssml.includes('&lt;好&gt;'));
});

test('story SSML: pauses are clamped to 0–2000ms', () => {
  const ssml = buildStorySsml(
    [
      { text: 'a', pauseAfterMs: 99999 },
      { text: 'b', pauseAfterMs: -50 },
    ],
    { voice: 'zh-CN-XiaoxiaoNeural', speed: 1, useStyle: false }
  );
  assert.ok(ssml.includes("<break time='2000ms'/>"));
  assert.ok(!ssml.includes('<break time=-'));
  assert.ok(!ssml.includes("-50ms"));
});

test('voice name check accepts only standard mainland Mandarin voices', () => {
  const { NEURAL_VOICE_RE } = require('../server/tts');
  assert.ok(NEURAL_VOICE_RE.test('zh-CN-XiaoxiaoNeural'));
  assert.ok(!NEURAL_VOICE_RE.test('zh-CN-liaoning-XiaobeiNeural'), 'dialect');
  assert.ok(!NEURAL_VOICE_RE.test('zh-HK-HiuMaanNeural'), 'Cantonese');
  assert.ok(!NEURAL_VOICE_RE.test('zh-TW-HsiaoChenNeural'), 'Taiwan');
  assert.ok(!NEURAL_VOICE_RE.test("zh-CN-X'/><evil>Neural"));
  assert.ok(!NEURAL_VOICE_RE.test('shimmer'));
});
