// Text → what the live voice model reads. Pure functions, tested in test/liveVoice.test.js.

/** Drop what nobody says out loud: （笑）, emoji, markdown marks. */
export function speakable(text) {
  return String(text)
    .replace(/[（(【[][^）)】\]]{0,12}[）)】\]]/g, '')
    .replace(/[\p{Extended_Pictographic}\u200d\ufe0f*_#`~～]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const length = (s) => s.replace(/[^\p{L}\p{N}]/gu, '').length

/**
 * Split a reply into pieces the model reads reliably. It sometimes skips the
 * end of a long text, and shorter pieces also start playing sooner.
 */
export function sentences(text) {
  const parts = speakable(text).match(/[^。！？!?；;\n]+[。！？!?；;…”’"」]*|[。！？!?；;]+/g) ?? []
  const out = []
  for (const part of parts) {
    const s = part.trim()
    if (!length(s)) continue
    // 「哈哈！」 on its own is too short to come out well: read it with what follows
    if (out.length && length(out[out.length - 1]) < 4) out[out.length - 1] += s
    else out.push(s)
  }
  return out.flatMap((s) => (length(s) > 30 ? splitLong(s) : [s])).map((s) => (/[。！？!?；;…”’"」]$/.test(s) ? s : `${s}。`))
}

function splitLong(s) {
  const out = ['']
  for (const clause of s.match(/[^，,、：:]+[，,、：:]*/g) ?? [s]) {
    if (length(out[out.length - 1]) && length(out[out.length - 1] + clause) > 24) out.push(clause)
    else out[out.length - 1] += clause
  }
  return out
}

/** Roughly how many syllables a piece has, to notice a take that stopped early or ran on. */
export const syllables = (s) =>
  (s.match(/\p{Script=Han}|\d/gu) ?? []).length + 2 * (s.match(/[a-z]+/gi) ?? []).length

/**
 * The model's tokenizer (SentencePiece BPE): join neighbouring pieces, best merge first.
 * @param {(string | 0)[]} pieces piece text by id; 0 = a control or byte piece
 * @param {number} byte0 id of the byte piece <0x00>
 */
export function tokenizer(pieces, byte0) {
  const ids = new Map()
  pieces.forEach((p, id) => { if (p) ids.set(p, id) })
  return (text) => {
    const parts = [...`▁${text.normalize('NFKC').trim().replace(/\s+/g, '▁')}`]
    for (;;) {
      let best = Infinity
      let at = -1
      for (let i = 0; i + 1 < parts.length; i++) {
        const id = ids.get(parts[i] + parts[i + 1])
        if (id !== undefined && id < best) { best = id; at = i }
      }
      if (at < 0) break
      parts.splice(at, 2, parts[at] + parts[at + 1])
    }
    return parts.flatMap((p) => ids.get(p) ?? [...new TextEncoder().encode(p)].map((b) => byte0 + b))
  }
}
