'use strict';

const path = require('node:path');
const express = require('express');
const { contentRoot, listEpisodes, readJson } = require('../episodeLibrary');

const router = express.Router();
const levels = import('../levels/index.mjs');
const ratings = ['easy', 'ok', 'hard'];
const episodeId = /^[a-z0-9]+(?:-[a-z0-9]+)*-\d{3}$/;
const record = (value) => Boolean(value && typeof value === 'object' && !Array.isArray(value));

async function readClips() {
  const { LEVELS } = await levels;
  return Promise.all(
    LEVELS.map(async (level) => {
      const clip = await readJson(path.join(contentRoot, 'placement', `hsk${level}.json`));
      if (!clip) throw new Error(`Missing HSK ${level} placement clip`);
      return clip;
    }),
  );
}

function asyncRoute(handler) {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      console.error('[levels]', error.message);
      res.status(500).json({ error: 'Could not load placement or progress' });
    }
  };
}

router.get(
  '/api/placement',
  asyncRoute(async (req, res) => {
    const clips = await readClips();
    res.json({
      clips: clips.map(({ questions, ...clip }) => ({
        ...clip,
        questions: questions.map(({ q, qEn, options }) => ({ q, qEn, options })),
      })),
    });
  }),
);

router.post(
  '/api/placement',
  asyncRoute(async (req, res) => {
    const { clips, sample } = req.body ?? {};
    const prompts = await readClips();
    if (
      !Array.isArray(clips) ||
      clips.length === 0 ||
      clips.length > prompts.length ||
      (sample !== undefined && (typeof sample !== 'string' || sample.length > 2000))
    ) {
      return res.status(400).json({ error: 'Invalid placement submission' });
    }

    const scored = [];
    for (const [i, entry] of clips.entries()) {
      const prompt = prompts[i];
      if (
        entry?.level !== prompt.level ||
        !ratings.includes(entry.rating) ||
        !Array.isArray(entry.answers) ||
        entry.answers.length !== prompt.questions.length ||
        entry.answers.some(
          (answer, j) =>
            !Number.isInteger(answer) || answer < 0 || answer >= prompt.questions[j].options.length,
        )
      ) {
        return res
          .status(400)
          .json({ error: 'Submit clip ratings and original answer indices in order' });
      }
      const correct = entry.answers.filter(
        (answer, j) => answer === prompt.questions[j].answer,
      ).length;
      scored.push({ level: entry.level, correct, rating: entry.rating });
      if (correct !== 2 || entry.rating === 'hard') break;
    }
    const { placementResult } = await levels;
    const result = placementResult(scored);
    res.json({
      ...result,
      placement: {
        takenAt: new Date().toISOString(),
        clips: scored,
        suggested: result.suggested,
        ...(sample?.trim() && scored.some(({ level }) => level === 6)
          ? { sample: sample.trim() }
          : {}),
      },
    });
  }),
);

async function progressIndex() {
  const { buildLevelIndex } = await levels;
  const [episodes, spoken] = await Promise.all([
    listEpisodes(),
    readJson(path.join(contentRoot, '../data/curriculum/spoken.json')),
  ]);
  return buildLevelIndex(episodes, spoken ?? []);
}

function validState(state) {
  return (
    record(state) &&
    state.version === 2 &&
    [5, 6, 7].includes(state.level) &&
    Array.isArray(state.episodesDone) &&
    state.episodesDone.every((id) => episodeId.test(id)) &&
    record(state.expressions) &&
    Object.values(state.expressions).every(
      (card) =>
        record(card) &&
        [card.interval, card.reviews, card.usedInSpeech].every(
          (n) => Number.isSafeInteger(n) && n >= 0,
        ),
    ) &&
    (state.episodeFeedback === undefined ||
      (record(state.episodeFeedback) &&
        Object.values(state.episodeFeedback).every(
          (entry) =>
            record(entry) &&
            ratings.includes(entry.rating) &&
            typeof entry.at === 'string' &&
            Number.isFinite(Date.parse(entry.at)),
        ))) &&
    (state.levelUpSnoozeUntilEpisodes === undefined ||
      (Number.isSafeInteger(state.levelUpSnoozeUntilEpisodes) &&
        state.levelUpSnoozeUntilEpisodes >= 0)) &&
    (state.settings === undefined ||
      (record(state.settings) &&
        (state.settings.supportMode === undefined ||
          typeof state.settings.supportMode === 'boolean')))
  );
}

function validDay(day) {
  return day === undefined || (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day));
}

// The learner cache is client-side. GET describes a fresh learner; POST
// evaluates a supplied snapshot without putting private state in the URL.
router.get(
  '/api/progress',
  asyncRoute(async (req, res) => {
    const { progress } = await levels;
    res.json(progress({ level: 5, episodesDone: [], expressions: {} }, await progressIndex()));
  }),
);

router.post(
  '/api/progress',
  asyncRoute(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const { state, today, lastSuggestedOn, nextStartNumber } = req.body ?? {};
    if (
      !validState(state) ||
      !validDay(today) ||
      !validDay(lastSuggestedOn) ||
      (nextStartNumber !== undefined &&
        (!Number.isSafeInteger(nextStartNumber) || nextStartNumber < 1))
    ) {
      return res.status(400).json({ error: 'Invalid learner state or progress options' });
    }
    const { progress } = await levels;
    res.json(
      progress(state, await progressIndex(), {
        today: today ?? new Date().toISOString().slice(0, 10),
        lastSuggestedOn,
        nextStartNumber,
      }),
    );
  }),
);

module.exports = router;
