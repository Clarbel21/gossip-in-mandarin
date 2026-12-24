// Browser → AI provider, with the learner's own key. The key goes into the
// Authorization header of the provider's fixed URL and nowhere else: never into
// a URL, an error message or a log.
import { providerById } from './providers.mjs'

/** kind: auth | balance | rate | network | timeout | provider | bad-output */
export class AiError extends Error {
  constructor(kind, status) {
    super(`AI call failed: ${kind}${status ? ` (HTTP ${status})` : ''}`)
    this.name = 'AiError'
    this.kind = kind
    this.status = status
  }
}

// Aliyun reports an unpaid account as 400 and a used-up free quota as 403.
const kindOf = (status, body) =>
  /Arrearage|FreeTierOnly/.test(body) ? 'balance' : status === 401 || status === 403 ? 'auth' : status === 402 ? 'balance' : status === 429 ? 'rate' : 'provider'

async function post(settings, body, { fetchImpl, timeoutMs }) {
  const provider = providerById(settings.provider)
  if (!provider) throw new AiError('provider')
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetchImpl(provider.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${settings.key}` },
      body: JSON.stringify({ ...provider.extraBody, model: provider.model, ...body }),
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
    const options = { fetchImpl, timeoutMs }
    const body = {
      messages: [{ role: 'system', content: system }, ...messages, { role: 'user', content: user }],
      temperature,
      max_tokens: 1000,
    }
    let data
    try {
      data = await post(settings, { ...body, response_format: { type: 'json_object' } }, options)
    } catch (e) {
      // like server/llm.js: a model without JSON mode gets one try without it
      if (e.kind !== 'provider' || (e.status !== 400 && e.status !== 422)) throw e
      data = await post(settings, body, options)
    }
    return parseJson(data?.choices?.[0]?.message?.content)
  }
}

/** One tiny request: does this key work from this browser? Throws AiError if not. */
export async function testKey(settings, { fetchImpl = globalThis.fetch.bind(globalThis), timeoutMs = 20_000 } = {}) {
  await post(settings, { messages: [{ role: 'user', content: '你好' }], max_tokens: 1 }, { fetchImpl, timeoutMs })
}
