# SOURCE — `data/curriculum/`

Pulled / authored: **2026-11-29**.

## Files

| File | What it is |
|---|---|
| `grammar.json` | 71 grammar points (levels 4–7), each with an id, Chinese/English name, level, a Chinese Grammar Wiki link and our own short Chinese summary. |
| `topics.json` | 41 conversation topics/tasks (3 each at levels 1–3, 8 each at levels 4–7). Each has a situation and a concrete speaking task in Chinese plus an English task gloss. |
| `spoken.json` | 189 spoken expressions, **levels 4–7 only**. Each has `id`, `term`, `pinyin`, `level`, `category`, `meaningEn`, `example`, `exampleEn`. |

## Inputs and licences

| Input | URL | Licence | How it was used |
|---|---|---|---|
| ivankra HSK 3.0 grammar CSV | https://github.com/ivankra/hsk30 (file `hsk30-grammar.csv`) | MIT (code); data derived from the official standard | **Level reference only** for `grammar.json` (573 rows: 48 at L1, 82 at L2, 81 at L3, 76 at L4, 71 at L5, 67 at L6, 148 at 7–9). No row text, patterns or examples were copied into the repo. |
| Chinese Grammar Wiki (AllSet Learning) | https://resources.allsetlearning.com/chinese/grammar/ | CC BY-NC-SA 3.0, **non-commercial only** | Only links and point names. `link` points to the CGW level index (`HSK4_grammar_points`, `HSK5_grammar_points`, `HSK6_grammar_points`) or the `C1_grammar_points` index for level 7; `cgwName` records the English name so a future pass can deep-link. **Summaries were written from scratch in our own words; no CGW prose was copied.** |
| 《国际中文教育中文水平等级标准》 (Ministry of Education, PRC, 2021) | http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/t20210329_523304.html | Official standard, used as reference | Topic/task and grammar level structure only. No standard text is committed. |
| `spoken.json`, `topics.json` | Authored in this repository | Original content committed under the repo licence (MIT) | All examples and task prompts are newly written for the gossip-app context. No textbook, podcast, app transcript or scraped social-media text was used. |

## Notes for the next agent

- **Level 7 = HSK 7–9 band**, matching `data/vocab/hsk30.json`.
- `spoken.json` deliberately contains **nothing at levels 1–3**. It is a seed of high-frequency spoken register (discourse markers, reactions, stance/hedging, 口语词, 惯用语, 语气词), not a replacement for the vocabulary list. Claude's native-speaker review is still required before it drives content generation.
- CGW is **non-commercial**. If the app is ever monetised, replace the `link`/`cgwName` fields or remove them and keep only our own summaries.
- Example sentences are short and conversational on purpose; they are not tied to any series/episode.
- Do not add copyrighted textbook examples or Edbert's private notes here. Private class material belongs in `data/private/` (git-ignored).
