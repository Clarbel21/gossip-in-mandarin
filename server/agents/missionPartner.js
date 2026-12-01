'use strict';

// Speaking-mission partner v2 (T2.1).
// The partner plays a cast member from the episode and chats with Clarine about
// the mission question. Code decides which mustUse expressions she actually
// used (never the LLM), when the mission is done, and sanitizes the feedback.
//
//   const opener = startMission({ episode, series });
//   const turn = await missionTurn({ episode, series, history, userText });
//   // turn = { reply, replyEn, nudge, upgrade, usedNow, usedSoFar, stillMissing, done, ... }

const { chatJson } = require('../llm');
const { loadPrompt } = require('../prompts');
const { usesTerm } = require('./episodeWriter');

const MAX_TURNS = 4;

function str(v) {
  return typeof v === 'string' ? v.trim() : '';
}

/** mustUse IDs → [{id, term}]. Review IDs resolve through termsById. */
function missionTerms(episode, termsById = {}) {
  const byId = new Map(episode.targets.map((t) => [t.id, t.term]));
  return episode.mission.mustUse
    .map((id) => ({ id, term: byId.get(id) || termsById[id] }))
    .filter((x) => x.term);
}

/** Default detector: exact term (or 拿……开刀-style frame). T2.2 replaces this with variant-aware detection. */
function defaultDetect(text, term) {
  return usesTerm(text, term);
}

function hanShare(text) {
  const chars = [...String(text).replace(/\s/g, '')];
  if (!chars.length) return 0;
  return chars.filter((c) => /\p{Script=Han}/u.test(c)).length / chars.length;
}

function partnerFor(episode, series) {
  const id = episode.mission.partnerRole || episode.cast[0].id;
  const bible = (series && series.cast.find((c) => c.id === id)) || {};
  const cast = episode.cast.find((c) => c.id === id) || {};
  return { ...bible, ...cast, id };
}

/** The partner's first line: the mission question, in character, plus the starter. */
function startMission({ episode, series, termsById }) {
  const partner = partnerFor(episode, series);
  return {
    partner: { id: partner.id, name: partner.name, voice: partner.voice },
    reply: episode.mission.question,
    replyEn: episode.mission.questionEn,
    starter: episode.mission.starter,
    mustUse: missionTerms(episode, termsById),
  };
}

/** Pure bookkeeping for one turn: what was used, what's missing, should we wrap up. */
function scoreTurn({ episode, history = [], userText, termsById, detect = defaultDetect, maxTurns = MAX_TURNS }) {
  const terms = missionTerms(episode, termsById);
  const userTurns = history.filter((h) => h.role === 'user').map((h) => h.text);
  const usedIn = (text) => terms.filter((t) => detect(text, t.term)).map((t) => t.id);

  const usedNow = usedIn(userText);
  const usedSoFar = [...new Set([...userTurns.flatMap(usedIn), ...usedNow])];
  const stillMissing = terms.map((t) => t.id).filter((id) => !usedSoFar.includes(id));
  const turnNumber = userTurns.length + 1;
  const notChinese = hanShare(userText) < 0.3;
  const wrapUp = !notChinese && ((stillMissing.length === 0 && turnNumber >= 2) || turnNumber >= maxTurns);

  return { terms, usedNow, usedSoFar, stillMissing, turnNumber, notChinese, wrapUp };
}

/** Clean the LLM's output so nothing invented reaches the UI. */
function sanitize(out, { userText, stillMissing, wrapUp, notChinese }) {
  const reply = str(out && out.reply).slice(0, 120);
  let upgrade = out && out.upgrade;
  if (
    notChinese ||
    !upgrade ||
    !str(upgrade.heard) ||
    !str(upgrade.better) ||
    !userText.includes(str(upgrade.heard)) || // must quote what she really said
    str(upgrade.heard) === str(upgrade.better)
  ) {
    upgrade = null;
  } else {
    upgrade = { heard: str(upgrade.heard), better: str(upgrade.better), why: str(upgrade.why) };
  }
  const nudge = !wrapUp && stillMissing.length && str(out && out.nudge) ? str(out.nudge) : null;
  return { reply, replyEn: str(out && out.replyEn), nudge, upgrade };
}

function levelBehavior(level) {
  return loadPrompt(`partner/level-${[5, 6, 7].includes(level) ? level : 5}`);
}

async function missionTurn({
  episode,
  series,
  history = [],
  userText,
  termsById,
  detect = defaultDetect,
  maxTurns = MAX_TURNS,
  llm = chatJson,
}) {
  const text = str(userText);
  if (!text) throw new Error('userText is required');

  const s = scoreTurn({ episode, history, userText: text, termsById, detect, maxTurns });
  const partner = partnerFor(episode, series);
  const termOf = new Map(s.terms.map((t) => [t.id, t.term]));
  const names = (ids) => ids.map((id) => termOf.get(id));

  const system = loadPrompt('partner/mission', {
    characterName: partner.name || partner.id,
    character: JSON.stringify(
      {
        name: partner.name,
        role: partner.role,
        personality: partner.personality,
        speechHabits: partner.speechHabits,
        catchphrases: partner.catchphrases,
      },
      null,
      2
    ),
    episode: JSON.stringify(
      { title: episode.title, story: episode.lines.map((l) => `${l.speaker}：${l.text}`).join('\n') },
      null,
      2
    ),
    question: episode.mission.question,
    mustUse: names(s.terms.map((t) => t.id)).join('、'),
    levelBehavior: levelBehavior(episode.level),
  });

  const messages = history.slice(-8).map((h) => ({
    role: h.role === 'user' ? 'user' : 'assistant',
    content: h.text,
  }));
  const user = JSON.stringify(
    {
      learnerSaid: text,
      usedNow: names(s.usedNow),
      usedSoFar: names(s.usedSoFar),
      stillMissing: names(s.stillMissing),
      wrapUp: s.wrapUp,
      notChinese: s.notChinese,
    },
    null,
    2
  );

  let out;
  let fallback = false;
  try {
    out = await llm({ system, messages, user, temperature: 0.8 });
  } catch (e) {
    fallback = true;
    out = { reply: s.wrapUp ? '行，今天就聊到这儿。下回接着说！' : '然后呢？你再多说一点。', replyEn: '' };
  }
  const clean = sanitize(out, { userText: text, ...s });
  if (!clean.reply) {
    clean.reply = '然后呢？你再多说一点。';
    fallback = true;
  }

  return {
    ...clean,
    usedNow: s.usedNow,
    usedSoFar: s.usedSoFar,
    stillMissing: s.stillMissing,
    turnNumber: s.turnNumber,
    notChinese: s.notChinese,
    done: s.wrapUp,
    partner: { id: partner.id, name: partner.name, voice: partner.voice },
    ...(fallback ? { fallback: true } : {}),
  };
}

module.exports = { startMission, missionTurn, scoreTurn, sanitize, missionTerms, MAX_TURNS };
