'use strict';

const config = require('./config');

// Voice names must look like zh-CN-XiaoxiaoNeural etc. Client-supplied values
// are validated against this before use.
const NEURAL_VOICE_RE = /^[A-Za-z]{2,4}-[A-Za-z]{2,8}-[A-Za-z]{1,20}Neural$/;

function prosodyRate(speed) {
  const pct = Math.round((Math.min(Math.max(Number(speed) || 1, 0.25), 4) - 1) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function ssmlFor(text, voice, speed) {
  return (
    `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='zh-CN'>` +
    `<voice name='${voice}'><prosody rate='${prosodyRate(speed)}'>${escapeXml(text)}</prosody></voice></speak>`
  );
}

// Official Azure Speech Services — the same neural voice family as Microsoft
// Translator and Edge ("Xiaoxiao", "Yunxi", …). Requires AZURE_SPEECH_KEY.
async function synthesizeAzure({ text, speed, voice }) {
  const name = NEURAL_VOICE_RE.test(voice || '') ? voice : config.tts.voice;
  const region = config.tts.region;
  const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': config.tts.apiKey,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'gossip-in-mandarin',
    },
    body: ssmlFor(String(text || '').slice(0, 4000), name, speed),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const e = new Error(`Azure TTS HTTP ${res.status}: ${errText.slice(0, 300)}`);
    e.status = res.status;
    throw e;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  return { buffer: buf, contentType: res.headers.get('content-type') || 'audio/mpeg', voice: name };
}

// OpenAI-compatible /audio/speech endpoint.
async function synthesizeOpenai({ text, speed, voice }) {
  const name = NEURAL_VOICE_RE.test(voice || '') ? config.tts.voice : voice || config.tts.voice;
  const res = await fetch(`${config.tts.baseUrl}/audio/speech`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.tts.apiKey}`,
    },
    body: JSON.stringify({
      model: config.tts.model,
      voice: name,
      input: String(text || '').slice(0, 4000),
      speed: Math.min(Math.max(Number(speed) || 1, 0.25), 4),
      response_format: 'mp3',
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const e = new Error(`TTS HTTP ${res.status}: ${errText.slice(0, 300)}`);
    e.status = res.status;
    throw e;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  return { buffer: buf, contentType: res.headers.get('content-type') || 'audio/mpeg', voice: name };
}

// Server-side narration dispatch. The default "browser" provider needs no
// server call at all — this is only used when VOICE_PROVIDER=azure|openai.
async function synthesize({ text, speed, voice } = {}) {
  if (config.tts.provider === 'azure' && config.ttsConfigured) {
    return synthesizeAzure({ text, speed, voice });
  }
  if (config.tts.provider === 'openai' && config.ttsConfigured) {
    return synthesizeOpenai({ text, speed, voice });
  }
  const e = new Error('server TTS not configured');
  e.status = 501;
  throw e;
}

module.exports = { synthesize, NEURAL_VOICE_RE };
