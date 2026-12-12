import { useState } from 'react'
import { LearnerState } from '../types'
import type { DrillWord } from '../content'
import { buildDrill } from '../lesson/build.mjs'
import type { Exercise } from '../lesson/build.mjs'
import { Lesson, LessonResult } from './Lesson'
import { BoltIcon, CheckIcon } from '../components/Icons'

// HSK drills: the HSK 5, 6 and 7–9 words (and 7–9 grammar points) the stories
// don't use, six new items a set.
// Same lesson UI as after an episode; learned words then come back in 复盘.

interface Props {
  words: DrillWord[]
  learner: LearnerState
  onFinish(r: LessonResult, ids: string[]): void
  onHome(): void
  onActive?(active: boolean): void
}

const SET_SIZE = 6
type Section = { key: string; title: string; color: string; unit: string; blurb: string; pick(w: DrillWord): boolean }
const SECTIONS: Section[] = [
  { key: '5', title: 'HSK 5', color: 'green', unit: '个词', blurb: '书面一点的词也在这儿：从而、试图、仍旧……', pick: (w) => w.level === 5 },
  { key: '6', title: 'HSK 6', color: 'sky', unit: '个词', blurb: '新闻、旅行、医院、运动，故事里少见的话题词。', pick: (w) => w.level === 6 },
  { key: '7', title: 'HSK 7–9', color: 'yellow', unit: '个词', blurb: '高级词：口语的放前面，书面词和成语在后面。', pick: (w) => w.level === 7 && !w.grammarId },
  { key: '7g', title: 'HSK 7–9 语法', color: 'coral', unit: '个语法点', blurb: '高级句型：何必……呢、宁可……也、以免……', pick: (w) => w.level === 7 && !!w.grammarId },
]

export function Drills({ words, learner, onFinish, onHome, onActive }: Props) {
  const [session, setSessionState] = useState<{ items: Exercise[]; ids: string[] } | null>(null)
  const setSession = (s: { items: Exercise[]; ids: string[] } | null) => { setSessionState(s); onActive?.(!!s) }

  const start = (sec: Section) => {
    const pool = words.filter(sec.pick)
    const fresh = pool.filter((w) => !learner.expressions[w.id]).slice(0, SET_SIZE)
    if (!fresh.length) return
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
          <h1 className="screen-title zh">HSK 词汇和语法练习</h1>
          <p className="screen-sub">故事里还没出现的 HSK 词和语法，一组 {SET_SIZE} 个。学过的词会回到「复盘」里。</p>
        </div>
      </div>
      {SECTIONS.map((sec) => {
        const { key, title, color, unit, blurb } = sec
        const list = words.filter(sec.pick)
        if (!list.length) return null
        const learned = list.filter((w) => learner.expressions[w.id]).length
        const done = learned >= list.length
        const next = list.filter((w) => !learner.expressions[w.id]).slice(0, SET_SIZE)
        return (
          <section key={key} className={`drill-card ${color}`} aria-label={title}>
            <div className="drill-card-top">
              <b>{title}</b>
              <span>{learned} / {list.length} {unit}</span>
            </div>
            <div className="progress" aria-hidden="true"><span style={{ width: `${(100 * learned) / Math.max(list.length, 1)}%` }} /></div>
            <p className="drill-blurb zh">{blurb}</p>
            {!done && <p className="drill-next zh">下一组：{next.map((w) => w.term).join('、')}</p>}
            {done
              ? <p className="drill-done"><CheckIcon size={18} color="currentColor" />全部学完了，去复盘里巩固吧</p>
              : <button className="btn green block" onClick={() => start(sec)}><BoltIcon />学 {next.length} {unit === '个词' ? '个新词' : '个新语法点'} +XP</button>}
          </section>
        )
      })}
    </div>
  )
}
