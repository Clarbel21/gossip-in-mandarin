'use strict';

// Allow only grammatical changes known to preserve these expressions.
const variants = new Map([
  ['套近乎', /套(?:套|一套|了(?:个|点)?|个|点|(?:我|你|他|她|人家)的?)近乎/gu],
  ['翻脸', /翻(?:了|过|个|过一次|了一次)脸/gu],
  ['沉住气', /沉住(?:了|一点|一口)气/gu],
  ['甩锅', /甩(?:了|过|个|了一口)锅/gu],
  ['装糊涂', /装(?:了|个|了个)糊涂/gu],
  ['露馅', /露(?:了|过|了个)馅儿?/gu],
]);

function normalize(value) {
  return value.normalize('NFKC').replace(/\s+/gu, '');
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function detect(text, term) {
  if (typeof text !== 'string' || typeof term !== 'string') return false;
  const utterance = normalize(text);
  const key = normalize(term).replace(/露馅儿$/u, '露馅');
  if (!utterance || !key) return false;

  const parts = key.split(/…+|\.{2,}/u);
  if (parts.length > 1 && parts.every(Boolean)) {
    const slot = '[\\p{Script=Han}\\p{L}\\p{N}]{1,24}';
    return new RegExp(parts.map(escapeRegex).join(slot), 'u').test(utterance);
  }

  const exact = new RegExp(escapeRegex(key), 'gu');
  for (const pattern of [exact, variants.get(key)].filter(Boolean)) {
    for (const match of utterance.matchAll(pattern)) {
      // These forms assert the opposite of the positive result 沉住气.
      if (
        key === '沉住气' &&
        /(?:没(?:有|能)?|不能|无法|未能)$/u.test(utterance.slice(0, match.index))
      ) {
        continue;
      }
      return true;
    }
  }
  return false;
}

module.exports = { detect };
