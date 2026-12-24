# Recorded voices

Episodes are read by [Kokoro v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh), an open
text-to-speech model (Apache 2.0, mainland Mandarin). It runs offline on an ordinary CPU: no key, no
quota, nothing sent anywhere.

**To record a show:** GitHub → Actions → **record voices** → Run workflow → pick the show. Only new or
changed episodes are recorded, then the site is republished.

| File | What it does |
|---|---|
| `cast.json` | which voice each character has |
| `readings.json` | words the model would misread, with the right pinyin (5 = neutral tone) |
| `pronounce.py` | text → sounds; `python pronounce.py "你得走了"` shows the result |
| `record.py` | makes the audio |
| `tokens.txt` | the model's sound list (from sherpa-onnx's copy of the same model) |

**A word sounds wrong?** Add it to `words` in `readings.json`, raise the last number of `SETTINGS` in
`record.py` (or delete that episode's `.m4a` on the `voices` branch), and run the workflow again.

**A new character** needs a line in `cast.json`; `npm test` fails until it has one. New English words need a
line in `readings.json`; the recorder stops and names the word.

**Where the audio lives:** on the `voices` branch, one AAC file per episode (about 0.7 MB) plus one index
per show. `pages.yml` copies it into the site. It is kept off `main` so clones stay small.

Run it locally: `pip install -r requirements.txt`, download the two model files named in
`.github/workflows/voices.yml`, then `python record.py --series flat-01 --out voices --model <folder>`.
