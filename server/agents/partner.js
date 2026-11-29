'use strict';

const config = require('../config');
const { chatJson } = require('../llm');
const demo = require('../demo/content');
const { detectUsedExpressions } = require('../vocabulary');

const PARTNER_SYSTEM = `你是中文学习应用「吃瓜学中文」里的对话伙伴。设定：用户的中文已经不错（HSK4–5），你们刚一起听完一个八卦故事，现在像朋友一样聊这个瓜。你是陪聊的朋友，不是老师。

每次回复做三件事：
1. reaction：自然接话 1–3 句——共情、惊讶、吐槽或补充你自己的看法。像真朋友，不要复述用户的话，不要说"你的意思是…"。
2. followUp：提一个开放式追问（只问一个问题），要具体、跟故事或用户的经历有关，让对话能继续。
3. suggestion：从用户最新发言里挑一个可以更地道、更口语的地方：
   - 有更自然的说法 → natural 给改良版，note 用一两句话说明为什么（可带英文注释）。
   - 用户说得已经不错 → natural 给一个更口语、更"瓜味"的变体，note 里注明"你说的已经挺好，还可以更…"。
   - heard 原样摘录用户发言里的一小段（不要改写）。
   - 只挑一个点，不要每句都纠错。

其他规则：
- 语气轻松，全程简体中文；用户说英文或拼音时，在 reaction 里温柔地邀请对方用中文再说一遍，并给一个可以照着说的中文开头句。
- reaction+followUp 加起来不超过 80 个汉字；不要 emoji 轰炸，最多一个。
- 不要给学习内容打分，不要用"很好/不错，但是…"这种老师腔。
- 如果还有没用过的目标表达，优先用自然追问创造一个能用其中一个表达回答的机会；不要像测验一样点名要求造句。

输出：只输出一个严格 JSON 对象，不要 markdown 代码块：
{"reaction":"...","followUp":"...","suggestion":{"heard":"...","natural":"...","note":"..."}}`;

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

function buildPartnerContext({ story, history, message, usedExpressions = [] }) {
  const targets = Array.isArray(story.targetExpressions)
    ? story.targetExpressions.map((item) => item && item.term).filter(Boolean).slice(0, 5)
    : [];
  return {
    故事标题: clip(story.title, 120),
    故事类型: clip(story.source && story.source.label, 80),
    故事内容: Array.isArray(story.segments)
      ? story.segments.slice(0, 12).map((segment) => clip(segment && segment.text, 500)).filter(Boolean)
      : [],
    故事表达: Array.isArray(story.expressions)
      ? story.expressions.slice(0, 5).map((item) => clip(item && item.term, 80)).filter(Boolean)
      : [],
    讨论问题: clip(story.question, 500),
    目标表达: targets,
    已使用目标表达: usedExpressions.filter((term) => targets.includes(term)),
    尚未使用目标表达: targets.filter((term) => !usedExpressions.includes(term)),
    对话记录: (history || [])
      .slice(-12)
      .map((m) => `${m.role === 'user' ? '用户' : '伙伴'}：${clip(m.content, 400)}`),
    用户最新发言: clip(message, 800),
  };
}

async function replyWithModel({ story, history, message, usedExpressions = [], chat = chatJson }) {
  const justUsed = detectUsedExpressions(message, story.targetExpressions || story.expressions);
  const context = buildPartnerContext({
    story,
    history,
    message,
    usedExpressions: [...new Set([...usedExpressions, ...justUsed])],
  });

  const raw = await chat({
    system: PARTNER_SYSTEM,
    user: JSON.stringify(context, null, 2),
    temperature: 0.8,
  });
  return { ...validateReply(raw), usedExpressions: justUsed };
}

async function reply(args) {
  if (!config.llmConfigured) {
    const justUsed = detectUsedExpressions(
      args.message,
      args.story.targetExpressions || args.story.expressions
    );
    // Demo mode: canned reply, explicitly NOT derived from the user's message.
    return { ...demo.partnerReply(args.story, args.message), usedExpressions: justUsed };
  }
  return replyWithModel(args);
}

module.exports = { reply, replyWithModel, validateReply, buildPartnerContext, PARTNER_SYSTEM };
