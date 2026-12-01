'use strict';

const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

const defaultVocabPath = resolve(__dirname, '../../data/vocab/hsk30.json');
const segmenter = new Intl.Segmenter('zh', { granularity: 'word' });
const han = /\p{Script=Han}/u;
const levels = [1, 2, 3, 4, 5, 6, 7];

function* matchRun(tokens, wordLevels, maxLength) {
  const text = tokens.join('');
  const ends = new Set();
  let end = 0;
  for (const token of tokens) {
    end += token.length;
    ends.add(end);
  }

  let start = 0;
  end = 0;
  for (const token of tokens) {
    end += token.length;
    while (start < end) {
      let match;
      for (let stop = Math.min(text.length, start + maxLength); stop > start; stop--) {
        // A match spanning ICU tokens must end at a boundary, so it cannot
        // steal the start of the next word and leave a misleading fragment.
        if (stop > end && !ends.has(stop)) continue;
        const candidate = text.slice(start, stop);
        if (wordLevels.has(candidate)) {
          match = candidate;
          break;
        }
      }
      const word = match ?? String.fromCodePoint(text.codePointAt(start));
      yield word;
      start += word.length;
    }
  }
}

function* gradeableWords(text, wordLevels, maxLength) {
  let run = [];
  for (const { segment, isWordLike } of segmenter.segment(text)) {
    if (isWordLike && han.test(segment)) {
      run.push(segment);
    } else if (run.length) {
      yield* matchRun(run, wordLevels, maxLength);
      run = [];
    }
  }
  yield* matchRun(run, wordLevels, maxLength);
}

function episodeExclusions(episode, { series, expressions = [] } = {}) {
  const termsById = new Map(expressions.map(({ id, term }) => [id, term]));
  const reviewTerms = (episode.reviewTargets ?? []).map((id) => {
    const term = termsById.get(id);
    if (!term) throw new Error(`No term found for review target ${id}`);
    return term;
  });
  return [
    ...(episode.targets ?? []).map(({ term }) => term),
    ...reviewTerms,
    ...(episode.cast ?? []).map(({ name }) => name),
    ...(series?.offscreen ?? []).map(({ name }) => name),
  ];
}

function createGrader(vocabulary) {
  if (!Array.isArray(vocabulary) || !vocabulary.length) {
    throw new TypeError('HSK vocabulary must be a nonempty array');
  }

  const wordLevels = new Map();
  let maxLength = 0;
  for (const entry of vocabulary) {
    if (typeof entry?.word !== 'string' || !entry.word.trim() || !levels.includes(entry.level)) {
      throw new TypeError(
        'HSK vocabulary entries must have a word and an integer level from 1 to 7',
      );
    }
    const word = entry.word.trim().normalize('NFC');
    wordLevels.set(word, Math.min(entry.level, wordLevels.get(word) ?? entry.level));
    maxLength = Math.max(maxLength, word.length);
  }

  return function grade(text, targetLevel, { exclude = [] } = {}) {
    if (typeof text !== 'string') throw new TypeError('Grading requires text');
    if (!levels.includes(targetLevel))
      throw new RangeError('Target level must be an integer from 1 to 7');

    const counts = Array(8).fill(0);
    const aboveLevel = new Set();
    const unknown = new Set();
    let total = 0;
    let challenge = 0;
    const excludedTerms = [...new Set(exclude.map((term) => term.trim().normalize('NFC')))]
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);
    const pattern = excludedTerms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const normalized = text.normalize('NFC');
    // Keep a boundary where a name or expression was removed.
    const gradeable = pattern.length
      ? normalized.replace(new RegExp(pattern.join('|'), 'gu'), ' ')
      : normalized;
    for (const word of gradeableWords(gradeable, wordLevels, maxLength)) {
      if (!han.test(word)) continue;
      total++;
      const level = wordLevels.get(word);
      if (level === undefined || level > 5) challenge++;
      if (level === undefined) {
        unknown.add(word);
      } else {
        counts[level]++;
        if (level > targetLevel) aboveLevel.add(word);
      }
    }

    const coverageByLevel = {};
    let known = 0;
    for (const level of levels) {
      known += counts[level];
      coverageByLevel[level] = total ? known / total : 0;
    }

    return {
      knownCoverage: coverageByLevel[targetLevel],
      challengeShare: total ? challenge / total : 0,
      coverageByLevel,
      aboveLevel: [...aboveLevel],
      unknown: [...unknown],
      gradedAt: new Date().toISOString(),
    };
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

module.exports = { createGrader, loadGrader, episodeExclusions };
