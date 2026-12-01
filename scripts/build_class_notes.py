"""Build private class notes from Clarine's uploaded class files.

All inputs and outputs live under git-ignored data/private/. The script itself
is safe to commit: it contains no textbook text, no lesson index, no source
filenames and no class-derived lists. Those live in the git-ignored
data/private/lesson_index.json, which the script requires at runtime.

Output shape:
  vocab[i]    = hsk30.json shape + source, hsk5Plus, spokenId
  grammar[i]  = grammar.json shape + source, hsk5Plus, spokenId
"""
import hashlib
import json
import re
import sqlite3
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data/private/raw"
EXTRACT = RAW / "extract"
OUT = ROOT / "data/private/class_notes.json"
INDEX = ROOT / "data/private/lesson_index.json"
HSK = ROOT / "data/vocab/hsk30.json"
SPOKEN = ROOT / "data/curriculum/spoken.json"

XIA_TEXT = EXTRACT / "pypdf_text.txt"
ANKI_DB = EXTRACT / "apkg/collection.anki2"

INDEX_KEYS = ("files", "vocabIndex", "grammarIndex", "usage", "patternSlug", "ankiFix")


def load_index():
    """Load the git-ignored lesson index; fail clearly when it is absent."""
    if not INDEX.exists():
        raise SystemExit(
            f"Missing private lesson index: {INDEX}\n"
            "This file is git-ignored and is not in the repo. Restore it from "
            "Clarine's local data/private/ folder before running this script."
        )
    data = json.loads(INDEX.read_text(encoding="utf-8"))
    missing = [key for key in INDEX_KEYS if key not in data]
    if missing:
        raise SystemExit(f"Incomplete private lesson index {INDEX}: missing {', '.join(missing)}")
    return data


POS_MAP = {
    "n": "n", "pron": "pron", "adj": "adj", "adv": "adv", "conj": "conj",
    "prep": "prep", "v": "v", "vi": "v", "vt": "v", "v+o": "v",
    "vt/n": "v", "num": "num", "m": "m", "part": "part",
}
POS_ORDER = ("vt/n", "v+o", "adv", "adj", "pron", "conj", "prep", "num", "vi", "vt", "n", "v")


def sha256(path):
    h = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def normalise_pos(prefix, fallback=""):
    cleaned = re.sub(r"<[^>]+>", "", prefix or "").lower()
    for key in POS_ORDER:
        if re.search(rf"\b{re.escape(key)}\b", cleaned):
            return POS_MAP[key]
    return fallback


def strip_pos(meaning):
    """Return (prefix, English meaning) from an Anki meaning field."""
    meaning = re.sub(r"<[^>]+>", "", meaning).strip()
    if ";" not in meaning:
        return "", meaning
    prefix, rest = meaning.split(";", 1)
    simplified = re.sub(r"[^A-Za-z0-9<>/+ .]", "", prefix).strip()
    if simplified and len(simplified) <= 16:
        return prefix.strip(), rest.strip()
    return "", meaning


def parse_anki(hsk, idx):
    """Read the private Anki package; return vocab candidates with note refs."""
    if not ANKI_DB.exists():
        with zipfile.ZipFile(RAW / idx["files"]["apkg"]["local"]) as archive:
            archive.extractall(EXTRACT / "apkg")
    conn = sqlite3.connect(f"file:{ANKI_DB}?mode=ro", uri=True)
    rows = conn.execute("select id, tags, flds from notes").fetchall()
    conn.close()
    out = []
    for note_id, tags, raw_fields in rows:
        fields = raw_fields.split("\x1f")
        if len(fields) < 4:
            continue
        meaning_raw, pinyin, word, _traditional = fields[:4]
        word = re.sub(r"[（(].*?[）)]", "", word).strip()
        if not re.search(r"[\u3400-\u9fff]", word):
            continue
        prefix, en = strip_pos(meaning_raw)
        known = hsk.get(word)
        fix = idx["ankiFix"].get(word, {})
        fix_pinyin = fix.get("pinyin", "")
        fix_pos = fix.get("pos", "")
        fix_en = fix.get("en", "")
        out.append({
            "word": word,
            "pinyin": pinyin.strip() or (known["pinyin"] if known else fix_pinyin),
            "level": known["level"] if known else 5,
            "pos": normalise_pos(prefix, known["pos"] if known else fix_pos),
            "en": fix_en or en or (known["en"] if known else ""),
            "source": f"{idx['files']['apkg']['original']} note {note_id} (tag {tags.strip()})",
        })
    return out


def parse_xia(hsk, idx):
    """Read the private textbook vocabulary index; page numbers become source refs."""
    vi = idx["vocabIndex"]
    lines = XIA_TEXT.read_text(encoding="utf-8").splitlines()
    start = next(i for i, line in enumerate(lines) if f"===== PAGE {vi['startPage']}" in line)
    end = next(i for i, line in enumerate(lines) if f"===== PAGE {vi['endPage']}" in line)
    page = vi["startPage"]
    pos_re = re.compile(r"\b(n\.|v\.|adj\.|adv\.|prep\.|conj\.|pron\.|num\.|m\.|part\.)\b", re.I)
    out = []
    for line in lines[start:end]:
        marker = re.match(r"===== PAGE (\d+)", line)
        if marker:
            page = int(marker.group(1))
            continue
        line = line.strip()
        if not line or line.startswith("Vocabulary") or any(line.startswith(label) for label in vi["skipLabels"]) or re.fullmatch(r"[A-Za-z]", line):
            continue
        m = re.match(r"^\*?\s*([^\s]+)", line)
        if not m or not re.search(r"[\u3400-\u9fff]", m.group(1)):
            continue
        lesson = re.search(r"\b(\d{2})\b\s*$", line)
        if not lesson or not vi["minLesson"] <= int(lesson.group(1)) <= vi["maxLesson"]:
            continue
        word = re.split(r"[（(]", m.group(1))[0].strip("* ")
        word = re.sub(r"[^\u3400-\u9fff]", "", word)
        known = hsk.get(word)
        if not word or not known:
            continue  # never guess from the imperfect OCR text layer
        pos = pos_re.search(line)
        out.append({
            "word": word,
            "pinyin": known["pinyin"],
            "level": known["level"],
            "pos": known["pos"] or (pos.group(1).rstrip(".") if pos else ""),
            "en": known["en"],
            "source": f"{idx['files']['xia']['original']} PDF p.{page} (lesson {lesson.group(1)})",
        })
    return out


def main():
    idx = load_index()
    hsk = {e["word"]: e for e in json.loads(HSK.read_text(encoding="utf-8"))}
    spoken = {e["term"]: e["id"] for e in json.loads(SPOKEN.read_text(encoding="utf-8"))}

    vocab = []
    seen = set()
    for candidate in parse_anki(hsk, idx) + parse_xia(hsk, idx):
        if candidate["word"] in seen:
            continue
        seen.add(candidate["word"])
        candidate["hsk5Plus"] = candidate["level"] >= 5
        candidate["spokenId"] = spoken.get(candidate["word"])
        vocab.append(candidate)

    # One section heading per lesson, in page order, from the private text layer.
    gi = idx["grammarIndex"]
    pages = []
    page = 0
    for line in XIA_TEXT.read_text(encoding="utf-8").splitlines():
        marker = re.match(r"===== PAGE (\d+)", line)
        if marker:
            page = int(marker.group(1))
        elif gi["label"] in line and page > gi["minPage"]:
            pages.append(page)
    if len(pages) != gi["expectedSections"]:
        raise SystemExit(f"expected {gi['expectedSections']} grammar sections, got {len(pages)}")

    grammar = []
    for item in idx["usage"]:
        lesson = item["lesson"]
        name = item["name"]
        name_en = item["nameEn"]
        slug = idx["patternSlug"].get(name) or re.sub(r"[^a-z0-9]+", "-", name_en.split(" ")[0].lower()).strip("-")
        grammar.append({
            "id": f"g5-class-{lesson}-{slug}",
            "name": name,
            "nameEn": name_en,
            "level": 5,
            "link": "https://resources.allsetlearning.com/chinese/grammar/HSK5_grammar_points",
            "cgwName": name_en,
            "summary": item["note"],
            "source": f"{idx['files']['xia']['original']} PDF p.{pages[lesson - gi['firstLesson']]} (lesson {lesson}, {gi['label']})",
            "hsk5Plus": True,
            "spokenId": spoken.get(name),
        })

    result = {
        "source": {
            "files": [
                {"file": meta["original"], "local": meta["local"],
                 "sha256": sha256(RAW / meta["local"]), "role": meta["role"]}
                for meta in idx["files"].values()
            ],
            "extractedAt": "2026-12-01",
            "license": "Personal class material; git-ignored; do not redistribute",
        },
        "vocab": vocab,
        "grammar": grammar,
    }
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    v5 = sum(1 for e in vocab if e["hsk5Plus"])
    g5 = sum(1 for e in grammar if e["hsk5Plus"])
    print(f"vocab {len(vocab)} (HSK5+ {v5}, in spoken {sum(1 for e in vocab if e['spokenId'])})")
    print(f"grammar {len(grammar)} (HSK5+ {g5}, in spoken {sum(1 for e in grammar if e['spokenId'])})")


if __name__ == "__main__":
    main()
