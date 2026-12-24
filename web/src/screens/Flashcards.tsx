import { useState } from 'react'
import { Expression, LearnerState } from '../types'
import { dueToday } from '../state/learner'
import { CloseIcon, SpeakerIcon, TrophyIcon } from '../components/Icons'

// Flip cards for saved words. Due cards first, graded into the same schedule
// as 复盘. When nothing is due it's free practice: the schedule stays as it is.

const MAX_CARDS = 20

interface Props {
  cards: Expression[]               // all saved words
  learner: LearnerState
  speak(text: string): void
  onGrade(id: string, ok: boolean): void
  onFinish(count: number): void
  onClose(): void
}

export function Flashcards({ cards, learner, speak, onGrade, onFinish, onClose }: Props) {
  // Freeze the deck when it starts: grading changes what's due.
  const [{ deck, graded }] = useState(() => {
    const due = new Set(dueToday(learner))
    const dueCards = cards.filter((c) => due.has(c.id))
    const from = dueCards.length ? dueCards : cards
    return { graded: dueCards.length > 0, deck: [...from].sort(() => Math.random() - 0.5).slice(0, MAX_CARDS) }
  })
  const [queue, setQueue] = useState(deck)
  const [flipped, setFlipped] = useState(false)
  const [missed, setMissed] = useState<string[]>([])
  const card = queue[0]

  const answer = (ok: boolean) => {
    // Only the first try counts for the schedule; a missed card comes back until you know it.
    if (graded && !missed.includes(card.id)) onGrade(card.id, ok)
    if (!ok && !missed.includes(card.id)) setMissed([...missed, card.id])
    const rest = ok ? queue.slice(1) : [...queue.slice(1), card]
    setQueue(rest)
    setFlipped(false)
    if (!rest.length) onFinish(deck.length)
  }

  if (!card) {
    return (
      <div className="screen center">
        <TrophyIcon size={110} />
        <h1 className="finish-title zh">这组闪卡练完了！</h1>
        <p className="screen-sub">{deck.length} 张，{deck.length - missed.length} 张一次就记得 · +{deck.length} XP</p>
        <button className="btn green block" onClick={onClose}>回生词本</button>
      </div>
    )
  }

  const known = deck.length - new Set(queue.map((c) => c.id)).size
  const at = card.example.indexOf(card.term)
  return (
    <div className="screen flash">
      <div className="player-top">
        <button className="close-btn" aria-label="退出闪卡" onClick={onClose}><CloseIcon /></button>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={deck.length} aria-valuenow={known} aria-label="进度">
          <span style={{ width: `${Math.max(4, (known / deck.length) * 100)}%` }} />
        </div>
        <span className="screen-sub">{known}/{deck.length}</span>
      </div>

      <div className={`flash-card${flipped ? ' back' : ''}`}>
        <div className="flash-term zh">{card.term}</div>
        {flipped && <div className="flash-pin">{card.pinyin}</div>}
        {flipped && <div className="flash-mean">{card.meaningEn}</div>}
        {card.example && (
          <div className="flash-example">
            {at < 0 ? card.example : <>{card.example.slice(0, at)}<mark className="term-mark">{card.term}</mark>{card.example.slice(at + card.term.length)}</>}
            {flipped && <small>{card.exampleEn}</small>}
          </div>
        )}
        <button className="say-btn" aria-label="朗读" onClick={() => speak(card.term)}><SpeakerIcon /></button>
      </div>

      {flipped ? (
        <div className="flash-row">
          <button className="btn red" onClick={() => answer(false)}>忘了</button>
          <button className="btn green" onClick={() => answer(true)}>记得</button>
        </div>
      ) : <button className="btn green block" onClick={() => setFlipped(true)}>翻面看答案</button>}
    </div>
  )
}
