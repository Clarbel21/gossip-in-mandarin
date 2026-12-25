# Live voice for AI chat replies

The partner's replies in 开口任务 are written on the spot, so they can't be recorded in advance. The app can speak them
in the characters' story voices with a small model that runs **inside the learner's browser**: free, no key, and the
text never leaves the device. It is a one-time download of about 190 MB. A computer fetches it by itself when
开口任务 opens; on a phone, which may be on mobile data, the learner taps a button.
Until then, and whenever it fails or needs more than 15 seconds to start, the device voice speaks.

- Model: [MOSS-TTS-Nano](https://github.com/OpenMOSS/MOSS-TTS-Nano) (OpenMOSS, Apache 2.0), copying the clips in `../refs`.
- App side: `web/src/tts/live/` (`text.mjs` prepares the text, `worker.ts` runs the model, `liveVoice.ts` plays it).
- Files: `live/v1/` on the `voices` branch, published by `pages.yml` with the recordings.

**Build the files** (again after adding a character or changing a clip in `refs/`):

1. Download the `.onnx`, `.data`, `.json` and `tokenizer.model` files of
   [MOSS-TTS-Nano-100M-ONNX](https://huggingface.co/OpenMOSS-Team/MOSS-TTS-Nano-100M-ONNX) and
   [MOSS-Audio-Tokenizer-Nano-ONNX](https://huggingface.co/OpenMOSS-Team/MOSS-Audio-Tokenizer-Nano-ONNX) into
   `models/<repo name>/`.
2. `pip install -r scripts/voices/live/requirements.txt`, then `python scripts/voices/live/build.py models out`.
3. Put `out/` on the `voices` branch as a **new** folder, `live/v2/`, and change `v1` in `liveVoice.ts` (address and
   cache name). Devices keep what they downloaded, so changed files in the same folder would never reach them.
