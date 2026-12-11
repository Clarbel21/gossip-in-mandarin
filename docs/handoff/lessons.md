# T6.1 · Lesson after each episode (Claude)

Clarine asked for the app to feel like a real Duolingo-style app (2026-12-11). This is PR A of two: the lesson loop and XP. PR B (T6.2) adds a path-style home screen and quiz-style review.

## What changed
- **Lesson screen** (`web/src/screens/Lesson.tsx`): after "听完了" → 开始练习, 8–14 bite-size exercises built from the episode's own lines:
  pick the meaning, pick the Chinese, fill the blank in a real line, listen and pick the line, what does this line mean, build the sentence from word tiles, say it out loud.
  Instant green/red answer bar, the correct answer on a miss, wrong items come back at the end, combo badge, sound toggle. The tab bar is hidden during a lesson.
- **Builder** (`web/src/lesson/build.mjs` + `.d.mts`): pure functions, seeded PRNG, tested in `test/lesson.test.js` against every episode. Word tiles use `Intl.Segmenter`, keep cast names and expressions whole and never glue across a comma.
- **Speaking item**: uses browser speech recognition (shared now in `web/src/tts/recognition.ts`, also used by Mission). If recognition can't run (Chrome on a network that blocks Google), "我读出来了" counts it and "现在不方便说" skips it without penalty.
- **Sounds/vibration** (`web/src/lesson/sfx.ts`): Web Audio tones, no sound files, no CDN. Mute is remembered in `localStorage` (`gim:sound-off`).
- **XP** (contract change, optional field): `learner.xp = { total, byDay, dailyGoal? }`. 10 XP per lesson, +1 per first-try correct, +5 for a perfect run. A lesson also counts as a streak day. Schema in `server/learnerStore.js`, merge in `web/src/state/mergeLearner.mjs`, documented in `docs/contracts.md` §6.
- **SRS**: each practised expression is graded after the lesson (right first time → 记得, missed → 有点难).
- **Home**: XP pill, daily goal ring (XP today / 30) in place of the review ring; due count still shown.

## Not in this PR
- Character art (separate thread; `CharacterAvatar` still picks up PNGs from `web/src/assets/characters/<id>/<mood>.png`).
- Voice gender per character (separate thread). The lesson uses `assignVoices`, so it gets that fix for free.
