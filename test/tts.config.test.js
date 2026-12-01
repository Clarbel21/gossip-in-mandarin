'use strict';

// Config-level checks for the voice (TTS) providers. No network involved:
// the narration itself stays a manual/browser check per provider.
// Values are SET to '' rather than deleted so a developer's local .env
// (which never overrides existing env vars) cannot leak in.
const test = require('node:test');
const assert = require('node:assert');

function freshConfig() {
  const cfgPath = require.resolve('../server/config');
  delete require.cache[cfgPath];
  return require('../server/config');
}

test.beforeEach(() => {
  process.env.AZURE_SPEECH_KEY = '';
  process.env.AZURE_SPEECH_REGION = '';
  process.env.TTS_API_KEY = '';
  process.env.TTS_BASE_URL = '';
  process.env.LLM_API_KEY = '';
});

test.afterEach(() => {
  delete process.env.AZURE_SPEECH_KEY;
  delete process.env.AZURE_SPEECH_REGION;
  delete process.env.TTS_API_KEY;
  delete process.env.TTS_BASE_URL;
  delete process.env.VOICE_PROVIDER;
});

test('azure provider counts as configured with key + region, no LLM key needed', () => {
  process.env.VOICE_PROVIDER = 'azure';
  process.env.AZURE_SPEECH_KEY = 'test-key';
  process.env.AZURE_SPEECH_REGION = 'eastasia';
  const config = freshConfig();
  assert.equal(config.tts.provider, 'azure');
  assert.equal(config.ttsConfigured, true);
  // narration must not depend on the LLM being configured
  assert.equal(config.demoMode, true);
});

test('azure provider without key falls back to unconfigured', () => {
  process.env.VOICE_PROVIDER = 'azure';
  const config = freshConfig();
  assert.equal(config.ttsConfigured, false);
});

test('browser provider (default) does not report server TTS', () => {
  process.env.VOICE_PROVIDER = 'browser';
  const config = freshConfig();
  assert.equal(config.tts.provider, 'browser');
  assert.equal(config.ttsConfigured, false);
});

test('LLM_EXTRA_BODY is parsed into config and bad JSON is ignored', () => {
  const load = (val) => {
    const p = require.resolve('../server/config');
    const old = process.env.LLM_EXTRA_BODY;
    // Set to '' (never delete) when the case is "unset": a local .env may
    // legitimately provide LLM_EXTRA_BODY, and loadEnvFile re-applies it for
    // any var absent from process.env. '' always parses to {} deterministically.
    if (val === undefined) process.env.LLM_EXTRA_BODY = '';
    else process.env.LLM_EXTRA_BODY = val;
    delete require.cache[p];
    const cfg = require(p);
    if (old === undefined) delete process.env.LLM_EXTRA_BODY;
    else process.env.LLM_EXTRA_BODY = old;
    delete require.cache[p];
    return cfg.llm.extraBody;
  };
  assert.deepEqual(load('{"thinking":{"type":"disabled"}}'), { thinking: { type: 'disabled' } });
  assert.deepEqual(load('not json'), {});
  assert.deepEqual(load(undefined), {});
});
