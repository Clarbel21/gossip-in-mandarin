# Handoff: weave pass (revise existing episodes)

**What:** `scripts/revise.js` + `server/agents/episodeReviser.js` + `prompts/reviser.md` revise an existing episode so it uses up to ~8 HSK words no episode covers yet (HSK 5 until 85% covered, then HSK 6). One LLM call per try, at most 2 tries. Code checks: every line keeps its expressions, speakers stay in the cast, ≤ 4 inserted lines, ≤ 40 lines, text ≤ 80 chars, schema valid, difficulty gate still holds (or, for an episode already outside its gate, moves by ≤ 1 point). `focus.words` and `grading` are updated. Plot, targets, mission, level untouched.

**Run:** Actions → "revise episodes" → Run workflow (series, count, endpoint, optional model). Saves every 6 episodes (after `npm test`), redeploys the site. Progress log: `data/revisions/weave.json`; a run continues where the last stopped. Delete an entry to redo that episode.

**Local:** `node scripts/revise.js flat-01 3` (needs `.env` LLM key). `node scripts/revise.js --next` shows what's next.

**No contract change.**
