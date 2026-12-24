import { useState } from 'react'
import { LearnerState } from '../types'
import { MicIcon, SpeakerIcon } from '../components/Icons'
import { WordText } from '../words/WordText'
import { WordSheet } from '../words/WordSheet'
import type { TappedWord, WordActions } from '../words/WordSheet'
import { isSaved } from '../words/savedWords.mjs'
import { CAST_NAMES } from '../content'

interface Entry {
  id: string; term: string; pinyin: string; meaningEn: string
  meaningZh: string; example: string; exampleEn: string; usageNote?: string
}
interface Props {
  bank: Entry[]
  learner: LearnerState
  speak(text: string): void
  openEp: unknown
  onMission(): void
  missionDone: boolean
  wordActions: WordActions
}

export function Expressions({ bank, learner, speak, openEp, onMission, missionDone, wordActions }: Props) {
  const [word, setWord] = useState<TappedWord | null>(null)
  const hasOpen = !!openEp
  return (
    <div className="screen">
      <h1 className="screen-title">表达本</h1>
      <p className="screen-sub">{Object.keys(learner.expressions).filter((id) => id.startsWith('expr:')).length} 个表达 · {Object.values(learner.expressions).reduce((n, c) => n + c.usedInSpeech, 0)} 次说出口</p>
      {hasOpen && (
        <button className="mission-cta" onClick={onMission}>
          <span className="tip-icon" style={{ width: 48, height: 48, borderRadius: 16, background: '#FF6B6B', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><MicIcon size={26} /></span>
          <span style={{ flex: 1 }}>
            <b className="zh">{missionDone ? '这期任务完成了，再聊一次？' : '开口任务'}</b>
            <span>用新表达，跟角色聊聊你的看法</span>
          </span>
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
                {c.usedInSpeech ? `说过 ${c.usedInSpeech} 次` : '还没说过'}
              </span>}
            </div>
            <div className="expr-en">{e.meaningEn}</div>
            {e.meaningZh && <div className="expr-zh">{e.meaningZh}</div>}
            {e.usageNote && <div className="expr-note">{e.usageNote}</div>}
            <div className="expr-example">
              <span><WordText text={e.example} names={CAST_NAMES} saved={(t) => isSaved(learner, t)} onWord={(term) => setWord({ term, example: e.example, exampleEn: e.exampleEn })} /></span>
              <button className="mini-speak" onClick={() => speak(e.example)} aria-label="朗读例句"><SpeakerIcon /></button>
            </div>
            {c && <div className="expr-srs">复习 {c.reviews} 次 · {c.lapses ? `忘过 ${c.lapses} 次 · ` : ''}下次 {c.due}</div>}
          </article>
        )
      })}
      {word && <WordSheet key={word.term} word={word} actions={wordActions} onClose={() => setWord(null)} />}
    </div>
  )
}
