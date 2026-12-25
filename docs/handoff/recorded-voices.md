# Recorded natural voices (Claude)

Branch: `claude/recorded-voices` · asked for by Clarine (2026-12-24): "use pre-recorded natural voices".

- **Recording:** `scripts/voices/` + the `record voices` workflow (manual). See `scripts/voices/README.md`.
- **Player:** `usePlayer` looks up `voices/<seriesId>.json`. If the episode has a recording whose hash matches
  its current text, it plays that file and follows the cues; otherwise it uses device speech exactly as before.
  Speed changes no longer restart the line.
- **Review, lessons, drills, 表达本, 闪卡, word sheet:** words and example sentences come from `voices/words/` via
  `playRecordedText`. Terms Clarine adds herself use the device voice unless the same word happens to be recorded.
  Mission replies are not fixed text: see `live-chat-voice.md`.
- **Offline:** the service worker keeps every episode opened once (`gim-voices` cache). An edited episode gets a
  new address, and the old take is dropped.
- **Laptop app:** streams the same files from the website; offline it uses the device voice.

No contract change. `cast[].voice` still names the device-speech voice; recorded voices are in
`scripts/voices/cast.json`, and `test/recordings.test.js` checks their gender.

**Voices:** Clarine rejected ready-made voices as too old, so each of the 24 was designed from the character's age and
personality with Qwen3-TTS: the young sound young, and 周姐, 三姨, 老陈, 老赵 and 刘阿姨 older. She approved them on
2026-12-24. Every line is checked by a speech recogniser before it is kept.

**Status:** merged 2026-12-24, then recorded with **record voices** (all shows). An episode without a recording keeps the device voice.
