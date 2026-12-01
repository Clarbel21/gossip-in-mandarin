#!/usr/bin/env node
'use strict';

const { readFileSync } = require('node:fs');
const { extname } = require('node:path');
const { parseArgs } = require('node:util');
const { loadGrader } = require('../server/grading');

const usage = 'Usage: node scripts/grade.js <file> [--level 1–7] [--vocab path]';

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      level: { type: 'string' },
      vocab: { type: 'string' },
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
  }

  if (level === undefined) throw new Error('Supply --level for input without an episode level');
  const grade = loadGrader(values.vocab);
  console.log(JSON.stringify(grade(text, level), null, 2));
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
