'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { generationMemory } = require('../server/episodePersonalization');
const term = (id) => ({ id, term: id });

test('synced memory uses due terms across series and excludes all bank IDs from new targets', () => {
  const earlier = [{ targets: [term('earlier')] }];
  const library = [...earlier, { targets: [term('other-series')] }];
  const spoken = [term('curriculum'), term('future')];
  const learner = {
    expressions: {
      'other-series': { due: '2026-11-30' },
      curriculum: { due: '2026-11-29' },
      future: { due: '2026-12-02' },
      unresolved: { due: '2026-12-01' },
    },
  };
  const result = generationMemory({ learner, earlier, library, spoken, today: '2026-12-01' });
  assert.deepEqual(result.known, ['other-series', 'curriculum', 'future', 'unresolved']);
  assert.deepEqual(
    result.review.map(({ id }) => id),
    ['curriculum', 'other-series'],
  );
  assert.deepEqual(generationMemory({ earlier, library, spoken }), {
    known: ['earlier'],
    review: [term('earlier')],
  });
});
