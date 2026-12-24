import { useState } from 'react'
import { LearnerState } from '../types'
import { SpeakerIcon, StarIcon } from '../components/Icons'
import { lookup } from './segment.mjs'
import { isSaved, wordId } from './savedWords.mjs'
import type { WordToSave } from './savedWords.mjs'
import { useGlossary } from './useGlossary'

export interface TappedWord { term: string; example: string; exampleEn: string }

/** What a screen needs to let words be tapped and saved. */
export interface WordActions {
  learner: LearnerState
  speak(text: string): void
  onSave(word: WordToSave): void
  onRemove(id: string): void
}

/** Bottom sheet for a tapped word: pinyin, meaning, save as a flashcard. */
export function WordSheet({ word, actions, onClose }: { word: TappedWord; actions: WordActions; onClose(): void }) {
  const words = useGlossary()
  const [, ...readings] = (words && lookup(words, word.term)) ?? [0]
  const { learner, speak, onSave, onRemove } = actions
  const saved = isSaved(learner, word.term)
  const kept = learner.savedWords?.[wordId(word.term)]
  // Words with several readings (得 de/děi/dé): the learner picks the one in this line.
  const [pick, setPick] = useState(() => Math.max(0, saved ? readings.findIndex(([p, m]) => p === kept?.pinyin && m === kept?.meaningEn) : 0))
  const save = (i: number) => onSave({ term: word.term, pinyin: readings[i][0], meaningEn: readings[i][1], example: word.example, exampleEn: word.exampleEn })
  const choose = (i: number) => { setPick(i); if (saved) save(i) }

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label={word.term} onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="word-head">
          <span className="sheet-term">{word.term}</span>
          {readings.length === 1 && <span className="sheet-pin">{readings[0][0]}</span>}
          <button className="mini-speak" aria-label="朗读" onClick={() => speak(word.term)}><SpeakerIcon size={22} /></button>
        </div>
        {readings.length === 1 && <div className="sheet-mean">{readings[0][1]}</div>}
        {readings.length > 1 && (
          <div className="readings" role="radiogroup" aria-label="这句里是哪个意思？">
            <span className="readings-q">这句里是哪个意思？</span>
            {readings.map(([p, m], i) => (
              <button key={p} role="radio" aria-checked={pick === i} className={`reading${pick === i ? ' on' : ''}`} onClick={() => choose(i)}>
                <b>{p}</b><span>{m}</span>
              </button>
            ))}
          </div>
        )}
        {!readings.length && <div className="sheet-note">词典里没有这个字。</div>}
        <div className="sheet-example">{word.example}<small>{word.exampleEn}</small></div>
        {readings.length > 0 && (saved
          ? <button className="btn white block" onClick={() => onRemove(wordId(word.term))}>已收进生词本 · 点这里移除</button>
          : <button className="btn green block" onClick={() => save(pick)}><StarIcon size={20} />收进生词本</button>)}
        <button className="link-btn" onClick={onClose}>关闭</button>
      </div>
    </div>
  )
}
