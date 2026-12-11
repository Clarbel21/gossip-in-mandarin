#!/usr/bin/env node
'use strict';
// Revise one existing episode so it uses HSK words no episode covers yet (the "weave" pass).
// Usage: node scripts/revise.js <seriesId> <episodeNumber>
//        node scripts/revise.js --next [seriesId]   prints the next episode not yet revised
// Revised episodes are logged in data/revisions/<pass>.json so a run can resume. WEAVE_PASS
// names the pass (default "weave", the HSK 5 pass); a new pass name revisits every episode.
const fs = require('node:fs');
const path = require('node:path');
const config = require('../server/config');
const { reviseEpisode } = require('../server/agents/episodeReviser');
const { buildCoverage, pickFocus, formatReport, loadVocab, loadGrammar } = require('../server/coverage');
const { loadGrader } = require('../server/grading');
const { loadPrompt } = require('../server/prompts');
const { episodesRoot, contentRoot, episodeFilename, listEpisodes, listSeriesEpisodes } = require('../server/episodeLibrary');

const PASS = (process.env.WEAVE_PASS || 'weave').replace(/[^a-z0-9-]/gi, '') || 'weave';
const LOG = path.join(__dirname, '..', 'data', 'revisions', `${PASS}.json`);
const SPOKEN = path.join(__dirname, '..', 'data', 'curriculum', 'spoken.json');
const SERIES = ['flat-01', 'uni-01', 'office-01'];
const CANDIDATES = 16;

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const readLog = () => (fs.existsSync(LOG) ? readJson(LOG) : {});

function writeLog(log) {
  fs.mkdirSync(path.dirname(LOG), { recursive: true });
  const sorted = Object.fromEntries(Object.entries(log).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(LOG, `${JSON.stringify(sorted, null, 2)}\n`);
}

/** Next episode (oldest first, round-robin over series) that the log doesn't have yet. */
function nextUnrevised(only) {
  const log = readLog();
  const lists = (only ? [only] : SERIES).map((s) => {
    const dir = path.join(episodesRoot, s);
    const nums = fs.existsSync(dir)
      ? fs.readdirSync(dir).filter((f) => /^\d{3}\.json$/.test(f)).map((f) => Number(f.slice(0, 3))).sort((a, b) => a - b)
      : [];
    return nums.filter((n) => !log[`${s}-${String(n).padStart(3, '0')}`]).map((n) => `${s} ${n}`);
  });
  for (let i = 0; i < 100; i++) for (const list of lists) if (list[i]) return list[i];
  return '';
}

async function revise(seriesId, n) {
  const file = path.join(episodesRoot, seriesId, episodeFilename(n));
  const episode = readJson(file);
  const series = readJson(path.join(contentRoot, 'series', `${seriesId}.json`));
  const termsById = new Map();
  if (fs.existsSync(SPOKEN)) for (const { id, term } of readJson(SPOKEN)) termsById.set(id, term);
  for (const ep of await listSeriesEpisodes(seriesId)) for (const t of ep.targets || []) termsById.set(t.id, t.term);

  const coverage = buildCoverage({ episodes: await listEpisodes(), vocab: loadVocab(), grammar: loadGrammar() });
  console.log(`Coverage before:\n${formatReport(coverage)}`);
  // HSK 5 words until they're 85% covered, then HSK 6 (same phases as new episodes).
  const w5 = coverage.words[5];
  const hsk5Done = w5 && w5.total > 0 && w5.covered / w5.total >= 0.85;
  const mix = hsk5Done ? { 5: 3, 6: 9 } : { 5: CANDIDATES };
  const { words } = pickFocus(coverage, { level: hsk5Done ? 6 : 5, seed: `weave-${seriesId}-${n}`, words: mix, grammar: 0 });

  const level = [5, 6, 7].includes(episode.level) ? episode.level : 5;
  const result = await reviseEpisode({
    episode,
    series,
    candidates: words,
    termsById,
    levelGuide: loadPrompt(`scriptwriter/level-${level}`),
    grade: loadGrader(),
  });
  const original = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, `${JSON.stringify(result.episode, null, 2)}\n`);
  // Never trade an already-covered HSK word for a new one: an edit can rewrite the only
  // line that used it. Covered words lost anywhere → undo and reject this revision.
  const after = buildCoverage({ episodes: await listEpisodes(), vocab: loadVocab(), grammar: loadGrammar() });
  const lost = [5, 6].flatMap((lvl) => {
    const still = new Set(after.words[lvl].uncovered.map((w) => w.word));
    const was = new Set(coverage.words[lvl].uncovered.map((w) => w.word));
    return [...still].filter((w) => !was.has(w));
  });
  if (lost.length) {
    fs.writeFileSync(file, original);
    throw new Error(`revision rejected: drops covered words ${lost.join(' ')}`);
  }
  const log = readLog();
  log[episode.id] = { at: new Date().toISOString().slice(0, 10), words: result.used };
  writeLog(log);
  console.log(
    `Revised ${seriesId}/${episodeFilename(n)}: +${result.used.length} words (${result.used.join(' ')}), ` +
      `${result.edited} lines edited, ${result.inserted} added, challenge ` +
      `${(result.challengeBefore * 100).toFixed(1)}% → ${(result.challengeAfter * 100).toFixed(1)}%`,
  );
}

async function main(args) {
  if (args[0] === '--next') {
    const next = nextUnrevised(args[1]);
    if (next) console.log(next);
    return;
  }
  const [seriesId, nArg] = args;
  const n = Number(nArg);
  if (!SERIES.includes(seriesId) || !Number.isInteger(n) || n < 1) {
    throw new Error('Usage: node scripts/revise.js <seriesId> <episodeNumber> | --next [seriesId]');
  }
  if (!config.llmConfigured) throw new Error('Configure LLM_PROVIDER, LLM_API_KEY and LLM_MODEL first');
  try {
    await revise(seriesId, n);
  } catch (error) {
    // Log the miss so the next --next moves on (delete the entry to retry it later).
    // Quota and network errors aren't the episode's fault: don't log those.
    if (/HTTP 4(29|01|03)|HTTP 5\d\d|limit|quota|fetch failed|timed? ?out/i.test(error.message)) throw error;
    const log = readLog();
    log[`${seriesId}-${String(n).padStart(3, '0')}`] = { at: new Date().toISOString().slice(0, 10), failed: error.message.slice(0, 200) };
    writeLog(log);
    throw error;
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { nextUnrevised };
