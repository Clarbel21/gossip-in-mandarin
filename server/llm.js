'use strict';

const fs = require('fs');
const path = require('path');
const config = require('./config');

class LlmError extends Error {}

// Pull the first balanced {...} object out of model output, tolerating
// code fences and any surrounding prose.
function extractJson(text) {
  let t = String(text || '').trim();
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const start = t.indexOf('{');
  if (start === -1) throw new LlmError('model returned no JSON object');
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < t.length; i++) {
    const ch = t[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
    } else if (ch === '"') {
      inStr = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) return t.slice(start, i + 1);
    }
  }
  throw new LlmError('unterminated JSON in model output');
}

// One chat-completion call against any OpenAI-compatible endpoint,
// returning parsed JSON. `jsonMode: auto` retries without response_format
// when the provider rejects it.
// `messages` (optional): earlier turns [{role: 'user'|'assistant', content}],
// placed between the system prompt and the new user message.
// ---------- usage budget ----------
// Every request counts toward LLM_DAILY_LIMIT (stored in data/private, git-ignored).
// After a quota/rate-limit answer (HTTP 429) we stop calling for the rest of the process.
let quotaHit = null;
const today = () => new Date().toISOString().slice(0, 10);

function readUsage() {
  try {
    const u = JSON.parse(fs.readFileSync(config.llm.usageFile, 'utf8'));
    return u && u.date === today() ? u : { date: today(), calls: 0 };
  } catch {
    return { date: today(), calls: 0 };
  }
}

function spendOneCall() {
  if (quotaHit) throw new LlmError(`AI provider quota reached earlier (${quotaHit}); not calling again until restart`);
  const usage = readUsage();
  if (memoryDate === usage.date) usage.calls = Math.max(usage.calls, memoryCalls);
  const limit = config.llm.dailyLimit;
  if (limit > 0 && usage.calls >= limit) {
    throw new LlmError(`daily AI limit reached (${usage.calls}/${limit} calls today; LLM_DAILY_LIMIT). Resets tomorrow.`);
  }
  usage.calls += 1;
  try {
    fs.mkdirSync(path.dirname(config.llm.usageFile), { recursive: true });
    fs.writeFileSync(config.llm.usageFile, JSON.stringify(usage));
  } catch {
    // Read-only disk: the in-process count below still applies.
  }
  memoryCalls = usage.calls;
  memoryDate = usage.date;
}
let memoryCalls = 0;
let memoryDate = '';

function llmUsage() {
  return { date: today(), calls: Math.max(readUsage().calls, memoryCalls), limit: config.llm.dailyLimit, quotaHit };
}

async function chatJson({ system, user, temperature, messages: history = [] } = {}) {
  if (!config.llmConfigured) {
    throw new LlmError('LLM not configured (demo mode)');
  }
  const url = `${config.llm.baseUrl}/chat/completions`;
  const messages = [
    { role: 'system', content: system },
    ...history
      .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: user },
  ];
  const bodyBase = {
    ...(config.llm.extraBody || {}),
    model: config.llm.model,
    messages,
    temperature: temperature ?? config.llm.temperature,
  };
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.llm.apiKey}`,
  };

  async function attempt(useJsonMode) {
    spendOneCall();
    const body = { ...bodyBase };
    if (useJsonMode) body.response_format = { type: 'json_object' };
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(config.llm.timeoutMs),
      });
    } catch (err) {
      // Node's fetch only says "fetch failed"; the useful part is err.cause.
      const cause = err && err.cause ? err.cause.code || err.cause.message : '';
      const why = err && (err.name === 'TimeoutError' || err.name === 'AbortError') ? `no full answer within ${config.llm.timeoutMs} ms; raise LLM_TIMEOUT_MS or turn off thinking mode via LLM_EXTRA_BODY` : cause || (err && err.message);
      throw new LlmError(`could not reach ${new URL(url).host} (${why}). Check LLM_BASE_URL, your internet/VPN/proxy, or try another provider.`);
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      if (res.status === 429) quotaHit = `HTTP 429: ${errText.slice(0, 120)}`;
      const e = new LlmError(`LLM HTTP ${res.status}: ${errText.slice(0, 300)}`);
      e.status = res.status;
      throw e;
    }
    let data;
    try {
      data = await res.json();
    } catch (err) {
      if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
        throw new LlmError(`the model took longer than ${config.llm.timeoutMs} ms. Raise LLM_TIMEOUT_MS, or turn off the model's thinking mode (see LLM_EXTRA_BODY in .env.example).`);
      }
      throw err;
    }
    const content = data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : null;
    if (!content) throw new LlmError('empty LLM response');
    return content;
  }

  let content;
  if (config.llm.jsonMode === 'on') {
    content = await attempt(true);
  } else if (config.llm.jsonMode === 'off') {
    content = await attempt(false);
  } else {
    try {
      content = await attempt(true);
    } catch (e) {
      if (e.status === 400 || e.status === 422) content = await attempt(false);
      else throw e;
    }
  }
  return JSON.parse(extractJson(content));
}

module.exports = { chatJson, extractJson, LlmError, llmUsage };
