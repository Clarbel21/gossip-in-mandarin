"""Record episodes as natural Mandarin speech with Qwen3-TTS (Apache 2.0, runs offline, no key).

    python record.py --out voices --todo all                  which episodes need recording, as JSON batches
    python record.py --out voices --model model --asr asr flat-01/001 flat-01/002
    python record.py --out voices --index                     refresh the list the app reads

Each episode becomes <out>/<seriesId>/<NNN>.m4a plus a small <NNN>.json that says
where each line starts. --index gathers those into <out>/<seriesId>.json.
Every line is listened to by a speech recogniser and recorded again when words
are missing, added or in the wrong voice. Needs ffmpeg. See README.md.
"""
import argparse
import hashlib
import json
import re
import subprocess
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
EPISODES = HERE.parents[1] / "content/episodes"
CAST = json.loads((HERE / "cast.json").read_text(encoding="utf8"))
RATE = 24000
MIN_GAP = 0.25  # seconds between lines when the script asks for less
LEVEL = 0.08  # RMS every line is brought to, so no character is louder than another
BATCH = 16  # lines spoken at once; half that on computers that need the big number format
RETRIES = 3
SAME_VOICE = 0.97  # speaker similarity to the reference clip; good takes score 0.985 and up
EPISODES_PER_JOB = 6
SETTINGS = "qwen3-tts-1.7b/1"  # bump the last number to re-record everything
DIGITS = "零一二三四五六七八九"


# --- which episodes need recording ------------------------------------------
def text_hash(lines):
    """FNV-1a over UTF-16 units of the spoken script. Same as scriptHash() in web/src/tts/recordingCues.mjs."""
    h = 0x811C9DC5
    data = "\n".join(f'{l["speaker"]}:{l["text"]}' for l in lines).encode("utf-16-le")
    for i in range(0, len(data), 2):
        h = ((h ^ (data[i] | data[i + 1] << 8)) * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


def load(path):
    return json.loads(path.read_text(encoding="utf8"))


def made_from(episode):
    clips = {s: hashlib.sha256((HERE / f"refs/{s}.flac").read_bytes()).hexdigest()[:12]
             for s in sorted({l["speaker"] for l in episode["lines"]})}
    pauses = [l.get("pauseAfterMs") or 0 for l in episode["lines"]]
    return [text_hash(episode["lines"]), clips, pauses, SETTINGS]


def is_recorded(name, episode, out):
    note = out / f"{name}.json"
    return note.exists() and (out / f"{name}.m4a").exists() and load(note)["madeFrom"] == made_from(episode)


def todo(series, out):
    folder = "*" if series == "all" else series
    names = [f"{p.parent.name}/{p.stem}" for p in sorted(EPISODES.glob(f"{folder}/*.json"))]
    names = [n for n in names if not is_recorded(n, load(EPISODES / f"{n}.json"), out)]
    return [" ".join(names[i:i + EPISODES_PER_JOB]) for i in range(0, len(names), EPISODES_PER_JOB)]


def write_index(out):
    for folder in sorted(p for p in EPISODES.iterdir() if p.is_dir()):
        episodes = {}
        for path in sorted(folder.glob("*.json")):
            name = f"{folder.name}/{path.stem}"
            note = out / f"{name}.json"
            if note.exists() and (out / f"{name}.m4a").exists():
                n = load(note)
                episodes[load(path)["id"]] = {"file": f"{name}.m4a", "hash": n["madeFrom"][0],
                                              "seconds": n["seconds"], "cues": n["cues"]}
        if episodes:
            (out / f"{folder.name}.json").write_text(
                json.dumps({"episodes": episodes}, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
        print(f"{folder.name}: {len(episodes)} recorded")


# --- speaking ----------------------------------------------------------------
def spoken(text):
    """What is said out loud: no stage directions, and numbers (rooms, years) digit by digit."""
    text = re.sub("（(?!含)[^）]*）", "", text)
    return re.sub("[0-9]", lambda m: DIGITS[int(m.group())], text).strip()


class Studio:
    def __init__(self, model, asr):
        import sherpa_onnx
        import soundfile
        import torch
        from qwen_tts import Qwen3TTSModel

        self.torch = torch
        flags = Path("/proc/cpuinfo").read_text() if Path("/proc/cpuinfo").exists() else ""
        fast16 = "avx512_bf16" in flags or "amx_bf16" in flags
        self.tts = Qwen3TTSModel.from_pretrained(
            str(model), device_map="cpu", dtype=torch.bfloat16 if fast16 else torch.float32)
        self.batch = BATCH if fast16 else BATCH // 2
        # Turn codes into sound one line at a time: a whole batch needs more memory than GitHub's computers have.
        codec = self.tts.model.speech_tokenizer
        together = codec.decode
        codec.decode = lambda items: ([together([item])[0][0] for item in items], RATE)
        self.prompts = {}
        self.read_clip = lambda s: soundfile.read(HERE / f"refs/{s}.flac", dtype="float32")
        self.ear = sherpa_onnx.OfflineRecognizer.from_sense_voice(
            model=str(asr / "model.int8.onnx"), tokens=str(asr / "tokens.txt"), language="zh", num_threads=4)

    def prompt(self, speaker):
        if speaker not in self.prompts:
            self.prompts[speaker] = self.tts.create_voice_clone_prompt(
                ref_audio=self.read_clip(speaker), ref_text=CAST[speaker]["says"])[0]
        return self.prompts[speaker]

    def speak(self, lines):
        """lines: [(speaker, text)] -> takes. Similar lengths go together, so no line waits for a long one."""
        order = sorted(range(len(lines)), key=lambda i: len(lines[i][1]))
        takes = [None] * len(lines)
        for start in range(0, len(order), self.batch):
            part = order[start:start + self.batch]
            texts = [lines[i][1] for i in part]
            audio, _ = self.tts.generate_voice_clone(
                text=texts, language=["Chinese"] * len(part),
                voice_clone_prompt=[self.prompt(lines[i][0]) for i in part],
                max_new_tokens=60 + 5 * max(map(len, texts)))  # 12.5 tokens a second
            for i, a in zip(part, audio):
                takes[i] = level(trim(a.astype("float32")))
        return takes

    def judge(self, speaker, text, audio, cast):
        """(is it good enough, how bad is it): wrong syllables plus a wrong-voice penalty."""
        stream = self.ear.create_stream()
        stream.accept_waveform(RATE, audio)
        self.ear.decode_stream(stream)
        said, heard = syllables(text), syllables(spoken(stream.result.text))
        wrong = distance(said, heard)
        # English is written down unpredictably (Coco -> 可可), so it is not held against the line.
        allowed = max(1, len(said) * 0.1) + 3 * len(re.findall("[A-Za-z]+", text))
        voice = self.likeness(audio, cast) if len(audio) > RATE else {}  # under a second is too little to tell
        off = 0
        if voice and (voice[speaker] < SAME_VOICE or max(voice, key=voice.get) != speaker):
            off = 1 + 100 * (max(voice.values()) - voice[speaker])
        too_long = len(audio) / RATE > 2.5 + 0.45 * len(text)
        fault = max(0, wrong - allowed) + off + 5 * too_long
        return fault == 0, fault

    def likeness(self, audio, cast):
        """How close the take is to each character's reference clip."""
        mine = self.tts.model.extract_speaker_embedding(audio=audio, sr=RATE).float()
        close = self.torch.nn.functional.cosine_similarity
        return {s: float(close(mine, self.prompt(s).ref_spk_embedding.float(), dim=0)) for s in cast}

    def perform(self, lines):
        """The best take of every line, and the numbers of the lines that never came out right."""
        best, cast = {}, {speaker for speaker, _ in lines}
        left = [i for i, (_, text) in enumerate(lines) if syllables(text) or re.search("[A-Za-z]", text)]
        for _ in range(1 + RETRIES):
            for i, take in zip(left, self.speak([lines[i] for i in left])):
                ok, fault = self.judge(*lines[i], take, cast)
                if i not in best or (not ok, fault) < best[i][:2]:
                    best[i] = (not ok, fault, take)
            left = [i for i in left if best[i][0]]
            if not left:
                break
        silence = pause()
        return [best[i][2] if i in best else silence for i in range(len(lines))], left


def syllables(text):
    from pypinyin import lazy_pinyin

    plain = [re.sub("ng$", "n", s) for s in lazy_pinyin("".join(re.findall("[\u4e00-\u9fff]", text)))]
    return [s for s in plain if s != "er"]  # 事儿 and 事 are both fine


def distance(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        new = [i]
        for j, y in enumerate(b, 1):
            new.append(min(row[j] + 1, new[-1] + 1, row[j - 1] + (x != y)))
        row = new
    return row[-1]


def pause():
    import numpy as np

    return np.zeros(int(RATE * 0.4), np.float32)  # a line that is only "……"


def trim(audio, keep=0.03):
    import numpy as np

    loud = np.flatnonzero(np.abs(audio) > 0.01)
    if not len(loud):
        return audio
    pad = int(keep * RATE)
    return audio[max(0, loud[0] - pad): loud[-1] + pad * 3]


def level(audio):
    import numpy as np

    voiced = audio[np.abs(audio) > 0.01]
    if not len(voiced):
        return audio
    gain = LEVEL / np.sqrt(np.mean(voiced**2))
    return audio * min(gain, 0.95 / np.abs(audio).max())


def record(name, studio, out):
    import numpy as np

    episode = load(EPISODES / f"{name}.json")
    lines = episode["lines"]
    takes, weak = studio.perform([(l["speaker"], spoken(l["text"])) for l in lines])
    parts, cues, at = [], [], 0
    for line, take in zip(lines, takes):
        gap = np.zeros(int(RATE * max(MIN_GAP, (line.get("pauseAfterMs") or 0) / 1000)), np.float32)
        cues.append(round(at / RATE, 2))
        parts += [take, gap]
        at += len(take) + len(gap)
    target = out / f"{name}.m4a"
    target.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
         "-c:a", "aac", "-b:a", "48k", "-movflags", "+faststart", str(target)],
        input=np.concatenate(parts).astype("<f4").tobytes(), check=True)
    note = {"seconds": round(at / RATE, 2), "cues": cues, "madeFrom": made_from(episode)}
    if weak:
        note["listenAgain"] = weak
    (out / f"{name}.json").write_text(json.dumps(note, ensure_ascii=False), encoding="utf8")
    return note


def main():
    args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    args.add_argument("episodes", nargs="*", help="such as flat-01/001")
    args.add_argument("--out", required=True, type=Path)
    args.add_argument("--model", type=Path)
    args.add_argument("--asr", type=Path)
    args.add_argument("--todo", metavar="SERIES")
    args.add_argument("--index", action="store_true")
    args = args.parse_args()
    if args.todo:
        return print(json.dumps(todo(args.todo, args.out)))
    if args.index:
        return write_index(args.out)
    studio = Studio(args.model, args.asr)
    for name in args.episodes:
        started = time.time()
        note = record(name, studio, args.out)
        print(f'{name}: {note["seconds"]:.0f}s of audio in {time.time() - started:.0f}s, '
              f'listen again to lines {note.get("listenAgain", [])}', flush=True)


if __name__ == "__main__":
    main()
