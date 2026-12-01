"""Private-only extraction of class vocab/usage points from Clarine's HSK5 PDF.

Input text was produced from the supplied PDF with pypdf into
data/private/raw/extract/pypdf_text.txt. Nothing written by this script is
committed: the output is data/private/class_notes.json (git-ignored).
"""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PDF = ROOT / "data/private/raw/HSK5-plus-xia.pdf"
TEXT = ROOT / "data/private/raw/extract/pypdf_text.txt"
HSK = ROOT / "data/vocab/hsk30.json"
OUT = ROOT / "data/private/class_notes.json"

# (lesson, Chinese usage point, English gloss, original short note)
USAGE = [
    (19, "般", "-ban particle (like)", "跟在名词后把名词变成比喻，说明样子或程度；口语里略带书面色彩。"),
    (19, "闻", "wen (hear / smell)", "常用两个意思：用鼻子感觉气味；听到或听到的事。后一个意思多见于固定说法。"),
    (19, "趁", "chen (take advantage of)", "利用某个时间或机会做另一件事，后面常接时间、机会一类的名词。"),
    (20, "动词＋得／不＋起", "verb + de/bu + qi (can afford)", "接在动词后，表示付得起钱、承担得起后果，或没有能力做到。"),
    (20, "支", "zhi (support / pay)", "作动词时可表示撑住、支持住，也可表示付出款项，具体意思看语境。"),
    (20, "凭", "ping (rely on)", "介词，引出依靠的条件、证据或资格，后面多是名词性成分。"),
    (21, "硬", "ying (hard / insist)", "本义是坚硬；口语里也表示勉强、强行去做某事。"),
    (21, "偶然", "ouran (accidental)", "表示不是有意、也不是必然发生的，可作形容词或副词。"),
    (21, "尽快", "jinkuai (as soon as possible)", "副词，表示用最短的时间完成，常用来催促或承诺。"),
    (22, "一旦", "yidan (once)", "连词，表示某件事发生之后后面的结果就会跟着出现，常带提醒语气。"),
    (22, "难免", "nanmian (hard to avoid)", "表示不容易避免，多说不希望发生但仍可能发生的事。"),
    (22, "自从", "zicong (since)", "介词，引出过去的时间点，强调从那时到现在一直如此。"),
    (23, "一致", "yizhi (consistent)", "表示意见、说法或行动相同，没有分歧。"),
    (23, "某", "mou (certain)", "指不确定但确实存在的人或事物，比“某个”稍正式。"),
    (23, "幸亏", "xingkui (fortunately)", "副词，说明因为某个有利条件才避免了不好的结果，带庆幸语气。"),
    (24, "行动", "xingdong (action)", "指为达到目的而做的事，也常说“采取行动”。"),
    (24, "义务", "yiwu (obligation / free)", "指按道理或规定应该做的事；修饰服务时表示不收费。"),
    (25, "朝", "chao (towards)", "介词，引出动作面对的方向，后面接方位词或人。"),
    (25, "简直", "jianzhi (simply)", "副词，夸张地强调程度接近某种状态，常带感叹语气。"),
    (26, "未", "wei (not yet)", "副词，书面语中表示“还没有”，日常口语较少单用。"),
    (26, "至于", "zhiyu (as for)", "连词，引出另一件事，有转移话题的作用；“不至于”表示不到某种程度。"),
    (26, "总算", "zongsuan (finally)", "副词，表示经过等待或努力后终于有结果，带松一口气的感觉。"),
    (27, "动词＋下来", "verb + xialai (down / settle)", "趋向补语，可表示动作使物体由上到下，也可表示动作完成并稳定下来。"),
    (27, "舍不得", "shebude (reluctant to part with)", "因为珍惜或不舍而不愿放弃、不愿使用或不愿离开。"),
    (28, "从此", "congci (from then on)", "副词，从某个时间点开始以后一直如此，强调变化后的阶段。"),
    (28, "假设", "jiashe (suppose)", "提出一种设想作为讨论前提，常用于方案比较。"),
    (28, "堆", "dui (pile up)", "把很多东西放在一起；口语里也说人挤在一起。"),
    (29, "不如", "buru (not as good as)", "比较后认为前者比不上后者，也可用来提出建议。"),
    (29, "干脆", "gancui (simply / just)", "副词，表示不犹豫、直接采取简单办法，常带“与其麻烦不如这样”的语气。"),
    (29, "万一", "wanyi (just in case)", "表示可能性很小的意外情况，常用来提醒或做备份计划。"),
    (30, "无意", "wuyi (unintentional)", "表示不是故意的；也可表示没有某种想法。"),
    (30, "有利", "youli (beneficial)", "表示对某事有帮助、有好处，常与“于”搭配。"),
    (30, "的确", "dique (indeed)", "副词，强调情况确实如此，用来确认或加强语气。"),
    (31, "嗯", "en (uh-huh)", "叹词或语气词，表示应答、思考或犹豫，口语中很常见。"),
    (31, "轻易", "qingyi (easily / lightly)", "可表示事情简单容易；也可表示随随便便就做某事。"),
    (32, "密切", "qimie (close)", "表示关系近、联系紧；作动词时表示使关系更紧密。"),
    (32, "尽量", "jinliang (as much as possible)", "副词，表示尽最大努力达到某种程度，常用来提出请求或承诺。"),
    (32, "逐步", "zhubu (step by step)", "副词，表示一步一步、按顺序逐渐推进。"),
    (33, "照常", "zhaochang (as usual)", "副词，表示情况跟平常一样，没有因为某件事改变。"),
    (33, "难怪", "nanguai (no wonder)", "副词，明白原因后觉得某事不奇怪，意思接近“怪不得”。"),
    (33, "与其", "yuqi (rather than)", "连词，用于比较后选择后者，常和“不如”“宁可”搭配。"),
    (34, "总之", "zongzhi (in short)", "连词，用来归纳前面的话并引出结论。"),
    (34, "动词＋过", "verb + guo (pass / have done)", "趋向补语，可表示动作经过某处，也可表示曾经有过某种经历。"),
    (34, "动词＋开", "verb + kai (apart / start)", "趋向补语，表示动作使东西分开、扩散，或表示动作开始进行。"),
    (35, "赶快", "gankuai (hurry up)", "副词，催促对方抓紧时间做事，语气比较直接。"),
    (35, "片", "pian (flat piece)", "量词，用于扁平或成片的东西，也可用于声音、心意等抽象事物。"),
    (35, "根本", "genben (at all / basic)", "作副词时常和“不”“没”连用表示完全否定；作名词时指基础。"),
    (36, "除非", "chufei (unless)", "连词，表示唯一的条件，只有这样才能出现后面的结果。"),
    (36, "直", "zhi (straight / directly)", "副词，表示不绕弯、一直或径直做某事；也形容说话直接。"),
    (36, "反正", "fanzheng (anyway)", "副词，表示不管怎样结果都一样，用来简化考虑或表示不在乎。"),
]

text = TEXT.read_text(encoding="utf-8")
start = text.index("===== PAGE 163")
end = text.index("===== PAGE 187")
index = text[start:end]

hsk = {e["word"]: e for e in json.loads(HSK.read_text(encoding="utf-8"))}

POS_RE = re.compile(r"\b(n\.|v\.|adj\.|adv\.|prep\.|conj\.|pron\.|num\.|m\.|part\.|int\.|onom\.|pref\.|suf\.|mod\.)\b", re.I)
candidates = []
for raw in index.splitlines():
    line = raw.strip()
    if not line or line.startswith("=====") or line.startswith("Vocabulary") or line.startswith("词语"):
        continue
    if re.fullmatch(r"[A-Za-z]", line):
        continue
    m = re.match(r"^\*?\s*([^\s]+)", line)
    if not m or not re.search(r"[\u3400-\u9fff]", m.group(1)):
        continue
    lesson = re.search(r"\b(\d{2})\b\s*$", line)
    if not lesson or not 19 <= int(lesson.group(1)) <= 36:
        continue
    token = m.group(1)
    word = re.split(r"[（(]", token)[0].strip("* ")
    word = re.sub(r"[^\u3400-\u9fff]", "", word)
    if not word:
        continue
    pos = POS_RE.search(line)
    candidates.append((word, pos.group(1) if pos else ""))

seen = set()
vocab = []
for word, pos_raw in candidates:
    if word in seen:
        continue
    seen.add(word)
    entry = hsk.get(word)
    if not entry:
        # OCR-garbled tokens and proper nouns are deliberately dropped rather
        # than guessed: this is private class data, not invented vocabulary.
        continue
    vocab.append({
        "word": word,
        "pinyin": entry["pinyin"],
        "level": 5,
        "pos": entry["pos"] or pos_raw,
        "en": entry["en"],
    })

grammar = []
PATTERN_SLUG = {
    "动词＋得／不＋起": "v-de-bu-qi",
    "动词＋下来": "v-xialai",
    "动词＋过": "v-guo",
    "动词＋开": "v-kai",
}
for lesson, name, name_en, note in USAGE:
    if name in PATTERN_SLUG:
        slug = PATTERN_SLUG[name]
    else:
        slug = re.sub(r"[^a-z0-9]+", "-", name_en.split(" ")[0].lower()).strip("-")
    grammar.append({
        "id": f"g5-class-{lesson}-{slug}",
        "name": name,
        "nameEn": name_en,
        "level": 5,
        "link": "https://resources.allsetlearning.com/chinese/grammar/HSK5_grammar_points",
        "cgwName": name_en,
        "summary": note,
    })

pdf_hash = hashlib.sha256(PDF.read_bytes()).hexdigest()
result = {
    "source": {
        "file": "data/private/raw/HSK5-plus-xia.pdf",
        "originalName": "HSK5+(下)_标准教程.pdf",
        "title": "HSK 标准教程 5 下",
        "isbn": "978-7-5619-4245-1",
        "lessons": "19-36",
        "sha256": pdf_hash,
        "extractedAt": "2026-12-01",
        "license": "Personal class material; git-ignored; do not redistribute",
    },
    "vocab": vocab,
    "grammar": grammar,
}
OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("vocab", len(vocab), "grammar", len(grammar), "sha256", pdf_hash[:12])
