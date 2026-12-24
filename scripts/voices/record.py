"""Record episodes as natural Mandarin speech with Kokoro v1.1-zh (Apache 2.0, runs offline, no key).

    python record.py --series flat-01 --out voices --model model

Writes <out>/<seriesId>/<NNN>.m4a, one file per episode, and <out>/<seriesId>.json,
which tells the player where each line starts. An episode is recorded again only
when its lines, pauses or voices changed. Needs ffmpeg. See README.md.
"""
import argparse
import json
import os
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import onnxruntime as ort

from pronounce import phonemes

ROOT = Path(__file__).resolve().parents[2]
CAST = json.loads((Path(__file__).parent / "cast.json").read_text(encoding="utf8"))
RATE = 24000
# People speed up when they are worked up and slow down when they think or confide.
# One pace for every line is a large part of what makes a reading sound stiff.
PACE = {
    "annoyed": 1.20, "excited": 1.20, "surprised": 1.17, "teasing": 1.13, "hook": 1.13, "invite": 1.13,
    "curious": 1.10, "setup": 1.07, "twist": 1.05, "deadpan": 1.03, "confiding": 1.03, "thoughtful": 1.00,
}
DEFAULT_PACE = 1.1  # about 5 characters a second; the player has 0.8x and 1.2x
MIN_GAP = 0.25  # seconds between lines when the script asks for less
LEVEL = 0.08  # RMS every line is brought to, so no character is louder than another
SETTINGS = "kokoro-1.1-zh/2"  # bump the last number to re-record everything


def text_hash(lines):
    """FNV-1a over UTF-16 units of the spoken script. Same as scriptHash() in web/src/tts/recordingCues.mjs."""
    h = 0x811C9DC5
    data = "\n".join(f'{l["speaker"]}:{l["text"]}' for l in lines).encode("utf-16-le")
    for i in range(0, len(data), 2):
        h = ((h ^ (data[i] | data[i + 1] << 8)) * 0x01000193) & 0xFFFFFFFF
    return f"{h:08x}"


class Kokoro:
    def __init__(self, folder):
        folder = Path(folder)
        self.vocab = {}
        for row in (Path(__file__).parent / "tokens.txt").read_text(encoding="utf8").split("\n"):
            if row:
                token, number = row.rsplit(" ", 1)
                self.vocab[token] = int(number)
        # Read the voices up front: the archive can't be read from several threads.
        archive = np.load(folder / "voices-v1.1-zh.bin")
        self.voices = {v: archive[v] for v in CAST.values() if v in archive.files}
        options = ort.SessionOptions()
        options.intra_op_num_threads = 1  # lines run in parallel instead
        self.session = ort.InferenceSession(str(folder / "kokoro-v1.1-zh.onnx"), options, ["CPUExecutionProvider"])

    def say(self, text, voice, pace=DEFAULT_PACE):
        ph = phonemes(text)
        if not ph:
            return np.zeros(int(RATE * 0.4), np.float32)  # a line that is only "……"
        ids = [self.vocab[c] for c in ph]
        audio = self.session.run(None, {
            "input_ids": np.array([[0, *ids, 0]], np.int64),
            "style": self.voices[voice][len(ids)].reshape(1, -1).astype(np.float32),
            "speed": np.array([pace], np.float32),
        })[0].squeeze()
        return level(trim(audio))


def trim(audio, keep=0.03):
    loud = np.flatnonzero(np.abs(audio) > 0.01)
    if not len(loud):
        return audio
    pad = int(keep * RATE)
    return audio[max(0, loud[0] - pad): loud[-1] + pad * 3]


def level(audio):
    voiced = audio[np.abs(audio) > 0.01]
    if not len(voiced):
        return audio
    gain = LEVEL / np.sqrt(np.mean(voiced**2))
    return audio * min(gain, 0.95 / np.abs(audio).max())


def record(episode, model, pool, target):
    lines = episode["lines"]
    takes = list(pool.map(lambda l: model.say(l["text"], CAST[l["speaker"]], PACE.get(l.get("tone"), DEFAULT_PACE)), lines))
    parts, cues, at = [], [], 0
    for line, take in zip(lines, takes):
        gap = np.zeros(int(RATE * max(MIN_GAP, (line.get("pauseAfterMs") or 0) / 1000)), np.float32)
        cues.append(round(at / RATE, 2))
        parts += [take, gap]
        at += len(take) + len(gap)
    audio = np.concatenate(parts).astype("<f4").tobytes()
    target.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
         "-c:a", "aac", "-b:a", "48k", "-movflags", "+faststart", str(target)],
        input=audio, check=True)
    return cues, round(at / RATE, 2)


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--series", required=True)
    args.add_argument("--out", required=True, type=Path)
    args.add_argument("--model", required=True)
    args.add_argument("--limit", type=int, default=0, help="stop after this many new recordings")
    args = args.parse_args()

    index_file = args.out / f"{args.series}.json"
    index = json.loads(index_file.read_text(encoding="utf8")) if index_file.exists() else {"episodes": {}}
    model, done = Kokoro(args.model), 0
    with ThreadPoolExecutor(os.cpu_count()) as pool:
        for path in sorted((ROOT / "content/episodes" / args.series).glob("*.json")):
            episode = json.loads(path.read_text(encoding="utf8"))
            voices = {l["speaker"]: CAST[l["speaker"]] for l in episode["lines"]}
            pauses = [[l.get("pauseAfterMs") or 0, l.get("tone")] for l in episode["lines"]]
            made_from = [text_hash(episode["lines"]), voices, pauses, SETTINGS]
            target = args.out / args.series / f"{path.stem}.m4a"
            old = index["episodes"].get(episode["id"])
            if old and old["madeFrom"] == made_from and target.exists():
                continue
            started = time.time()
            cues, seconds = record(episode, model, pool, target)
            index["episodes"][episode["id"]] = {
                "file": f"{args.series}/{path.stem}.m4a", "hash": made_from[0],
                "seconds": seconds, "cues": cues, "madeFrom": made_from,
            }
            index_file.write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
            print(f'{episode["id"]}: {seconds:.0f}s of audio in {time.time() - started:.0f}s', flush=True)
            done += 1
            if args.limit and done >= args.limit:
                break


if __name__ == "__main__":
    main()
