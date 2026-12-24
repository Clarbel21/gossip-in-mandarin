import { useCallback, useEffect, useRef, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { LearnerState } from '../types'
import { mergeLearner } from './mergeLearner.mjs'
import { createCloud, readEmailLink, sameState } from './cloud.mjs'
import type { TokenLink } from './cloud.mjs'
import { CLOUD } from './cloudConfig.mjs'

type Status = 'checking' | 'signed-out' | 'disabled' | 'syncing' | 'synced' | 'offline' | 'error'
type Snapshot = { revision: number; state: LearnerState | null }

/** Where progress is kept. The laptop app has its own server; the website uses an account. */
interface Store {
  read(): Promise<Snapshot | 'signed-out' | 'disabled'>
  write(revision: number, state: LearnerState): Promise<'saved' | 'conflict' | 'signed-out'>
}

const isWebsite = import.meta.env.VITE_STATIC === '1'
const cloud = isWebsite && CLOUD.url ? createCloud(CLOUD) : null
const POLL_MS = cloud ? 60_000 : 15_000
const SAVE_DELAY_MS = cloud ? 1500 : 350

const stateUrl = '/api/learner/state'
const sessionUrl = '/api/learner/session'
const json = { 'Content-Type': 'application/json' }

const laptopServer: Store = {
  async read() {
    const response = await fetch(stateUrl)
    if (response.status === 401) return 'signed-out'
    if (response.status === 503) return 'disabled'
    if (!response.ok) throw new ServiceError()
    return response.json()
  },
  async write(revision, state) {
    const saved = await fetch(stateUrl, { method: 'PUT', headers: json, body: JSON.stringify({ revision, state }) })
    if (saved.status === 409) return 'conflict'
    if (saved.status === 401) return 'signed-out'
    if (!saved.ok) throw new ServiceError()
    return 'saved'
  },
}
const store: Store = cloud
  ? { read: async () => (await cloud.read()) ?? 'signed-out', write: cloud.write }
  : isWebsite
    ? { read: async () => 'disabled', write: async () => 'signed-out' } // progress stays on this device
    : laptopServer

/** The service answered, but not with what we need (fetch itself throws when offline). */
class ServiceError extends Error {}

// An email link opens the app with its result in the address. Read it once, then
// clear it so the token isn't left in the address bar or history.
export const openedLink = cloud ? readEmailLink(window.location.hash) : null
if (openedLink) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
const appUrl = () => window.location.origin + window.location.pathname

export function useLearnerSync(learner: LearnerState, setLearner: Dispatch<SetStateAction<LearnerState>>) {
  const latest = useRef(learner)
  latest.current = learner
  const busy = useRef(false)
  const epoch = useRef(0)
  const [status, setStatus] = useState<Status>('checking')
  const [signedIn, setSignedIn] = useState(() => !!cloud?.account()) // still signed in while offline

  const sync = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    const session = epoch.current
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const remote = await store.read()
        if (session !== epoch.current) return
        if (remote === 'signed-out' || remote === 'disabled') {
          setSignedIn(false)
          setStatus(remote)
          return
        }
        setSignedIn(true)
        const merged = remote.state ? mergeLearner(latest.current, remote.state) : latest.current
        if (!sameState(merged, remote.state)) {
          setStatus('syncing')
          const saved = await store.write(remote.revision, merged)
          if (session !== epoch.current) return
          if (saved === 'conflict') continue
          if (saved === 'signed-out') {
            setSignedIn(false)
            setStatus('signed-out')
            return
          }
        }
        // A review or another action may have landed while the request was in flight.
        setLearner((current) => {
          const combined = mergeLearner(current, merged)
          return sameState(current, combined) ? current : combined
        })
        setStatus('synced')
        return
      }
      setStatus('error')
    } catch (cause) {
      if (session === epoch.current) setStatus(cause instanceof TypeError ? 'offline' : 'error')
    } finally {
      busy.current = false
      if (session !== epoch.current) void sync()
    }
  }, [setLearner])

  useEffect(() => {
    const refresh = () => { void sync() }
    refresh()
    window.addEventListener('online', refresh)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh) // phones: save when leaving, load when back
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, POLL_MS)
    return () => {
      window.removeEventListener('online', refresh)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
      window.clearInterval(timer)
    }
  }, [sync])

  useEffect(() => {
    if (!signedIn) return
    const timer = window.setTimeout(() => { void sync() }, SAVE_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [learner, signedIn, sync])

  function entered() {
    epoch.current++
    setSignedIn(true)
    setStatus('syncing')
    void sync()
  }

  async function signIn(passphrase: string) {
    const response = await fetch(sessionUrl, {
      method: 'POST', headers: json, body: JSON.stringify({ passphrase }),
    })
    if (!response.ok) {
      if (response.status === 401) throw new Error('口令不正确。')
      if (response.status === 429) throw new Error('尝试次数过多，请稍后再试。')
      throw new Error('暂时无法登录同步服务。')
    }
    entered()
  }

  async function signOut() {
    if (cloud) await cloud.signOut()
    else {
      const response = await fetch(sessionUrl, { method: 'DELETE' })
      if (!response.ok) throw new Error('暂时无法退出同步。')
    }
    epoch.current++
    setSignedIn(false)
    setStatus('signed-out')
  }

  const account = cloud && {
    email: signedIn ? cloud.account()?.email ?? '' : '',
    pendingEmail: cloud.pendingEmail,
    async signIn(email: string, password: string) {
      await cloud.signIn(email, password)
      entered()
    },
    async signUp(email: string, password: string) {
      const result = await cloud.signUp(email, password, appUrl())
      if (result === 'signed-in') entered()
      return result
    },
    /** Returns false when the link was asked for in another browser: sign in by hand there. */
    async acceptLink(link: TokenLink) {
      const accepted = await cloud.acceptLink(link)
      if (accepted) entered()
      return accepted
    },
    async setPassword(link: TokenLink, password: string) {
      const accepted = await cloud.setPassword(link, password)
      if (accepted) entered()
      return accepted
    },
    resend: (email: string) => cloud.resend(email, appUrl()),
    requestReset: (email: string) => cloud.requestReset(email, appUrl()),
  }

  return { status, signedIn, signIn, signOut, sync, account }
}

export type LearnerSync = ReturnType<typeof useLearnerSync>
export type Account = NonNullable<LearnerSync['account']>
