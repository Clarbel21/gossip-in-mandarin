const MIN_EASE = 1.3;
const MAX_EASE = 2.8;
const DAY_MS = 86_400_000;
const EASE_CHANGE = { again: -0.2, hard: -0.15, good: 0, easy: 0.15 };

function dayTimestamp(day) {
  const timestamp = Date.parse(`${day}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !== day
  ) {
    throw new RangeError('Expected a calendar day in YYYY-MM-DD format');
  }
  return timestamp;
}

function addDays(day, interval) {
  return new Date(day + interval * DAY_MS).toISOString().slice(0, 10);
}

export function schedule(card, grade, today) {
  if (!Object.hasOwn(EASE_CHANGE, grade)) throw new RangeError('Unknown review grade');
  const day = dayTimestamp(today);
  const ease = Math.min(MAX_EASE, Math.max(MIN_EASE, card.ease + EASE_CHANGE[grade]));
  let interval = 0;
  if (grade !== 'again') {
    interval =
      card.interval === 0
        ? grade === 'easy'
          ? 3
          : 1
        : Math.max(1, Math.round(card.interval * (grade === 'hard' ? 1.2 : ease)));
  }
  return {
    ...card,
    interval,
    ease,
    reviews: card.reviews + 1,
    lapses: card.lapses + (grade === 'again' ? 1 : 0),
    due: addDays(day, interval),
  };
}

export function dueToday(state, today) {
  dayTimestamp(today);
  return Object.keys(state.expressions).filter((id) => state.expressions[id].due <= today);
}

// Apply the bonus when another use is detected. A review alone never repeats it.
export function recordSpeechUse(card, today, usedAt) {
  const day = Math.max(dayTimestamp(today), dayTimestamp(card.due));
  return {
    ...card,
    usedInSpeech: card.usedInSpeech + 1,
    lastUsed: usedAt,
    interval: card.interval + 1,
    due: addDays(day, 1),
  };
}
