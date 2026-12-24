import { useEffect, useState } from 'react'
import type { Glossary } from './segment.mjs'

// The dictionary is its own chunk, fetched once after the app starts; the
// service worker keeps it, so lookups work offline afterwards.
const files = import.meta.glob('./glossary*.json', { import: 'default' }) as Record<string, () => Promise<Glossary>>
let loading: Promise<Glossary> | null = null
let loaded: Glossary | null = null

export function loadGlossary(): Promise<Glossary> {
  loading ??= files['./glossary.json']().then((g) => (loaded = g)).catch((e) => { loading = null; throw e })
  return loading
}

let loadingFull: Promise<Glossary> | null = null
/** The dictionary plus ~50,000 rarer words, for terms from outside the stories. Only fetched when adding cards. */
export function loadFullGlossary(): Promise<Glossary> {
  loadingFull ??= Promise.all([loadGlossary(), files['./glossary-more.json']()])
    .then(([main, more]) => ({ ...more, ...main }))
    .catch((e) => { loadingFull = null; throw e })
  return loadingFull
}

/** null until it arrives; text stays plain (not tappable) meanwhile. */
export function useGlossary(): Glossary | null {
  const [words, setWords] = useState(loaded)
  useEffect(() => {
    if (words) return
    let alive = true
    loadGlossary().then((g) => { if (alive) setWords(g) }).catch(() => {})
    return () => { alive = false }
  }, [words])
  return words
}
