# Level 5 → "between HSK 5 and 6" (Claude, 2026-12-01)

Clarine: HSK 5 episodes are too easy, HSK 7 too hard. Keep it between 5 and 6 for now, then raise it slowly as she improves.

- `GATE[5]` in `server/agents/episodeWriter.js`: 0.05–0.10 → **0.07–0.13** challengeShare.
- `prompts/scriptwriter/level-5.md`: about 1 harder word every 8–10 words; 2–3 of the 7 new expressions are HSK 6 words.
- `docs/contracts.md` gate table updated. Tests updated to the new band.
- Existing episodes are unchanged; new episodes from `scripts/generate.js` / `draft-episode.js` use the new band.
- Next steps up, when Clarine is ready: level 6 (8–15%), then 7. The readiness rules in `docs/levels.md` decide when.
