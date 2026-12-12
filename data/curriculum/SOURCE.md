# SOURCE — `data/curriculum/`

Pulled / authored: **2026-11-29**.

## Files

| File | What it is |
|---|---|
| `grammar.json` | 310 grammar points: 24 at HSK 4, **71 at HSK 5, 67 at HSK 6, 148 in the 7–9 band** (level 7). Each has an id, Chinese/English name, level, a Chinese Grammar Wiki level-index link and our own one-line Chinese summary. The HSK 5 and HSK 6 sections now map one-to-one to the official grammar rows; see T0.9 in `docs/handoff/T0.9.md`. |
| `topics.json` | 41 conversation topics/tasks (3 each at levels 1–3, 8 each at levels 4–7). Each has a situation and a concrete speaking task in Chinese plus an English task gloss. |
| `spoken.json` | 362 spoken expressions, **levels 5–7 only** (119 / 201 / 42). The first 210 (105 / 63 / 42) are from T0.3; 72 more (8 at L5, 64 at L6) were added by Claude on 2026-12-01 (T0.7) for the "between HSK 5 and 6" level; a further 80 were added by WorkBuddy on 2026-12-01 (T0.7 extension; Claude moved 6 basic ones to L5), all with original examples. The original 50/30/20 seed is intentionally L6-heavy now because Clarine is working between HSK 5 and 6. Single words already in `hsk30.json` were left out on purpose: the grader treats level ≥ 6 spoken entries as multi-word expressions. Each is an Expression object per `docs/contracts.md` §5 on PR #4: `id`, `term`, `pinyin`, `meaningEn`, `meaningZh`, `register`, `usageNote`, `example`, `exampleEn`, `level`. IDs use toneless pinyin syllables joined by hyphens, so they match the expression IDs in the sample episodes. |

## Inputs and licences

| Input | URL | Licence | How it was used |
|---|---|---|---|
| ivankra HSK 3.0 grammar CSV | https://github.com/ivankra/hsk30 (file `hsk30-grammar.csv`) | MIT (code); data derived from the official standard | Level and point reference for `grammar.json` (573 rows: 48 at L1, 82 at L2, 81 at L3, 76 at L4, **71 at L5, 67 at L6**, 148 at 7–9). T0.9 mapped the 138 HSK 5/6 rows to one entry each, and the 2026-12-12 HSK 7–9 pass mapped all 148 7–9 rows (ids `g7-…`, `officialNo` 426–573); only the point names/pattern labels are reused, and every summary is written from scratch. No row explanations or examples were copied. |
| Chinese Grammar Wiki (AllSet Learning) | https://resources.allsetlearning.com/chinese/grammar/ | CC BY-NC-SA 3.0, **non-commercial only** | Only links and point names. `link` points to the CGW level index (`HSK4_grammar_points`, `HSK5_grammar_points`, `HSK6_grammar_points`) or the `C1_grammar_points` index for level 7. For the 138 HSK 5/6 rows added in T0.9, `cgwName` is a short English descriptor written by us, not a verified article title; a future pass can replace it with a deep link. **Summaries were written from scratch in our own words; no CGW prose was copied.** |
| 《国际中文教育中文水平等级标准》 (Ministry of Education, PRC, 2021) | http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/t20210329_523304.html | Official standard, used as reference | Topic/task and grammar level structure only. No standard text is committed. |
| `spoken.json`, `topics.json` | Authored in this repository | Original content committed under the repo licence (MIT) | All examples and task prompts are newly written for the gossip-app context. No textbook, podcast, app transcript or scraped social-media text was used. |

## Notes for the next agent

- **Level 7 = HSK 7–9 band**, matching `data/vocab/hsk30.json`.
- `spoken.json` deliberately contains **nothing at levels 1–4**. It is a seed of spoken register above everyday HSK 5 conversation: 俗语/惯用语, spoken verb phrases, casual 成语, pushback and sarcasm, plus nuanced discourse markers. It is not a replacement for the vocabulary list. `usageNote` states when natives use each item and how casual or rude it is.
- Level tags are a curriculum mapping of these strings, not an official HSK classification. The seven expressions shared with Claude's sample episodes keep the exact IDs and wording from those episodes; their canonical level follows the HSK 5 sample (a later episode may raise the level for that episode).
- IDs follow `docs/contracts.md` §2 (`expr:` + toneless syllables joined with `-`), replacing the earlier compact IDs, and match `toExprId(pinyin)` from `server/exprId.js` for all 362 entries. The review check `node -e "const s=require('./data/curriculum/spoken.json');const {toExprId}=require('./server/exprId');console.log(s.filter(e=>toExprId(e.pinyin)!==e.id).map(e=>e.term))"` prints `[]`. This also gives `expr:kai-lv-deng` (ü → v), `expr:na-kai-dao` and `expr:chi-ya-ba-kui`.
- CGW is **non-commercial**. If the app is ever monetised, replace the `link`/`cgwName` fields or remove them and keep only our own summaries.
- Example sentences are short and conversational on purpose; they are not tied to any series/episode.
- Do not add copyrighted textbook examples or Clarine's private notes here. Private class material belongs in `data/private/` (git-ignored).
- T0.9: HSK 5 and HSK 6 are complete one-entry-per-official-row lists (71 / 67). A few earlier CGW-only L5/L6 patterns that are not official HSK rows were removed so the counts match the standard; none were referenced by episodes or `spoken.json`. Clarine's private HSK 6 material was used only as a local cross-check and contributed no text here.
- 2026-12-12 (HSK 7–9 pass): the 14 earlier CGW-based level-7 entries were replaced by the 148 official 7–9 rows (none were referenced by episodes). Names and English labels are short descriptors written by us; summaries and every drill example (`content/drills/hsk79-grammar.json`) are original.
