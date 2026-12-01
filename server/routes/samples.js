'use strict';

const express = require('express');
const demo = require('../demo/content');

const router = express.Router();

// The three built-in sample episodes (demo listening / voice comparison).
// Always labelled as demo — these are hand-written, never user-derived.
router.get('/api/samples', (req, res) => {
  res.json({
    demo: true,
    note: '内置示例节目（人工编写），与任何用户输入无关；配置 AI 密钥后，剧集将根据你的话题生成。',
    stories: demo.samples(),
  });
});

module.exports = router;
