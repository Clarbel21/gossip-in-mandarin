import { lookup, segment } from './segment.mjs'

// Turns what Clarine types or pastes into flashcards: one term per line, with
// an optional meaning after it (打听 = to ask about · 打听 dǎting to ask about ·
// a tab-separated Anki or Excel export), or several terms separated by 、 or ，.

export const MAX_TERM = 40
const HAN = '\\u3400-\\u9fff'
const TONED = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i
const TERM_THEN_TEXT = new RegExp(`^([${HAN}][${HAN}A-Za-z0-9，]*)\\s+(.+)$`)
const ONLY_TERMS = new RegExp(`^[${HAN}]+(?:[\\s、，,;；]+[${HAN}]+)+$`)

const tidy = (s) => s.replace(/<[^>]*>/g, ' ').replace(/^"|"$/g, '').replace(/\s+/g, ' ').trim()

/** Leading toned syllables are pinyin: "dǎ ting to ask" can't be told apart, "dǎting to ask" can. */
function splitPinyin(rest) {
  const parts = rest.split(' ')
  let n = 0
  while (n < parts.length && TONED.test(parts[n])) n++
  return { pinyin: parts.slice(0, n).join(' '), meaningEn: parts.slice(n).join(' ').replace(/^[=:：,，|-]+\s*/, '') }
}

/** @returns {{ term: string, pinyin: string, meaningEn: string }[]} no duplicates, input order */
export function parseCards(text) {
  const out = new Map()
  const add = (term, rest = '') => {
    const t = tidy(term).slice(0, MAX_TERM).trim()
    if (t && !out.has(t)) out.set(t, { term: t, ...splitPinyin(tidy(rest)) })
  }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue // Anki exports start with #separator lines
    if (line.includes('\t')) {
      const [term, ...rest] = line.split('\t')
      add(term, rest.join(' '))
    } else if (ONLY_TERMS.test(line)) line.split(/[\s、，,;；]+/).forEach((t) => add(t))
    else {
      const m = /^(.+?)(?:\s*[=|｜:：]\s*|\s+[-–—]\s+|\s*,\s*)(.+)$/.exec(line) ?? TERM_THEN_TEXT.exec(line)
      if (m) add(m[1], m[2])
      else add(line)
    }
  }
  return [...out.values()]
}

/** What the dictionary knows about a term. Phrases it doesn't have still get pinyin, word by word. */
export function suggest(term, words) {
  const [, ...readings] = lookup(words, term) ?? [0]
  if (readings.length) return readings.map(([pinyin, meaningEn]) => ({ pinyin, meaningEn }))
  const pieces = segment(term, words).map((p) => (p.word ? lookup(words, p.text)?.[1][0] ?? '' : p.text.replace(/[，。！？、\s]+/g, ' ').trim()))
  return [{ pinyin: /[\u4e00-\u9fff]/.test(term) ? pieces.filter(Boolean).join(' ') : '', meaningEn: '' }]
}
