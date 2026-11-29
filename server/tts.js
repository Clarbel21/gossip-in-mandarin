'use strict';

const config = require('./config');

// Voice names must look like zh-CN-XiaoxiaoNeural (or, with a regional dialect
// segment, zh-CN-liaoning-XiaobeiNeural). Client-supplied values are validated
// against this before use.
const NEURAL_VOICE_RE = /^[A-Za-z]{2,4}-[A-Za-z]{2,8}(-[a-z]{2,12})?-[A-Za-z]{1,20}Neural$/;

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

function clampPause(ms) {
  const n = Math.round(Number(ms) || 0);
  return Math.min(Math.max(n, 0), 2000);
}

// Build one SSML document from story segments: prosody rate, expressive
// style (only when explicitly requested — Azure neural voices support it,
// browser voices do not), and <break> pauses between segments.
function buildStorySsml(segments, { voice, speed = 1, useStyle = false } = {}) {
  let inner = '';
  segments.forEach((s, i) => {
    inner += escapeXml(s.text);
    if (i < segments.length - 1) {
      const pause = clampPause(s.pauseAfterMs);
      inner += pause > 0 ? `<break time='${pause}ms'/>` : '，';
    }
  });
  const body = useStyle
    ? `<mstts:express-as style='chat'>${inner}</mstts:express-as>`
    : inner;
  return (
    `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xmlns:mstts='https://www.w3.org/2001/mstts' xml:lang='zh-CN'>` +
    `<voice name='${voice}'><prosody rate='${prosodyRate(speed)}'>${body}</prosody></voice></speak>`
  );
}

function sanitizeSegments(raw) {
  if (!Array.isArray(raw)) return null;
  const segments = raw
    .slice(0, 40)
    .map((s) => ({
      text: String((s && s.text) || '').slice(0, 800),
      pauseAfterMs: clampPause(s && s.pauseAfterMs),
    }))
    .filter((s) => s.text);
  return segments.length ? segments : null;
}

function azureFetch(ssml) {
  const region = config.tts.region;
  return fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: 'POST',
    headers: {
      'Ocp-Apim-Subscription-Key': config.tts.apiKey,
      'Content-Type': 'application/ssml+xml',
      'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
      'User-Agent': 'gossip-in-mandarin',
    },
    body: ssml,
    signal: AbortSignal.timeout(30000),
  });
}

// Official Azure Speech Services — the same neural voice family as Microsoft
// Translator and Edge ("Xiaoxiao", "Yunxi", …). Requires AZURE_SPEECH_KEY.
// The chat style is only used when requested; if the synthesis call with the
// style fails, plain (style-free) SSML is tried before giving up.
async function synthesizeAzure({ text, speed, voice, segments, useStyle }) {
  const name = NEURAL_VOICE_RE.test(voice || '') ? voice : config.tts.voice;
  const rate = prosodyRate(speed);
  const story = buildStorySsml(segments, { voice: name, speed, useStyle });
  const wantStyle = Boolean(useStyle);

  async function attempt(ssml) {
    const res = await azureFetch(ssml);
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const e = new Error(`Azure TTS HTTP ${res.status}: ${errText.slice(0, 300)}`);
      e.status = res.status;
      throw e;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    return { buffer: buf, contentType: res.headers.get('content-type') || 'audio/mpeg', voice: name };
  }

  if (wantStyle) {
    try {
      return await attempt(story);
    } catch (e) {
      // style rejected → fall back to normal speech without express-as
      if (e.status === 400 || e.status === 422 || e.status === 500) {
        return attempt(buildStorySsml(segments, { voice: name, speed, useStyle: false }));
      }
      throw e;
    }
  }
  return attempt(story);
}

// OpenAI-compatible /audio/speech endpoint (plain text, no style support).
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
// Accepts either { text } or { segments: [{text, pauseAfterMs}] }.
async function synthesize({ text, segments: rawSegments, speed, voice, useStyle } = {}) {
  const segments = sanitizeSegments(rawSegments);
  if (config.tts.provider === 'azure' && config.ttsConfigured) {
    const safeSegments = segments || [{ text: String(text || '').slice(0, 4000), pauseAfterMs: 0 }];
    return synthesizeAzure({ text, speed, voice, segments: safeSegments, useStyle: Boolean(useStyle) });
  }
  if (config.tts.provider === 'openai' && config.ttsConfigured) {
    return synthesizeOpenai({ text: segments ? segments.map((s) => s.text).join('。') : text, speed, voice });
  }
  const e = new Error('server TTS not configured');
  e.status = 501;
  throw e;
}

module.exports = { synthesize, buildStorySsml, NEURAL_VOICE_RE };
