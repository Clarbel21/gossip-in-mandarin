import { useState } from 'react'
import { EpisodeV2, LearnerState, SeriesBible } from '../types'
import { dailyGoal, dueToday, xpToday } from '../state/learner'
import { liveStreak } from '../state/day.mjs'
import { CharacterBust, Scene } from '../components/CharacterAvatar'
import type { Mood } from '../components/CharacterAvatar'
import { ArrowIcon, BoltIcon, CheckIcon, FlameIcon, PlayIcon } from '../components/Icons'

interface Props {
  series: SeriesBible[]
  episodes: EpisodeV2[]
  learner: LearnerState
  onOpen(ep: EpisodeV2): void
  onReview(): void
  onDrills(): void
  drillWords: { id: string }[]
}

// One line under the show's title on its poster.
const TAGLINE: Record<string, string> = {
  'dating-01': '三个朋友，一顿火锅，聊不完的奇葩相亲',
  'family-01': '表哥突然要结婚，全家都在打听新娘是谁',
  'fans-01': '每晚十一点，三个网友准时上线吃瓜',
  'flat-01': '三个人合租，天天都有新矛盾',
  'neighbors-01': '楼下一个快递驿站，全楼没有秘密',
  'office-01': '新总监一来，茶水间就没安静过',
  'set-01': '二十天拍一百集，戏外比戏里还精彩',
  'uni-01': '宿舍群一响，准有新瓜',
}
const POSTER_MOODS: Mood[] = ['neutral', 'smug', 'laughing']
const NEARBY = 5 // episodes listed before "全部"

export function Feed({ series, episodes, learner, onOpen, onReview, onDrills, drillWords }: Props) {
  // Open on the show you heard last, or the first one with something new.
  const lastHeard = episodes.find((e) => e.id === learner.episodesDone[learner.episodesDone.length - 1])
  const unheard = (id?: string) => episodes.find((e) => (!id || e.seriesId === id) && !learner.episodesDone.includes(e.id))
  const [showId, setShowId] = useState(((lastHeard && unheard(lastHeard.seriesId)) ?? unheard() ?? episodes[0])?.seriesId ?? series[0]?.id)
  const [all, setAll] = useState(false)
  const show = series.find((s) => s.id === showId)
  const shown = episodes.filter((e) => e.seriesId === showId)
  const doneInShow = shown.filter((e) => learner.episodesDone.includes(e.id)).length
  const current = shown.find((e) => !learner.episodesDone.includes(e.id))

  // The last one you heard, the current one, and what's coming.
  const at = current ? shown.indexOf(current) : 0
  const from = Math.max(0, Math.min(at - 1, shown.length - NEARBY))
  const listed = all ? shown : shown.slice(from, from + NEARBY)

  const due = dueToday(learner).length
  const drilled = drillWords.filter((w) => learner.expressions[w.id]).length
  const xp = xpToday(learner)
  const goal = dailyGoal(learner)

  const choose = (id: string) => {
    setShowId(id)
    setAll(false)
    document.querySelector('.app-main')?.scrollTo({ top: 0 })
  }

  return (
    <div className="screen feed">
      {show && (
        <Scene key={show.id} seriesId={show.id} still className="hero"
          cast={show.cast.map((c, i) => ({ id: c.id, name: c.name, mood: POSTER_MOODS[i] }))}>
          <div className="hero-pills">
            <span className="hero-pill"><FlameIcon size={16} />{liveStreak(learner.streak)} 天</span>
            <span className="hero-pill"><BoltIcon size={14} />{learner.xp?.total ?? 0} XP</span>
          </div>
          <div className="hero-text">
            <h1>{show.title}</h1>
            <p>{TAGLINE[show.id] ?? show.setting}</p>
          </div>
        </Scene>
      )}

      <div className="page">
        {current && (
          <button className="btn main block hero-go" onClick={() => onOpen(current)}>
            <PlayIcon size={15} />{doneInShow ? '继续' : '开始'}第 {current.episode} 期
          </button>
        )}

        <button className="goal" onClick={onReview}>
          <span className="goal-text">
            <b>{xp >= goal ? '今天的目标完成了' : '今天的目标'}</b>
            <span>{xp} / {goal} XP</span>
          </span>
          <span className="goal-due">{due ? `${due} 个要复习` : '复习'}<ArrowIcon size={15} color="currentColor" /></span>
          <span className="progress" aria-hidden="true"><span style={{ width: `${Math.min(100, (xp / goal) * 100)}%` }} /></span>
        </button>

        <section aria-label="剧集列表">
          {shown.length === 0 && <p className="empty">这部剧的新一期正在写。</p>}
          <ol className="eps">
            {listed.map((e) => {
              const done = learner.episodesDone.includes(e.id)
              const state = done ? 'done' : e === current ? 'current' : 'next'
              return (
                <li key={e.id}>
                  <button className={`ep ${state}`} aria-current={state === 'current' ? 'step' : undefined}
                    aria-label={`第${e.episode}期 ${e.title}${done ? '，听过' : ''}`} onClick={() => onOpen(e)}>
                    <span className="ep-n">{done ? <CheckIcon size={16} /> : e.episode}</span>
                    <b>{e.title}</b>
                    <small>{done ? '已听完' : `${e.targets.length} 个表达`}</small>
                  </button>
                </li>
              )
            })}
          </ol>
          {shown.length > NEARBY && (
            <button className="link-btn" onClick={() => setAll(!all)}>{all ? '收起' : `全部 ${shown.length} 期 · 听完 ${doneInShow} 期`}</button>
          )}
        </section>

        <h2 className="section-title">换一部看</h2>
        <div className="posters">
          {series.map((s) => (
            <button key={s.id} className={`poster${s.id === showId ? ' on' : ''}`} aria-pressed={s.id === showId} onClick={() => choose(s.id)}>
              <Scene seriesId={s.id} still cast={[]}>
                {s.cast[0] && <CharacterBust id={s.cast[0].id} name="" still mood={s.id === showId ? 'laughing' : 'neutral'} className="solo" />}
              </Scene>
              <b>{s.title}</b>
            </button>
          ))}
        </div>

        {drillWords.length > 0 && (
          <button className="row-link" onClick={onDrills}>
            <span className="row-badge" aria-hidden="true">词</span>
            <span className="goal-text">
              <b>HSK 词汇练习</b>
              <span>{drilled >= drillWords.length ? '全部学完，去复盘巩固' : `故事里没出现的词，已学 ${drilled} / ${drillWords.length}`}</span>
            </span>
            <ArrowIcon size={16} color="currentColor" />
          </button>
        )}
      </div>
    </div>
  )
}
