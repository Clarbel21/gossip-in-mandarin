// AI providers the website can call straight from the browser with the
// learner's OWN key (T4.5). A provider belongs here only if it answers the
// CORS preflight from the site's origin: run `node scripts/check-ai-cors.mjs`.
// A new host must also be added to connect-src in web/index.html (a test checks).

export const PROVIDERS = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    url: 'https://api.deepseek.com/chat/completions',
    model: 'deepseek-flash',
    keyUrl: 'https://platform.deepseek.com/api_keys',
  },
  {
    id: 'qwen',
    name: '通义千问（阿里云百炼）',
    url: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    model: 'qwen3.8-flash',
    keyUrl: 'https://bailian.console.aliyun.com/cn-beijing/model/settings/api-key',
  },
  {
    // A gateway to many models: the learner's key decides which, so the app loads the list.
    id: 'paratera',
    name: '并行科技 Paratera',
    url: 'https://llmapi.paratera.com/v1/chat/completions',
    modelsUrl: 'https://llmapi.paratera.com/v1/models',
    keyUrl: 'https://ai.paratera.com/',
  },
]

const NOT_CHAT = /embed|rerank|bge|tts|asr|whisper|speech|audio|voice|ocr|image|video|wan\d|seedream|seedance|kolors|flux|stable-?diffusion/i

/** Chat models from a /models answer, the best default first (a fast DeepSeek, then any DeepSeek). */
export function chatModels(data) {
  const ids = Array.isArray(data?.data) ? data.data.map((m) => m?.id).filter((id) => typeof id === 'string' && id) : []
  const rank = (id) => (!/deepseek/i.test(id) ? 2 : /flash/i.test(id) ? 0 : 1)
  return [...new Set(ids)].filter((id) => !NOT_CHAT.test(id)).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
}

/** Extra request fields that turn slow "thinking" off, by model family. */
export function noThinking(model) {
  if (/qwen/i.test(model)) return { enable_thinking: false }
  return /deepseek|glm/i.test(model) ? { thinking: { type: 'disabled' } } : {}
}

export function providerById(id) {
  return PROVIDERS.find((p) => p.id === id)
}
