// Lesson builder: turns one episode into a short Duolingo-style lesson of
// bite-size exercises (pick the meaning, fill the blank, listen, build the
// sentence, say it). Pure functions, no DOM, so test/lesson.test.js can run
// them in Node. Types live in build.d.mts.

const MAX_TERM_ITEMS = 6

/** Small seeded PRNG so a test (or a replay) gets the same lesson. */
export function rng(seed = Date.now()) {
  let s = (typeof seed === 'string' ? [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) : seed) >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle(arr, rand) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function pickDistinct(candidates, n, exclude, rand) {
  const seen = new Set([exclude])
  const out = []
  for (const c of shuffle(candidates, rand)) {
    if (!c || seen.has(c)) continue
    seen.add(c)
    out.push(c)
    if (out.length >= n) break
  }
  return out
}

/** Options = answer + up to 3 distractors, shuffled. Returns { options, answer }. */
function choice(correct, candidates, rand, n = 3) {
  const options = shuffle([correct, ...pickDistinct(candidates, n, correct, rand)], rand)
  return { options, answer: options.indexOf(correct) }
}

const PUNCT = /^[\s，。！？、；：,.!?;:…“”"'‘’（）()《》—\-~～]+$/

/**
 * Split a Chinese sentence into word tiles (punctuation dropped). Words in
 * `keep` (cast names, the episode's expressions) always stay one tile.
 */
export function tiles(text, maxTiles = 7, keep = []) {
  const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('zh', { granularity: 'word' }) : null
  const keepSorted = [...keep].filter(Boolean).sort((a, b) => b.length - a.length)
  // One clause at a time, so tiles never glue across a comma.
  const toks = []
  text.split(/[，。！？、；：,.!?;:…“”"'‘’（）()《》—~～\s]+/).filter(Boolean).forEach((clause, c) => {
    const words = seg
      ? [...seg.segment(clause)].map((x) => x.segment).filter((w) => w.trim() && !PUNCT.test(w))
      : clause.match(/.{1,2}/g) ?? []
    // Glue segments back together where they split a kept word (小 + 周 → 小周).
    for (let i = 0; i < words.length; i++) {
      const rest = words.slice(i).join('')
      const k = keepSorted.find((w) => rest.startsWith(w) && words[i].length < w.length)
      if (!k) continue
      let j = i, len = 0
      while (j < words.length && len < k.length) len += words[j++].length
      if (len === k.length) words.splice(i, j - i, k)
    }
    for (const w of words) toks.push({ w, c })
  })
  // Merge the shortest neighbours (same clause first) until the tile count fits.
  while (toks.length > maxTiles) {
    let best = 0, bestCost = Infinity
    for (let i = 0; i < toks.length - 1; i++) {
      const cost = toks[i].w.length + toks[i + 1].w.length + (toks[i].c !== toks[i + 1].c ? 100 : 0)
      if (cost < bestCost) { best = i; bestCost = cost }
    }
    toks.splice(best, 2, { w: toks[best].w + toks[best + 1].w, c: toks[best].c })
  }
  return toks.map((t) => t.w)
}

const stripPunct = (s) => s.replace(/[\s，。！？、；：,.!?;:…“”"'‘’（）()《》—~～]/g, '')

/**
 * Build the lesson for an episode.
 * @param ep      Episode v2
 * @param pool    other expressions (for distractors when the episode has few targets)
 * @param seed    number|string for the PRNG
 */
export function buildLesson(ep, pool = [], seed) {
  const rand = rng(seed ?? ep.id + Date.now())
  const targets = ep.targets.slice(0, MAX_TERM_ITEMS)
  const allTerms = [...ep.targets, ...pool].map((t) => t.term)
  const allMeanings = [...ep.targets, ...pool].map((t) => t.meaningEn)
  const lineEns = ep.lines.map((l) => l.en)
  const items = []
  // Whoever says the expression in the story asks about it.
  const saysIt = (t) => ep.lines.find((l) => l.targets?.includes(t.id) || l.text.includes(t.term))?.speaker

  // 1. Recognise each new expression: alternate "Chinese → meaning" and "meaning → Chinese".
  targets.forEach((t, i) => {
    if (i % 2 === 0) {
      items.push({ kind: 'meaning', exprId: t.id, speaker: saysIt(t), prompt: t.term, pinyin: t.pinyin, speakText: t.term, ...choice(t.meaningEn, allMeanings, rand) })
    } else {
      items.push({ kind: 'term', exprId: t.id, speaker: saysIt(t), prompt: t.meaningEn, ...choice(t.term, allTerms, rand) })
    }
  })

  // 2. Fill the blank in a real line from the episode (or the expression's example).
  const clozeFor = shuffle(targets, rand).slice(0, 3)
  for (const t of clozeFor) {
    const line = ep.lines.find((l) => l.text.includes(t.term))
    const text = line ? line.text : t.example
    const en = line ? line.en : t.exampleEn
    if (!text.includes(t.term)) continue
    const at = text.indexOf(t.term)
    items.push({
      kind: 'cloze', exprId: t.id, before: text.slice(0, at), after: text.slice(at + t.term.length), en,
      speaker: line?.speaker, speakText: text, ...choice(t.term, allTerms, rand),
    })
  }

  // 3. Listen: hear a line, pick what was said.
  const listenable = ep.lines.filter((l) => stripPunct(l.text).length >= 6 && stripPunct(l.text).length <= 26)
  const heard = listenable.length ? listenable[Math.floor(rand() * listenable.length)] : null
  if (heard && listenable.length >= 3) {
    items.push({ kind: 'listen', speaker: heard.speaker, speakText: heard.text, en: heard.en, ...choice(heard.text, listenable.map((l) => l.text), rand, 2) })
  }

  // 4. What does this line mean? (whole-sentence comprehension)
  const withTarget = ep.lines.filter((l) => l.targets?.length && l !== heard)
  const meaningLine = withTarget.length ? withTarget[Math.floor(rand() * withTarget.length)] : null
  if (meaningLine) {
    items.push({ kind: 'line', speaker: meaningLine.speaker, prompt: meaningLine.text, speakText: meaningLine.text, ...choice(meaningLine.en, lineEns, rand) })
  }

  // 5. Build the sentence from word tiles (short lines only, so it stays a 20-second task).
  const orderable = shuffle(ep.lines.filter((l) => {
    const n = stripPunct(l.text).length
    return n >= 6 && n <= 16 && l !== heard
  }), rand).sort((a, b) => (b.targets?.length ? 1 : 0) - (a.targets?.length ? 1 : 0))
  for (const l of orderable) {
    const answer = tiles(l.text, 7, [...ep.cast.map((c) => c.name), ...ep.targets.map((t) => t.term)])
    if (answer.length < 3) continue
    let shuffled = shuffle(answer, rand)
    if (shuffled.join('') === answer.join('')) shuffled = [...answer].reverse()
    items.push({ kind: 'order', en: l.en, speaker: l.speaker, speakText: l.text, answer, tiles: shuffled })
    break
  }

  // 6. Say it: read a natural sentence with a new expression out loud.
  const sayT = targets.find((t) => stripPunct(t.example).length <= 24) ?? targets[0]
  if (sayT) items.push({ kind: 'speak', exprId: sayT.id, speaker: saysIt(sayT), term: sayT.term, text: sayT.example, en: sayT.exampleEn, speakText: sayT.example })

  // Keep recognition first (it teaches), mix the rest, end on speaking.
  const head = items.filter((x) => x.kind === 'meaning' || x.kind === 'term')
  const speak = items.filter((x) => x.kind === 'speak')
  const middle = shuffle(items.filter((x) => !head.includes(x) && !speak.includes(x)), rand)
  return [...head, ...middle, ...speak].map((x, i) => ({ ...x, key: `${ep.id}#${i}` }))
}

/**
 * HSK word drill: learn a few new words. First recognise each one (word → meaning,
 * with pinyin and audio), then use it: fill it into its example sentence, or pick
 * the Chinese for the meaning when the example can't be blanked.
 */
export function buildDrill(words, pool = [], seed) {
  const rand = rng(seed ?? Date.now())
  const all = [...words, ...pool]
  const allTerms = all.map((t) => t.term)
  const allMeanings = all.map((t) => t.meaningEn)
  const learn = words.map((t) => ({ kind: 'meaning', exprId: t.id, prompt: t.term, pinyin: t.pinyin, speakText: t.term, ...choice(t.meaningEn, allMeanings, rand) }))
  const use = shuffle(words, rand).map((t) => {
    if (t.example && t.example.includes(t.term)) {
      const at = t.example.indexOf(t.term)
      return {
        kind: 'cloze', exprId: t.id, before: t.example.slice(0, at), after: t.example.slice(at + t.term.length),
        en: t.exampleEn, speakText: t.example, ...choice(t.term, allTerms, rand),
      }
    }
    return { kind: 'term', exprId: t.id, prompt: t.meaningEn, speakText: t.term, ...choice(t.term, allTerms, rand) }
  })
  return [...learn, ...use].map((x, i) => ({ ...x, key: `drill#${i}` }))
}

/** Is a typed/heard answer to an `order` or `speak` item right? Punctuation and spaces don't count. */
export function sameText(a, b) {
  return stripPunct(a) === stripPunct(b)
}

/**
 * The expression as this sentence writes it. Many can be split: 放鸽子 → 放我鸽子, 摸底 → 摸了一下底.
 * Returns the shortest stretch with all its characters in order, at most 5 extra and within one clause,
 * or null when the sentence rewords it (心里没底 → 心里一点底都没有).
 */
export function termInSentence(text, term) {
  if (text.includes(term)) return term
  let best = null
  for (let start = text.indexOf(term[0]); start >= 0; start = text.indexOf(term[0], start + 1)) {
    let end = start
    for (const c of term.slice(1)) {
      end = text.indexOf(c, end + 1)
      if (end < 0) break
    }
    if (end < 0) break
    const form = text.slice(start, end + 1)
    if (form.length <= term.length + 5 && stripPunct(form) === form && (!best || form.length < best.length)) best = form
  }
  return best
}

/**
 * Grade a sentence read aloud: 'partial' (too little was heard to judge, ask again), 'right' or 'wrong'.
 * The expression has to be said the way the sentence has it: 放我鸽子, not 放鸽子.
 */
export function gradeSpoken(transcript, sentence, term) {
  const heard = stripPunct(transcript)
  const wanted = stripPunct(sentence)
  if (heard.length < wanted.length * 0.7) return 'partial'
  const form = termInSentence(sentence, term)
  if (form) return heard.includes(stripPunct(form)) ? 'right' : 'wrong'
  return commonLength(heard, wanted) >= wanted.length * 0.8 ? 'right' : 'wrong'
}

/** How many characters two texts share in the same order (longest common subsequence). */
function commonLength(a, b) {
  let row = new Array(b.length + 1).fill(0)
  for (const c of a) {
    const next = [0]
    for (let j = 1; j <= b.length; j++) next[j] = c === b[j - 1] ? row[j - 1] + 1 : Math.max(row[j], next[j - 1])
    row = next
  }
  return row[b.length]
}

/** XP for a finished lesson: 10 base, +1 per first-try correct, +5 for no mistakes. */
export function lessonXp(total, firstTryCorrect) {
  return 10 + firstTryCorrect + (firstTryCorrect === total ? 5 : 0)
}

/**
 * Review session for due expressions: one exercise each (meaning, Chinese, or
 * fill the blank in its example), graded automatically. At most `max` items.
 */
export function buildReview(due, pool = [], seed, max = 15) {
  const rand = rng(seed ?? Date.now())
  const all = [...due, ...pool]
  const allTerms = all.map((t) => t.term)
  const allMeanings = all.map((t) => t.meaningEn)
  return shuffle(due, rand).slice(0, max).map((t, i) => {
    const kind = ['cloze', 'meaning', 'term'][i % 3]
    if (kind === 'cloze' && t.example && t.example.includes(t.term)) {
      const at = t.example.indexOf(t.term)
      return {
        kind: 'cloze', exprId: t.id, before: t.example.slice(0, at), after: t.example.slice(at + t.term.length),
        en: t.exampleEn, speakText: t.example, key: `review#${t.id}`, ...choice(t.term, allTerms, rand),
      }
    }
    if (kind === 'term') return { kind: 'term', exprId: t.id, prompt: t.meaningEn, speakText: t.term, key: `review#${t.id}`, ...choice(t.term, allTerms, rand) }
    return { kind: 'meaning', exprId: t.id, prompt: t.term, pinyin: t.pinyin, speakText: t.term, key: `review#${t.id}`, ...choice(t.meaningEn, allMeanings, rand) }
  })
}
