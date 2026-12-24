export interface AiSettings { provider: string; key: string; model?: string; models?: string[] }
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export const AI_KEY: string
export function cleanKey(raw: unknown): string | null
export function loadAiSettings(storage?: Store): AiSettings | null
export function saveAiSettings(settings: AiSettings, storage?: Store): boolean
export function forgetAiSettings(storage?: Store): void
