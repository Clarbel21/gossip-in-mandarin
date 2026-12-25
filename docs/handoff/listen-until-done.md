# Microphone keeps listening until you stop talking (Claude, 2026-12-24)

Clarine was cut off mid-sentence in 轮到你了 (and marked wrong) and in 开口任务 (half a sentence was sent).

- `web/src/tts/listen.mjs` runs the browser's speech recognition continuously, starts it again when the browser ends it early, and stops after a silence, when the sentence is complete, or on a tap. Use it for anything new that records.
- Silence that ends a recording: 2.5 s when reading a sentence, 5 s in 开口任务.
- A read-aloud attempt that stopped before about 70% of the sentence isn't graded; the learner is asked to try again.
- The laptop app's second recording method (`api/serverSpeech.ts`) has no silence detection: it stops on a tap, or after 60 s (was 30).
- Tests: `test/listen.test.js` with a fake recogniser. Not tried with a real microphone.

## Graded on the sentence shown (2026-12-25)

Clarine read 说好七点见，他又放我鸽子。 The app heard 说好他又放鸽子 and still praised it, because it only looked for the dictionary form 放鸽子. Reading it perfectly was marked wrong for the same reason (also 摸底 → 摸了一下底 and others).

- `gradeSpoken` in `web/src/lesson/build.mjs` (replaces `saidTerm`/`saidEnough`): under 70% of the sentence heard means ask again, even if the expression was in it; otherwise the expression must be said the way the sentence has it.
- `termInSentence` finds that split form. It is highlighted in the lesson and on flashcards, and the answer card adds "In this sentence: 放我鸽子".
- The practice chat and its live checklist also accept split forms, using the same `detect` as the AI chat.
- Tests: `test/lesson.test.js`, including every read-aloud sentence in the app.
