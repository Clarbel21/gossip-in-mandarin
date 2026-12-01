#!/usr/bin/env node
'use strict';

const { readdirSync, readFileSync } = require('node:fs');
const { dirname, extname, resolve } = require('node:path');
const { parseArgs } = require('node:util');
const { episodeExclusions, loadGrader } = require('../server/grading');

const usage =
  'Usage: node scripts/grade.js <file> [--level 1–7] [--vocab path] [--series path] [--expressions path]';

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

function reviewTerms(file, episode, catalogPath) {
  const terms = new Map();
  if (!episode.reviewTargets?.length) return terms;

  let catalog;
  try {
    catalog = readJson(catalogPath ?? resolve(__dirname, '../data/curriculum/spoken.json'));
  } catch (error) {
    if (catalogPath || error.code !== 'ENOENT') throw error;
    catalog = [];
  }
  for (const { id, term } of catalog) terms.set(id, term);

  if (!episode.seriesId || !Number.isInteger(episode.episode)) return terms;
  const directory = dirname(resolve(file));
  for (const name of readdirSync(directory).sort()) {
    if (!/^\d{3}\.json$/.test(name) || Number(name.slice(0, 3)) >= episode.episode) continue;
    const previous = readJson(resolve(directory, name));
    if (previous.seriesId !== episode.seriesId) continue;
    for (const { id, term } of previous.targets ?? []) terms.set(id, term);
  }
  return terms;
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      level: { type: 'string' },
      vocab: { type: 'string' },
      series: { type: 'string' },
      expressions: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  if (positionals.length !== 1) throw new Error(usage);

  const [file] = positionals;
  let text = readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  let level = values.level === undefined ? undefined : Number(values.level);
  let exclude = [];

  if (extname(file).toLowerCase() === '.json') {
    const episode = JSON.parse(text);
    if (
      !Array.isArray(episode?.lines) ||
      episode.lines.some((line) => typeof line?.text !== 'string')
    ) {
      throw new Error('Episode JSON must contain a lines array with text on each line');
    }
    text = episode.lines.map((line) => line.text).join('\n');
    level ??= episode.level;
    const seriesPath =
      values.series ??
      (typeof episode.seriesId === 'string' && /^[a-z0-9-]+$/.test(episode.seriesId)
        ? resolve(__dirname, '../content/series', `${episode.seriesId}.json`)
        : undefined);
    exclude = episodeExclusions(episode, {
      series: seriesPath ? readJson(seriesPath) : undefined,
      termsById: reviewTerms(file, episode, values.expressions),
    });
  }

  if (level === undefined) throw new Error('Supply --level for input without an episode level');
  const grade = loadGrader(values.vocab);
  console.log(JSON.stringify(grade(text, level, { exclude }), null, 2));
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
