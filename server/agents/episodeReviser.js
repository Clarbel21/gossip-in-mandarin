'use strict';

// Episode reviser: one LLM call rewrites a few lines of an existing episode so it uses
// HSK words nobody has covered yet (prompts/reviser.md). Everything that must be correct
// is checked here in code: expressions stay in their lines, speakers stay in the cast,
// lengths stay in the contract, and the difficulty gate still holds.
//
//   const { episode, used, changed } = await reviseEpisode({ episode, series, candidates, grade });

const { chatJson } = require('../llm');
const { loadPrompt } = require('../prompts');
const { validateEpisode } = require('../schemas/validate');
const { episodeExclusions } = require('../grading');
const { usesTerm, checkGate } = require('./episodeWriter');

const TONES = new Set([
  'hook', 'setup', 'curious', 'confiding', 'surprised', 'twist',
  'thoughtful', 'invite', 'teasing', 'annoyed', 'deadpan', 'excited',
]);
const MAX_INSERTS = 4;
const MAX_LINES = 40;

const str = (v) => (typeof v === 'string' ? v.trim() : '');

/** Terms each line must keep: its own `targets` (new + review expressions). */
function mustKeepByLine(episode, termsById) {
  return episode.lines.map((l) => (l.targets || []).map((id) => termsById.get(id)).filter(Boolean));
}

/**
 * Apply the model's edits and inserts to a copy of the lines. Edits that drop a
 * must-keep expression, change length limits or point at missing lines are refused.
 * Pure; unit-tested.
 */
function applyRevision(lines, out, { mustKeep = [], speakers = [], words = null } = {}) {
  // Only changes that bring in a new candidate word are kept (no filler, no free rewrites).
  const bringsWord = (text, before = '') => !words || words.some((w) => text.includes(w) && !before.includes(w));
  const next = lines.map((l) => ({ ...l }));
  const speakerSet = new Set(speakers);
  let edited = 0;
  for (const e of Array.isArray(out && out.edits) ? out.edits : []) {
    const i = Number(e && e.i);
    const text = str(e && e.text);
    if (!Number.isInteger(i) || !next[i] || !text || text.length > 80) continue;
    if ((mustKeep[i] || []).some((t) => !usesTerm(text, t))) continue;
    if (text === next[i].text || !bringsWord(text, next[i].text)) continue;
    next[i] = { ...next[i], text, en: str(e.en) || next[i].en };
    if ('pinyin' in next[i]) delete next[i].pinyin; // stale now; the app derives it
    edited++;
  }
  // Inserts: highest position first so earlier indexes stay valid.
  const inserts = (Array.isArray(out && out.inserts) ? out.inserts : [])
    .filter((x) => x && Number.isInteger(Number(x.after)) && Number(x.after) >= -1 && Number(x.after) < lines.length)
    .filter((x) => speakerSet.has(str(x.speaker)) && str(x.text) && str(x.text).length <= 80 && str(x.en))
    .filter((x) => bringsWord(str(x.text)))
    .slice(0, Math.max(0, Math.min(MAX_INSERTS, MAX_LINES - next.length)))
    .sort((a, b) => Number(b.after) - Number(a.after));
  for (const x of inserts) {
    const line = { speaker: str(x.speaker), text: str(x.text), en: str(x.en) };
    if (TONES.has(x.tone)) line.tone = x.tone;
    line.pauseAfterMs = 300;
    next.splice(Number(x.after) + 1, 0, line);
  }
  return { lines: next, edited, inserted: inserts.length };
}

function gradeEpisode(episode, { series, termsById, grade }) {
  const exclude = episodeExclusions(episode, { series, termsById });
  const report = grade(episode.lines.map((l) => l.text).join('\n'), episode.level, { exclude });
  return {
    report,
    grading: {
      knownCoverage: report.knownCoverage,
      ...(typeof report.challengeShare === 'number' ? { challengeShare: report.challengeShare } : {}),
      coverageByLevel: report.coverageByLevel,
      aboveLevel: report.aboveLevel,
      gradedAt: new Date().toISOString(),
    },
  };
}

/** Is the revised share acceptable? Inside the gate, or at least no further outside than before. */
function gateAccepts(level, before, after) {
  const gate = checkGate(level, after);
  if (gate.ok !== false) return { ok: true };
  const prev = checkGate(level, before);
  // Already outside the gate before the revision (older episodes): accept a change of at most 1 point.
  if (prev.ok === false && Math.abs(after.challengeShare - before.challengeShare) <= 0.01) return { ok: true };
  return { ok: false, reason: gate.reason };
}

const MAX_CALLS = 2;

async function reviseEpisode({
  episode,
  series,
  candidates, // [{word, pinyin, en}]
  termsById = new Map(),
  levelGuide = '',
  grade,
  llm = chatJson,
}) {
  const mustKeep = mustKeepByLine(episode, termsById);
  const castIds = episode.cast.map((c) => c.id);
  const habits = new Map((series.cast || []).map((c) => [c.id, c.speechHabits]));
  const before = gradeEpisode(episode, { series, termsById, grade }).report;
  const textBefore = episode.lines.map((l) => l.text).join('\n');
  let feedback;
  let lastReason = 'no usable changes';
  for (let call = 1; call <= MAX_CALLS; call++) {
    const out = await llm({
      system: loadPrompt('reviser'),
      user: JSON.stringify(
        {
          level: levelGuide,
          cast: episode.cast.map((c) => ({ id: c.id, name: c.name, role: c.role, speechHabits: habits.get(c.id) })),
          lines: episode.lines.map((l, i) => ({ i, speaker: l.speaker, text: l.text, en: l.en })),
          mustKeep: mustKeep.map((terms, i) => ({ i, terms })).filter((x) => x.terms.length),
          candidates: candidates.map((w) => ({ word: w.word, pinyin: w.pinyin, en: w.en })),
          feedback,
        },
        null,
        2,
      ),
      temperature: 0.5,
    });
    const { lines, edited, inserted } = applyRevision(episode.lines, out, {
      mustKeep,
      speakers: castIds,
      words: candidates.map((w) => w.word).filter((w) => !textBefore.includes(w)),
    });
    const text = lines.map((l) => l.text).join('\n');
    const used = candidates.map((w) => w.word).filter((w) => text.includes(w) && !textBefore.includes(w));
    if (!used.length) {
      lastReason = 'no candidate word ended up in the lines';
      feedback = '上一稿没有放进任何候选词。请至少自然地放进 3 个。';
      continue;
    }
    const revised = {
      ...episode,
      lines,
      focus: {
        words: [...new Set([...((episode.focus && episode.focus.words) || []), ...used])].slice(0, 40),
        grammar: (episode.focus && episode.focus.grammar) || [],
      },
    };
    const { report, grading } = gradeEpisode(revised, { series, termsById, grade });
    revised.grading = grading;
    const gate = gateAccepts(episode.level, before, report);
    const validation = validateEpisode(revised);
    if (!validation.ok) {
      lastReason = `validation: ${validation.errors.join('; ')}`;
      feedback = `上一稿不合格：${lastReason}`;
      continue;
    }
    if (!gate.ok) {
      lastReason = gate.reason;
      feedback = `上一稿难度不合格（${gate.reason}）。太难就把候选词以外的难词换成更口语的说法；太简单就让句子更地道一点。`;
      continue;
    }
    return { episode: revised, used, edited, inserted, challengeBefore: before.challengeShare, challengeAfter: report.challengeShare };
  }
  throw new Error(`revision rejected: ${lastReason}`);
}

module.exports = { reviseEpisode, applyRevision, mustKeepByLine, gateAccepts };
