#!/usr/bin/env node
'use strict';

// Talk to the speaking-mission partner in the terminal (needs LLM_API_KEY in .env).
//
//   node scripts/try-mission.js office-01 1                 # interactive: type your answers
//   node scripts/try-mission.js office-01 1 --say "我会先沉住气……" --say "……"   # scripted
//
// Prints the partner's reply, which mustUse expressions you used, the nudge,
// and the "a native would say…" upgrade for each turn.

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const config = require('../server/config');
const { startMission, missionTurn } = require('../server/agents/missionPartner');

const ROOT = path.join(__dirname, '..');
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));

function termsFromEarlierEpisodes(seriesId, n) {
  const map = {};
  for (let i = 1; i < n; i++) {
    const f = path.join(ROOT, 'content/episodes', seriesId, `${String(i).padStart(3, '0')}.json`);
    if (fs.existsSync(f)) for (const t of JSON.parse(fs.readFileSync(f, 'utf8')).targets) map[t.id] = t.term;
  }
  return map;
}

async function main() {
  const args = process.argv.slice(2);
  const [seriesId, nArg] = args;
  const n = Number(nArg);
  const scripted = args.flatMap((a, i) => (a === '--say' ? [args[i + 1]] : [])).filter(Boolean);
  if (!seriesId || !Number.isInteger(n)) {
    console.error('usage: node scripts/try-mission.js <seriesId> <episodeNumber> [--say "..."]...');
    process.exit(2);
  }
  if (!config.llmConfigured) {
    console.error('LLM_API_KEY is not set. Copy .env.example to .env and add a key.');
    process.exit(2);
  }

  const series = readJson(`content/series/${seriesId}.json`);
  const episode = readJson(`content/episodes/${seriesId}/${String(n).padStart(3, '0')}.json`);
  const termsById = termsFromEarlierEpisodes(seriesId, n);
  const open = startMission({ episode, series, termsById });

  console.log(`\n${episode.title} · 开口任务 · 必用：${open.mustUse.map((m) => m.term).join('、')}`);
  console.log(`\n${open.partner.name}：${open.reply}\n   (${open.replyEn})`);
  console.log(`   💡 可以这样开头：${open.starter}\n`);

  const history = [{ role: 'partner', text: open.reply }];
  const rl = scripted.length ? null : readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = () => (rl ? new Promise((r) => rl.question('你：', r)) : Promise.resolve(scripted.shift()));
  const termOf = new Map(open.mustUse.map((m) => [m.id, m.term]));

  for (;;) {
    const said = await ask();
    if (said === undefined || said === null || /^(q|quit|exit)$/i.test(said.trim())) break;
    if (!rl) console.log(`你：${said}`);
    const t = await missionTurn({ episode, series, history, userText: said, termsById });
    history.push({ role: 'user', text: said }, { role: 'partner', text: t.reply });

    console.log(`\n${t.partner.name}：${t.reply}\n   (${t.replyEn})`);
    const used = t.usedSoFar.map((id) => `✅ ${termOf.get(id)}`);
    const missing = t.stillMissing.map((id) => `⬜ ${termOf.get(id)}`);
    console.log(`   ${[...used, ...missing].join('  ')}${t.notChinese ? '   (用中文说哦)' : ''}`);
    if (t.upgrade) console.log(`   🗣 母语者会说：「${t.upgrade.better}」 ← 你说的「${t.upgrade.heard}」  ${t.upgrade.why}`);
    if (t.nudge) console.log(`   👉 ${t.nudge}`);
    if (t.fallback) console.log('   (LLM failed, fallback reply)');
    console.log('');
    if (t.done) {
      console.log(t.stillMissing.length ? '任务结束，还有表达没用上，下次再练！' : '🎉 任务完成！');
      break;
    }
  }
  if (rl) rl.close();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
