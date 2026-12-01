import { useMemo, useState } from 'react'
import { EpisodeV2, Expression } from '../types'
import { usePlayer } from '../tts/usePlayer'

const TONE_LABELS: Record<string, string> = {
  hook: '🎬 开场', setup: '📖 铺垫', curious: '🤔 好奇', confiding: '🤫 悄悄话',
  surprised: '😲 惊讶', twist: '🌀 转折', thoughtful: '💭 琢磨', invite: '💬 等你接话',
  teasing: '😏 调侃', annoyed: '😒 无语', deadpan: '😐 平淡', excited: '🤩 兴奋',
}

const AVATAR_COLORS = ['#f471b5', '#5ba8f5', '#7ad392', '#e0b04f']

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

interface Props {
  episode: EpisodeV2
  onBack(): void
  onFinished(ep: EpisodeV2, targetIds: string[]): void
}

export function Player({ episode, onBack, onFinished }: Props) {
  const { state, playAll, playLine, stop, pause, resume, setRate } = usePlayer(episode)
  // pinyin / English rows are HIDDEN by default (brief: toggles hidden by default)
  const [showPinyin, setShowPinyin] = useState(false)
  const [showEn, setShowEn] = useState(false)
  const [card, setCard] = useState<Expression | null>(null)
  const [finishing, setFinishing] = useState(false)

  const avatar = useMemo(() => {
    const m: Record<string, string> = {}
    episode.cast.forEach((c, i) => { m[c.id] = AVATAR_COLORS[i % AVATAR_COLORS.length] })
    return m
  }, [episode.cast])

  const castName = (id: string) => episode.cast.find((c) => c.id === id)?.name ?? id
  const exprById = useMemo(() => {
    const m: Record<string, Expression> = {}
    episode.targets.forEach((t) => { m[t.id] = t })
    return m
  }, [episode.targets])

  // Highlight target terms inside the sentence (dotted underline, tap = card).
  const renderZh = (text: string, targetIds?: string[]) => {
    const terms = (targetIds ?? [])
      .map((id) => exprById[id])
      .filter((t, i, arr): t is Expression => Boolean(t) && text.includes(t.term) && arr.findIndex((x) => x.id === t.id) === i)
      .sort((a, b) => b.term.length - a.term.length)
    if (!terms.length) return text
    const re = new RegExp(`(${terms.map((t) => escapeRe(t.term)).join('|')})`, 'g')
    return text.split(re).map((part, i) => {
      const hit = terms.find((t) => t.term === part)
      return hit ? (
        <button
          key={i}
          className="term-hit"
          title="点开表达卡片"
          onClick={(ev) => { ev.stopPropagation(); setCard(hit) }}
        >
          {part}
        </button>
      ) : (
        <span key={i}>{part}</span>
      )
    })
  }

  return (
    <div className="screen player">
      <div className="player-head">
        <button className="back" onClick={() => { stop(); onBack() }}>←</button>
        <div className="player-meta">
          <div className="player-title">{episode.title}</div>
          <div className="player-cast" title={state.voiceLabel}>
            {episode.cast.map((c) => (
              <span key={c.id} className="cast-chip">
                <span className="cast-dot" style={{ background: avatar[c.id] }} />{c.name} · {c.role}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="player-controls">
        <button className="play-btn" onClick={() => (state.playing && !state.paused ? pause() : state.paused ? resume() : playAll())}>
          {state.playing && !state.paused ? '⏸ 暂停' : state.paused ? '▶ 继续' : '▶ 开听'}
        </button>
        {state.playing && <button className="stop-btn" onClick={stop}>⏹</button>}
        <div className="rate-group" role="group" aria-label="语速">
          {[0.8, 1, 1.2].map((r) => (
            <button key={r} className={`rate${state.rate === r ? ' on' : ''}`} onClick={() => setRate(r)}>
              {r === 0.8 ? '慢' : r === 1 ? '正常' : '快'}
            </button>
          ))}
        </div>
      </div>
      <div className="toggle-row">
        <button className={`toggle${showPinyin ? ' on' : ''}`} onClick={() => setShowPinyin(!showPinyin)}>拼 音</button>
        <button className={`toggle${showEn ? ' on' : ''}`} onClick={() => setShowEn(!showEn)}>英 文</button>
        <span className="toggle-note">默认隐藏 · 点一下显示</span>
      </div>

      <div className="transcript">
        {episode.lines.map((line, i) => (
          <div key={i} className={`line${state.idx === i ? ' active' : ''}`} onClick={() => playLine(i)} title="点这句重听">
            <div className="line-head">
              <span className="line-avatar" style={{ background: avatar[line.speaker] }}>
                {castName(line.speaker).slice(0, 1)}
              </span>
              <span className="line-name">{castName(line.speaker)}</span>
              {line.tone && <span className="line-tone">{TONE_LABELS[line.tone] ?? line.tone}</span>}
            </div>
            <div className="line-zh">{renderZh(line.text, line.targets)}</div>
            {showPinyin && line.pinyin && <div className="line-pinyin">{line.pinyin}</div>}
            {showEn && <div className="line-en">{line.en}</div>}
          </div>
        ))}
      </div>

      {card && (
        <div className="gloss-pop" role="dialog" onClick={() => setCard(null)}>
          <div className="gloss-card expression-card">
            <div className="gloss-word">{card.term}</div>
            <div className="gloss-pinyin">{card.pinyin}</div>
            <div className="gloss-en">{card.meaningEn}</div>
            {card.meaningZh && <div className="gloss-zh">{card.meaningZh}</div>}
            {card.usageNote && <div className="gloss-note">{card.usageNote}</div>}
            <div className="gloss-example">
              <div>{card.example}</div>
              <div className="gloss-exampleEn">{card.exampleEn}</div>
            </div>
            <div className="gloss-hint">点空白处关闭</div>
          </div>
        </div>
      )}

      {finishing ? (
        <div className="finish-card">
          <div className="finish-title">听完这一期了 🍉</div>
          <div className="finish-sub">这期你解锁了 {episode.targets.length} 个表达：</div>
          <ul className="finish-list">
            {episode.targets.map((t) => (
              <li key={t.id}><b>{t.term}</b> <span className="pin">{t.pinyin}</span> — {t.meaningEn}</li>
            ))}
          </ul>
          <button className="primary" onClick={() => onFinished(episode, episode.targets.map((t) => t.id))}>
            收进表达本，去练嘴 →
          </button>
        </div>
      ) : (
        <button className="primary" onClick={() => { stop(); setFinishing(true) }}>
          听完了 → 解锁表达
        </button>
      )}
    </div>
  )
}
