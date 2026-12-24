// Which AI providers can the website call straight from a browser?
// Sends the browser's keyless CORS preflight; no API key is used.
//   node scripts/check-ai-cors.mjs [url ...]
import { PROVIDERS } from '../web/src/ai/providers.mjs'

const ORIGIN = 'https://clarbel21.github.io'
const urls = process.argv.slice(2)

for (const url of urls.length ? urls : PROVIDERS.map((p) => p.url)) {
  try {
    const res = await fetch(url, {
      method: 'OPTIONS',
      headers: {
        Origin: ORIGIN,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization,content-type',
      },
    })
    const get = (h) => res.headers.get(`access-control-allow-${h}`) ?? ''
    const headers = get('headers').toLowerCase()
    // '*' never covers Authorization, so it has to be listed by name.
    const ok = res.ok && ['*', ORIGIN].includes(get('origin')) && headers.includes('authorization') &&
      (headers.includes('content-type') || headers.includes('*'))
    console.log(`${ok ? 'OK     ' : 'BLOCKED'} ${url}  HTTP ${res.status} origin="${get('origin')}" headers="${get('headers')}"`)
    if (!ok) process.exitCode = 1
  } catch (e) {
    console.log(`ERROR   ${url}  ${e.cause?.code ?? e.message}`)
    process.exitCode = 1
  }
}
