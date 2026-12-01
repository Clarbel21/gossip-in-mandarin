import { useEffect, useMemo, useState } from 'react'
import { EpisodeV2 } from './types'
import { EPISODES, SERIES, EXPRESSION_INDEX } from './content'
import { addExpressions, completeEpisode, gradeExpression, loadState, markUsedInSpeech, saveState } from './state/learner'
import { Feed } from './screens/Feed'
import { Player } from './screens/Player'
import { Expressions } from './screens/Expressions'
import { Mission } from './screens/Mission'
import { Review } from './screens/Review'
import { Profile } from './screens/Profile'
import { Progress } from './screens/Progress'
import { ProgressSync } from './screens/ProgressSync'
import { useLearnerSync } from './state/learnerSync'
import { TabBook, TabFeed, TabMe, TabReview } from './components/Icons'

type Tab = 'feed' | 'player' | 'mission' | 'expr' | 'review' | 'profile' | 'progress'

export default function App() {
  const [tab, setTab] = useState<Tab>('feed')
  const [learner, setLearner] = useState(loadState)
  const progressSync = useLearnerSync(learner, setLearner)
  const [openEp, setOpenEp] = useState<EpisodeV2 | null>(null)
  const [missionDone, setMissionDone] = useState(false)

  useEffect(() => { saveState(learner) }, [learner])

  const bank = useMemo(() => Object.keys(learner.expressions)
    .map((id) => EXPRESSION_INDEX[id])
    .filter(Boolean)
    .map((t) => ({ id: t.id, term: t.term, pinyin: t.pinyin, meaningEn: t.meaningEn, meaningZh: t.meaningZh ?? '', example: t.example, usageNote: t.usageNote })),
  [learner.expressions])

  const open = (ep: EpisodeV2) => { setOpenEp(ep); setMissionDone(false); setTab('player') }

  const finishedListening = (ep: EpisodeV2, targetIds: string[]) => {
    setLearner((s) => addExpressions(completeEpisode(s, ep.id), targetIds))
    setTab('expr')
  }

  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'zh-CN'
    window.speechSynthesis.speak(u)
  }

  return (
    <div className="app">
      <main className="app-main">
        {tab === 'feed' && <Feed series={SERIES} episodes={EPISODES} learner={learner} onOpen={open} onReview={() => setTab('review')} />}
        {tab === 'player' && openEp && (
          <Player episode={openEp} onBack={() => setTab('feed')} onFinished={finishedListening} />
        )}
        {tab === 'mission' && openEp && (
          <Mission
            episode={openEp}
            learner={learner}
            onDone={() => setTab('expr')}
            onTypedUse={(id) => setLearner((s) => markUsedInSpeech(s, id))}
          />
        )}
        {tab === 'expr' && <Expressions bank={bank} learner={learner} speak={speak} openEp={openEp} onMission={() => setTab('mission')} missionDone={missionDone} />}
        {tab === 'review' && (
          <Review bank={bank} learner={learner} onGrade={(g, id) => setLearner((s) => gradeExpression(s, id, g))} />
        )}
        {tab === 'profile' && (
          <>
            <Profile
              learner={learner}
              bankSize={Object.keys(learner.expressions).length}
              usedInSpeech={Object.values(learner.expressions).reduce((n, c) => n + c.usedInSpeech, 0)}
              onProgress={() => setTab('progress')}
            />
            <ProgressSync sync={progressSync} />
          </>
        )}
        {tab === 'progress' && <Progress learner={learner} onBack={() => setTab('profile')} />}
      </main>

      <nav className="tabbar" aria-label="主导航">
        {([
          ['feed', '追剧', TabFeed],
          ['expr', '表达本', TabBook],
          ['review', '复盘', TabReview],
          ['profile', '我的', TabMe],
        ] as const).map(([t, label, Icon]) => {
          const on = tab === t || (t === 'feed' && (tab === 'player' || tab === 'mission'))
          return (
            <button key={t} className={`tab${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined}
              onClick={() => { if (t !== 'expr') setOpenEp(null); setTab(t) }}>
              <Icon on={on} />{label}
            </button>
          )
        })}
      </nav>
    </div>
  )
}
