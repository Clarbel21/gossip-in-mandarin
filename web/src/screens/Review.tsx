import { useState } from 'react'
import { LearnerState } from '../types'
import { dueToday, gradeExpression } from '../state/learner'
import { TrophyIcon } from '../components/Icons'

interface Entry { id: string; term: string; pinyin: string; meaningEn: string; meaningZh: string; example: string }
interface Props { bank: Entry[]; learner: LearnerState; onGrade(grade: 0 | 1 | 2 | 3, id: string): void }

export function Review({ bank, learner, onGrade }: Props) {
  const due = dueToday(learner)
  const queue = due.map((id) => bank.find((e) => e.id === id)).filter(Boolean) as Entry[]
  const [i, setI] = useState(0)
  const [revealed, setRevealed] = useState(false)

  if (!queue.length || i >= queue.length) {
    return (
      <div className="screen center">
        <h1 className="screen-title">今日复盘</h1>
        <TrophyIcon size={96} />
        <p className="screen-sub">今天没有要复习的表达。去听下一期，学点新的。</p>
      </div>
    )
  }
  const card = queue[i]
  return (
    <div className="screen center">
      <h1 className="screen-title">今日复盘</h1>
      <p className="screen-sub">还剩 <span className="review-count">{queue.length - i}</span> 张</p>
      <div className="progress" style={{ width: '100%' }} aria-hidden="true"><span style={{ width: `${(i / queue.length) * 100}%` }} /></div>
      <div className="review-card">
        {!revealed ? (
          <>
            <div className="srs-term">{card.term}</div>
            <div className="srs-pinyin">{card.pinyin}</div>
            <button className="primary" onClick={() => setRevealed(true)}>看答案</button>
          </>
        ) : (
          <>
            <div className="srs-term">{card.term}</div>
            <div className="srs-en">{card.meaningEn}</div>
            <div className="srs-zh">{card.meaningZh}</div>
            <div className="srs-example">{card.example}</div>
            <div className="grade-row">
              <button className="grade bad" onClick={() => { onGrade(0, card.id); setI(i + 1); setRevealed(false) }}>忘了</button>
              <button className="grade hard" onClick={() => { onGrade(1, card.id); setI(i + 1); setRevealed(false) }}>有点难</button>
              <button className="grade good" onClick={() => { onGrade(2, card.id); setI(i + 1); setRevealed(false) }}>记得</button>
              <button className="grade easy" onClick={() => { onGrade(3, card.id); setI(i + 1); setRevealed(false) }}>太简单</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export function gradeCurrent(learner: LearnerState, id: string, grade: 0 | 1 | 2 | 3) {
  return gradeExpression(learner, id, grade)
}
