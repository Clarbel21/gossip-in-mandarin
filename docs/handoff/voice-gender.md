# Fix: character voice gender doesn't match the portrait (Claude)

Branch: `claude/voice-gender` · bug report from Clarine (2026-12-11): "the
picture is a girl but the sound is a man, and the other way around."

## Root cause

The content was already right: every series bible voice (`zh-CN-Xiao*Neural`
= female, `zh-CN-Yun*Neural` = male) matches its portrait in `LOOKS`. The bug
was in browser voice casting (`web/src/tts/voices.ts → assignVoices`):

1. The "exact match" compared `zh-cn-xiaomo` against browser names like
   `Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)`, so it **never
   matched**.
2. The fallback handed out the ranked voice list in cast order with **no idea
   of gender**: cast[0] got the best voice (Xiaoxiao, female), cast[1] the next
   (Yunxi, male), and so on. Any cast whose order didn't happen to alternate
   the same way got crossed voices. 老王 (uni-01 cast[0], male) always spoke
   as Xiaoxiao on Edge.

## What changed

- New `web/src/tts/castVoices.mjs` (pure, tested from node): gender from the
  cast voice id, gender of browser voices by name (Edge/Windows, Apple,
  Chrome), and the casting order:
  exact series voice → unused voice of the same gender → share a same-gender
  voice at a slightly different pitch → unknown-gender voice nudged in pitch →
  only if the device has no voice of that gender, borrow the other one with a
  strong pitch shift (0.6 for men, 1.45 for women).
- `assignVoices` uses it; `usePlayer` and the mission partner apply `pitch`.
- `test/castVoices.test.js`: fails if any character's voice gender differs
  from its portrait, if an episode's cast voice differs from the series
  bible, or if casting gives a wrong-gender voice on simulated Edge, Chrome
  (Windows), Mac and a female-only phone.

## Contract note

No shape change. `cast[].voice` must be a `zh-CN-Xiao*Neural` (female) or
`zh-CN-Yun*Neural` (male) voice matching the portrait; the test enforces it.
New characters need a `LOOKS` entry in `CharacterAvatar.tsx`.

## Limits

- Voices with unknown names (some Android builds expose only "Chinese China")
  get a pitch nudge, not a guaranteed gender.
- A phone with only one female Mandarin voice (older iPhones: Tingting) can
  only fake male voices by pitch. Installing a male voice (iOS: Settings →
  Accessibility → Spoken Content → Voices → Chinese (China) → Li-mu) fixes it.
