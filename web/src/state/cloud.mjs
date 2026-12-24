// Account and progress storage for the website: Supabase's sign-in and database
// REST APIs, called with plain fetch. Table and access rules: server/cloud/schema.sql.

export const ACCOUNT_KEY = 'gim:account'
// The address this browser just asked an email for. Only a link for that same
// address may sign it in, so opening someone else's link never does.
export const PENDING_KEY = 'gim:account-email'
const EARLY = 60_000 // renew a sign-in this long before it runs out

const MESSAGES = {
  invalid_credentials: '邮箱或密码不对。',
  email_not_confirmed: '还没确认。点开最新那封邮件里的链接，再试一次。',
  email_address_not_authorized: '现在还不开放注册。',
  signup_disabled: '现在还不开放注册。',
  email_address_invalid: '这个邮箱地址用不了，检查一下。',
  weak_password: '密码太简单了，换个长一点的。',
  same_password: '新密码不能和旧密码一样。',
  over_email_send_rate_limit: '一小时只能发两封。先找找刚才那封，垃圾邮件里也看看。',
  over_request_rate_limit: '试得太频繁了，等几分钟再试。',
}

/** A sign-in problem with a message that can be shown to the learner. */
export class AccountError extends Error {
  constructor(message, code = '') {
    super(message)
    this.code = code
  }
}

/** Same content, whatever order the keys are in (the database reorders them). */
export function sameState(a, b) {
  return canonical(a) === canonical(b)
}

function canonical(value) {
  return JSON.stringify(value, (_key, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]]))
      : v)
}

/** What an email link brought back in the address (#type=recovery&access_token=…), or null. */
export function readEmailLink(hash) {
  const p = new URLSearchParams(hash.replace(/^#/, ''))
  if (p.get('error_code') || p.get('error_description')) return { kind: 'expired' }
  const token = p.get('access_token')
  if (!token) return null
  return {
    kind: p.get('type') === 'recovery' ? 'recovery' : 'confirmed',
    token,
    refreshToken: p.get('refresh_token') ?? '',
    expiresIn: Number(p.get('expires_in')) || 0,
  }
}

export function createCloud({ url, key, storage = globalThis.localStorage, fetch: send = (...a) => globalThis.fetch(...a), now = Date.now }) {
  let cached = null // last progress seen online: { userId, revision, state }
  let refreshing = null

  function account() {
    try {
      const a = JSON.parse(storage.getItem(ACCOUNT_KEY))
      return a?.refreshToken && a.userId ? a : null
    } catch {
      return null
    }
  }
  function forget() {
    cached = null
    storage.removeItem(ACCOUNT_KEY)
  }
  function keep(session) {
    const a = {
      userId: session.user.id,
      email: session.user.email,
      accessToken: session.access_token,
      refreshToken: session.refresh_token,
      expiresAt: now() + session.expires_in * 1000,
    }
    storage.setItem(ACCOUNT_KEY, JSON.stringify(a))
    storage.removeItem(PENDING_KEY)
    return a
  }

  const call = (path, { method = 'GET', token, body, headers } = {}) => send(`${url}${path}`, {
    method,
    cache: 'no-store',
    headers: {
      apikey: key,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  async function auth(path, options) {
    let response
    try {
      response = await call(`/auth/v1${path}`, options)
    } catch {
      throw new AccountError('连不上账号服务，检查一下网络再试。', 'offline')
    }
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new AccountError(MESSAGES[data.error_code] ?? '账号服务出了点问题，等一下再试。', data.error_code)
    return data
  }

  // Returns a usable account, or null when the learner has to sign in again.
  async function renew(old) {
    const response = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: old.refreshToken } })
    const current = account()
    // Signed out, or another tab already renewed it, while this was on its way.
    if (current?.refreshToken !== old.refreshToken) return current
    if (response.ok) return keep(await response.json())
    if (response.status >= 500 || response.status === 429) throw new Error('sign-in service unavailable')
    forget()
    return null
  }
  async function fresh(force = false) {
    const a = account()
    if (!a || (!force && a.expiresAt - EARLY > now())) return a
    refreshing ??= renew(a).finally(() => { refreshing = null })
    return refreshing
  }

  async function rest(path, options) {
    let a = await fresh()
    if (!a) return null
    let response = await call(`/rest/v1/${path(a.userId)}`, { ...options, token: a.accessToken })
    if (response.status === 401) {
      a = await fresh(true)
      if (!a) return null
      response = await call(`/rest/v1/${path(a.userId)}`, { ...options, token: a.accessToken })
    }
    return { userId: a.userId, response }
  }
  async function rows(select) {
    const got = await rest((id) => `learner_state?user_id=eq.${id}&select=${select}`)
    if (!got) return null
    if (!got.response.ok) throw new Error(`progress read failed: ${got.response.status}`)
    return { userId: got.userId, row: (await got.response.json())[0] }
  }

  async function signIn(email, password) {
    const data = await auth('/token?grant_type=password', { method: 'POST', body: { email, password } })
    cached = null
    keep(data)
  }

  return {
    account,
    /** The address an email was last asked for in this browser, '' if none is open. */
    pendingEmail: () => storage.getItem(PENDING_KEY) ?? '',

    /** 'signed-in', or 'check-email' when the address must be confirmed first.
     * Someone who already has an account and types its password simply gets in. */
    async signUp(email, password, returnTo) {
      let data
      try {
        data = await auth(`/signup?redirect_to=${encodeURIComponent(returnTo)}`, { method: 'POST', body: { email, password } })
      } catch (cause) {
        if (cause.code !== 'user_already_exists' && cause.code !== 'email_exists') throw cause
      }
      // The service hides that an address is taken by answering without identities.
      if (!data || data.identities?.length === 0) {
        try {
          await signIn(email, password)
        } catch (cause) {
          if (cause.code !== 'invalid_credentials') throw cause
          throw new AccountError('这个邮箱已经有账号了，但密码不对。', 'exists')
        }
        return 'signed-in'
      }
      if (!data.access_token) {
        storage.setItem(PENDING_KEY, email)
        return 'check-email'
      }
      cached = null
      keep(data)
      return 'signed-in'
    },
    signIn,
    async resend(email, returnTo) {
      await auth(`/resend?redirect_to=${encodeURIComponent(returnTo)}`, { method: 'POST', body: { type: 'signup', email } })
      storage.setItem(PENDING_KEY, email)
    },
    /** Signs in from a confirmation link if this browser asked for it. Returns whether it did. */
    async acceptLink(link) {
      const user = await auth('/user', { token: link.token })
      if (!link.refreshToken || user.email?.toLowerCase() !== storage.getItem(PENDING_KEY)?.toLowerCase()) return false
      cached = null
      keep({ user, access_token: link.token, refresh_token: link.refreshToken, expires_in: link.expiresIn })
      return true
    },
    /** Forgets the account on this device at once; telling the server is best effort. */
    async signOut() {
      const a = account()
      forget()
      if (a) await call('/auth/v1/logout?scope=local', { method: 'POST', token: a.accessToken }).catch(() => {})
    },
    async requestReset(email, returnTo) {
      await auth(`/recover?redirect_to=${encodeURIComponent(returnTo)}`, { method: 'POST', body: { email } })
      storage.setItem(PENDING_KEY, email)
    },
    /** Sets the password from a reset link, then signs in if this browser asked for it. */
    async setPassword(link, password) {
      await auth('/user', { method: 'PUT', token: link.token, body: { password } })
      return this.acceptLink(link)
    },

    /** { revision, state }, or null when signed out. Downloads the state only when it changed. */
    async read() {
      const id = account()?.userId
      if (cached && cached.userId === id) {
        const head = await rows('revision')
        if (!head) return null
        if (head.userId === cached?.userId && head.row?.revision === cached.revision) return cached
      }
      const full = await rows('revision,state')
      if (!full) return null
      if (!full.row) return { revision: 0, state: null }
      cached = { userId: full.userId, revision: full.row.revision, state: full.row.state }
      return cached
    },
    /** 'saved', 'conflict' (another device saved first; read again) or 'signed-out'. */
    async write(revision, state) {
      const next = revision + 1
      const got = revision === 0
        ? await rest(() => 'learner_state?select=revision', { method: 'POST', body: { revision: next, state }, headers: { Prefer: 'return=representation' } })
        : await rest((id) => `learner_state?user_id=eq.${id}&revision=eq.${revision}&select=revision`, { method: 'PATCH', body: { revision: next, state }, headers: { Prefer: 'return=representation' } })
      if (!got) return 'signed-out'
      if (got.response.status === 409) return 'conflict'
      if (!got.response.ok) throw new Error(`progress save failed: ${got.response.status}`)
      if (!(await got.response.json()).length) return 'conflict'
      cached = { userId: got.userId, revision: next, state }
      return 'saved'
    },
  }
}
