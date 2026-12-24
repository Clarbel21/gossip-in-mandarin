// The learner's own AI key. It lives in its own localStorage entry on this
// device, apart from learner state (gim:v2), so progress backups and learner
// sync can never contain it.
import { providerById } from './providers.mjs'

export const AI_KEY = 'gim:ai'

/** Trimmed key, or null when it can't be an API key (spaces, Chinese, too short). */
export function cleanKey(raw) {
  const key = String(raw ?? '').trim()
  return /^[\x21-\x7e]{12,300}$/.test(key) ? key : null
}

export function loadAiSettings(storage = globalThis.localStorage) {
  try {
    const s = JSON.parse(storage.getItem(AI_KEY) ?? 'null')
    const key = cleanKey(s?.key)
    return key && providerById(s.provider) ? { provider: s.provider, key } : null
  } catch {
    return null
  }
}

/** False when the browser refuses to store it (private mode, storage full). */
export function saveAiSettings({ provider, key }, storage = globalThis.localStorage) {
  try {
    storage.setItem(AI_KEY, JSON.stringify({ provider, key }))
    return true
  } catch {
    return false
  }
}

export function forgetAiSettings(storage = globalThis.localStorage) {
  try { storage.removeItem(AI_KEY) } catch { /* nothing stored */ }
}
