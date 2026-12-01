#!/usr/bin/env node
'use strict';

// T0.8: read-only coverage check for private HSK 6 class notes.
// No class text, filenames, keys, or network calls live in this file.
// If the private data is not present, the script exits 0 with one short note.

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PRIVATE_ROOT = path.join(ROOT, 'data', 'private');
const NOTES_FILE = path.join(PRIVATE_ROOT, 'hsk6_class_notes.json');
const SPOKEN_FILE = path.join(ROOT, 'data', 'curriculum', 'spoken.json');
const EPISODES_ROOT = path.join(ROOT, 'content', 'episodes');
const QUIET_NOTE = 'T0.8: private HSK 6 notes not present; nothing to report.';

function quiet(reason) {
  process.stdout.write(`${reason || QUIET_NOTE}\n`);
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function norm(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[\p{P}\p{S}\s]/gu, '')
    .toLowerCase();
}

function nameParts(value) {
  const name = String(value ?? '');
  const parts = name.split(/[—\-–~～]+/u).map(norm).filter(Boolean);
  return parts.length ? parts : [norm(name)];
}

function walkJson(root) {
  const found = [];
  if (!fs.existsSync(root)) return found;
  const stack = [root];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile() && entry.name.endsWith('.json')) found.push(full);
    }
  }
  return found.sort();
}

function loadEpisodes() {
  return walkJson(EPISODES_ROOT)
    .map((file) => ({ file, data: readJson(file) }))
    .filter(({ data }) => data && typeof data === 'object')
    .map(({ file, data }) => {
      const targets = Array.isArray(data.targets) ? data.targets : [];
      const lines = Array.isArray(data.lines) ? data.lines : [];
      const mission = data.mission && typeof data.mission === 'object' ? data.mission : {};
      const text = [
        ...lines.map((line) => line && line.text),
        mission.question,
        mission.questionEn,
        mission.starter,
      ]
        .filter(Boolean)
        .join(' ');
      return {
        id: String(data.id ?? path.basename(file, '.json')),
        termIds: new Set(targets.map((target) => norm(target && target.id)).filter(Boolean)),
        termNames: new Set(targets.map((target) => norm(target && target.term)).filter(Boolean)),
        grammarRefs: new Set(
          targets.map((target) => target && target.grammarRef).filter(Boolean).map(String),
        ),
        text: norm(text),
      };
    });
}

function loadSpoken() {
  const data = readJson(SPOKEN_FILE);
  if (!Array.isArray(data)) throw new Error('Public spoken data is not readable.');
  return data.filter((entry) => entry && typeof entry === 'object');
}

function hasTerm(episode, key) {
  if (episode.termIds.has(key) || episode.termNames.has(key)) return true;
  return key.length >= 2 && episode.text.includes(key);
}

function hasName(episode, parts) {
  if (parts.some((part) => episode.grammarRefs.has(part))) return true;
  return parts.some((part) => part.length >= 2 && episode.text.includes(part));
}

function spokenForTerm(spoken, key) {
  return spoken.filter((entry) => norm(entry.term) === key).map((entry) => entry.id);
}

function spokenForName(spoken, parts) {
  return spoken
    .filter((entry) => {
      if (entry.grammarRef && parts.includes(String(entry.grammarRef))) return true;
      const haystack = norm([entry.meaningZh, entry.usageNote].filter(Boolean).join(' '));
      return parts.some((part) => part.length >= 2 && haystack.includes(part));
    })
    .map((entry) => entry.id);
}

function describe(item) {
  const label = item.word || item.name || '(unnamed)';
  const detail = item.pinyin ? ` (${item.pinyin})` : '';
  return `- ${label}${detail} - ${item.source || 'source not recorded'}`;
}

function section(title, items) {
  const lines = [`### ${title}`, ''];
  if (!items.length) lines.push('(none)');
  else lines.push(...items.map(describe));
  lines.push('');
  return lines;
}

function buildReport(notes, spoken, episodes) {
  const vocab = Array.isArray(notes.vocab) ? notes.vocab.filter((x) => x && (x.word || x.term)) : [];
  const grammar = Array.isArray(notes.grammar)
    ? notes.grammar.filter((x) => x && (x.name || x.word))
    : [];

  const vocabSpoken = [];
  const vocabEpisodes = [];
  const vocabMissing = [];
  for (const item of vocab) {
    const key = norm(item.word || item.term);
    const inSpoken = spokenForTerm(spoken, key);
    const inEpisodes = episodes.filter((episode) => hasTerm(episode, key));
    const tagged = { ...item, source: `${item.source || 'source not recorded'}; spoken: ${inSpoken.join(', ') || 'no'}` };
    if (inSpoken.length) vocabSpoken.push(tagged);
    if (inEpisodes.length) {
      vocabEpisodes.push({
        ...item,
        source: `${item.source || 'source not recorded'}; episodes: ${inEpisodes.map((e) => e.id).join(', ')}`,
      });
    }
    if (!inSpoken.length && !inEpisodes.length) vocabMissing.push(item);
  }

  const grammarSpoken = [];
  const grammarEpisodes = [];
  const grammarMissing = [];
  for (const item of grammar) {
    const parts = nameParts(item.name || item.word);
    const inSpoken = spokenForName(spoken, parts);
    const inEpisodes = episodes.filter((episode) => hasName(episode, parts));
    if (inSpoken.length) {
      grammarSpoken.push({
        ...item,
        source: `${item.source || 'source not recorded'}; spoken: ${inSpoken.join(', ') || 'no'}`,
      });
    }
    if (inEpisodes.length) {
      grammarEpisodes.push({
        ...item,
        source: `${item.source || 'source not recorded'}; episodes: ${inEpisodes.map((e) => e.id).join(', ')}`,
      });
    }
    if (!inSpoken.length && !inEpisodes.length) grammarMissing.push(item);
  }

  const lines = [
    '# Private HSK 6 coverage',
    '',
    `Generated locally from ${NOTES_FILE.replace(ROOT + path.sep, '')}.`,
    `Compared against ${spoken.length} spoken expressions and ${episodes.length} episodes.`,
    '',
    '## Summary',
    '',
    `| Item type | Total | In spoken data | In episodes | Not covered yet |`,
    `|---|---:|---:|---:|---:|`,
    `| Words | ${vocab.length} | ${vocabSpoken.length} | ${vocabEpisodes.length} | ${vocabMissing.length} |`,
    `| Grammar / usage | ${grammar.length} | ${grammarSpoken.length} | ${grammarEpisodes.length} | ${grammarMissing.length} |`,
    '',
    'Covered items may appear in both columns. Only the last column needs new content.',
    '',
    '## Words',
    '',
    ...section('Already in spoken data', vocabSpoken),
    ...section('Already in episodes', vocabEpisodes),
    ...section('Not covered yet - prefer these in generation', vocabMissing),
    '## Grammar and usage',
    '',
    ...section('Already in spoken data', grammarSpoken),
    ...section('Already in episodes', grammarEpisodes),
    ...section('Not covered yet - prefer these in generation', grammarMissing),
  ];
  return `${lines.join('\n')}\n`;
}

function resolveOut(value) {
  const target = path.resolve(process.cwd(), value);
  const rel = path.relative(PRIVATE_ROOT, target);
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('--out must point inside data/private/');
  }
  return target;
}

function parseArgs(argv) {
  const args = { out: null };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--out' && argv[i + 1]) {
      args.out = resolveOut(argv[++i]);
    } else if (argv[i] === '--help' || argv[i] === '-h') {
      args.help = true;
    } else {
      throw new Error(`Unknown argument: ${argv[i]}`);
    }
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    process.stdout.write('Usage: node scripts/private-hsk6-check.js [--out data/private/reports/hsk6.md]\n');
    return;
  }
  if (!fs.existsSync(PRIVATE_ROOT)) {
    quiet();
    return;
  }
  const notes = readJson(NOTES_FILE);
  if (!notes || typeof notes !== 'object') {
    quiet('T0.8: private HSK 6 notes are not readable; nothing to report.');
    return;
  }
  const report = buildReport(notes, loadSpoken(), loadEpisodes());
  if (args.out) {
    fs.mkdirSync(path.dirname(args.out), { recursive: true });
    fs.writeFileSync(args.out, report, 'utf8');
    process.stdout.write(`Wrote ${path.relative(ROOT, args.out)}\n`);
  } else {
    process.stdout.write(report);
  }
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error && error.message ? error.message : String(error)}\n`);
  process.exitCode = 1;
}
