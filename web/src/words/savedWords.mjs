// Words Clarine saves by tapping them (contracts §6 `savedWords`). Each entry
// carries its own pinyin, meaning and the sentence it came from, so a card
// still works if the dictionary changes. The review schedule is a normal card
// under `expressions` with the same `word:` id.

export const wordId = (term) => `word:${term}`

/** Save a word, or update which meaning/sentence it keeps. */
export function saveWord(state, word, at = new Date().toISOString()) {
  const { term, pinyin, meaningEn, example, exampleEn } = word
  const entry = { term, pinyin, meaningEn, ...(example ? { example, exampleEn: exampleEn ?? '' } : {}), at }
  return { ...state, savedWords: { ...state.savedWords, [wordId(term)]: entry } }
}

/** Forget a word. A small marker stays so sync or a backup import doesn't bring it back. */
export function removeWord(state, id, at = new Date().toISOString()) {
  const entry = state.savedWords?.[id]
  if (!entry) return state
  const { [id]: _card, ...expressions } = state.expressions
  const { term, pinyin, meaningEn } = entry
  return { ...state, expressions, savedWords: { ...state.savedWords, [id]: { term, pinyin, meaningEn, at, removed: true } } }
}

export function isSaved(state, term) {
  const entry = state.savedWords?.[wordId(term)]
  return !!entry && !entry.removed
}

/** Saved words as expression-shaped cards, newest first. */
export function savedCards(state) {
  return Object.entries(state.savedWords ?? {})
    .filter(([, w]) => !w.removed)
    .sort(([, a], [, b]) => b.at.localeCompare(a.at))
    .map(([id, w]) => ({
      id, term: w.term, pinyin: w.pinyin, meaningEn: w.meaningEn, register: 'neutral',
      example: w.example ?? '', exampleEn: w.exampleEn ?? '',
    }))
}

/**
 * Clarine filled in "GPT" as the sentence on her cards by mistake (2026-12-24) and wants it blank.
 * The entry gets a slightly later time so the cleaned copy also wins over synced or backed-up ones.
 */
export function clearGptSentences(state) {
  const isGpt = (w) => typeof w?.example === 'string' && w.example.trim().toLowerCase() === 'gpt'
  if (!Object.values(state.savedWords ?? {}).some(isGpt)) return state
  const savedWords = Object.fromEntries(Object.entries(state.savedWords).map(([id, w]) => {
    if (!isGpt(w)) return [id, w]
    const { example: _example, exampleEn: _exampleEn, ...rest } = w
    const at = Date.parse(w.at)
    return [id, { ...rest, at: new Date(Number.isNaN(at) ? Date.now() : at + 1).toISOString() }]
  }))
  return { ...state, savedWords }
}

/** Per word the later save or removal wins. */
export function mergeSavedWords(a = {}, b = {}) {
  const out = { ...b }
  for (const [id, w] of Object.entries(a)) if (!out[id] || w.at.localeCompare(out[id].at) >= 0) out[id] = w
  return out
}
