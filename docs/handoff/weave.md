# Handoff: weave pass (revise existing episodes)

**What:** `scripts/revise.js` + `server/agents/episodeReviser.js` + `prompts/reviser.md` revise an existing episode so it uses up to ~8 HSK words no episode covers yet (HSK 5 until 85% covered, then HSK 6). One LLM call per try, at most 2 tries. Code checks: every line keeps its expressions, speakers stay in the cast, ≤ 4 inserted lines, ≤ 40 lines, text ≤ 80 chars, schema valid, difficulty gate still holds (or, for an episode already outside its gate, moves by ≤ 1 point). `focus.words` and `grading` are updated. Plot, targets, mission, level untouched.

**Run:** Actions → "revise episodes" → Run workflow (series, count, endpoint, optional model). Saves every 6 episodes (after `npm test`), redeploys the site. Progress log: `data/revisions/weave.json`; a run continues where the last stopped. Delete an entry to redo that episode.

**Local:** `node scripts/revise.js flat-01 3` (needs `.env` LLM key). `node scripts/revise.js --next` shows what's next.

**No contract change.**

## First full run (2026-12-10)
- 72 of 73 episodes revised on the GLM Coding Plan endpoint (office-01/001 was rejected by the gate and woven by hand). +291 words; HSK 5 words 57.2% → 84.2%.
- Claude reviewed every changed line: about 1 in 8 was stiff or wrong (e.g. 试图/从而/仍旧/依旧 misused, filler inserts that broke the flow). Those were rewritten or reverted (#71), and ~37 more words were woven in by hand. Result: **85.3%**, so new episodes now switch to the HSK 6 phase.
- uni-01/001 and uni-01/002 are slightly under the L5 gate (5–6% challenge); they were already borderline before.
- Lesson for the next run: GLM's most common errors are written connectors used in speech and wrong collocations. Spot-check each run.
