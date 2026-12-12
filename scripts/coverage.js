#!/usr/bin/env node
'use strict';
// How much of HSK 5, 6 and 7–9 (7 = the 7–9 band) (official words + our grammar list) the committed episodes cover.
// Usage: node scripts/coverage.js [--missing 5|6|7]   (--missing lists words not in any story)
const { buildCoverage, appCoverage, formatReport, loadVocab, loadGrammar, loadDrills, loadGrammarDrills, levelName } = require('../server/coverage');
const { listEpisodes } = require('../server/episodeLibrary');

(async () => {
  const coverage = buildCoverage({
    episodes: await listEpisodes(),
    vocab: loadVocab(),
    grammar: loadGrammar(),
  });
  console.log('In stories:');
  console.log(formatReport(coverage));
  const app = appCoverage(coverage, loadDrills(), loadGrammarDrills());
  const pct = (a, b) => `${((100 * a) / b).toFixed(1)}%`;
  console.log('In the app overall (stories + HSK drills):');
  for (const lvl of Object.keys(app)) {
    const g = app[lvl].grammar;
    console.log(`HSK ${levelName(lvl)}: words ${app[lvl].covered}/${app[lvl].total} (${pct(app[lvl].covered, app[lvl].total)}), grammar ${g.covered}/${g.total} (${pct(g.covered, g.total)})`);
  }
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
