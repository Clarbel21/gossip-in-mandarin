import { useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { AccountForm } from './AccountForm'
import type { LearnerSync } from '../state/learnerSync'
import type { LearnerState } from '../types'
import { localDay } from '../state/day.mjs'
import { mergeLearner } from '../state/mergeLearner.mjs'

const statusText = {
  checking: '正在检查同步服务…',
  'signed-out': '登录后可以在不同设备同步学习进度。',
  disabled: '进度保存在这台设备上。换设备或换浏览器时，用下面的备份带过去。',
  syncing: '正在同步…',
  synced: '学习进度已同步。',
  offline: '同步服务暂时离线。进度保存在此设备。',
  error: '同步暂时失败。进度保存在此设备，可重试。',
}

interface Props {
  sync: LearnerSync
  learner: LearnerState
  onImport(next: LearnerState): void
}

function isLearnerState(x: unknown): x is LearnerState {
  const s = x as LearnerState | null
  return !!s && typeof s === 'object' && typeof s.expressions === 'object' && s.expressions !== null &&
    Array.isArray(s.episodesDone) && typeof s.streak === 'object' && s.streak !== null
}

export function ProgressSync({ sync, learner, onImport }: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [backupMsg, setBackupMsg] = useState('')

  // Backup = a small JSON file. On a phone it opens the share sheet (save to Files,
  // AirDrop, WeChat file transfer…); elsewhere it downloads.
  async function exportProgress() {
    setBackupMsg('')
    const day = localDay()
    const name = `chigua-progress-${day}.json`
    const blob = new Blob([JSON.stringify({ app: 'gossip-in-mandarin', exportedAt: day, state: learner })], { type: 'application/json' })
    const file = new File([blob], name, { type: 'application/json' })
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: name })
        return
      }
    } catch (cause) {
      if ((cause as Error)?.name === 'AbortError') return // closed the share sheet
    }
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function importProgress(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      const state = data?.state ?? data
      if (!isLearnerState(state)) throw new Error('bad file')
      const merged = mergeLearner(learner, { ...state, version: 2 })
      onImport(merged)
      setBackupMsg(`导入好了：现在有 ${Object.keys(merged.expressions).length} 个表达。`)
    } catch {
      setBackupMsg('这个文件读不了。选之前导出的 chigua-progress 文件。')
    }
  }

  const [passphrase, setPassphrase] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function authenticate(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    setError('')
    setPending(true)
    try {
      if (sync.signedIn) await sync.signOut()
      else {
        setPassphrase('')
        await sync.signIn(passphrase)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '连接失败。')
    } finally {
      setPending(false)
    }
  }

  const signedIn = sync.signedIn && sync.account?.emailLink?.kind !== 'recovery' // a reset link needs the form

  return (
    <section className="progress-sync" aria-label="进度同步">
      <h2>进度与备份</h2>
      <p role="status">{statusText[sync.status]}</p>
      {signedIn && sync.account && <p>账号：{sync.account.email}</p>}
      {signedIn ? (
        <>
          <button className="stop-btn" type="button" onClick={() => void sync.sync()}>立即同步</button>{' '}
          <button className="stop-btn" type="button" disabled={pending} onClick={() => void authenticate()}>退出同步</button>
        </>
      ) : sync.account ? <AccountForm account={sync.account} /> : sync.status !== 'disabled' && (
        <form onSubmit={(event) => void authenticate(event)}>
          <label>同步口令 <input type="password" autoComplete="current-password" value={passphrase}
            maxLength={1024} required onChange={(event) => setPassphrase(event.target.value)} /></label>{' '}
          <button className="play-btn" disabled={pending}>登录同步</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="backup-row">
        <button className="stop-btn" type="button" onClick={() => void exportProgress()}>导出备份</button>
        <button className="stop-btn" type="button" onClick={() => fileRef.current?.click()}>导入备份</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => void importProgress(e)} />
      </div>
      <p className="backup-note">导入会合并进度，不会覆盖：两边学过的表达都保留。</p>
      {backupMsg && <p role="status">{backupMsg}</p>}
    </section>
  )
}
