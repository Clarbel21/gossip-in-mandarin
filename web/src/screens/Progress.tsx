import type { LearnerState } from '../types'
import type { ProgressSuggestion } from '../progress/model.mjs'
import { useProgress } from '../progress/useProgress'
import { hskCoverage } from '../progress/hskCoverage'
import { EPISODES } from '../content'

interface Props {
  learner: LearnerState
  today?: string
  onBack: () => void
}

const suggestionText = (suggestion: ProgressSuggestion | null) => {
  if (!suggestion) return null
  if (suggestion.kind === 'level-up') return `准备好了！可以试试 HSK ${suggestion.level} 的剧集。`
  if (suggestion.kind === 'support') return '最近听得有点吃力，可以打开拼音和英文提示。'
  return `最近听得有点吃力，可以先回到 HSK ${suggestion.level}。`
}

const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0)

function Bar({ value, total, tone }: { value: number; total: number; tone: 'green' | 'sky' | 'yellow' | 'coral' }) {
  return (
    <div className={`progress tone-${tone}`} role="img" aria-label={`${value} / ${total}`}>
      <span style={{ width: `${pct(value, total)}%` }} />
    </div>
  )
}

export function Progress({ learner, today, onBack }: Props) {
  const day = today ?? new Date().toISOString().slice(0, 10)
  const data = useProgress(learner, day)
  const suggestion = suggestionText(data.suggestion)
  const coverage = hskCoverage(EPISODES, learner.episodesDone)

  return (
    <div className="screen progress-screen">
      <div className="progress-head">
        <button type="button" className="icon-btn" onClick={onBack} aria-label="返回">‹</button>
        <h1 className="screen-title">学习进度</h1>
        <span className="pill gem">HSK {data.level}</span>
      </div>

      <div className="stat-grid">
        <div className="stat c2"><div className="stat-num">{data.streak.current}</div><div className="stat-label">连续天数</div></div>
        <div className="stat c1"><div className="stat-num">{data.episodes.total}</div><div className="stat-label">听完的期数</div></div>
        <div className="stat c5"><div className="stat-num">{data.speechUse.used}<small>/{data.speechUse.total}</small></div><div className="stat-label">说出口的表达</div></div>
        <div className="stat c3"><div className="stat-num">{data.due}</div><div className="stat-label">今天待复习</div></div>
      </div>

      {suggestion && <div className="goal suggestion" role="status"><b className="zh">{suggestion}</b></div>}

      <section className="prog-card">
        <h2 className="section-title">到 HSK 7 的路</h2>
        <Bar value={data.pathTo7.percent} total={100} tone="green" />
        <div className="path-steps">
          {data.pathTo7.steps.map((step) => (
            <div key={step.level} className={`path-step${step.level === data.level ? ' now' : ''}${step.signals >= step.target ? ' done' : ''}`}>
              <b>HSK {step.level}</b>
              <span>{step.signals}/{step.target}</span>
            </div>
          ))}
        </div>
        <ul className="signal-list">
          {data.signals.map((signal) => (
            <li key={signal.key} className={signal.passed ? 'ok' : ''}>
              <span className="signal-dot" aria-hidden="true">{signal.passed ? '✓' : ''}</span>
              <span><b className="zh">{signal.label}</b><small>{signal.detail}</small></span>
            </li>
          ))}
        </ul>
      </section>

      <section className="prog-card">
        <h2 className="section-title">HSK 5–6 覆盖</h2>
        <p className="screen-sub">你听过的剧集里出现过的官方词汇和语法点。</p>
        {coverage.map((row) => (
          <div key={row.level} className="cov-row">
            <div className="cov-label"><b>HSK {row.level} 词汇</b><span>{row.heard} / {row.words}</span></div>
            <Bar value={row.heard} total={row.words} tone={row.level === 5 ? 'sky' : 'yellow'} />
            <div className="cov-label"><b>HSK {row.level} 语法</b><span>{row.grammarHeard} / {row.grammar}</span></div>
            <Bar value={row.grammarHeard} total={row.grammar} tone="coral" />
          </div>
        ))}
        <p className="screen-sub">剧集库一共用到 HSK 5 词汇 {coverage[0].inLibrary} 个、HSK 6 词汇 {coverage[1].inLibrary} 个，新剧集会优先补上没出现过的。</p>
      </section>

      <section className="prog-card">
        <h2 className="section-title">各级表达</h2>
        {data.byLevel.map((row) => (
          <div key={row.level} className="cov-row">
            <div className="cov-label"><b>HSK {row.level}</b><span>学过 {row.known} · 说过 {row.spoken} · 稳固 {row.solid} / 共 {row.available}</span></div>
            <Bar value={row.spoken} total={row.available} tone="green" />
          </div>
        ))}
      </section>

      {data.speechUse.recent.length > 0 && (
        <section className="prog-card">
          <h2 className="section-title">最近说出口的</h2>
          <div className="chip-row">
            {data.speechUse.recent.map((entry) => (
              <span key={entry.id} className="chip">{entry.term}<small> ×{entry.uses}</small></span>
            ))}
          </div>
        </section>
      )}

      <p className="screen-sub">{data.source === 'api' ? '数据来自你的服务器' : '数据保存在这个浏览器里'} · {data.day}</p>
    </div>
  )
}
