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
import { ProgressSync } from './screens/ProgressSync'
import { useLearnerSync } from './state/learnerSync'

type Tab = 'feed' | 'player' | 'mission' | 'expr' | 'review' | 'profile'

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
        {tab === 'feed' && <Feed series={SERIES} episodes={EPISODES} learner={learner} onOpen={open} />}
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
            />
            <ProgressSync sync={progressSync} />
          </>
        )}
      </main>

      <nav className="tabbar">
        {([
          ['feed', '🎙 追更'],
          ['expr', '📒 表达本'],
          ['review', '🔁 复盘'],
          ['profile', '🙂 我的'],
        ] as [Tab, string][]).map(([t, label]) => (
          <button key={t} className={`tab${tab === t ? ' on' : ''}`} onClick={() => { if (t !== 'player' && t !== 'mission') setOpenEp(null); setTab(t) }}>
            {label}
          </button>
        ))}
      </nav>
    </div>
  )
}
