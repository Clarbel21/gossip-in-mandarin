// Speaking-mission API — the ONE import the Mission screen uses.
//
// The response shape is contracts-fixed (docs/handoff/T2.1.md); the real
// backend is Codex's T2.2 (`GET /api/missions/:episodeId`,
// `POST /api/missions/:episodeId/turn`). Until that merges we ship a fake
// implementation with the exact same signatures.
//
// ⛭ SWAP (one line): replace the two re-exports at the bottom with the real
// client — nothing else in the app changes. The ready-made client is kept
// in the comment below.

import type { EpisodeV2 } from '../types'

export interface MissionPartner {
  id: string
  name: string
  voice: string
}

export interface MissionStart {
  partner: MissionPartner
  reply: string // the opener — the episode's mission question
  replyEn: string
  starter: string
  mustUse: { id: string; term: string }[]
}

export interface MissionUpgrade {
  heard: string // a real substring of what the learner said
  better: string // "a native would say…"
  why: string
}

export interface MissionTurn {
  reply: string // in character, ≤ 120 chars
  replyEn: string
  nudge: string | null // English hint toward the next missing expression
  upgrade: MissionUpgrade | null
  usedNow: string[]
  usedSoFar: string[]
  stillMissing: string[]
  turnNumber: number
  notChinese: boolean // learner answered in English/pinyin → partner asks again in Chinese
  done: boolean // all mustUse used (after ≥ 2 turns) OR turn 4 reached
  partner: MissionPartner
  fallback?: true // present only when the real backend's LLM call failed
}

export interface MissionHistoryItem {
  role: 'user' | 'partner'
  text: string
}

export interface MissionEpisodeContext {
  episode: EpisodeV2
}

// ---- the only line to change when T2.2's API merges ----
export { startMissionAsync as startMission, missionTurnAsync as missionTurn } from './missionFake'

// ---- real client, ready to paste over the re-export above ----
// export async function startMission({ episode }: MissionEpisodeContext): Promise<MissionStart> {
//   const r = await fetch(`/api/missions/${episode.id}`)
//   if (!r.ok) throw new Error(`GET /api/missions: HTTP ${r.status}`)
//   return r.json()
// }
// export async function missionTurn(
//   { episode }: MissionEpisodeContext,
//   history: MissionHistoryItem[],
//   userText: string,
// ): Promise<MissionTurn> {
//   const r = await fetch(`/api/missions/${episode.id}/turn`, {
//     method: 'POST',
//     headers: { 'Content-Type': 'application/json' },
//     body: JSON.stringify({ history, userText }),
//   })
//   if (!r.ok) throw new Error(`POST /api/missions: HTTP ${r.status}`)
//   return r.json()
// }
