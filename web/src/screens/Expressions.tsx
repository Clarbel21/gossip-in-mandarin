import { useState } from 'react'
import { Expression, LearnerState } from '../types'
import { dueToday } from '../state/learner'
import { BoltIcon, MicIcon, SpeakerIcon } from '../components/Icons'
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
  words: Expression[]               // saved by tapping, newest first
  wordActions: WordActions
  view: 'expr' | 'words'
  onView(v: 'expr' | 'words'): void
  onCards(): void
}

export function Expressions({ bank, learner, speak, openEp, onMission, missionDone, words, wordActions, view, onView, onCards }: Props) {
  const [word, setWord] = useState<TappedWord | null>(null)
  const dueWords = dueToday(learner).filter((id) => id.startsWith('word:')).length
  const hasOpen = !!openEp
  return (
    <div className="screen">
      <h1 className="screen-title">表达本</h1>
      <p className="screen-sub">{Object.keys(learner.expressions).filter((id) => id.startsWith('expr:')).length} 个表达 · {Object.values(learner.expressions).reduce((n, c) => n + c.usedInSpeech, 0)} 次说出口</p>
      <div className="seg" role="tablist" aria-label="表达本">
        <button role="tab" aria-selected={view === 'expr'} className={view === 'expr' ? 'on' : ''} onClick={() => onView('expr')}>表达 {bank.length}</button>
        <button role="tab" aria-selected={view === 'words'} className={view === 'words' ? 'on' : ''} onClick={() => onView('words')}>生词 {words.length}</button>
      </div>

      {view === 'words' && (words.length === 0
        ? <p className="empty">听故事的时候，点一下不认识的词，就能收进这里做成闪卡。</p>
        : <button className="mission-cta cards-cta" onClick={onCards}>
            <span className="cards-badge"><BoltIcon size={26} /></span>
            <span style={{ flex: 1 }}>
              <b className="zh">练闪卡</b>
              <span>{dueWords ? `今天有 ${dueWords} 个词要复习` : '今天都复习完了，可以随便练练'}</span>
            </span>
          </button>)}
      {view === 'words' && words.map((w) => {
        const c = learner.expressions[w.id]
        return (
          <article key={w.id} className="expr-card">
            <div className="expr-head">
              <b className="expr-term">{w.term}</b>
              <span className="expr-pinyin">{w.pinyin}</span>
              <button className="mini-speak word-speak" onClick={() => speak(w.term)} aria-label={`朗读 ${w.term}`}><SpeakerIcon /></button>
            </div>
            <div className="expr-en">{w.meaningEn}</div>
            {w.example && <div className="expr-example"><span>{w.example}<small>{w.exampleEn}</small></span></div>}
            <div className="expr-srs word-foot">
              <span>{c ? `复习 ${c.reviews} 次 · 下次 ${c.due}` : ''}</span>
              <button className="link-btn" aria-label={`移除 ${w.term}`} onClick={() => wordActions.onRemove(w.id)}>移除</button>
            </div>
          </article>
        )
      })}

      {view === 'expr' && hasOpen && (
        <button className="mission-cta" onClick={onMission}>
          <span className="tip-icon" style={{ width: 48, height: 48, borderRadius: 16, background: '#FF6B6B', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><MicIcon size={26} /></span>
          <span style={{ flex: 1 }}>
            <b className="zh">{missionDone ? '这期任务完成了，再聊一次？' : '开口任务'}</b>
            <span>用新表达，跟角色聊聊你的看法</span>
          </span>
        </button>
      )}

      {view === 'expr' && bank.length === 0 && <p className="empty">先去听一期，表达会自动收进来。</p>}
      {view === 'expr' && bank.map((e) => {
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
