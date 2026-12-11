# T6.2 · Path home + quiz review (Claude)

PR B of the Duolingo-style plan (Clarine chose "steps 1–4, two PRs" on 2026-12-11). Builds on T6.1 (lessons, XP).

## What changed
- **Home path** (`web/src/screens/Feed.tsx`): the big "continue" card and flat episode list are replaced by a coloured series banner (听完 x / y 期 + 继续) and a winding path of episode stops. Done = check, current = star with a "继续听" bubble (scrolled into view), later = locked. Tapping a stop opens a small card: 开始 / 再听一遍, or for a locked stop "先听完前面的剧集来解锁" with a "直接听这一期" escape (nothing is hard-locked). A cast avatar sits beside every 4th stop; it picks up the real character art when it lands.
- **Quiz review** (`web/src/screens/Review.tsx`): due expressions come back as exercises (fill the blank in the example, pick the meaning, pick the Chinese), max 15 per session, graded automatically: right → 记得, wrong → 忘了 (due again today). Same screen as the lesson (`Lesson` now takes `items` + `cast` + `mode`), XP on finish, tab bar hidden while quizzing.
- `buildReview` in `web/src/lesson/build.mjs`, tested in `test/lesson.test.js`.
