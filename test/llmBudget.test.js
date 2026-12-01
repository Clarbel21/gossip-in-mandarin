'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('LLM budget: stops at LLM_DAILY_LIMIT and after a 429, without calling the provider', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gim-llm-'));
  Object.assign(process.env, {
    LLM_PROVIDER: 'custom', LLM_BASE_URL: 'http://127.0.0.1:9', LLM_API_KEY: 'test', LLM_MODEL: 'm',
    LLM_DAILY_LIMIT: '2', LLM_USAGE_FILE: path.join(dir, 'usage.json'), LLM_JSON_MODE: 'off',
  });
  for (const k of Object.keys(require.cache)) if (k.includes(`${path.sep}server${path.sep}`)) delete require.cache[k];
  const { chatJson, llmUsage } = require('../server/llm');
  let calls = 0;
  const realFetch = global.fetch;
  global.fetch = async () => {
    calls++;
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }), { status: 200 });
  };
  try {
    assert.deepEqual(await chatJson({ system: 's', user: 'u' }), { ok: true });
    assert.deepEqual(await chatJson({ system: 's', user: 'u' }), { ok: true });
    await assert.rejects(chatJson({ system: 's', user: 'u' }), /daily AI limit reached/);
    assert.equal(calls, 2);
    assert.equal(llmUsage().calls, 2);

    require('../server/config').llm.dailyLimit = 0; // no daily cap for the 429 part
    global.fetch = async () => {
      calls++;
      return new Response('{"error":{"code":"1310"}}', { status: 429 });
    };
    await assert.rejects(chatJson({ system: 's', user: 'u' }), /HTTP 429/);
    await assert.rejects(chatJson({ system: 's', user: 'u' }), /quota reached earlier/);
    assert.equal(calls, 3);
  } finally {
    global.fetch = realFetch;
    for (const k of Object.keys(require.cache)) if (k.includes(`${path.sep}server${path.sep}`)) delete require.cache[k];
  }
});
