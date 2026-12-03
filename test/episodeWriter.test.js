'use strict';

// Unit tests for the episode writer pipeline. The LLM is faked, so no network.
const test = require('node:test');
const assert = require('node:assert/strict');
const series = require('../content/series/uni-01.json');
const { toExprId } = require('../server/exprId');
const {
  writeEpisode,
  assembleEpisode,
  applyEdits,
  checkGate,
  pickCandidates,
  usesTerm,
} = require('../server/agents/episodeWriter');

// ---------- expression IDs ----------

test('toExprId: tone marks stripped, syllables split, spacing irrelevant', () => {
  assert.equal(toExprId('shuōbudìng'), 'expr:shuo-bu-ding');
  assert.equal(toExprId('shuō bu dìng'), 'expr:shuo-bu-ding');
  assert.equal(toExprId('bā zì hái méi yì piě'), 'expr:ba-zi-hai-mei-yi-pie');
  assert.equal(toExprId('tào jìnhu'), 'expr:tao-jin-hu');
  assert.equal(toExprId('lǜshī'), 'expr:lv-shi');
  assert.equal(toExprId("nǚ'ér"), 'expr:nv-er');
  assert.equal(toExprId('xiǎng kāi diǎnr'), 'expr:xiang-kai-dianr');
});

// ---------- usesTerm ----------

test('usesTerm handles plain terms and 拿……开刀-style frames', () => {
  assert.ok(usesTerm('你们俩先沉住气。', '沉住气'));
  assert.ok(usesTerm('八成是要拿人开刀了。', '拿……开刀'));
  assert.ok(!usesTerm('他开刀了，拿了东西。', '拿……开刀'), 'parts must be in order');
  assert.ok(!usesTerm('沉不住气', '沉住气'));
});

// ---------- candidates ----------

test('pickCandidates: right level, skips known, puts bible ideas first', () => {
  const spoken = [
    { id: 'expr:hua-shui', term: '划水', level: 5, meaningEn: 'slack off' },
    { id: 'expr:shuai-guo', term: '甩锅', level: 5, meaningEn: 'pass the buck' },
    { id: 'expr:zhi-sang-ma-huai', term: '指桑骂槐', level: 7, meaningEn: 'veiled insult' },
    { id: 'expr:shuo-bai-le', term: '说白了', level: 4, meaningEn: 'bluntly' },
  ];
  const out = pickCandidates({ spoken, level: 5, known: ['expr:hua-shui'], ideas: ['甩锅'] });
  assert.deepEqual(out.map((c) => c.term), ['甩锅', '说白了']);
});

// ---------- assembly ----------

const LINES = [
  ['laowang', '家人们，出大事了。小组作业周五就要交了。'],
  ['tingting', '先别急。谁没交？'],
  ['laowang', '还能有谁，大刘呗。三天了，一条消息都没回。'],
  ['akai', '笑死，他这是明摆着在划水。'],
  ['tingting', '讲道理啊，他那部分是最难的。现在火烧眉毛了。'],
  ['laowang', '要不我们先帮他做了？'],
  ['tingting', '凭什么？做完了到时候出了问题，他还能甩锅给我们。'],
  ['akai', '无所谓啦，我去他宿舍找他。'],
  ['laowang', '你们说，到底是该等他，还是直接告诉老师？'],
];

function draft(overrides = {}) {
  return {
    title: '有人划水',
    teaser: '小组作业周五交，大刘三天没回消息。',
    teaserEn: 'The group project is due Friday and Daliu has been silent for three days.',
    previously: '',
    lines: LINES.map(([speaker, text]) => ({ speaker, text, en: 'EN', tone: 'setup', pauseAfterMs: 200 })),
    targets: [
      { term: '划水', pinyin: 'huá shuǐ', meaningEn: 'to slack off', register: 'slang', example: '他开会一直在划水。', exampleEn: 'He slacked off the whole meeting.', level: 5 },
      { term: '火烧眉毛', pinyin: 'huǒ shāo méimao', meaningEn: 'extremely urgent', register: 'spoken', example: '都火烧眉毛了你还睡？', exampleEn: "It's urgent and you're sleeping?", level: 6 },
      { term: '甩锅', pinyin: 'shuǎi guō', meaningEn: 'to pass the buck', register: 'slang', example: '出了事他就甩锅。', exampleEn: 'When things go wrong he passes the buck.', level: 5 },
      { term: '不在台词里', pinyin: 'bú zài', meaningEn: 'x', register: 'spoken', example: 'x', exampleEn: 'x' },
    ],
    reviewTargets: [],
    mission: { question: '你会等大刘，还是直接告诉老师？', questionEn: 'Wait or tell the teacher?', mustUse: ['划水', '甩锅'], starter: '我觉得……', partnerRole: 'tingting' },
    ...overrides,
  };
}

test('assembleEpisode builds a contract-valid episode and tags lines in code', () => {
  const { validateEpisode } = require('../server/schemas/validate');
  const ep = assembleEpisode({ series, n: 1, level: 5, draft: draft() });
  const r = validateEpisode(ep);
  assert.ok(r.ok, r.errors.join('\n'));
  assert.equal(ep.id, 'uni-01-001');
  assert.deepEqual(ep.targets.map((t) => t.id), ['expr:hua-shui', 'expr:huo-shao-mei-mao', 'expr:shuai-guo']);
  assert.ok(!ep.targets.some((t) => t.term === '不在台词里'), 'unused targets are dropped');
  assert.deepEqual(ep.lines[3].targets, ['expr:hua-shui']);
  assert.deepEqual(ep.mission.mustUse, ['expr:hua-shui', 'expr:shuai-guo']);
  assert.equal(ep.cast.find((c) => c.id === 'laowang').voice, 'zh-CN-YunxiaNeural', 'voice comes from the bible');
});

test('assembleEpisode drops unknown speakers and fake review targets', () => {
  const d = draft({ reviewTargets: ['expr:lai-tou', 'expr:not-in-review'] });
  d.lines.push({ speaker: 'stranger', text: '我是谁？', en: 'who am i' });
  const ep = assembleEpisode({ series, n: 1, level: 5, draft: d, review: [{ id: 'expr:lai-tou', term: '来头' }] });
  assert.ok(!ep.lines.some((l) => l.speaker === 'stranger'));
  assert.deepEqual(ep.reviewTargets, [], '来头 never appears in a line, so it is not a review target');
});

test('applyEdits rejects edits that remove a must-keep expression', () => {
  const lines = [{ text: '他这是明摆着在划水。', en: 'a' }, { text: '太好了。', en: 'b' }];
  const applied = applyEdits(
    lines,
    [
      { i: 0, text: '他就是不想干活。', en: 'x', why: 'simpler' },
      { i: 1, text: '那可太好了。', en: 'That is great.', why: 'more natural' },
      { i: 9, text: 'out of range' },
    ],
    ['划水']
  );
  assert.equal(lines[0].text, '他这是明摆着在划水。');
  assert.equal(lines[1].text, '那可太好了。');
  assert.equal(applied.length, 1);
});

test('checkGate is two-sided', () => {
  assert.equal(checkGate(5, { challengeShare: 0.05 }).ok, false);
  assert.equal(checkGate(5, { challengeShare: 0.1 }).ok, true);
  assert.equal(checkGate(5, { challengeShare: 0.14 }).ok, false);
  assert.equal(checkGate(7, { challengeShare: 0.13 }).ok, true);
  assert.equal(checkGate(5, { knownCoverage: 0.9 }).ok, null);
});

// ---------- full pipeline with a fake LLM ----------

test('writeEpisode runs showrunner → writer → editor and returns a valid episode', async () => {
  const calls = [];
  const llm = async ({ system, user }) => {
    calls.push({ system, user: JSON.parse(user) });
    if (system.includes('（showrunner）')) return { targets: ['划水', '甩锅'], beats: [], reviewTargets: [] };
    if (system.includes('说话很地道的编辑')) return { edits: [{ i: 1, text: '先别急，谁还没交？', en: "Hold on — who hasn't submitted?", why: 'more natural' }] };
    return draft();
  };
  const grade = () => ({ knownCoverage: 0.93, challengeShare: 0.07, coverageByLevel: { 5: 0.93 }, aboveLevel: [] });
  const difficultyFeedback = 'too easy: challengeShare 0.040 < 0.05';
  const out = await writeEpisode({ series, n: 1, spoken: [], llm, grade, difficultyFeedback });
  assert.equal(calls.length, 3);
  assert.match(calls[0].system, /HSK 5/, 'level guide is injected');
  assert.equal(calls[0].user.difficultyFeedback, difficultyFeedback);
  assert.equal(calls[1].user.difficultyFeedback, difficultyFeedback);
  assert.ok(out.validation.ok, out.validation.errors.join('\n'));
  assert.equal(out.gate.ok, true);
  assert.equal(out.episode.lines[1].text, '先别急，谁还没交？');
  assert.equal(out.episode.grading.challengeShare, 0.07);
});

test('writeEpisode keeps the draft if the editor step fails', async () => {
  const llm = async ({ system }) => {
    if (system.includes('说话很地道的编辑')) throw new Error('timeout');
    if (system.includes('（showrunner）')) return {};
    return draft();
  };
  const out = await writeEpisode({ series, n: 1, spoken: [], llm });
  assert.ok(out.validation.ok);
  assert.match(out.edits[0].error, /editor step failed/);
});

test('prompts load with no unresolved placeholders', () => {
  const { loadPrompt } = require('../server/prompts');
  for (const lvl of [5, 6, 7]) {
    const guide = loadPrompt(`scriptwriter/level-${lvl}`);
    for (const p of ['showrunner', 'scriptwriter/dialogue']) {
      assert.doesNotMatch(loadPrompt(p, { levelGuide: guide }), /\{\{\w+\}\}/);
    }
  }
  assert.doesNotMatch(loadPrompt('editor'), /\{\{\w+\}\}/);
});

test('writeEpisode passes focus words/grammar and records only what was really used', async () => {
  const calls = [];
  const llm = async ({ system, user }) => {
    calls.push({ system, user: JSON.parse(user) });
    if (system.includes('（showrunner）')) return { targets: ['划水', '甩锅'], beats: [] };
    if (system.includes('说话很地道的编辑')) return { edits: [] };
    return draft({ grammarUsed: [{ id: 'g5-a', line: 3 }, { id: 'g5-not-asked', line: 1 }, { id: 'g5-b', line: 999 }] });
  };
  const focus = {
    words: [{ word: '消息', level: 5 }, { word: '宿舍', level: 5 }, { word: '不在剧里的词', level: 6 }],
    grammar: [{ id: 'g5-a', name: 'A' }, { id: 'g5-b', name: 'B' }],
  };
  const out = await writeEpisode({ series, n: 1, spoken: [], llm, focus });
  assert.deepEqual(calls[0].user.focusWords, focus.words);
  assert.deepEqual(calls[1].user.focusGrammar, focus.grammar);
  assert.deepEqual(calls[2].user.keepIfNatural, ['消息', '宿舍', '不在剧里的词']);
  assert.deepEqual(out.episode.focus, { words: ['消息', '宿舍'], grammar: ['g5-a'] });
  assert.ok(out.validation.ok, out.validation.errors.join('\n'));
});

test('planFor invents an open-ended plan past the bible, capped at level 6', () => {
  const { planFor } = require('../server/agents/episodeWriter');
  const last = Math.max(...series.episodes.map((e) => e.n));
  assert.equal(planFor(series, 1), series.episodes.find((e) => e.n === 1));
  const extra = planFor(series, last + 1);
  assert.equal(extra.openEnded, true);
  assert.ok(extra.level <= 6);
  assert.equal(planFor(series, 0), null);
});

test('writeEpisode skips the showrunner when given an outline', async () => {
  const systems = [];
  const llm = async ({ system }) => {
    systems.push(system);
    if (system.includes('说话很地道的编辑')) return { edits: [] };
    return draft();
  };
  await writeEpisode({ series, n: 1, spoken: [], llm, outline: { targets: ['划水'], beats: [] } });
  assert.equal(systems.length, 2);
  assert.ok(!systems.some((s) => s.includes('（showrunner）')));
});

test('planFor caps bible levels at GEN_MAX_LEVEL (default 6)', () => {
  const { planFor } = require('../server/agents/episodeWriter');
  const s = { ...series, episodes: [{ ...series.episodes[0], n: 1, level: 7 }] };
  assert.equal(planFor(s, 1).level, 6);
  process.env.GEN_MAX_LEVEL = '7';
  try {
    assert.equal(planFor(s, 1).level, 7);
  } finally {
    delete process.env.GEN_MAX_LEVEL;
  }
});

test('writeEpisode level override wins over the bible level', async () => {
  const users = [];
  const llm = async ({ system, user }) => {
    users.push(JSON.parse(user));
    if (system.includes('（showrunner）')) return { targets: ['划水'], beats: [] };
    if (system.includes('说话很地道的编辑')) return { edits: [] };
    return draft();
  };
  const out = await writeEpisode({ series, n: 1, spoken: [], llm, level: 5 });
  assert.equal(out.episode.level, 5);
  assert.equal(users[0].plan.level, 5);
});
