/** Medals on 我的. Worked out from the learner state, so nothing extra is stored. */

const series = (id) => id.replace(/-\d{3}$/, '')

// tiers: what it takes for each step of the medal. The first one earns it.
const MEDALS = [
  { id: 'episodes', title: '头号吃瓜人', tiers: [1, 10, 50], goal: (n) => `听完 ${n} 期`,
    value: (s) => new Set(s.episodesDone).size },
  { id: 'speaking', title: '敢开口', tiers: [5, 20, 100], goal: (n) => `说 ${n} 次`,
    value: (s) => Object.values(s.expressions).reduce((n, c) => n + c.usedInSpeech, 0) },
  { id: 'collector', title: '金句收藏家', tiers: [10, 100, 500], goal: (n) => `收 ${n} 个`,
    value: (s) => Object.keys(s.expressions).filter((id) => id.startsWith('expr:')).length },
  { id: 'streak', title: '天天报到', tiers: [3, 7, 30], goal: (n) => `连续 ${n} 天`,
    value: (s) => Math.max(s.streak.current, s.bestStreak ?? 0) },
  { id: 'shows', title: '串门达人', tiers: [3, 5, 8], goal: (n) => `听过 ${n} 部剧`,
    value: (s) => new Set(s.episodesDone.map(series)).size },
  // Two steps up from HSK 5, so it shows as 0 / 2.
  { id: 'graduate', title: '毕业大戏', tiers: [2], goal: () => '升到 HSK 7',
    value: (s) => Math.max(0, s.level - 5) },
]

/** tier 0 = not earned yet; target = the next step, null when there is none left. */
export function medals(state) {
  return MEDALS.map(({ id, title, tiers, goal, value }) => {
    const have = value(state)
    const tier = tiers.filter((n) => have >= n).length
    const target = tiers[tier] ?? null
    return { id, title, tier, value: have, target,
      note: target === null ? '满级了' : tier ? `${goal(target)}升级` : goal(target) }
  })
}
