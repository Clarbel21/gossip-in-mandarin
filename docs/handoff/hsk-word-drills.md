# HSK word drills (Claude, 2026-12-11)

What: 207 HSK 5–6 words the stories don't use (55 HSK 5, 152 HSK 6) now have drills, so the app teaches 100% of both word lists.

- Data: `content/drills/hsk-words.json` (contracts §9). Example sentences written by Claude, original.
- Engine: `buildDrill()` in `web/src/lesson/build.mjs` — recognise each word (meaning + pinyin + audio), then fill it into its example.
- Screen: `web/src/screens/Drills.tsx` (hub per level, 6 new words a set) reached from the Feed card "HSK 词汇练习". Learned words go into 复盘.
- Sync: `server/learnerStore.js` accepts `hsk:` ids.
- Coverage: `node scripts/coverage.js` prints stories and app-overall numbers; `test/drills.test.js` fails if a word has neither.

Next: when new episodes use a drilled word naturally, nothing to do. If HSK lists change, add drills for new leftovers (test tells you which).
