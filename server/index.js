'use strict';

const express = require('express');
const path = require('path');
const config = require('./config');
const { writeStory } = require('./agents/scriptwriter');
const { reply } = require('./agents/partner');
const demo = require('./demo/content');
const tts = require('./tts');
const { CURATED_EXPRESSIONS, selectCuratedExpressions } = require('./vocabulary');

function createApp() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // Liveness + capability report (no secrets, booleans only).
  app.get('/api/health', (req, res) => {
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

  // Create a story (real-adapted or fictional).
  app.post('/api/stories', async (req, res) => {
    try {
      const mode = req.body && req.body.mode === 'real' ? 'real' : 'fiction';
      const input = String((req.body && req.body.input) || '').trim();
      if (input.length < 10) {
        return res.status(400).json({
          error: '请再多说一点：至少 10 个字，故事才有瓜可吃 🍉',
        });
      }
      if (input.length > 6000) {
        return res
          .status(400)
          .json({ error: '输入太长了（上限 6000 字），请精简一下' });
      }
      const targetExpressions = selectCuratedExpressions(req.body && req.body.targetExpressions);
      if (req.body && Array.isArray(req.body.targetExpressions) && req.body.targetExpressions.length > 0 && targetExpressions.length < 3) {
        return res.status(400).json({ error: '请选择 3–5 个目标表达' });
      }
      const story = await writeStory({ mode, input, targetExpressions: targetExpressions.map((item) => item.term) });
      res.json(story);
    } catch (e) {
      console.error('[POST /api/stories]', e.message);
      res.status(502).json({ error: `编剧 agent 出错了：${e.message}` });
    }
  });

  // One turn of the conversation partner. Stateless: the client sends the
  // story plus recent history each time.
  app.post('/api/chat', async (req, res) => {
    try {
      const story = req.body && req.body.story;
      if (!story || typeof story !== 'object' || !story.title) {
        return res.status(400).json({ error: '缺少故事上下文，请回到故事页' });
      }
      const message = String((req.body && req.body.message) || '').trim();
      if (!message) return res.status(400).json({ error: '想聊点什么呀？说两句吧 😄' });
      if (message.length > 2000) {
        return res.status(400).json({ error: '这段发言太长了，先说最想说的那句？' });
      }
      let history = Array.isArray(req.body.history) ? req.body.history : [];
      history = history
        .filter(
          (m) =>
            m &&
            (m.role === 'user' || m.role === 'partner') &&
            typeof m.content === 'string'
        )
        .slice(-12)
        .map((m) => ({ role: m.role, content: String(m.content).slice(0, 2000) }));

      const usedExpressions = Array.isArray(req.body.usedExpressions)
        ? req.body.usedExpressions.map((item) => String(item)).slice(0, 5)
        : [];
      const out = await reply({ story, history, message, usedExpressions });
      res.json(out);
    } catch (e) {
      console.error('[POST /api/chat]', e.message);
      res.status(502).json({ error: `对话伙伴出错了：${e.message}` });
    }
  });

  app.get('/api/vocabulary', (req, res) => {
    res.json({ expressions: CURATED_EXPRESSIONS });
  });

  // The three built-in sample episodes (demo listening / voice comparison).
  // Always labelled as demo — these are hand-written, never user-derived.
  app.get('/api/samples', (req, res) => {
    res.json({
      demo: true,
      note: '内置示例节目（人工编写），与任何用户输入无关；配置 AI 密钥后，剧集将根据你的话题生成。',
      stories: demo.samples(),
    });
  });

  // Optional server-side TTS (VOICE_PROVIDER=azure|openai). 501 in browser mode.
  app.post('/api/tts', async (req, res) => {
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

  return app;
}

if (require.main === module) {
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
