import { useEffect, useMemo, useState } from 'react'
import { EpisodeV2, Expression } from '../types'
import { usePlayer } from '../tts/usePlayer'
import { CharacterAvatar, Mood, characterColor } from '../components/CharacterAvatar'
import { CloseIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon, StarIcon } from '../components/Icons'

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Line tone → the speaker's facial expression.
const TONE_MOOD: Record<string, Mood> = {
  annoyed: 'annoyed', deadpan: 'annoyed',
  surprised: 'shocked', twist: 'shocked',
  teasing: 'smug', confiding: 'smug', excited: 'smug',
}
const BUBBLE: Record<string, 'coral' | 'sky' | 'yellow'> = { '#FF6B6B': 'coral', '#4FB3F6': 'sky', '#FFC93C': 'yellow' }
const RATES = [0.8, 1, 1.2]

interface Props {
  episode: EpisodeV2
  onBack(): void
  onFinished(ep: EpisodeV2, targetIds: string[]): void
}

export function Player({ episode, onBack, onFinished }: Props) {
  const { state, playLine, stop, pause, resume, setRate } = usePlayer(episode)
  const [cursor, setCursor] = useState(0)
  const [help, setHelp] = useState(false) // pinyin + English, hidden by default
  const [transcript, setTranscript] = useState(false)
  const [card, setCard] = useState<Expression | null>(null)
  const [finishing, setFinishing] = useState(false)

  useEffect(() => { if (state.idx >= 0) setCursor(state.idx) }, [state.idx])

  const lines = episode.lines
  const line = lines[cursor]
  const castName = (id: string) => episode.cast.find((c) => c.id === id)?.name ?? id
  const exprById = useMemo(() => Object.fromEntries(episode.targets.map((t) => [t.id, t])) as Record<string, Expression>, [episode.targets])
  const lineExpr = (line?.targets ?? []).map((id) => exprById[id]).find(Boolean)
  const atEnd = cursor >= lines.length - 1 && !state.playing

  const go = (i: number) => {
    const next = Math.max(0, Math.min(lines.length - 1, i))
    setCursor(next)
    playLine(next)
  }
  const togglePlay = () => {
    if (state.playing && !state.paused) pause()
    else if (state.paused) resume()
    else playLine(cursor)
  }
  const cycleRate = () => setRate(RATES[(RATES.indexOf(state.rate) + 1) % RATES.length])

  const renderZh = (text: string, targetIds?: string[]) => {
    const terms = (targetIds ?? [])
      .map((id) => exprById[id])
      .filter((t, i, arr): t is Expression => Boolean(t) && text.includes(t.term) && arr.findIndex((x) => x?.id === t.id) === i)
      .sort((a, b) => b.term.length - a.term.length)
    if (!terms.length) return text
    const re = new RegExp(`(${terms.map((t) => escapeRe(t.term)).join('|')})`, 'g')
    return text.split(re).map((part, i) => {
      const hit = terms.find((t) => t.term === part)
      return hit
        ? <button key={i} className="term-hit" onClick={(ev) => { ev.stopPropagation(); setCard(hit) }}>{part}</button>
        : <span key={i}>{part}</span>
    })
  }

  if (finishing) {
    return (
      <div className="screen">
        <div className="finish">
          <CharacterAvatar id={episode.cast[0]?.id ?? ''} name={episode.cast[0]?.name} mood="smug" size={110} />
          <h2 className="zh">听完这一期啦！</h2>
          <p className="screen-sub">解锁了 {episode.targets.length} 个新表达</p>
          <div className="finish-chips">
            {episode.targets.map((t) => <span key={t.id} className="chip">{t.term}</span>)}
          </div>
        </div>
        <button className="btn green block" onClick={() => onFinished(episode, episode.targets.map((t) => t.id))}>收进表达本，去开口</button>
        <button className="link-btn" onClick={() => setFinishing(false)}>再听一遍</button>
      </div>
    )
  }

  const speakerColor = line ? characterColor(line.speaker) : '#4FB3F6'
  return (
    <div className="screen player">
      <div className="player-top">
        <button className="close-btn" aria-label="返回" onClick={() => { stop(); onBack() }}><CloseIcon /></button>
        <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={lines.length} aria-valuenow={cursor + 1} aria-label="进度">
          <span style={{ width: `${((cursor + 1) / lines.length) * 100}%` }} />
        </div>
        <span className="screen-sub">{cursor + 1}/{lines.length}</span>
      </div>

      <div className="cast-row">
        {episode.cast.map((c) => {
          const on = line?.speaker === c.id
          return (
            <span key={c.id} className={`cast-member${on ? ' on' : ''}`} style={on ? { color: characterColor(c.id) === '#FFC93C' ? '#8A5A00' : characterColor(c.id) } : undefined}>
              <CharacterAvatar id={c.id} name={c.name} size={on ? 96 : 60} dim={!on}
                mood={on ? TONE_MOOD[line?.tone ?? ''] ?? 'neutral' : 'neutral'} />
              {c.name}
            </span>
          )
        })}
      </div>

      {cursor > 0 && (
        <button className="side-line" onClick={() => go(cursor - 1)}>{castName(lines[cursor - 1].speaker)}：{lines[cursor - 1].text}</button>
      )}
      {line && (
        <div className={`speech ${BUBBLE[speakerColor] ?? 'sky'}`}>
          <div className="speech-zh">{renderZh(line.text, line.targets)}</div>
          {help && line.pinyin && <div className="speech-pinyin">{line.pinyin}</div>}
          {help && <div className="speech-en">{line.en}</div>}
        </div>
      )}
      {cursor < lines.length - 1 && (
        <button className="side-line" onClick={() => go(cursor + 1)}>{castName(lines[cursor + 1].speaker)}：{lines[cursor + 1].text}</button>
      )}

      {lineExpr && (
        <button className="expr-strip" onClick={() => setCard(lineExpr)}>
          <span className="badge"><StarIcon /></span>
          <span style={{ flex: 1 }}>
            <b>{lineExpr.term}</b><span className="pin">{lineExpr.pinyin}</span>
            <span className="mean">{lineExpr.meaningEn}</span>
          </span>
        </button>
      )}

      <div className="controls">
        <button className="icon-btn" aria-label="上一句" onClick={() => go(cursor - 1)} disabled={cursor === 0}><PrevIcon /></button>
        <button className="icon-btn" aria-label="语速" onClick={cycleRate}>{state.rate}×</button>
        <button className="play-big" aria-label={state.playing && !state.paused ? '暂停' : '播放'} onClick={togglePlay}>
          {state.playing && !state.paused ? <PauseIcon size={26} /> : <PlayIcon size={26} />}
        </button>
        <button className={`icon-btn${help ? ' on' : ''}`} aria-pressed={help} aria-label="拼音和英文" onClick={() => setHelp(!help)}>拼</button>
        <button className="icon-btn" aria-label="下一句" onClick={() => go(cursor + 1)} disabled={cursor >= lines.length - 1}><NextIcon /></button>
      </div>

      {atEnd
        ? <button className="btn green block" onClick={() => { stop(); setFinishing(true) }}>听完了，解锁表达</button>
        : <button className="link-btn" onClick={() => { stop(); setFinishing(true) }}>跳到结尾，解锁表达</button>}

      <button className="link-btn" onClick={() => setTranscript(!transcript)}>{transcript ? '收起全文' : '看全文'}</button>
      {transcript && (
        <div className="transcript">
          {lines.map((l, i) => (
            <button key={i} className={`t-line${i === cursor ? ' on' : ''}`} onClick={() => go(i)}>
              <CharacterAvatar id={l.speaker} name={castName(l.speaker)} size={32} />
              <span className="t-text">{renderZh(l.text, l.targets)}</span>
            </button>
          ))}
        </div>
      )}

      {card && (
        <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label={card.term} onClick={() => setCard(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div><span className="sheet-term">{card.term}</span><span className="sheet-pin">{card.pinyin}</span></div>
            <div className="sheet-mean">{card.meaningEn}</div>
            {card.usageNote && <div className="sheet-note">{card.usageNote}</div>}
            <div className="sheet-example">{card.example}<small>{card.exampleEn}</small></div>
            <button className="btn green block" onClick={() => setCard(null)}>知道了</button>
          </div>
        </div>
      )}
    </div>
  )
}
