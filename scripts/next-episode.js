'use strict';
// Prints the next episode number for a series (first bible episode with no file yet),
// then continues past the bible up to episode 99. Used by .github/workflows/generate.yml.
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
// Past the bible, keep going: the showrunner invents episodes from the running threads.
const MAX_EPISODES = 99;
const existing = fs.existsSync(dir)
  ? fs.readdirSync(dir).filter((f) => /^\d{3}\.json$/.test(f)).map((f) => Number(f.slice(0, 3)))
  : [];
const after = Math.max(0, ...existing, ...series.episodes.map((ep) => ep.n)) + 1;
const result = next ?? (after <= MAX_EPISODES ? after : undefined);
if (result !== undefined) console.log(result);
