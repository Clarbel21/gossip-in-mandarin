import { useState } from 'react'
import { Expression, LearnerState } from '../types'
import { dueToday } from '../state/learner'
import { BoltIcon, SpeakerIcon } from '../components/Icons'

// 闪卡: every word Clarine saved by tapping it in a story or added herself from
// class, chats or shows. One deck, one schedule.

const PAGE = 50

interface Props {
  cards: Expression[]               // newest first
  learner: LearnerState
  speak(text: string): void
  onStudy(): void
  onAdd(term?: string): void        // with a term: edit that card
  onRemove(id: string): void
}

export function Cards({ cards, learner, speak, onStudy, onAdd, onRemove }: Props) {
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)
  const due = dueToday(learner).filter((id) => id.startsWith('word:')).length
  const q = query.trim().toLowerCase()
  const list = q ? cards.filter((c) => `${c.term} ${c.pinyin} ${c.meaningEn}`.toLowerCase().includes(q)) : cards

  return (
    <div className="screen">
      <h1 className="screen-title">闪卡</h1>
      <p className="screen-sub">{cards.length} 张 · 故事里点的、自己加的都在这儿</p>

      {cards.length > 0 && (
        <button className="mission-cta cards-cta" onClick={onStudy}>
          <span className="cards-badge"><BoltIcon size={26} /></span>
          <span style={{ flex: 1 }}>
            <b className="zh">练闪卡</b>
            <span>{due ? `今天有 ${due} 张要复习` : '今天都复习完了，可以随便练练'}</span>
          </span>
        </button>
      )}
      <button className={`btn block ${cards.length ? 'white' : 'green'}`} onClick={() => onAdd()}>加自己的词</button>
      {cards.length === 0 && <p className="empty">还没有卡片。加一个今天遇到的生词，或者听故事时点一下不认识的词。</p>}
      {cards.length > 8 && (
        <input className="field" type="search" value={query} placeholder="找一张卡：汉字、拼音或意思" aria-label="找卡片"
          onChange={(e) => { setQuery(e.target.value); setShown(PAGE) }} />
      )}
      {q && list.length === 0 && <p className="empty">没找到“{query.trim()}”。</p>}

      {list.slice(0, shown).map((w) => {
        const c = learner.expressions[w.id]
        return (
          <article key={w.id} className="expr-card">
            <div className="expr-head">
              <b className="expr-term">{w.term}</b>
              <span className="expr-pinyin">{w.pinyin}</span>
              <button className="mini-speak word-speak" onClick={() => speak(w.term)} aria-label={`朗读 ${w.term}`}><SpeakerIcon /></button>
            </div>
            <div className="expr-en">{w.meaningEn}</div>
            {w.example && <div className="expr-example"><span>{w.example}{w.exampleEn && <small>{w.exampleEn}</small>}</span></div>}
            <div className="expr-srs word-foot">
              <span>{c ? `复习 ${c.reviews} 次 · 下次 ${c.due}` : ''}</span>
              <span className="word-foot-btns">
                <button className="link-btn" aria-label={`编辑 ${w.term}`} onClick={() => onAdd(w.term)}>编辑</button>
                <button className="link-btn" aria-label={`移除 ${w.term}`} onClick={() => onRemove(w.id)}>移除</button>
              </span>
            </div>
          </article>
        )
      })}
      {list.length > shown && <button className="link-btn" onClick={() => setShown(shown + PAGE)}>再看 {Math.min(PAGE, list.length - shown)} 张</button>}
    </div>
  )
}
