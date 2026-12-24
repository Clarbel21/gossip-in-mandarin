export interface AiProvider {
  id: string
  name: string
  url: string
  model?: string // fixed model, or…
  modelsUrl?: string // …the learner picks from this list
  keyUrl: string // where the learner creates a key
}
export function chatModels(data: unknown): string[]
export function noThinking(model: string): Record<string, unknown>
export const PROVIDERS: AiProvider[]
export function providerById(id: string): AiProvider | undefined
