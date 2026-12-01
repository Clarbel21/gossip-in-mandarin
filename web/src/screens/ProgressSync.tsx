import { useState } from 'react'
import type { FormEvent } from 'react'
import type { LearnerSync } from '../state/learnerSync'

const statusText = {
  checking: '正在检查同步服务…',
  'signed-out': '登录后可以在不同设备同步学习进度。',
  disabled: '服务器未启用同步。进度保存在此设备。',
  syncing: '正在同步…',
  synced: '学习进度已同步。',
  offline: '同步服务暂时离线。进度保存在此设备。',
  error: '同步暂时失败。进度保存在此设备，可重试。',
}

export function ProgressSync({ sync }: { sync: LearnerSync }) {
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

  return (
    <section className="progress-sync" aria-label="进度同步">
      <h2>进度同步</h2>
      <p role="status">{statusText[sync.status]}</p>
      {sync.signedIn ? (
        <>
          <button className="stop-btn" type="button" onClick={() => void sync.sync()}>立即同步</button>{' '}
          <button className="stop-btn" type="button" disabled={pending} onClick={() => void authenticate()}>退出同步</button>
        </>
      ) : sync.status !== 'disabled' && (
        <form onSubmit={(event) => void authenticate(event)}>
          <label>同步口令 <input type="password" autoComplete="current-password" value={passphrase}
            maxLength={1024} required onChange={(event) => setPassphrase(event.target.value)} /></label>{' '}
          <button className="play-btn" disabled={pending}>登录同步</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
