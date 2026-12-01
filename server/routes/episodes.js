'use strict';

const express = require('express');
const path = require('node:path');
const config = require('../config');
const {
  findEpisode,
  listEpisodes,
  contentRoot,
  readJson,
  SERIES_ID,
} = require('../episodeLibrary');
const { loadSpoken } = require('../agents/episodeWriter');
const { loadGrader } = require('../grading');
const { generateEpisode } = require('../../scripts/generate');
const { generationMemory } = require('../episodePersonalization');
const { readSyncedState } = require('./learner');
const { SqliteUnavailableError } = require('../learnerStore');

const router = express.Router();

router.post('/api/episodes/next', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const { seriesId, after = 0, today = new Date().toISOString().slice(0, 10) } = req.body ?? {};
  if (
    typeof seriesId !== 'string' ||
    !SERIES_ID.test(seriesId) ||
    !Number.isInteger(after) ||
    after < 0 ||
    after > 999 ||
    typeof today !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(today)
  ) {
    return res
      .status(400)
      .json({ error: 'Provide a valid seriesId, episode number and calendar day' });
  }
  try {
    const learner = readSyncedState(req);
    const [series, library] = await Promise.all([
      readJson(path.join(contentRoot, 'series', `${seriesId}.json`)),
      listEpisodes(),
    ]);
    if (!series) return res.status(404).json({ error: 'Series not found' });
    const done = new Set(learner?.episodesDone);
    const eligible = (number, level) =>
      number > after &&
      level <= (learner?.level ?? 5) &&
      !done.has(`${seriesId}-${String(number).padStart(3, '0')}`);
    const local = library.filter((episode) => episode.seriesId === seriesId);
    const existing = local.find((episode) => eligible(episode.episode, episode.level));
    // Library first: only call the LLM when there is no ready episode (saves GLM quota).
    if (existing) {
      return res.json({ episode: existing, source: 'library', personalized: false });
    }
    const plan = series.episodes.find(({ n, level }) => eligible(n, level));
    if (!plan) return res.status(404).json({ error: 'No eligible next episode in this series' });
    if (!config.llmConfigured) {
      return res
        .status(503)
        .json({ error: 'No next episode in the library and generation is disabled' });
    }

    const earlier = local.filter((episode) => episode.episode < plan.n);
    const spoken = loadSpoken();
    const { known, knownTerms, review } = generationMemory({
      learner,
      earlier,
      library,
      spoken,
      today,
    });
    const knownIds = new Set(known);
    const knownWords = new Set(knownTerms);
    const episode = await generateEpisode(
      {
        series,
        n: plan.n,
        previous: earlier.find((episode) => episode.episode === plan.n - 1),
        known,
        review,
        spoken,
        grade: loadGrader(),
      },
      {
        checkTargets: learner
          ? (draft) => {
              const reused = draft.targets.filter(
                ({ id, term }) => knownIds.has(id) || knownWords.has(term),
              );
              if (reused.length)
                return `Already known, choose different new targets: ${reused.map(({ term }) => term).join('、')}`;
              if (review.length && !draft.reviewTargets.length)
                return 'Reuse at least one expression from the due review list.';
            }
          : undefined,
      },
    );
    res.json({ episode, source: 'generated', personalized: Boolean(learner) });
  } catch (error) {
    if (error instanceof SqliteUnavailableError)
      return res.status(503).json({ error: error.message });
    if (error.status === 401) return res.status(401).json({ error: error.message });
    console.error('[next episode] generation or library error');
    res.status(502).json({ error: 'Could not create the next episode' });
  }
});

router.get('/api/episodes', async (req, res) => {
  try {
    res.json({ episodes: await listEpisodes() });
  } catch (error) {
    console.error('[episodes]', error.message);
    res.status(500).json({ error: 'Could not list episodes' });
  }
});

router.get('/api/episodes/:id', async (req, res) => {
  try {
    const episode = await findEpisode(req.params.id);
    if (!episode) return res.status(404).json({ error: 'Episode not found' });
    res.json(episode);
  } catch (error) {
    console.error('[episode]', error.message);
    res.status(500).json({ error: 'Could not load episode' });
  }
});

module.exports = router;
