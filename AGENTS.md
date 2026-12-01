# AGENTS.md

Instructions for every AI agent working in this repo (Claude, Codex, Zcode, WorkBuddy).

## Before you do anything
1. Read **`team_plan.md`**. It's the source of truth: goal, task list, who owns what, status board, rules.
2. Read **`docs/contracts.md`**. These are the data shapes everyone builds against (episodes, series, expressions, learner state).
3. Read **`docs/handoff/<taskId>.md`** for every task yours depends on.

## Project in one line
A gossip-drama app that takes Clarine from HSK 4–5 to HSK 7 **spoken** Mandarin: listen to recurring characters gossip, learn spoken expressions, then use them out loud.

## Commands
- `npm install`, then `npm start` (http://127.0.0.1:3000, demo mode without keys)
- `npm test` (must stay green; it validates every file under `content/` against the contracts)

## Where things live
- `server/`: Express API, LLM agents (`server/agents/`), TTS, schemas + validators (`server/schemas/`)
- `prompts/`: **all LLM prompt text** (loaded by `server/prompts.js`). Edit prompts here, not in JS.
- `content/series/`: series bibles (cast, speech habits, 10-episode arcs)
- `content/episodes/<seriesId>/NNN.json`: episodes (Episode v2)
- `data/`: open datasets (+ `SOURCE.md` each). `data/private/` is git-ignored, so never commit it.
- `docs/`: contracts, handoff notes

## Rules (full list: team_plan.md §10)
- One task = one branch (`<agent>/<taskId>-name`) = one PR. Never push to `main`.
- Only touch files your task needs. Changing a contract → say so at the top of the PR.
- Add `docs/handoff/<taskId>.md` in the same PR. **Don't edit the status board** in `team_plan.md`; Claude updates it after merging.
- `npm test` runs every `test/*.test.js`, so new test files need no `package.json` change.
- Validate content with `validateEpisode` / `validateSeries` from `server/schemas/validate.js`.
- No secrets, no copyrighted textbook/app/podcast text, no private class material in git.
- **Design is Claude's.** Don't change `web/src/styles.css`, `web/src/components/` or screen layouts on your own; build logic and data, and ask Claude for UI changes. Follow `docs/design/README.md`.
- No fonts or scripts from Google or other external CDNs (blocked on Clarine's network): bundle them.
- Chinese quality bar: if a native speaker wouldn't say it in a casual chat, rewrite it.
- Unsure about a product decision? Ask Clarine in the PR description instead of guessing.
