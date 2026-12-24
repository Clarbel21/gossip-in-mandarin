// "你猜 TA 接下来说什么？": one stop per episode, just before a line with some
// drama in it. The right answer is the real next line; the wrong ones are real
// lines by the same character from other episodes, so the voice fits but the
// story doesn't. Pure functions, no DOM (test/guess.test.js).
import { rng } from './build.mjs'

const DRAMA = { twist: 4, surprised: 3, annoyed: 2, excited: 2, teasing: 1 }
const plain = (s) => s.replace(/[\s，。！？、；：,.!?;:…“”"'‘’（）()《》—~～]/g, '')
const fits = (l) => { const n = plain(l.text).length; return n >= 10 && n <= 30 }

/**
 * @param ep        Episode v2
 * @param episodes  the library (other episodes of the same show are used)
 * @returns {{ at: number, speaker: string, options: string[], answer: number } | null}
 *          `at` = index of the line to guess; null when the episode has no good spot
 */
export function buildGuess(ep, episodes, seed = ep.id) {
  const rand = rng(seed)
  const from = Math.ceil(ep.lines.length * 0.4)
  const to = Math.floor(ep.lines.length * 0.85)
  const spots = ep.lines
    .map((l, at) => ({ l, at, score: DRAMA[l.tone] ?? 0 }))
    .filter(({ l, at }) => at >= from && at <= to && fits(l))
    .sort((a, b) => b.score - a.score || a.at - b.at)
  const others = episodes.filter((e) => e.seriesId === ep.seriesId && e.id !== ep.id)
  for (const { l, at } of spots) {
    const len = plain(l.text).length
    // Same mood and about the same length, so neither gives the answer away.
    const pool = others.flatMap((e) => e.lines)
      .filter((o) => o.speaker === l.speaker && o.text !== l.text && fits(o) && Math.abs(plain(o.text).length - len) <= 6)
    const same = pool.filter((o) => o.tone === l.tone)
    const from2 = new Set(same.map((o) => o.text)).size >= 2 ? same : pool
    const wrong = new Set()
    for (let n = 0; n < 60 && wrong.size < 2 && from2.length; n++) wrong.add(from2[Math.floor(rand() * from2.length)].text)
    if (wrong.size < 2) continue
    const options = [...wrong]
    const answer = Math.floor(rand() * 3)
    options.splice(answer, 0, l.text)
    return { at, speaker: l.speaker, options, answer }
  }
  return null
}
