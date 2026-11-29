import { EpisodeV2, LearnerState, SeriesBible } from '../types'

interface Props {
  series: SeriesBible[]
  episodes: EpisodeV2[]
  learner: LearnerState
  onOpen(ep: EpisodeV2): void
}

export function Feed({ series, episodes, learner, onOpen }: Props) {
  // "Continue": the first unfinished episode in series/episode order.
  const continueEp = episodes.find((e) => !learner.episodesDone.includes(e.id)) ?? episodes[0]
  const continueSeries = continueEp && seriesById(series, continueEp.seriesId)

  return (
    <div className="screen">
      <h1 className="feed-title">吃瓜学中文 🍉</h1>
      <p className="feed-sub">听八卦，学中文 — HSK {learner.level} 口语升级中</p>

      {continueEp && (
        <button className="continue-card" onClick={() => onOpen(continueEp)}>
          <span className="continue-label">{learner.episodesDone.length ? '继续听' : '开始听'} · {continueSeries?.title}</span>
          <span className="continue-title">第{continueEp.episode}期 {continueEp.title}</span>
          <span className="continue-teaser">{continueEp.teaser}</span>
          <span className="continue-cta">▶ 两下就开听</span>
        </button>
      )}

      {series.map((s) => (
        <section key={s.id} className="series">
          <h2 className="series-title">{s.title}</h2>
          <p className="series-premise">{s.premise}</p>
          {episodes.filter((e) => e.seriesId === s.id).map((e) => {
            const done = learner.episodesDone.includes(e.id)
            return (
              <button key={e.id} className={`ep-card${done ? ' done' : ''}`} onClick={() => onOpen(e)}>
                <div className="ep-head">
                  <span className="ep-num">第{e.episode}期</span>
                  <span className="ep-level">HSK {e.level}</span>
                  {done && <span className="ep-done">✓ 听过</span>}
                </div>
                <div className="ep-title">{e.title}</div>
                <div className="ep-teaser">{e.teaser}</div>
                <div className="ep-foot">
                  <span className="ep-cast">{e.cast.map((c) => c.name).join(' · ')}</span>
                  <span className="ep-targets">{e.targets.length} 个新表达</span>
                </div>
              </button>
            )
          })}
        </section>
      ))}
    </div>
  )
}

function seriesById(series: SeriesBible[], id: string) {
  return series.find((s) => s.id === id)
}
