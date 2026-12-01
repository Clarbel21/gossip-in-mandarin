import { LearnerState } from '../types'

interface Entry {
  id: string; term: string; pinyin: string; meaningEn: string
  meaningZh: string; example: string; usageNote?: string
}
interface Props {
  bank: Entry[]
  learner: LearnerState
  speak(text: string): void
  openEp: unknown
  onMission(): void
  missionDone: boolean
}

export function Expressions({ bank, learner, speak, openEp, onMission, missionDone }: Props) {
  const hasOpen = !!openEp
  return (
    <div className="screen">
      <h1 className="screen-title">表达本</h1>
      <p className="screen-sub">{Object.keys(learner.expressions).length} 个表达 · {Object.values(learner.expressions).reduce((n, c) => n + c.usedInSpeech, 0)} 次说出口</p>

      {hasOpen && (
        <button className="continue-card" onClick={onMission}>
          <span className="continue-label">开口任务</span>
          <span className="continue-title">{missionDone ? '这期的任务已提交 ✓ — 再说一遍也行' : '用新表达，说说你的看法'}</span>
          <span className="continue-cta">→ 去完成任务</span>
        </button>
      )}

      {bank.length === 0 && <p className="empty">先去听一期，表达会自动收进来。</p>}
      {bank.map((e) => {
        const c = learner.expressions[e.id]
        return (
          <article key={e.id} className="expr-card">
            <div className="expr-head">
              <b className="expr-term">{e.term}</b>
              <span className="expr-pinyin">{e.pinyin}</span>
              {c && <span className={`expr-badge${c.usedInSpeech ? ' used' : ''}`}>
                {c.usedInSpeech ? `说过 ${c.usedInSpeech}次` : '还没说过'}
              </span>}
            </div>
            <div className="expr-en">{e.meaningEn}</div>
            {e.meaningZh && <div className="expr-zh">{e.meaningZh}</div>}
            {e.usageNote && <div className="expr-note">{e.usageNote}</div>}
            <div className="expr-example">
              <span>{e.example}</span>
              <button className="mini-speak" onClick={() => speak(e.example)} title="朗读例句">🔊</button>
            </div>
            {c && <div className="expr-srs">复习 {c.reviews} 次 · {c.lapses ? `忘过 ${c.lapses} 次 · ` : ''}下次 {c.due}</div>}
          </article>
        )
      })}
    </div>
  )
}
