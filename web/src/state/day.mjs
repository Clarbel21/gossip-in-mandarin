/** Calendar days on the learner's own device ("YYYY-MM-DD", contracts §6).
 * Never use toISOString() for a day: that is UTC, so in Hong Kong the day
 * would change at 8am instead of midnight. */

export function localDay(date = new Date()) {
  const pad = (n, width = 2) => String(n).padStart(width, '0');
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The device's calendar day `count` days after `date`. */
export function localDayAfter(count, date = new Date()) {
  return localDay(new Date(date.getFullYear(), date.getMonth(), date.getDate() + count));
}

export function daysBetween(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

// Versions before 2026-12-24 saved UTC days, so east of UTC a morning session was
// stored as the day before. Up to this day, a two-day gap may really be one day.
const LAST_UTC_DAY = '2026-12-31';

/** The streak still going at `date`: 0 once a day was missed. */
export function liveStreak(streak, date = new Date()) {
  if (!streak.lastDay) return 0;
  const next = nextStreak(streak, date);
  return next.lastDay === streak.lastDay ? streak.current : next.current - 1;
}

/** The streak after studying at `date`. */
export function nextStreak(streak, date = new Date()) {
  const today = localDay(date);
  if (!streak.lastDay) return { current: 1, lastDay: today };
  const gap = daysBetween(streak.lastDay, today);
  // Same day, or the device moved west and its date went back: nothing to count yet.
  if (gap <= 0) return { ...streak };
  const savedInUtc = gap === 2 && streak.lastDay <= LAST_UTC_DAY && date.getTimezoneOffset() < 0;
  return { current: gap === 1 || savedInUtc ? streak.current + 1 : 1, lastDay: today };
}
