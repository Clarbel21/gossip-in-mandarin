'use strict';

const express = require('express');
const { reply } = require('../agents/partner');

const router = express.Router();

// One turn of the conversation partner. Stateless: the client sends the
// story plus recent history each time.
router.post('/api/chat', async (req, res) => {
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
        (m) => m && (m.role === 'user' || m.role === 'partner') && typeof m.content === 'string',
      )
      .slice(-12)
      .map((m) => ({ role: m.role, content: String(m.content).slice(0, 2000) }));

    const out = await reply({ story, history, message });
    res.json(out);
  } catch (e) {
    console.error('[POST /api/chat]', e.message);
    res.status(502).json({ error: `对话伙伴出错了：${e.message}` });
  }
});

module.exports = router;
