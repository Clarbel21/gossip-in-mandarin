import { useState } from 'react'
import { Expression, LearnerState } from '../types'
import { dueToday } from '../state/learner'
import { buildReview } from '../lesson/build.mjs'
import { Lesson, LessonResult } from './Lesson'
import { TrophyIcon } from '../components/Icons'

// Quiz-style review: due expressions come back as exercises that are graded
// for you (right → 记得, wrong → 忘了, so it returns sooner). Same lesson UI.

interface Props {
  index: Record<string, Expression>
  learner: LearnerState
  onFinish(r: LessonResult): void
  onHome(): void
}

export function Review({ index, learner, onFinish, onHome }: Props) {
  // Freeze the session when it starts: grading changes what's due.
  const [items] = useState(() => {
    const due = dueToday(learner).map((id) => index[id]).filter(Boolean)
    return buildReview(due, Object.values(index))
  })

  if (!items.length) {
    return (
      <div className="screen center">
        <h1 className="screen-title">今日复盘</h1>
        <TrophyIcon size={96} />
        <p className="screen-sub">今天没有要复习的表达。去听下一期，学点新的。</p>
        <button className="btn main block" onClick={onHome}>去追剧</button>
      </div>
    )
  }
  return <Lesson items={items} notes={index} cast={[]} mode="review" streak={learner.streak.current} onClose={onHome} onFinish={onFinish} onHome={onHome} />
}
