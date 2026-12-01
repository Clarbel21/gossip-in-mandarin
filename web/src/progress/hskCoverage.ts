import type { EpisodeV2 } from '../types'
import hsk56 from './hsk56.json'
import grammarList from '../../../data/curriculum/grammar.json'

export interface CoverageRow {
  level: 5 | 6
  heard: number
  words: number
  grammarHeard: number
  grammar: number
  inLibrary: number
}

const GRAMMAR = grammarList as { id: string; level: number }[]
const WORDS = hsk56 as Record<'5' | '6', string[]>

/** HSK 5/6 words and grammar points in the episodes Clarine has finished, vs. the whole list. */
export function hskCoverage(episodes: EpisodeV2[], doneIds: string[]): CoverageRow[] {
  const done = new Set(doneIds)
  const text = (list: EpisodeV2[]) =>
    list.map((ep) => [...ep.lines.map((l) => l.text), ...ep.targets.map((t) => t.term)].join('\n')).join('\n')
  const heardText = text(episodes.filter((ep) => done.has(ep.id)))
  const libraryText = text(episodes)
  const heardGrammar = new Set(episodes.filter((ep) => done.has(ep.id)).flatMap((ep) => ep.focus?.grammar ?? []))
  return ([5, 6] as const).map((level) => {
    const words = WORDS[level]
    const points = GRAMMAR.filter((g) => g.level === level)
    return {
      level,
      heard: words.filter((w) => heardText.includes(w)).length,
      words: words.length,
      inLibrary: words.filter((w) => libraryText.includes(w)).length,
      grammarHeard: points.filter((g) => heardGrammar.has(g.id)).length,
      grammar: points.length,
    }
  })
}
