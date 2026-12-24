# 吃瓜学中文 · Gossip in Mandarin

Learn spoken Mandarin by listening to recurring characters gossip, picking up the expressions natives actually use, then saying them out loud in a speaking mission. Built for Clarine: currently **between HSK 5 and 6**, aiming for HSK 7 speaking.

## Use it

**Website:** https://clarbel21.github.io/gossip-in-mandarin/

Nothing to install. It updates by itself after every merge. On the website the speaking-mission partner gives built-in practice replies; for live AI replies, add your own DeepSeek, Aliyun Bailian or Paratera key under 我的 → AI 聊天 (it stays in your browser), or run the local server (below).

## Get new episodes (no laptop needed)

**Automatic:** every night at 02:17 (China time) GitHub writes 5 new episodes, spread over the series (the ones with fewest episodes first), and updates the website.

**Shows (8):** 合租日记 · 302宿舍群 · 办公室那些事 · 相亲相爱一家人 (family group chat) · 楼里楼外 (neighbours) · 热搜预定 (celebrity gossip) · 心动观察室 (dating) · 片场风云 (short-drama film set). A new bible in `content/series/` joins the nightly run by itself.

**By hand, any time:** GitHub → **Actions** tab → **generate episodes** (left list) → **Run workflow** → pick a series and how many → **Run workflow**.

It writes the next episode(s) with the LLM key stored in the repo secret `API_KEY` (Zhipu `glm-5.3-flash` by default; optional secrets `LLM_PROVIDER`, `LLM_MODEL`, `LLM_EXTRA_BODY` override that), checks difficulty and format, commits, and redeploys the website (~10 min). It uses at most 5 GLM requests per episode and stops the whole run as soon as GLM reports the quota is used up. GLM is only called by this workflow (nightly + the button) and by the local server when you use it; the website never uses that key.

## Run locally (for live AI in the speaking mission)

```bash
git clone https://github.com/Clarbel21/gossip-in-mandarin.git
cd gossip-in-mandarin
npm install
npm run build:web
cp .env.example .env      # put your key in .env, never in code or chat
npm start                 # http://127.0.0.1:3000
```

Windows PowerShell: use `npm.cmd` instead of `npm`.

Main `.env` settings:

| Variable | Meaning |
|---|---|
| `LLM_PROVIDER` | `zhipu` / `deepseek` / `moonshot` / `openai` / `custom` |
| `LLM_API_KEY` | your key (server-side only, `.env` is git-ignored) |
| `LLM_MODEL` | e.g. `glm-5.3-flash` |
| `LLM_EXTRA_BODY` | extra JSON for the provider, e.g. `{"thinking":{"type":"disabled"}}` |
| `LLM_TIMEOUT_MS` | default 300000 |
| `LLM_DAILY_LIMIT` | max AI requests per day, default 60 (0 = no limit). An episode costs 3–5, a mission reply 1. Stops at once if the provider says the quota is used up. |
| `VOICE_PROVIDER` | `browser` (default) / `azure` / `openai` |
| `STT_API_KEY` | optional server speech-to-text fallback |
| `LEARNER_SYNC_PASSPHRASE` | optional progress sync across devices |

Without a key the app still runs on the committed episodes.

Write one episode locally: `node scripts/generate.js <seriesId> <episodeNumber>` (e.g. `flat-01 4`).

## Develop

- `npm test`: all tests, including validating every file in `content/` against the contracts. Must stay green.
- `cd web && npm run dev`: frontend dev server on :5173 (proxies `/api` to :3000).
- Team rules, tasks and status: [`team_plan.md`](team_plan.md), [`AGENTS.md`](AGENTS.md). Data shapes: [`docs/contracts.md`](docs/contracts.md). Design: [`docs/design/README.md`](docs/design/README.md).

| Folder | What |
|---|---|
| `web/` | the app (Vite + React + TS) |
| `server/` | Express API, LLM agents, grading, SRS, levels, sync |
| `prompts/` | all LLM prompt text |
| `content/` | series bibles and episodes |
| `data/` | open datasets (`data/private/` is git-ignored) |
| `public/` | old prototype page, served only if `web/` isn't built |

Mainland standard Mandarin only (no Cantonese, Taiwanese or dialect voices). No fonts or scripts from external CDNs.

## License

MIT
