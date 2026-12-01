import type { LearnerState } from '../types'
import { pathToHsk7 } from '../progress/model.mjs'
import { useProgress } from '../progress/useProgress'

export function Progress({ learner }: { learner: LearnerState }) {
  const { byLevel, spoken, uses, streak, report } = useProgress(learner)
  const { completed, met } = pathToHsk7(report)
  const { counts, thresholds, readiness } = report

  return (
    <section aria-labelledby="learner-progress">
      <h2 id="learner-progress">学习进度</h2>
      <dl>
        <dt>连续学习天数</dt><dd>{streak} 天</dd>
        <dt>练习中用过的表达</dt><dd>{spoken} 个（共使用 {uses} 次）</dd>
      </dl>
      <h3>各级表达</h3>
      {byLevel.length === 0 ? <p>表达本还是空的。</p> : (
        <table aria-label="各级表达">
          <thead>
            <tr><th scope="col">级别</th><th scope="col">已收藏</th><th scope="col">已掌握</th><th scope="col">用过</th></tr>
          </thead>
          <tbody>
            {byLevel.map(({ level, saved, solid, spoken }) => (
              <tr key={level ?? 'unknown'}>
                <th scope="row">{level === null ? '未分级' : `HSK ${level}`}</th>
                <td>{saved}</td><td>{solid}</td><td>{spoken}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h3 id="hsk-path">迈向 HSK 7</h3>
      <progress aria-labelledby="hsk-path" max={8} value={completed} />
      {thresholds ? (
        <>
          <p>目前 HSK {report.level}。升至 HSK {report.level + 1} 的条件已满足 {met} / 4 项。</p>
          <ul>
            <li>听完本级剧集：{counts.episodes} / {thresholds.episodes}</li>
            <li>{counts.rated ? `最近 ${counts.rated} 次本级评分中，${counts.hard} 次很吃力（最多 ${thresholds.maxHard} 次）` : '还没有本级听力评分'}</li>
            <li>用过本级及以上表达：{counts.spoken} / {thresholds.spoken}</li>
            <li>本级及以上表达复习满 3 次：{counts.reviewed} / {thresholds.reviewed}，其中已掌握 {Math.floor(counts.solidShare * 100)}%（目标 {thresholds.solidShare * 100}%）</li>
          </ul>
          {readiness.A && readiness.B && readiness.C && readiness.D && <p>已满足下一级的练习条件。</p>}
        </>
      ) : <p>已达到 HSK 7。</p>}
    </section>
  )
}
