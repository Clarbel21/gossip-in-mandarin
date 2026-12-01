'use strict';

const express = require('express');
const config = require('../config');

const router = express.Router();

// Liveness + capability report (no secrets, booleans only).
router.get('/api/health', (req, res) => {
  res.json({
    app: 'gossip-in-mandarin',
    demoMode: config.demoMode,
    llm: {
      configured: config.llmConfigured,
      provider: config.llmConfigured ? config.llm.provider || 'custom' : null,
      model: config.llmConfigured ? config.llm.model : null,
    },
    tts: {
      provider: config.tts.provider,
      serverConfigured: config.ttsConfigured,
    },
  });
});

module.exports = router;
