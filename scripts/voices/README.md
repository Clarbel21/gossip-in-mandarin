# Recorded voices

Episodes are read by [Qwen3-TTS](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base) 1.7B, an open
text-to-speech model (Apache 2.0). It runs offline on an ordinary CPU: no key, no quota, nothing sent anywhere.

**To record:** GitHub → Actions → **record voices** → Run workflow → pick a show or `all`. Only new or changed
episodes are recorded, then the site is republished. If a batch fails, run it again: it picks up what is missing.

| File | What it does |
|---|---|
| `cast.json` | each character: gender, the description their voice was made from, and what their clip says |
| `refs/<id>.flac` | the character's reference clip; every line is spoken in this voice |
| `record.py` | records and checks episodes, words and example sentences |

**Words and example sentences** (复盘, 表达本, 闪卡, HSK drills, lessons): run the workflow with `words`, or `all`. Each
text is one file, `words/<hash of the text>.m4a`, so the app needs no list: it asks for a text and uses the device
voice if there is no file. A story word is said by the character who uses it; drill words go round the whole cast.
Single words must also have the right tones and are slowed down a little. Edit a text and it needs recording again.

**Checks:** a speech recogniser (SenseVoice) listens to every line, and the voice is compared with the reference
clip. A line with missing or extra words, or in the wrong voice, is recorded again, up to three times. Lines that
never passed are listed under `listenAgain` in `<series>/<NNN>.json` on the `voices` branch.

**Redo one episode:** delete its `.m4a` on the `voices` branch and run the workflow. **Redo everything:** raise the
last number of `SETTINGS` in `record.py`.

**A new character, or a new voice for one:** write a description (age, gender, tone, personality) and make a clip of
5–8 seconds with [the VoiceDesign model](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign):
`Qwen3TTSModel.from_pretrained(...).generate_voice_design(text=..., instruct=..., language="Chinese")`. Make a few,
keep the best, save it in `refs/` and fill in `cast.json`. `npm test` fails until a new character has both. Only
episodes with that character are recorded again.

**Where the audio lives:** on the `voices` branch, one AAC file per episode (about 1 MB) plus one index per show.
`pages.yml` copies it into the site. It is kept off `main` so clones stay small.
