# Handoff: HSK 7–9 band + 100% coverage at HSK 5, 6 and 7–9

**What (2026-12-12, Clarine: "make sure we use all of the hsk 5 and 6 and also 7"):** "HSK 7" is read as the HSK 3.0 **7–9 band** (official list only).

- `data/vocab/hsk30.json`: 359 entries that are on neither official-list source get `"official": false` and no longer count (mostly old level-7 extras). HSK 7–9 target: 5,606 words.
- `data/curriculum/grammar.json`: the 148 official 7–9 grammar rows (`g7-…`). 32 were already in story lines and are tagged in `focus.grammar`; the rest are grammar drills.
- `content/drills/hsk79-words.json`: 4,841 HSK 7–9 word drills with original examples (neutral first, written/idiom later). `content/drills/hsk79-grammar.json`: 148 grammar drills.
- Drills screen: new HSK 7–9 (words) and HSK 7–9 语法 sections; the data loads as its own chunk.
- ~20 natural words hand-woven into existing lines (洒, 钻被窝, 让座, 快车, 谣言, 诈骗, 一不小心, 要不是, 胡思乱想…). Formal 7–9 words were left to the drills on purpose.

**Coverage:** `node scripts/coverage.js` ("in stories" and "in the app overall"); `--missing 7` lists 7–9 gaps.

**Contract change:** §1b (official-only, 7 = 7–9 band) and §9 (new drill files, grammar drills).

**Next:** new episodes could aim at colloquial HSK 7–9 words from the drill list; a drilled word that a story starts using can keep its drill.
