# Days follow the device clock (Claude)

Branch: `claude/device-local-day` · asked for by Clarine: "allow the time matches the user's device time."

The app took "today" from `toISOString()` (UTC), so in Hong Kong the day changed at 8am.
Contracts §6 already says days are local; no contract change.

- `web/src/state/day.mjs`: the only place that works out a calendar day. Use `localDay()` / `localDayAfter(n)`; never `toISOString().slice(0, 10)` (a test checks this).
- Streak, daily XP, review due dates, the progress page and the backup file name all use it.
- `useToday()` refreshes the app at midnight and when it returns to the front.
- If the device's date goes back (flying west), the streak is kept, not reset.
- Old saves hold UTC days. For `lastDay` up to 2026-12-31, a two-day gap east of UTC still continues the streak. That rule (`LAST_UTC_DAY`) can be deleted later.
- `scripts/weekly_report.mjs` defaults to the local day too. Timestamps (`firstSeen`, `at`) stay UTC, and so does the server's daily AI budget.
