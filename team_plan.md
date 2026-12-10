# TEAM_PLAN — 吃瓜学中文 v2

> **Every AI agent: read this whole file before you touch code.** It is the single source of truth.
> When you finish a task, update the **Status board** (section 8) in the same PR.
> Team: **Claude · Codex · Zcode · WorkBuddy** (Trae is not used).
> Owner / final decision maker: **Clarine** (repo: `Clarbel21/gossip-in-mandarin`).

---

## 1. Goal

Take Clarine from **HSK 5 → HSK 7** with one focus: **speaking Mandarin like a native in real conversation.**
Reading/writing characters, exam tricks, and handwriting are out of scope.

The hook stays: **gossip.** Clarine learns best when the story is juicy. So the app needs to feel like a drama series Clarine wants to keep listening to, and each episode should quietly train natural spoken Chinese.

**We know v2 is working when:**
1. Clarine opens the app and is listening to a new episode in **≤ 2 taps** (no typing a topic first).
2. Each episode uses mostly words Clarine already knows (**~95%**) plus a small set of new spoken expressions (i+1).
3. Expressions come back later (in review and in later episodes) until Clarine can **say them unprompted**.
4. The app tracks whether Clarine **actually used** a target expression when speaking, not just whether it was seen.
5. Difficulty climbs automatically from HSK 5 → 6 → 7. (Update 2026-11-29: Clarine tested both. HSK 7 = hard, so **start at HSK 5** and move up via level-up rules. See the difficulty gate in `docs/contracts.md` §1.)

---

## 2. Audit of the current repo (commit `44a809a`)

**What already works and should be kept**
- Express server + an OpenAI-compatible LLM client (`server/llm.js`) with JSON extraction and fallback. It's solid.
- Pluggable TTS (browser / Azure / OpenAI) with speed control, segment replay and highlighting.
- The "friend leaning in to tell you something" voice in `scriptwriter.js` is a good direction.
- Partner agent does reaction → follow-up → "more natural way to say it" without nitpicking. Good tone.
- Demo mode is honest. Tests exist (`node --test`, 18 passing).

**Why it feels bad (problems ranked by impact on the goal)**

| # | Problem | Why it matters for "converse like a native" |
|---|---|---|
| P1 | **It's a monologue.** One narrator, no back-and-forth. | Real conversation means turn-taking, interrupting, backchanneling (真的假的？/ 不会吧 / 然后呢？). The learner never hears that. |
| P2 | **Level hard-coded to HSK 4–5** (prompts + a fixed `HSK 4–5` badge). | No path to HSK 7. Nothing gets harder. |
| P3 | **No memory.** No history, no saved expressions, no review. 3 expressions per story, then forgotten. | Vocabulary that isn't reviewed doesn't stick. Zero retention loop. |
| P4 | **High friction.** You have to invent a topic and wait 10–30 s for every episode. | Kills the "just one more episode" habit. A gossip app needs a feed. |
| P5 | **No continuity.** Every story has new strangers. | Gossip is addictive because you know the people. Recurring characters = reason to come back. |
| P6 | **Speaking is optional and unmeasured.** Partner chats but never asks the learner to use the new expressions, and never checks. | Recognition ≠ production. HSK 7 speaking needs active use. |
| P7 | **No vocabulary grading.** The LLM *says* HSK 4–5, but nothing checks it. | Stories can be too easy or too hard, randomly. |
| P8 | **Effort spent on the wrong thing.** Lots of code for "real story" mode privacy/scrubbing, and for voice comparison pages. | These are nice-to-haves. The learning loop is missing. |
| P9 | **Frontend is one 857-line `app.js`.** | Hard for 4 agents to work in parallel without conflicts. |

---

## 3. Product direction for v2 (the core loop)

```
[Episode feed]  →  [Listen: 2–3 friends gossiping (dialogue)]  →  [Unlock 3–5 spoken expressions]
      ↑                                                                    ↓
[Next episode reuses old expressions]  ←  [Speaking mission: give your take, MUST use 2 targets]
                                                                           ↓
                                            [Feedback: did you use them? more native phrasing]
                                                                           ↓
                                            [Expression bank + spaced review (SRS)]
```

Key decisions (defaults unless Clarine overrides, see section 9):
- **Dialogue format is the default.** 2–3 recurring characters gossip. Narrator mode stays as an option.
- **Series, not one-offs.** Start with 2–3 "shows" (e.g. 办公室那些事 / 合租日记 / 大学群聊). Same cast, ongoing drama, cliffhangers.
- **Pre-generated library + on-demand generation.** A library of graded episodes in `content/` so the app works instantly and with no API key. LLM generation is for "next episode" and custom topics.
- **Spoken register first.** Targets are things natives actually *say*: 口语词, 惯用语, 语气词, 网络流行语 (common ones), discourse markers (说白了, 反正, 你想啊, 关键是…), reactions, hedging, disagreeing politely. Avoid 书面语 unless tagged as such.
- **Real-story mode is demoted** to a secondary "submit your own story" button. Keep the code, stop investing in it.

---

## 4. Input data: sources and rules

"Extract all available Chinese lessons" means: **build our own structured curriculum from openly licensed data**, plus Clarine's own class notes kept private.

| Source | What we take | License | Where it goes |
|---|---|---|---|
| `drkameleon/complete-hsk-vocabulary` | HSK 3.0 word lists by level, pinyin, glosses | MIT | `data/vocab/` |
| `ivankra/hsk30` | Cleaned HSK 3.0 list with POS, used to cross-check | MIT (code); data derived from official list | `data/vocab/` |
| CC-CEDICT | Dictionary glosses for words missing from the HSK lists | CC BY-SA 4.0 (attribute, share-alike) | `data/dict/` |
| 《国际中文教育中文水平等级标准》 (official HSK 3.0 standard) | Grammar points per level, topic/task lists per level | Official standard. Use as reference lists only | `data/curriculum/` |
| Chinese Grammar Wiki (AllSet Learning) | Grammar point names, levels, links | CC BY-NC-SA 3.0, **non-commercial only** | `data/curriculum/` (links + our own summaries, not copied text) |
| Tatoeba | Example sentences (zh–en) | CC BY 2.0 FR | `data/sentences/` |
| **Clarine's own class materials** (slides, notes, PDFs) | Vocab + grammar points from Clarine's lessons | Personal use only | `data/private/` (**git-ignored, never committed**) |

**Hard rules for every agent:**
- Do **not** commit copyrighted textbooks (HSK标准教程, 发展汉语, etc.), podcast transcripts, app content, or scraped social-media posts. Using them as *private reference* for "which grammar points exist" is fine. Copying their text into the repo is not.
- Trending gossip topics (Weibo/小红书 hot topics) may be used as **topic ideas only**. All story text must be original.
- Every dataset in `data/` needs a `SOURCE.md` with URL, license and date pulled.
- If Clarine ever wants to monetize the app, the Grammar Wiki data must be removed or replaced (NC license).

---

## 5. Architecture and shared contracts

Keep the Node + Express backend. Rebuild the frontend in a modular structure (stack decision in section 9).

```
content/                    # pre-generated episodes (JSON), committed
  series/<seriesId>.json    # cast, premise, level range
  episodes/<seriesId>/<n>.json
data/
  vocab/ dict/ curriculum/ sentences/   # processed open data + SOURCE.md each
  private/                  # git-ignored: Clarine's class materials
scripts/                    # data pipeline + content generation + grading CLIs
server/
  agents/scriptwriter.js    # v2: dialogue, level-aware, uses curriculum + review targets
  agents/partner.js         # v2: speaking missions + usage detection
  grading/                  # HSK level grader (segment text → % per level)
  srs/                      # spaced repetition scheduler (pure functions)
  routes/                   # split index.js routes
web/ (or public/)           # new frontend
docs/                       # handoff notes, ADRs
```

> **Authoritative version: `docs/contracts.md` + `server/schemas/`.** The sketch below is the original idea; where they differ, the contracts doc wins.

### 5.1 Episode JSON v2 (contract — owner: Claude; changes need a PR note)

```jsonc
{
  "id": "office-01-003",
  "seriesId": "office-01",
  "episode": 3,
  "level": 5,                       // HSK 3.0 band: 4 | 5 | 6 | 7
  "title": "...", "teaser": "...",
  "cast": [{ "id": "xiaolin", "name": "小林", "role": "爱八卦的同事", "voice": "zh-CN-XiaoxiaoNeural" }],
  "lines": [
    { "speaker": "xiaolin", "text": "诶，你听说没？", "en": "Hey, did you hear?", "tone": "hook", "pauseAfterMs": 300 }
  ],
  "targets": [                      // 3–5 NEW spoken expressions
    { "id": "expr:shuobaile", "term": "说白了", "pinyin": "shuō bái le",
      "meaningEn": "to put it bluntly", "meaningZh": "直接说", "register": "spoken",
      "example": "...", "exampleEn": "...", "grammarRef": "optional curriculum id" }
  ],
  "reviewTargets": ["expr:fanlian"],   // OLD expressions deliberately reused in this episode
  "mission": {
    "question": "要是你是小林，你会去问老板吗？", "questionEn": "...",
    "mustUse": ["expr:shuobaile", "expr:fanlian"],
    "starter": "说白了，我觉得……"
  },
  "grading": { "knownCoverage": 0.95, "aboveLevel": ["..."] },   // filled by the grader, not the LLM
  "source": { "type": "fiction" }
}
```

### 5.2 Learner state (client-side first, `localStorage` key `gim:v2`)

```jsonc
{
  "level": 5,
  "expressions": { "expr:shuobaile": { "firstSeen": "...", "due": "...", "interval": 3, "ease": 2.5,
                                        "reviews": 4, "usedInSpeech": 2 } },
  "episodesDone": ["office-01-001"],
  "streak": { "current": 3, "lastDay": "2026-11-29" }
}
```

---

## 6. Who does what (by strength)

| Agent | Strength we're using | Owns |
|---|---|---|
| **Claude** | Architecture, prompt design, Chinese pedagogy, careful review | Contracts (section 5), scriptwriter + partner prompts, curriculum design, **code review of every PR**, final QA of Chinese quality |
| **Codex** | Well-scoped engineering tasks with tests, refactors, CI | Backend: route split, HSK grader, SRS engine, persistence, API endpoints, CI pipeline |
| **Zcode** (GLM, native-level Chinese, cheap at high volume, can visually check pages) | Frontend builds + bulk Chinese content | New frontend UI; **batch-generating the episode library** with the scriptwriter prompt; native-ness pass on content |
| **WorkBuddy** (Tencent desktop agent: files, documents, data, reports) | Collecting/cleaning data, working with local files and PDFs | Data pipeline inputs: download + clean open datasets, extract Clarine's class materials into `data/private/`, topic research, weekly progress report |

**Rule of thumb:** Claude designs it and reviews it, Codex builds the logic, Zcode builds the UI and writes the content, WorkBuddy gets the data.

---

## 7. Task list (phased)

Format: **ID · Owner · Task** → *Done when…* · depends on

### Phase 0: Foundation (week 1)
- **T0.1 · Claude · Finalize contracts.** Write `docs/contracts.md` with the Episode v2 + learner-state schemas and a JSON Schema file `server/schemas/episode.v2.json`. → *Done when:* schema validates the sample episode. · —
- **T0.2 · WorkBuddy · Open vocab data.** Pull HSK 3.0 lists (drkameleon + ivankra), merge into `data/vocab/hsk30.json` (`{word, pinyin, level, pos, en}`), plus `SOURCE.md`. "HSK 3.0" is the *new exam version* (9 levels), not level 3. Keep **all** levels here (1–9) because the grader must know easy words count as "known". → *Done when:* ≥ 11,000 entries, levels 1–7(7–9 band), no duplicates. · —
- **T0.3 · WorkBuddy · Curriculum lists.** Build `data/curriculum/grammar.json` (grammar point id, name, level, CGW link) and `data/curriculum/topics.json` (conversation topics/tasks per level from the HSK 3.0 standard), plus a hand-picked `data/curriculum/spoken.json` seed of ≥ 150 spoken expressions at **HSK 5 to 7–9 only**, ≈ 50% L5 / 30% L6 / 20% L7 (drop everyday phrases an HSK 5 speaker already uses), tagged by level (Claude reviews). → *Done when:* files exist with `SOURCE.md`; Claude approved spoken list. · —
- **T0.4 · WorkBuddy · Clarine's class materials.** Clarine drops files in `data/private/raw/`. Extract vocab + grammar points into `data/private/class_notes.json` using the same shape as T0.2/T0.3. `data/private/` is already in `.gitignore`. → *Done when:* JSON exists locally, nothing private in git. · Clarine provides files
- **T0.5 · Codex · Repo restructure + CI.** Split `server/index.js` into `server/routes/*`, add GitHub Actions running `npm test` on PRs, add ESLint + Prettier. No behavior change. → *Done when:* CI green, all existing tests pass. · —
- **T0.6 · Codex · HSK grader.** `server/grading/`: segment Chinese text (use `nodejieba` or similar), look up words in `hsk30.json`, return `{coverageByLevel, aboveLevel[], unknown[]}`. CLI: `node scripts/grade.js <file>`. → *Done when:* unit tests on 3 hand-checked samples. · T0.2

### Phase 1: Core loop v2 (weeks 2–3)
- **T1.1 · Claude · Scriptwriter v2 prompt.** Dialogue between cast members, level-aware (4/5/6/7), takes `targets` + `reviewTargets` + series memory (previous episode summary), outputs Episode v2. Includes level-specific style guides (HSK 7 = faster, more idioms, sarcasm, implicit meaning). → *Done when:* 5 sample episodes pass schema + the **difficulty gate** in `docs/contracts.md` §1 and read naturally. · T0.1, T0.3, T0.6
- **T1.2 · Claude · Series bible.** Write `content/series/*.json` for 3 shows: cast, personalities, running conflicts, 10-episode arc outline each. · T0.1
- **T1.3 · Zcode · Generate episode library.** Run the scriptwriter (`scripts/generate.js`, built by Codex in T1.4) to produce ≥ 30 episodes (3 series × 10) at the levels in each series bible (uni 5, flat 5→6, office 5→7). First batch: **HSK 5 episodes only**. Do a native-ness pass on every line (does a real person say this?). → *Done when:* all pass schema + grader; Claude spot-checks 10. · T1.1, T1.2, T1.4
- **T1.4 · Codex · Content pipeline + API.** `scripts/generate.js` (calls scriptwriter → grader → retries if outside the difficulty gate, too easy OR too hard → writes file), `GET /api/episodes`, `GET /api/episodes/:id`, `POST /api/episodes/next` (on-demand). → *Done when:* tested; works without a key using the library. · T0.5, T0.6
- **T1.5 · Codex · SRS engine.** `server/srs/` pure functions (SM-2-style): `schedule(card, grade)`, `dueToday(state)`. Shared with the client (export as ES module). → *Done when:* unit tests cover intervals and lapses. · T0.1
- **T1.6 · Zcode · New frontend.** Screens: Feed (series → episodes, "continue" button) · Player (dialogue view with speaker avatars, tap a line to replay, toggle pinyin/English per line, tap a word for gloss) · Expressions (cards from the episode) · Review (daily SRS queue) · Profile (level, streak, bank size). Mobile-first. Reuse the existing TTS `Player` logic, with a different voice per cast member. → *Done when:* full loop works on library content in Chrome + Edge mobile view; screenshots in PR. · T0.1 (can start with mock JSON)

- **T1.7 · Claude · Restyle to the approved design.** (Moved from Zcode: Clarine put Claude in charge of design, 2026-12-01.) Apply `docs/design/README.md` across `web/` (feed, player, expressions, mission, review, profile), with a `<CharacterAvatar id mood size>` component holding the SVG placeholders. → *Done when:* screens match `docs/design/mockup-playful.png`; screenshots in the PR. · T1.6
- **T1.8 · Clarine (+ image AI or illustrator) · Character art.** 9 characters × 4 expressions per `docs/design/characters.md`, dropped into `web/src/assets/characters/`. · T1.7

### Phase 2: Speaking (weeks 4–5)
- **T2.1 · Claude · Partner v2 prompt.** Speaking mission mode: partner plays a cast member, pushes Clarine to give an opinion, checks `mustUse` expressions, then feedback in 3 parts: ✅ used / ❌ missed (with a nudge), one "a native would say…" upgrade, one follow-up to keep talking. At HSK 6–7, the partner pushes back and disagrees so Clarine has to argue. → *Done when:* 10 test transcripts reviewed. · T1.1
- **T2.2 · Codex · Usage detection.** Server-side check whether each `mustUse` expression (and close variants) appears in the user's utterance; update `usedInSpeech` in learner state. Don't rely on the LLM alone. → *Done when:* tests incl. variants (e.g. 翻脸了 / 翻了脸). · T1.5
- **T2.3 · Zcode · Speaking UI.** Mic-first mission screen, live transcript, expression checklist that ticks as each one is said, "shadow this line" mode (play line → learner repeats → show transcript diff). → *Done when:* works in Chrome/Edge; graceful text fallback. · T1.6, T2.2
- **T2.4 · Codex · Better speech-to-text (optional).** Server STT endpoint (Whisper-compatible) as an alternative to browser recognition for accuracy. · T0.5

### Phase 3: Progression (week 6)
- **T3.1 · Claude · Placement + level-up rules.** 5-minute placement (listen to 3 clips at different levels + self-rating + one spoken answer). Level-up rule, e.g. 80% of the current level's spoken list in the bank with ≥ 1 use in speech. · T0.3
- **T3.2 · Codex · Implement placement + level logic + progress stats API.** · T3.1, T1.5
- **T3.3 · Codex (was Zcode) · Progress dashboard.** Words/expressions known per level, expressions used in speech, streak, "HSK 7 path" bar. **Build the data + logic** (`web/src/progress/` hook reading `/api/progress` and local learner state, with a static-site fallback) and plain unstyled markup in a new `web/src/screens/Progress.tsx`; Claude does the visual design in a follow-up. · T3.2
- **T3.4 · WorkBuddy · Weekly report.** Every Sunday, export learner state (Clarine shares the JSON) and produce a short report: episodes done, expressions learned vs actually used, weak spots, plan for next week. · T3.2

### Phase 4: Ship (week 7)
- **T4.1 · Codex · Server persistence.** SQLite (or a hosted DB) so progress syncs across phone and laptop. Simple single-user auth. · T3.2
- **T4.2 · Claude (was Zcode) · PWA.** The site is already on GitHub Pages (#37). Make it installable: manifest + service worker that caches the app and episodes for offline listening, works under the `/gossip-in-mandarin/` base path. No external CDNs. Icons: use placeholders; Claude supplies final art. · T1.6
- **T0.8 · WorkBuddy · HSK 6 class material (private).** Clarine uploaded her HSK 6 class content to WorkBuddy. Same rules as T0.4: everything derived from it goes in `data/private/` (git-ignored), never in a commit or PR. Commit only a script (e.g. `scripts/private-hsk6-check.js`) that, when the private files exist, reports which class words/grammar already appear in `data/curriculum/spoken.json` and `content/episodes/`, and lists the class items not yet covered, so the generate step can prefer them. The script must do nothing (exit 0 with a note) when `data/private/` is missing, e.g. on CI. No class text in code, tests or fixtures. · T0.4
- **T5.1 · Claude · HSK 5–6 coverage.** Done (this PR): generation steers each episode to uncovered HSK 5/6 words and grammar points, episodes continue past the bible, coverage report in every generate run. See docs/contracts.md §1b.
- **T0.9 · WorkBuddy · Full HSK 5–6 grammar list.** `data/curriculum/grammar.json` has only 16 HSK 5 and 17 HSK 6 points; the official standard has about 71 and 67. Add the missing ones (same fields, ids `g5-…` / `g6-…`, our own one-line Chinese summary, no copied text; the ivankra CSV may be used as a level/name reference as before). Use Clarine's HSK 6 class material only privately to check you haven't missed anything; never commit it. Update `data/curriculum/SOURCE.md`. · T0.3
- **T4.4 · Claude · Generate episodes on GitHub.** Done (#40): Actions → "generate episodes" writes episodes with the key in repo secrets and redeploys the site.
- **T4.5 · Codex · Live AI partner on the website (bring your own key).** On the static site, a "My AI key" field in Profile (key stored only in this browser's localStorage, never sent anywhere but the LLM provider, with a "forget key" button). When set, the mission screen calls the provider directly (OpenAI-compatible `/chat/completions`, default Zhipu `glm-5.3-flash`) using the same `prompts/partner/*` text bundled at build time, plus the client-side usage check. **First check** that Zhipu allows browser (CORS) calls from `https://clarbel21.github.io` with a keyless preflight (`OPTIONS` with `Origin` + `Access-Control-Request-Headers: authorization,content-type`); if not, stop and report in the PR. **No real API key is used anywhere in this task**: tests mock the provider, and Clarine tests with her own key on the live site after merge. Plain markup only; Claude styles it. Tests for prompt assembly and key handling. · T2.1, T2.2
- **T0.7 · Claude · More HSK 5–6 expressions.** Clarine's level is now "between HSK 5 and 6". Add ~80 spoken expressions at HSK 6 level to `data/curriculum/spoken.json` (open/own sources only, no textbook or app text), each with a natural example line a native would say in a casual chat. Keep the 50/30/20 balance notes up to date. Validate with `npm test`. · T0.3
- **T4.3 · Claude · Final review.** Full-loop QA, README rewrite, cleanup of dead code (compare page → optional), security check (no keys client-side). · all

---

## 8. Status board (update in every PR)

| ID | Owner | Status | Branch / PR | Notes |
|---|---|---|---|---|
| T0.1 | Claude | done | #4 | contracts.md + schemas + validators + sample episode |
| T0.2 | WorkBuddy | done | #6 | data/vocab/hsk30.json (11k words, HSK 1–9) |
| T0.3 | WorkBuddy | done | #6 | grammar.json, topics.json, spoken.json (210 expressions, 50/30/20 across HSK 5/6/7) |
| T0.4 | WorkBuddy | done | #21 | private class notes (649 words, 50 grammar points); all class-derived data stays in data/private/ |
| T0.5 | Codex | done | #7 | Route split, ESLint and Prettier. Shared CI landed in PR #5. |
| T0.6 | Codex | done | #3 | grader + challengeShare; all 4 HSK 5 episodes pass the gate |
| T1.1 | Claude | done | #8 | 3-step pipeline + 4 HSK-5 sample episodes; real-LLM run pending (Clarine's key) |
| T1.2 | Claude | done | #4 | 3 series bibles; also moved prompts to prompts/, added AGENTS.md |
| T1.3 | Zcode | done | #29 | 9 episodes across 3 series; Claude fixed dialect voice/words and 3 gate misses before merge |
| T1.4 | Codex | done | #17, #33 | scripts/generate.js + GET /api/episodes; POST /api/episodes/next personalised from synced learner state |
| T1.5 | Codex | done | #11 | server/srs/index.mjs; follow-up in T2.2: speech use should count ≥ a "good" review |
| T1.6 | Zcode | done | #12 | web/ (Vite + React + TS): feed, player, expressions, mission (typed), review, profile |
| T1.7 | Claude | done | #36 | all 6 screens restyled, CharacterAvatar (9 characters × 4 moods), bundled fonts, no emoji |
| T1.8 | Clarine | todo | | character art, see docs/design/characters.md |
| T2.1 | Claude | done | #10 | mission partner; real-LLM transcripts pending |
| T2.2 | Codex | done | #14, #22 | usageDetect (general V–O rule, 没沉住气 counts) + /api/missions + speech use = "good" review |
| T2.3 | Zcode | done | #18, #25 | mic-first mission screen on the real /api/missions; polish pending (checklist spacing, textarea style) |
| T2.4 | Codex | done | #34 | optional server STT fallback (off unless STT key set); button fitted into new Mission design |
| T3.1 | Claude | done | #24 | docs/levels.md rules + test vectors, 3 placement clips, schema |
| T3.2 | Codex | done | #28 | server/levels (placement, readiness, stretch, support), /api/placement (answers hidden) + /api/progress; idiom-aware grader |
| T3.3 | WorkBuddy, Claude | done | #48, #56 | data + logic (WorkBuddy); design, Chinese labels, HSK 5/6 coverage card (Claude) |
| T3.4 | WorkBuddy | done | #35 | weekly report script |
| T4.1 | Codex | done | #23 | SQLite sync + passphrase; SQLite is optional, the app runs without it |
| T4.2 | Claude | done | #37, (this PR) | Pages deploy + installable PWA, offline after first visit |
| T4.4 | Claude | done | #40, #41, #49 | episode generation on GitHub Actions |
| T4.5 | Codex | deferred | #50 | Zhipu sends no CORS headers; Clarine chose: live AI on the laptop app, website keeps practice replies |
| T0.8 | WorkBuddy | done | #54 | private HSK 6 notes (1,742 words, 105 points, local only) + scripts/private-hsk6-check.js |
| T0.9 | WorkBuddy | done | #57 | official 71 + 67 HSK 5/6 grammar points, own summaries |
| T5.1 | Claude | done | #51, #53 | coverage-steered generation, open-ended episodes |
| T0.7 | Claude, WorkBuddy | done | #45, #47 | +72 expressions (8 L5, 64 L6), gossip and pushback phrases |
| T5.2 | Claude | done | #69, #70, #71 | weave pass: "revise episodes" workflow rewrote lines in all 73 episodes with uncovered HSK 5 words; Claude reviewed every changed line. HSK 5 words 57.2% → 85.3% |
| T4.3 | Claude | todo | | |

Status values: `todo` · `in-progress` · `review` · `done` · `blocked`

> From 2026-12-01: never ask Codex/WorkBuddy/Zcode to use an API key; app LLM calls use Clarine's GLM key only (GitHub secret `API_KEY` for episodes, her browser for T4.5). Zcode is only available at night: small, optional tasks only.

> **Only Claude edits this table**, right after each merge. Agents: don't touch it in your PR; put your status in the PR description instead. (Every PR editing the same table caused merge conflicts.)

---

## 9. Open decisions for Clarine (defaults apply if no answer)

| # | Question | Default |
|---|---|---|
| D1 | Frontend stack: keep no-build vanilla JS, or move to Vite + React + TypeScript? | **Vite + React + TS.** Components and types make it much easier for 4 agents to work in parallel without breaking each other. |
| D2 | LLM for generation: DeepSeek / GLM / OpenAI? | **DeepSeek or GLM** (cheap, strong Chinese). Keep it switchable via `.env`. |
| D3 | Is the repo public? | Assume **public**, so `data/private/` stays git-ignored. |
| D4 | Which 3 series to start with? | 办公室那些事 (office) · 合租日记 (roommates) · 大学群聊 (uni group chat) |
| D5 | Mainland vs Taiwan/Malaysia flavor of spoken Chinese? | **Mainland standard** spoken style, with optional 马来西亚华语 notes later. |

---

## 10. Collaboration rules (all agents)

1. **One task = one branch = one PR.** Branch name: `<agent>/<taskId>-short-name` (e.g. `codex/T0.6-hsk-grader`).
2. **Never push to `main` directly.** Claude reviews every PR; Clarine merges.
3. **Stay in your lane.** Only edit files your task needs. If you must change a shared contract (section 5), say so at the top of the PR and tag Claude.
4. **Tests must pass** (`npm test`) and CI must be green before review. New logic needs new tests.
5. **Handoff note.** Every PR adds/updates `docs/handoff/<taskId>.md`: what you did, how to run it, known issues, what the next agent needs to know. Agents don't share memory, so this file is that memory.
6. **No secrets in git.** Keys only in `.env`. No private class material in git.
7. **Chinese quality bar:** if a native speaker wouldn't say it in a casual chat, rewrite it. No 播音腔, no textbook dialogue.
8. **When unsure, ask Clarine in the PR description** instead of guessing on product decisions.
