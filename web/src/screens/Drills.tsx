import { useState } from 'react'
import { Expression, LearnerState } from '../types'
import { buildDrill } from '../lesson/build.mjs'
import type { Exercise } from '../lesson/build.mjs'
import { Lesson, LessonResult } from './Lesson'
import { BoltIcon, CheckIcon } from '../components/Icons'

// HSK word drills: the HSK 5–6 words the stories don't use, six new words a set.
// Same lesson UI as after an episode; learned words then come back in 复盘.

type DrillWord = Expression & { level: number }

interface Props {
  words: DrillWord[]
  learner: LearnerState
  onFinish(r: LessonResult, ids: string[]): void
  onHome(): void
  onActive?(active: boolean): void
}

const SET_SIZE = 6
const LEVELS = [
  { level: 5, color: 'green', blurb: '书面一点的词也在这儿：从而、试图、仍旧……' },
  { level: 6, color: 'sky', blurb: '新闻、旅行、医院、运动，故事里少见的话题词。' },
] as const

export function Drills({ words, learner, onFinish, onHome, onActive }: Props) {
  const [session, setSessionState] = useState<{ items: Exercise[]; ids: string[] } | null>(null)
  const setSession = (s: { items: Exercise[]; ids: string[] } | null) => { setSessionState(s); onActive?.(!!s) }

  const start = (level: number) => {
    const fresh = words.filter((w) => w.level === level && !learner.expressions[w.id]).slice(0, SET_SIZE)
    if (!fresh.length) return
    const pool = words.filter((w) => w.level === level)
    setSession({ items: buildDrill(fresh, pool), ids: fresh.map((w) => w.id) })
  }

  if (session) {
    return (
      <Lesson key={session.ids.join()} items={session.items} cast={[]} mode="drill" streak={learner.streak.current}
        onClose={() => setSession(null)} onFinish={(r) => onFinish(r, session.ids)} onHome={() => setSession(null)} />
    )
  }

  return (
    <div className="screen">
      <div className="drill-head">
        <button type="button" className="icon-btn" onClick={onHome} aria-label="返回">‹</button>
        <div>
          <h1 className="screen-title zh">HSK 词汇练习</h1>
          <p className="screen-sub">故事里还没出现的 HSK 词，一组 {SET_SIZE} 个。学过的词会回到「复盘」里。</p>
        </div>
      </div>
      {LEVELS.map(({ level, color, blurb }) => {
        const list = words.filter((w) => w.level === level)
        const learned = list.filter((w) => learner.expressions[w.id]).length
        const done = learned >= list.length
        const next = list.filter((w) => !learner.expressions[w.id]).slice(0, SET_SIZE)
        return (
          <section key={level} className={`drill-card ${color}`} aria-label={`HSK ${level}`}>
            <div className="drill-card-top">
              <b>HSK {level}</b>
              <span>{learned} / {list.length} 个词</span>
            </div>
            <div className="progress" aria-hidden="true"><span style={{ width: `${(100 * learned) / Math.max(list.length, 1)}%` }} /></div>
            <p className="drill-blurb zh">{blurb}</p>
            {!done && <p className="drill-next zh">下一组：{next.map((w) => w.term).join('、')}</p>}
            {done
              ? <p className="drill-done"><CheckIcon size={18} color="currentColor" />全部学完了，去复盘里巩固吧</p>
              : <button className="btn green block" onClick={() => start(level)}><BoltIcon />学 {next.length} 个新词 +XP</button>}
          </section>
        )
      })}
    </div>
  )
}
