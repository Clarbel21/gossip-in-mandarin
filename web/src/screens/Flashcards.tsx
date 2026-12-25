import { useState } from 'react'
import { Expression, LearnerState } from '../types'
import { dueToday, gradeExpression } from '../state/learner'
import { termInSentence } from '../lesson/build.mjs'
import { CloseIcon, SpeakerIcon, TrophyIcon } from '../components/Icons'

// Anki-style flip cards for saved and own words. Due cards first, rated into the
// same schedule as 复盘. When nothing is due it's free practice: the schedule
// stays as it is.

const MAX_CARDS = 20
type Grade = 0 | 1 | 2 | 3
const RATINGS: [Grade, string, string][] = [[0, '忘了', 'red'], [1, '有点难', 'yellow'], [2, '记得', 'green'], [3, '很简单', 'sky']]

interface Props {
  cards: Expression[]               // all saved words
  learner: LearnerState
  speak(text: string): void
  onGrade(id: string, grade: Grade): void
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

  const again = !!card && missed.includes(card.id) // missed earlier in this round

  const answer = (grade: Grade) => {
    const ok = grade > 0
    // A missed card comes back until you know it; then it's due tomorrow.
    if (graded && (!again || ok)) onGrade(card.id, again ? 2 : grade)
    if (!ok && !again) setMissed([...missed, card.id])
    const rest = ok ? queue.slice(1) : [...queue.slice(1), card]
    setQueue(rest)
    setFlipped(false)
    if (!rest.length) onFinish(deck.length)
  }
  const nextIn = (grade: Grade) => {
    const days = gradeExpression(learner, card.id, grade).expressions[card.id]?.interval ?? 0
    return days === 0 ? '马上再来' : days === 1 ? '明天' : `${days} 天后`
  }

  if (!card) {
    return (
      <div className="screen center">
        <TrophyIcon size={110} />
        <h1 className="finish-title zh">这组闪卡练完了！</h1>
        <p className="screen-sub">{deck.length} 张，{deck.length - missed.length} 张一次就记得 · +{deck.length} XP</p>
        <button className="btn main block" onClick={onClose}>回闪卡</button>
      </div>
    )
  }

  const known = deck.length - new Set(queue.map((c) => c.id)).size
  const form = termInSentence(card.example ?? '', card.term) // 放鸽子 may be written 放我鸽子
  const at = form ? card.example.indexOf(form) : -1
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
            {at < 0 ? card.example : <>{card.example.slice(0, at)}<mark className="term-mark">{form}</mark>{card.example.slice(at + form!.length)}</>}
            {flipped && card.exampleEn && <small>{card.exampleEn}</small>}
          </div>
        )}
        <button className="say-btn" aria-label="朗读" onClick={() => speak(card.term)}><SpeakerIcon /></button>
      </div>

      {flipped ? (graded && !again ? (
        <div className="flash-row four">
          {RATINGS.map(([g, label, color]) => (
            <button key={g} className={`btn ${color}`} onClick={() => answer(g)}>{label}<small>{nextIn(g)}</small></button>
          ))}
        </div>
      ) : (
        <div className="flash-row">
          <button className="btn red" onClick={() => answer(0)}>忘了</button>
          <button className="btn main" onClick={() => answer(2)}>记得</button>
        </div>
      )) : <button className="btn main block" onClick={() => setFlipped(true)}>翻面看答案</button>}
    </div>
  )
}
