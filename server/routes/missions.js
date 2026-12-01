'use strict';

const express = require('express');
const fs = require('node:fs/promises');
const path = require('node:path');
const config = require('../config');
const { startMission, missionTurn } = require('../agents/missionPartner');
const { detect } = require('../agents/usageDetect');

const content = path.join(__dirname, '../../content');
const router = express.Router();

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function missionContext(episodeId) {
  const match = /^([a-z0-9]+(?:-[a-z0-9]+)*)-(\d{3})$/.exec(episodeId);
  if (!match) return null;
  const [, seriesId, number] = match;
  const directory = path.join(content, 'episodes', seriesId);
  let episode;
  try {
    episode = await readJson(path.join(directory, `${number}.json`));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  if (episode.id !== episodeId) return null;

  const series = await readJson(path.join(content, 'series', `${seriesId}.json`));
  const termsById = Object.create(null);
  const reviewIds = new Set(episode.reviewTargets);
  if (reviewIds.size) {
    for (const name of (await fs.readdir(directory)).sort()) {
      if (!/^\d{3}\.json$/.test(name) || name >= `${number}.json`) continue;
      const previous = await readJson(path.join(directory, name));
      for (const { id, term } of previous.targets) {
        if (reviewIds.has(id)) termsById[id] = term;
      }
    }
  }
  return { episode, series, termsById };
}

async function demoReply({ user }) {
  const { wrapUp, notChinese, stillMissing } = JSON.parse(user);
  const missing = stillMissing[0];
  let reply = '【演示】接着说说，你会怎么做？';
  let replyEn = '[Demo] What would you do next?';
  if (notChinese) {
    reply = '【演示】试着用中文说说你的想法。';
    replyEn = '[Demo] Try sharing your opinion in Mandarin.';
  } else if (wrapUp) {
    reply = '【演示】今天就聊到这儿，下回接着说！';
    replyEn = '[Demo] Let’s pick this up next time!';
  }
  return { reply, replyEn, nudge: missing ? `Try using ${missing} in your next answer.` : null };
}

async function loadContext(req, res, next) {
  try {
    req.mission = await missionContext(req.params.episodeId);
    if (!req.mission) return res.status(404).json({ error: 'Episode not found' });
    next();
  } catch (error) {
    console.error('[missions]', error.message);
    res.status(500).json({ error: 'Could not load mission' });
  }
}

router.get('/api/missions/:episodeId', loadContext, (req, res) => {
  res.json(startMission(req.mission));
});

router.post('/api/missions/:episodeId/turn', loadContext, async (req, res) => {
  const { history, userText } = req.body ?? {};
  if (typeof userText !== 'string' || !userText.trim() || userText.length > 2000) {
    return res.status(400).json({ error: 'userText must contain 1–2000 characters' });
  }
  if (
    !Array.isArray(history) ||
    history.length > 32 ||
    history.some(
      (turn) =>
        !['user', 'partner'].includes(turn?.role) ||
        typeof turn.text !== 'string' ||
        !turn.text.trim() ||
        turn.text.length > 2000,
    )
  ) {
    return res.status(400).json({ error: 'history must contain up to 32 user or partner turns' });
  }
  try {
    const turn = await missionTurn({
      ...req.mission,
      history,
      userText,
      detect,
      llm: config.demoMode ? demoReply : undefined,
    });
    res.json(config.demoMode ? { ...turn, demo: true } : turn);
  } catch (error) {
    console.error('[mission turn]', error.message);
    res.status(500).json({ error: 'Could not continue mission' });
  }
});

module.exports = router;
