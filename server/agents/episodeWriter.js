'use strict';

// Episode writer v2 (T1.1): showrunner → dialogue writer → native-speaker editor.
// The three LLM steps only write. Everything that must be *correct* is done in
// code here: IDs, cast/voices from the series bible, which lines use which
// expressions, schema validation, and (optionally) the difficulty gate.
//
//   const { episode, validation, gate, edits } =
//     await writeEpisode({ series, n: 2, previous, review, candidates, grade });
//
// `llm` defaults to server/llm.js chatJson and is injectable for tests.

const fs = require('fs');
const path = require('path');
const { chatJson } = require('../llm');
const { loadPrompt } = require('../prompts');
const { toExprId } = require('../exprId');
const { validateEpisode } = require('../schemas/validate');

const LEVELS = [5, 6, 7];
const MAX_EPISODE = 99; // same cap as scripts/next-episode.js
// Clarine asked for ~7 new expressions per story (2026-12-01).
const TARGET_COUNT = { 5: 7, 6: 7, 7: 8 };
// Share of tokens above HSK 5 or not in the HSK list (docs/contracts.md §1).
// Level 5 = "between HSK 5 and 6" (Clarine, 2026-12-01; was 0.05–0.10).
const GATE = { 4: [0.03, 0.08], 5: [0.07, 0.13], 6: [0.08, 0.15], 7: [0.1, 0.2] };
const TONES = new Set([
  'hook', 'setup', 'curious', 'confiding', 'surprised', 'twist',
  'thoughtful', 'invite', 'teasing', 'annoyed', 'deadpan', 'excited',
]);

const SPOKEN_PATH = path.join(__dirname, '..', '..', 'data', 'curriculum', 'spoken.json');

function levelGuide(level) {
  return loadPrompt(`scriptwriter/level-${LEVELS.includes(level) ? level : 5}`);
}

// ---------- expressions ----------

function loadSpoken(file = SPOKEN_PATH) {
  if (!fs.existsSync(file)) return [];
  const list = JSON.parse(fs.readFileSync(file, 'utf8'));
  return Array.isArray(list) ? list : [];
}

/** Candidate new expressions for an episode: right level, not already known. */
function pickCandidates({ spoken, level, known = [], ideas = [], max = 40 }) {
  const knownSet = new Set(known);
  const pool = spoken.filter(
    (e) => e && e.term && (e.level === level || e.level === level - 1) && !knownSet.has(e.id)
  );
  const score = (e) => (ideas.includes(e.term) ? 0 : 1) + (e.level === level ? 0 : 0.5);
  return pool
    .sort((a, b) => score(a) - score(b))
    .slice(0, max)
    .map((e) => ({ term: e.term, meaningEn: e.meaningEn, level: e.level }));
}

/**
 * Does `text` contain this expression? Handles frame patterns like 拿……开刀
 * (all parts must appear, in order) and ignores spacing.
 */
function usesTerm(text, term) {
  const parts = String(term)
    .split(/…+|\.{3,}|～|~/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) return false;
  let from = 0;
  for (const p of parts) {
    const at = text.indexOf(p, from);
    if (at < 0) return false;
    from = at + p.length;
  }
  return true;
}

function str(v) {
  return typeof v === 'string' ? v.trim() : '';
}

function normalizeTarget(t, spokenByTerm) {
  const known = spokenByTerm.get(str(t.term));
  const pinyin = str(t.pinyin) || (known && known.pinyin) || '';
  const target = {
    id: known && /^expr:[a-z0-9-]+$/.test(known.id || '') && known.id.includes('-')
      ? known.id
      : toExprId(pinyin),
    term: str(t.term),
    pinyin,
    meaningEn: str(t.meaningEn) || (known && known.meaningEn) || '',
    register: ['spoken', 'slang', 'neutral', 'written'].includes(t.register) ? t.register : 'spoken',
    example: str(t.example),
    exampleEn: str(t.exampleEn),
  };
  if (str(t.meaningZh)) target.meaningZh = str(t.meaningZh);
  if (str(t.usageNote)) target.usageNote = str(t.usageNote);
  if ([4, 5, 6, 7].includes(t.level)) target.level = t.level;
  return target;
}

// ---------- assembly (pure, unit-tested) ----------

/**
 * Turn the writer's draft into a contract-valid Episode v2.
 * `review` = learner expressions [{id, term, ...}] that may appear as reviewTargets.
 */
function assembleEpisode({ series, n, level, draft, review = [], spoken = [] }) {
  const castById = new Map(series.cast.map((c) => [c.id, c]));
  const spokenByTerm = new Map(spoken.map((e) => [e.term, e]));

  const lines = (Array.isArray(draft.lines) ? draft.lines : [])
    .map((l) => ({
      speaker: str(l && l.speaker),
      text: str(l && l.text),
      en: str(l && l.en),
      tone: TONES.has(l && l.tone) ? l.tone : undefined,
      pauseAfterMs: Number.isFinite(Number(l && l.pauseAfterMs))
        ? Math.min(Math.max(Math.round(Number(l.pauseAfterMs)), 0), 1200)
        : undefined,
    }))
    .filter((l) => l.text && castById.has(l.speaker));

  const targets = (Array.isArray(draft.targets) ? draft.targets : [])
    .filter((t) => t && str(t.term))
    .map((t) => normalizeTarget(t, spokenByTerm))
    .filter((t) => lines.some((l) => usesTerm(l.text, t.term)))
    .slice(0, 8); // cap before tagging lines, so no line points at a dropped target

  // Review expressions count only if they really appear in a line.
  const reviewTerms = new Map(review.map((r) => [r.id, r.term]));
  const newIds = new Set(targets.map((t) => t.id));
  const reviewTargets = [...new Set(Array.isArray(draft.reviewTargets) ? draft.reviewTargets : [])]
    .filter((id) => reviewTerms.has(id) && !newIds.has(id))
    .filter((id) => lines.some((l) => usesTerm(l.text, reviewTerms.get(id))));

  // Tag each line with the expressions it uses (code, not the LLM).
  const termOf = new Map([
    ...targets.map((t) => [t.id, t.term]),
    ...reviewTargets.map((id) => [id, reviewTerms.get(id)]),
  ]);
  for (const line of lines) {
    const ids = [...termOf].filter(([, term]) => usesTerm(line.text, term)).map(([id]) => id);
    if (ids.length) line.targets = ids;
    for (const k of Object.keys(line)) if (line[k] === undefined) delete line[k];
  }

  const speakers = [...new Set(lines.map((l) => l.speaker))];
  const cast = series.cast
    .filter((c) => speakers.includes(c.id))
    .map((c) => ({ id: c.id, name: c.name, role: c.role, voice: c.voice }));

  const m = draft.mission || {};
  const idByTerm = new Map(targets.map((t) => [t.term, t.id]));
  let mustUse = (Array.isArray(m.mustUse) ? m.mustUse : [])
    .map((x) => idByTerm.get(str(x)) || (newIds.has(x) ? x : null))
    .filter(Boolean)
    .slice(0, 3);
  if (!mustUse.length && targets.length) mustUse = targets.slice(0, 2).map((t) => t.id);

  const nnn = String(n).padStart(3, '0');
  const episode = {
    schemaVersion: 2,
    id: `${series.id}-${nnn}`,
    seriesId: series.id,
    episode: n,
    level,
    title: str(draft.title).slice(0, 20) || `第${n}集`,
    teaser: str(draft.teaser).slice(0, 80) || str(draft.title),
    teaserEn: str(draft.teaserEn),
    previously: n === 1 ? '' : str(draft.previously),
    cast,
    lines,
    targets,
    reviewTargets: reviewTargets.slice(0, 5),
    mission: {
      question: str(m.question),
      questionEn: str(m.questionEn),
      mustUse,
      starter: str(m.starter),
      ...(castById.has(m.partnerRole) && speakers.includes(m.partnerRole)
        ? { partnerRole: m.partnerRole }
        : {}),
    },
    source: { type: 'fiction', note: '本故事由 AI 根据剧集设定原创，人物与情节均为虚构。', disclaimer: '虚构故事仅供语言学习使用。' },
    createdAt: new Date().toISOString(),
  };
  if (!episode.teaserEn) delete episode.teaserEn;
  return episode;
}

/** Apply editor edits, refusing any that drop a must-keep expression. */
function applyEdits(lines, edits, mustKeep) {
  const applied = [];
  for (const e of Array.isArray(edits) ? edits : []) {
    const i = Number(e && e.i);
    const text = str(e && e.text);
    if (!Number.isInteger(i) || !lines[i] || !text || text.length > 80) continue;
    const before = lines[i].text;
    const dropped = mustKeep.filter((t) => usesTerm(before, t) && !usesTerm(text, t));
    if (dropped.length) continue;
    lines[i] = { ...lines[i], text, en: str(e.en) || lines[i].en };
    applied.push({ i, before, after: text, why: str(e.why) });
  }
  return applied;
}

/** Two-sided difficulty gate. `report` comes from server/grading. */
function checkGate(level, report) {
  const [lo, hi] = GATE[level] || GATE[5];
  const share = report && typeof report.challengeShare === 'number' ? report.challengeShare : null;
  if (share === null) return { ok: null, reason: 'grader did not report challengeShare' };
  if (share < lo) return { ok: false, reason: `too easy: challengeShare ${share.toFixed(3)} < ${lo}`, share };
  if (share > hi) return { ok: false, reason: `too hard: challengeShare ${share.toFixed(3)} > ${hi}`, share };
  return { ok: true, share };
}

// ---------- the LLM pipeline ----------

/**
 * The bible's plan for episode n. Past the end of the bible, the showrunner invents the
 * episode from the running threads, at the bible's last level capped at 6 (Clarine: stay
 * between HSK 5 and 6 for now).
 */
// Highest level new episodes are written at, whatever the bible says (Clarine 2026-12-01:
// "between HSK 5 and 6 for now"). Raise with GEN_MAX_LEVEL=7 when she's ready.
const maxLevel = () => Number(process.env.GEN_MAX_LEVEL || 6);

function planFor(series, n) {
  const plan = series.episodes.find((e) => e.n === n);
  if (plan) return plan.level > maxLevel() ? { ...plan, level: maxLevel() } : plan;
  const last = [...series.episodes].sort((a, b) => b.n - a.n)[0];
  if (!last || n <= last.n || n > MAX_EPISODE) return null;
  return {
    n,
    title: '',
    level: Math.min(last.level, maxLevel()),
    beat: '圣经里没有这一集的计划：根据 runningThreads 和上一集的结尾，自己想一个新的、可信的八卦事件，人物关系往前推一步。',
    cliffhanger: '',
    expressionIdeas: [],
    openEnded: true,
  };
}

async function writeEpisode({
  series,
  n,
  level: levelOverride = null, // the coverage phase decides the level (scripts/generate.js)
  focus = null, // {words:[{word,pinyin,en,level}], grammar:[{id,name,summary,level}]} from server/coverage
  previous = null,
  review = [],
  known = [],
  spoken = loadSpoken(),
  grade = null, // (text, level, {exclude}) => report, from server/grading
  difficultyFeedback,
  outline: reuseOutline = null, // a retry after a difficulty miss keeps the plan: 2 calls instead of 3
  llm = chatJson,
}) {
  const bible = planFor(series, n);
  if (!bible) throw new Error(`${series.id} has no episode ${n} in its bible`);
  const plan = levelOverride ? { ...bible, level: levelOverride } : bible;
  const focusWords = (focus && focus.words) || [];
  const focusGrammar = (focus && focus.grammar) || [];
  const level = plan.level;
  const guide = levelGuide(level);

  // 1. Showrunner: plan the episode (skipped when retrying with an existing outline).
  const outline = reuseOutline || await llm({
    system: loadPrompt('showrunner', { levelGuide: guide }),
    user: JSON.stringify(
      {
        series: {
          title: series.title,
          premise: series.premise,
          setting: series.setting,
          cast: series.cast,
          offscreen: series.offscreen,
          runningThreads: series.runningThreads,
          styleNotes: series.styleNotes,
        },
        plan,
        previous: previous
          ? {
              title: previous.title,
              previously: previous.previously,
              opening: previous.lines.slice(0, 2).map((l) => l.text),
              ending: previous.lines.slice(-3).map((l) => l.text),
            }
          : null,
        level,
        candidates: pickCandidates({ spoken, level, known, ideas: plan.expressionIdeas }),
        review: review.slice(0, 5).map((r) => ({ id: r.id, term: r.term, meaningEn: r.meaningEn })),
        targetCount: TARGET_COUNT[level] || 7,
        focusWords,
        focusGrammar,
        difficultyFeedback,
      },
      null,
      2
    ),
    temperature: 0.8,
  });

  // 2. Writer: full dialogue + expression cards.
  const draft = await llm({
    system: loadPrompt('scriptwriter/dialogue', { levelGuide: guide }),
    user: JSON.stringify(
      {
        cast: series.cast,
        offscreen: series.offscreen,
        styleNotes: series.styleNotes,
        level,
        outline,
        previousOpening: previous ? previous.lines.slice(0, 2).map((l) => l.text) : [],
        focusWords,
        focusGrammar,
        difficultyFeedback,
        reviewExpressions: review
          .filter((r) => (outline.reviewTargets || []).includes(r.id))
          .map((r) => ({ id: r.id, term: r.term, meaningEn: r.meaningEn })),
      },
      null,
      2
    ),
    temperature: 0.9,
  });

  // 3. Editor: native-speaker pass on the lines.
  const reviewById = new Map(review.map((r) => [r.id, r.term]));
  const mustKeep = [
    ...(Array.isArray(draft.targets) ? draft.targets.map((t) => str(t && t.term)) : []),
    ...(Array.isArray(draft.reviewTargets) ? draft.reviewTargets.map((id) => reviewById.get(id)) : []),
  ].filter(Boolean);
  const draftLines = Array.isArray(draft.lines) ? draft.lines : [];
  let edits = [];
  try {
    const out = await llm({
      system: loadPrompt('editor'),
      user: JSON.stringify(
        {
          level: guide,
          cast: series.cast.map((c) => ({ id: c.id, name: c.name, speechHabits: c.speechHabits })),
          mustKeep,
          keepIfNatural: focusWords.map((w) => w.word),
          lines: draftLines.map((l, i) => ({ i, speaker: l.speaker, text: l.text, en: l.en })),
        },
        null,
        2
      ),
      temperature: 0.3,
    });
    edits = applyEdits(draftLines, out && out.edits, mustKeep);
  } catch (e) {
    edits = [{ error: `editor step failed, draft kept: ${e.message}` }];
  }

  // 4. Code: assemble, validate, grade.
  const episode = assembleEpisode({ series, n, level, draft: { ...draft, lines: draftLines }, review, spoken });
  if (focusWords.length || focusGrammar.length) {
    const text = episode.lines.map((l) => l.text).join('\n');
    const asked = new Set(focusGrammar.map((g) => g.id));
    const claimed = Array.isArray(draft.grammarUsed) ? draft.grammarUsed : [];
    episode.focus = {
      words: focusWords.map((w) => w.word).filter((w) => text.includes(w)),
      grammar: [
        ...new Set(
          claimed
            .filter((g) => g && asked.has(g.id) && Number.isInteger(g.line) && episode.lines[g.line])
            .map((g) => g.id),
        ),
      ],
    };
  }
  const validation = validateEpisode(episode);
  let gate = { ok: null, reason: 'no grader supplied' };
  if (grade) {
    const exclude = [
      ...episode.targets.map((t) => t.term),
      ...episode.reviewTargets.map((id) => reviewById.get(id)),
      ...series.cast.map((c) => c.name),
      ...series.offscreen.map((o) => o.name),
    ].filter(Boolean);
    const report = grade(episode.lines.map((l) => l.text).join('\n'), level, { exclude });
    episode.grading = {
      knownCoverage: report.knownCoverage,
      ...(typeof report.challengeShare === 'number' ? { challengeShare: report.challengeShare } : {}),
      coverageByLevel: report.coverageByLevel,
      aboveLevel: report.aboveLevel,
      gradedAt: report.gradedAt || new Date().toISOString(),
    };
    gate = checkGate(level, report);
  }
  return { episode, validation, gate, edits, outline };
}

module.exports = {
  writeEpisode,
  planFor,
  assembleEpisode,
  applyEdits,
  checkGate,
  pickCandidates,
  usesTerm,
  loadSpoken,
  GATE,
  TARGET_COUNT,
};
