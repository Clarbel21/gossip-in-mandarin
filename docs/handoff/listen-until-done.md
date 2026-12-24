# Microphone keeps listening until you stop talking (Claude, 2026-12-24)

Clarine was cut off mid-sentence in 轮到你了 (and marked wrong) and in 开口任务 (half a sentence was sent).

- `web/src/tts/listen.mjs` runs the browser's speech recognition continuously, starts it again when the browser ends it early, and stops after a silence, when the sentence is complete, or on a tap. Use it for anything new that records.
- Silence that ends a recording: 2.5 s when reading a sentence, 5 s in 开口任务.
- A read-aloud attempt that stopped before about 70% of the sentence isn't graded; the learner is asked to try again.
- The laptop app's second recording method (`api/serverSpeech.ts`) has no silence detection: it stops on a tap, or after 60 s (was 30).
- Tests: `test/listen.test.js` with a fake recogniser. Not tried with a real microphone.
