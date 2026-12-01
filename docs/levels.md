# Levels: placement and level-up rules (T3.1)

**Owner: Claude** (design). **Codex implements in T3.2** as pure functions plus an API; **Zcode builds the screens in T3.3.**

Principles:
1. **The app suggests, Clarine decides.** Level changes are always a suggestion with a reason; she confirms or picks another level. Manual change is always allowed.
2. **Speaking counts most.** The goal is conversation, so expressions she has *said* weigh more than ones she has only reviewed.
3. **Floor 5, ceiling 7.** The library starts at HSK 5. Level 7 means the 7–9 band.

---

## 1. Placement check (about 5 minutes)

Content: `content/placement/hsk{5,6,7}.json` (schema `server/schemas/placement.v1.json`, validated by `validatePlacement`). Each clip is one short two- or three-person gossip dialogue plus **2 comprehension questions** that test what is *implied* (sarcasm, hidden meaning), not just vocabulary.

Flow, for each clip in order 5 → 6 → 7:
1. Play the clip once at normal speed. Text is **hidden** (this is a listening check). One replay allowed.
2. Self-rating: **听懂了大部分** (`easy`) · **一半左右** (`ok`) · **很吃力** (`hard`).
3. The 2 questions (options shuffled in the UI; store the original index).
4. **Stop early** if a clip is not passed: no need to suffer through harder ones.

After clip 6 there is one optional **spoken answer** to 「换成你，份子钱你会给多少？为什么？」. Store the transcript as a baseline sample (`placement.sample`). It is **not scored**; it lets us show her later how much her speaking has changed.

### Scoring
```
passed(clip) = correctAnswers == 2 && selfRating != 'hard'
start level  = 5
if passed(5) and passed(6):           start = 6
if passed(5), passed(6), passed(7):   start = 7
```
If clip 5 is not passed, the start is still 5 (the floor), with **support mode** on: pinyin and English toggles visible by default and playback at 0.85×. Support mode is just a setting she can turn off.

| Clip 5 | Clip 6 | Clip 7 | Result |
|---|---|---|---|
| 2/2 easy | 2/2 ok | 2/2 ok | **7** |
| 2/2 easy | 2/2 ok | 1/2 ok | **6** |
| 2/2 ok | 2/2 hard | (skipped) | **5** |
| 2/2 hard | (skipped) | (skipped) | **5** |
| 1/2 easy | (skipped) | (skipped) | **5** + support mode |

Placement can be retaken any time from Profile. The result is a **suggestion** screen ("建议从 HSK 6 开始"), with buttons for the suggested level and the other levels.

---

## 2. Level-up: from level L to L+1

Definitions, over learner state (`docs/contracts.md` §6):
- `exprLevel(id)` = the expression's `level` from its episode target or from `spoken.json`; if missing, the level of the episode where it was first seen.
- **Spoken** expression: `usedInSpeech ≥ 1`.
- **Solid** expression: `reviews ≥ 3` **and** `interval ≥ 7` (days).
- **Episode at level L**: an entry in `episodesDone` whose episode has `level == L`.

Clarine is **ready for L+1** when **all four** hold:

| # | Signal | Rule | L5 → 6 | L6 → 7 |
|---|---|---|---|---|
| A | Listening volume | episodes done at level L | ≥ 8 | ≥ 10 |
| B | Listening comfort | of her last 5 rated episodes at level L, rated `hard` | ≤ 1 | ≤ 1 |
| C | Speaking | spoken expressions with `exprLevel ≥ L` | ≥ 20 | ≥ 25 |
| D | Retention | among expressions with `exprLevel ≥ L` and `reviews ≥ 3`: share that are solid, with at least 15 such expressions | ≥ 75% | ≥ 75% |

**Stretch mode:** when 3 of the 4 hold, **1 in every 4** new episodes she starts is from level L+1 (where the library has one). The UI labels it 「挑战一下」. Ratings on stretch episodes don't count toward B for level L.

**When all 4 hold:** show the suggestion once per day until she answers: 「你最近听得很轻松，也开口用了 N 个新表达，要不要试试 HSK L+1？」 with **升级** / **再练练** buttons. 再练练 snoozes for 3 episodes.

## 3. Too hard: suggest easing off

If her **last 3 rated episodes at the current level are all `hard`**:
- L > 5: suggest stepping down one level, or turning on support mode.
- L = 5: suggest support mode (it can't go below 5).

Never step down automatically.

## 4. Episode feedback (new, tiny)

After each episode (before the mission), one tap: **听懂了多少？** 大部分 / 一半左右 / 很吃力 → stored as `episodeFeedback[episodeId] = { rating: 'easy' | 'ok' | 'hard', at }`. This drives B and §3. Skipping is allowed; skipped episodes don't count toward B.

---

## 5. Test vectors for T3.2

`readiness(state, L)` returns `{ A, B, C, D, ready, stretch }`. With `L = 5`:

| Case | Episodes @5 | Last-5 ratings @5 | Spoken (≥5) | Reviewed≥3 (≥5) / solid | Expected |
|---|---|---|---|---|---|
| 1 | 8 | ok, easy, ok, hard, easy | 20 | 20 / 15 (75%) | A B C D → **ready** |
| 2 | 7 | (same) | 20 | 20 / 15 | A ✗ → stretch (3/4) |
| 3 | 8 | hard, hard, ok, ok, ok | 20 | 20 / 15 | B ✗ → stretch |
| 4 | 8 | ok ×5 | 19 | 20 / 15 | C ✗ → stretch |
| 5 | 8 | ok ×5 | 20 | 14 / 14 | D ✗ (fewer than 15 reviewed) → stretch |
| 6 | 8 | ok ×5 | 20 | 20 / 14 (70%) | D ✗ → stretch |
| 7 | 3 | hard ×3 | 2 | 0 / 0 | 0/4 → not ready; last 3 hard → **support-mode suggestion** |
| 8 | 8 | only 3 rated, all easy | 20 | 20 / 16 | B uses the rated ones (0 hard) → **ready** |

`placementResult(answers)`: use the table in §1.

---

## 6. Known limitation: idioms made of easy words

The difficulty gate (`challengeShare`) counts **words** above HSK 5. Spoken idioms made of easy characters (黄了, 悬, 脸都绿了, 台阶, 拆台) look easy to it even when they are hard to understand. The HSK 7 placement clip scores only ~9% for this reason, although its questions are clearly harder.

**Follow-up for Codex (grader):** also count each occurrence of a `spoken.json` expression with `level ≥ 6` as challenge tokens (weighted by its character length), so idiom-heavy HSK 6–7 episodes are measured fairly.
