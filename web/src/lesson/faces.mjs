// Which picture each character shows, from what is being said: the words first
// ("我的天" → shocked), then the line's tone. Pictures only, no moving mouths:
// a long line changes face as it goes. Pure functions, no DOM
// (test/faces.test.js).

// Words that settle it whatever the tone, checked in this order.
const CUES = [
  ['laughing', /哈哈|嘿嘿|笑死|笑喷|太逗了|太好笑/],
  ['shocked', /我的天|天哪|天啊|不会吧|不是吧|真的假的|^[…“”"]*(?:什么|啊)[？！]|我去[，！]|吓我一跳|吓死/],
  ['annoyed', /气死|烦死|真烦|烦人|凭什么|太过分|受不了|无语|懒得理|懒得管|耍我/],
  ['smug', /你猜|你品|别往外说|别说出去|小声点|偷偷告诉|我就说嘛|我早就/],
]

// Two faces per tone, so the same tone twice in a row doesn't freeze the picture.
const TONES = {
  annoyed: ['annoyed', 'neutral'],
  deadpan: ['neutral', 'annoyed'],
  surprised: ['shocked', 'talking'],
  twist: ['shocked', 'smug'],
  teasing: ['smug', 'laughing'],
  excited: ['laughing', 'talking'],
  confiding: ['talking', 'smug'],
  hook: ['smug', 'talking'],
  curious: ['talking', 'neutral'],
  thoughtful: ['neutral', 'talking'],
  setup: ['talking', 'neutral'],
  invite: ['laughing', 'talking'],
}

// How the two listeners take it.
const REACTIONS = {
  laughing: ['laughing', 'smug'],
  shocked: ['shocked', 'neutral'],
  annoyed: ['neutral', 'smug'],
  smug: ['neutral', 'smug'],
  talking: ['neutral', 'neutral'],
  neutral: ['neutral', 'neutral'],
}

const MIN_PART = 7  // characters; shorter sentences share a face with the next one
const LONG_PART = 22 // about five seconds; a longer sentence changes face at a comma near its middle

const cue = (text) => CUES.find(([, words]) => words.test(text))?.[0]

/** The face for a bit of text with no tone (exercises, the speaking partner). */
export const faceFor = (text, otherwise = 'talking') => cue(text ?? '') ?? otherwise

/** A long sentence in two, at the comma nearest its middle. */
function halves(s) {
  if (s.length <= LONG_PART) return [s]
  const cuts = [...s.matchAll(/[，；：—]/g)].map((m) => m.index + 1).filter((at) => at >= MIN_PART && s.length - at >= MIN_PART)
  if (!cuts.length) return [s]
  const at = cuts.reduce((a, b) => (Math.abs(b - s.length / 2) < Math.abs(a - s.length / 2) ? b : a))
  return [s.slice(0, at), s.slice(at)]
}

/** Sentences, with very short ones joined to the next and long ones cut in two. */
function parts(text) {
  const out = []
  let held = ''
  for (const s of text.match(/[^。！？!?…]+[。！？!?…"”」]*|[。！？!?…]+/g) ?? [text]) {
    held += s
    if (held.length >= MIN_PART) { out.push(held); held = '' }
  }
  if (held) { if (out.length) out[out.length - 1] += held; else out.push(held) }
  return out.flatMap(halves)
}

/**
 * The speaker's faces through one line.
 * @param line   { text, tone }
 * @param index  position in the episode, so repeated tones alternate
 * @returns {{ mood: string, chars: number }[]}  chars = how much text goes with it
 */
export function lineFaces(line, index = 0) {
  const pair = TONES[line.tone] ?? ['neutral', 'talking']
  const strong = pair[0] === 'shocked' || pair[0] === 'annoyed'
  const out = []
  parts(line.text).forEach((text, i) => {
    // Strong tones open on their own face; the others take turns.
    const mood = cue(text) ?? pair[(strong ? i : index + i) % 2]
    const last = out[out.length - 1]
    if (last?.mood === mood) last.chars += text.length
    else out.push({ mood, chars: text.length })
  })
  return out
}

/** A listener's face while the speaker shows `mood`; `seat` 0 or 1 tells the two apart. */
export const reaction = (mood, seat = 0) => (REACTIONS[mood] ?? REACTIONS.neutral)[seat % 2]
