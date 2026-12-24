'use strict';

// Builds web/src/words/glossary.json (pinyin + short English for the words a
// learner can tap) and glossary-more.json (rarer words, only loaded when adding
// your own flashcards). Sources and licences: data/vocab/SOURCE.md. Run it again
// after adding many episodes:
//
//   npm pack cedict-json@1.3.20251213 && tar xzf cedict-json-*.tgz     (→ package/cedict.json)
//   curl -LO https://raw.githubusercontent.com/fxsjy/jieba/master/jieba/dict.txt
//   node scripts/build-glossary.js package/cedict.json dict.txt

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'web/src/words');
const MIN_FREQ = 500; // keep any word this common, so new episodes are mostly covered
const MAX_WORD = 8;
const MAX_GLOSS = 70;

// Characters that are mostly family names today: say so first.
const SURNAMES = '刘陈赵吴郑冯蒋沈韩邓袁吕曹魏邹潘葛彭鲁徐郭谢蔡杜贾';
const ALSO_SURNAMES = '王李张周孙江林陆白方高马罗梁宋唐许何朱胡金叶田姜姚夏杨于董程范丁任';

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const hanzi = (s) => /^[\u4e00-\u9fff]+$/.test(s);

const TONES = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' };

/** "hai3 gui1" → "hǎiguī" (apostrophe before a/e/o inside a word). */
function toPinyin(numbered) {
  return numbered
    .split(' ')
    .map((raw, i) => {
      const m = /^([A-Za-zü:]+)([1-5])$/.exec(raw);
      if (!m) return raw;
      const syl = m[1].replace(/u:/g, 'ü').replace(/v/g, 'ü').toLowerCase();
      const tone = Number(m[2]);
      let out = syl;
      if (tone < 5) {
        const at = /a|e/.test(syl)
          ? syl.search(/a|e/)
          : syl.includes('ou')
            ? syl.indexOf('o')
            : syl.search(/[iouü](?=[^iouü]*$)/);
        if (at >= 0) out = syl.slice(0, at) + TONES[syl[at]][tone - 1] + syl.slice(at + 1);
      }
      return i > 0 && /^[aeo]/.test(syl) ? `'${out}` : out;
    })
    .join('');
}

const SKIP =
  /^(CL:|surname |(old |unofficial |archaic |Japanese |nonstandard simplified )?variant of|used in |see |also written|abbr\. for .*\[|erhua variant|\(Tw\)|\(dialect\)|\(old\)|\(archaic\)|\(literary\)|\(Cantonese\)|\(Internet slang\) \(Tw\)|Kangxi|Taiwan pr)|\((archaic|old|literary)\)$|^euphemistic variant/i;

// Mainland Mandarin only (project rule): Taiwan-only words and senses are left out.
const TAIWAN = /\(Tw\b|Taiwanese|Tai-lo/;

function clean(sense) {
  return sense
    .replace(/\((Note:|variant of|colloquial pr\.|abbr\. for|opposite:|e\.g\.)[^()]*(\([^()]*\)[^()]*)*\)/g, '')
    .replace(/,? ?also pr\. \[[^\]]*\]/g, '')
    .replace(/\((Taiwan pr\.|also pr\.|Tw)[^)]*\)/g, '')
    .replace(/[^\s([,;]+\|([^\s[,;)]+)/g, '$1') // 海龜|海龟 → 海龟
    .replace(/\[([a-z0-9:, ]+)\]/gi, (_, p) => ` (${p.split(', ').map(toPinyin).join(', ')})`)
    .replace(/\(bound form\)\s*/g, '')
    .replace(/\bsb\b/g, 'somebody')
    .replace(/\bsth\b/g, 'something')
    .replace(/\s+([;,)])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function shortGloss(senses) {
  const kept = senses.filter((s) => !SKIP.test(s));
  const out = [];
  for (const s of (kept.length ? kept : senses).map(clean).filter(Boolean)) {
    if (out.includes(s)) continue;
    if (out.length && [...out, s].join('; ').length > MAX_GLOSS) break;
    out.push(s);
  }
  return { text: out.join('; '), weak: !kept.length };
}

function build(cedictFile, freqFile) {
  const freq = new Map();
  let total = 0;
  for (const row of fs.readFileSync(freqFile, 'utf8').split('\n')) {
    const [w, f] = row.split(' ');
    if (!f) continue;
    freq.set(w, Number(f));
    total += Number(f);
  }
  const hsk = new Map(readJson(path.join(ROOT, 'data/vocab/hsk30.json')).map((w) => [w.word, w]));
  const overrides = readJson(path.join(ROOT, 'data/vocab/glossary-overrides.json')).words;

  const cedict = new Map();
  for (const e of readJson(cedictFile)) {
    if (!hanzi(e.simplified) || e.simplified.length > MAX_WORD) continue;
    e.english = e.english.filter((sense) => !TAIWAN.test(sense));
    if (!e.english.length) continue;
    if (!cedict.has(e.simplified)) cedict.set(e.simplified, []);
    cedict.get(e.simplified).push(e);
  }

  // Every string of characters that appears in the stories and drills.
  const seen = new Set();
  const scan = (value) => {
    if (typeof value === 'string') {
      for (const run of value.match(/[\u4e00-\u9fff]+/g) ?? []) {
        for (let i = 0; i < run.length; i++) {
          for (let n = 1; n <= MAX_WORD && i + n <= run.length; n++) seen.add(run.slice(i, i + n));
        }
      }
    } else if (value && typeof value === 'object') Object.values(value).forEach(scan);
  };
  for (const file of fs.readdirSync(path.join(ROOT, 'content'), { recursive: true })) {
    if (String(file).endsWith('.json')) scan(readJson(path.join(ROOT, 'content', String(file))));
  }

  const words = {};
  const more = {};
  const candidates = new Set([...cedict.keys(), ...hsk.keys(), ...Object.keys(overrides)]);
  for (const w of [...candidates].sort()) {
    if (!hanzi(w)) continue;
    const f = freq.get(w) ?? 0;
    const forced = overrides[w];
    const main = forced || hsk.has(w) || seen.has(w) || f >= MIN_FREQ;
    if (!main && !(f && cedict.get(w).some((e) => !/^[A-Z]/.test(e.pinyin)))) continue; // no rare names
    const readings = new Map(); // pinyin → { senses, proper }
    for (const e of cedict.get(w) ?? []) {
      const p = toPinyin(e.pinyin);
      const proper = /^[A-Z]/.test(e.pinyin);
      const r = readings.get(p) ?? { senses: [], proper: true };
      // everyday senses before names
      r.senses = proper ? [...r.senses, ...e.english] : [...e.english, ...r.senses];
      r.proper = r.proper && proper;
      readings.set(p, r);
    }
    const official = hsk.get(w);
    let rows = [...readings]
      .map(([p, r]) => ({ p, proper: r.proper, ...shortGloss(r.senses) }))
      .filter((r) => r.text);
    if (rows.some((r) => !r.weak)) rows = rows.filter((r) => !r.weak);
    if (!rows.length && official) {
      rows = [{ p: official.pinyin, ...shortGloss(official.en.split('; ')) }];
    }
    if (official) rows.sort((a, b) => (b.p === official.pinyin) - (a.p === official.pinyin));
    else rows.sort((a, b) => a.proper - b.proper);
    const surname = (cedict.get(w) ?? []).find((e) => e.english.some((x) => /^surname /.test(x)));
    if (w.length === 1 && surname) {
      const r = rows.find((x) => x.p === toPinyin(surname.pinyin));
      if (r && r.weak) r.text = 'a surname';
      else if (r && SURNAMES.includes(w)) r.text = `a surname; ${r.text}`;
      else if (r && ALSO_SURNAMES.includes(w)) r.text += '; also a surname';
    }
    const out = forced ?? rows.slice(0, 3).map((r) => [r.p, r.text]);
    if (!out.length) continue;
    // Words the frequency list doesn't know count as rare, but never cheaper than their parts.
    const cost = -Math.log((f || (w.length > 1 ? 3 : 1)) / total);
    (main ? words : more)[w] = [Math.round(cost * 10) / 10, ...out];
  }
  return { 'glossary.json': words, 'glossary-more.json': more };
}

const [cedictFile, freqFile] = process.argv.slice(2);
if (!cedictFile || !freqFile) {
  console.error('Usage: node scripts/build-glossary.js <cedict.json> <jieba dict.txt>');
  process.exit(1);
}
for (const [name, words] of Object.entries(build(cedictFile, freqFile))) {
  const rows = Object.entries(words).map(([w, e]) => `${JSON.stringify(w)}:${JSON.stringify(e)}`);
  fs.writeFileSync(path.join(OUT, name), `{\n${rows.join(',\n')}\n}\n`);
  console.log(`${name}: ${rows.length} words`);
}
