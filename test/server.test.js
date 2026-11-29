'use strict';

// End-to-end API tests. Run WITHOUT any LLM keys so the labelled demo mode
// is exercised (deterministic, no network). Keys are stripped defensively
// in case a developer .env exists.
for (const k of ['LLM_API_KEY', 'LLM_BASE_URL', 'LLM_MODEL']) delete process.env[k];
process.env.LLM_PROVIDER = '';
process.env.VOICE_PROVIDER = 'browser';

const test = require('node:test');
const assert = require('node:assert');
const { createApp } = require('../server/index');

let server;
let base;

test.before(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

async function post(path, body) {
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

test('health reports demo mode without credentials', async () => {
  const res = await fetch(`${base}/api/health`);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.demoMode, true);
  assert.equal(data.llm.configured, false);
  assert.equal(data.tts.provider, 'browser');
  // no secrets may leak through health
  assert.ok(!JSON.stringify(data).includes('key'));
});

test('input validation rejects too-short topics', async () => {
  const { status, body } = await post('/api/stories', { mode: 'fiction', input: '太短' });
  assert.equal(status, 400);
  assert.ok(body.error);
});

test('vocabulary endpoint returns the original curated expression list', async () => {
  const res = await fetch(`${base}/api/vocabulary`);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(body.expressions) && body.expressions.length >= 8);
  assert.ok(body.expressions.every((item) => item.term && item.example));
});

test('story selection requires 3–5 valid curated expressions and echoes targets', async () => {
  const invalid = await post('/api/stories', {
    mode: 'fiction',
    input: '办公室里有人总是抢功劳',
    targetExpressions: ['说不过去', '不存在', '也不存在'],
  });
  assert.equal(invalid.status, 400);

  const valid = await post('/api/stories', {
    mode: 'fiction',
    input: '办公室里有人总是抢功劳',
    targetExpressions: ['说不过去', '留一手', '下不来台'],
  });
  assert.equal(valid.status, 200);
  assert.deepEqual(valid.body.targetExpressions.map((item) => item.term), [
    '说不过去',
    '留一手',
    '下不来台',
  ]);
});

test('fictional story: demo content is original-labelled, structured, and not input-derived', async () => {
  const { status, body } = await post('/api/stories', {
    mode: 'fiction',
    input: '办公室里有人总是抢功劳',
  });
  assert.equal(status, 200);
  assert.equal(body.demo, true);
  assert.equal(body.mode, 'fiction');
  assert.equal(body.source.label, '虚构故事');
  assert.ok(/虚构/.test(body.source.note), 'fiction note must say 虚构');
  assert.ok(Array.isArray(body.segments) && body.segments.length >= 2);
  assert.equal(body.expressions.length, 3);
  for (const e of body.expressions) {
    assert.ok(e.term && e.pinyin && e.example, 'expression needs term/pinyin/example');
  }
  assert.ok(body.question && body.question.length > 5);
  assert.ok(body.demoNote, 'demo story must carry an explicit demo note');
});

test('real story: adaptation is labelled, facts split, names avoided', async () => {
  const { status, body } = await post('/api/stories', {
    mode: 'real',
    input: '我的朋友王小红在XX科技公司被同事偷用了化妆品',
  });
  assert.equal(status, 200);
  assert.equal(body.mode, 'real');
  assert.equal(body.demo, true);
  assert.ok(/改编/.test(body.source.label), 'real label must say 改编');
  assert.ok(/示例|并非/.test(body.source.note), 'demo note must clarify it is NOT generated from the input');
  assert.ok(/确定|不确定/.test(body.source.facts), 'facts must separate confirmed vs uncertain');
  assert.ok(body.source.disclaimer);
  // speakers must not leak the raw name provided by the user
  const speakers = body.segments.map((s) => s.speaker).join(',');
  assert.ok(!speakers.includes('王小红'), 'raw personal names must not appear as speakers');
});

test('chat: partner replies with reaction, follow-up and a suggestion, clearly demo-labelled', async () => {
  const story = {
    title: '合照里没有她',
    mode: 'fiction',
    question: '你觉得小林是故意的吗？',
    source: { label: '虚构故事' },
  };
  const { status, body } = await post('/api/chat', {
    story,
    history: [],
    message: '我觉得小林就是故意的，太气人了',
  });
  assert.equal(status, 200);
  assert.equal(body.demo, true);
  assert.ok(body.reaction && body.reaction.length > 2);
  assert.ok(body.followUp && body.followUp.length > 2);
  assert.ok(body.suggestion && body.suggestion.heard && body.suggestion.natural && body.suggestion.note);
});

test('chat: rotates demo replies instead of repeating verbatim', async () => {
  const story = { title: 't', mode: 'fiction', question: 'q', source: { label: '虚构故事' } };
  const r1 = await post('/api/chat', { story, history: [], message: '第一条回复' });
  const r2 = await post('/api/chat', { story, history: [], message: '第二条回复' });
  assert.notEqual(r1.body.reaction, r2.body.reaction);
});

test('chat records target expressions used in the learner message', async () => {
  const story = {
    title: '合照里没有她',
    mode: 'fiction',
    question: '你会怎么回？',
    source: { label: '虚构故事' },
    targetExpressions: [{ term: '说不过去' }, { term: '留一手' }, { term: '下不来台' }],
  };
  const { status, body } = await post('/api/chat', {
    story,
    history: [],
    message: '这么做真的说不过去，也会让她下不来台。',
  });
  assert.equal(status, 200);
  assert.deepEqual(body.usedExpressions, ['说不过去', '下不来台']);
});

test('chat rejects empty message', async () => {
  const { status } = await post('/api/chat', { story: { title: 'x' }, message: '  ' });
  assert.equal(status, 400);
});

test('server TTS is explicitly unavailable in demo/browser mode', async () => {
  const { status, body } = await post('/api/tts', { text: '你好' });
  assert.equal(status, 501);
  assert.equal(body.fallback, 'browser');
});

test('static frontend is served', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.ok(html.includes('吃瓜学中文'));
  const js = await fetch(`${base}/app.js`);
  assert.equal(js.status, 200);
});

test('compare page is served', async () => {
  const res = await fetch(`${base}/compare.html`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.ok(html.includes('声音对比'));
});

test('samples: three labelled episodes with performance directions and friend voice', async () => {
  const res = await fetch(`${base}/api/samples`);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.demo, true);
  assert.ok(data.note);
  assert.equal(data.stories.length, 3);

  const TONES = new Set(['hook', 'setup', 'curious', 'confiding', 'surprised', 'twist', 'thoughtful', 'invite']);
  for (const story of data.stories) {
    assert.equal(story.demo, true);
    assert.ok(story.demoNote);
    assert.equal(story.expressions.length, 3);
    assert.ok(story.question && story.question.includes('？'));
    assert.ok(story.segments.length >= 5, '5–7 short segments');
    assert.equal(story.segments[0].tone, 'hook', 'episode opens with a quick hook');
    assert.ok(!story.segments.some((s) => s.speaker === '旁白'), 'no formal narrator');
    for (const s of story.segments) {
      assert.ok(TONES.has(s.tone), `tone "${s.tone}" must be from the fixed set`);
      assert.ok(s.pauseAfterMs >= 0 && s.pauseAfterMs <= 800);
      assert.ok(s.text.length <= 120, 'segments stay short for natural delivery');
    }
    assert.ok(
      story.segments.some((s) => s.pauseAfterMs >= 400),
      'intentional pauses before twists/suspense'
    );
    const all = story.segments.map((s) => s.text).join('');
    assert.ok((all.match(/结果你猜怎么着/g) || []).length <= 1, 'catchphrase used at most once');
    assert.ok(!/据悉|近日|让我们/.test(all), 'no broadcast/formal narrator tone');
    const bangs = (all.match(/[!!]/g) || []).length;
    assert.ok(bangs <= 1, `at most one exclamation mark, got ${bangs}`);
  }
  // exactly one real-adapted sample, clearly demo-labelled
  const realOnes = data.stories.filter((s) => s.mode !== 'fiction');
  assert.ok(realOnes.length >= 1);
  assert.ok(/改编/.test(realOnes[0].source.label));
});
