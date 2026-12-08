# Handoff: phone app polish (follow-up to T4.2)

Owner: Claude. Makes the installed home-screen app behave like a native app.

## What changed
- **Back button / swipe** (`web/src/App.tsx`): screens push one history entry, so Android back and the iOS edge swipe go one screen back (player → feed, mission → 表达本, 详细进度 → 我的) instead of closing the app. Back on the feed leaves the app as usual. `PARENT` maps each screen to where back goes.
- **Scroll resets** to the top on every screen change.
- **Offline / update strip**: "离线中" while offline; "有新版本 · 点一下更新" when a new service worker takes over (`gim:update` event from `main.tsx`), so code never swaps mid-episode. `main.tsx` checks for updates whenever the app returns to the foreground and asks for persistent storage.
- **Service worker** (`web/public/sw.js`, cache `gim-v2`): hashed `assets/` cache-first; pages, manifest and icons network-first (the manifest used to be cached forever); only `ok` responses are cached; old daily `index-*.js/css` bundles are pruned (they piled up ~1 MB per nightly build). `/api` still never touched.
- **Screen stays on while an episode plays** (Wake Lock in `usePlayer.ts`): phones stopped speech when the screen locked.
- **Progress backup** (`ProgressSync.tsx`): 导出备份 / 导入备份 as a JSON file (share sheet on phones). Import merges with `mergeLearner`, never overwrites. Fixes "iPhone home-screen app has separate progress from Safari" and moves progress between phone and laptop without the sync server.
- **Missions**: the practice-mode note shows from the start on the web build; if the laptop server can't be reached the mission falls back to the practice partner instead of hanging; a failed start shows a message.
- **Bug fixes**: 表达本 never showed 「这期任务完成了」 (`missionDone` was never set). The 朗读例句 button now uses a mainland Mandarin voice (`zhVoices()`), not the browser default.
- **Mobile CSS**: safe-area padding (notch/landscape), no rubber-band page bounce, no tap flash or double-tap zoom on buttons, text-size-adjust; meta tags for Android/iOS standalone; manifest `id` + category.

## Not done (ideas)
- iOS splash images (`apple-touch-startup-image`) need one PNG per device size.
- Back gesture does not close the expression bottom sheet; tapping outside still does.
