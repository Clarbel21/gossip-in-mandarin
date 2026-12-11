import { useState } from 'react'
import { EpisodeV2, LearnerState, SeriesBible } from '../types'
import { dailyGoal, dueToday, xpToday } from '../state/learner'
import { CharacterAvatar } from '../components/CharacterAvatar'
import { BoltIcon, CheckIcon, FlameIcon, GemIcon, PlayIcon } from '../components/Icons'

interface Props {
  series: SeriesBible[]
  episodes: EpisodeV2[]
  learner: LearnerState
  onOpen(ep: EpisodeV2): void
  onReview(): void
}

// Show colours (docs/design/README.md): office coral, dorm sky, flat-share green.
const SHOW_COLOR: Record<string, 'coral' | 'sky' | 'green'> = { 'office-01': 'coral', 'uni-01': 'sky', 'flat-01': 'green' }
const SCENE_BG: Record<string, string> = { coral: '#FFE0E0', sky: '#D6EEFD', green: '#C9EFD8' }

function greeting(): string {
  const h = new Date().getHours()
  return h < 11 ? '早上好' : h < 18 ? '下午好' : '晚上好'
}

export function Feed({ series, episodes, learner, onOpen, onReview }: Props) {
  const continueEp = episodes.find((e) => !learner.episodesDone.includes(e.id)) ?? episodes[0]
  const [showId, setShowId] = useState(continueEp?.seriesId ?? series[0]?.id)
  const continueShow = continueEp && series.find((s) => s.id === continueEp.seriesId)
  const due = dueToday(learner).length
  const bankSize = Object.keys(learner.expressions).length
  const shown = episodes.filter((e) => e.seriesId === showId)
  const xp = xpToday(learner)
  const goal = dailyGoal(learner)
  const goalShare = Math.min(1, xp / goal)

  const color = (id?: string) => SHOW_COLOR[id ?? ''] ?? 'sky'

  return (
    <div className="screen">
      <div className="feed-top">
        <h1 className="feed-hello zh">{greeting()}，Clarine！</h1>
        <div className="feed-pills">
          <span className="pill flame" title="连续天数"><FlameIcon size={18} />{learner.streak.current}</span>
          <span className="pill gem" title="表达本"><GemIcon />{bankSize}</span>
          <span className="pill bolt" title="总经验"><BoltIcon />{learner.xp?.total ?? 0}</span>
        </div>
      </div>

      {continueEp && (
        <section className="hero" aria-label="继续听">
          <div className="hero-scene" style={{ background: SCENE_BG[color(continueEp.seriesId)] }}>
            <span className="hero-tag">{continueShow?.title} · 第{continueEp.episode}期</span>
            {continueEp.cast.map((c, i) => (
              <CharacterAvatar key={c.id} id={c.id} name={c.name} size={i === 0 ? 96 : 76} mood={i === 0 ? 'annoyed' : i === 1 ? 'smug' : 'shocked'} />
            ))}
          </div>
          <h2 className="hero-title">{continueEp.title}</h2>
          <div className="progress" aria-hidden="true">
            <span style={{ width: `${Math.round((learner.episodesDone.length / Math.max(episodes.length, 1)) * 100)}%` }} />
          </div>
          <button className="btn green block" onClick={() => onOpen(continueEp)}>
            <PlayIcon size={15} />{learner.episodesDone.length ? '继续听' : '开始听'}
          </button>
        </section>
      )}

      <button className="goal" onClick={onReview}>
        <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
          <circle cx="23" cy="23" r="19" fill="none" stroke="#FFE7A3" strokeWidth="7" />
          {xp > 0 && <circle cx="23" cy="23" r="19" fill="none" stroke={goalShare >= 1 ? '#3DBE6B' : '#FFC93C'} strokeWidth="7" strokeLinecap="round"
            strokeDasharray={`${goalShare * 119.4} 120`} transform="rotate(-90 23 23)" />}
        </svg>
        <span className="goal-text">
          <b>{goalShare >= 1 ? '今日目标完成！' : '今日目标'}</b>
          <span>{xp} / {goal} XP{due ? ` · ${due} 个表达待复习` : ''}</span>
        </span>
        <span className="goal-count">{due || ''}</span>
      </button>

      <h2 className="section-title">追剧</h2>
      <div className="show-row" role="tablist" aria-label="剧集">
        {series.map((s) => (
          <button key={s.id} role="tab" aria-selected={s.id === showId}
            className={`show-card ${color(s.id)}${s.id === showId ? ' on' : ''}`} onClick={() => setShowId(s.id)}>
            <CharacterAvatar id={s.cast[0]?.id ?? ''} name={s.cast[0]?.name} size={58} />
            <b>{s.title}</b>
            <small>{episodes.filter((e) => e.seriesId === s.id).length} 期</small>
          </button>
        ))}
      </div>

      <div className="ep-list">
        {shown.length === 0 && <p className="empty">这部剧的新一期正在写。</p>}
        {shown.map((e) => {
          const done = learner.episodesDone.includes(e.id)
          const lead = e.cast[0]
          return (
            <button key={e.id} className="ep-row" onClick={() => onOpen(e)}>
              <CharacterAvatar id={lead?.id ?? ''} name={lead?.name} size={46} />
              <span className="ep-main">
                <span className="ep-title">第{e.episode}期 · {e.title}</span>
                <span className="ep-meta" style={{ display: 'block' }}>{e.targets.length} 个新表达</span>
              </span>
              {done
                ? <span className="ep-check" aria-label="听过"><CheckIcon /></span>
                : <span className="ep-level">HSK {e.level}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
