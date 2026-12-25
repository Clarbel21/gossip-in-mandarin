import type { LearnerSync } from '../state/learnerSync'
import type { LearnerState } from '../types'
import { loadAiSettings } from '../ai/keyStore.mjs'
import { BackIcon } from '../components/Icons'
import { syncText } from './Account'
import type { AccountStep } from './Account'
import { SettingRow } from './SettingRow'
import { ProgressSync } from './ProgressSync'

export function PageHead({ title, onBack }: { title: string; onBack(): void }) {
  return (
    <div className="page-head">
      <button className="close-btn" aria-label="返回" onClick={onBack}><BackIcon /></button>
      <h1 className="screen-title">{title}</h1>
    </div>
  )
}

interface Props {
  sync: LearnerSync
  learner: LearnerState
  onImport(next: LearnerState): void
  onAccount(step: AccountStep): void
  onAi?: () => void // website only
  onBack(): void
}

export function Settings({ sync, learner, onImport, onAccount, onAi, onBack }: Props) {
  const ai = onAi && loadAiSettings()
  return (
    <div className="screen settings">
      <PageHead title="设置" onBack={onBack} />
      {sync.account && (
        <section aria-label="账号">
          <h2>账号</h2>
          {sync.signedIn
            ? <SettingRow title={sync.account.email} note="手机和电脑进度一样" state={syncText[sync.status]} ok={sync.status === 'synced'} onClick={() => onAccount('login')} />
            : <>
              <SettingRow title="创建账号" note="手机和电脑接着学，进度不会丢" onClick={() => onAccount('signup')} />
              <SettingRow title="登录" note="我有账号" onClick={() => onAccount('login')} />
            </>}
        </section>
      )}
      {onAi && (
        <section aria-label="AI 聊天">
          <h2>AI 聊天</h2>
          <SettingRow title={ai ? 'AI 平台' : '连接 AI 平台'} note="开口任务里，角色会真的跟你聊" state={ai ? '已连接' : '未连接'} ok={!!ai} onClick={onAi} />
        </section>
      )}
      <ProgressSync sync={sync} learner={learner} onImport={onImport} />
      <p className="ai-note">角色图片由AI生成</p>
    </div>
  )
}
