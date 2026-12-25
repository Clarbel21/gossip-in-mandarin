import { useEffect, useMemo, useRef, useState } from 'react'
import { EpisodeV2 } from './types'
import { EPISODES, SERIES, EXPRESSION_INDEX, DRILL_WORDS, DRILL_INDEX, loadAdvancedDrills } from './content'
import type { DrillWord } from './content'
import { addExpressions, addXp, completeEpisode, dueToday, gradeExpression, levelUp, loadState, markUsedInSpeech, rateEpisode, saveState } from './state/learner'
import { buildLesson } from './lesson/build.mjs'
import type { Exercise } from './lesson/build.mjs'
import { Feed } from './screens/Feed'
import { Player } from './screens/Player'
import { Expressions } from './screens/Expressions'
import { Mission } from './screens/Mission'
import { Review } from './screens/Review'
import { Cards } from './screens/Cards'
import { AddCards } from './screens/AddCards'
import { Flashcards } from './screens/Flashcards'
import { Drills } from './screens/Drills'
import { Profile } from './screens/Profile'
import { Progress } from './screens/Progress'
import { Lesson, LessonResult } from './screens/Lesson'
import { AiChat } from './screens/AiChat'
import { AccountScreen } from './screens/Account'
import type { AccountStep } from './screens/Account'
import { PageHead, Settings } from './screens/Settings'
import { AvatarPicker } from './screens/AvatarPicker'
import { avatarOf } from './components/CharacterAvatar'
import { useToday } from './state/useToday'
import { openedLink, useLearnerSync } from './state/learnerSync'
import { removeWord, savedCards, saveWord, wordId } from './words/savedWords.mjs'
import { loadGlossary } from './words/useGlossary'
import type { WordActions } from './words/WordSheet'
import { zhVoices } from './tts/voices'
import { playRecordedText } from './tts/recordings'
import { TabBook, TabCards, TabFeed, TabMe, TabReview } from './components/Icons'

type Tab = 'feed' | 'player' | 'lesson' | 'mission' | 'expr' | 'review' | 'profile' | 'progress' | 'drills' | 'cards' | 'study' | 'addcards' | 'account' | 'settings' | 'avatar' | 'aichat'

// Where the phone's back gesture / button goes from each screen. 'feed' is home:
// back from home leaves the app, like any native app.
const PARENT: Record<Tab, Tab> = {
  feed: 'feed', player: 'feed', lesson: 'feed', mission: 'expr', expr: 'feed', review: 'feed', profile: 'feed', progress: 'profile', drills: 'feed', cards: 'feed', study: 'cards', addcards: 'cards', account: 'settings', settings: 'profile', avatar: 'profile', aichat: 'settings',
}

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  return online
}

export default function App() {
  const [tab, setTabState] = useState<Tab>(openedLink ? 'account' : 'feed') // links in account emails
  const tabRef = useRef<Tab>(tab)
  const skipPop = useRef(false)
  const mainRef = useRef<HTMLElement | null>(null)
  const online = useOnline()
  const today = useToday()
  const [updateReady, setUpdateReady] = useState(false)
  const [learner, setLearner] = useState(loadState)
  const progressSync = useLearnerSync(learner, setLearner)
  const [openEp, setOpenEp] = useState<EpisodeV2 | null>(null)
  const [accountStep, setAccountStep] = useState<AccountStep>('signup')
  const [missionDone, setMissionDone] = useState(false)
  const [lessonItems, setLessonItems] = useState<Exercise[]>([])
  const [reviewSession, setReviewSession] = useState(0)

  useEffect(() => { saveState(learner) }, [learner])

  // In-app navigation goes through browser history, so Android's back button and
  // the iOS edge swipe move back one screen instead of closing the app.
  const setTab = (next: Tab) => {
    if (next === 'review') setReviewSession((n) => n + 1) // fresh quiz each visit
    tabRef.current = next
    setTabState(next)
    const inApp = (window.history.state as { gim?: number } | null)?.gim
    if (next === 'feed') {
      if (inApp) { skipPop.current = true; window.history.back() }
    } else if (!inApp) {
      window.history.pushState({ gim: 1 }, '')
    }
  }

  useEffect(() => {
    const onPop = () => {
      if (skipPop.current) { skipPop.current = false; return }
      const parent = PARENT[tabRef.current]
      tabRef.current = parent
      setTabState(parent)
      if (parent !== 'feed') window.history.pushState({ gim: 1 }, '')
    }
    const onUpdate = () => setUpdateReady(true)
    window.addEventListener('popstate', onPop)
    window.addEventListener('gim:update', onUpdate)
    return () => { window.removeEventListener('popstate', onPop); window.removeEventListener('gim:update', onUpdate) }
  }, [])

  // every new screen starts at the top
  useEffect(() => { mainRef.current?.scrollTo(0, 0) }, [tab])

  const bank = useMemo(() => Object.keys(learner.expressions)
    .map((id) => EXPRESSION_INDEX[id])
    .filter(Boolean)
    .map((t) => ({ id: t.id, term: t.term, pinyin: t.pinyin, meaningEn: t.meaningEn, meaningZh: t.meaningZh ?? '', example: t.example, exampleEn: t.exampleEn, usageNote: t.usageNote })),
  [learner.expressions])

  const pool = useMemo(() => Object.values(EXPRESSION_INDEX), [])
  // Daily review covers story expressions and learned HSK drill words alike.
  // HSK 7–9 drills arrive a moment after start (own chunk); until then only 5–6 show.
  const [advanced, setAdvanced] = useState<DrillWord[]>([])
  useEffect(() => { loadAdvancedDrills().then((d) => setAdvanced([...d.words, ...d.grammar])).catch(() => {}) }, [])
  useEffect(() => { loadGlossary().catch(() => {}) }, []) // word lookup: get it early so it also works offline
  const words = useMemo(() => savedCards(learner), [learner.savedWords])
  const [editTerm, setEditTerm] = useState('') // card opened in the add/edit form, '' = new cards
  const drillWords = useMemo(() => [...DRILL_WORDS, ...advanced], [advanced])
  const reviewIndex = useMemo(() => ({ ...EXPRESSION_INDEX, ...DRILL_INDEX, ...Object.fromEntries(advanced.map((w) => [w.id, w])), ...Object.fromEntries(words.map((w) => [w.id, w])) }), [advanced, words])
  const [drillActive, setDrillActive] = useState(false)
  // A review quiz hides the tab bar like a lesson; the empty state keeps it.
  const [reviewActive, setReviewActive] = useState(false)
  useEffect(() => { if (tab === 'review') setReviewActive(dueToday(learner).length > 0) }, [tab, reviewSession])

  const open = (ep: EpisodeV2) => { setOpenEp(ep); setMissionDone(false); setTab('player') }

  const finishedListening = (ep: EpisodeV2, targetIds: string[]) => {
    setLearner((s) => addExpressions(completeEpisode(s, ep.id), targetIds))
    setLessonItems(buildLesson(ep, pool))
    setTab('lesson')
  }

  // Lesson done: XP for today, spoken expressions counted, and each practised
  // expression scheduled (right first time → tomorrow, missed → 'hard').
  const finishedLesson = (r: LessonResult) => {
    setLearner((s0) => {
      let s = addXp(s0, r.xp)
      for (const id of r.spoken) s = markUsedInSpeech(s, id)
      for (const p of r.practised) s = gradeExpression(s, p.id, p.ok ? 2 : 1)
      return s
    })
  }

  // Review done: XP, and each expression graded by the quiz (wrong → 忘了, comes back sooner).
  const finishedReview = (r: LessonResult) => {
    setLearner((s0) => {
      let s = addXp(s0, r.xp)
      for (const p of r.practised) s = gradeExpression(s, p.id, p.ok ? 2 : 0)
      return s
    })
  }


  // Drill set done: XP, and each new word enters the schedule (missed → comes back sooner).
  const finishedDrill = (r: LessonResult, ids: string[]) => {
    setLearner((s0) => {
      let s = addExpressions(addXp(s0, r.xp), ids)
      for (const p of r.practised) s = gradeExpression(s, p.id, p.ok ? 2 : 1)
      return s
    })
  }

  // Words and examples in a character's recorded voice; the device voice reads anything not recorded.
  const speak = (text: string) => {
    window.speechSynthesis?.cancel()
    void playRecordedText(text).then((played) => { if (!played) speakWithDevice(text) })
  }

  const speakWithDevice = (text: string) => {
    if (!('speechSynthesis' in window)) return
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'zh-CN'
    const v = zhVoices()[0] // mainland Mandarin only, never a Cantonese/Taiwan default
    if (v) { u.voice = v.voice; u.lang = v.lang }
    window.speechSynthesis.speak(u)
  }

  const wordActions: WordActions = {
    learner,
    speak,
    onSave: (w) => setLearner((s) => addExpressions(saveWord(s, w), [wordId(w.term)])),
    onRemove: (id) => setLearner((s) => removeWord(s, id)),
  }

  return (
    <div className="app">
      {updateReady ? (
        <button className="app-banner update" onClick={() => window.location.reload()}>有新版本 · 点一下更新</button>
      ) : !online && (
        <div className="app-banner" role="status">离线中 · 剧集和复盘照样能用</div>
      )}
      <main className={`app-main${tab === 'feed' || tab === 'player' || tab === 'profile' || tab === 'avatar' ? ' bleed' : ''}`} ref={mainRef}>
        {tab === 'feed' && <Feed series={SERIES} episodes={EPISODES} learner={learner} onOpen={open} onReview={() => setTab('review')} onDrills={() => setTab('drills')} drillWords={drillWords} />}
        {tab === 'player' && openEp && (
          <Player episode={openEp} wordActions={wordActions} onBack={() => setTab('feed')} onFinished={finishedListening}
            rating={learner.episodeFeedback?.[openEp.id]?.rating} onRate={(r) => setLearner((s) => rateEpisode(s, openEp.id, r))} />
        )}
        {tab === 'lesson' && openEp && (
          <Lesson
            key={openEp.id}
            seriesId={openEp.seriesId}
            notes={EXPRESSION_INDEX}
            items={lessonItems}
            cast={openEp.cast}
            streak={learner.streak.current}
            onClose={() => setTab('feed')}
            onFinish={finishedLesson}
            onMission={() => setTab('mission')}
            onHome={() => setTab('feed')}
          />
        )}
        {tab === 'mission' && openEp && (
          <Mission
            episode={openEp}
            learner={learner}
            onDone={() => { setMissionDone(true); setTab('expr') }}
            onSetupAi={() => setTab('aichat')}
            onTypedUse={(id) => setLearner((s) => markUsedInSpeech(s, id))}
          />
        )}
        {tab === 'expr' && <Expressions bank={bank} learner={learner} speak={speak} openEp={openEp} onMission={() => setTab('mission')} missionDone={missionDone}
          wordActions={wordActions} />}
        {tab === 'cards' && (
          <Cards cards={words} learner={learner} speak={speak} onRemove={wordActions.onRemove}
            onStudy={() => setTab('study')} onAdd={(term) => { setEditTerm(term ?? ''); setTab('addcards') }} />
        )}
        {tab === 'addcards' && (
          <AddCards initial={editTerm} learner={learner} onSave={wordActions.onSave} onClose={() => setTab('cards')} />
        )}
        {tab === 'study' && (
          <Flashcards cards={words} learner={learner} speak={speak}
            onGrade={(id, grade) => setLearner((s) => gradeExpression(s, id, grade))}
            onFinish={(n) => setLearner((s) => addXp(s, n))}
            onClose={() => setTab('cards')} />
        )}
        {tab === 'review' && (
          <Review key={reviewSession} index={reviewIndex} learner={learner} onFinish={finishedReview} onHome={() => setTab('feed')} />
        )}
        {tab === 'profile' && (
          <Profile
            learner={learner}
            today={today}
            signedOut={!!progressSync.account && !progressSync.signedIn}
            onAvatar={() => setTab('avatar')}
            onSettings={() => setTab('settings')}
            onSignUp={() => { setAccountStep('signup'); setTab('account') }}
            onReview={() => setTab('review')}
            onWatch={() => setTab('feed')}
            onProgress={() => setTab('progress')}
            onLevelUp={() => setLearner(levelUp)}
          />
        )}
        {tab === 'avatar' && (
          <AvatarPicker current={avatarOf(learner)} onClose={() => setTab('profile')}
            onPick={(a) => { setLearner((s) => ({ ...s, avatar: { ...a, at: new Date().toISOString() } })); setTab('profile') }} />
        )}
        {tab === 'settings' && (
          <Settings sync={progressSync} learner={learner} onImport={setLearner} onBack={() => setTab('profile')}
            onAccount={(step) => { setAccountStep(step); setTab('account') }}
            onAi={import.meta.env.VITE_STATIC === '1' ? () => setTab('aichat') : undefined} />
        )}
        {tab === 'aichat' && (
          <div className="screen settings">
            <PageHead title="AI 聊天" onBack={() => setTab('settings')} />
            <AiChat onBackToMission={openEp ? () => setTab('mission') : undefined} />
          </div>
        )}
        {tab === 'account' && progressSync.account && (
          <AccountScreen account={progressSync.account} sync={progressSync} learner={learner} start={accountStep}
            onClose={() => setTab('settings')} />
        )}
        {tab === 'drills' && (
          <Drills words={drillWords} learner={learner} onFinish={finishedDrill} onHome={() => setTab('feed')} onActive={setDrillActive} />
        )}
        {tab === 'progress' && <Progress learner={learner} today={today} onBack={() => setTab('profile')} />}
      </main>

      {!(tab === 'player' || tab === 'lesson' || tab === 'study' || tab === 'addcards' || tab === 'account' || tab === 'avatar' || (tab === 'review' && reviewActive) || (tab === 'drills' && drillActive)) && <nav className="tabbar" aria-label="主导航">
        {([
          ['feed', '追剧', TabFeed],
          ['expr', '表达本', TabBook],
          ['cards', '闪卡', TabCards],
          ['review', '复盘', TabReview],
          ['profile', '我的', TabMe],
        ] as const).map(([t, label, Icon]) => {
          const on = tab === t || (t === 'feed' && tab === 'mission') || (t === 'profile' && (tab === 'settings' || tab === 'aichat' || tab === 'progress'))
          return (
            <button key={t} className={`tab${on ? ' on' : ''}`} aria-current={on ? 'page' : undefined}
              onClick={() => { if (t !== 'expr') setOpenEp(null); setTab(t) }}>
              <Icon on={on} />{label}
            </button>
          )
        })}
      </nav>}
    </div>
  )
}
