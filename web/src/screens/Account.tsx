import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { LearnerState } from '../types'
import { CloseIcon } from '../components/Icons'
import { openedLink } from '../state/learnerSync'
import type { Account, LearnerSync } from '../state/learnerSync'
import { AccountError } from '../state/cloud.mjs'

// Sign-in for the website, one question per page like other apps:
// signup / login → (mail) → in. An email link brings the learner back here.

export type AccountStep = 'signup' | 'login'
type Step = AccountStep | 'mail' | 'forgot' | 'reset-sent' | 'newpass' | 'opening'

const MIN_PASSWORD = 8
const syncText: Record<LearnerSync['status'], string> = {
  checking: '正在连接…', syncing: '正在保存…', synced: '已保存', offline: '没网，联网后自动保存',
  error: '没存上，稍后自动再试', 'signed-out': '', disabled: '',
}

/** On 我的: an invitation when signed out, one quiet row when signed in. */
export function AccountCard({ account, sync, onOpen }: { account: Account; sync: LearnerSync; onOpen(step: AccountStep): void }) {
  if (sync.signedIn) {
    return (
      <button type="button" className="account-row" onClick={() => onOpen('login')}>
        <b>{account.email}</b>
        <span className={sync.status === 'synced' ? 'ok' : ''}>{syncText[sync.status]}</span>
      </button>
    )
  }
  return (
    <section className="account-card" aria-label="账号">
      <h2>换个设备，接着学</h2>
      <p>建个账号，进度和闪卡自动保存，手机电脑都一样。</p>
      <button type="button" className="btn main block" onClick={() => onOpen('signup')}>创建账号</button>
      <button type="button" className="btn white block" onClick={() => onOpen('login')}>我有账号，登录</button>
    </section>
  )
}

interface Props {
  account: Account
  sync: LearnerSync
  learner: LearnerState
  start: AccountStep
  onClose(): void
}

// The link in an email is used once, even if this page is opened again later.
let link = openedLink

function firstStep(start: AccountStep): Step {
  if (link?.kind === 'recovery') return 'newpass'
  if (link?.kind === 'confirmed') return 'opening'
  return link ? 'login' : start
}

export function AccountScreen({ account, sync, learner, start, onClose }: Props) {
  const [step, setStep] = useState<Step>(() => firstStep(start))
  const [email, setEmail] = useState(account.pendingEmail)
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [note, setNote] = useState(link?.kind === 'expired' ? '这个链接用过了，或者过期了。直接登录试试。' : '')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const busy = useRef(false)

  function go(next: Step, message = '') {
    setStep(next)
    setNote(message)
    setError('')
  }

  async function run(action: () => Promise<void>) {
    if (busy.current) return
    busy.current = true
    setPending(true)
    setError('')
    setNote('')
    try {
      await action()
    } catch (cause) {
      if (cause instanceof AccountError && cause.code === 'email_not_confirmed' && step !== 'mail') go('mail')
      else setError(cause instanceof Error ? cause.message : '连接失败。')
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  // Arrived from the confirmation email.
  useEffect(() => {
    const opened = link
    if (opened?.kind === 'recovery') return
    link = null
    if (opened?.kind !== 'confirmed') return
    account.acceptLink(opened)
      .then((accepted) => { if (!accepted) go('login', '邮箱确认好了，登录就行。') })
      .catch(() => go('login', '邮箱确认好了，登录就行。'))
  }, []) // eslint-disable-line

  // Back from the email app: see whether the address is confirmed now.
  const check = useRef(() => {})
  check.current = () => {
    if (step !== 'mail' || !password || busy.current || document.visibilityState !== 'visible') return
    busy.current = true
    account.signIn(email.trim(), password).then(() => setNote('')).catch(() => {}).finally(() => { busy.current = false })
  }
  useEffect(() => {
    const onBack = () => check.current()
    window.addEventListener('focus', onBack)
    document.addEventListener('visibilitychange', onBack)
    return () => { window.removeEventListener('focus', onBack); document.removeEventListener('visibilitychange', onBack) }
  }, [])

  function submit(event: FormEvent) {
    event.preventDefault()
    const address = email.trim()
    if (step !== 'newpass' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) { setError('邮箱好像写错了，再看一眼。'); return }
    if (step !== 'forgot' && !password) { setError('还没填密码。'); return }
    if ((step === 'signup' || step === 'newpass') && password.length < MIN_PASSWORD) { setError(`密码至少要 ${MIN_PASSWORD} 位。`); return }
    void run(async () => {
      if (step === 'signup') {
        if (await account.signUp(address, password) === 'check-email') go('mail')
      } else if (step === 'login') await account.signIn(address, password)
      else if (step === 'forgot') {
        await account.requestReset(address)
        go('reset-sent')
      } else if (step === 'newpass' && link?.kind === 'recovery') {
        const accepted = await account.setPassword(link, password)
        link = null
        setPassword('')
        go('login', accepted ? '新密码设好了。' : '新密码设好了，用它登录。')
      }
    })
  }

  const page = (title: string, body: ReactNode) => (
    <div className="screen account">
      <div className="player-top">
        <button className="close-btn" aria-label="返回我的" onClick={onClose}><CloseIcon /></button>
        <h1 className="screen-title">{title}</h1>
      </div>
      {note && <p className="add-ok" role="status">{note}</p>}
      {body}
    </div>
  )
  const problem = error && <p className="bad" role="alert">{error}</p>

  if (sync.signedIn && step !== 'newpass') {
    const cards = Object.keys(learner.expressions).length
    return page('账号', <>
      <p>用 <b>{account.email}</b> 登录了。在别的设备上登录同一个账号，进度会合在一起。</p>
      <div className="account-facts">
        <div className="stat c2"><div className="stat-num">{learner.streak.current}</div><div className="stat-label">连续天数</div></div>
        <div className="stat c1"><div className="stat-num">{learner.episodesDone.length}</div><div className="stat-label">听完的期数</div></div>
        <div className="stat c4"><div className="stat-num">{cards}</div><div className="stat-label">表达和单词</div></div>
      </div>
      <p className="screen-sub" role="status">{syncText[sync.status]}</p>
      <button className="btn main block" onClick={onClose}>好，继续学</button>
      <button className="text-btn" disabled={pending} onClick={() => void run(async () => { await sync.signOut(); setPassword(''); go('login', '退出了。这台设备上的进度还在。') })}>退出登录</button>
    </>)
  }

  if (step === 'opening') return page('账号', <p role="status">正在登录…</p>)

  if (step === 'mail') {
    return page('去邮箱点一下链接', <>
      <p>邮件发到了 <b>{email.trim()}</b>。打开标题带 Confirm 的那封，点里面的链接，就登录好了。</p>
      <p className="screen-sub">没看到就翻翻垃圾邮件。收到好几封的话，只有最新的能用。</p>
      {problem}
      <button className="btn main block" disabled={pending}
        onClick={() => (password ? void run(() => account.signIn(email.trim(), password)) : go('login'))}>我点好了</button>
      <button className="text-btn" disabled={pending}
        onClick={() => void run(async () => { await account.resend(email.trim()); setNote('又发了一封，用最新的这封。') })}>再发一封</button>
      <button className="text-btn" onClick={() => go('signup')}>换个邮箱</button>
    </>)
  }

  if (step === 'reset-sent') {
    return page('去邮箱看看', <>
      <p>重设密码的邮件发到了 <b>{email.trim()}</b>。点里面的链接，就能设新密码。</p>
      <button className="btn main block" onClick={() => go('login')}>回到登录</button>
    </>)
  }

  const copy = {
    signup: { title: '创建账号', button: '创建账号', hint: `自己想一个，至少 ${MIN_PASSWORD} 位` },
    login: { title: '登录', button: '登录', hint: '' },
    forgot: { title: '忘记密码', button: '发邮件给我', hint: '' },
    newpass: { title: '设个新密码', button: '保存并登录', hint: `至少 ${MIN_PASSWORD} 位` },
  }[step]

  return page(copy.title, <>
    <form noValidate onSubmit={submit}>
      {step !== 'newpass' && (
        <label className="field-label">邮箱
          <input className="field" type="email" name="email" autoComplete="username" autoCapitalize="none" value={email}
            autoFocus={!email} onChange={(e) => { setEmail(e.target.value); setError('') }} />
        </label>
      )}
      {step !== 'forgot' && (
        <div className="field-label">
          <label htmlFor="account-password">{step === 'newpass' ? '新密码' : '密码'}</label>
          <div className="pass-row">
            <input id="account-password" className="field" type={shown ? 'text' : 'password'} name="password" maxLength={72} value={password}
              placeholder={copy.hint} autoComplete={step === 'login' ? 'current-password' : 'new-password'} autoCapitalize="none"
              onChange={(e) => { setPassword(e.target.value); setError('') }} />
            <button type="button" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? '隐藏' : '显示'}</button>
          </div>
        </div>
      )}
      {problem}
      <button className="btn main block" disabled={pending}>{pending ? '稍等…' : copy.button}</button>
    </form>
    {step === 'login' && <button className="text-btn" onClick={() => go('forgot')}>忘记密码</button>}
    {step === 'login' && <button className="text-btn" onClick={() => go('signup')}>还没有账号？创建一个</button>}
    {step === 'signup' && <button className="text-btn" onClick={() => go('login')}>已经有账号？登录</button>}
    {step === 'forgot' && <button className="text-btn" onClick={() => go('login')}>回到登录</button>}
    {step === 'signup' && <p className="screen-sub">只保存邮箱、学习进度和闪卡。AI 聊天的 key 不会上传。</p>}
  </>)
}
