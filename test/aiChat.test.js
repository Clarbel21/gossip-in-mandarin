'use strict';

// T4.5: live mission chat on the website with the learner's own key.
// Every provider call is mocked; no real key is used anywhere.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const server = require('../server/agents/missionPartner');
const serverDetect = require('../server/agents/usageDetect').detect;

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const episode = JSON.parse(read('content/episodes/flat-01/001.json'));
const series = JSON.parse(read('content/series/flat-01.json'));
const prompts = {
  mission: read('prompts/partner/mission.md'),
  levels: Object.fromEntries([5, 6, 7].map((n) => [n, read(`prompts/partner/level-${n}.md`)])),
};
const KEY = 'test-key-not-real-123456';
const settings = { provider: 'deepseek', key: KEY };
const ai = Promise.all(
  ['client', 'keyStore', 'partner', 'providers'].map((m) => import(`../web/src/ai/${m}.mjs`)),
).then(([client, keyStore, partner, providers]) => ({ ...client, ...keyStore, ...partner, ...providers }));

const answer = (content, status = 200) => async () =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });
const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};

test('browser partner sends the same prompts and returns the same turn as the server', async () => {
  const { liveMissionTurn } = await ai;
  const terms = episode.mission.mustUse.map((id) => episode.targets.find((t) => t.id === id)?.term).filter(Boolean);
  const opener = { role: 'partner', text: episode.mission.question };
  const turns = [
    { history: [opener], userText: `我觉得${terms[0]}，很好玩` },
    { history: [opener], userText: 'I do not know' },
    { history: [opener, { role: 'user', text: terms.join('，') }], userText: '我觉得没事' },
    { history: [opener, ...[1, 2, 3].map(() => ({ role: 'user', text: '嗯嗯' }))], userText: '我觉得没事' },
  ];
  const outs = [
    { reply: '真的假的？', replyEn: 'Really?', nudge: 'Try it.', upgrade: { heard: '我觉得', better: '要我说', why: 'x' } },
    { reply: '真的假的？', upgrade: { heard: '编的', better: '要我说' } },
    { reply: '' },
  ];
  for (const level of [5, 6, 7]) {
    for (const turn of turns) {
      for (const out of outs) {
        const calls = [];
        const llm = async (input) => (calls.push(input), out);
        const ep = { ...episode, level };
        const a = await server.missionTurn({ episode: ep, series, ...turn, detect: serverDetect, llm });
        const b = await liveMissionTurn({ episode: ep, series, ...turn, prompts, llm });
        assert.deepEqual(calls[1], calls[0]);
        // An empty last turn: the browser says goodbye, the server still asks "然后呢？".
        if (out.reply || !a.done) assert.deepEqual(b, a);
      }
    }
  }
});

test('browser usage detection matches the server', async () => {
  const { detect } = await ai;
  const src = read('test/usageDetect.test.js');
  const cases = [...src.matchAll(/\['([^']+)', '([^']+)', (true|false)\]/g)];
  assert.ok(cases.length > 20);
  for (const [, term, text, want] of cases) assert.equal(detect(text, term), want === 'true', `${term} / ${text}`);
});

test('the key only travels in the Authorization header of the provider URL', async () => {
  const { makeChatJson } = await ai;
  let call;
  const chat = makeChatJson(settings, {
    fetchImpl: async (url, init) => ((call = { url, init }), answer('```json\n{"reply":"行"}\n```')()),
  });
  assert.deepEqual(await chat({ system: 's', user: 'u' }), { reply: '行' });
  assert.equal(call.url, 'https://api.deepseek.com/chat/completions');
  assert.equal(call.init.headers.Authorization, `Bearer ${KEY}`);
  assert.ok(!call.url.includes(KEY) && !call.init.body.includes(KEY));
  assert.equal(call.init.credentials, 'omit');
});

test('provider failures become clear kinds and never echo the key', async () => {
  const { testKey, makeChatJson } = await ai;
  for (const [status, kind] of [[401, 'auth'], [402, 'balance'], [429, 'rate'], [500, 'provider']]) {
    await assert.rejects(testKey(settings, { fetchImpl: answer(`bad ${KEY}`, status) }), (e) => {
      assert.equal(e.kind, kind);
      assert.ok(!e.message.includes(KEY));
      return true;
    });
  }
  for (const [status, code] of [[400, 'Arrearage'], [403, 'AllocationQuota.FreeTierOnly']]) {
    await assert.rejects(testKey(settings, { fetchImpl: answer(code, status) }), { kind: 'balance' });
  }
  const bodies = [];
  const noJsonMode = async (_, init) => {
    bodies.push(JSON.parse(init.body));
    return answer('{"reply":"行"}', bodies.length === 1 ? 400 : 200)();
  };
  assert.deepEqual(await makeChatJson(settings, { fetchImpl: noJsonMode })({ system: '', user: '' }), { reply: '行' });
  assert.ok(bodies[0].response_format && !bodies[1].response_format);
  const down = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(testKey(settings, { fetchImpl: down }), { kind: 'network' });
  const hang = (_, { signal }) => new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason)));
  await assert.rejects(testKey(settings, { fetchImpl: hang, timeoutMs: 5 }), { kind: 'timeout' });
  await assert.rejects(makeChatJson(settings, { fetchImpl: answer('   ') })({ system: '', user: '' }), { kind: 'bad-output' });
});

test('Paratera: the model comes from the list the key can see', async () => {
  const { chatModels, listModels, testKey, loadAiSettings, saveAiSettings } = await ai;
  const data = { data: ['Qwen3-Embedding', 'GLM-5', 'DeepSeek-V4-Pro', 'DeepSeek-V4-Flash', 'Kolors', 'GLM-5'].map((id) => ({ id })) };
  assert.deepEqual(chatModels(data), ['DeepSeek-V4-Flash', 'DeepSeek-V4-Pro', 'GLM-5']);
  assert.deepEqual(chatModels({}), []);
  const mine = { provider: 'paratera', key: KEY };
  let call;
  const fetchImpl = async (url, init) => ((call = { url, init }), new Response(JSON.stringify(data)));
  const models = await listModels(mine, { fetchImpl });
  assert.equal(call.url, 'https://llmapi.paratera.com/v1/models');
  assert.equal(call.init.headers.Authorization, `Bearer ${KEY}`);
  await assert.rejects(testKey(mine, { fetchImpl }), { kind: 'provider' }); // no model picked yet
  await testKey({ ...mine, model: 'GLM-5' }, { fetchImpl });
  assert.equal(JSON.parse(call.init.body).model, 'GLM-5');
  const store = memory();
  saveAiSettings(mine, store);
  assert.equal(loadAiSettings(store), null);
  saveAiSettings({ ...mine, model: 'GLM-5', models }, store);
  assert.deepEqual(loadAiSettings(store), { ...mine, model: 'GLM-5', models });
});

test('garbled output gets a stock reply; a bad key reaches the screen', async () => {
  const { liveMissionTurn, AiError } = await ai;
  const turn = (kind) => liveMissionTurn({
    episode, series, userText: '我觉得没事', prompts, llm: async () => { throw new AiError(kind); },
  });
  assert.equal((await turn('bad-output')).fallback, true);
  await assert.rejects(turn('auth'), { kind: 'auth' });
});

test('key storage: own entry, validated, forgettable', async () => {
  const { cleanKey, loadAiSettings, saveAiSettings, forgetAiSettings, AI_KEY } = await ai;
  assert.equal(cleanKey(`  ${KEY}\n`), KEY);
  for (const bad of ['', 'short', '这是我的密钥这是我的密钥', 'two words in this key']) assert.equal(cleanKey(bad), null);
  const store = memory();
  assert.notEqual(AI_KEY, 'gim:v2'); // progress backup and sync only read gim:v2
  assert.equal(saveAiSettings(settings, store), true);
  assert.deepEqual(loadAiSettings(store), settings);
  forgetAiSettings(store);
  assert.equal(loadAiSettings(store), null);
  store.setItem(AI_KEY, JSON.stringify({ provider: 'gone', key: KEY }));
  assert.equal(loadAiSettings(store), null);
});

test('the page may only connect to itself, the listed providers, the account service and its own recordings', async () => {
  const { CLOUD } = await import('../web/src/state/cloudConfig.mjs');
  const { PROVIDERS } = await ai;
  const csp = read('web/index.html').match(/connect-src ([^"]+)"/)[1].split(' ');
  const hosts = csp.filter((s) => s.startsWith('https:'));
  const allowed = [...PROVIDERS.map((p) => p.url), ...(CLOUD.url ? [CLOUD.url] : []),
    'https://clarbel21.github.io']; // recorded voices, for the laptop app
  assert.deepEqual(hosts.sort(), allowed.map((u) => new URL(u).origin).sort());
});
