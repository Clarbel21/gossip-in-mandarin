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

`level` is the **HSK 3.0** level as an integer: `4 | 5 | 6 | 7`. `7` means the 7–9 band. The app never serves content below 4. (Vocab data in `data/vocab/` still covers 1–9, because the grader needs to know easy words count as "known".)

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
| `targets[]` | **3–5 new** expressions (full objects, §5) |
| `reviewTargets[]` | 0–5 IDs of **old** expressions deliberately reused |
| `mission` | `{question, questionEn, mustUse[1–3 IDs], starter, partnerRole?}` |
| `grading` | **Filled by code (`server/grading`), never by the LLM.** `{knownCoverage, coverageByLevel, aboveLevel[], gradedAt}` |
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

- `cast[]`: `{id, name, age, role, personality, speechHabits[≥2], catchphrases?[], voice}`. **`speechHabits` is what makes characters sound different.** The scriptwriter must follow them.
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
      "usedInSpeech": 2,            // times detected in Edbert's own speech
      "lastUsed": "2026-11-29T08:10:00Z"
    }
  },
  "episodesDone": ["office-01-001"],
  "streak": { "current": 3, "lastDay": "2026-11-29" }
}
```

Wrap every `localStorage` read/write in `try/catch`; an unreadable state starts fresh, never crashes.

## 7. Data files (built by WorkBuddy, see team_plan §4)

| File | Entry shape |
|---|---|
| `data/vocab/hsk30.json` | `{word, pinyin, level (1–7, 7 = 7–9), pos?, en}` |
| `data/curriculum/grammar.json` | `{id, name, level, summaryEn, link}` (our own summary, not copied text) |
| `data/curriculum/topics.json` | `{level, topic, tasks[]}` |
| `data/curriculum/spoken.json` | Expression object (§5) with `level` **4–7 only** |

Every data folder has a `SOURCE.md` (URL, license, date pulled).
