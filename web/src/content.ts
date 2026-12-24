import { EpisodeV2, Expression, SeriesBible } from './types'

// Real committed content (content/series + content/episodes), loaded at build
// time via Vite's glob. No mocks: when T1.3 generates the library, new JSON
// files appear here automatically.
const seriesModules = import.meta.glob('../../content/series/*.json', { eager: true, import: 'default' }) as Record<string, SeriesBible>
const episodeModules = import.meta.glob('../../content/episodes/**/*.json', { eager: true, import: 'default' }) as Record<string, EpisodeV2>

export const SERIES: SeriesBible[] = Object.values(seriesModules).sort((a, b) => a.id.localeCompare(b.id))

export const EPISODES: EpisodeV2[] = Object.values(episodeModules)
  .filter((e) => e && e.id && Array.isArray(e.lines))
  .sort((a, b) => (a.seriesId === b.seriesId ? a.episode - b.episode : a.seriesId.localeCompare(b.seriesId)))

export function episodeById(id: string): EpisodeV2 | undefined {
  return EPISODES.find((e) => e.id === id)
}

export function seriesById(id: string): SeriesBible | undefined {
  return SERIES.find((s) => s.id === id)
}

/** Everyone's names, so tapping a line never splits a person into dictionary words. */
export const CAST_NAMES: string[] = [...new Set(SERIES.flatMap((s) => s.cast.map((c) => c.name)))]

/** Every expression in the library, by id (targets ∪ nothing else needed). */
export const EXPRESSION_INDEX: Record<string, Expression & { episodeId: string }> = (() => {
  const out: Record<string, Expression & { episodeId: string }> = {}
  for (const ep of EPISODES) {
    for (const t of ep.targets) if (!out[t.id]) out[t.id] = { ...t, episodeId: ep.id }
  }
  return out
})()

// HSK word drills (contracts §9): HSK words the stories don't use, each with
// an original example sentence. Ids are `hsk:<word>` (and `gram:<grammarId>` for
// HSK 7–9 grammar), kept apart from `expr:` ids.
export type DrillWord = Expression & { level: number; grammarId?: string }
const drillModules = import.meta.glob('../../content/drills/hsk-words.json', { eager: true, import: 'default' }) as Record<string, { words: DrillWord[] }>
export const DRILL_WORDS: DrillWord[] = Object.values(drillModules).flatMap((d) => d.words ?? [])
export const DRILL_INDEX: Record<string, Expression> = Object.fromEntries(DRILL_WORDS.map((w) => [w.id, w]))

// HSK 7–9 drills are big (~5,000 items), so they load in their own chunk after
// the first screen instead of sitting in the main bundle.
export async function loadAdvancedDrills(): Promise<{ words: DrillWord[]; grammar: DrillWord[] }> {
  const [w, g] = await Promise.all([
    import('../../content/drills/hsk79-words.json'),
    import('../../content/drills/hsk79-grammar.json'),
  ])
  return { words: (w.default as { words: DrillWord[] }).words, grammar: (g.default as { points: DrillWord[] }).points }
}
