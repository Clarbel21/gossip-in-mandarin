'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { build } = require('../scripts/build-hsk56');

test('web/src/progress/hsk56.json matches data/vocab/hsk30.json (run scripts/build-hsk56.js)', () => {
  assert.deepEqual(require('../web/src/progress/hsk56.json'), JSON.parse(JSON.stringify(build())));
});
