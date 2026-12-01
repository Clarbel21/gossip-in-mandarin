#!/usr/bin/env node
'use strict';
// Writes web/src/progress/hsk56.json: the official HSK 5 and 6 word lists (words only),
// so the website can show HSK 5/6 coverage without bundling the whole 11k-word file.
// Re-run after data/vocab/hsk30.json changes; test/hsk56.test.js checks it is in sync.
const fs = require('fs');
const path = require('path');
const { loadVocab } = require('../server/coverage');

function build() {
  const out = { 5: [], 6: [] };
  for (const w of loadVocab()) {
    if ((w.level === 5 || w.level === 6) && !out[w.level].includes(w.word)) out[w.level].push(w.word);
  }
  return out;
}

if (require.main === module) {
  const file = path.join(__dirname, '..', 'web', 'src', 'progress', 'hsk56.json');
  fs.writeFileSync(file, `${JSON.stringify(build())}\n`);
  console.log(`wrote ${path.relative(process.cwd(), file)}`);
}

module.exports = { build };
