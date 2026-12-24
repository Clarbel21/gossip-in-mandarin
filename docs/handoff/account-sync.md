# Account on the website: progress on every device (Claude, 2026-12-24)

What: 我的 has an account card that opens its own page (`screens/Account.tsx`): 创建账号 or 登录 with email + password. Signed in, the whole learner state (contracts §6: episodes, expressions, own flashcards, streak, XP) is shared between devices. It loads on open, focus and every minute, and saves 1.5 s after a change. Without a connection the app works as before and catches up later.

- `web/src/state/cloud.mjs`: sign-in and storage calls to Supabase (plain fetch, no SDK). `cloudConfig.mjs` holds the project URL and the public key. Empty values hide the account. The URL must also be in `connect-src` in `web/index.html` (a test checks).
- `web/src/state/learnerSync.ts`: one sync loop for both stores, the account (website) and the laptop app's own server (T4.1).
- `server/cloud/schema.sql`: the table and its access rules. Each account can reach only its own row.
- `mergeLearner.mjs`: a streak now survives studying on a second device before it has synced.
- Sign-in flow: 创建账号 → 去邮箱点一下链接 → in. Coming back to the app after the link signs in by itself, also when the link opened in another browser (installed phone app). 创建账号 with an existing account and the right password just signs in. An email link signs in only the browser that asked for that address, so nobody can be put into someone else's account.
- Why there is an email step: Supabase's "Confirm email" is on. The app also works with it off (then 创建账号 signs in at once), but then anyone can register. A 6-digit code instead of a link needs custom SMTP or a paid plan: new free projects can't edit the email templates.
- Never uploaded: the AI chat key (`gim:ai…`, its own localStorage entry).
- Signing out leaves the progress on that device.

Supabase project: `gossip-in-mandarin` in Singapore (`dcusjvwuakytlzjasign`), with `schema.sql` applied as migration `learner_state`. Dashboard settings: Authentication → URL Configuration: Site URL and redirect URL = `https://clarbel21.github.io/gossip-in-mandarin/`. Keep "Confirm email" on. Supabase's built-in email only goes to members of the Supabase organization, so for now only Clarine can create an account. Opening it to others needs an email sender (custom SMTP), a privacy note and a delete-account button.

Free project: pauses after about a week without use; resume it in the Supabase dashboard. Nothing is lost, each device keeps its copy.

Known limit: XP earned on two devices on the same day while both are offline counts the larger amount, not the sum.
