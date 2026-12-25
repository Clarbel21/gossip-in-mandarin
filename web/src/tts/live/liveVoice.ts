// The story voices for lines nobody could record in advance (AI chat replies).
// The model is a one-time download; without it, or if
// anything goes wrong, callers use the device voice.
import { sentences } from './text.mjs'

const BASE = new URL(import.meta.env.VITE_STATIC === '1'
  ? `${import.meta.env.BASE_URL}voices/live/v1/`
  : 'https://clarbel21.github.io/gossip-in-mandarin/voices/live/v1/', window.location.href).href
const CACHE = 'gim-live-voice-v1' // sw.js keeps caches named gim-live-voice*
const WANTED = 'gim.liveVoice'
export const DOWNLOAD_MB = 190
/** Nobody waits longer than this for an answer: use the device voice. */
const FIRST_SENTENCE_MS = 15_000

export type LiveVoiceState = { phase: 'off' | 'loading' | 'ready' | 'failed'; progress: number }

let state: LiveVoiceState = { phase: 'off', progress: 0 }
const listeners = new Set<() => void>()
let worker: Worker | null = null
let nextId = 0
const waiting = new Map<number, { ok: (a: AudioBuffer) => void; fail: (e: Error) => void }>()
const takes = new Map<string, Promise<AudioBuffer>>() // voice + text → audio, so 再听一遍 is instant
let context: AudioContext | null = null
let playing: AudioBufferSourceNode | null = null
let request = 0

export const liveVoiceState = () => state
export function onLiveVoice(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
function set(next: Partial<LiveVoiceState>) {
  state = { ...state, ...next }
  listeners.forEach((fn) => fn())
}

export const liveVoiceSupported = () =>
  typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' && 'caches' in window && 'AudioContext' in window

const wanted = () => { try { return localStorage.getItem(WANTED) === '1' } catch { return false } }

/** On a computer the download needs no tap. A phone may be on mobile data, so there the learner starts it. */
function mayDownload() {
  const { connection, userAgentData } = navigator as Navigator & {
    connection?: { saveData?: boolean; type?: string }
    userAgentData?: { mobile: boolean }
  }
  if (connection?.saveData || connection?.type === 'cellular') return false
  return !(userAgentData?.mobile ?? /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) && !(/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
}

/** Get the voice ready, downloading it the first time. */
export function prepareLiveVoice() {
  if (wanted() || mayDownload()) startLiveVoice()
}

/** Download (first time) and load the voice. */
export function startLiveVoice() {
  if (!liveVoiceSupported() || state.phase === 'loading' || state.phase === 'ready') return
  set({ phase: 'loading', progress: 0 })
  const w = worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  w.onmessage = ({ data }) => {
    if (data.type === 'progress') set({ progress: data.done })
    else if (data.type === 'ready') {
      try { localStorage.setItem(WANTED, '1') } catch { /* private mode: ask again next time */ }
      void navigator.storage?.persist?.().catch(() => {})
      set({ phase: 'ready', progress: 1 })
    } else if (data.type === 'failed') { console.warn('live voice:', data.error); stopWorker() }
    else {
      const job = waiting.get(data.id)
      waiting.delete(data.id)
      if (data.type === 'error') job?.fail(new Error(data.error))
      else if (job) {
        const buffer = audioContext().createBuffer(1, data.audio.length, data.rate)
        buffer.copyToChannel(data.audio, 0)
        job.ok(buffer)
      }
    }
  }
  w.onerror = (e) => { console.warn('live voice:', e.message); stopWorker() }
  w.postMessage({ type: 'load', base: BASE, cache: CACHE })
}

function stopWorker() {
  worker?.terminate()
  worker = null
  waiting.forEach(({ fail }) => fail(new Error('live voice stopped')))
  waiting.clear()
  set({ phase: 'failed' })
}

const audioContext = () => (context ??= new AudioContext())

/** Call from a tap: browsers only allow sound that starts from one. */
export function unlockLiveVoice() {
  if (state.phase === 'ready' || state.phase === 'loading') void audioContext().resume().catch(() => {})
}

function take(voice: string, text: string) {
  const key = `${voice}:${text}`
  let p = takes.get(key)
  if (!p) {
    p = new Promise((ok, fail) => {
      const id = nextId++
      waiting.set(id, { ok, fail })
      worker?.postMessage({ type: 'speak', id, voice, text })
    })
    p.catch(() => takes.delete(key))
    takes.set(key, p)
  }
  return p
}

export function stopLiveVoice() {
  request += 1
  if (waiting.size) worker?.postMessage({ type: 'cancel' })
  playing?.stop()
  playing = null
}

/** Speak `text` as this character. False when the caller should use the device voice instead. */
export async function playLiveVoice(voice: string, text: string, onStart?: () => void): Promise<boolean> {
  stopLiveVoice()
  if (state.phase !== 'ready') return false
  const mine = request
  const parts = sentences(text)
  if (!parts.length) return false
  const audio = parts.map((s) => take(voice, s)) // the next sentence is made while one plays
  audio.forEach((p) => p.catch(() => {}))
  let timer: ReturnType<typeof setTimeout> | undefined
  const tooSlow = new Promise<never>((_ok, fail) => { timer = setTimeout(() => fail(new Error('too slow')), FIRST_SENTENCE_MS) })
  let spoken = false
  try {
    const ctx = audioContext()
    await Promise.race([audio[0], tooSlow])
    await ctx.resume()
    for (const p of audio) {
      const buffer = await p
      if (mine !== request) return true // stopped, or a newer line took over
      if (!spoken) onStart?.()
      spoken = true
      await new Promise<void>((done) => {
        const node = playing = ctx.createBufferSource()
        node.buffer = buffer
        node.connect(ctx.destination)
        node.onended = () => done()
        node.start()
      })
      if (mine !== request) return true
    }
    return true
  } catch (e) {
    console.warn('live voice:', e)
    return spoken || mine !== request
  } finally {
    clearTimeout(timer)
  }
}
