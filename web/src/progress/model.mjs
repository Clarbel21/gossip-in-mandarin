/** Progress dashboard data + logic (T3.3).
 *
 * Pure functions, no React/DOM. `localProgress` mirrors the rules in
 * docs/levels.md and server/levels/index.mjs so the static site can show the
 * same bars when /api/progress is unavailable. Tests compare both outputs.
 */
const ratings = ['easy', 'ok', 'hard'];
const requirements = { 5: { episodes: 8, spoken: 20 }, 6: { episodes: 10, spoken: 25 } };
export const LEVELS = [5, 6, 7];

const num = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : 0);
const share = (value) => (Number.isFinite(value) ? value : 0);
const pct = (value) => `${Math.round(share(value) * 100)}%`;

/** Same index as server/levels/index.mjs buildLevelIndex. */
export function buildIndex(episodes, spoken = []) {
  const episodeLevels = {};
  const explicitLevels = {};
  const firstSeenLevels = {};
  const curriculum = new Map(spoken.map(({ id, level }) => [id, level]));
  for (const episode of episodes) {
    episodeLevels[episode.id] = episode.level;
    for (const target of episode.targets ?? []) {
      firstSeenLevels[target.id] ??= episode.level;
      if (target.level !== undefined) explicitLevels[target.id] ??= target.level;
    }
  }
  return {
    episodeLevels,
    expressionLevels: {
      ...firstSeenLevels,
      ...Object.fromEntries(curriculum),
      ...explicitLevels,
    },
  };
}

function levelCounts(state, level, index) {
  const episodeLevels = index.episodeLevels ?? {};
  const expressionLevels = index.expressionLevels ?? {};
  const completed = [...new Set(state.episodesDone ?? [])];
  const episodes = completed.filter((id) => episodeLevels[id] === level);
  const recent = episodes
    .map((id) => state.episodeFeedback?.[id])
    .filter((entry) => entry && ratings.includes(entry.rating))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 5);
  const expressions = Object.entries(state.expressions ?? {})
    .filter(([id]) => expressionLevels[id] >= level)
    .map(([, card]) => card);
  const reviewed = expressions.filter((card) => num(card.reviews) >= 3);
  const solid = reviewed.filter((card) => num(card.interval) >= 7).length;
  return {
    episodes: episodes.length,
    rated: recent.length,
    hard: recent.filter(({ rating }) => rating === 'hard').length,
    spoken: expressions.filter((card) => num(card.usedInSpeech) >= 1).length,
    reviewed: reviewed.length,
    solid,
    solidShare: reviewed.length ? solid / reviewed.length : 0,
    threeHardInARow:
      recent.length >= 3 && recent.slice(0, 3).every(({ rating }) => rating === 'hard'),
  };
}

function signals(counts, level) {
  const required = requirements[level];
  if (!required) return { A: false, B: false, C: false, D: false, ready: false, stretch: false };
  const A = counts.episodes >= required.episodes;
  const B = counts.rated > 0 && counts.hard <= 1;
  const C = counts.spoken >= required.spoken;
  const D = counts.reviewed >= 15 && counts.solidShare >= 0.75;
  const passed = [A, B, C, D].filter(Boolean).length;
  return { A, B, C, D, ready: passed === 4, stretch: passed === 3 };
}

/** A local stand-in for POST /api/progress, with the same response shape. */
export function localProgress(state, index = {}, { today, lastSuggestedOn, nextStartNumber } = {}) {
  const level = state.level;
  const counts = levelCounts(state, level, index);
  const readiness = signals(counts, level);
  let suggestion = null;
  if (counts.threeHardInARow) {
    if (level > 5 || !state.settings?.supportMode) {
      suggestion = {
        kind: level === 5 ? 'support' : 'ease-off',
        level: Math.max(5, level - 1),
        supportMode: true,
        reason: 'last-three-rated-hard',
      };
    }
  } else if (
    readiness.ready &&
    !state.levelUpSnoozeUntilEpisodes &&
    (!lastSuggestedOn || today !== lastSuggestedOn)
  ) {
    suggestion = { kind: 'level-up', level: level + 1, reason: 'all-four-signals', spoken: counts.spoken };
  }
  let stretchEpisodeId = null;
  if (readiness.stretch && nextStartNumber > 0 && nextStartNumber % 4 === 0) {
    const done = new Set(state.episodesDone ?? []);
    stretchEpisodeId =
      Object.keys(index.episodeLevels ?? {}).find(
        (id) => index.episodeLevels[id] === level + 1 && !done.has(id),
      ) ?? null;
  }
  return {
    level,
    readiness,
    counts,
    thresholds: requirements[level]
      ? { ...requirements[level], ratedWindow: 5, maxHard: 1, reviewed: 15, solidShare: 0.75 }
      : null,
    suggestion,
    stretchEpisodeId,
  };
}

/** Turn a progress response + learner state into the dashboard's view model. */
export function buildDashboard({ learner, progress, index = {}, terms = {}, episodes = [], today }) {
  const level = progress.level ?? learner.level;
  const { counts, thresholds, readiness } = progress;
  const cards = Object.entries(learner.expressions ?? {});
  const levelOf = (id) => index.expressionLevels?.[id];
  const byLevel = LEVELS.map((l) => {
    const ids = cards.filter(([id]) => levelOf(id) === l);
    const available = Object.values(index.expressionLevels ?? {}).filter((v) => v === l).length;
    return {
      level: l,
      known: ids.length,
      spoken: ids.filter(([, card]) => num(card.usedInSpeech) >= 1).length,
      solid: ids.filter(([, card]) => num(card.reviews) >= 3 && num(card.interval) >= 7).length,
      available,
    };
  });

  const used = cards.filter(([, card]) => num(card.usedInSpeech) >= 1);
  const recent = [...used]
    .sort((a, b) => String(b[1].lastUsed ?? '').localeCompare(String(a[1].lastUsed ?? '')))
    .slice(0, 5)
    .map(([id, card]) => ({
      id,
      term: terms[id] ?? id,
      level: levelOf(id) ?? null,
      uses: num(card.usedInSpeech),
    }));

  const due = cards.filter(([, card]) => typeof card.due === 'string' && card.due <= today).length;
  const episodesById = new Map(episodes.map((episode) => [episode.id, episode]));
  const done = [...new Set(learner.episodesDone ?? [])];
  const atLevel = done.filter((id) => index.episodeLevels?.[id] === level);

  const passed = [readiness.A, readiness.B, readiness.C, readiness.D].filter(Boolean).length;
  const steps = LEVELS.map((l) => ({
    level: l,
    signals: l < level ? 4 : l === level ? passed : 0,
    target: 4,
  }));
  const completed = Math.min(8, (level - 5) * 4 + passed);

  const detail = (key) => {
    const t = thresholds;
    switch (key) {
      case 'A': return `${counts.episodes}/${t?.episodes ?? counts.episodes} HSK ${level} episodes`;
      case 'B': return `${counts.hard}/${counts.rated} hard in the last ${t?.ratedWindow ?? 5} rated`;
      case 'C': return `${counts.spoken}/${t?.spoken ?? counts.spoken} spoken at HSK ${level}+`;
      default: return `${counts.solid}/${counts.reviewed} solid (${pct(counts.solidShare)}), >=15 reviewed`;
    }
  };
  const signalRows = [
    { key: 'A', label: 'Listening volume', passed: Boolean(readiness.A), detail: detail('A') },
    { key: 'B', label: 'Listening comfort', passed: Boolean(readiness.B), detail: detail('B') },
    { key: 'C', label: 'Speaking', passed: Boolean(readiness.C), detail: detail('C') },
    { key: 'D', label: 'Retention', passed: Boolean(readiness.D), detail: detail('D') },
  ];

  return {
    level,
    source: null, // filled by the hook: 'api' | 'local'
    streak: { ...(learner.streak ?? { current: 0, lastDay: '' }), activeToday: learner.streak?.lastDay === today },
    episodes: { total: done.length, atLevel, withTitles: atLevel.map((id) => ({ id, title: episodesById.get(id)?.title ?? '' })) },
    byLevel,
    speechUse: { used: used.length, never: cards.length - used.length, total: cards.length, recent },
    pathTo7: { level, percent: Math.round((completed / 8) * 100), next: level < 7 ? level + 1 : null, steps },
    signals: signalRows,
    readiness: { ...readiness, passed },
    suggestion: progress.suggestion ?? null,
    due,
    day: today,
  };
}

export const _internal = { levelCounts, signals, pct };
