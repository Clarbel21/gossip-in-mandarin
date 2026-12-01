'use strict';

const express = require('express');
const config = require('../config');

const router = express.Router();
const formats = new Map([
  ['audio/webm', 'webm'],
  ['video/webm', 'webm'],
  ['audio/mp4', 'mp4'],
  ['video/mp4', 'mp4'],
  ['audio/mpeg', 'mp3'],
  ['audio/wav', 'wav'],
  ['audio/x-wav', 'wav'],
  ['audio/ogg', 'ogg'],
  ['application/ogg', 'ogg'],
]);
const windowMs = 60_000;
let windowEnds = 0;
let requests = 0;
let active = 0;

router.get('/api/stt', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ available: Boolean(config.stt.apiKey) });
});

router.post(
  '/api/stt',
  (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!config.stt.apiKey)
      return res.status(503).json({ error: 'Server transcription is disabled' });
    const extension = formats.get(req.headers['content-type']?.split(';')[0].trim().toLowerCase());
    if (!extension) return res.status(415).json({ error: 'Unsupported audio format' });
    req.audioExtension = extension;
    next();
  },
  express.raw({ type: () => true, limit: '5mb', inflate: false }),
  async (req, res) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length) {
      return res.status(400).json({ error: 'Send a nonempty audio recording' });
    }
    const now = Date.now();
    if (now >= windowEnds) {
      windowEnds = now + windowMs;
      requests = 0;
    }
    if (requests >= 12 || active >= 2) {
      res.set('Retry-After', String(requests >= 12 ? Math.ceil((windowEnds - now) / 1000) : 5));
      return res.status(429).json({ error: 'Server transcription is busy. Try again soon.' });
    }

    requests++;
    active++;
    try {
      const body = new FormData();
      body.set('file', new Blob([req.body]), `speech.${req.audioExtension}`);
      body.set('model', config.stt.model);
      body.set('language', 'zh');
      const response = await fetch(`${config.stt.baseUrl}/audio/transcriptions`, {
        method: 'POST',
        body,
        headers: { Authorization: `Bearer ${config.stt.apiKey}` },
        signal: AbortSignal.timeout(30_000),
        redirect: 'error',
      });
      if (!response.ok)
        return res.status(502).json({ error: 'Transcription provider returned an error' });
      const data = await response.json();
      if (typeof data.text !== 'string') {
        return res
          .status(502)
          .json({ error: 'Transcription provider returned an invalid response' });
      }
      res.json({ text: data.text.trim().slice(0, 2000) });
    } catch (error) {
      const timeout = error.name === 'TimeoutError' || error.name === 'AbortError';
      res.status(timeout ? 504 : 502).json({
        error: timeout ? 'Transcription timed out' : 'Transcription provider unavailable',
      });
    } finally {
      active--;
    }
  },
  (error, req, res, next) => {
    if (error.type === 'entity.too.large')
      return res.status(413).json({ error: 'Recording exceeds 5 MB' });
    if (error.status === 415)
      return res.status(415).json({ error: 'Compressed uploads are not supported' });
    next(error);
  },
);

module.exports = router;
