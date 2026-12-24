import { Fragment, useMemo } from 'react'
import type { KeyboardEvent, SyntheticEvent } from 'react'
import { Expression } from '../types'
import { segment } from './segment.mjs'
import { useGlossary } from './useGlossary'

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

interface Props {
  text: string
  onWord(term: string): void
  targets?: Expression[]            // highlighted; tapping opens the expression card
  onTarget?(t: Expression): void
  names?: string[]                  // people's names stay whole and aren't tappable
  saved?(term: string): boolean     // saved words get a small underline
}

/** A Chinese line where every word can be tapped. Spans, not buttons, so lines wrap like normal text. */
export function WordText({ text, onWord, targets = [], onTarget, names, saved }: Props) {
  const words = useGlossary()
  const parts = useMemo(() => {
    const terms = targets.filter((t) => text.includes(t.term)).sort((a, b) => b.term.length - a.term.length)
    const chunks = terms.length ? text.split(new RegExp(`(${terms.map((t) => escapeRe(t.term)).join('|')})`, 'g')) : [text]
    return chunks.map((chunk) => {
      const target = terms.find((t) => t.term === chunk)
      return { chunk, target, pieces: target || !words ? [] : segment(chunk, words, names) }
    })
  }, [text, targets, words, names])

  const tap = (run: () => void) => ({
    role: 'button', tabIndex: 0,
    onClick: (e: SyntheticEvent) => { e.stopPropagation(); run() },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault(); e.stopPropagation(); run()
    },
  })

  return (
    <>
      {parts.map(({ chunk, target, pieces }, i) => {
        if (target) return <span key={i} className="term-hit" {...tap(() => onTarget?.(target))}>{chunk}</span>
        if (!pieces.length) return <Fragment key={i}>{chunk}</Fragment>
        return <Fragment key={i}>{pieces.map((p, j) => p.word
          ? <span key={j} className={`word${saved?.(p.text) ? ' saved' : ''}`} {...tap(() => onWord(p.text))}>{p.text}</span>
          : <Fragment key={j}>{p.text}</Fragment>)}</Fragment>
      })}
    </>
  )
}
