'use strict';

function parseExtraBody(raw) {
  if (!raw || !raw.trim()) return {};
  try {
    const v = JSON.parse(raw);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    console.warn('LLM_EXTRA_BODY is not valid JSON; ignoring it.');
    return {};
  }
}

const fs = require('fs');
const path = require('path');

// Tiny .env loader (no dependency). Never overrides vars already in the real env.
function loadEnvFile(file) {
  try {
    const raw = fs.readFileSync(file, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      let val = m[2].trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!(m[1] in process.env)) process.env[m[1]] = val;
    }
  } catch (_) {
    /* no .env file — fine, demo mode */
  }
}
loadEnvFile(path.join(__dirname, '..', '.env'));

// Known OpenAI-compatible providers and their default base URLs.
const PROVIDER_BASES = {
  openai: 'https://api.openai.com/v1',
  deepseek: 'https://api.deepseek.com/v1',
  zhipu: 'https://open.bigmodel.cn/api/paas/v4',
  moonshot: 'https://api.moonshot.cn/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
};

const config = {
  stt: {
    apiKey: (process.env.STT_API_KEY || '').trim(),
    baseUrl: (process.env.STT_BASE_URL || 'https://api.openai.com/v1').trim().replace(/\/+$/, ''),
    model: (process.env.STT_MODEL || 'whisper-1').trim(),
  },
  port: Number(process.env.PORT || 3000),
  learnerSync: {
    passphrase: process.env.LEARNER_SYNC_PASSPHRASE || '',
    databasePath: process.env.LEARNER_DB_PATH || path.join(__dirname, '..', 'data', 'private', 'learner.sqlite'),
    secureCookies: process.env.NODE_ENV === 'production',
  },
  llm: {
    provider: (process.env.LLM_PROVIDER || '').trim().toLowerCase(),
    baseUrl: (process.env.LLM_BASE_URL || '').trim().replace(/\/+$/, ''),
    apiKey: (process.env.LLM_API_KEY || '').trim(),
    model: (process.env.LLM_MODEL || '').trim(),
    temperature: Number(process.env.LLM_TEMPERATURE || 0.9),
    jsonMode: (process.env.LLM_JSON_MODE || 'auto').trim().toLowerCase(), // auto|on|off
    timeoutMs: Number(process.env.LLM_TIMEOUT_MS || 300000),
    // Extra JSON merged into every chat request, for provider-specific options.
    // e.g. GLM thinking off: LLM_EXTRA_BODY={"thinking":{"type":"disabled"}}
    extraBody: parseExtraBody(process.env.LLM_EXTRA_BODY),
    // Max LLM requests per day (all features together). 0 = no limit.
    dailyLimit: Number(process.env.LLM_DAILY_LIMIT ?? 60),
    usageFile: process.env.LLM_USAGE_FILE || path.join(__dirname, '..', 'data', 'private', 'llm-usage.json'),
  },
  tts: {
    provider: (process.env.VOICE_PROVIDER || 'browser').trim().toLowerCase(), // browser|azure|openai
    baseUrl: (process.env.TTS_BASE_URL || '').trim().replace(/\/+$/, ''),
    apiKey: (process.env.TTS_API_KEY || '').trim(),
    model: (process.env.TTS_MODEL || 'gpt-4o-mini-tts').trim(),
    voice: (process.env.TTS_VOICE || 'shimmer').trim(),
    region: (process.env.AZURE_SPEECH_REGION || '').trim(),
  },
};

// Resolve default base URLs from provider names.
if (!config.llm.baseUrl && PROVIDER_BASES[config.llm.provider]) {
  config.llm.baseUrl = PROVIDER_BASES[config.llm.provider];
}
if (config.tts.provider === 'openai' && !config.tts.baseUrl) {
  config.tts.baseUrl = config.llm.baseUrl || PROVIDER_BASES.openai;
}
// Azure Speech uses its own key variable; TTS_API_KEY stays as the OpenAI-compatible one.
if (config.tts.provider === 'azure' && !config.tts.apiKey) {
  config.tts.apiKey = (process.env.AZURE_SPEECH_KEY || '').trim();
}
// TTS keys fall back to the LLM key when unset (common: one key, both features).
if (!config.tts.apiKey) config.tts.apiKey = config.llm.apiKey;

config.llmConfigured = Boolean(config.llm.apiKey && config.llm.baseUrl && config.llm.model);
config.demoMode = !config.llmConfigured;
// Server-side narration: official Azure Speech (same neural voices as
// Microsoft Translator / Edge) or an OpenAI-compatible TTS endpoint.
config.ttsConfigured =
  (config.tts.provider === 'azure' && Boolean(config.tts.apiKey && config.tts.region)) ||
  (config.tts.provider === 'openai' && Boolean(config.tts.apiKey && config.tts.baseUrl));

module.exports = config;
