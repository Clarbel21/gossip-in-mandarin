#!/usr/bin/env node
/** Weekly progress report (T3.4).
 *
 * Reads an exported learner state (localStorage `gim:v2`) and an optional saved
 * GET /api/progress response, then writes a short Markdown report into the
 * git-ignored data/private/reports/ folder. No learner data leaves that folder.
 *
 * Usage:
 *   node scripts/weekly_report.mjs \
 *     --state data/private/learner-state.json \
 *     [--progress data/private/progress.json] \
 *     [--today 2026-12-01] [--out data/private/reports/weekly-2026-12-01.md]
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildLevelIndex, progress } from '../server/levels/index.mjs';
import { localDay } from '../web/src/state/day.mjs';

const require = createRequire(import.meta.url);
const { contentRoot, listEpisodes, readJson } = require('../server/episodeLibrary.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPORTS = path.join(ROOT, 'data/private/reports');
const DAY_MS = 24 * 60 * 60 * 1000;

export function parseArgs(argv) {
  const args = { help: false };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--help' || flag === '-h') {
      args.help = true;
      continue;
    }
    const value = argv[++i];
    if (!value || value.startsWith('--')) throw new Error(`Missing value for ${flag}`);
    if (flag === '--state') args.state = value;
    else if (flag === '--progress') args.progress = value;
    else if (flag === '--today') args.today = value;
    else if (flag === '--out') args.out = value;
    else throw new Error(`Unknown flag: ${flag}`);
  }
  if (!args.help && !args.state) throw new Error('Missing required --state <learner-state.json>');
  if (args.today !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(args.today)) {
    throw new Error('--today must be YYYY-MM-DD');
  }
  return args;
}

export function assertLearnerState(state) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    throw new Error('Learner state must be a JSON object');
  }
  if (state.version !== 2) throw new Error('Learner state must have version: 2');
  if (![5, 6, 7].includes(state.level)) throw new Error('Learner state level must be 5, 6 or 7');
  if (!Array.isArray(state.episodesDone)) throw new Error('Learner state episodesDone must be an array');
  if (!state.expressions || typeof state.expressions !== 'object' || Array.isArray(state.expressions)) {
    throw new Error('Learner state expressions must be an object');
  }
  for (const [id, card] of Object.entries(state.expressions)) {
    if (!card || typeof card !== 'object' || Array.isArray(card)) {
      throw new Error(`Expression card ${id} must be an object`);
    }
    for (const key of ['reviews', 'lapses', 'usedInSpeech', 'interval']) {
      if (card[key] !== undefined && (!Number.isSafeInteger(card[key]) || card[key] < 0)) {
        throw new Error(`Expression card ${id} has invalid ${key}`);
      }
    }
  }
}

async function readInput(file) {
  try {
    return JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new Error(`Cannot read JSON from ${file}: ${error.message}`);
  }
}

/** Build the same level index the progress API uses, plus an id → term map. */
export async function loadLibraryIndex() {
  const [episodes, spoken] = await Promise.all([
    listEpisodes(),
    readJson(path.join(contentRoot, '../data/curriculum/spoken.json')),
  ]);
  const episodesById = new Map(episodes.map((episode) => [episode.id, episode]));
  const terms = {};
  for (const expression of spoken ?? []) terms[expression.id] = expression.term;
  for (const episode of episodes) {
    for (const target of [...(episode.targets ?? []), ...(episode.reviewTargets ?? [])]) {
      if (typeof target === 'string') continue;
      if (target?.term && !terms[target.id]) terms[target.id] = target.term;
    }
  }
  return { index: buildLevelIndex(episodes, spoken ?? []), terms, episodesById };
}

/** GET /api/progress describes a fresh learner, so prefer it only when it
 * matches the exported state; otherwise recompute with the API's own function.
 */
export function resolveProgressSnapshot(state, api, index, today) {
  const computed = progress(state, index, { today });
  if (!api) return { snapshot: computed, note: 'computed from exported state (no progress file)' };
  const usable =
    api.level === state.level &&
    api.counts &&
    Number.isSafeInteger(api.counts.episodes) &&
    api.counts.episodes === computed.counts.episodes &&
    api.counts.spoken === computed.counts.spoken;
  if (usable) return { snapshot: api, note: 'saved /api/progress snapshot' };
  return {
    snapshot: computed,
    note: 'progress snapshot was fresh-learner default or stale; signals recomputed from exported state',
  };
}

export function reportPath(day, outArg) {
  const target = outArg ? path.resolve(process.cwd(), outArg) : path.join(REPORTS, `weekly-${day}.md`);
  const relative = path.relative(REPORTS, target);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Report path must stay inside ${path.relative(ROOT, REPORTS)}`);
  }
  return target;
}

const num = (card, key) =>
  Number.isSafeInteger(card?.[key]) && card[key] >= 0 ? card[key] : 0;
const addDays = (day, count) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY_MS).toISOString().slice(0, 10);
const percent = (share) => `${Math.round((share || 0) * 100)}%`;
const display = (entry) => `${entry.term || entry.id} (${entry.id})`;

function entriesFor(state, terms, index) {
  return Object.entries(state.expressions).map(([id, card]) => ({
    id,
    card,
    term: terms[id],
    level: index.expressionLevels?.[id],
  }));
}

function recentRatings(state, today) {
  const end = Date.parse(`${today}T23:59:59Z`);
  return Object.entries(state.episodeFeedback ?? {})
    .filter(([, feedback]) => feedback && Number.isFinite(Date.parse(feedback?.at)))
    .map(([id, feedback]) => ({ id, rating: feedback.rating, at: feedback.at, time: Date.parse(feedback.at) }))
    .sort((a, b) => b.time - a.time);
}

function goalsFor({ state, counts, thresholds, entries, atLevel, signals, today }) {
  const goals = [];
  const termList = (list, limit = 2) =>
    list.slice(0, limit).map((entry) => entry.term || entry.id).join(', ');
  const byLapses = (a, b) =>
    num(b.card, 'lapses') - num(a.card, 'lapses') ||
    num(a.card, 'usedInSpeech') - num(b.card, 'usedInSpeech') ||
    num(b.card, 'reviews') - num(a.card, 'reviews');
  const neverSpoken = atLevel
    .filter((entry) => num(entry.card, 'usedInSpeech') === 0)
    .sort((a, b) => num(b.card, 'reviews') - num(a.card, 'reviews'));
  const lapseCards = entries.filter((entry) => num(entry.card, 'lapses') > 0).sort(byLapses);
  const weakSolid = atLevel.filter(
    (entry) => num(entry.card, 'reviews') >= 3 && num(entry.card, 'interval') < 7,
  );

  if (thresholds && !signals.C) {
    const gap = Math.max(1, thresholds.spoken - counts.spoken);
    const starters = neverSpoken.length ? termList(neverSpoken) : 'two cards from the bank';
    goals.push(
      `Say ${gap} more HSK ${state.level}+ expressions out loud in missions (now ${counts.spoken}/${thresholds.spoken}); start with ${starters}.`,
    );
  }
  if (thresholds && !signals.D) {
    if (counts.reviewed < thresholds.reviewed) {
      goals.push(
        `Give ${thresholds.reviewed - counts.reviewed} more HSK ${state.level}+ cards three reviews (now ${counts.reviewed}/${thresholds.reviewed}).`,
      );
    } else {
      goals.push(
        `Lift the solid rate from ${percent(counts.solidShare)} to 75% by reviewing ${weakSolid.length || 5} cards until interval >= 7${weakSolid.length ? ` (start with ${termList(weakSolid)})` : ''}.`,
      );
    }
  }
  if (lapseCards.length) {
    goals.push(
      `Drill ${lapseCards.length} lapse card(s) this week, starting with ${termList(lapseCards)}; check their due dates.`,
    );
  }
  if (thresholds && !signals.A) {
    goals.push(
      `Finish ${Math.max(1, thresholds.episodes - counts.episodes)} more HSK ${state.level} episode(s) (now ${counts.episodes}/${thresholds.episodes}).`,
    );
  }
  if (thresholds && !signals.B) {
    goals.push(
      counts.rated
        ? `Re-listen to ${counts.hard} hard-rated episode(s) and log 3 easy/ok ratings this week.`
        : 'Log a listening rating after each of the next 3 episodes so comfort can be measured.',
    );
  }
  if (signals.ready && state.level < 7) {
    goals.push(`Take one HSK ${state.level + 1} stretch episode and say 3 of its expressions in a mission.`);
  }
  const dueSoon = entries.filter(
    (entry) => entry.card.due && entry.card.due >= today && entry.card.due <= addDays(today, 6),
  ).length;
  if (dueSoon) goals.push(`Clear the ${dueSoon} review card(s) due in the next 7 days.`);
  if (!goals.length) goals.push('Keep the rhythm: 4 listening sessions and 3 speaking missions this week.');
  return goals.slice(0, 3).map((goal, i) => `${i + 1}. ${goal}`);
}

/** Build the Markdown report. Pure: all data is passed in. */
export function buildReport({ state, index = {}, terms = {}, today, apiSnapshot, progressNote = '' }) {
  const snapshot = apiSnapshot ?? progress(state, index, { today });
  const { counts, thresholds, readiness } = snapshot;
  const entries = entriesFor(state, terms, index);
  const atLevel = entries.filter((entry) => entry.level >= state.level);
  const spoken = entries.filter((entry) => num(entry.card, 'usedInSpeech') > 0);
  const solid = atLevel.filter((entry) => num(entry.card, 'reviews') >= 3 && num(entry.card, 'interval') >= 7);
  const ratings = recentRatings(state, today);
  const weekRatings = ratings.filter((rating) => {
    const delta = (Date.parse(`${today}T23:59:59Z`) - rating.time) / DAY_MS;
    return delta >= 0 && delta < 7;
  });
  const tally = (value) => weekRatings.filter((rating) => rating.rating === value).length;
  const weak = [...entries].sort(
    (a, b) => num(b.card, 'lapses') - num(a.card, 'lapses') ||
      num(a.card, 'usedInSpeech') - num(b.card, 'usedInSpeech') ||
      num(b.card, 'reviews') - num(a.card, 'reviews'),
  ).slice(0, 5);
  const done = [...new Set(state.episodesDone)];
  const byLevel = {};
  for (const id of done) {
    const level = index.episodeLevels?.[id] ?? 'unknown';
    byLevel[level] = (byLevel[level] ?? 0) + 1;
  }
  const levelLabel = Object.entries(byLevel)
    .sort(([a], [b]) => String(a).localeCompare(String(b)))
    .map(([level, count]) => `HSK ${level}: ${count}`)
    .join(', ');
  const signalRows = [
    ['A Listening volume', readiness.A, thresholds ? `${counts.episodes}/${thresholds.episodes} episodes at HSK ${state.level}` : 'no next level'],
    ['B Listening comfort', readiness.B, `${counts.hard}/${counts.rated} hard in last 5 rated (${counts.rated} rated)`],
    ['C Speaking', readiness.C, thresholds ? `${counts.spoken}/${thresholds.spoken} spoken at HSK ${state.level}+` : `${counts.spoken} spoken at HSK ${state.level}+`],
    ['D Retention', readiness.D, `${counts.solid}/${counts.reviewed} solid (${percent(counts.solidShare)}); need >=15 reviewed and >=75%`],
  ];
  const passed = signalRows.filter(([, ok]) => ok).length;
  const suggestion = snapshot.suggestion
    ? snapshot.suggestion.kind === 'level-up'
      ? `Level-up suggestion ready: HSK ${snapshot.suggestion.level}.`
      : 'Comfort warning: consider support mode / stepping down one level.'
    : 'No level or support suggestion yet.';

  const lines = [
    `# Weekly progress — ${today}`,
    '',
    `Level: HSK ${state.level} · Progress source: ${progressNote || 'computed from exported state'}.`,
    '',
    '## Episodes',
    `- Done: ${done.length} total (${levelLabel || 'none'}).`,
    `- Rated in the last 7 days: ${weekRatings.length} — easy ${tally('easy')}, ok ${tally('ok')}, hard ${tally('hard')}.`,
    ratings.length
      ? `- Most recent rating: ${ratings[0].id} (${ratings[0].rating}, ${ratings[0].at.slice(0, 10)}).`
      : '- Most recent rating: none logged.',
    '',
    '## Expressions',
    `- Learned (in bank): ${entries.length} · spoken at least once: ${spoken.length} (${entries.length ? percent(spoken.length / entries.length) : '0%'}) · never spoken: ${entries.length - spoken.length}.`,
    `- At HSK ${state.level}+: ${atLevel.length} in bank · ${counts.spoken} spoken · ${counts.reviewed} reviewed >=3 · ${solid.length} solid (interval >=7).`,
    '',
    '## Weakest expressions (most lapses)',
  ];
  if (weak.length && num(weak[0].card, 'lapses') > 0) {
    lines.push('| Expression | Lapses | Reviews | Spoken | Due |', '|---|---:|---:|---:|---|');
    for (const entry of weak) {
      lines.push(
        `| ${display(entry)} | ${num(entry.card, 'lapses')} | ${num(entry.card, 'reviews')} | ${num(entry.card, 'usedInSpeech')} | ${entry.card.due || '—'} |`,
      );
    }
  } else {
    lines.push('No lapses recorded yet. Watch the never-spoken cards listed above.');
  }
  lines.push(
    '',
    `## Level-up signals — HSK ${state.level}${state.level < 7 ? ` → ${state.level + 1}` : ' (top band)'}`,
    '| Signal | Status | Detail |',
    '|---|---|---|',
    ...signalRows.map(([name, ok, detail]) => `| ${name} | ${ok ? 'pass' : 'need work'} | ${detail} |`),
    `- ${passed}/4 signals met${readiness.stretch ? ' — stretch episode eligible (1 in 4)' : ''}. ${suggestion}`,
    '',
    '## 3 goals for next week',
    ...goalsFor({ state, counts, thresholds, entries, atLevel, signals: readiness, today }),
    '',
  );
  return { markdown: lines.join('\n'), snapshot };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log('Usage: node scripts/weekly_report.mjs --state <learner.json> [--progress <progress.json>] [--today YYYY-MM-DD] [--out <file under data/private/reports/>]');
    return;
  }
  const today = args.today ?? localDay();
  const state = await readInput(args.state);
  assertLearnerState(state);
  const api = args.progress ? await readInput(args.progress) : null;
  if (api && (typeof api !== 'object' || Array.isArray(api))) {
    throw new Error('Progress input must be a JSON object');
  }
  const { index, terms } = await loadLibraryIndex();
  const { snapshot, note } = resolveProgressSnapshot(state, api, index, today);
  const { markdown } = buildReport({
    state, index, terms, today, apiSnapshot: snapshot, progressNote: note,
  });
  const out = reportPath(today, args.out);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, markdown, 'utf8');
  console.log(`Wrote ${path.relative(ROOT, out)} (git-ignored)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`weekly_report: ${error.message}`);
    process.exitCode = 1;
  });
}
