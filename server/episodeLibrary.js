'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

const SERIES_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EPISODE_FILE = /^\d{3}\.json$/;
const contentRoot = path.join(__dirname, '../content');
const episodesRoot = path.join(contentRoot, 'episodes');

async function readJson(file) {
  try {
    return JSON.parse((await fs.readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function episodeFilename(number) {
  return `${String(number).padStart(3, '0')}.json`;
}

async function listSeriesEpisodes(seriesId) {
  if (!SERIES_ID.test(seriesId)) return [];
  const directory = path.join(episodesRoot, seriesId);
  let entries;
  try {
    entries = await fs.readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
  const episodes = await Promise.all(
    entries
      .filter((entry) => entry.isFile() && EPISODE_FILE.test(entry.name))
      .map((entry) => entry.name)
      .sort()
      .map((name) => readJson(path.join(directory, name))),
  );
  return episodes.filter(Boolean);
}

async function listEpisodes() {
  const entries = await fs.readdir(episodesRoot, { withFileTypes: true });
  const ids = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  return (await Promise.all(ids.map(listSeriesEpisodes))).flat();
}

async function findEpisode(id) {
  const match = /^(.*)-(\d{3})$/.exec(id);
  if (!match || !SERIES_ID.test(match[1])) return null;
  const episode = await readJson(path.join(episodesRoot, match[1], `${match[2]}.json`));
  return episode?.id === id ? episode : null;
}

module.exports = {
  contentRoot,
  episodesRoot,
  SERIES_ID,
  episodeFilename,
  findEpisode,
  listEpisodes,
  listSeriesEpisodes,
  readJson,
};
