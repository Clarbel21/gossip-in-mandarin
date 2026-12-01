import { LearnerState } from '../types'
import { dueToday } from '../state/learner'

interface Props {
  learner: LearnerState
  bankSize: number
  usedInSpeech: number
}

export function Profile({ learner, bankSize, usedInSpeech }: Props) {
  const due = dueToday(learner).length
  return (
    <div className="screen center">
      <h1 className="screen-title">我的进度</h1>
      <div className="stat-grid">
        <div className="stat"><div className="stat-num">HSK {learner.level}</div><div className="stat-label">当前级别</div></div>
        <div className="stat"><div className="stat-num">{learner.streak.current} 🔥</div><div className="stat-label">连续天数</div></div>
        <div className="stat"><div className="stat-num">{learner.episodesDone.length}</div><div className="stat-label">听完的期数</div></div>
        <div className="stat"><div className="stat-num">{bankSize}</div><div className="stat-label">表达本</div></div>
        <div className="stat"><div className="stat-num">{usedInSpeech}</div><div className="stat-label">说出口次数</div></div>
        <div className="stat"><div className="stat-num">{due}</div><div className="stat-label">今天待复习</div></div>
      </div>
      <p className="profile-note">目标：HSK 7 · 会说，不是看懂。每听完一期，来复盘；每个表达，试着说出口。</p>
    </div>
  )
}
