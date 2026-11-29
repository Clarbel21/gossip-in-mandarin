'use strict';

const config = require('../config');
const { chatJson } = require('../llm');
const demo = require('../demo/content');
const { loadPrompt } = require('../prompts');

// Prompt text lives in /prompts/partner.md.
const PARTNER_SYSTEM = loadPrompt('partner');

function clip(s, n) {
  return String(s || '').slice(0, n);
}

function validateReply(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('partner reply must be an object');
  const reaction = clip(raw.reaction, 300);
  const followUp = clip(raw.followUp, 300);
  if (!reaction || !followUp) throw new Error('partner reply missing reaction/followUp');
  const s = raw.suggestion && typeof raw.suggestion === 'object' ? raw.suggestion : {};
  return {
    reaction,
    followUp,
    suggestion: {
      heard: clip(s.heard, 300),
      natural: clip(s.natural, 300),
      note: clip(s.note, 400),
    },
  };
}

async function reply({ story, history, message }) {
  if (!config.llmConfigured) {
    // Demo mode: canned reply, explicitly NOT derived from the user's message.
    return demo.partnerReply(story, message);
  }

  const context = {
    故事标题: story.title || '',
    故事类型: story.source && story.source.label ? story.source.label : '',
    讨论问题: story.question || '',
    对话记录: (history || [])
      .slice(-10)
      .map((m) => `${m.role === 'user' ? '用户' : '伙伴'}：${clip(m.content, 400)}`),
    用户最新发言: clip(message, 800),
  };

  const raw = await chatJson({
    system: PARTNER_SYSTEM,
    user: JSON.stringify(context, null, 2),
    temperature: 0.8,
  });
  return validateReply(raw);
}

module.exports = { reply, validateReply, PARTNER_SYSTEM };
