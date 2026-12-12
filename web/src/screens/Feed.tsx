import { useEffect, useRef, useState } from 'react'
import { EpisodeV2, LearnerState, SeriesBible } from '../types'
import { dailyGoal, dueToday, xpToday } from '../state/learner'
import { CharacterAvatar } from '../components/CharacterAvatar'
import { BoltIcon, CheckIcon, FlameIcon, GemIcon, LockIcon, PlayIcon, StarIcon } from '../components/Icons'

interface Props {
  series: SeriesBible[]
  episodes: EpisodeV2[]
  learner: LearnerState
  onOpen(ep: EpisodeV2): void
  onReview(): void
  onDrills(): void
  drillWords: { id: string }[]
}

// Show colours (docs/design/README.md). Neighbours in the alphabetical show row never share a colour.
type ShowColor = 'coral' | 'sky' | 'green' | 'yellow' | 'orange' | 'grape'
const SHOW_COLOR: Record<string, ShowColor> = {
  'dating-01': 'grape', 'family-01': 'orange', 'fans-01': 'coral', 'flat-01': 'green',
  'neighbors-01': 'yellow', 'office-01': 'coral', 'set-01': 'green', 'uni-01': 'sky',
}
// Horizontal offsets that make the episode list wind like a path.
const ZIGZAG = [0, 46, 70, 46, 0, -46, -70, -46]

function greeting(): string {
  const h = new Date().getHours()
  return h < 11 ? '早上好' : h < 18 ? '下午好' : '晚上好'
}

export function Feed({ series, episodes, learner, onOpen, onReview, onDrills, drillWords }: Props) {
  const continueEp = episodes.find((e) => !learner.episodesDone.includes(e.id)) ?? episodes[0]
  const [showId, setShowId] = useState(continueEp?.seriesId ?? series[0]?.id)
  const due = dueToday(learner).length
  const bankSize = Object.keys(learner.expressions).filter((id) => !id.startsWith('hsk:')).length
  const drilled = drillWords.filter((w) => learner.expressions[w.id]).length
  const shown = episodes.filter((e) => e.seriesId === showId)
  const doneInShow = shown.filter((e) => learner.episodesDone.includes(e.id)).length
  const current = shown.find((e) => !learner.episodesDone.includes(e.id))
  const showTitle = series.find((x) => x.id === showId)?.title ?? ''
  const [openId, setOpenId] = useState<string | null>(null)
  const currentRef = useRef<HTMLButtonElement | null>(null)
  // Land on the current stop, like a path app does.
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior })
    setOpenId(null)
  }, [showId])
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

      {drillWords.length > 0 && (
        <button className="drill-entry" onClick={onDrills}>
          <span className="drill-entry-badge zh" aria-hidden="true">词</span>
          <span className="goal-text">
            <b className="zh">HSK 词汇练习</b>
            <span>{drilled >= drillWords.length ? '全部学完 · 去复盘巩固' : `故事里没出现的词 · 已学 ${drilled} / ${drillWords.length}`}</span>
          </span>
          <span className="drill-entry-go" aria-hidden="true">›</span>
        </button>
      )}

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

      <section className={`unit ${color(showId)}`} aria-label="当前剧集">
        <div className="unit-text">
          <b className="zh">{showTitle}</b>
          <span>听完 {doneInShow} / {shown.length} 期</span>
        </div>
        {current && <button className="unit-go" onClick={() => onOpen(current)}><PlayIcon size={14} />{doneInShow ? '继续' : '开始'}</button>}
      </section>

      {shown.length === 0 && <p className="empty">这部剧的新一期正在写。</p>}
      <ol className="path" aria-label="剧集路线">
        {shown.map((e, i) => {
          const done = learner.episodesDone.includes(e.id)
          const isCurrent = e === current
          const locked = !done && !isCurrent
          const x = ZIGZAG[i % ZIGZAG.length]
          const side = x > 0 ? -1 : 1
          return (
            <li key={e.id} className="path-row" style={{ ['--x' as string]: `${x}px` }}>
              {i % 4 === 2 && e.cast[i % e.cast.length] && (
                <span className="path-friend" style={{ ['--side' as string]: side }} aria-hidden="true">
                  <CharacterAvatar id={e.cast[i % e.cast.length].id} name={e.cast[i % e.cast.length].name} size={64} mood={done ? 'smug' : 'neutral'} />
                </span>
              )}
              {isCurrent && <span className="path-bubble">{doneInShow ? '继续听' : '开始'}</span>}
              <button
                ref={isCurrent ? currentRef : undefined}
                className={`node ${color(showId)}${done ? ' done' : ''}${isCurrent ? ' current' : ''}${locked ? ' locked' : ''}`}
                aria-label={`第${e.episode}期 ${e.title}${done ? '，听过' : locked ? '，未解锁' : ''}`}
                aria-expanded={openId === e.id}
                onClick={() => setOpenId(openId === e.id ? null : e.id)}>
                {done ? <CheckIcon size={30} /> : locked ? <LockIcon /> : <StarIcon size={32} />}
              </button>
              {openId === e.id && (
                <div className={`node-pop ${locked ? 'locked' : color(showId)}`} role="dialog" aria-label={e.title}>
                  <b className="zh">第{e.episode}期 · {e.title}</b>
                  <span>{e.targets.length} 个新表达 · HSK {e.level}</span>
                  {locked
                    ? <>
                        <span className="node-pop-hint">先听完前面的剧集来解锁</span>
                        <button className="btn white block" onClick={() => onOpen(e)}>直接听这一期</button>
                      </>
                    : <button className="btn white block" onClick={() => onOpen(e)}>{done ? '再听一遍' : '开始 +XP'}</button>}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
