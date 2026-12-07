# Fix: episode playback stalling mid-story (Zcode)

Branch: `zcode/fix-player-stall` · bug report from Clarine: "the app can
suddenly get stuck in the middle and stop before the story ends."

## Root causes

1. **Chromium's silent synthesis freeze.** After ~15s of continuous speech,
   Chrome/Edge can freeze the current utterance without firing `onend` or
   `onerror`. The old player had no recovery for that: nothing advanced, the
   button stayed on 暂停 forever — the exact "stuck in the middle" symptom.
   Longer lines (the 28-line episodes have 30–50-char lines) hit it most.
2. **One utterance error killed the whole episode.** `onerror` stopped
   playback entirely instead of recovering.

## What changed (`web/src/tts/usePlayer.ts` only)

- **Per-line stall watchdog**: estimated duration (`chars × ~700ms ÷ rate`,
  15s floor). If a line neither ends nor errors within that, cancel and
  **retry the same line** (up to 2 retries), then **skip to the next line** —
  the episode always keeps going.
- **Chromium freeze workaround**: while actively speaking (never while the
  user paused), `speechSynthesis.resume()` is called every 7s — the standard
  remedy for the 15s freeze; a no-op when not frozen.
- **onerror recovery**: retry the line, then advance — no more full stop.
- All timers session-guarded; a stale `onend` from a cancelled attempt can't
  double-advance (per-utterance token).

## Verified

- `tsc -b && vite build` green; `npm test` green.
- End-to-end with a mocked speech engine that **hangs on every utterance**
  (simulating the freeze): debug trace shows
  `attempt 0 → (watchdog) → attempt 1 → attempt 2 → skip`, and normal lines /
  normal engines still advance line-by-line to the finish. With real voices
  nothing changes perceptibly — the watchdog only fires when Chromium froze.

## For reviewers

- `MAX_ATTEMPTS = 3` and the 700ms/char estimate are conservative; a line
  that still fails after ~1 minute of retries is skipped with the episode
  continuing, which matches the report's priority (story never dies).
