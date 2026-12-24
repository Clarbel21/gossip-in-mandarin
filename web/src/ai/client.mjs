// Browser → AI provider, with the learner's own key. The key goes into the
// Authorization header of the provider's fixed URL and nowhere else: never into
// a URL, an error message or a log.
import { chatModels, noThinking, providerById } from './providers.mjs'

/** kind: auth | balance | rate | network | timeout | provider | bad-output */
export class AiError extends Error {
  constructor(kind, status) {
    super(`AI call failed: ${kind}${status ? ` (HTTP ${status})` : ''}`)
    this.name = 'AiError'
    this.kind = kind
    this.status = status
  }
}

// Aliyun reports an unpaid account as 400 and a used-up free quota as 403;
// Paratera's gateway software reports a spent budget as 400.
const kindOf = (status, body) =>
  /Arrearage|FreeTierOnly|budget_exceeded/.test(body) ? 'balance' : status === 401 || status === 403 ? 'auth' : status === 402 ? 'balance' : status === 429 ? 'rate' : 'provider'

async function request(url, key, init, { fetchImpl, timeoutMs }) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetchImpl(url, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${key}` },
      signal: ctrl.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
    })
    if (!res.ok) throw new AiError(kindOf(res.status, await res.text()), res.status)
    return await res.json()
  } catch (e) {
    if (e instanceof AiError) throw e
    if (ctrl.signal.aborted) throw new AiError('timeout')
    throw new AiError(e instanceof SyntaxError ? 'bad-output' : 'network')
  } finally {
    clearTimeout(timer)
  }
}

/** Chat call. `optional` fields are dropped for one retry if the model rejects them (like server/llm.js). */
async function chat(settings, body, optional, options) {
  const provider = providerById(settings.provider)
  const model = provider?.model ?? settings.model
  if (!provider || !model) throw new AiError('provider')
  const send = (extra) => request(provider.url, settings.key, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...extra, model, ...body }),
  }, options)
  try {
    return await send({ ...noThinking(model), ...optional })
  } catch (e) {
    if (e.kind !== 'provider' || (e.status !== 400 && e.status !== 422)) throw e
    return send({})
  }
}

/** Model text → object. Tolerates code fences and prose around the JSON. */
export function parseJson(text) {
  const t = String(text ?? '')
  try {
    const out = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1))
    if (out && typeof out === 'object') return out
  } catch { /* handled below */ }
  throw new AiError('bad-output')
}

/** Same shape as chatJson in server/llm.js, so the mission partner can use either. */
export function makeChatJson(settings, { fetchImpl = globalThis.fetch.bind(globalThis), timeoutMs = 45_000 } = {}) {
  return async ({ system, user, messages = [], temperature }) => {
    const data = await chat(settings, {
      messages: [{ role: 'system', content: system }, ...messages, { role: 'user', content: user }],
      temperature,
      max_tokens: 4000, // answers are ~200; the room is for models that can't stop thinking
    }, { response_format: { type: 'json_object' } }, { fetchImpl, timeoutMs })
    return parseJson(data?.choices?.[0]?.message?.content)
  }
}

/** One tiny request: does this key work from this browser? Throws AiError if not. */
export async function testKey(settings, { fetchImpl = globalThis.fetch.bind(globalThis), timeoutMs = 20_000 } = {}) {
  await chat(settings, { messages: [{ role: 'user', content: '你好' }], max_tokens: 16 }, {}, { fetchImpl, timeoutMs })
}

/** The chat models this key can use, best default first (providers with modelsUrl). */
export async function listModels(settings, { fetchImpl = globalThis.fetch.bind(globalThis), timeoutMs = 20_000 } = {}) {
  const url = providerById(settings.provider)?.modelsUrl
  if (!url) throw new AiError('provider')
  return chatModels(await request(url, settings.key, { method: 'GET' }, { fetchImpl, timeoutMs }))
}
