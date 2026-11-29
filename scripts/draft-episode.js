#!/usr/bin/env node
'use strict';

// Draft one episode with the real LLM pipeline (needs LLM_API_KEY in .env).
//
//   node scripts/draft-episode.js uni-01 1            # print result, write nothing
//   node scripts/draft-episode.js uni-01 1 --write    # also save content/episodes/uni-01/001.json
//
// Uses the HSK grader (server/grading, T0.6) for the difficulty gate when it
// exists; otherwise the gate is reported as "not checked".

const fs = require('fs');
const path = require('path');
const config = require('../server/config');
const { writeEpisode } = require('../server/agents/episodeWriter');

const ROOT = path.join(__dirname, '..');

function loadGrader() {
  try {
    return require('../server/grading').loadGrader();
  } catch (e) {
    console.warn(`(grader not available: ${e.message.split('\n')[0]})`);
    return null;
  }
}

async function main() {
  const [seriesId, nArg] = process.argv.slice(2);
  const write = process.argv.includes('--write');
  const n = Number(nArg);
  if (!seriesId || !Number.isInteger(n) || n < 1) {
    console.error('usage: node scripts/draft-episode.js <seriesId> <episodeNumber> [--write]');
    process.exit(2);
  }
  if (!config.llmConfigured) {
    console.error('LLM_API_KEY is not set. Copy .env.example to .env and add a key.');
    process.exit(2);
  }

  const series = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/series', `${seriesId}.json`), 'utf8'));
  const dir = path.join(ROOT, 'content/episodes', seriesId);
  const prevFile = path.join(dir, `${String(n - 1).padStart(3, '0')}.json`);
  const previous = n > 1 && fs.existsSync(prevFile) ? JSON.parse(fs.readFileSync(prevFile, 'utf8')) : null;

  // Until learner state exists server-side, review = this series' earlier targets.
  const review = [];
  for (let i = 1; i < n; i++) {
    const f = path.join(dir, `${String(i).padStart(3, '0')}.json`);
    if (fs.existsSync(f)) review.push(...JSON.parse(fs.readFileSync(f, 'utf8')).targets);
  }

  const grader = loadGrader();
  const t0 = Date.now();
  const out = await writeEpisode({
    series,
    n,
    previous,
    review: review.slice(-5),
    known: review.map((r) => r.id),
    grade: grader,
  });

  const ep = out.episode;
  console.log(`\n${ep.id} · ${ep.title} · HSK ${ep.level} · ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  for (const l of ep.lines) {
    const name = (ep.cast.find((c) => c.id === l.speaker) || {}).name || l.speaker;
    console.log(`  ${name}：${l.text}${l.targets ? `   [${l.targets.join(', ')}]` : ''}`);
  }
  console.log(`\nnew: ${ep.targets.map((t) => t.term).join(' · ')}`);
  console.log(`review: ${ep.reviewTargets.join(' · ') || '-'}`);
  console.log(`mission: ${ep.mission.question}`);
  console.log(`editor changed ${out.edits.filter((e) => e.after).length} line(s)`);
  console.log(`schema: ${out.validation.ok ? 'OK' : `FAIL\n  ${out.validation.errors.join('\n  ')}`}`);
  console.log(`difficulty gate: ${out.gate.ok === null ? `not checked (${out.gate.reason})` : out.gate.ok ? `OK (${out.gate.share.toFixed(3)})` : `FAIL: ${out.gate.reason}`}`);

  if (write) {
    if (!out.validation.ok) {
      console.error('not writing: episode is invalid');
      process.exit(1);
    }
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${String(n).padStart(3, '0')}.json`);
    fs.writeFileSync(file, `${JSON.stringify(ep, null, 2)}\n`);
    console.log(`wrote ${path.relative(ROOT, file)}`);
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
