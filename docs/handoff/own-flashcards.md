# 闪卡 tab: own words + Anki-style review (Claude, 2026-12-24)

What: flashcards have their own tab. It holds words tapped in stories and terms Clarine adds from class, chats or shows. One deck and one schedule, stored as `savedWords` (contracts §6).

- `screens/Cards.tsx`: deck list, search (from 9 cards), edit, remove.
- `screens/AddCards.tsx`: type one term or paste a list. Parsing is in `words/parseCards.mjs`: `词`, `词 = meaning`, `词 pinyin meaning`, several terms split by 、, or a tab-separated Anki/Excel text export. The dictionary fills in pinyin and meaning, and everything can be edited. Terms without a meaning stay on the page.
- `loadFullGlossary()` fetches `glossary-more.json` (about 1.4 MB gzipped) only when the add form opens.
- `screens/Flashcards.tsx`: 忘了 / 有点难 / 记得 / 很简单, each showing when the card comes back. A forgotten card repeats in the same round, then is due tomorrow. With nothing due it's free practice and the schedule doesn't move.
- Tests: `test/words.test.js`.

Not done: Anki `.apkg` import, separate decks.

**One-off fix (2026-12-24):** `clearGptSentences` blanks cards whose sentence is only "GPT", at Clarine's request. It runs when the app loads; remove it once her devices have opened the app.
