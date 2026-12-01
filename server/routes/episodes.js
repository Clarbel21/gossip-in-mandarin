'use strict';

const express = require('express');
const { findEpisode, listEpisodes } = require('../episodeLibrary');

const router = express.Router();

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
