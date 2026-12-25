import type { LearnerState } from '../types'
import { SERIES } from '../content'
import { dueToday } from '../state/learner'
import { daysBetween, liveStreak, localDayAfter } from '../state/day.mjs'
import { useProgress } from '../progress/useProgress'
import { medals } from '../progress/medals.mjs'
import type { MedalState } from '../progress/medals.mjs'
import type { Dashboard } from '../progress/model.mjs'
import { avatarOf, CharacterAvatar, CharacterBust, Scene } from '../components/CharacterAvatar'
import { Medal } from '../components/Medal'
import { ArrowIcon, CheckIcon, FlameIcon, PenIcon, SettingsIcon, StatBolt, StatBook, StatEpisode, StatSpeech } from '../components/Icons'

interface Props {
  learner: LearnerState
  today: string
  signedOut: boolean // website, no account on this device yet
  onAvatar(): void
  onSettings(): void
  onSignUp(): void
  onReview(): void
  onWatch(): void
  onProgress(): void
  onLevelUp(): void
}

export function Profile({ learner, today, signedOut, onAvatar, onSettings, onSignUp, onReview, onWatch, onProgress, onLevelUp }: Props) {
  const data = useProgress(learner, today)
  const earned = medals(learner)
  const avatar = avatarOf(learner)
  const cards = Object.values(learner.expressions)
  const expressions = Object.keys(learner.expressions).filter((id) => id.startsWith('expr:')).length

  return (
    <div className="screen me">
      <Scene seriesId={showOf(avatar.id)} still cast={[]} className="me-hero">
        <CharacterBust id={avatar.id} name="" mood={avatar.mood} still />
        <button className="scene-btn" aria-label="设置" onClick={onSettings}><SettingsIcon /></button>
        <div className="me-name">
          <h1>Clarine</h1>
          <p>{started(learner, today)}</p>
          <button onClick={onAvatar}><PenIcon />换头像</button>
        </div>
      </Scene>

      <div className="page">
        <Week learner={learner} today={today} medal={earned.find((m) => m.id === 'streak')!} />

        <section className="me-stats" aria-label="学习数据">
          <Stat icon={<StatEpisode />} n={learner.episodesDone.length} unit="期" label="听完的剧集" />
          <Stat icon={<StatBook />} n={expressions} unit="个" label="学过的表达" />
          <Stat icon={<StatSpeech />} n={cards.reduce((n, c) => n + c.usedInSpeech, 0)} unit="次" label="说出口" />
          <Stat icon={<StatBolt />} n={learner.xp?.total ?? 0} unit="XP" label="总经验" />
        </section>

        <Nudge due={dueToday(learner).length} started={cards.length > 0} onReview={onReview} onWatch={onWatch} />
        {signedOut && (
          <button className="row-link" onClick={onSignUp}>
            <span className="goal-text"><b>建个账号</b><span>手机和电脑接着学，进度不会丢</span></span>
            <ArrowIcon size={16} color="currentColor" />
          </button>
        )}
        <Road data={data} avatar={avatar} onProgress={onProgress} onLevelUp={onLevelUp} />

        <section aria-label="勋章">
          <div className="me-head"><h2>勋章</h2><span>拿到 {earned.filter((m) => m.tier).length} 枚</span></div>
          <ul className="medals">{earned.map((m) => <Medal key={m.id} medal={m} />)}</ul>
        </section>
      </div>
    </div>
  )
}

const showOf = (id: string) => SERIES.find((s) => s.cast.some((c) => c.id === id))?.id ?? SERIES[0].id

/** "12月24日开始吃瓜", from the oldest thing learned on any device. */
function started(learner: LearnerState, today: string) {
  const first = Object.values(learner.expressions).map((c) => c.firstSeen).sort()[0]
  if (!first) return '刚来，先听一期'
  const day = new Date(first)
  const year = String(day.getFullYear()) === today.slice(0, 4) ? '' : `${day.getFullYear()}年`
  return `${year}${day.getMonth() + 1}月${day.getDate()}日开始吃瓜`
}

function Stat({ icon, n, unit, label }: { icon: JSX.Element; n: number; unit: string; label: string }) {
  return <div>{icon}<p><b>{n}<small>{unit}</small></b><span>{label}</span></p></div>
}

function Week({ learner, today, medal }: { learner: LearnerState; today: string; medal: MedalState }) {
  const { lastDay } = learner.streak
  const days = liveStreak(learner.streak)
  const weekday = (new Date(`${today}T00:00:00`).getDay() + 6) % 7 // Monday first
  const left = medal.target === null ? 0 : medal.target - days
  const prize = medal.tier ? `“${medal.title}”就能升级` : `就能拿到“${medal.title}”`
  const note = !days ? (lastDay ? '今天学一点，重新开始' : '今天学一点，就算第一天')
    : lastDay !== today ? '今天还没学，别断了'
    : !left ? '坚持得真好'
    : left === 1 ? `明天再来，${prize}` : `再坚持 ${left} 天，${prize}`
  return (
    <section className="week" aria-label="这一周">
      <div className="week-head"><FlameIcon size={44} /><div><b>连续 {days} 天</b><span>{note}</span></div></div>
      <ol>
        {[...'一二三四五六日'].map((name, i) => {
          const day = localDayAfter(i - weekday, new Date(`${today}T00:00:00`))
          const ago = lastDay ? daysBetween(day, lastDay) : -1
          const done = (learner.xp?.byDay[day] ?? 0) > 0 || (ago >= 0 && ago < learner.streak.current)
          return (
            <li key={name} className={`${done ? 'done' : ''}${i === weekday ? ' today' : ''}`} aria-label={`周${name}${done ? '，学过' : ''}`}>
              <i>{done && <CheckIcon size={17} />}</i>{name}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function Nudge({ due, started, onReview, onWatch }: { due: number; started: boolean; onReview(): void; onWatch(): void }) {
  const [title, note] = due ? [`${due} 个词和表达等你复习`, '再不看，就要忘光了。']
    : started ? ['今天都复习完了', '去看看又出了什么瓜。'] : ['先听一期', '听完就有表达可以练了。']
  return (
    <section className="me-nudge" aria-label="复习">
      <CharacterBust id="xiaozhou" name="" still mood={due ? 'shocked' : 'laughing'} />
      <div><b>{title}</b><span>{note}</span>
        <button className="btn main" onClick={due ? onReview : onWatch}>{due ? '去复习' : '去追剧'}</button></div>
    </section>
  )
}

function Road({ data, avatar, onProgress, onLevelUp }: { data: Dashboard; avatar: ReturnType<typeof avatarOf>; onProgress(): void; onLevelUp(): void }) {
  const { next } = data.pathTo7
  const goals = data.nextLevel
  const share = goals.length ? goals.reduce((n, g) => n + Math.min(1, g.value / g.target), 0) / goals.length : 0
  const comfort = data.signals.find((s) => s.key === 'B')
  return (
    <section aria-label="到 HSK 7 的路">
      <div className="me-head">
        <h2>{next ? `离 HSK 7 还有${data.level === 6 ? '一' : '两'}级` : '你到 HSK 7 了'}</h2>
        <button onClick={onProgress}>详细进度<ArrowIcon size={15} color="currentColor" /></button>
      </div>
      <div className="road">
        <div className="road-line"><span style={{ width: `${((data.level - 5 + share) / 2) * 100}%` }} /></div>
        {[5, 6, 7].map((level) => (
          <div key={level} className={level < data.level ? 'past' : ''}>
            {level === data.level ? <CharacterAvatar id={avatar.id} name="" mood={avatar.mood} size={70} />
              : <i>{level < data.level ? <CheckIcon size={20} /> : level}</i>}
            <b>HSK {level}</b>
            <span>{level === data.level ? '你在这里' : level < data.level ? '学完了' : level === next ? '下一站' : '目标'}</span>
          </div>
        ))}
      </div>
      {next && (data.readiness.ready ? (
        <button className="btn main block" onClick={onLevelUp}>升到 HSK {next}</button>
      ) : <>
        <h3>到 HSK {next} 还差这些</h3>
        <ul className="road-goals">
          {goals.map((g) => (
            <li key={g.key}>
              <p>{g.label}<span>{Math.min(g.value, g.target)} / {g.target}</span></p>
              <div className="progress" aria-hidden="true"><span style={{ width: `${Math.min(1, g.value / g.target) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
        {share === 1 && comfort && !comfort.passed && <p className="screen-sub road-note">就差一样：听完一期，选一下听懂了多少。</p>}
      </>)}
    </section>
  )
}
