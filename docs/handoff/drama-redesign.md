# Drama redesign with Clarine's characters (Claude, 2026-12-24)

What: the whole web app in a grown-up look built around Clarine's 24 characters (six moods each). Guide: `docs/design/README.md`.

- `components/CharacterAvatar.tsx`: `Scene`, `CharacterBust`, `CharacterAvatar`. The old SVG placeholder faces are gone. Pictures load when first shown and are then cached by the service worker, so an episode never opened online has no pictures offline.
- Home: poster, continue button, goal, plain episode list. It opens on the show heard last. Any episode can be opened; there are no locks.
- Episode: talking faces are timed, not lip-synced to the sound. They run while `usePlayer` says it is playing, so recorded voices (PR 98) work with them unchanged.
- `lesson/guess.mjs`: one "guess the next line" stop per episode. The answer is the real next line; the wrong options are the same character's lines from other episodes. No XP, can be skipped. Tests: `test/guess.test.js`.
- Exercises: `buildLesson` now sets `speaker` on the meaning, term and speak items too, and the feedback sheet shows the usage note.
- The 拼音 button only shows when a line has `pinyin`; no episode has it yet (tapping a word still gives its pinyin).
