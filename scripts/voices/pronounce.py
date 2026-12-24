"""Chinese text -> Kokoro phonemes, with the readings a native speaker would use.

misaki's zh frontend (jieba + pypinyin + tone sandhi) gets most words right but
misreads common spoken ones (得 as děi, 还给 as hái gěi ...). Two fixes sit on top:

1. readings.json: whole words/phrases with a forced reading. The longest match
   in the text wins, so a longer phrase can correct a shorter one in one context.
2. A rule for 得: after a verb/adjective it is "de", otherwise "děi" (must).

`python pronounce.py "你得走了"` prints the pinyin that will be spoken.
"""
import json
import re
import sys
import warnings
from pathlib import Path

warnings.filterwarnings("ignore")

import jieba
import jieba.posseg as psg
from misaki import zh, zh_frontend
from pypinyin import Style, lazy_pinyin, load_phrases_dict, load_single_dict
from pypinyin.contrib.tone_convert import to_tone

READINGS = json.loads((Path(__file__).parent / "readings.json").read_text(encoding="utf8"))

# Stand-ins for a character whose reading we decided ourselves. They are real but
# unused hanzi, so the frontend treats them like any word; only their pinyin is set.
# (The frontend forces every word ending in 的/地/得 to a neutral tone, 目的 and 外地 too.)
DEI, DE2, DI_PLACE, DI_AIM = "嘚", "淂", "埊", "菂"

jieba.setLogLevel(60)
_real_cut = psg.lcut

# Words ending in 得 where it means "must".
MODAL_WORDS = {"总得", "非得", "就得", "还得", "也得", "都得", "可得"}
# After these, 得 is "must" even though the tagger calls some of them verbs/adjectives.
BEFORE_MUST = set("还 也 都 就 可 总 又 更 先 只 真 全 肯定 确实 必须 恐怕 估计 可能 至少 起码 看来 加起来 说话 回去 回来 到时候".split())
# After these, 得 is a complement marker even though the tagger calls them nouns.
BEFORE_DE = set("气 安静 反常 古老 数 传 干 多 过 长 优质 兴旺 乱 严 嘴严 高 尖 划 等 灵通 亮堂 藏 客气 对 对质 消耗 通".split())
# Words ending in 得 that keep the full dé.
FULL_DE = {"获得", "取得", "难得", "心得", "所得", "赢得", "一举两得", "心安理得", "哭笑不得"}
# Nouns ending in 地 that the dictionary mistakes for adverbs.
PLACES = {"跪地", "注册地", "外景地", "天和地", "阵地", "落地"}
PLACE_BEFORE = {"青稞", "跪", "阵", "卦阵", "落了", "抠"}


HANZI = re.compile("[\u4e00-\u9fff]")


def _cut(text):
    """jieba's segmentation with every "must" 得 swapped for its stand-in."""
    pairs = [(p.word, p.flag) for p in _real_cut(text)]
    out = []
    for i, (word, flag) in enumerate(pairs):
        prev_word, prev_flag = pairs[i - 1] if i else ("", "x")
        next_word = pairs[i + 1][0] if i + 1 < len(pairs) else ""
        if word in MODAL_WORDS or word == "说得静养":
            word = word.replace("得", DEI)
        elif word in FULL_DE:
            word = word[:-1] + DE2
        elif word == "得":
            if prev_flag == "x" and not HANZI.match(next_word):
                word = DE2  # 得，今天……
            elif next_word == "了":
                word = DE2  # 不就得了
            elif prev_word in BEFORE_MUST or (
                HANZI.match(next_word) and prev_word not in BEFORE_DE and prev_flag[0] not in "vazi"
            ):
                word = DEI
        elif word == "目的":
            word = "目" + DI_AIM
        elif word[-1] == "地":
            near_noun = word == "地" and (prev_word in PLACE_BEFORE or (prev_word == "了" and not HANZI.match(next_word)))
            if near_noun or word in PLACES or (len(word) > 1 and lazy_pinyin(word, style=Style.TONE3)[-1] == "di4"):
                word = word[:-1] + DI_PLACE
        out.append(psg.pair(word, flag))
    return out


zh_frontend.psg = type("psg", (), {"lcut": staticmethod(_cut)})


# --- text clean-up -----------------------------------------------------------
DIGITS = "零一二三四五六七八九"


def _digits(m):
    return "".join(DIGITS[int(c)] for c in m.group())


def clean(text):
    # Lines carry stage directions, "（视频里）"; brackets inside a quotation are read out.
    text = re.sub(r"（(?!含)[^）]*）", "", text)
    text = re.sub(r"(?<!\d)\d0\d(?!\d)", _digits, text)  # room numbers: 三零二
    text = re.sub(r"0\d(?!\d)", _digits, text)
    # Kokoro voices "…" and "—" as a stray "uh"; a comma gives a clean pause
    text = re.sub(r"[…—~～]+", "，", text)
    text = re.sub("[\"'“”‘’『』「」《》【】#@]", "", text)
    text = re.sub(r"[，,]+(?=[。！？；：，])|(?<=[。！？；：（])[，,]+|^[，,。]+", "", text)
    return text.strip()


# --- English -----------------------------------------------------------------
# misaki-style IPA for the English that turns up in these stories.
LATIN = READINGS["english"]
LETTERS = READINGS["letters"]


def _english(text):
    out = []
    for word in text.replace("-", " ").split():
        key = word.strip("'").lower()
        if key in LATIN:
            out.append(LATIN[key])
        elif word.isupper() and len(word) <= 4:
            out.append(" ".join(LETTERS[c] for c in word))
        else:
            raise ValueError(f'No reading for English word "{word}": add it to scripts/voices/readings.json')
    return " ".join(out)


_g2p = zh.ZHG2P(version="1.1", en_callable=_english)
# After ZHFrontend(), which loads its own dictionaries and would override ours.
load_single_dict({ord(DEI): "děi", ord(DE2): "dé", ord(DI_PLACE): "dì", ord(DI_AIM): "dì"})
load_single_dict({ord(c): to_tone(p) for c, p in READINGS["chars"].items()})
load_phrases_dict({w: [[to_tone(s)] for s in p.split()] for w, p in READINGS["words"].items()})
for _word in READINGS["words"]:
    jieba.add_word(_word, freq=2_000_000)


def phonemes(text):
    text = clean(text)
    return _g2p(text)[0] if re.search(r"[\w]", text) else ""


if __name__ == "__main__":
    for arg in sys.argv[1:]:
        print(arg, "->", clean(arg), "->", phonemes(arg))
