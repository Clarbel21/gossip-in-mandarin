import { startMissionAsync, missionTurnAsync } from './missionFake'
// Speaking-mission API — the ONE import the Mission screen uses.
//
// REAL backend (Codex T2.2, PR #14): `GET /api/missions/:episodeId` and
// `POST /api/missions/:episodeId/turn`, both returning the contracts shape
// from docs/handoff/T2.1.md. The dev server proxies /api → localhost:3000
// (see vite.config.ts), so `npm start` + `npm run dev` is all you need.
//
// The FAKE implementation (web/src/api/missionFake.ts) is kept only for
// tests / offline tinkering — nothing imports it in the app.

import type { EpisodeV2 } from '../types'
import { loadAiSettings } from '../ai/keyStore.mjs'
import { liveTurn } from '../ai/live'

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
  fallback?: true // present only when the backend's LLM call failed
  demo?: true // present when the server runs without an LLM key
}

export interface MissionHistoryItem {
  role: 'user' | 'partner'
  text: string
}

export interface MissionEpisodeContext {
  episode: EpisodeV2
}

// The GitHub Pages build has no server (VITE_STATIC=1). Missions then run on the
// built-in practice partner: expression checks still work, replies are canned.
// Unless the learner saved their own AI key (我的 → AI 聊天): then the partner is live.
const STATIC = import.meta.env.VITE_STATIC === '1'

/** The learner's own-key settings, on the website only (the laptop app uses its server). */
export function ownKey() {
  return STATIC ? loadAiSettings() : null
}

async function readError(r: Response): Promise<string> {
  const data = await r.json().catch(() => ({}))
  return (data as { error?: string }).error ?? `HTTP ${r.status}`
}

// When the laptop server cannot be reached at all (not running, or the app is
// offline), the mission falls back to the same built-in practice partner as the
// web build instead of leaving the screen stuck on the opener.
const practice = new Set<string>()

export async function startMission({ episode }: MissionEpisodeContext): Promise<MissionStart> {
  if (STATIC) return startMissionAsync({ episode })
  let r: Response
  try {
    r = await fetch(`/api/missions/${encodeURIComponent(episode.id)}`)
  } catch {
    practice.add(episode.id)
    return startMissionAsync({ episode })
  }
  if (!r.ok) throw new Error(await readError(r))
  practice.delete(episode.id)
  return (await r.json()) as MissionStart
}

export async function missionTurn(
  { episode }: MissionEpisodeContext,
  history: MissionHistoryItem[],
  userText: string,
  { forcePractice = false } = {},
): Promise<MissionTurn> {
  const own = forcePractice ? null : ownKey()
  if (own) return liveTurn(own, episode, history, userText)
  if (STATIC || practice.has(episode.id)) return { ...(await missionTurnAsync({ episode }, history, userText)), demo: true }
  const r = await fetch(`/api/missions/${encodeURIComponent(episode.id)}/turn`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ history, userText }),
  })
  if (!r.ok) throw new Error(await readError(r))
  return (await r.json()) as MissionTurn
}
