# Live chat voice

Clarine (2026-12-25): the AI chat still spoke with the robotic device voice, and only free options are welcome.
Paratera has no speech models; Aliyun charges. So the voice model runs in the browser: see
`scripts/voices/live/README.md`.

- On a computer, opening 开口任务 downloads the voice once (about 190 MB) with no tap: Clarine found a button and
  steps "too much work". On a phone there is a button, because of mobile data. After that replies, and 再听一遍, use it.
- `web/public/sw.js` now adds two headers that make the page "cross-origin isolated", which lets the model use several
  threads (first words after about 3 s instead of 5–7 s on a slow 4-core machine). Side effect to remember: images,
  audio or frames from other sites load without cookies, and pop-ups can't talk back to the page.
- Replies are spoken sentence by sentence; a take whose length can't be right is made once more.
- Not checked by ear on a phone. A phone may be too slow, and then the device voice takes over after 15 s.
