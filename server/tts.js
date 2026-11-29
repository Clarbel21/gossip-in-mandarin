'use strict';

const config = require('./config');

// Server-side TTS via an OpenAI-compatible /audio/speech endpoint.
// The default voice provider is "browser" (Web Speech API in the client);
// this is only used when VOICE_PROVIDER=openai and credentials exist.
async function synthesize({ text, speed } = {}) {
  if (!config.ttsConfigured) {
    const e = new Error('server TTS not configured');
    e.status = 501;
    throw e;
  }
  const res = await fetch(`${config.tts.baseUrl}/audio/speech`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.tts.apiKey}`,
    },
    body: JSON.stringify({
      model: config.tts.model,
      voice: config.tts.voice,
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
  return { buffer: buf, contentType: res.headers.get('content-type') || 'audio/mpeg' };
}

module.exports = { synthesize };
