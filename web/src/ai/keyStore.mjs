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
    const provider = providerById(s?.provider)
    if (!key || !provider) return null
    if (!provider.modelsUrl) return { provider: provider.id, key }
    if (typeof s.model !== 'string' || !s.model) return null
    return { provider: provider.id, key, model: s.model, models: Array.isArray(s.models) ? s.models : [s.model] }
  } catch {
    return null
  }
}

/** False when the browser refuses to store it (private mode, storage full). */
export function saveAiSettings({ provider, key, model, models }, storage = globalThis.localStorage) {
  try {
    storage.setItem(AI_KEY, JSON.stringify({ provider, key, model, models }))
    return true
  } catch {
    return false
  }
}

export function forgetAiSettings(storage = globalThis.localStorage) {
  try { storage.removeItem(AI_KEY) } catch { /* nothing stored */ }
}
