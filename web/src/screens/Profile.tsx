import type { ReactNode } from 'react'
import { LearnerState } from '../types'
import { dueToday } from '../state/learner'

interface Props {
  learner: LearnerState
  bankSize: number
  usedInSpeech: number
  onProgress: () => void
  account?: ReactNode // website only
}

export function Profile({ learner, bankSize, usedInSpeech, onProgress, account }: Props) {
  const due = dueToday(learner).length
  return (
    <div className="screen center">
      <div className="me-head">
        <span className="avatar avatar-initial" style={{ width: 84, height: 84, fontSize: 34 }} aria-hidden="true">C</span>
        <h1 className="screen-title">Clarine</h1>
        <span className="pill gem">HSK {learner.level}</span>
      </div>
      {account}
      <div className="stat-grid">
        <div className="stat c2"><div className="stat-num">{learner.streak.current}</div><div className="stat-label">连续天数</div></div>
        <div className="stat c1"><div className="stat-num">{learner.episodesDone.length}</div><div className="stat-label">听完的期数</div></div>
        <div className="stat c4"><div className="stat-num">{bankSize}</div><div className="stat-label">表达本</div></div>
        <div className="stat c5"><div className="stat-num">{usedInSpeech}</div><div className="stat-label">说出口次数</div></div>
        <div className="stat c3"><div className="stat-num">{due}</div><div className="stat-label">今天待复习</div></div>
        <div className="stat c6"><div className="stat-num">7</div><div className="stat-label">目标 HSK</div></div>
      </div>
      <div className="goal-banner">
        <b className="zh">离 HSK 7 还有多远</b>
        <div className="progress" aria-hidden="true"><span style={{ width: `${Math.round(((learner.level - 4) / 3) * 100)}%` }} /></div>
        <span className="screen-sub">会说，不是看懂。每个表达，都试着说出口。</span>
      </div>
      <button type="button" className="btn white block" onClick={onProgress}>查看详细进度</button>
      <p className="ai-note">角色图片由AI生成</p>
    </div>
  )
}
