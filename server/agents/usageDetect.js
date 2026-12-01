'use strict';

const insertion = '(?:了|过|个|了个|一个|点|了点|(?:了|过)?一次|了一口|了?(?:我|你|他|她|人家)(?:们)?的?)';
const compoundVerb = /沉住(?:了|一点|一口)气/u;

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

  if (utterance.includes(key)) return true;
  if (key === '沉住气') return compoundVerb.test(utterance);

  // A bounded V–O heuristic for short headwords. Keep grammatical particles
  // and negation in the headword itself, rather than treating them as objects.
  const [verb, ...objectChars] = [...key];
  const object = objectChars.join('');
  if (!/^\p{Script=Han}{2,3}$/u.test(key) || /^[不了过着没别就也还]/u.test(object)) return false;
  return new RegExp(`${verb}(?:${insertion}|一${verb})${object}`, 'u').test(utterance);
}

module.exports = { detect };
