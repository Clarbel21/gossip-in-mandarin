import { EPISODES } from '../content'
import { EpisodeV2 } from '../types'
import { lineEnd, Recording, scriptHash, textHash } from './recordingCues.mjs'

// Recorded voices (scripts/voices). Audio lives on the repo's `voices` branch
// and is published next to the site under voices/. The laptop app has no copy,
// so it streams from the site. No recording, or offline before the first
// listen → callers use the device voice.
const BASE = import.meta.env.VITE_STATIC === '1'
  ? `${import.meta.env.BASE_URL}voices/`
  : 'https://clarbel21.github.io/gossip-in-mandarin/voices/'

const indexes = new Map<string, Promise<Record<string, Recording>>>()

function seriesIndex(seriesId: string) {
  let p = indexes.get(seriesId)
  if (!p) {
    p = fetch(`${BASE}${seriesId}.json`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() })
      .then((j: { episodes: Record<string, Recording> }) => j.episodes)
    p.catch(() => indexes.delete(seriesId)) // offline now, maybe not next time
    indexes.set(seriesId, p)
  }
  return p
}

/** The episode's recording, or null when there is none for its current text. */
export async function findRecording(episode: EpisodeV2): Promise<Recording | null> {
  try {
    const rec = (await seriesIndex(episode.seriesId))[episode.id]
    return rec && rec.hash === scriptHash(episode.lines) && rec.cues.length === episode.lines.length ? rec : null
  } catch {
    return null
  }
}

/** The hash in the URL makes a re-recorded episode a new address, so caches never serve the old one. */
export const recordingUrl = (rec: Recording) => `${BASE}${rec.file}?v=${rec.hash}`

/** Download the whole episode (the service worker keeps it for offline) and return a local URL. */
export async function downloadRecording(rec: Recording): Promise<string> {
  const r = await fetch(recordingUrl(rec))
  if (!r.ok) throw new Error(String(r.status))
  return URL.createObjectURL(await r.blob())
}

// --- single lines, words and example sentences --------------------------------

let lineIndex: Map<string, { episode: EpisodeV2; i: number }> | null = null
let clip: HTMLAudioElement | null = null
let clipTimer: ReturnType<typeof setInterval> | null = null
let clipRequest = 0
const wordFiles = new Map<string, Promise<string>>() // text → local URL

export function stopRecordedLine() {
  clipRequest += 1
  if (clipTimer) { clearInterval(clipTimer); clipTimer = null }
  clip?.pause()
}

/** Play one story line in its character's recorded voice. False when it has no recording. */
export async function playRecordedLine(text: string, speaker: string, rate = 1): Promise<boolean> {
  stopRecordedLine()
  const request = clipRequest
  lineIndex ??= new Map(EPISODES.flatMap((episode) =>
    episode.lines.map((l, i) => [`${l.speaker}:${l.text}`, { episode, i }] as const)))
  const hit = lineIndex.get(`${speaker}:${text}`)
  const rec = hit && await findRecording(hit.episode)
  if (request !== clipRequest) return true // a newer request took over
  if (!hit || !rec) return false
  clip ??= new Audio()
  const audio = clip
  const url = new URL(recordingUrl(rec), window.location.href).href
  if (audio.src !== url) audio.src = url
  try {
    if (audio.readyState < 1) await new Promise((ok, fail) => {
      audio.addEventListener('loadedmetadata', ok, { once: true })
      audio.addEventListener('error', fail, { once: true })
    })
    if (request !== clipRequest) return true
    audio.currentTime = rec.cues[hit.i]
    audio.playbackRate = rate
    await audio.play()
  } catch {
    return request !== clipRequest
  }
  if (request !== clipRequest) return true
  const end = lineEnd(rec, hit.i)
  clipTimer = setInterval(() => { if (audio.currentTime >= end || audio.ended) stopRecordedLine() }, 40)
  return true
}

/** Play a word or example sentence (review, drills, flashcards). False when it has no recording. */
export async function playRecordedText(text: string, rate = 1): Promise<boolean> {
  stopRecordedLine()
  const request = clipRequest
  let file = wordFiles.get(text)
  if (!file) {
    // Fetched whole, so the service worker keeps it for offline.
    file = fetch(`${BASE}words/${textHash(text)}.m4a`).then(async (r) => {
      if (!r.ok) throw new Error(String(r.status))
      return URL.createObjectURL(await r.blob())
    })
    wordFiles.set(text, file)
    file.catch(() => wordFiles.delete(text)) // offline now, maybe not next time
  }
  try {
    const url = await file
    if (request !== clipRequest) return true // a newer request took over
    clip ??= new Audio()
    clip.src = url
    clip.defaultPlaybackRate = clip.playbackRate = rate
    await clip.play()
    return true
  } catch {
    return request !== clipRequest
  }
}
