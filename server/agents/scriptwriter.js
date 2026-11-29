'use strict';

const crypto = require('crypto');
const config = require('../config');
const { chatJson } = require('../llm');
const demo = require('../demo/content');
const { loadPrompt } = require('../prompts');

// ---------- Prompts ----------
// Prompt text lives in /prompts/scriptwriter/*.md (shared with content scripts).

const OUTPUT_CONTRACT = loadPrompt('scriptwriter/output-contract');
const FRIEND_VOICE = loadPrompt('scriptwriter/friend-voice');
const REAL_SYSTEM = loadPrompt('scriptwriter/real', {
  friendVoice: FRIEND_VOICE,
  outputContract: OUTPUT_CONTRACT,
});
const FICTION_SYSTEM = loadPrompt('scriptwriter/fiction', {
  friendVoice: FRIEND_VOICE,
  outputContract: OUTPUT_CONTRACT,
});

// ---------- Validation / normalization ----------

const TONES = new Set(['hook', 'setup', 'curious', 'confiding', 'surprised', 'twist', 'thoughtful', 'invite']);

function str(v, fallback = '') {
  return typeof v === 'string' ? v.trim() : fallback;
}

function validateStory(raw, mode) {
  if (!raw || typeof raw !== 'object') throw new Error('story JSON must be an object');

  const segments = Array.isArray(raw.segments)
    ? raw.segments
        .map((s) => {
          const tone = str(s && s.tone).toLowerCase();
          const pause = Number(s && s.pauseAfterMs);
          return {
            speaker: str(s && s.speaker, '我') || '我',
            text: str(s && s.text),
            tone: TONES.has(tone) ? tone : '',
            pauseAfterMs: Number.isFinite(pause) ? Math.min(Math.max(Math.round(pause), 0), 800) : 0,
          };
        })
        .filter((s) => s.text)
    : [];
  if (segments.length < 2) throw new Error('story has too few segments');

  const expressions = Array.isArray(raw.expressions) ? raw.expressions : [];
  const clean = expressions
    .map((e) => ({
      term: str(e && e.term),
      pinyin: str(e && e.pinyin),
      meaningZh: str(e && e.meaningZh),
      meaningEn: str(e && e.meaningEn),
      example: str(e && e.example),
      examplePinyin: str(e && e.examplePinyin),
    }))
    .filter((e) => e.term && e.example);
  if (clean.length < 3) throw new Error('story must include 3 expressions');

  const question = str(raw.question);
  if (!question) throw new Error('story must include a discussion question');

  const src = raw.source && typeof raw.source === 'object' ? raw.source : {};
  const source =
    mode === 'real'
      ? {
          label: str(src.label, '真实经历改编'),
          note: str(src.note, '改编自用户提供的内容，人名与地点已做化名/模糊化处理。'),
          facts: str(src.facts),
          disclaimer: str(src.disclaimer, '本故事为语言学习改编，不指涉任何真实个人。'),
        }
      : {
          label: str(src.label, '虚构故事'),
          note: str(src.note, '本故事由 AI 原创编写，人物与情节均为虚构，如有雷同纯属巧合。'),
          facts: '',
          disclaimer: str(src.disclaimer, '虚构故事仅供语言学习使用。'),
        };

  return {
    title: str(raw.title, '一个没有标题的瓜'),
    teaser: str(raw.teaser),
    segments,
    expressions: clean.slice(0, 3),
    question,
    questionEn: str(raw.questionEn),
    source,
  };
}

function finalize(story, { mode, demoFlag }) {
  story.id = crypto.randomUUID();
  story.mode = mode;
  story.demo = Boolean(demoFlag);
  story.createdAt = new Date().toISOString();
  return story;
}

// ---------- Public API ----------

async function writeStory({ mode, input }) {
  if (!config.llmConfigured) {
    // Demo mode: canned story, explicitly NOT derived from the input.
    return finalize(demo.storyFor(mode, input), { mode, demoFlag: true });
  }

  const system = mode === 'real' ? REAL_SYSTEM : FICTION_SYSTEM;
  const user =
    mode === 'real'
      ? `【用户提供的真实经历或来源】\n${input}\n\n请改编成"朋友讲给你听"的小故事，遵守真实模式铁律。`
      : `【主题或场景】\n${input}\n\n请原创一个有社交两难、可信的"朋友讲给你听"的故事。`;

  const raw = await chatJson({ system, user, temperature: 0.9 });
  const story = validateStory(raw, mode);
  return finalize(story, { mode, demoFlag: false });
}

module.exports = { writeStory, validateStory, REAL_SYSTEM, FICTION_SYSTEM };
