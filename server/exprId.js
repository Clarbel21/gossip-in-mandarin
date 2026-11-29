'use strict';

// Canonical expression IDs (docs/contracts.md §2):
//   "expr:" + toneless pinyin syllables joined by "-"
//   说不定 "shuōbudìng" → expr:shuo-bu-ding
// Deterministic: the same pinyin always yields the same ID, whether or not
// the source spaced the syllables.

const INITIALS = '(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcswy])?';
// Longest finals first so the regex prefers "iang" over "ia" + "ng…".
const FINALS =
  '(?:iang|iong|uang|ueng|ang|eng|ing|ong|ian|iao|uai|uan|van|ai|ei|ao|ou|an|en|in|un|vn|ia|ie|iu|ua|uo|ui|ue|ve|er|a|o|e|i|u|v)';
// "r" only as erhua suffix when not followed by a vowel (那儿 nar, 玩儿 wanr).
const SYLLABLE = new RegExp(`${INITIALS}${FINALS}(?:r(?![aeiouv]))?`, 'g');

function stripTones(pinyin) {
  return String(pinyin)
    .normalize('NFD')
    .replace(/ü/g, 'v') // ü → v before marks are dropped
    .replace(/[̀-ͯ]/g, '')
    .replace(/ü/g, 'v')
    .toLowerCase();
}

function syllables(pinyin) {
  const out = [];
  for (const chunk of stripTones(pinyin).split(/[^a-z]+/)) {
    if (!chunk) continue;
    const parts = chunk.match(SYLLABLE);
    // If the chunk isn't cleanly made of syllables, keep it whole rather than guess.
    if (parts && parts.join('') === chunk) out.push(...parts);
    else out.push(chunk);
  }
  return out;
}

function toExprId(pinyin) {
  const s = syllables(pinyin);
  if (!s.length) throw new Error(`cannot build expression id from pinyin "${pinyin}"`);
  return `expr:${s.join('-')}`;
}

module.exports = { toExprId, syllables, stripTones };
