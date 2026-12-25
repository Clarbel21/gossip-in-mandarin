import { useEffect, useMemo, useRef, useState } from 'react'
import { EpisodeLine, EpisodeRating, EpisodeV2, Expression } from '../types'
import { usePlayer } from '../tts/usePlayer'
import { CharacterAvatar, Scene, characterColor } from '../components/CharacterAvatar'
import { CloseIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon } from '../components/Icons'
import { WordText } from '../words/WordText'
import { WordSheet } from '../words/WordSheet'
import type { TappedWord, WordActions } from '../words/WordSheet'
import { isSaved } from '../words/savedWords.mjs'
import { lineFaces, reaction } from '../lesson/faces.mjs'
import { buildGuess } from '../lesson/guess.mjs'
import { EPISODES } from '../content'

const MS_PER_CHAR = 230 // roughly how fast the voices speak, to change face along with the line
const RATINGS: [EpisodeRating, string][] = [['easy', '大部分'], ['ok', '一半左右'], ['hard', '很吃力']] // docs/levels.md §4
const RATES = [0.8, 1, 1.2]

interface Props {
  episode: EpisodeV2
  wordActions: WordActions
  onBack(): void
  onFinished(ep: EpisodeV2, targetIds: string[]): void
  rating?: EpisodeRating
  onRate(rating: EpisodeRating): void
}

export function Player({ episode, wordActions, onBack, onFinished, rating, onRate }: Props) {
  const { state, playLine, stop, pause, resume, setRate } = usePlayer(episode)
  const [cursor, setCursor] = useState(0)
  const [pinyin, setPinyin] = useState(false)
  const [english, setEnglish] = useState(false)
  const [transcript, setTranscript] = useState(false)
  const [card, setCard] = useState<Expression | null>(null)
  const [word, setWord] = useState<TappedWord | null>(null)
  const replay = useRef(false) // the line was playing when a word was tapped
  const [finishing, setFinishing] = useState(false)

  // One stop per episode: guess what comes next before you hear it.
  const guess = useMemo(() => buildGuess(episode, EPISODES), [episode])
  const [guessed, setGuessed] = useState(false)
  const [pick, setPick] = useState<number | null>(null)
  const asking = !!guess && !guessed && cursor === guess.at

  useEffect(() => {
    if (state.idx < 0) return
    setCursor(state.idx)
    if (guess && !guessed && state.idx === guess.at) stop()
  }, [state.idx, guess, guessed, stop])

  const lines = episode.lines
  const line = lines[cursor]

  // A long line changes face from sentence to sentence while it plays.
  const pose = useMemo(() => (line ? lineFaces(line, cursor) : []), [line, cursor])
  const [part, setPart] = useState(0)
  const running = state.playing && !state.paused && state.idx === cursor
  useEffect(() => { setPart(0) }, [cursor])
  useEffect(() => {
    if (!running || part >= pose.length - 1) return
    const t = setTimeout(() => setPart(part + 1), (pose[part].chars * MS_PER_CHAR) / state.rate)
    return () => clearTimeout(t)
  }, [running, part, pose, state.rate])
  const castName = (id: string) => episode.cast.find((c) => c.id === id)?.name ?? id
  const exprById = useMemo(() => Object.fromEntries(episode.targets.map((t) => [t.id, t])) as Record<string, Expression>, [episode.targets])
  const lineExpr = (line?.targets ?? []).map((id) => exprById[id]).find(Boolean)
  const lineTargets = useMemo(() => new Map(lines.map((l) => [l, [...new Set(l.targets ?? [])].map((id) => exprById[id]).filter(Boolean)])), [lines, exprById])
  const atEnd = cursor >= lines.length - 1 && !state.playing

  // Looking up a word stops the story; closing the sheet replays the line it interrupted.
  const openWord = (term: string, example: string, exampleEn: string) => {
    if (state.playing && !state.paused) { replay.current = true; stop() }
    setCard(null)
    setWord({ term, example, exampleEn })
  }
  const closeWord = () => {
    setWord(null)
    if (replay.current) { replay.current = false; playLine(cursor) }
  }

  const go = (i: number) => {
    const next = Math.max(0, Math.min(lines.length - 1, i))
    setCursor(next)
    if (guess && !guessed && next === guess.at) stop()
    else playLine(next)
  }
  const hearIt = () => { setGuessed(true); playLine(cursor) }
  const togglePlay = () => {
    if (state.playing && !state.paused) pause()
    else if (state.paused) resume()
    else playLine(cursor)
  }
  const cycleRate = () => setRate(RATES[(RATES.indexOf(state.rate) + 1) % RATES.length])

  const names = useMemo(() => episode.cast.map((c) => c.name), [episode.cast])
  const saved = (term: string) => isSaved(wordActions.learner, term)
  const renderZh = (l: EpisodeLine) => (
    <WordText text={l.text} targets={lineTargets.get(l)} names={names} saved={saved}
      onTarget={setCard} onWord={(t) => openWord(t, l.text, l.en)} />
  )

  const sheets = (
    <>
      {card && (
        <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label={card.term} onClick={() => setCard(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div><span className="sheet-term">{card.term}</span><span className="sheet-pin">{card.pinyin}</span></div>
            <div className="sheet-mean">{card.meaningEn}</div>
            {card.usageNote && <div className="sheet-note">{card.usageNote}</div>}
            <div className="sheet-example"><WordText text={card.example} names={names} saved={saved} onWord={(t) => openWord(t, card.example, card.exampleEn)} /><small>{card.exampleEn}</small></div>
            <button className="btn main block" onClick={() => setCard(null)}>知道了</button>
          </div>
        </div>
      )}
      {word && <WordSheet key={word.term} word={word} actions={wordActions} onClose={closeWord} />}
    </>
  )

  if (finishing) {
    return (
      <div className="screen player">
        <Scene seriesId={episode.seriesId} cast={episode.cast.map((c) => ({ id: c.id, name: c.name, mood: 'laughing' }))} />
        <div className="page finish">
          <h2>这一期听完了</h2>
          <p className="screen-sub">学到 {episode.targets.length} 个新表达</p>
          <div className="finish-chips">
            {episode.targets.map((t) => <button key={t.id} className="chip" onClick={() => setCard(t)}>{t.term}</button>)}
          </div>
          <div className="rate" role="group" aria-label="听懂了多少？">
            <b>听懂了多少？</b>
            {RATINGS.map(([value, label]) => <button key={value} aria-pressed={rating === value} onClick={() => onRate(value)}>{label}</button>)}
          </div>
          <button className="btn main block" onClick={() => onFinished(episode, episode.targets.map((t) => t.id))}>开始练习</button>
          <button className="link-btn" onClick={() => setFinishing(false)}>再听一遍</button>
        </div>
        {sheets}
      </div>
    )
  }

  // Nobody's mouth moves: pictures that follow what is being said, and how the others take it.
  const mood = pose[Math.min(part, pose.length - 1)]?.mood ?? 'neutral'
  const seats = episode.cast.filter((c) => c.id !== line?.speaker).map((c) => c.id)
  const cast = episode.cast.map((c) => {
    const speaks = line?.speaker === c.id
    const face = asking
      ? pick === null ? (speaks ? 'smug' : 'neutral') : pick === guess.answer ? 'laughing' : 'shocked'
      : speaks ? mood : reaction(mood, seats.indexOf(c.id) + cursor)
    return { id: c.id, name: c.name, mood: face }
  })
  return (
    <div className="screen player">
      <Scene seriesId={episode.seriesId} cast={cast} speaker={line?.speaker}>
        <div className="player-top on-scene">
          <button className="close-btn" aria-label="返回" onClick={() => { stop(); onBack() }}><CloseIcon color="#FFFFFF" /></button>
          <div className="progress" role="progressbar" aria-valuemin={1} aria-valuemax={lines.length} aria-valuenow={cursor + 1} aria-label="进度">
            <span style={{ width: `${((cursor + 1) / lines.length) * 100}%` }} />
          </div>
          <span className="player-count">{cursor + 1}/{lines.length}</span>
        </div>
      </Scene>

      {asking ? (
        <div className="page guess">
          <h2>你猜{castName(guess.speaker)}接下来会说什么？</h2>
          <div className="choices zh">
            {guess.options.map((o, i) => (
              <button key={o} disabled={pick !== null} onClick={() => setPick(i)}
                className={`choice${pick === null ? '' : i === guess.answer ? ' right' : i === pick ? ' wrong' : ' dim'}`}>
                <span className="choice-t">{o}</span>
              </button>
            ))}
          </div>
          {pick !== null && <p className="guess-result" role="status">{pick === guess.answer ? '猜对了！' : '没猜到吧？'}</p>}
          <div className="lesson-spacer" />
          {pick === null
            ? <button className="link-btn" onClick={hearIt}>不猜了，直接听</button>
            : <button className="btn main block" onClick={hearIt}><PlayIcon size={15} />接着听</button>}
        </div>
      ) : (
        <div className="page">
          {line && (
            <div className="speech">
              <b className="speech-name" style={{ color: characterColor(line.speaker) }}>{castName(line.speaker)}</b>
              <div className="speech-zh">{renderZh(line)}</div>
              {pinyin && line.pinyin && <div className="speech-pinyin">{line.pinyin}</div>}
              {english && <div className="speech-en">{line.en}</div>}
              <div className="speech-tools">
                <button onClick={() => go(cursor)}>重听</button>
                {line.pinyin && <button aria-pressed={pinyin} onClick={() => setPinyin(!pinyin)}>拼音</button>}
                <button aria-pressed={english} onClick={() => setEnglish(!english)}>翻译</button>
                <button aria-pressed={transcript} onClick={() => setTranscript(!transcript)}>全文</button>
              </div>
            </div>
          )}
          {!wordActions.learner.savedWords && <p className="word-tip">不认识哪个词就点哪个，能查意思，还能做成闪卡。</p>}

          {lineExpr && (
            <button className="expr-strip" onClick={() => setCard(lineExpr)}>
              <span><b>{lineExpr.term}</b><span className="pin">{lineExpr.pinyin}</span></span>
              <span className="mean">{lineExpr.meaningEn}</span>
            </button>
          )}

          {transcript && (
            <div className="transcript">
              {(guess && !guessed ? lines.slice(0, guess.at) : lines).map((l, i) => (
                <div key={i} className={`t-line${i === cursor ? ' on' : ''}`} onClick={() => go(i)}>
                  <button className="t-play" aria-label={`播放第 ${i + 1} 句`} onClick={(e) => { e.stopPropagation(); go(i) }}>
                    <CharacterAvatar id={l.speaker} name={castName(l.speaker)} size={34} />
                  </button>
                  <span className="t-text">{renderZh(l)}</span>
                </div>
              ))}
              {guess && !guessed && <button className="link-btn" onClick={() => setGuessed(true)}>后面有个小竞猜，先不剧透。直接看全文</button>}
            </div>
          )}

          <div className="lesson-spacer" />
          <div className="dock">
            <div className="controls">
              <button className="icon-btn" aria-label="语速" onClick={cycleRate}>{state.rate}×</button>
              <button className="icon-btn" aria-label="上一句" onClick={() => go(cursor - 1)} disabled={cursor === 0}><PrevIcon /></button>
              <button className="play-big" aria-label={state.playing && !state.paused ? '暂停' : '播放'} onClick={togglePlay}>
                {state.playing && !state.paused ? <PauseIcon size={26} /> : <PlayIcon size={26} />}
              </button>
              <button className="icon-btn" aria-label="下一句" onClick={() => go(cursor + 1)} disabled={cursor >= lines.length - 1}><NextIcon /></button>
              <button className="icon-btn" aria-label="跳到结尾，解锁表达" onClick={() => { stop(); setFinishing(true) }}>跳过</button>
            </div>
            {atEnd && <button className="btn main block" onClick={() => { stop(); setFinishing(true) }}>听完了，看新表达</button>}
          </div>
        </div>
      )}
      {sheets}
    </div>
  )
}
