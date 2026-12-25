// FAKE speaking-mission partner — kept for TESTS / offline tinkering only.
// The app now talks to the real backend (Codex T2.2) via `mission.ts`.
// Same shape as docs/handoff/T2.1.md. Deterministic, no network. Everything
// the REAL backend decides in code (used/missing, done, notChinese) is
// decided here in code too; only `reply`/`upgrade`/`nudge` are canned.

import { detect } from '../ai/partner.mjs'
import type { EpisodeV2, Expression } from '../types'
import type { MissionHistoryItem, MissionStart, MissionTurn } from './mission'

const MAX_TURNS = 4

// strip punctuation/space, then allow 套套近乎 / 套个近乎-style variants by
// collapsing doubled chars and dropping 个. 沉不住气 still does NOT match
// 沉住气 (negation char breaks the substring) — variant-aware detection is
// T2.2's real server job; this is the typing-fallback approximation.
const norm = (s: string) => s.replace(/[，。？！、：；…—·“”"'’‘()\s,.?!;:/-]/g, '')
const collapse = (s: string) => norm(s).replace(/(.)\1+/g, '$1').replace(/个/g, '')

function usesTerm(text: string, term: string): boolean {
  const t = norm(term)
  if (!t) return false
  return norm(text).includes(t) || collapse(text).includes(t) || detect(text, term) // 放我鸽子 counts as 放鸽子
}

function hasCJK(s: string): boolean {
  return /[一-鿿]/.test(s)
}

function partnerFor(episode: EpisodeV2) {
  const c =
    episode.cast.find((m) => m.id === episode.mission.partnerRole) ??
    episode.cast.find((m) => m.id !== episode.lines[0]?.speaker) ??
    episode.cast[0]
  return { id: c.id, name: c.name, voice: c.voice ?? 'zh-CN-XiaoxiaoNeural' }
}

function termOf(episode: EpisodeV2, id: string): Expression {
  return (
    episode.targets.find((t) => t.id === id) ?? { id, term: id, pinyin: '', meaningEn: '', example: '', exampleEn: '', register: 'spoken' }
  )
}

// Canned in-character pushes (fake stand-ins for prompts/partner/mission.md).
const REPLIES: { zh: string; en: string }[] = [
  { zh: '哦？就这个理由？我追问一句：如果当事人是你朋友，你还会这么说吗？', en: 'Oh? Just that reason? Let me push back: would you say the same if it were your friend?' },
  { zh: '嗯，有点意思。那换个角度——要是这事闹大了，你的说法还站得住吗？', en: 'Hmm, interesting. Flip it around — if this blew up, would your take still hold?' },
  { zh: '我不同意啊，你太理性了吧。代入一下当事人的心情呢？', en: "I disagree — you're being too rational. How about the people actually involved?" },
]

const DONE_ZH = '行，该说的你都说到位了，这几个表达也都用上了——这局算你赢。下期再聊，更精彩的还在后头。'
const DONE_EN = "You made your point and used every expression — you win this round. See you next episode."
const NOT_ZH_ZH = '……这段我没看懂，中文再说一遍呗？慢慢说，我等你。'
const NOT_ZH_EN = "I didn't catch that — say it again in Chinese? Take your time, I'm listening."

// Upgrade patterns: `heard` is guaranteed to be a real substring of the
// learner's text (regex match), mirroring the code rule in missionPartner.js.
const UPGRADE_PATTERNS: { re: RegExp; better: string; why: string }[] = [
  { re: /我觉得/, better: '要我说', why: '跟朋友聊天时，“要我说”比“我觉得”更带点八卦味。' },
  { re: /但是/, better: '不过', why: '口语里“不过”比“但是”更软、更像聊天。' },
  { re: /非常/, better: '特别', why: '“非常”偏书面；“特别/巨”才是嘴上说的。' },
  { re: /很好/, better: '挺不错的', why: '夸东西时“挺不错的”比“很好”自然得多。' },
  { re: /为什么/, better: '咋就/怎么就', why: '“怎么就”带情绪，聊八卦正合适。' },
]

export function startMission({ episode }: { episode: EpisodeV2 }): MissionStart {
  const partner = partnerFor(episode)
  return {
    partner,
    reply: episode.mission.question,
    replyEn: episode.mission.questionEn,
    starter: episode.mission.starter,
    mustUse: episode.mission.mustUse.map((id) => ({ id, term: termOf(episode, id).term })),
  }
}

export function missionTurn({
  episode,
  history,
  userText,
}: {
  episode: EpisodeV2
  history: MissionHistoryItem[]
  userText: string
}): MissionTurn {
  const partner = partnerFor(episode)
  const mustUse = episode.mission.mustUse
  const priorUser = history.filter((h) => h.role === 'user').length
  const turnNumber = priorUser + 1

  const notChinese = userText.length > 0 && !hasCJK(userText)

  const usedSoFar: string[] = []
  for (const text of [...history.filter((h) => h.role === 'user').map((h) => h.text), userText]) {
    for (const id of mustUse) {
      if (!usedSoFar.includes(id) && usesTerm(text, termOf(episode, id).term)) usedSoFar.push(id)
    }
  }
  const usedNow = (() => {
    if (notChinese) return []
    const before = new Set<string>()
    for (const text of history.filter((h) => h.role === 'user').map((h) => h.text)) {
      for (const id of mustUse) if (usesTerm(text, termOf(episode, id).term)) before.add(id)
    }
    return usedSoFar.filter((id) => !before.has(id))
  })()
  const stillMissing = mustUse.filter((id) => !usedSoFar.includes(id))

  const allUsed = stillMissing.length === 0
  const done = notChinese ? turnNumber >= MAX_TURNS : (allUsed && turnNumber >= 2) || turnNumber >= MAX_TURNS

  let reply: string
  let replyEn: string
  if (notChinese) {
    reply = NOT_ZH_ZH
    replyEn = NOT_ZH_EN
  } else if (done) {
    reply = DONE_ZH
    replyEn = DONE_EN
  } else {
    const pick = REPLIES[(turnNumber - 1) % REPLIES.length]
    reply = pick.zh
    replyEn = pick.en
  }

  // No nudge once everything is used, on a done mission, or after a
  // not-Chinese detour (the reply already carries the ask).
  const nextMissing = stillMissing
    .map((id) => termOf(episode, id))
    .filter((t) => !usedSoFar.includes(t.id))[0]
  const nudge =
    !done && !notChinese && nextMissing
      ? `Try “${nextMissing.term}”（${nextMissing.pinyin}）— like: ${nextMissing.example}`
      : null

  // ONE upgrade at most, only on the first two turns, only for Chinese text.
  let upgrade: MissionTurn['upgrade'] = null
  if (!notChinese && turnNumber <= 2) {
    for (const p of UPGRADE_PATTERNS) {
      const m = userText.match(p.re)
      if (m && m[0].length < userText.length) {
        upgrade = { heard: m[0], better: p.better, why: p.why }
        break
      }
    }
  }

  return {
    reply,
    replyEn,
    nudge,
    upgrade,
    usedNow: notChinese ? [] : usedNow,
    usedSoFar,
    stillMissing,
    turnNumber,
    notChinese,
    done,
    partner,
  }
}

// Small delay so the UI's thinking state behaves like the real network call.
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function startMissionAsync(ctx: { episode: EpisodeV2 }): Promise<MissionStart> {
  await sleep(250)
  return startMission(ctx)
}

export async function missionTurnAsync(
  ctx: { episode: EpisodeV2 },
  history: MissionHistoryItem[],
  userText: string,
): Promise<MissionTurn> {
  await sleep(500)
  return missionTurn({ episode: ctx.episode, history, userText })
}
