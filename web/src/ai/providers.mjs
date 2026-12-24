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
    extraBody: { thinking: { type: 'disabled' } },
    keyUrl: 'https://platform.deepseek.com/api_keys',
  },
  {
    id: 'qwen',
    name: '通义千问（阿里云百炼）',
    url: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions',
    model: 'qwen3.8-flash',
    extraBody: { enable_thinking: false },
    keyUrl: 'https://bailian.console.aliyun.com/cn-beijing/model/settings/api-key',
  },
]

export function providerById(id) {
  return PROVIDERS.find((p) => p.id === id)
}
