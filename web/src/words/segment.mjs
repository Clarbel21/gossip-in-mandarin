// Splits a Chinese line into tappable words with the bundled dictionary
// (web/src/words/glossary.json). Pure functions, no DOM, so test/words.test.js can
// run them in Node. Same cut on every phone: it doesn't rely on Intl.Segmenter.

const HANZI = /[\u4e00-\u9fff]/
const UNKNOWN_CHAR = 18 // cost of a character the dictionary doesn't have
const MAX_WORD = 8

/**
 * Most likely split of `text`: the path with the lowest total cost, where a
 * word's cost is -ln(how common it is). `names` (cast names) always stay whole.
 * @returns {{ text: string, word: boolean, name?: boolean }[]} pieces that join back to `text`
 */
export function segment(text, words, names = []) {
  const n = text.length
  const best = new Array(n + 1).fill(Infinity)
  const from = new Array(n + 1).fill(0)
  best[0] = 0
  const step = (i, j, cost) => {
    if (best[i] + cost < best[j]) { best[j] = best[i] + cost; from[j] = i }
  }
  for (let i = 0; i < n; i++) {
    if (!HANZI.test(text[i])) { step(i, i + 1, 0); continue }
    step(i, i + 1, words[text[i]]?.[0] ?? UNKNOWN_CHAR)
    for (let len = 2; len <= MAX_WORD && i + len <= n; len++) {
      const hit = lookup(words, text.slice(i, i + len))
      if (hit) step(i, i + len, hit[0])
    }
    for (const name of names) if (name && text.startsWith(name, i)) step(i, i + name.length, 0)
  }
  const out = []
  for (let j = n; j > 0; j = from[j]) {
    const t = text.slice(from[j], j)
    const prev = out[0]
    if (!HANZI.test(t)) {
      if (prev && !prev.word && !prev.name) prev.text = t + prev.text
      else out.unshift({ text: t, word: false })
    } else if (names.includes(t)) out.unshift({ text: t, word: false, name: true })
    else out.unshift({ text: t, word: true })
  }
  return out
}

/** Own keys only, so a word can never hit something like `constructor`. */
export function lookup(words, term) {
  return Object.prototype.hasOwnProperty.call(words, term) ? words[term] : undefined
}
