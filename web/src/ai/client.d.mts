import type { AiSettings } from './keyStore.mjs'
export type AiErrorKind = 'auth' | 'balance' | 'rate' | 'network' | 'timeout' | 'provider' | 'bad-output'
export class AiError extends Error { constructor(kind: AiErrorKind, status?: number); kind: AiErrorKind; status?: number }
export interface ChatInput {
  system: string
  user: string
  messages?: { role: 'user' | 'assistant'; content: string }[]
  temperature?: number
}
export type ChatJson = (input: ChatInput) => Promise<Record<string, unknown>>
interface Options { fetchImpl?: typeof fetch; timeoutMs?: number }
export function parseJson(text: unknown): Record<string, unknown>
export function makeChatJson(settings: AiSettings, options?: Options): ChatJson
export function listModels(settings: AiSettings, options?: Options): Promise<string[]>
export function testKey(settings: AiSettings, options?: Options): Promise<void>
