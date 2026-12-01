'use strict';

const express = require('express');
const fs = require('fs');
const path = require('path');
const config = require('./config');
const levelsRoutes = require('./routes/levels');
const { router: learnerRoutes } = require('./routes/learner');
const healthRoutes = require('./routes/health');
const storiesRoutes = require('./routes/stories');
const chatRoutes = require('./routes/chat');
const samplesRoutes = require('./routes/samples');
const episodesRoutes = require('./routes/episodes');
const ttsRoutes = require('./routes/tts');
const missionsRoutes = require('./routes/missions');
const sttRoutes = require('./routes/stt');

function createApp() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));
  app.use(learnerRoutes);
  // The new app (web/) once built with `npm run build:web`; the old public/ page stays as a fallback.
  const webDist = path.join(__dirname, '..', 'web', 'dist');
  const hasWeb = fs.existsSync(path.join(webDist, 'index.html'));
  if (hasWeb) app.use(express.static(webDist));
  app.use(express.static(path.join(__dirname, '..', 'public')));
  app.use(levelsRoutes);

  app.use(healthRoutes);
  app.use(storiesRoutes);
  app.use(chatRoutes);
  app.use(samplesRoutes);
  app.use(episodesRoutes);
  app.use(ttsRoutes);
  app.use(missionsRoutes);
  app.use(sttRoutes);

  return app;
}

if (require.main === module) {
  if (config.learnerSync.passphrase && config.learnerSync.passphrase.length < 12) {
    console.warn('Learner sync passphrase is shorter than 12 characters.');
  }
  const app = createApp();
  app.listen(config.port, () => {
    console.log(`🍉 吃瓜学中文 listening on http://127.0.0.1:${config.port}`);
    console.log(
      config.demoMode
        ? '   演示模式：未配置 LLM 密钥，故事与回复均为内置示例（已在界面明确标注）。'
        : `   LLM: ${config.llm.provider || 'custom'} · ${config.llm.model} | TTS: ${config.tts.provider}${config.ttsConfigured ? ' (server)' : ' (browser)'}`
    );
  });
}

module.exports = { createApp };
