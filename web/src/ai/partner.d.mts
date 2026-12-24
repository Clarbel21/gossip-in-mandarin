import type { EpisodeV2, SeriesBible } from '../types'
import type { MissionHistoryItem, MissionTurn } from '../api/mission'
import type { ChatJson } from './client.mjs'
export interface PartnerPrompts { mission: string; levels: Record<number, string> }
export function detect(text: string, term: string): boolean
export function liveMissionTurn(input: {
  episode: EpisodeV2
  series?: SeriesBible
  history?: MissionHistoryItem[]
  userText: string
  termsById?: Record<string, string>
  prompts: PartnerPrompts
  llm: ChatJson
}): Promise<MissionTurn>
