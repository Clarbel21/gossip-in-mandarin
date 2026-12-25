import { daysBetween } from './day.mjs';
import { mergeSavedWords } from '../words/savedWords.mjs';

/** Merge independent snapshots without replaying progress on request retries. */
export function mergeLearner(local, remote) {
  const expressions = {};
  for (const id of [
    ...new Set([...Object.keys(local.expressions), ...Object.keys(remote.expressions)]),
  ].sort()) {
    const left = local.expressions[id];
    const right = remote.expressions[id];
    if (!left || !right) {
      expressions[id] = left ?? right;
      continue;
    }
    const order =
      left.reviews - right.reviews ||
      left.lapses - right.lapses ||
      (left.lastUsed ?? '').localeCompare(right.lastUsed ?? '') ||
      left.due.localeCompare(right.due) ||
      left.interval - right.interval ||
      left.ease - right.ease;
    const lastUsed = [left.lastUsed, right.lastUsed].filter(Boolean).sort().pop();
    expressions[id] = {
      ...(order >= 0 ? left : right),
      firstSeen: [left.firstSeen, right.firstSeen].sort()[0],
      reviews: Math.max(left.reviews, right.reviews),
      lapses: Math.max(left.lapses, right.lapses),
      usedInSpeech: Math.max(left.usedInSpeech, right.usedInSpeech),
      ...(lastUsed ? { lastUsed } : {}),
    };
  }
  const savedWords = mergeSavedWords(local.savedWords, remote.savedWords);
  for (const [id, word] of Object.entries(savedWords)) if (word.removed) delete expressions[id];
  const levelHistory = [
    ...new Map(
      [...(local.levelHistory ?? []), ...(remote.levelHistory ?? [])].map((entry) => [
        `${entry.at}/${entry.level}/${entry.reason}`,
        entry,
      ]),
    ).values(),
  ].sort(
    (a, b) => a.at.localeCompare(b.at) || a.level - b.level || a.reason.localeCompare(b.reason),
  );
  const currentLevel = levelHistory[levelHistory.length - 1]?.level;
  const feedback = { ...remote.episodeFeedback };
  for (const [id, entry] of Object.entries(local.episodeFeedback ?? {})) {
    if (!feedback[id] || entry.at.localeCompare(feedback[id].at) >= 0) feedback[id] = entry;
  }
  const placement =
    (local.placement?.takenAt ?? '') >= (remote.placement?.takenAt ?? '')
      ? local.placement
      : remote.placement;
  const bestStreak = Math.max(local.bestStreak ?? 0, remote.bestStreak ?? 0);
  const avatar =
    (local.avatar?.at ?? '') >= (remote.avatar?.at ?? '') ? local.avatar : remote.avatar;
  return {
    version: 2,
    level: currentLevel ?? Math.max(local.level, remote.level),
    expressions,
    episodesDone: [...new Set([...local.episodesDone, ...remote.episodesDone])].sort(),
    streak: mergeStreak(local.streak, remote.streak),
    ...(Object.keys(feedback).length ? { episodeFeedback: feedback } : {}),
    ...(placement ? { placement } : {}),
    ...(bestStreak ? { bestStreak } : {}),
    ...(avatar ? { avatar } : {}),
    ...(levelHistory.length ? { levelHistory } : {}),
    ...(local.settings || remote.settings ? { settings: local.settings ?? remote.settings } : {}),
    ...(local.levelUpSnoozeUntilEpisodes !== undefined ||
    remote.levelUpSnoozeUntilEpisodes !== undefined
      ? {
          levelUpSnoozeUntilEpisodes:
            local.levelUpSnoozeUntilEpisodes ?? remote.levelUpSnoozeUntilEpisodes,
        }
      : {}),
    ...(local.xp || remote.xp ? { xp: mergeXp(local.xp, remote.xp) } : {}),
    ...(Object.keys(savedWords).length ? { savedWords } : {}),
  };
}

// Keep the streak that ends later. If the other one reaches into it (ten days on the
// laptop, then today on the phone before it synced), they are one longer streak.
function mergeStreak(a, b) {
  const order = a.lastDay.localeCompare(b.lastDay) || a.current - b.current;
  const [late, early] = order >= 0 ? [a, b] : [b, a];
  if (!early.lastDay) return late;
  const gap = daysBetween(early.lastDay, late.lastDay);
  return gap <= late.current ? { ...late, current: Math.max(late.current, early.current + gap) } : late;
}

// Per day keep the larger count (same lessons seen from two devices), total never goes down.
function mergeXp(a, b) {
  if (!a || !b) return a ?? b;
  const byDay = { ...b.byDay };
  for (const [d, n] of Object.entries(a.byDay)) byDay[d] = Math.max(n, byDay[d] ?? 0);
  return {
    total: Math.max(a.total, b.total),
    byDay,
    ...(a.dailyGoal ?? b.dailyGoal ? { dailyGoal: a.dailyGoal ?? b.dailyGoal } : {}),
  };
}
