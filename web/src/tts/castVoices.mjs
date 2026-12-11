/** Gender-aware voice casting for browser TTS.
 *
 * Pure functions, no DOM, so `node --test` can check them (test/castVoices.test.js).
 *
 * Bug this fixes (Clarine, 2026-12-11): a girl's portrait sometimes spoke with
 * a man's voice and vice versa. `assignVoices` used to try to match the cast's
 * Azure voice name ("zh-CN-XiaomoNeural") against browser voice names
 * ("Microsoft Xiaoxiao Online (Natural) …"), which never matched, and then
 * handed out the ranked voices in cast order with no idea of gender.
 *
 * Now each character's gender comes from its cast voice (Azure zh-CN naming:
 * Xiao… = female, Yun… = male), and each browser voice's gender from its name.
 * A character only gets a voice of the wrong gender if the device has none of
 * the right one, and then the pitch is shifted so it still reads as that gender.
 */

/** @typedef {'female' | 'male'} Gender */

/** Gender of an Azure zh-CN neural voice id, e.g. "zh-CN-XiaomoNeural" → "female". */
export function neuralVoiceGender(voice) {
  const m = /^zh-CN-([A-Za-z]+?)(?:Multilingual)?Neural$/.exec(String(voice || ''))
  if (!m) return null
  if (/^Xiao/.test(m[1])) return 'female'
  if (/^Yun/.test(m[1])) return 'male'
  return null
}

/** Short key of an Azure voice id, e.g. "zh-CN-XiaomoNeural" → "xiaomo". */
export function neuralVoiceKey(voice) {
  const m = /^zh-CN-([A-Za-z]+?)(?:Multilingual)?Neural$/.exec(String(voice || ''))
  return m ? m[1].toLowerCase() : null
}

// Mainland-Mandarin browser voices whose gender is known by name.
// Edge/Windows: Microsoft Xiao*/Yun* (online), Huihui, Yaoyao, Kangkang.
// Apple: Tingting, Lili, Lilian, Yu-shu, Shasha, Panpan, Li-mu, plus the
// Eloquence voices (Flo, Sandy, Shelley, Grandma / Eddy, Reed, Rocko, Grandpa).
// Chrome desktop: "Google 普通话（中国大陆）" is a female voice.
const FEMALE_BROWSER = /\bxiao[a-z]+|huihui|yaoyao|ting-?ting|\blili(an)?\b|yu-?shu|shasha|panpan|\bflo\b|\bsandy\b|\bshelley\b|grandma|google|\bfemale\b|女/i
const MALE_BROWSER = /\byun[a-z]+|kangkang|li-?mu\b|\beddy\b|\breed\b|\brocko\b|grandpa|\bmale\b|男/i

/** Gender of a browser voice from its name, or null when unknown. */
export function browserVoiceGender(name) {
  const n = String(name || '')
  if (/\bfemale\b|女/i.test(n)) return 'female'
  if (MALE_BROWSER.test(n)) return 'male'
  if (FEMALE_BROWSER.test(n)) return 'female'
  return null
}

/** The gender a cast member should sound like. */
export function castGender(member) {
  if (member && (member.gender === 'female' || member.gender === 'male')) return member.gender
  return neuralVoiceGender(member && member.voice)
}

// Pitch used when a character must borrow a voice of the other gender.
const CROSS_PITCH = { male: 0.6, female: 1.45 }
// Unknown-gender voice: nudge toward the character's gender.
const UNKNOWN_PITCH = { male: 0.8, female: 1.15 }

/**
 * Pick a voice for every cast member.
 * @param {{id: string, voice?: string, gender?: Gender}[]} cast
 * @param {{name: string}[]} pool  available Mandarin voices, best first
 * @returns {Record<string, {index: number, pitch: number, gender: Gender | null, match: string} | null>}
 *   index into `pool` (null entry when the pool is empty)
 */
export function castVoices(cast, pool) {
  const out = {}
  const uses = new Array(pool.length).fill(0)
  const genders = pool.map((v) => browserVoiceGender(v.name))
  const compact = pool.map((v) => String(v.name || '').replace(/\s/g, '').toLowerCase())
  const take = (id, i, pitch, gender, match) => {
    uses[i] += 1
    out[id] = { index: i, pitch, gender, match }
  }
  const free = (test) => pool.findIndex((_v, i) => uses[i] === 0 && test(i))

  for (const member of cast) {
    if (!pool.length) { out[member.id] = null; continue }
    const want = castGender(member)
    const key = neuralVoiceKey(member.voice)

    // 1. the exact voice from the series bible (Edge exposes most of them)
    let i = key ? free((j) => compact[j].includes(key)) : -1
    if (i >= 0) { take(member.id, i, 1, want, 'exact'); continue }

    // 2. an unused voice of the right gender (or any, if gender is unknown)
    i = free((j) => !want || genders[j] === want)
    if (i >= 0) { take(member.id, i, 1, want, 'gender'); continue }

    // 3. share a right-gender voice; vary the pitch so speakers stay distinct
    i = want ? pool.findIndex((_v, j) => genders[j] === want) : -1
    if (i >= 0) {
      const pitch = uses[i] % 2 === 1 ? (want === 'male' ? 0.85 : 1.15) : (want === 'male' ? 1.08 : 0.92)
      take(member.id, i, pitch, want, 'shared')
      continue
    }

    // 4. a voice of unknown gender, pitched toward the character's gender
    i = pool.findIndex((_v, j) => genders[j] === null)
    if (i >= 0) { take(member.id, i, (want ? UNKNOWN_PITCH[want] : 1), want, 'unknown'); continue }

    // 5. only the other gender is installed: borrow it and shift the pitch
    i = free(() => true)
    if (i < 0) i = 0
    take(member.id, i, (want ? CROSS_PITCH[want] : 1), want, 'cross')
  }
  return out
}
