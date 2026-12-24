# Recorded natural voices (Claude)

Branch: `claude/recorded-voices` · asked for by Clarine (2026-12-24): "use pre-recorded natural voices".

- **Recording:** `scripts/voices/` + the `record voices` workflow (manual). See `scripts/voices/README.md`.
- **Player:** `usePlayer` looks up `voices/<seriesId>.json`. If the episode has a recording whose hash matches
  its current text, it plays that file and follows the cues; otherwise it uses device speech exactly as before.
  Speed changes no longer restart the line.
- **Lesson:** story lines play the character's recorded line. Expressions and example sentences are not recorded
  yet and still use the device voice. So do missions, whose replies are not fixed text.
- **Offline:** the service worker keeps every episode opened once (`gim-voices` cache). An edited episode gets a
  new address, and the old take is dropped.
- **Laptop app:** streams the same files from the website; offline it uses the device voice.

No contract change. `cast[].voice` still names the device-speech voice; recorded voices are in
`scripts/voices/cast.json`, and `test/recordings.test.js` checks their gender.

**Delivery:** each line's pace follows its `tone` (`PACE` in `record.py`). Voices were picked for lively intonation, and women's
voices sit at 200 Hz or higher: Clarine found the first take of flat-01 stiff and wants gender to be unmistakable.

**Status:** no show is recorded yet. Once this is merged, run **record voices**; the site uses device voices until then.
