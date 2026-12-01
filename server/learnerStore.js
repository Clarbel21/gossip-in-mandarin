'use strict';

const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');
const Ajv = require('ajv');

const count = { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER };
const timestamp = {
  type: 'string',
  pattern: '^\\d{4}-\\d{2}-\\d{2}T.+(?:Z|[+-]\\d{2}:\\d{2})$',
  maxLength: 40,
};
const day = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' };
const validateLearner = new Ajv().compile({
  type: 'object',
  required: ['version', 'level', 'expressions', 'episodesDone', 'streak'],
  additionalProperties: false,
  properties: {
    version: { const: 2 },
    level: { type: 'integer', minimum: 4, maximum: 7 },
    expressions: {
      type: 'object',
      propertyNames: { pattern: '^expr:[a-z0-9-]{1,100}$' },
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
  },
});

function openLearnerStore(filename) {
  if (filename !== ':memory:') fs.mkdirSync(path.dirname(filename), { recursive: true });
  const db = new Database(filename);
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

module.exports = { openLearnerStore, validateLearner };
