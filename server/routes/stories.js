'use strict';

const express = require('express');
const { writeStory } = require('../agents/scriptwriter');

const router = express.Router();

// Create a story (real-adapted or fictional).
router.post('/api/stories', async (req, res) => {
  try {
    const mode = req.body && req.body.mode === 'real' ? 'real' : 'fiction';
    const input = String((req.body && req.body.input) || '').trim();
    if (input.length < 10) {
      return res.status(400).json({
        error: '请再多说一点：至少 10 个字，故事才有瓜可吃 🍉',
      });
    }
    if (input.length > 6000) {
      return res.status(400).json({ error: '输入太长了（上限 6000 字），请精简一下' });
    }
    const story = await writeStory({ mode, input });
    res.json(story);
  } catch (e) {
    console.error('[POST /api/stories]', e.message);
    res.status(502).json({ error: `编剧 agent 出错了：${e.message}` });
  }
});

module.exports = router;
