import { AiError } from './client.mjs'

const TEXT: Record<AiError['kind'], string> = {
  auth: '密钥不对，或者已经失效了。回到平台核对一下，再填一次。',
  balance: '这个账号的余额不够了，去平台充值以后再试。',
  rate: '发得太快，或者额度用完了。等一会儿再试。',
  network: '连不上 AI 平台。检查一下网络再试。',
  timeout: 'AI 半天没回话，再发一次试试。',
  provider: 'AI 平台出了点问题，等一会儿再试。',
  'bad-output': 'AI 的回复读不出来，再发一次试试。',
}

/** What to tell the learner, or null when it wasn't an AI-provider problem. */
export function aiErrorText(e: unknown): string | null {
  return e instanceof AiError ? TEXT[e.kind] : null
}
