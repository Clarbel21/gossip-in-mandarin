export interface AiProvider {
  id: string
  name: string
  url: string
  model: string
  extraBody?: Record<string, unknown>
  keyUrl: string // where the learner creates a key
}
export const PROVIDERS: AiProvider[]
export function providerById(id: string): AiProvider | undefined
