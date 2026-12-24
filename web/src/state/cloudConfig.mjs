// Where the website keeps signed-in learners' progress (docs/handoff/account-sync.md).
// Both values are public by design: the database only lets a signed-in learner
// reach their own row. Never put a secret / service_role key here.
// Empty = no account on the site. The url must also be in connect-src in web/index.html.
export const CLOUD = { url: 'https://dcusjvwuakytlzjasign.supabase.co', key: 'sb_publishable_I9P7GDb_iz3JhyqjLywe1A_ZQlr6uVZ' }
