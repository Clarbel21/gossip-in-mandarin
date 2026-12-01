'use strict';

// Validators for the shared content contracts (see docs/contracts.md).
// JSON Schema checks the shape; the extra checks below catch cross-references
// that JSON Schema can't express (e.g. "every speaker is in the cast").

const Ajv = require('ajv');
const episodeSchema = require('./episode.v2.json');
const seriesSchema = require('./series.v1.json');
const placementSchema = require('./placement.v1.json');

const ajv = new Ajv({ allErrors: true });
const checkEpisodeShape = ajv.compile(episodeSchema);
const checkSeriesShape = ajv.compile(seriesSchema);
const checkPlacementShape = ajv.compile(placementSchema);

function fmt(errors) {
  return (errors || []).map((e) => `${e.instancePath || '(root)'} ${e.message}`);
}

function validateEpisode(ep) {
  if (!checkEpisodeShape(ep)) return { ok: false, errors: fmt(checkEpisodeShape.errors) };

  const errors = [];
  const castIds = new Set(ep.cast.map((c) => c.id));
  const newIds = ep.targets.map((t) => t.id);
  const known = new Set([...newIds, ...ep.reviewTargets]);

  if (new Set(newIds).size !== newIds.length) errors.push('targets: duplicate expression ids');
  if (castIds.size !== ep.cast.length) errors.push('cast: duplicate ids');
  if (ep.reviewTargets.some((id) => newIds.includes(id))) {
    errors.push('reviewTargets: an expression cannot be both new and review');
  }
  if (!ep.id.startsWith(`${ep.seriesId}-`)) errors.push('id must start with seriesId');
  if (Number(ep.id.slice(-3)) !== ep.episode) errors.push('id suffix must match episode number');

  const used = new Set();
  ep.lines.forEach((line, i) => {
    if (!castIds.has(line.speaker)) errors.push(`lines[${i}].speaker "${line.speaker}" is not in cast`);
    for (const id of line.targets || []) {
      if (!known.has(id)) errors.push(`lines[${i}].targets "${id}" is not in targets/reviewTargets`);
      used.add(id);
    }
  });
  for (const id of known) {
    if (!used.has(id)) errors.push(`expression "${id}" is never used in any line`);
  }
  for (const id of ep.mission.mustUse) {
    if (!known.has(id)) errors.push(`mission.mustUse "${id}" is not in targets/reviewTargets`);
  }
  if (ep.mission.partnerRole && !castIds.has(ep.mission.partnerRole)) {
    errors.push(`mission.partnerRole "${ep.mission.partnerRole}" is not in cast`);
  }
  if (new Set(ep.lines.map((l) => l.speaker)).size < 2) errors.push('lines: needs at least 2 different speakers');

  return { ok: errors.length === 0, errors };
}

function validateSeries(s) {
  if (!checkSeriesShape(s)) return { ok: false, errors: fmt(checkSeriesShape.errors) };

  const errors = [];
  const [lo, hi] = s.levelRange;
  if (lo > hi) errors.push('levelRange must be [low, high]');
  const ids = s.cast.map((c) => c.id);
  if (new Set(ids).size !== ids.length) errors.push('cast: duplicate ids');
  s.episodes.forEach((e, i) => {
    if (e.n !== i + 1) errors.push(`episodes[${i}].n should be ${i + 1}`);
    if (e.level < lo || e.level > hi) errors.push(`episodes[${i}].level ${e.level} outside levelRange`);
    if (i > 0 && e.level < s.episodes[i - 1].level) errors.push(`episodes[${i}].level must not go down`);
  });
  return { ok: errors.length === 0, errors };
}

function validatePlacement(c) {
  if (!checkPlacementShape(c)) return { ok: false, errors: fmt(checkPlacementShape.errors) };
  const errors = [];
  const castIds = new Set(c.cast.map((m) => m.id));
  if (c.id !== `placement-hsk${c.level}`) errors.push('id must be placement-hsk<level>');
  c.lines.forEach((l, i) => {
    if (!castIds.has(l.speaker)) errors.push(`lines[${i}].speaker "${l.speaker}" is not in cast`);
  });
  c.questions.forEach((q, i) => {
    if (q.answer >= q.options.length) errors.push(`questions[${i}].answer is out of range`);
    if (new Set(q.options).size !== q.options.length) errors.push(`questions[${i}] has duplicate options`);
  });
  return { ok: errors.length === 0, errors };
}

module.exports = { validateEpisode, validateSeries, validatePlacement };
