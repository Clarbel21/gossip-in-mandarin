'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { validateEpisode, validateSeries, validatePlacement } = require('../server/schemas/validate');

const CONTENT = path.join(__dirname, '..', 'content');
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

function listJson(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return listJson(p);
    return d.name.endsWith('.json') ? [p] : [];
  });
}

const sample = () => readJson(path.join(CONTENT, 'episodes', 'office-01', '001.json'));

test('every committed episode passes the v2 contract', () => {
  const files = listJson(path.join(CONTENT, 'episodes'));
  assert.ok(files.length >= 1, 'expected at least one episode');
  for (const f of files) {
    const r = validateEpisode(readJson(f));
    assert.ok(r.ok, `${path.relative(CONTENT, f)}:\n  ${r.errors.join('\n  ')}`);
  }
});

test('every committed series bible passes the v1 contract', () => {
  const files = listJson(path.join(CONTENT, 'series'));
  assert.ok(files.length >= 3, 'expected 3 series bibles');
  for (const f of files) {
    const r = validateSeries(readJson(f));
    assert.ok(r.ok, `${path.relative(CONTENT, f)}:\n  ${r.errors.join('\n  ')}`);
  }
});

test('episode cast matches its series bible', () => {
  for (const f of listJson(path.join(CONTENT, 'episodes'))) {
    const ep = readJson(f);
    const seriesFile = path.join(CONTENT, 'series', `${ep.seriesId}.json`);
    assert.ok(fs.existsSync(seriesFile), `missing series bible for ${ep.seriesId}`);
    const castIds = new Set(readJson(seriesFile).cast.map((c) => c.id));
    for (const c of ep.cast) assert.ok(castIds.has(c.id), `${ep.id}: ${c.id} not in series cast`);
  }
});

test('rejects a speaker who is not in the cast', () => {
  const ep = sample();
  ep.lines[0].speaker = 'nobody';
  const r = validateEpisode(ep);
  assert.equal(r.ok, false);
  assert.match(r.errors.join(' '), /not in cast/);
});

test('rejects a target expression that never appears in a line', () => {
  const ep = sample();
  for (const l of ep.lines) delete l.targets;
  const r = validateEpisode(ep);
  assert.equal(r.ok, false);
  assert.match(r.errors.join(' '), /never used/);
});

test('rejects mustUse that is not a target', () => {
  const ep = sample();
  ep.mission.mustUse = ['expr:not-real'];
  assert.equal(validateEpisode(ep).ok, false);
});

test('rejects HSK levels outside 4–7 and missing translations', () => {
  const ep = sample();
  ep.level = 3;
  assert.equal(validateEpisode(ep).ok, false);
  const ep2 = sample();
  delete ep2.lines[0].en;
  assert.equal(validateEpisode(ep2).ok, false);
});

test('placement clips: one per level 5–7, all valid', () => {
  const files = listJson(path.join(CONTENT, 'placement'));
  const levels = files.map((f) => readJson(f).level).sort();
  assert.deepEqual(levels, [5, 6, 7]);
  for (const f of files) {
    const r = validatePlacement(readJson(f));
    assert.ok(r.ok, `${path.relative(CONTENT, f)}:\n  ${r.errors.join('\n  ')}`);
  }
});

test('placement: rejects an answer index past the options', () => {
  const c = readJson(path.join(CONTENT, 'placement', 'hsk5.json'));
  c.questions[0].answer = 3;
  c.questions[0].options = c.questions[0].options.slice(0, 3);
  assert.equal(validatePlacement(c).ok, false);
});
