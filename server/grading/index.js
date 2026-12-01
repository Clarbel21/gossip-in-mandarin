'use strict';

const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

const defaultVocabPath = resolve(__dirname, '../../data/vocab/hsk30.json');
const defaultSpokenPath = resolve(__dirname, '../../data/curriculum/spoken.json');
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

function episodeExclusions(
  episode,
  {
    series,
    expressions = [],
    termsById = new Map(expressions.map(({ id, term }) => [id, term])),
  } = {},
) {
  const reviewTerms = (episode.reviewTargets ?? []).map((id) => termsById.get(id)).filter(Boolean);
  return [
    ...(episode.targets ?? []).map(({ term }) => term),
    ...reviewTerms,
    ...(episode.cast ?? []).map(({ name }) => name),
    ...(series?.offscreen ?? []).map(({ name }) => name),
  ];
}

function escapeRegex(term) {
  return term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function createGrader(vocabulary, { spoken = [] } = {}) {
  if (!Array.isArray(vocabulary) || !vocabulary.length) {
    throw new TypeError('HSK vocabulary must be a nonempty array');
  }

  const wordLevels = new Map();
  const idioms = [
    ...new Set(
      spoken
        .filter((entry) => entry.level >= 6 && typeof entry.term === 'string')
        .map((entry) => entry.term.trim().normalize('NFC'))
        .filter((term) => /^\p{Script=Han}+$/u.test(term)),
    ),
  ].sort((a, b) => b.length - a.length);
  const idiomPattern = idioms.length ? new RegExp(idioms.map(escapeRegex).join('|'), 'gu') : null;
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
    const pattern = excludedTerms.map(escapeRegex);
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
    let weightedTotal = total;
    let weightedChallenge = challenge;
    if (idiomPattern) {
      const matches = [...gradeable.matchAll(idiomPattern)];
      if (matches.length) {
        weightedTotal = 0;
        weightedChallenge = 0;
        for (const word of gradeableWords(
          gradeable.replace(idiomPattern, ' '),
          wordLevels,
          maxLength,
        )) {
          if (!han.test(word)) continue;
          weightedTotal++;
          const level = wordLevels.get(word);
          if (level === undefined || level > 5) weightedChallenge++;
        }
        for (const [term] of matches) {
          // Replace the matched span's word counts with its character weight.
          const weight = [...term].length;
          weightedTotal += weight;
          weightedChallenge += weight;
        }
      }
    }

    return {
      knownCoverage: coverageByLevel[targetLevel],
      challengeShare: weightedTotal ? weightedChallenge / weightedTotal : 0,
      coverageByLevel,
      aboveLevel: [...aboveLevel],
      unknown: [...unknown],
      gradedAt: new Date().toISOString(),
    };
  };
}

function loadGrader(
  vocabPath = process.env.HSK_VOCAB_PATH || defaultVocabPath,
  { spokenPath = defaultSpokenPath } = {},
) {
  let vocabulary;
  try {
    vocabulary = JSON.parse(readFileSync(vocabPath, 'utf8').replace(/^\uFEFF/, ''));
    if (!Array.isArray(vocabulary) || !vocabulary.length)
      throw new TypeError('Expected a vocabulary array');
  } catch (error) {
    throw new Error(`Could not load HSK vocabulary at ${vocabPath}: ${error.message}`, {
      cause: error,
    });
  }
  let spoken = [];
  if (spokenPath) {
    try {
      spoken = JSON.parse(readFileSync(spokenPath, 'utf8').replace(/^\uFEFF/, ''));
    } catch (error) {
      if (error.code !== 'ENOENT' || spokenPath !== defaultSpokenPath) throw error;
    }
  }
  return createGrader(vocabulary, { spoken });
}

module.exports = { createGrader, loadGrader, episodeExclusions };
