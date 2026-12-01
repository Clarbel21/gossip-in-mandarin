import type { LearnerState } from '../types'
import type { ProgressSuggestion } from '../progress/model.mjs'
import { useProgress } from '../progress/useProgress'

interface Props {
  learner: LearnerState
  today?: string
  onBack: () => void
}

const suggestionText = (suggestion: ProgressSuggestion | null) => {
  if (!suggestion) return null
  if (suggestion.kind === 'level-up') return `可以考虑试试 HSK ${suggestion.level}。`
  if (suggestion.kind === 'support') return '最近听得很吃力，可以打开拼音和英文提示。'
  return `最近听得很吃力，可以考虑回到 HSK ${suggestion.level}。`
}

/** Plain markup only. Claude owns the visual design (T3.3 follow-up). */
export function Progress({ learner, today, onBack }: Props) {
  const day = today ?? new Date().toISOString().slice(0, 10)
  const data = useProgress(learner, day)
  const suggestion = suggestionText(data.suggestion)

  return (
    <section className="progress-dashboard">
      <h1>学习进度</h1>
      <p>
        HSK {data.level} · {data.source === 'api' ? '服务器数据' : '本地数据'} · {data.day}
      </p>

      <h2>连续学习</h2>
      <p>{data.streak.current} 天（最近一次：{data.streak.lastDay || '—'}）</p>

      <h2>各级表达掌握情况</h2>
      <table>
        <thead>
          <tr>
            <th>等级</th>
            <th>已学</th>
            <th>能说出口</th>
            <th>已稳固</th>
            <th>课程库</th>
          </tr>
        </thead>
        <tbody>
          {data.byLevel.map((row) => (
            <tr key={row.level}>
              <td>HSK {row.level}</td>
              <td>{row.known}</td>
              <td>{row.spoken}</td>
              <td>{row.solid}</td>
              <td>{row.available}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>听过的剧集和说过的表达</h2>
      <p>
        共听完 {data.episodes.total} 期，其中 HSK {data.level} 的 {data.episodes.atLevel.length} 期。
        表达本里有 {data.speechUse.total} 个，说过 {data.speechUse.used} 个，还没说过 {data.speechUse.never} 个。
        今天待复习 {data.due} 个。
      </p>
      <ul>
        {data.speechUse.recent.map((entry) => (
          <li key={entry.id}>
            {entry.term}（{entry.id}，HSK {entry.level ?? '—'}）：说过 {entry.uses} 次
          </li>
        ))}
      </ul>

      <h2>到 HSK 7 的路</h2>
      <progress value={data.pathTo7.percent} max={100} aria-label="到 HSK 7 的进度" />
      <p>{data.pathTo7.percent}% · 现在 HSK {data.level}</p>
      <ul>
        {data.pathTo7.steps.map((step) => (
          <li key={step.level}>
            HSK {step.level}：{step.signals}/{step.target} 个信号
          </li>
        ))}
      </ul>

      <h2>升级信号</h2>
      <ul>
        {data.signals.map((signal) => (
          <li key={signal.key}>
            {signal.key} · {signal.label}：{signal.passed ? '达标' : '继续练'} · {signal.detail}
          </li>
        ))}
      </ul>
      {suggestion && <p role="status">{suggestion}</p>}

      <button type="button" onClick={onBack}>返回</button>
    </section>
  )
}
