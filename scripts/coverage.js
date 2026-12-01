#!/usr/bin/env node
'use strict';
// How much of HSK 5 and 6 (official words + our grammar list) the committed episodes cover.
// Usage: node scripts/coverage.js [--missing 5|6]
const { buildCoverage, formatReport, loadVocab, loadGrammar } = require('../server/coverage');
const { listEpisodes } = require('../server/episodeLibrary');

(async () => {
  const coverage = buildCoverage({
    episodes: await listEpisodes(),
    vocab: loadVocab(),
    grammar: loadGrammar(),
  });
  console.log(formatReport(coverage));
  const i = process.argv.indexOf('--missing');
  if (i > 0) {
    const level = process.argv[i + 1];
    console.log(`\nHSK ${level} words not used yet:`);
    console.log(coverage.words[level].uncovered.map((w) => w.word).join(' '));
    console.log(`\nHSK ${level} grammar not demonstrated yet:`);
    console.log(coverage.grammar[level].uncovered.map((g) => `${g.id} ${g.name}`).join('\n'));
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
