/**
 * Listen until the speaker has stopped talking.
 *
 * Browsers end speech recognition at the first short pause, which cuts learners off mid-sentence. So the
 * recogniser runs in continuous mode, is started again if it ends by itself, and we decide when it's over:
 * `pause` ms after the last new words, when `isComplete(text)` says nothing is missing, or on stop().
 * Tested from node with a fake recogniser: test/listen.test.js.
 */
export function listen(rec, { pause = 2500, patience = 12000, isComplete, onStart, onText, onError, onEnd }) {
  let before = '' // from earlier rounds, when the browser ended one by itself
  let round = ''
  let over = false
  let stopping = false
  let failed = false
  let timer = 0

  const text = () => before + round
  const wait = (ms) => { clearTimeout(timer); timer = setTimeout(stop, ms) }
  const finish = () => {
    if (over) return
    over = true
    clearTimeout(timer)
    onEnd?.(text().trim())
  }

  function stop() {
    if (over || stopping) return
    stopping = true
    clearTimeout(timer)
    timer = setTimeout(finish, 1500) // some browsers never report the end
    try { rec.stop() } catch { finish() }
  }

  rec.onstart = () => onStart?.()
  rec.onresult = (ev) => {
    if (over) return
    let all = ''
    for (let i = 0; i < ev.results.length; i++) all += ev.results[i][0].transcript
    if (all === round) return
    round = all
    onText?.(text())
    if (!stopping) wait(isComplete?.(text()) ? 300 : pause)
  }
  rec.onerror = (ev) => {
    if (over) return
    if (ev.error === 'no-speech') return // just a silence: the round ends and the next one starts
    failed = true
    if (ev.error !== 'aborted') onError?.(ev.error)
  }
  rec.onend = () => {
    if (over) return
    before = text()
    round = ''
    if (stopping || failed) { finish(); return }
    try { rec.start() } catch { finish() }
  }

  wait(patience) // nobody spoke at all
  try { rec.start() } catch (e) { over = true; clearTimeout(timer); throw e }
  return { stop }
}

/** Did they get through the sentence? A much shorter attempt was cut off, so it isn't graded. */
export function saidEnough(heard, sentence) {
  const count = (s) => s.replace(/[^\p{L}\p{N}]/gu, '').length
  return count(heard) >= count(sentence) * 0.7
}
