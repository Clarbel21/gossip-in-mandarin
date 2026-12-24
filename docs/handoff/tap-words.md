# Tap any word → save → flashcards (Claude, 2026-12-24)

What: every Chinese word in a story line, the transcript and the example sentences can be tapped for pinyin and meaning, saved, and practised as a flashcard. No server; works offline once the app has loaded.

- Lookup: `web/src/words/`. `segment.mjs` splits a line, `glossary.json` holds the meanings (own chunk, ~585 KB gzipped, loaded after start), `WordText.tsx` renders tappable text, `WordSheet.tsx` is the bottom sheet. Words with several readings (得, 还) ask which one fits.
- Tapping a word stops the audio; closing the sheet replays the line. In the transcript, tap the face or the empty part of a row to play it.
- Saved words: `savedWords` in learner state (contracts §6), logic in `savedWords.mjs`. Listed in the 闪卡 tab (see `own-flashcards.md`).
- Flashcards: `screens/Flashcards.tsx`. Due words first, rated into the same schedule as 复盘. If nothing is due, it's free practice and the schedule doesn't move. Due words also show up in 复盘 as quiz questions.
- Server sync accepts `word:` ids and `savedWords`; `gram:` ids were missing from that check and are accepted now too.
- Tests: `test/words.test.js`.

Next: after adding episodes, rebuild the dictionary with `scripts/build-glossary.js`. New lines work without it, but a rare word may split into single characters.
