'use strict';

// Speaking-mission partner (T2.1). The LLM is faked: these tests cover the code
// that decides what Clarine used, when the mission ends, and what feedback is
// allowed through. Conversation quality needs a real-LLM run (scripts/try-mission.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const episode = require('../content/episodes/office-01/001.json'); // mustUse: 沉住气, 套近乎
const ep2 = require('../content/episodes/office-01/002.json');
const series = require('../content/series/office-01.json');
const { startMission, missionTurn, scoreTurn, sanitize } = require('../server/agents/missionPartner');

const CZQ = 'expr:chen-zhu-qi';
const TJH = 'expr:tao-jin-hu';
const user = (text) => ({ role: 'user', text });
const partner = (text) => ({ role: 'partner', text });

// Plays a whole conversation through scoreTurn and returns each turn's result.
function play(turns, opts = {}) {
  const history = [];
  return turns.map((text) => {
    const r = scoreTurn({ episode, history, userText: text, ...opts });
    history.push(user(text), partner('……'));
    return r;
  });
}

test('mission opener comes from the episode, in the partner role', () => {
  const o = startMission({ episode, series });
  assert.equal(o.partner.id, episode.mission.partnerRole);
  assert.equal(o.reply, episode.mission.question);
  assert.deepEqual(o.mustUse.map((m) => m.term), ['沉住气', '套近乎']);
});

// ---------- 10 scripted conversations ----------

test('T1: both expressions in the first answer → keep chatting one more turn, then done', () => {
  const [a, b] = play(['我会先沉住气，不会急着去套近乎，新领导最烦这种人。', '对，先看看他到底想干嘛。']);
  assert.deepEqual(a.usedNow, [CZQ, TJH]);
  assert.deepEqual(a.stillMissing, []);
  assert.equal(a.wrapUp, false, 'never end after a single answer');
  assert.equal(b.wrapUp, true);
});

test('T2: one expression per turn → done when the second one lands', () => {
  const [a, b] = play(['要是我，我先沉住气，观察一个礼拜。', '然后再找机会跟他套近乎。']);
  assert.deepEqual(a.stillMissing, [TJH]);
  assert.deepEqual(b.usedNow, [TJH]);
  assert.deepEqual(b.usedSoFar, [CZQ, TJH]);
  assert.equal(b.wrapUp, true);
});

test('T3: never uses them → mission still ends after 4 turns', () => {
  const r = play(['我会观察一下。', '因为我不了解他。', '也许他人不错。', '反正我不着急。']);
  assert.deepEqual(r.map((t) => t.wrapUp), [false, false, false, true]);
  assert.deepEqual(r[3].stillMissing, [CZQ, TJH]);
});

test('T4: answer in English → flagged, does not count as a turn toward wrap-up', () => {
  const [a] = play(['I would just wait and see what he does first.']);
  assert.equal(a.notChinese, true);
  assert.equal(a.wrapUp, false);
});

test('T5: answer in pinyin → flagged as not Chinese', () => {
  const [a] = play(['wo hui xian chen zhu qi']);
  assert.equal(a.notChinese, true);
  assert.deepEqual(a.usedNow, []);
});

test('T6: the opposite form 沉不住气 does not count as 沉住气', () => {
  const [a] = play(['我肯定沉不住气，第二天就去找他了。']);
  assert.deepEqual(a.usedNow, []);
});

test('T7: reduplicated 套套近乎 counts; detector is swappable for variants like 套个近乎 (T2.2)', () => {
  assert.deepEqual(play(['我会去跟他套套近乎。'])[0].usedNow, [TJH]);
  const loose = (text, term) => (term === '套近乎' ? /套.{0,2}近乎/.test(text) : text.includes(term));
  assert.deepEqual(play(['我会去跟他套个近乎。'], { detect: loose })[0].usedNow, [TJH]);
});

test('T8: code-switching with some English is still Chinese and still counts', () => {
  const [a] = play(['我觉得Kevin这个人有点fake，所以先沉住气吧。']);
  assert.equal(a.notChinese, false);
  assert.deepEqual(a.usedNow, [CZQ]);
});

test('T9: an expression used in an earlier turn stays counted', () => {
  const r = play(['先沉住气。', '我不会去拍马屁。', '反正我不急。']);
  assert.deepEqual(r[2].usedSoFar, [CZQ]);
  assert.deepEqual(r[2].stillMissing, [TJH]);
});

test('T10: mustUse can include a review expression, resolved via termsById', () => {
  const ep = { ...ep2, mission: { ...ep2.mission, mustUse: ['expr:xin-xu', 'expr:shuo-bu-ding'] } };
  const r = scoreTurn({
    episode: ep,
    userText: '说不定写的人现在特别心虚。',
    termsById: { 'expr:shuo-bu-ding': '说不定' },
  });
  assert.deepEqual(r.usedNow, ['expr:xin-xu', 'expr:shuo-bu-ding']);
});

// ---------- feedback sanitizing ----------

test('sanitize: upgrade must quote what she actually said', () => {
  const base = { userText: '我会先观察他一下。', stillMissing: [TJH], wrapUp: false, notChinese: false };
  const ok = sanitize({ reply: '行啊', upgrade: { heard: '观察他一下', better: '先观望观望', why: 'more casual' } }, base);
  assert.equal(ok.upgrade.better, '先观望观望');
  assert.equal(sanitize({ reply: '行', upgrade: { heard: '我很想', better: 'x', why: '' } }, base).upgrade, null);
  assert.equal(sanitize({ reply: '行', upgrade: { heard: '观察', better: '观察', why: '' } }, base).upgrade, null);
});

test('sanitize: no nudge once everything is used or on the last turn; no upgrade for English', () => {
  const s = sanitize({ reply: '好', nudge: 'Try 套近乎', upgrade: null }, { userText: 'x', stillMissing: [], wrapUp: false });
  assert.equal(s.nudge, null);
  const w = sanitize({ reply: '好', nudge: 'Try 套近乎' }, { userText: 'x', stillMissing: [TJH], wrapUp: true });
  assert.equal(w.nudge, null);
  const e = sanitize(
    { reply: '用中文说说？', upgrade: { heard: 'wait', better: '等等', why: '' } },
    { userText: 'I would wait', stillMissing: [TJH], wrapUp: false, notChinese: true }
  );
  assert.equal(e.upgrade, null);
});

// ---------- full turn with a fake LLM ----------

test('missionTurn sends character, level and history; returns code-decided usage', async () => {
  let seen;
  const llm = async (args) => {
    seen = args;
    return {
      reply: '你这么想就对了。那要是Kevin主动找你聊呢？',
      replyEn: 'Good call. What if Kevin comes to you first?',
      nudge: 'Try 套近乎 when you talk about how you would treat Kevin.',
      upgrade: { heard: '先看一看', better: '先观望观望', why: 'More natural in casual speech.' },
    };
  };
  const t = await missionTurn({
    episode,
    series,
    history: [partner(episode.mission.question)],
    userText: '我会先沉住气，先看一看。',
    llm,
  });
  assert.match(seen.system, /阿杰/, 'plays the partnerRole character');
  assert.match(seen.system, /HSK 5/);
  assert.equal(seen.messages[0].role, 'assistant');
  assert.deepEqual(t.usedNow, [CZQ]);
  assert.deepEqual(t.stillMissing, [TJH]);
  assert.equal(t.done, false);
  assert.ok(t.nudge);
  assert.equal(t.upgrade.better, '先观望观望');
});

test('missionTurn falls back gracefully when the LLM fails', async () => {
  const t = await missionTurn({
    episode,
    series,
    userText: '我会先沉住气。',
    llm: async () => {
      throw new Error('timeout');
    },
  });
  assert.equal(t.fallback, true);
  assert.ok(t.reply);
  assert.deepEqual(t.usedNow, [CZQ]);
});
