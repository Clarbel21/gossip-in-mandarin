#!/usr/bin/env python3
"""Merge the two MIT HSK 3.0 word lists into data/vocab/hsk30.json.

Usage:
    python scripts/build_hsk30.py \
        --drk <path>/complete.json \
        --ivankra <path>/hsk30.csv \
        --cedict <path>/cedict_1_0_ts_utf-8_mdbg.txt.gz \
        --out data/vocab/hsk30.json

No downloaded source data is written into the repository: this script only
reads local scratch copies and emits the processed, deduplicated JSON.
"""

import argparse
import csv
import gzip
import json
import re
from collections import Counter

POS_MAP = {
    "n": "n", "v": "v", "vn": "vn", "a": "a", "ad": "ad", "an": "an",
    "d": "d", "m": "m", "q": "q", "r": "r", "p": "p", "c": "c", "u": "u",
    "y": "y", "e": "e", "o": "o", "s": "s", "f": "f", "t": "t", "k": "k",
    "l": "l", "b": "b", "g": "g", "z": "z", "nr": "nr", "ns": "ns",
    "nz": "nz", "mq": "mq", "qv": "qv",
}
# Two pattern-style headwords in ivankra are not dictionary entries.
PATTERN_GLOSSES = {
    "…极了": "extremely ...; ... to the max",
    "…分之…": "fraction pattern: X over Y (e.g. 三分之一 one third)",
}
IVANKRA_POS = {
    "N": "n", "V": "v", "Adj": "a", "Adv": "d", "Num": "m", "M": "q",
    "Prep": "p", "Pron": "r", "Conj": "c", "Aux": "v", "Intj": "y",
    "Prefix": "g", "Suffix": "g", "Phonetic": "g",
}


def level_from_drk(tags, scheme="new"):
    levels = []
    prefix = scheme + "-"
    for tag in tags or []:
        if tag.startswith(prefix) and tag[len(prefix):].isdigit():
            n = int(tag[len(prefix):])
            if 1 <= n <= 7:
                levels.append(n)
    return min(levels) if levels else None


def level_from_ivankra(value):
    value = (value or "").strip()
    if value == "7-9":
        return 7
    try:
        n = int(value)
        return n if 1 <= n <= 7 else None
    except ValueError:
        return None


def normalize_word(raw):
    """Clean ivankra variant notation: '哥哥|哥' -> '哥哥', '称1' -> '称'."""
    word = (raw or "").strip().split("|")[0].strip()
    word = re.sub(r"[（(][^）)]*[）)]", "", word)
    word = re.sub(r"\d+$", "", word)
    return word.strip()


def normalize_pos(raw, source):
    if not raw:
        return ""
    if source == "drk":
        parts = [p.strip().lower() for p in raw.split("/") if p.strip()]
        codes = [POS_MAP.get(p, p) for p in parts]
    else:
        codes = []
        for p in raw.split("/"):
            p = p.strip()
            if not p:
                continue
            # e.g. "N/M" already split; "V/N" split; unknown kept lowercase.
            codes.append(IVANKRA_POS.get(p, p.lower()))
    seen = set()
    return "/".join(c for c in codes if not (c in seen or seen.add(c)))


def load_cedict(path):
    """Map simplified headword -> first few English senses."""
    lookup = {}
    opener = gzip.open if path.endswith(".gz") else open
    with opener(path, "rt", encoding="utf-8") as handle:
        for line in handle:
            if line.startswith("#"):
                continue
            match = re.match(r"^(\S+)\s+(\S+)\s+\[(.*?)\]\s+/(.*)/", line)
            if not match:
                continue
            traditional, simplified, _pinyin, definitions = match.groups()
            gloss = "; ".join(definitions.split("/")[:3]).strip()
            if not gloss:
                continue
            for key in (simplified, traditional):
                lookup.setdefault(key, gloss)
    return lookup


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--drk", required=True)
    parser.add_argument("--ivankra", required=True)
    parser.add_argument("--cedict", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    stats = Counter()

    def drk_record(entry, level):
        form = (entry.get("forms") or [{}])[0]
        pinyin = (form.get("transcriptions") or {}).get("pinyin", "").strip()
        meanings = [m.strip() for m in (form.get("meanings") or []) if m.strip()]
        return {
            "level": level,
            "pinyin": pinyin,
            "pos": normalize_pos("/".join(entry.get("pos") or []), "drk"),
            "en": "; ".join(meanings[:5]),
        }

    drk = {}
    extra = {}
    with open(args.drk, encoding="utf-8") as handle:
        for entry in json.load(handle):
            word = entry.get("simplified", "").strip()
            if not word:
                continue
            level = level_from_drk(entry.get("level"), "new")
            if level is not None:
                drk[word] = drk_record(entry, level)
                continue
            # "newest" is a later HSK 3.0 revision in the same repo. Only use
            # it for words absent from the official "new" list; its level
            # bands differ, so it must not override official levels.
            newer_level = level_from_drk(entry.get("level"), "newest")
            if newer_level is not None:
                extra[word] = drk_record(entry, newer_level)

    stats["drk_official"] = len(drk)
    stats["drk_newest_only"] = len(extra)

    ivan = {}
    with open(args.ivankra, encoding="utf-8", newline="") as handle:
        for row in csv.DictReader(handle):
            word = normalize_word(row.get("Simplified"))
            level = level_from_ivankra(row.get("Level"))
            if not word or level is None:
                continue
            candidate = {
                "level": level,
                "pinyin": (row.get("Pinyin") or "").strip().split("|")[0].strip(),
                "pos": normalize_pos(row.get("POS") or "", "ivankra"),
            }
            if word not in ivan or level < ivan[word]["level"]:
                ivan[word] = candidate

    cedict = load_cedict(args.cedict)
    merged = []
    for word in sorted(set(drk) | set(extra) | set(ivan)):
        d = drk.get(word)
        x = extra.get(word)
        i = ivan.get(word)
        if i and d:
            stats["in_both"] += 1
            if d["level"] == i["level"]:
                stats["level_agreement"] += 1
            else:
                stats["level_conflict"] += 1
        elif d:
            stats["drk_official_only"] += 1
        elif i:
            stats["ivan_only"] += 1
        else:
            stats["drk_newest_only_used"] += 1

        # Level: the cleaned official list wins; drk official is next; the
        # newer revision is used only for words absent from both.
        primary = i or d or x
        level = primary["level"]
        gloss_source = d or x
        pinyin = (i and i["pinyin"]) or (gloss_source and gloss_source["pinyin"]) or ""
        pos = (i and i["pos"]) or (gloss_source and gloss_source["pos"]) or ""
        en = (gloss_source and gloss_source["en"]) or ""
        if not en:
            en = PATTERN_GLOSSES.get(word, "")
            if en:
                stats["en_from_manual_pattern"] += 1
        if not en:
            en = cedict.get(word, "")
            if en:
                stats["en_from_cedict"] += 1
        if not pinyin:
            # CC-CEDICT stores pinyin in the lookup line; fall back via en key.
            stats["pinyin_missing"] += 1
        if not en:
            stats["en_still_missing"] += 1
        record = {
            "word": word,
            "pinyin": pinyin,
            "level": level,
            "pos": pos,
            "en": en,
        }
        if not (i or d):
            # Only in the later "newest" revision: not on the official list.
            # Coverage targets skip these (server/coverage.js).
            record["official"] = False
        merged.append(record)

    merged.sort(key=lambda e: (e["level"], e["word"]))
    with open(args.out, "w", encoding="utf-8") as handle:
        json.dump(merged, handle, ensure_ascii=False, indent=1)
        handle.write("\n")

    words = [e["word"] for e in merged]
    assert len(words) == len(set(words)), "duplicate words in output"
    assert all(1 <= e["level"] <= 7 for e in merged), "bad level in output"
    print(json.dumps({
        "total": len(merged),
        "levels": dict(sorted(Counter(e["level"] for e in merged).items())),
        "duplicates": len(words) - len(set(words)),
        **dict(stats),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
