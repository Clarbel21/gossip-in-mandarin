'use strict';
// HSK 5, 6 and 7–9 coverage: which official words and which grammar points the committed
// episodes already use, and which to put into the next episode (docs/contracts.md §1b).

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
// 7 = the HSK 7–9 band (one combined official list).
const LEVELS = [5, 6, 7];

function loadVocab(file = path.join(ROOT, 'data', 'vocab', 'hsk30.json')) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  return Array.isArray(data) ? data : data.words;
}

/** Words on the official HSK 3.0 list (hsk30.json marks the rest `official: false`). */
const isOfficial = (w) => w.official !== false;

function loadGrammar(file = path.join(ROOT, 'data', 'curriculum', 'grammar.json')) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
}

const DRILLS_DIR = path.join(ROOT, 'content', 'drills');
const readDrillFile = (name) => {
  const file = path.join(DRILLS_DIR, name);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
};

/** Word drills (contracts §9): HSK 5–6 in hsk-words.json, HSK 7–9 in hsk79-words.json. */
function loadDrills(file) {
  if (file) return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).words : [];
  return ['hsk-words.json', 'hsk79-words.json'].flatMap((name) => (readDrillFile(name) || { words: [] }).words);
}

/** Grammar drills (contracts §9): `{ grammarId, ... }` items for points the stories don't demonstrate. */
function loadGrammarDrills() {
  return (readDrillFile('hsk79-grammar.json') || { points: [] }).points;
}

/**
 * Coverage in the app overall: a word counts if a story uses it (as in buildCoverage)
 * or it has an HSK word drill (content/drills/hsk-words.json, contracts §9).
 */
function appCoverage(storyCoverage, drills = [], grammarDrills = []) {
  const drilled = new Set(drills.map((d) => d.term));
  const drilledGrammar = new Set(grammarDrills.map((d) => d.grammarId));
  const out = {};
  for (const level of Object.keys(storyCoverage.words)) {
    const w = storyCoverage.words[level];
    const uncovered = w.uncovered.filter((x) => !drilled.has(x.word));
    out[level] = { total: w.total, covered: w.total - uncovered.length, uncovered };
    const g = storyCoverage.grammar[level];
    if (g) {
      const left = g.uncovered.filter((x) => !drilledGrammar.has(x.id));
      out[level].grammar = { total: g.total, covered: g.total - left.length, uncovered: left };
    }
  }
  return out;
}

function episodeText(ep) {
  return [
    ...(ep.lines || []).map((l) => l.text || ''),
    ...(ep.targets || []).map((t) => t.term || ''),
  ].join('\n');
}

/**
 * Exposure coverage. A word counts as covered once it appears anywhere in an episode's
 * lines (single-character words included, so this is slightly generous). A grammar
 * point counts once an episode lists it in `focus.grammar`.
 */
function buildCoverage({ episodes = [], vocab = [], grammar = [], levels = LEVELS } = {}) {
  const text = episodes.map(episodeText).join('\n');
  const grammarUsed = new Set(episodes.flatMap((ep) => (ep.focus && ep.focus.grammar) || []));
  const out = { words: {}, grammar: {} };
  for (const level of levels) {
    const seen = new Set();
    const words = [];
    for (const w of vocab) {
      if (w.level !== level || !isOfficial(w) || seen.has(w.word)) continue;
      seen.add(w.word);
      words.push(w);
    }
    const covered = words.filter((w) => text.includes(w.word));
    out.words[level] = {
      total: words.length,
      covered: covered.length,
      uncovered: words.filter((w) => !text.includes(w.word)),
    };
    const points = grammar.filter((g) => g.level === level);
    out.grammar[level] = {
      total: points.length,
      covered: points.filter((g) => grammarUsed.has(g.id)).length,
      uncovered: points.filter((g) => !grammarUsed.has(g.id)),
    };
  }
  return out;
}

// Small deterministic PRNG so the same series/episode gets the same picks on a retry.
function seeded(seedText) {
  let h = 2166136261;
  for (const ch of String(seedText)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function sample(list, count, rand) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

/**
 * Which HSK level the next episodes should cover (Clarine 2026-12-03: finish HSK 5 first,
 * and let the story's difficulty follow). Moves to 6 once HSK 5 is mostly covered; some
 * words never fit a gossip chat, so the bar is below 100%.
 */
const PHASE_BAR = {
  words: Number(process.env.HSK5_WORDS_BAR || 0.85),
  grammar: Number(process.env.HSK5_GRAMMAR_BAR || 0.9),
};
function focusLevel(coverage) {
  const w = coverage.words[5];
  const g = coverage.grammar[5];
  if (!w) return 6;
  const wordsDone = w.total ? w.covered / w.total >= PHASE_BAR.words : true;
  const grammarDone = !g || !g.total || g.covered / g.total >= PHASE_BAR.grammar;
  return wordsDone && grammarDone ? 6 : 5;
}

/**
 * Pick uncovered items for the next episode. Episode level 5 leans on HSK 5 words with a
 * few HSK 6 ones; level 6+ flips that. Multi-character words first (they read naturally
 * in dialogue and are counted reliably).
 */
function pickFocus(coverage, { level = 5, seed = '', words, grammar = 2 } = {}) {
  const rand = seeded(seed);
  // HSK 5 phase: all focus words from HSK 5. HSK 6 phase: mostly 6, plus leftover 5s.
  const mix = words || (level >= 6 ? { 5: 3, 6: 9 } : { 5: 12 });
  const focusWords = [];
  for (const [lvl, count] of Object.entries(mix)) {
    const pool = (coverage.words[lvl] && coverage.words[lvl].uncovered) || [];
    const multi = pool.filter((w) => w.word.length > 1);
    const picked = sample(multi.length >= count ? multi : pool, count, rand);
    focusWords.push(
      ...picked.map((w) => ({ word: w.word, pinyin: w.pinyin, en: w.en, level: w.level })),
    );
  }
  const grammarLevels = level >= 6 ? [6, 5] : [5];
  let focusGrammar = [];
  for (const lvl of grammarLevels) {
    const pool = (coverage.grammar[lvl] && coverage.grammar[lvl].uncovered) || [];
    focusGrammar.push(...sample(pool, grammar - focusGrammar.length, rand));
    if (focusGrammar.length >= grammar) break;
  }
  focusGrammar = focusGrammar.map((g) => ({ id: g.id, name: g.name, summary: g.summary, level: g.level }));
  return { words: focusWords, grammar: focusGrammar };
}

/** '7' is the HSK 7–9 band. */
const levelName = (lvl) => (String(lvl) === '7' ? '7–9' : String(lvl));

function formatReport(coverage) {
  const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : '—');
  return Object.keys(coverage.words)
    .map((lvl) => {
      const w = coverage.words[lvl];
      const g = coverage.grammar[lvl];
      return `HSK ${levelName(lvl)}: words ${w.covered}/${w.total} (${pct(w.covered, w.total)}), grammar ${g.covered}/${g.total} (${pct(g.covered, g.total)})`;
    })
    .join('\n');
}

module.exports = { buildCoverage, appCoverage, loadDrills, loadGrammarDrills, isOfficial, levelName, pickFocus, focusLevel, PHASE_BAR, formatReport, loadVocab, loadGrammar, episodeText, LEVELS };
