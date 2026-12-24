import { useState } from 'react'
import type { FormEvent } from 'react'
import type { LearnerSync } from '../state/learnerSync'

type Mode = 'signin' | 'signup' | 'forgot' | 'newpass'

const submitText: Record<Mode, string> = { signin: '登录', signup: '注册', forgot: '发重置邮件', newpass: '保存新密码' }
const linkNote = { confirmed: '邮箱确认好了，现在可以登录。', expired: '这个邮件链接过期了，或者已经用过。', recovery: '' }

/** Email + password sign-in for the website (state/cloud.mjs). */
export function AccountForm({ account }: { account: NonNullable<LearnerSync['account']> }) {
  const link = account.emailLink
  const [mode, setMode] = useState<Mode>(link?.kind === 'recovery' ? 'newpass' : 'signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [note, setNote] = useState(link ? linkNote[link.kind] : '')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  function change(next: Mode, message = '') {
    setMode(next)
    setNote(message)
    setError('')
    setPassword('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNote('')
    setPending(true)
    try {
      if (mode === 'signin') await account.signIn(email.trim(), password)
      else if (mode === 'signup') {
        const result = await account.signUp(email.trim(), password)
        if (result === 'check-email') change('signin', '确认邮件发出去了。点开里面的链接，再回来登录。')
      } else if (mode === 'forgot') {
        await account.requestReset(email.trim())
        change('signin', '重置邮件发出去了，点开里面的链接设新密码。')
      } else if (link?.kind === 'recovery') {
        await account.setPassword(link.token, password)
        change('signin', '新密码设好了，用它登录吧。')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '连接失败。')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      {note && <p role="status">{note}</p>}
      <form onSubmit={(event) => void submit(event)}>
        {mode !== 'newpass' && (
          <label>邮箱 <input type="email" autoComplete="email" value={email} required onChange={(e) => setEmail(e.target.value)} /></label>
        )}
        {mode !== 'forgot' && (
          <label>{mode === 'newpass' ? '新密码' : '密码'} <input type="password" value={password} required
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} minLength={mode === 'signin' ? undefined : 8} maxLength={72}
            onChange={(e) => setPassword(e.target.value)} /></label>
        )}
        <button className="play-btn" disabled={pending}>{submitText[mode]}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <div className="account-links">
        {mode === 'signin' ? (
          <>
            <button type="button" onClick={() => change('signup')}>注册新账号</button>
            <button type="button" onClick={() => change('forgot')}>忘记密码</button>
          </>
        ) : <button type="button" onClick={() => change('signin')}>返回登录</button>}
      </div>
      <p>账号里只存邮箱、学习进度和闪卡。AI 聊天的 key 只留在这台设备上。</p>
    </>
  )
}
