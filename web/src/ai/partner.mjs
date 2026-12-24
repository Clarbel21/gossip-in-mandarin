// The live mission partner for the server-less website (T4.5): a browser port of
// server/agents/missionPartner.js + usageDetect.js. Both use the same prompt files,
// and test/aiChat.test.js fails if the two ever give different results.
// Code, not the model, decides which expressions were used and when we're done.
import { AiError } from './client.mjs'

const MAX_TURNS = 4
const str = (v) => (typeof v === 'string' ? v.trim() : '')

// ---- did the learner use the expression? (server/agents/usageDetect.js) ----
const insertion = '(?:了|过|个|了个|一个|点|了点|(?:了|过)?一次|了一口|了?(?:我|你|他|她|人家)(?:们)?的?)'
const compoundVerb = /沉住(?:了|一点|一口)气/u
const normalize = (v) => v.normalize('NFKC').replace(/\s+/gu, '')
const escapeRegex = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function detect(text, term) {
  if (typeof text !== 'string' || typeof term !== 'string') return false
  const utterance = normalize(text)
  const key = normalize(term).replace(/露馅儿$/u, '露馅')
  if (!utterance || !key) return false

  const parts = key.split(/…+|\.{2,}/u)
  if (parts.length > 1 && parts.every(Boolean)) {
    const slot = '[\\p{Script=Han}\\p{L}\\p{N}]{1,24}'
    return new RegExp(parts.map(escapeRegex).join(slot), 'u').test(utterance)
  }

  if (utterance.includes(key)) return true
  if (key === '沉住气') return compoundVerb.test(utterance)

  const [verb, ...objectChars] = [...key]
  const object = objectChars.join('')
  if (!/^\p{Script=Han}{2,3}$/u.test(key) || /^[不了过着没别就也还]/u.test(object)) return false
  return new RegExp(`${verb}(?:${insertion}|一${verb})${object}`, 'u').test(utterance)
}

// ---- one turn (server/agents/missionPartner.js) ----
function hanShare(text) {
  const chars = [...String(text).replace(/\s/g, '')]
  return chars.length ? chars.filter((c) => /\p{Script=Han}/u.test(c)).length / chars.length : 0
}

function scoreTurn({ terms, history, userText }) {
  const userTurns = history.filter((h) => h.role === 'user').map((h) => h.text)
  const usedIn = (text) => terms.filter((t) => detect(text, t.term)).map((t) => t.id)
  const usedNow = usedIn(userText)
  const usedSoFar = [...new Set([...userTurns.flatMap(usedIn), ...usedNow])]
  const stillMissing = terms.map((t) => t.id).filter((id) => !usedSoFar.includes(id))
  const turnNumber = userTurns.length + 1
  const notChinese = hanShare(userText) < 0.3
  const wrapUp = !notChinese && ((stillMissing.length === 0 && turnNumber >= 2) || turnNumber >= MAX_TURNS)
  return { usedNow, usedSoFar, stillMissing, turnNumber, notChinese, wrapUp }
}

function sanitize(out, { userText, stillMissing, wrapUp, notChinese }) {
  const up = out?.upgrade
  const heard = str(up?.heard)
  const better = str(up?.better)
  const keep = !notChinese && heard && better && userText.includes(heard) && heard !== better
  return {
    reply: str(out?.reply).slice(0, 120),
    replyEn: str(out?.replyEn),
    nudge: (!wrapUp && stillMissing.length && str(out?.nudge)) || null,
    upgrade: keep ? { heard, better, why: str(up.why) } : null,
  }
}

function fill(template, vars) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in vars)) throw new Error(`mission prompt needs {{${key}}}`)
    return vars[key]
  })
}

/**
 * prompts: { mission, levels: { 5, 6, 7 } } = the text of prompts/partner/*.md.
 * A garbled model answer gets a stock reply (fallback: true); every other AiError
 * (bad key, no balance, no network) is thrown so the screen can say what's wrong.
 */
export async function liveMissionTurn({ episode, series, history = [], userText, termsById = {}, prompts, llm }) {
  const text = str(userText)
  if (!text) throw new Error('userText is required')

  const byId = new Map(episode.targets.map((t) => [t.id, t.term]))
  const terms = episode.mission.mustUse.map((id) => ({ id, term: byId.get(id) || termsById[id] })).filter((t) => t.term)
  const termOf = new Map(terms.map((t) => [t.id, t.term]))
  const names = (ids) => ids.map((id) => termOf.get(id))
  const s = scoreTurn({ terms, history, userText: text })

  const partnerId = episode.mission.partnerRole || episode.cast[0].id
  const partner = {
    ...series?.cast.find((c) => c.id === partnerId),
    ...episode.cast.find((c) => c.id === partnerId),
    id: partnerId,
  }

  const system = fill(prompts.mission, {
    characterName: partner.name || partner.id,
    character: JSON.stringify({
      name: partner.name,
      role: partner.role,
      personality: partner.personality,
      speechHabits: partner.speechHabits,
      catchphrases: partner.catchphrases,
    }, null, 2),
    episode: JSON.stringify(
      { title: episode.title, story: episode.lines.map((l) => `${l.speaker}：${l.text}`).join('\n') }, null, 2),
    question: episode.mission.question,
    mustUse: names(terms.map((t) => t.id)).join('、'),
    levelBehavior: prompts.levels[episode.level] ?? prompts.levels[5],
  })
  const messages = history.slice(-8).map((h) => ({ role: h.role === 'user' ? 'user' : 'assistant', content: h.text }))
  const user = JSON.stringify({
    learnerSaid: text,
    usedNow: names(s.usedNow),
    usedSoFar: names(s.usedSoFar),
    stillMissing: names(s.stillMissing),
    wrapUp: s.wrapUp,
    notChinese: s.notChinese,
  }, null, 2)

  let out = null
  try {
    out = await llm({ system, messages, user, temperature: 0.8 })
  } catch (e) {
    if (!(e instanceof AiError && e.kind === 'bad-output')) throw e
  }
  const clean = sanitize(out, { userText: text, ...s })
  const fallback = !clean.reply
  if (fallback) clean.reply = s.wrapUp ? '行，今天就聊到这儿。下回接着说！' : '然后呢？你再多说一点。'

  return {
    ...clean,
    usedNow: s.usedNow,
    usedSoFar: s.usedSoFar,
    stillMissing: s.stillMissing,
    turnNumber: s.turnNumber,
    notChinese: s.notChinese,
    done: s.wrapUp,
    partner: { id: partner.id, name: partner.name, voice: partner.voice },
    ...(fallback ? { fallback: true } : {}),
  }
}
