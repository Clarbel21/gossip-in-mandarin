import { castVoices } from './castVoices.mjs'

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
  /** 1 = natural; set by assignVoices when a voice is shared or borrowed */
  pitch?: number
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
 * Assign each cast member a voice that matches their gender (castVoices.mjs):
 * the exact Azure voice when the browser has it (Edge), else a distinct voice
 * of the same gender, else a shared one at a different pitch. Only when the
 * device has no voice of that gender is the other gender borrowed, pitch-shifted.
 */
export function assignVoices(cast: { id: string; voice?: string; gender?: string }[]): Record<string, ZhVoice | null> {
  const pool = zhVoices()
  const picks = castVoices(cast, pool)
  const out: Record<string, ZhVoice | null> = {}
  for (const member of cast) {
    const p = picks[member.id]
    out[member.id] = p ? { ...pool[p.index], pitch: p.pitch } : null
  }
  return out
}
