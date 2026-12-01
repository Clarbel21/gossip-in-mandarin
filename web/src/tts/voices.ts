// Voice assignment per cast member (team_plan T1.6: "a different voice per
// cast member"). Ported from public/app.js: Microsoft neural voices first
// (Edge ships Xiaoxiao/Yunxi Online Natural — the same family as the Azure
// provider), then other natural zh voices.
const ZH_VOICE_PREFS = [
  /xiaoxiao/i, /yunxi/i, /yunyang/i, /xiaoyi/i, /yunye/i, /yunhao/i,
  /natural/i, /online/i, /google.*普通话|普通话/i, /mandarin/i, /chinese/i,
  /li-mu/i, /huihui/i, /yaoyao/i, /kangkang/i, /tingting|ting-ting/i,
]

export interface ZhVoice {
  name: string
  lang: string
  voice: SpeechSynthesisVoice
}

function rank(v: SpeechSynthesisVoice): number {
  const i = ZH_VOICE_PREFS.findIndex((re) => re.test(v.name))
  return i === -1 ? 0 : ZH_VOICE_PREFS.length - i
}

// Standard mainland Mandarin only (Clarine, 2026-12-01): no Cantonese (zh-HK / yue),
// no Taiwan accent (zh-TW), no regional dialect voices (e.g. zh-CN-liaoning).
const NOT_MANDARIN = /hong ?kong|cantonese|粤|廣東|广东|taiwan|台灣|台湾|liaoning|shaanxi|sichuan|henan|shandong|guangxi|dialect/i

export function isMandarin(v: { lang: string; name: string }): boolean {
  const lang = v.lang.replace('_', '-')
  if (!/^(zh-CN|zh-Hans|cmn)/i.test(lang)) return false
  return !NOT_MANDARIN.test(v.name) && !NOT_MANDARIN.test(lang)
}

export function zhVoices(): ZhVoice[] {
  if (!('speechSynthesis' in window)) return []
  const all = window.speechSynthesis.getVoices().filter(isMandarin)
  const ranked = [...all].sort((a, b) => rank(b) - rank(a))
  return ranked.map((v) => ({ name: v.name, lang: v.lang, voice: v }))
}

/**
 * Assign a distinct voice to each cast member:
 * - a member whose `voice` names an available browser voice gets it;
 * - otherwise members rotate through the ranked zh list (cast[0] takes the
 *   best voice, cast[1] the next, …), so two speakers never share a voice
 *   when enough voices are installed (Chrome/Edge ship several).
 */
export function assignVoices(cast: { id: string; voice?: string }[]): Record<string, ZhVoice | null> {
  const pool = zhVoices()
  const out: Record<string, ZhVoice | null> = {}
  const used = new Set<number>()
  for (const member of cast) {
    const exact = pool.findIndex((v) => member.voice && v.voice.name.replace(/\s/g, '').toLowerCase()
      .includes(member.voice.replace(/neural$/i, '').toLowerCase()))
    if (exact >= 0 && !used.has(exact)) { out[member.id] = pool[exact]; used.add(exact); continue }
    const pick = pool.findIndex((_v, i) => !used.has(i))
    out[member.id] = pick >= 0 ? pool[pick] : (pool[0] ?? null)
    if (pick >= 0) used.add(pick)
  }
  return out
}
