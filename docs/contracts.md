# Contracts (v2)

Shared data shapes every agent builds against. **Owner: Claude.** If you need to change one, say so at the top of your PR and tag Claude. Don't change these silently.

Machine-readable versions + validators:
- `server/schemas/episode.v2.json`: Episode JSON Schema
- `server/schemas/series.v1.json`: Series bible JSON Schema
- `server/schemas/validate.js`: `validateEpisode(ep)` / `validateSeries(s)` → `{ ok, errors[] }`. Shape check **plus** cross-reference checks (see below). Always use these, not the raw schema.
- `test/schema.test.js` validates **every** file under `content/`, so a bad committed episode fails CI.

Reference example: `content/episodes/office-01/001.json`.

---

## 1. Levels

`level` is the **HSK 3.0** level as an integer: `4 | 5 | 6 | 7`. `7` means the 7–9 band. (Vocab data in `data/vocab/` still covers 1–9, because the grader needs to know easy words count as "known".)

**Clarine's level is HSK 5+ (between 5 and 6).** All new content starts at **5**, whose gate now leans toward 6. Content at 6 and 7 unlocks as Clarine levels up (T3.1). Reference episodes: `content/episodes/office-01/001.json` (HSK 5, ~7% above HSK 5) and `docs/samples/office-01-001.hsk7.json` (HSK 7, ~13%, which Clarine said is hard: the target for later).

### Difficulty gate (enforced by the generation pipeline, T1.4)
After excluding the episode's own target/review terms and character names:

| Episode level | `challengeShare` (tokens above HSK 5 or not in the HSK list) | New targets |
|---|---|---|
| 5 | 7–13% ("between HSK 5 and 6": raised 2026-12-01 from 5–10%, which Clarine found too easy) | 7, incl. 2–3 HSK 6 words |
| 6 | 8–15% | 7 |
| 7 | 10–20% | 8, incl. ≥ 2 俗语/惯用语/成语 used the way people actually talk |

Too low = too easy → regenerate. Too high = not listenable → regenerate. "Hard" means **native-speed spoken Chinese** (俗语, 儿化, 反问, sarcasm, things left unsaid), not 书面语 or news vocabulary.

### 1b. HSK coverage (`focus`, optional)
Goal (Clarine, 2026-12-01): over time the episodes should use every official HSK 5 and 6 word (`data/vocab/hsk30.json`) and every HSK 5–6 grammar point (`data/curriculum/grammar.json`).

- `server/coverage.js` counts a word as covered once it appears in any committed episode's lines or target terms; a grammar point once an episode lists it in `focus.grammar`.
- **HSK 5 first** (Clarine, 2026-12-03): while less than 85% of HSK 5 words or 90% of HSK 5 grammar points are covered, new episodes are written at level 5 whatever the bible says, with all 12 focus words and both grammar points from HSK 5. After that, level 6 with 9 HSK 6 + 3 leftover HSK 5 words (`focusLevel` in `server/coverage.js`; bars via `HSK5_WORDS_BAR`, `HSK5_GRAMMAR_BAR`).
- Before writing, `scripts/generate.js` picks ~12 uncovered words and 2 uncovered grammar points for that phase, and the writer is asked to use at least ¾ of the words naturally and each grammar point once. Words that don't fit a gossip chat are skipped, never forced.
- The episode stores what really happened: `focus.words` = focus words present in the final lines (checked in code), `focus.grammar` = requested grammar ids the writer placed on an existing line.
- `node scripts/coverage.js [--missing 5|6|7]` prints the totals and the gaps. Level `7` means the HSK 3.0 **7–9 band** (shown as "HSK 7–9").
- Only **official** words count: entries in `data/vocab/hsk30.json` with `"official": false` (on neither official-list source, see `data/vocab/SOURCE.md`) are left out of every total.
- Past the end of a series bible, episodes continue (up to 99) with the showrunner inventing each plot from the running threads, at the bible's last level capped at 6.

## 2. Expression IDs

`expr:` + toneless pinyin syllables joined with `-`, all lowercase.
- 说不定 → `expr:shuo-bu-ding`
- 八字还没一撇 → `expr:ba-zi-hai-mei-yi-pie`
- Homograph collision? Append a short disambiguator: `expr:da-ying-2`.

The **same expression must always have the same ID** across episodes, `data/curriculum/spoken.json` and learner state. That's how review and "used in speech" tracking work.

## 3. Episode v2 (`content/episodes/<seriesId>/<NNN>.json`)

| Field | Notes |
|---|---|
| `schemaVersion` | always `2` |
| `id` | `<seriesId>-<NNN>`, e.g. `office-01-001`. Suffix must equal `episode`. |
| `seriesId` | e.g. `office-01`. Must have a bible in `content/series/`. |
| `level` | 4–7 (see §1) |
| `title` ≤ 20 chars, `teaser` ≤ 80 chars (+ optional `teaserEn`) | |
| `previously` | 1–2 sentence recap of last episode (Chinese). `""` for episode 1. |
| `cast[]` | 2–4 speakers `{id, name, role?, voice?}`. IDs must exist in the series bible. |
| `lines[]` | 8–40 lines `{speaker, text ≤ 80 chars, en, pinyin?, tone?, pauseAfterMs? (0–1200), targets?[]}` |
| `targets[]` | **3–8 new** expressions (generated episodes aim for 7–8 since 2026-12-01; older episodes have 4) (full objects, §5); see the difficulty gate in §1 |
| `reviewTargets[]` | 0–5 IDs of **old** expressions deliberately reused |
| `mission` | `{question, questionEn, mustUse[1–3 IDs], starter, partnerRole?}` |
| `grading` | **Filled by code (`server/grading`), never by the LLM.** `{knownCoverage, challengeShare, coverageByLevel, aboveLevel[], gradedAt}` |
| `source` | `{type: "fiction" \| "real", note?, facts?, disclaimer?}` |

`tone` values: `hook setup curious confiding surprised twist thoughtful invite teasing annoyed deadpan excited`. The TTS layer maps these to pauses/speed/style.

**Cross-reference rules (enforced by `validateEpisode`):**
1. Every `lines[].speaker` is in `cast`, and at least 2 different people speak.
2. Every `lines[].targets` ID is in `targets` or `reviewTargets`.
3. **Every new and review expression is actually used in at least one line**, and that line lists it in `targets`.
4. `mission.mustUse` ⊆ targets ∪ reviewTargets; `partnerRole` is in cast.
5. No expression is both new and review; no duplicate IDs.

## 4. Series bible v1 (`content/series/<seriesId>.json`)

`{schemaVersion: 1, id, title, titleEn, premise, premiseEn?, setting, levelRange: [lo, hi], cast[], offscreen[], runningThreads[], styleNotes[], episodes[]}`

- `cast[]`: `{id, name, age, role, personality, speechHabits[≥2], catchphrases?[], voice}`. `voice` is a `zh-CN-Xiao*Neural` (female) or `zh-CN-Yun*Neural` (male) voice and must match the portrait's gender (`test/castVoices.test.js`). **`speechHabits` is what makes characters sound different.** The scriptwriter must follow them.
- `offscreen[]`: people who are gossiped *about* but never speak `{name, who}`.
- `episodes[]`: the arc `{n, title, level, beat, cliffhanger, expressionIdeas[]}`. `n` = 1..N in order, levels never go down and stay inside `levelRange`. `expressionIdeas` are suggestions; the showrunner step makes the final pick from `data/curriculum/spoken.json`.

## 5. Expression object

```jsonc
{
  "id": "expr:shuo-bu-ding",        // §2
  "term": "说不定",
  "pinyin": "shuōbudìng",            // tone marks
  "meaningEn": "maybe; who knows",
  "meaningZh": "可能、也许",          // optional
  "register": "spoken",              // spoken | slang | neutral | written
  "usageNote": "More casual than 可能…", // optional, English, 1–2 sentences
  "example": "…", "exampleEn": "…",  // a DIFFERENT sentence from the one in the episode
  "level": 5,                        // optional, 4–7
  "grammarRef": "…"                  // optional id from data/curriculum/grammar.json
}
```

The same shape is used for `data/curriculum/spoken.json` entries (minus anything episode-specific).

## 6. Learner state (client, `localStorage` key `gim:v2`)

```jsonc
{
  "version": 2,
  "level": 5,
  "expressions": {
    "expr:shuo-bu-ding": {
      "firstSeen": "2026-11-29T08:00:00Z",
      "due": "2026-12-02",          // YYYY-MM-DD, local day
      "interval": 3,                // days
      "ease": 2.5,
      "reviews": 4, "lapses": 0,
      "usedInSpeech": 2,            // times detected in Clarine's own speech
      "lastUsed": "2026-11-29T08:10:00Z"
    }
  },
  "episodesDone": ["office-01-001"],
  "streak": { "current": 3, "lastDay": "2026-11-29" }
}
```

Wrap every `localStorage` read/write in `try/catch`; an unreadable state starts fresh, never crashes.

**Level fields (T3.1, all optional; see `docs/levels.md`):**
```jsonc
{
  "episodeFeedback": { "office-01-001": { "rating": "ok", "at": "2026-12-01T10:00:00Z" } }, // easy | ok | hard
  "placement": {
    "takenAt": "2026-12-01T10:00:00Z",
    "clips": [{ "level": 5, "correct": 2, "rating": "easy" }, { "level": 6, "correct": 2, "rating": "ok" }],
    "suggested": 6,
    "sample": "换成我的话……"          // optional spoken baseline transcript, not scored
  },
  "levelHistory": [{ "level": 5, "at": "2026-12-01", "reason": "placement" }], // placement | promotion | manual | stepdown
  "settings": { "supportMode": false },
  "levelUpSnoozeUntilEpisodes": 0     // episodes left before the level-up suggestion shows again
}
```
`level` stays the single source of truth for the current level; `levelHistory` only records how it got there.

**Lesson XP (optional, added with the post-episode lesson):**
```jsonc
{
  "xp": {
    "total": 125,                                   // all-time lesson XP
    "byDay": { "2026-12-11": 27 },                  // YYYY-MM-DD → XP that day; the client keeps the last 60 days
    "dailyGoal": 30                                 // optional, default 30
  }
}
```
Finishing a lesson also counts as a study day for `streak`. Sync merge keeps the larger value per day and the larger `total`.

**我的 page (optional, 2026-12-25):**
```jsonc
{
  "bestStreak": 12,                                                       // longest streak so far
  "avatar": { "id": "susu", "mood": "smug", "at": "2026-12-25T10:00:00Z" } // a cast id and one of its six moods
}
```
Sync merge keeps the larger `bestStreak` and the later `avatar`. Medals are worked out from the state (`web/src/progress/medals.mjs`) and never stored.

**Saved words (optional, 2026-12-24):**
```jsonc
{
  "savedWords": {
    "word:打听": {
      "term": "打听", "pinyin": "dǎting", "meaningEn": "to ask about; …",
      "example": "他一直打听大刘。", "exampleEn": "He keeps asking about Da Liu.", // the line it was tapped in
      "at": "2026-12-24T08:00:00Z",   // last save or removal
      "removed": true                 // only after 移除; keeps sync/import from bringing it back
    }
  }
}
```
`term` is any text up to 40 characters: words tapped in a story, or terms the learner adds from outside the app (`hold不住`, phrases). `example` is optional.

The review schedule is a normal card in `expressions` with the same `word:` id. On merge the entry with the later `at` wins, and a removed word drops its card. Expression counts only count `expr:` ids.

## 7. Placement clips (`content/placement/hsk{5,6,7}.json`)

Shape: `server/schemas/placement.v1.json`; validate with `validatePlacement`. One clip per level: 6–12 dialogue lines `{speaker, text ≤ 60, en}` and exactly 2 questions `{q, qEn, options[3–4], answer}`. Questions test implied meaning, not vocabulary.

## 8. Data files (built by WorkBuddy, see team_plan §4)

| File | Entry shape |
|---|---|
| `data/vocab/hsk30.json` | `{word, pinyin, level (1–7, 7 = 7–9), pos?, en}` |
| `data/curriculum/grammar.json` | `{id, name, level, summaryEn, link}` (our own summary, not copied text) |
| `data/curriculum/topics.json` | `{level, topic, tasks[]}` |
| `data/curriculum/spoken.json` | Expression object (§5) with `level` **5–7 only** (≈ 50% L5, 30% L6, 20% L7) |

Every data folder has a `SOURCE.md` (URL, license, date pulled).

## 9. HSK drills (`content/drills/`)

Goal (Clarine, 2026-12-11, extended 2026-12-12): the app teaches 100% of the official HSK 5, HSK 6 and HSK 7–9 words, and every HSK 7–9 grammar point. Stories use every word that fits a casual chat; the rest are taught as drills.

- Word drills: `hsk-words.json` (HSK 5/6) and `hsk79-words.json` (HSK 7–9). Shape: `{ version: 1, note, words: [Expression (§5) + { level: 5 | 6 | 7 }] }`, `id` = `hsk:<word>` (the Chinese word itself, not pinyin, so it never collides with `expr:` ids). `register` is `neutral` or `written`; in `hsk79-words.json` neutral words come first. `example` is an **original** sentence (≤ 40 chars) that contains the word; never textbook text.
- Grammar drills: `hsk79-grammar.json`, `{ version: 1, note, points: [Expression + { level: 7, grammarId }] }`, `id` = `gram:<grammarId>`, `grammarId` = an id in `data/curriculum/grammar.json`. `term` is the pattern's key word(s) and must appear in `example`. A grammar point counts as covered if an episode tags it in `focus.grammar` or it has a grammar drill.
- `test/drills.test.js` checks every entry and that stories ∪ drills cover every official HSK 5/6/7–9 word and every HSK 7–9 grammar point. When a story starts using a drilled word, the drill can stay.
- The web app loads the HSK 7–9 files as a separate chunk after start (`loadAdvancedDrills` in `web/src/content.ts`).
- Learner state: a learned drill word is a card under `expressions` with its `hsk:` id (same SRS fields); daily review (复盘) shows them with the story expressions. The 表达本 count leaves `hsk:` ids out.
- `node scripts/coverage.js` reports coverage **in stories** and **in the app overall**.
