# 我的 page redesign (Claude, 2026-12-25)

- `screens/Profile.tsx`: hero with the chosen character, streak week, stats, review nudge, HSK road, medals. `AvatarPicker.tsx`, `Settings.tsx` and the AI chat page are their own screens; `ProgressSync.tsx` is now the backup part of 设置.
- `progress/medals.mjs`: six medals from the learner state. Add a medal there and its face in `components/Medal.tsx`.
- `nextLevel` in `progress/model.mjs`: the counts still missing for the next level. The old bar only showed the level itself, so it never moved.
- Level-up signal B (听得轻松) could never pass, because nothing asked for the rating in `docs/levels.md` §4. The end of an episode now does ("听懂了多少？", optional). When all four signals hold, the road shows 升到 HSK N.
- `liveStreak()` in `state/day.mjs`: a streak shows as 0 once a day was missed, on every screen. It used to keep the old number until the next lesson.
- New optional learner fields `avatar` and `bestStreak` (contracts §6), accepted by `server/learnerStore.js`.
