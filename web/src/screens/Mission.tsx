import { useMemo, useState } from 'react'
import { EpisodeV2, LearnerState } from '../types'
import { markUsedInSpeech } from '../state/learner'

interface Props {
  episode: EpisodeV2
  learner: LearnerState
  onDone(): void
  onTypedUse(id: string): void // marks usedInSpeech + lastUsed
}

// Speaking mission, typing edition (T2.3 brings the mic): the question, the
// starter sentence in an editable box, and a mustUse checklist that ticks as
// the learner's text contains each target (close-variant check is T2.2's job;
// here we check the term and a no-punctuation variant).
export function Mission({ episode, learner, onDone, onTypedUse }: Props) {
  const [text, setText] = useState(episode.mission.starter)
  const mustUse = episode.mission.mustUse

  const terms = useMemo(() => mustUse.map((id) => ({
    id, expr: episode.targets.find((t) => t.id === id)
      ?? { id, term: id, pinyin: '', meaningEn: '', example: '' },
    done: false,
  })), [episode, mustUse])

  const normalized = text.replace(/[，。？！、：；…—\s]/g, '')
  const hits = useMemo(() => new Set(
    terms.filter(({ expr }) => normalized.includes(expr.term.replace(/[，。？！、：；…—\s]/g, ''))).map(({ id }) => id)
  ), [terms, normalized])

  const allDone = mustUse.length > 0 && mustUse.every((id) => hits.has(id))
  const card = learner.expressions

  function submit() {
    for (const id of hits) onTypedUse(id)
    onDone()
  }

  return (
    <div className="screen">
      <h1 className="screen-title">说说你的看法</h1>
      <div className="mission-question">
        <div className="mission-q">{episode.mission.question}</div>
        <div className="mission-qEn">{episode.mission.questionEn}</div>
      </div>

      <div className="mustuse">
        <div className="mustuse-label">必须用到：</div>
        {terms.map(({ id, expr }) => (
          <div key={id} className={`mustuse-row${hits.has(id) ? ' hit' : ''}`}>
            <span className="tick">{hits.has(id) ? '✓' : '○'}</span>
            <b>{expr.term}</b>
            <span className="mustuse-pinyin">{expr.pinyin}</span>
            <span className="mustuse-meaning">{expr.meaningEn}</span>
            {card[id] && <span className="mustuse-count">已说 {card[id].usedInSpeech} 次</span>}
          </div>
        ))}
      </div>

      <textarea
        className="mission-input"
        value={text}
        rows={5}
        onChange={(e) => setText(e.target.value)}
        placeholder="用上面的表达，说说你的看法……"
      />
      <button className="primary" onClick={submit} disabled={!allDone}>
        {allDone ? '提交 → 记进度' : `还要用到：${mustUse.filter((id) => !hits.has(id))
          .map((id) => episode.targets.find((t) => t.id === id)?.term ?? id).join('、')}`}
      </button>
      <p className="mission-note">先打字就行 — T2 会上麦、自动检测你说没说出口。</p>
    </div>
  )
}

export { markUsedInSpeech }
