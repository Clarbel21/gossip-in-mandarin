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
  const streakOrder =
    local.streak.lastDay.localeCompare(remote.streak.lastDay) ||
    local.streak.current - remote.streak.current;
  return {
    version: 2,
    level: Math.max(local.level, remote.level),
    expressions,
    episodesDone: [...new Set([...local.episodesDone, ...remote.episodesDone])].sort(),
    streak: streakOrder >= 0 ? local.streak : remote.streak,
  };
}
