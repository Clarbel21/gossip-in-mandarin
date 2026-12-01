export const LEVELS = Object.freeze([5, 6, 7]);
export const RATINGS = Object.freeze(['easy', 'ok', 'hard']);
const requirements = {
  5: { episodes: 8, spoken: 20 },
  6: { episodes: 10, spoken: 25 },
};

export function placementResult(clips) {
  let suggested = 5;
  let supportMode = false;
  for (const level of LEVELS) {
    const clip = clips.find((entry) => entry.level === level);
    if (!clip) break;
    if (clip.correct !== 2 || clip.rating === 'hard') {
      supportMode = level === 5;
      break;
    }
    suggested = level;
  }
  return { suggested, supportMode };
}

// Build indexes from content, outside the scoring functions. A target's own
// level takes priority, then the curriculum, then the first episode's level.
export function buildLevelIndex(episodes, spoken = []) {
  const episodeLevels = {};
  const explicitLevels = {};
  const firstSeenLevels = {};
  const curriculum = new Map(spoken.map(({ id, level }) => [id, level]));
  for (const episode of episodes) {
    episodeLevels[episode.id] = episode.level;
    for (const target of episode.targets) {
      firstSeenLevels[target.id] ??= episode.level;
      if (target.level !== undefined) explicitLevels[target.id] ??= target.level;
    }
  }
  const expressionLevels = {
    ...firstSeenLevels,
    ...Object.fromEntries(curriculum),
    ...explicitLevels,
  };
  return { episodeLevels, expressionLevels };
}

function levelCounts(state, level, { episodeLevels = {}, expressionLevels = {} }) {
  const completed = [...new Set(state.episodesDone ?? [])];
  const episodes = completed.filter((id) => episodeLevels[id] === level);
  const recent = episodes
    .map((id) => state.episodeFeedback?.[id])
    .filter((feedback) => feedback && RATINGS.includes(feedback.rating))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 5);
  const expressions = Object.entries(state.expressions ?? {})
    .filter(([id]) => expressionLevels[id] >= level)
    .map(([, card]) => card);
  const reviewed = expressions.filter((card) => card.reviews >= 3);
  const solid = reviewed.filter((card) => card.interval >= 7).length;
  return {
    episodes: episodes.length,
    rated: recent.length,
    hard: recent.filter(({ rating }) => rating === 'hard').length,
    spoken: expressions.filter((card) => card.usedInSpeech >= 1).length,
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
  const total = [A, B, C, D].filter(Boolean).length;
  return { A, B, C, D, ready: total === 4, stretch: total === 3 };
}

export function readiness(state, level, index = {}) {
  return signals(levelCounts(state, level, index), level);
}

export function progress(state, index = {}, { today, lastSuggestedOn, nextStartNumber } = {}) {
  const level = state.level;
  const counts = levelCounts(state, level, index);
  const result = signals(counts, level);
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
    result.ready &&
    !state.levelUpSnoozeUntilEpisodes &&
    (!lastSuggestedOn || today !== lastSuggestedOn)
  ) {
    suggestion = {
      kind: 'level-up',
      level: level + 1,
      reason: 'all-four-signals',
      spoken: counts.spoken,
    };
  }
  let stretchEpisodeId = null;
  if (result.stretch && nextStartNumber > 0 && nextStartNumber % 4 === 0) {
    const completed = new Set(state.episodesDone ?? []);
    stretchEpisodeId =
      Object.keys(index.episodeLevels ?? {}).find(
        (id) => index.episodeLevels[id] === level + 1 && !completed.has(id),
      ) ?? null;
  }
  return {
    level,
    readiness: result,
    counts,
    thresholds: requirements[level]
      ? { ...requirements[level], ratedWindow: 5, maxHard: 1, reviewed: 15, solidShare: 0.75 }
      : null,
    suggestion,
    stretchEpisodeId,
  };
}

export function confirmLevel(state, level, at, reason = 'manual') {
  if (!LEVELS.includes(level)) throw new RangeError('Level must be 5, 6 or 7');
  if (!['manual', 'placement', 'promotion', 'stepdown'].includes(reason)) {
    throw new RangeError('Invalid level change reason');
  }
  return {
    ...state,
    level,
    levelHistory: [...(state.levelHistory ?? []), { level, at, reason }],
    levelUpSnoozeUntilEpisodes: 0,
  };
}

export function snoozeLevelUp(state) {
  return { ...state, levelUpSnoozeUntilEpisodes: 3 };
}

export function recordEpisodeFeedback(state, episodeId, rating, at) {
  if (!RATINGS.includes(rating)) throw new RangeError('Invalid listening rating');
  return {
    ...state,
    episodeFeedback: { ...state.episodeFeedback, [episodeId]: { rating, at } },
  };
}

// Call when an episode completes, with the state from before that completion.
export function advanceLevelUpSnooze(state, episodeId) {
  if (state.episodesDone.includes(episodeId) || !state.levelUpSnoozeUntilEpisodes) return state;
  return { ...state, levelUpSnoozeUntilEpisodes: state.levelUpSnoozeUntilEpisodes - 1 };
}
