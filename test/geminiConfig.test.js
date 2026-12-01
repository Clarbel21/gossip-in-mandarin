'use strict';

const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const test = require('node:test');
const configPath = require.resolve('../server/config');

test('Gemini preset points at the Google OpenAI compatibility endpoint', () => {
  const getBase = (override) =>
    execFileSync(
      process.execPath,
      ['-e', 'process.stdout.write(require(process.argv[1]).llm.baseUrl)', configPath],
      { encoding: 'utf8', env: { ...process.env, LLM_PROVIDER: 'gemini', LLM_BASE_URL: override } },
    );
  assert.equal(getBase(''), 'https://generativelanguage.googleapis.com/v1beta/openai');
  assert.equal(getBase('https://example.test/v1/'), 'https://example.test/v1');
});
