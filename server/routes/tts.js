'use strict';

const express = require('express');
const tts = require('../tts');

const router = express.Router();

// Optional server-side TTS (VOICE_PROVIDER=azure|openai). 501 in browser mode.
router.post('/api/tts', async (req, res) => {
  try {
    const body = req.body || {};
    const text = String(body.text || '').trim();
    if (!text && !Array.isArray(body.segments)) {
      return res.status(400).json({ error: '没有要合成的文字' });
    }
    const { buffer, contentType } = await tts.synthesize({
      text,
      segments: body.segments,
      speed: body.speed,
      voice: body.voice,
      useStyle: body.useStyle,
    });
    res.set('Content-Type', contentType);
    res.send(buffer);
  } catch (e) {
    console.error('[POST /api/tts]', e.message);
    res
      .status(e.status || 502)
      .json({ error: `语音合成不可用：${e.message}`, fallback: 'browser' });
  }
});

module.exports = router;
