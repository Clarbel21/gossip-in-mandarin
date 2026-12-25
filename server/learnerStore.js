'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Ajv = require('ajv');

const count = { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER };
const timestamp = {
  type: 'string',
  pattern: '^\\d{4}-\\d{2}-\\d{2}T.+(?:Z|[+-]\\d{2}:\\d{2})$',
  maxLength: 40,
};
const day = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' };
const rating = { enum: ['easy', 'ok', 'hard'] };
const level = { enum: [5, 6, 7] };
const clip = {
  type: 'object',
  additionalProperties: false,
  required: ['level', 'correct', 'rating'],
  properties: { level, correct: { enum: [0, 1, 2] }, rating },
};
const validateLearner = new Ajv().compile({
  type: 'object',
  required: ['version', 'level', 'expressions', 'episodesDone', 'streak'],
  additionalProperties: false,
  properties: {
    version: { const: 2 },
    level: { type: 'integer', minimum: 4, maximum: 7 },
    expressions: {
      type: 'object',
      // expr: story expressions; hsk:/gram: HSK drills (contracts §9); word: saved words (§6)
      propertyNames: {
        pattern:
          '^(expr:[a-z0-9-]{1,100}|hsk:[\\u4e00-\\u9fff]{1,8}儿?|gram:[a-z0-9-]{1,100}|word:[^\\n]{1,40})$',
      },
      additionalProperties: {
        type: 'object',
        additionalProperties: false,
        required: ['firstSeen', 'due', 'interval', 'ease', 'reviews', 'lapses', 'usedInSpeech'],
        properties: {
          firstSeen: timestamp,
          due: day,
          interval: count,
          ease: { type: 'number', minimum: 1.3, maximum: 2.8 },
          reviews: count,
          lapses: count,
          usedInSpeech: count,
          lastUsed: timestamp,
        },
      },
    },
    episodesDone: {
      type: 'array',
      uniqueItems: true,
      items: { type: 'string', pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*-\\d{3}$', maxLength: 100 },
    },
    streak: {
      type: 'object',
      required: ['current', 'lastDay'],
      additionalProperties: false,
      properties: { current: count, lastDay: { anyOf: [day, { const: '' }] } },
    },
    episodeFeedback: {
      type: 'object',
      propertyNames: { pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*-\\d{3}$' },
      additionalProperties: {
        type: 'object',
        additionalProperties: false,
        required: ['rating', 'at'],
        properties: { rating, at: timestamp },
      },
    },
    placement: {
      type: 'object',
      additionalProperties: false,
      required: ['takenAt', 'clips', 'suggested'],
      properties: {
        takenAt: timestamp,
        clips: { type: 'array', items: clip, maxItems: 3 },
        suggested: level,
        sample: { type: 'string' },
      },
    },
    levelHistory: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['level', 'at', 'reason'],
        properties: {
          level,
          at: { anyOf: [day, timestamp] },
          reason: { enum: ['placement', 'promotion', 'manual', 'stepdown'] },
        },
      },
    },
    settings: {
      type: 'object',
      additionalProperties: false,
      properties: { supportMode: { type: 'boolean' } },
    },
    levelUpSnoozeUntilEpisodes: count,
    bestStreak: count,
    avatar: {
      type: 'object',
      additionalProperties: false,
      required: ['id', 'mood', 'at'],
      properties: {
        id: { type: 'string', pattern: '^[a-z]{1,40}$' },
        mood: { enum: ['neutral', 'talking', 'laughing', 'annoyed', 'shocked', 'smug'] },
        at: timestamp,
      },
    },
    savedWords: {
      type: 'object',
      propertyNames: { pattern: '^word:[^\\n]{1,40}$' },
      additionalProperties: {
        type: 'object',
        additionalProperties: false,
        required: ['term', 'pinyin', 'meaningEn', 'at'],
        properties: {
          term: { type: 'string', minLength: 1, maxLength: 40 },
          pinyin: { type: 'string', maxLength: 120 },
          meaningEn: { type: 'string', maxLength: 500 },
          example: { type: 'string', maxLength: 500 },
          exampleEn: { type: 'string', maxLength: 1000 },
          at: timestamp,
          removed: { const: true },
        },
      },
    },
    xp: {
      type: 'object',
      additionalProperties: false,
      required: ['total', 'byDay'],
      properties: {
        total: count,
        byDay: { type: 'object', propertyNames: day, additionalProperties: count },
        dailyGoal: { type: 'integer', minimum: 10, maximum: 200 },
      },
    },
  },
});

function openLearnerStore(filename) {
  let Database;
  try {
    Database = require('better-sqlite3');
  } catch (error) {
    throw new SqliteUnavailableError(error);
  }
  if (filename !== ':memory:') fs.mkdirSync(path.dirname(filename), { recursive: true });
  let db;
  try {
    db = new Database(filename);
  } catch (error) {
    // The package can install even when its native binary cannot be loaded.
    if (
      error.code === 'ERR_DLOPEN_FAILED' ||
      /Could not locate the bindings file/i.test(error.message)
    ) {
      throw new SqliteUnavailableError(error);
    }
    throw error;
  }
  db.exec(`CREATE TABLE IF NOT EXISTS learner_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    revision INTEGER NOT NULL,
    state TEXT NOT NULL
  )`);
  const select = db.prepare('SELECT revision, state FROM learner_state WHERE id = 1');
  const save = db.prepare(`INSERT INTO learner_state (id, revision, state) VALUES (1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET revision = excluded.revision, state = excluded.state`);
  function read() {
    const row = select.get();
    return row
      ? { revision: row.revision, state: JSON.parse(row.state) }
      : { revision: 0, state: null };
  }
  const write = db.transaction((expectedRevision, state) => {
    const current = read();
    if (current.revision !== expectedRevision) return null;
    const revision = current.revision + 1;
    save.run(revision, JSON.stringify(state));
    return { revision, state };
  });
  return { read, write: write.immediate, close: () => db.close() };
}

class SqliteUnavailableError extends Error {
  constructor(cause) {
    super('Progress sync is unavailable on this machine', { cause });
  }
}

module.exports = { openLearnerStore, validateLearner, SqliteUnavailableError };
