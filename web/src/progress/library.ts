import { EPISODES, EXPRESSION_INDEX } from '../content'
import type { Expression } from '../types'
import { buildIndex } from './model.mjs'
import type { ProgressIndex } from './model.mjs'

// Committed curriculum, bundled at build time so the static site has the same
// level index as /api/progress. No learner data is bundled.
const spokenModules = import.meta.glob('../../../data/curriculum/spoken.json', {
  eager: true,
  import: 'default',
}) as Record<string, Expression[]>

export const SPOKEN = Object.values(spokenModules)[0] ?? []
export const INDEX: ProgressIndex = buildIndex(EPISODES, SPOKEN)

export const TERMS: Record<string, string> = {}
for (const entry of SPOKEN) TERMS[entry.id] = entry.term
for (const [id, entry] of Object.entries(EXPRESSION_INDEX)) if (!TERMS[id]) TERMS[id] = entry.term
