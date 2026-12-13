#!/usr/bin/env node
'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const config = require('../server/config');
const { writeEpisode, planFor } = require('../server/agents/episodeWriter');
const { buildCoverage, pickFocus, focusLevel, formatReport, loadVocab, loadGrammar } = require('../server/coverage');
const { validateEpisode, validateSeries } = require('../server/schemas/validate');
const { loadGrader } = require('../server/grading');
const {
  contentRoot,
  episodesRoot,
  SERIES_ID,
  episodeFilename,
  listSeriesEpisodes,
  listEpisodes,
  readJson,
} = require('../server/episodeLibrary');

// Each try costs 3 LLM calls (2 on a retry, which reuses the plan), so 2 tries = at most 5 calls.
const MAX_ATTEMPTS = 2;

async function generateEpisode(options, { writer = writeEpisode, checkTargets } = {}) {
  let difficultyFeedback;
  let outline;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const result = await writer({ ...options, difficultyFeedback, ...(outline ? { outline } : {}) });
    outline = result.outline;
    const validation = validateEpisode(result.episode);
    if (!validation.ok) {
      const errors = validation.errors.join('; ');
      if (attempt === MAX_ATTEMPTS) throw new Error(`Episode failed validation: ${errors}`);
      // Usually the model left something out (mission, targets): try once more with the reason.
      difficultyFeedback = `上一稿不完整，请补齐：${errors}`;
      continue;
    }
    if (result.gate.ok === true) {
      difficultyFeedback = checkTargets?.(result.episode);
      if (!difficultyFeedback) return result.episode;
      continue;
    }
    if (result.gate.ok !== false) {
      throw new Error(`Episode difficulty was not checked: ${result.gate.reason}`);
    }
    difficultyFeedback = result.gate.reason;
  }
  throw new Error(
    `Episode difficulty gate or target selection failed after ${MAX_ATTEMPTS} attempts: ${difficultyFeedback}`,
  );
}

async function main([seriesId, nArg, ...extra]) {
  const n = Number(nArg);
  if (!seriesId || !SERIES_ID.test(seriesId) || !/^\d{1,3}$/.test(nArg) || n < 1 || extra.length) {
    throw new Error('Usage: node scripts/generate.js <seriesId> <episodeNumber>');
  }
  const series = await readJson(path.join(contentRoot, 'series', `${seriesId}.json`));
  if (!series) throw new Error(`Unknown series: ${seriesId}`);
  const validation = validateSeries(series);
  if (!validation.ok) throw new Error(`Invalid series: ${validation.errors.join('; ')}`);
  const plan = planFor(series, n);
  if (!plan) throw new Error(`${seriesId} has no episode ${n} in its bible`);

  const earlier = (await listSeriesEpisodes(seriesId)).filter((ep) => ep.episode < n);
  const previous = earlier.find((ep) => ep.episode === n - 1) ?? null;
  const review = new Map(earlier.flatMap((ep) => ep.targets).map((target) => [target.id, target]));
  const directory = path.join(episodesRoot, seriesId);
  const file = path.join(directory, episodeFilename(n));
  if (await readJson(file))
    throw new Error(`Episode already exists: ${seriesId}/${episodeFilename(n)}`);
  if (!config.llmConfigured)
    throw new Error('Configure LLM_PROVIDER, LLM_API_KEY and LLM_MODEL before generating');
  const allEpisodes = await listEpisodes();
  const coverage = buildCoverage({ episodes: allEpisodes, vocab: loadVocab(), grammar: loadGrammar() });
  console.log(`Coverage before:\n${formatReport(coverage)}`);
  // The story's difficulty follows the coverage phase: HSK 5 until it's mostly covered, then 6.
  const level = Math.min(focusLevel(coverage), Number(process.env.GEN_MAX_LEVEL || 6));
  console.log(`Writing at HSK ${level} (focus on HSK ${level} words and grammar)`);
  // Every HSK 5–6 word is already in the app (stories + drills), and the words still missing
  // from stories are the hard-to-use ones (军舰, 首相…), which made the writer force them in.
  // So by default no focus words; set GEN_FOCUS_WORDS=N to ask for N again.
  const focusCount = Number(process.env.GEN_FOCUS_WORDS || 0);
  const focus = pickFocus(coverage, { level, seed: `${seriesId}-${n}`, words: { [level]: focusCount } });
  const episode = await generateEpisode({
    series,
    n,
    level,
    focus,
    previous,
    review: [...review.values()].slice(-5),
    known: [...review.keys()],
    grade: loadGrader(),
  });
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(file, `${JSON.stringify(episode, null, 2)}\n`, { flag: 'wx' });
  console.log(
    `Wrote ${path.relative(contentRoot, file)} (${(episode.grading.challengeShare * 100).toFixed(1)}% challenge share, ` +
      `${episode.focus?.words.length ?? 0}/${focus.words.length} focus words, ${episode.focus?.grammar.length ?? 0}/${focus.grammar.length} grammar points)`,
  );
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { generateEpisode };
