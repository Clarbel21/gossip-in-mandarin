import { useCallback, useEffect, useRef, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { LearnerState } from '../types'
import { mergeLearner } from './mergeLearner.mjs'

type Status = 'checking' | 'signed-out' | 'disabled' | 'syncing' | 'synced' | 'offline' | 'error'
type Snapshot = { revision: number; state: LearnerState | null }

const stateUrl = '/api/learner/state'
const sessionUrl = '/api/learner/session'
const equal = (a: LearnerState | null, b: LearnerState | null) => JSON.stringify(a) === JSON.stringify(b)
const json = { 'Content-Type': 'application/json' }

export function useLearnerSync(learner: LearnerState, setLearner: Dispatch<SetStateAction<LearnerState>>) {
  const latest = useRef(learner)
  latest.current = learner
  const busy = useRef(false)
  const epoch = useRef(0)
  const [status, setStatus] = useState<Status>('checking')
  const [signedIn, setSignedIn] = useState(false)

  const sync = useCallback(async () => {
    if (import.meta.env.VITE_STATIC === '1') {
      setStatus('disabled') // GitHub Pages build: no server, progress stays on this device
      return
    }
    if (busy.current) return
    busy.current = true
    const session = epoch.current
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const response = await fetch(stateUrl)
        if (session !== epoch.current) return
        if (response.status === 401 || response.status === 503) {
          setSignedIn(false)
          setStatus(response.status === 401 ? 'signed-out' : 'disabled')
          return
        }
        if (!response.ok) {
          setStatus('error')
          return
        }
        const remote: Snapshot = await response.json()
        if (session !== epoch.current) return
        setSignedIn(true)
        const merged = remote.state ? mergeLearner(latest.current, remote.state) : latest.current
        if (!equal(merged, remote.state)) {
          setStatus('syncing')
          const saved = await fetch(stateUrl, {
            method: 'PUT', headers: json, body: JSON.stringify({ revision: remote.revision, state: merged }),
          })
          if (session !== epoch.current) return
          if (saved.status === 409) continue
          if (saved.status === 401) {
            setSignedIn(false)
            setStatus('signed-out')
            return
          }
          if (!saved.ok) {
            setStatus('error')
            return
          }
        }
        // A review or another action may have landed while the request was in flight.
        setLearner((current) => {
          const combined = mergeLearner(current, merged)
          return equal(current, combined) ? current : combined
        })
        setStatus('synced')
        return
      }
      setStatus('error')
    } catch {
      if (session === epoch.current) setStatus('offline')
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
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, 15_000)
    return () => {
      window.removeEventListener('online', refresh)
      window.removeEventListener('focus', refresh)
      window.clearInterval(timer)
    }
  }, [sync])

  useEffect(() => {
    if (!signedIn) return
    const timer = window.setTimeout(() => { void sync() }, 350)
    return () => window.clearTimeout(timer)
  }, [learner, signedIn, sync])

  async function signIn(passphrase: string) {
    const response = await fetch(sessionUrl, {
      method: 'POST', headers: json, body: JSON.stringify({ passphrase }),
    })
    if (!response.ok) {
      if (response.status === 401) throw new Error('口令不正确。')
      if (response.status === 429) throw new Error('尝试次数过多，请稍后再试。')
      throw new Error('暂时无法登录同步服务。')
    }
    epoch.current++
    setSignedIn(true)
    setStatus('syncing')
    void sync()
  }

  async function signOut() {
    const response = await fetch(sessionUrl, { method: 'DELETE' })
    if (!response.ok) throw new Error('暂时无法退出同步。')
    epoch.current++
    setSignedIn(false)
    setStatus('signed-out')
  }

  return { status, signedIn, signIn, signOut, sync }
}

export type LearnerSync = ReturnType<typeof useLearnerSync>
