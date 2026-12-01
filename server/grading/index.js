'use strict';

const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

const defaultVocabPath = resolve(__dirname, '../../data/vocab/hsk30.json');
const segmenter = new Intl.Segmenter('zh', { granularity: 'word' });
const han = /\p{Script=Han}/u;
const levels = [1, 2, 3, 4, 5, 6, 7];

function createGrader(vocabulary) {
  if (!Array.isArray(vocabulary) || !vocabulary.length) {
    throw new TypeError('HSK vocabulary must be a nonempty array');
  }

  const wordLevels = new Map();
  for (const entry of vocabulary) {
    if (typeof entry?.word !== 'string' || !entry.word.trim() || !levels.includes(entry.level)) {
      throw new TypeError('HSK vocabulary entries must have a word and an integer level from 1 to 7');
    }
    const word = entry.word.trim().normalize('NFC');
    wordLevels.set(word, Math.min(entry.level, wordLevels.get(word) ?? entry.level));
  }

  return function grade(text, targetLevel) {
    if (typeof text !== 'string') throw new TypeError('Grading requires text');
    if (!levels.includes(targetLevel)) throw new RangeError('Target level must be an integer from 1 to 7');

    const counts = Array(8).fill(0);
    const aboveLevel = new Set();
    const unknown = new Set();
    let total = 0;
    for (const { segment, isWordLike } of segmenter.segment(text.normalize('NFC'))) {
      if (!isWordLike || !han.test(segment)) continue;
      total++;
      const level = wordLevels.get(segment);
      if (level === undefined) {
        unknown.add(segment);
      } else {
        counts[level]++;
        if (level > targetLevel) aboveLevel.add(segment);
      }
    }

    const coverageByLevel = {};
    let known = 0;
    for (const level of levels) {
      known += counts[level];
      coverageByLevel[level] = total ? known / total : 0;
    }

    return { coverageByLevel, aboveLevel: [...aboveLevel], unknown: [...unknown] };
  };
}

function loadGrader(vocabPath = process.env.HSK_VOCAB_PATH || defaultVocabPath) {
  try {
    return createGrader(JSON.parse(readFileSync(vocabPath, 'utf8').replace(/^\uFEFF/, '')));
  } catch (error) {
    throw new Error(`Could not load HSK vocabulary at ${vocabPath}: ${error.message}`, {
      cause: error,
    });
  }
}

module.exports = { createGrader, loadGrader };
