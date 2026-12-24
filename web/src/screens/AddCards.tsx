import { useEffect, useMemo, useState } from 'react'
import { LearnerState } from '../types'
import { CloseIcon } from '../components/Icons'
import { loadFullGlossary, useGlossary } from '../words/useGlossary'
import type { Glossary } from '../words/segment.mjs'
import { parseCards, suggest } from '../words/parseCards.mjs'
import { isSaved, wordId } from '../words/savedWords.mjs'
import type { WordToSave } from '../words/savedWords.mjs'

// Add words from outside the stories: type one, or paste a whole list. The
// dictionary fills in pinyin and meaning; everything stays editable. Also the
// edit form for an existing card (`initial`).

type Fields = { pinyin: string; meaningEn: string; example: string }

interface Props {
  initial: string                   // term to edit, '' = add new ones
  learner: LearnerState
  onSave(word: WordToSave): void
  onClose(): void
}

export function AddCards({ initial, learner, onSave, onClose }: Props) {
  const common = useGlossary()
  const [full, setFull] = useState<Glossary | null>(null)
  useEffect(() => {
    let alive = true
    loadFullGlossary().then((g) => { if (alive) setFull(g) }).catch(() => {})
    return () => { alive = false }
  }, [])
  const words = full ?? common
  const [text, setText] = useState('')
  const [edits, setEdits] = useState<Record<string, Partial<Fields>>>({})
  const [added, setAdded] = useState(0)

  const rows = useMemo(() => (initial ? [{ term: initial, pinyin: '', meaningEn: '' }] : parseCards(text)).map((d) => {
    const readings = words ? suggest(d.term, words) : []
    const kept = isSaved(learner, d.term) ? learner.savedWords?.[wordId(d.term)] : undefined
    const auto = readings[0] ?? { pinyin: '', meaningEn: '' }
    const fields: Fields = {
      pinyin: d.pinyin || kept?.pinyin || auto.pinyin,
      meaningEn: d.meaningEn || kept?.meaningEn || auto.meaningEn,
      example: kept?.example ?? '',
      ...edits[d.term],
    }
    return { term: d.term, readings, kept, fields }
  }), [initial, text, words, edits, learner.savedWords])

  const ready = rows.filter((r) => r.fields.meaningEn.trim())
  const edit = (term: string, change: Partial<Fields>) => setEdits((e) => ({ ...e, [term]: { ...e[term], ...change } }))

  const save = () => {
    for (const { term, fields, kept } of ready) {
      const example = fields.example.trim()
      onSave({
        term, pinyin: fields.pinyin.trim(), meaningEn: fields.meaningEn.trim(), example,
        exampleEn: example === kept?.example ? kept?.exampleEn : '',
      })
    }
    if (initial) { onClose(); return }
    // Whatever still needs a meaning stays on the page.
    setAdded(added + ready.length)
    setText(rows.filter((r) => !r.fields.meaningEn.trim()).map((r) => r.term).join('\n'))
    setEdits({})
  }

  return (
    <div className="screen">
      <div className="player-top">
        <button className="close-btn" aria-label="返回闪卡" onClick={onClose}><CloseIcon /></button>
        <h1 className="screen-title">{initial ? '编辑卡片' : '加自己的词'}</h1>
      </div>

      {!initial && (
        <label className="field-label">一行一个词，也可以整张单子贴进来。自己写意思就用等号：打听 = to ask around
          <textarea className="field" value={text} rows={3} autoFocus placeholder="比如：打听"
            onChange={(e) => { setText(e.target.value); setAdded(0) }} />
        </label>
      )}
      {added > 0 && <p className="add-ok" role="status">加好了 {added} 张，今天就能练。</p>}

      {rows.map(({ term, readings, kept, fields }) => (
        <article key={term} className="expr-card">
          <div className="expr-head">
            <b className="expr-term">{term}</b>
            {!initial && kept && <span className="expr-badge">已经有了，保存会更新</span>}
          </div>
          {readings.length > 1 && (
            <div className="pin-row" role="group" aria-label="选读音">
              {readings.map((r) => (
                <button key={r.pinyin} aria-pressed={fields.pinyin === r.pinyin} className={fields.pinyin === r.pinyin ? 'on' : ''} onClick={() => edit(term, r)}>{r.pinyin}</button>
              ))}
            </div>
          )}
          <label className="field-label">拼音
            <input className="field" value={fields.pinyin} maxLength={120} autoCapitalize="none" onChange={(e) => edit(term, { pinyin: e.target.value })} />
          </label>
          <label className="field-label">意思
            <input className={`field${fields.meaningEn.trim() ? '' : ' need'}`} value={fields.meaningEn} maxLength={500} placeholder={full ? '词典里没有，自己写一个，中英文都行' : '自己写一个，中英文都行'}
              onChange={(e) => edit(term, { meaningEn: e.target.value })} />
          </label>
          <label className="field-label">在哪句话里听到的（可以不填）
            <input className="field" value={fields.example} maxLength={500} onChange={(e) => edit(term, { example: e.target.value })} />
          </label>
        </article>
      ))}

      {rows.length > 0 && (
        <button className="btn green block add-save" disabled={!ready.length} onClick={save}>
          {initial ? '保存' : ready.length < rows.length ? `加 ${ready.length} 张，${rows.length - ready.length} 个还缺意思` : `加 ${ready.length} 张闪卡`}
        </button>
      )}
      {added > 0 && !rows.length && <button className="btn green block" onClick={onClose}>回闪卡</button>}
    </div>
  )
}
