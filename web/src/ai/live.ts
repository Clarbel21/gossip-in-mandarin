import missionPrompt from '../../../prompts/partner/mission.md?raw'
import level5 from '../../../prompts/partner/level-5.md?raw'
import level6 from '../../../prompts/partner/level-6.md?raw'
import level7 from '../../../prompts/partner/level-7.md?raw'
import { EXPRESSION_INDEX, seriesById } from '../content'
import type { EpisodeV2 } from '../types'
import type { MissionHistoryItem, MissionTurn } from '../api/mission'
import { makeChatJson } from './client.mjs'
import type { AiSettings } from './keyStore.mjs'
import { liveMissionTurn } from './partner.mjs'

const prompts = { mission: missionPrompt, levels: { 5: level5, 6: level6, 7: level7 } }

/** One mission turn with the learner's own key, straight from this browser. */
export function liveTurn(settings: AiSettings, episode: EpisodeV2, history: MissionHistoryItem[], userText: string): Promise<MissionTurn> {
  const termsById = Object.fromEntries(
    episode.mission.mustUse.filter((id) => EXPRESSION_INDEX[id]).map((id) => [id, EXPRESSION_INDEX[id].term]))
  return liveMissionTurn({
    episode, series: seriesById(episode.seriesId), history, userText, termsById, prompts, llm: makeChatJson(settings),
  })
}
