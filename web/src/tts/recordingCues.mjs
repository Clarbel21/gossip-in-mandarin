/** Pure helpers for the recorded episodes (tested from node: test/recordings.test.js). */

/**
 * Fingerprint of an episode's spoken script (FNV-1a over UTF-16 units). A
 * recording is only used while this matches, so an edited episode falls back to
 * the device voice instead of saying the old words. Same as text_hash() in
 * scripts/voices/record.py.
 */
export function scriptHash(lines) {
  return textHash(lines.map((l) => `${l.speaker}:${l.text}`).join('\n'))
}

/** Same as fnv() in record.py; a recorded word or example sentence is voices/words/<hash>.m4a. */
export function textHash(text) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0
  return h.toString(16).padStart(8, '0')
}

/** The line being spoken at `time` seconds; cues[i] is where line i starts. */
export function lineAt(cues, time) {
  let i = 0
  while (i + 1 < cues.length && cues[i + 1] <= time + 0.02) i++
  return i
}

/** Where line i's speech ends: just before the next line (lines are at least 0.25s apart). */
export function lineEnd(recording, i) {
  const next = recording.cues[i + 1]
  return next === undefined ? recording.seconds : next - 0.15
}
