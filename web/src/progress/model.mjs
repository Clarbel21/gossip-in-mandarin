import { buildLevelIndex, progress } from '../../../server/levels/index.mjs'

export function createProgressModel(episodes, curriculum) {
  const index = buildLevelIndex(episodes, curriculum)

  return (learner, today) => {
    const byLevel = new Map()
    let spoken = 0
    let uses = 0

    for (const [id, card] of Object.entries(learner.expressions)) {
      const level = Object.hasOwn(index.expressionLevels, id) ? index.expressionLevels[id] : null
      const row = byLevel.get(level) ?? { level, saved: 0, solid: 0, spoken: 0 }
      row.saved++
      if (card.reviews >= 3 && card.interval >= 7) row.solid++
      if (card.usedInSpeech > 0) {
        row.spoken++
        spoken++
        uses += card.usedInSpeech
      }
      byLevel.set(level, row)
    }

    const yesterday = new Date(Date.parse(today) - 86_400_000).toISOString().slice(0, 10)
    const streak = [today, yesterday].includes(learner.streak.lastDay) ? learner.streak.current : 0
    return {
      byLevel: [...byLevel.values()].sort((a, b) => (a.level ?? Infinity) - (b.level ?? Infinity)),
      spoken,
      uses,
      streak,
      report: progress(learner, index, { today }),
    }
  }
}

export async function fetchProgress(learner, today, signal, request = fetch) {
  // Send only what the progress route scores. Placement can contain a transcript.
  const { version, level, episodesDone, expressions, episodeFeedback, levelUpSnoozeUntilEpisodes, settings } = learner
  const state = {
    version,
    level,
    episodesDone,
    expressions: Object.fromEntries(Object.entries(expressions).map(([id, card]) => [
      id, { interval: card.interval, reviews: card.reviews, usedInSpeech: card.usedInSpeech },
    ])),
    episodeFeedback,
    levelUpSnoozeUntilEpisodes,
    settings: settings && { supportMode: settings.supportMode },
  }
  try {
    const response = await request('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state, today }),
      signal,
    })
    if (!response.ok) return null
    const report = await response.json()
    return report?.level === level && report.readiness && report.counts &&
      (report.thresholds || (level === 7 && report.thresholds === null))
      ? report
      : null
  } catch {
    return null
  }
}

export function pathToHsk7({ level, readiness }) {
  if (level >= 7) return { completed: 8, met: 4 }
  const met = [readiness.A, readiness.B, readiness.C, readiness.D].filter(Boolean).length
  return { completed: (level === 6 ? 4 : 0) + met, met }
}
