import { EpisodeRating, ExpressionCard, GIM_KEY, LearnerState } from '../types'
import { daysBetween, localDay, localDayAfter, nextStreak } from './day.mjs'
import { clearGptSentences } from '../words/savedWords.mjs'

// Learner state per contracts §6 (localStorage gim:v2). T1.5's server/srs
// becomes the shared scheduler; this keeps the same card shape so the swap
// is mechanical. Every read/write is guarded: unreadable state starts fresh.

export function defaultState(): LearnerState {
  return { version: 2, level: 5, expressions: {}, episodesDone: [], streak: { current: 0, lastDay: '' } }
}

export function loadState(): LearnerState {
  try {
    const raw = localStorage.getItem(GIM_KEY)
    if (!raw) return defaultState()
    const parsed = JSON.parse(raw) as LearnerState
    if (!parsed || typeof parsed !== 'object') return defaultState()
    return clearGptSentences({ ...defaultState(), ...parsed, version: 2 })
  } catch {
    return defaultState()
  }
}

export function saveState(s: LearnerState): void {
  try { localStorage.setItem(GIM_KEY, JSON.stringify(s)) } catch { /* private mode: session-only */ }
}

/** Today counts as a study day. */
function studied(s: LearnerState): Pick<LearnerState, 'streak' | 'bestStreak'> {
  const streak = nextStreak(s.streak)
  return { streak, bestStreak: Math.max(s.bestStreak ?? 0, s.streak.current, streak.current) }
}

export function completeEpisode(s: LearnerState, episodeId: string): LearnerState {
  return {
    ...s,
    ...studied(s),
    episodesDone: s.episodesDone.includes(episodeId) ? s.episodesDone : [...s.episodesDone, episodeId],
  }
}

export function addExpressions(s: LearnerState, ids: string[]): LearnerState {
  const expressions = { ...s.expressions }
  const now = new Date().toISOString()
  for (const id of ids) {
    if (!expressions[id]) {
      const card: ExpressionCard = { firstSeen: now, due: localDay(), interval: 0, ease: 2.5, reviews: 0, lapses: 0, usedInSpeech: 0 }
      expressions[id] = card
    }
  }
  return { ...s, expressions }
}

/** SM-2-style grade per contracts §6: due is a local YYYY-MM-DD. */
export function gradeExpression(s: LearnerState, id: string, grade: 0 | 1 | 2 | 3): LearnerState {
  const card = s.expressions[id]
  if (!card) return s
  let { interval, ease } = card
  let lapses = card.lapses
  if (grade === 0) {
    interval = 0
    ease = Math.max(1.3, ease - 0.2)
    lapses += 1
  } else {
    ease = Math.min(2.8, ease + (grade === 3 ? 0.15 : grade === 2 ? 0 : -0.15))
    interval = interval === 0 ? (grade === 3 ? 3 : 1)
      : grade === 1 ? Math.max(1, Math.round(interval * 1.2))
      : Math.max(1, Math.round(interval * ease))
  }
  return { ...s, expressions: { ...s.expressions, [id]: { ...card, interval, ease, lapses, due: localDayAfter(interval), reviews: card.reviews + 1 } } }
}

/** A spoken/typed use of the expression (T2.2 does real detection server-side). */
export function markUsedInSpeech(s: LearnerState, id: string): LearnerState {
  const card = s.expressions[id]
  if (!card) return s
  return { ...s, expressions: { ...s.expressions, [id]: { ...card, usedInSpeech: card.usedInSpeech + 1, lastUsed: new Date().toISOString() } } }
}

export function dueToday(s: LearnerState): string[] {
  const t = localDay()
  return Object.keys(s.expressions).filter((id) => s.expressions[id].due <= t)
}

export function rateEpisode(s: LearnerState, id: string, rating: EpisodeRating): LearnerState {
  return { ...s, episodeFeedback: { ...s.episodeFeedback, [id]: { rating, at: new Date().toISOString() } } }
}

/** The app only suggests; this runs when the learner taps 升到 (docs/levels.md §2). */
export function levelUp(s: LearnerState): LearnerState {
  if (s.level >= 7) return s
  const level = s.level + 1
  return { ...s, level, levelHistory: [...(s.levelHistory ?? []), { level, at: new Date().toISOString(), reason: 'promotion' }] }
}

// ---- XP (lessons) ----
export const DEFAULT_DAILY_GOAL = 30

export function xpToday(s: LearnerState): number {
  return s.xp?.byDay[localDay()] ?? 0
}

export function dailyGoal(s: LearnerState): number {
  return s.xp?.dailyGoal ?? DEFAULT_DAILY_GOAL
}

/** Add lesson XP for today. A lesson also counts as a study day for the streak. */
export function addXp(s: LearnerState, n: number): LearnerState {
  const t = localDay()
  const byDay = { ...(s.xp?.byDay ?? {}) }
  byDay[t] = (byDay[t] ?? 0) + n
  for (const d of Object.keys(byDay)) if (daysBetween(d, t) > 60) delete byDay[d]
  return { ...s, ...studied(s), xp: { ...s.xp, total: (s.xp?.total ?? 0) + n, byDay } }
}
