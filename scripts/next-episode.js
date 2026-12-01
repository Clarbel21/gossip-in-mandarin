'use strict';
// Prints the next episode number for a series (first bible episode with no file yet),
// or nothing if every planned episode exists. Used by .github/workflows/generate.yml.
const fs = require('fs');
const path = require('path');

const [seriesId] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(seriesId || '')) {
  console.error('usage: node scripts/next-episode.js <seriesId>');
  process.exit(1);
}
const root = path.join(__dirname, '..', 'content');
const series = JSON.parse(fs.readFileSync(path.join(root, 'series', `${seriesId}.json`), 'utf8'));
const dir = path.join(root, 'episodes', seriesId);
const next = series.episodes
  .map((ep) => ep.n)
  .sort((a, b) => a - b)
  .find((n) => !fs.existsSync(path.join(dir, `${String(n).padStart(3, '0')}.json`)));
if (next !== undefined) console.log(next);
