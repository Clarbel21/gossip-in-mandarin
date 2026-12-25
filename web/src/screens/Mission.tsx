import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { EpisodeV2, LearnerState } from '../types'
import { markUsedInSpeech } from '../state/learner'
import { assignVoices } from '../tts/voices'
import { startMission, missionTurn, ownKey } from '../api/mission'
import { aiErrorText } from '../ai/messages'
import { detect } from '../ai/partner.mjs'
import { providerById } from '../ai/providers.mjs'
import { useServerSpeech } from '../api/serverSpeech'
import { getRecognition, isChromeNotEdge } from '../tts/recognition'
import { listen, Listening } from '../tts/listen.mjs'
import type { MissionHistoryItem, MissionStart, MissionTurn } from '../api/mission'
import { faceFor } from '../lesson/faces.mjs'
import { CharacterBust, Scene } from '../components/CharacterAvatar'
import { ArrowIcon, BulbIcon, CheckIcon, MicIcon, SpeakerIcon, StopIcon } from '../components/Icons'
import {
  DOWNLOAD_MB, liveVoiceState, liveVoiceSupported, onLiveVoice, playLiveVoice,
  prepareLiveVoice, startLiveVoice, stopLiveVoice, unlockLiveVoice,
} from '../tts/live/liveVoice'

interface Props {
  episode: EpisodeV2
  learner: LearnerState
  onDone(): void
  onSetupAi(): void // website: go add your own AI key
  onTypedUse(id: string): void // marks usedInSpeech + lastUsed
}

// T2.3 speaking edition: the Mission screen talks to the partner. Mic
// (Web Speech API, zh-CN) with a typing fallback; partner replies are spoken
// with their cast voice; the mustUse checklist ticks live; upgrade shows as
// 「母语者会说：…」 and the nudge as a small hint. All partner traffic goes
// through src/api/mission.ts — the real T2.2 backend (PR #14), proxied to
// localhost:3000 in dev; the fake stays in src/api/missionFake.ts for tests.

export function Mission({ episode, learner, onDone, onSetupAi, onTypedUse }: Props) {
  const [start, setStart] = useState<MissionStart | null>(null)
  const [history, setHistory] = useState<MissionHistoryItem[]>([])
  const [lastTurn, setLastTurn] = useState<MissionTurn | null>(null)
  const [draft, setDraft] = useState(episode.mission.starter)
  const [thinking, setThinking] = useState(false)
  const [listening, setListening] = useState(false)
  const [sttSupported, setSttSupported] = useState(true)
  const [micError, setMicError] = useState('')
  const serverSpeech = useServerSpeech(setDraft, setMicError)
  const [demoSeen, setDemoSeen] = useState(false)
  const [own] = useState(ownKey) // website with the learner's own AI key
  const [aiFailed, setAiFailed] = useState(false)
  const [forcePractice, setForcePractice] = useState(false)
  const live = forcePractice ? null : own
  const mic = useRef<Listening | null>(null)
  const chatEndRef = useRef<HTMLDivElement | null>(null)

  const voices = useMemo(() => assignVoices(episode.cast), [episode.cast])
  const partnerName = start?.partner.name ?? ''
  const partnerVoice = start ? voices[start.partner.id] : undefined

  // opener
  useEffect(() => {
    let alive = true
    startMission({ episode }).then((s) => {
      if (!alive) return
      setStart(s)
      setHistory([{ role: 'partner', text: s.reply }])
    }).catch(() => {
      if (alive) setMicError('对话伙伴没连上。返回再点一次「开口任务」试试。')
    })
    return () => { alive = false }
  }, [episode])

  useEffect(() => () => { const m = mic.current; mic.current = null; m?.stop() }, [])

  // Replies are written on the spot, so there is no recording: the live voice
  // reads them in the character's story voice, or else the device voice does.
  const natural = useSyncExternalStore(onLiveVoice, liveVoiceState)
  const [preparing, setPreparing] = useState('') // the reply whose voice is being made
  useEffect(() => { prepareLiveVoice() }, [])
  useEffect(() => {
    if (!lastTurn) return
    speakPartner(lastTurn.reply)
    return stopPartner
  }, [lastTurn]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { chatEndRef.current?.scrollIntoView({ block: 'nearest' }) }, [history, lastTurn, thinking])

  const mustUse = episode.mission.mustUse
  const terms = useMemo(() => mustUse.map((id) => ({
    id,
    expr: episode.targets.find((t) => t.id === id)
      ?? { id, term: id, pinyin: '', meaningEn: '', example: '', exampleEn: '', register: 'spoken' as const },
  })), [episode, mustUse])

  // live checklist: turns already counted + the draft being typed right now
  const normalized = draft.replace(/[，。？！、：；…—\s]/g, '')
  const draftHits = useMemo(() => new Set(
    terms.filter(({ expr }) => normalized.includes(expr.term.replace(/[，。？！、：；…—\s]/g, '')) || detect(draft, expr.term)).map(({ id }) => id)
  ), [terms, normalized, draft])
  const saidSoFar = useMemo(() => new Set(lastTurn?.usedSoFar ?? []), [lastTurn])
  const isHit = (id: string) => saidSoFar.has(id) || draftHits.has(id)

  const done = lastTurn?.done ?? false
  const starterUsed = history.filter((h) => h.role === 'user').length > 0

  function stopPartner() {
    stopLiveVoice()
    window.speechSynthesis?.cancel()
    setPreparing('')
  }

  async function speakPartner(text: string) {
    stopPartner()
    if (natural.phase === 'ready' && start) {
      setPreparing(text)
      const clear = () => setPreparing((p) => (p === text ? '' : p))
      const spoken = await playLiveVoice(start.partner.id, text, clear)
      clear()
      if (spoken) return
    }
    if (!('speechSynthesis' in window)) return
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'zh-CN'
    if (partnerVoice) { u.voice = partnerVoice.voice; u.lang = partnerVoice.lang; u.pitch = partnerVoice.pitch ?? 1 }
    window.speechSynthesis.speak(u)
  }

  const NO_RESULT_HINT = isChromeNotEdge()
    ? '语音识别没反应：Chrome 的语音识别要连 Google，你的网络可能连不上。用 Microsoft Edge 打开这个网站再试，或者直接打字。'
    : '语音识别没反应，可能是网络连不上识别服务。先直接打字吧。'

  function toggleMic() {
    setMicError('')
    if (listening) { mic.current?.stop(); return }
    const rec = getRecognition()
    if (!rec) {
      setSttSupported(false)
      setMicError('此浏览器不支持语音输入，直接打字就行（Chrome / Edge 支持）。')
      return
    }
    unlockLiveVoice()
    stopPartner() // or the microphone hears them
    // Chrome's speech recognition runs on Google's servers; on a network that blocks Google it
    // "listens" forever and returns nothing, often without any error. Say so after a few seconds.
    const watchdog = window.setTimeout(() => setMicError(NO_RESULT_HINT), 7000)
    let session: Listening | null = null
    try {
      session = mic.current = listen(rec, {
        pause: 5000, // they make it up as they go: leave time to think; a tap sends it sooner
        onStart: () => { setListening(true); setSttSupported(true) },
        onText: (text) => { window.clearTimeout(watchdog); setMicError(''); setDraft(text) },
        onError: (code) => {
          if (code === 'not-allowed') setMicError('麦克风权限被拒了 — 在浏览器地址栏允许后重试。')
          else if (code === 'network' || code === 'service-not-allowed') setMicError(NO_RESULT_HINT)
          else if (code === 'audio-capture') setMicError('找不到麦克风，检查一下耳机或电脑的麦克风设置。')
        },
        onEnd: (said) => {
          window.clearTimeout(watchdog)
          if (mic.current !== session) return // they left the screen
          setListening(false)
          if (said) send(said) // speaking finishes → auto-send, like talking to a friend
        },
      })
    } catch { window.clearTimeout(watchdog); setMicError('麦克风启动失败，检查权限后重试。') }
  }

  async function send(textArg?: string, practice = forcePractice) {
    const text = (textArg ?? draft).trim()
    if (!text || thinking || done) return
    if (!start) return
    unlockLiveVoice()
    const m = mic.current // sent by hand while still listening: don't send it a second time
    mic.current = null
    m?.stop()
    setListening(false)
    setDraft('')
    setThinking(true)
    setMicError('')
    setAiFailed(false)
    const historyNext: MissionHistoryItem[] = [...history, { role: 'user', text }]
    setHistory(historyNext)
    try {
      // history = everything BEFORE this line (opener + prior turns);
      // `text` is sent separately, exactly like T2.1's missionTurn.
      const turn = await missionTurn({ episode }, history, text, { forcePractice: practice })
      setHistory((h) => [...h, { role: 'partner', text: turn.reply }])
      setLastTurn(turn)
      if (turn.demo) setDemoSeen(true)
      if (turn.done) for (const id of turn.usedSoFar) onTypedUse(id)
    } catch (e) {
      // put the line back in the box, so sending again doesn't count as a second turn
      setHistory(history)
      setDraft(text)
      const why = aiErrorText(e)
      setAiFailed(why !== null)
      setMicError(why ?? '对话伙伴掉线了，再发一次？')
    } finally {
      setThinking(false)
    }
  }

  const usedCount = (id: string) => learner.expressions[id]?.usedInSpeech ?? 0
  // the count badge should move right after a turn, even before the mission
  // is done (learner state only writes usedInSpeech on done)
  const displayCount = (id: string) =>
    usedCount(id) + (lastTurn && !lastTurn.done && lastTurn.usedSoFar.includes(id) ? 1 : 0)
  const partnerId = start?.partner.id ?? episode.mission.partnerRole ?? episode.cast[0]?.id ?? ''
  const partnerMood = done ? 'laughing' : lastTurn?.notChinese ? 'shocked' : faceFor(lastTurn?.reply, thinking ? 'neutral' : 'talking')
  const [opener, ...rest] = history
  return (
    <div className="screen">
      <div className="mission-head">
        <h1 className="screen-title zh">开口任务</h1>
        <span className="pill xp">+20 XP</span>
      </div>

      <div className="panel with-face">
        <CharacterBust key={partnerId} id={partnerId} name={partnerName} mood={partnerMood} />
        <div className="panel-text">
          <span className="bubble-text">{opener?.text ?? episode.mission.question}</span>
          <span className="mission-qEn">{episode.mission.questionEn}</span>
        </div>
      </div>

      <div className="tiles" aria-label="必须说出口的表达">
        {terms.map(({ id, expr }) => (
          <div key={id} className={`tile${isHit(id) ? ' hit' : ''}`}>
            <span className="ring">{isHit(id) && <CheckIcon />}</span>
            <span>
              <b>{expr.term}</b>
              <small>{expr.pinyin}</small>
              <small>说过 {displayCount(id)} 次</small>
            </span>
          </div>
        ))}
      </div>

      {live && <span className="pill ai-live">AI 真聊 · {providerById(live.provider)?.name}</span>}
      {!live && (demoSeen || import.meta.env.VITE_STATIC === '1') && (
        <div className="demo-strip">
          {import.meta.env.VITE_STATIC === '1'
            ? <>练习模式：表达检查是真的，但角色的回复是固定内容。
                {!own && <button type="button" className="link-btn" onClick={onSetupAi}>填自己的 AI 密钥，跟角色真聊</button>}</>
            : <>练习模式：连不上 AI（服务器没开、没网，或者 <code>.env</code> 里没配密钥），角色的回复是固定内容，表达检查照常。</>}
        </div>
      )}

      {liveVoiceSupported() && natural.phase !== 'ready' && (
        <div className="demo-strip" role="status">
          {natural.phase === 'loading'
            ? <>故事里的声音准备中{natural.progress < 1 ? ` ${Math.round(natural.progress * 100)}%` : '，马上就好'}，可以先聊着。</>
            : <>{natural.phase === 'failed' ? '故事里的声音没准备好，先用设备的声音。' : '回复现在用的是设备的声音。'}
                <button type="button" className="link-btn" onClick={startLiveVoice}>
                  {natural.phase === 'failed' ? '再试一次' : `换成故事里的声音（免费，下载一次，约 ${DOWNLOAD_MB} MB）`}
                </button></>}
        </div>
      )}

      <div className="mission-chat">
        {rest.map((h, k) => {
          const idx = k + 1
          return h.role === 'partner' ? (
            <div key={idx} className="bubble partner">
              <div>{h.text}</div>
              <button className="bubble-replay" onClick={() => { unlockLiveVoice(); void speakPartner(h.text) }}><SpeakerIcon size={14} />{preparing === h.text ? '声音准备中…' : '再听一遍'}</button>
            </div>
          ) : (
            <div key={idx} style={{ display: 'contents' }}>
              <div className="bubble user">{h.text}</div>
              {lastTurn && idx === history.length - 2 && lastTurn.upgrade && (
                <div className="upgrade-card">
                  <span className="tip-icon"><ArrowIcon color="#FFFFFF" /></span>
                  <span>
                    <span className="heard">{lastTurn.upgrade.heard}</span> → <span className="better">{lastTurn.upgrade.better}</span>
                    <div className="upgrade-why">更地道！{lastTurn.upgrade.why}</div>
                  </span>
                </div>
              )}
            </div>
          )
        })}
        {thinking && <div className="thinking">{partnerName || '对方'}正在输入…</div>}
        <div ref={chatEndRef} />
      </div>

      {lastTurn?.notChinese && <span className="notzh-tag">用中文再说一遍吧，我在听</span>}
      {lastTurn?.nudge && !done && <div className="nudge"><BulbIcon color="#E8A21C" />{lastTurn.nudge}</div>}
      {micError && <p className="stt-note" role="alert">{micError}</p>}
      {aiFailed && !thinking && !done && (
        <button type="button" className="link-btn" onClick={() => { setForcePractice(true); void send(undefined, true) }}>这次先用练习模式</button>
      )}

      {!done ? (
        <div className="speak-zone">
          <div className={`wave${listening ? ' live' : ''}`} aria-hidden="true">
            {[12, 22, 34, 20, 40, 26, 14, 30, 10].map((h, k) => <span key={k} style={{ height: h }} />)}
          </div>
          <button className={`mic-btn${listening ? ' rec' : ''}`} onClick={toggleMic} disabled={serverSpeech.phase !== 'idle'} aria-label={listening ? '结束这句' : '开始说话'}>
            {listening ? <StopIcon size={34} /> : <MicIcon size={40} />}
          </button>
          <span className="mic-hint zh">
            {listening ? '在听……慢慢说，说完点一下就发' : `点一下开始说${terms.find(({ id }) => !isHit(id)) ? ` · 用上「${terms.find(({ id }) => !isHit(id))?.expr.term}」` : ''}`}
          </span>
          {!sttSupported && <p className="mission-note">这个浏览器不支持语音输入，直接打字也可以。</p>}
          <div className="type-row">
            <label htmlFor="mission-input" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>打字回答</label>
            <textarea
              id="mission-input"
              className="mission-input"
              value={draft}
              rows={Math.min(4, Math.max(1, Math.ceil(draft.length / 14)))}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={starterUsed ? '或者打字回答……' : episode.mission.starter}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  if (serverSpeech.phase === 'idle') send()
                }
              }}
            />
            <button className="send-btn" onClick={() => send()} disabled={thinking || !draft.trim() || serverSpeech.phase !== 'idle'}>发送</button>
          </div>
          {serverSpeech.available && (
            <>
              <button className="btn white" type="button" disabled={listening || thinking ||
                serverSpeech.phase === 'starting' || serverSpeech.phase === 'uploading'} onClick={() => {
                  setMicError('')
                  unlockLiveVoice()
                  stopPartner()
                  void serverSpeech.toggle()
                }}>
                {serverSpeech.phase === 'recording' ? '停止并识别' : serverSpeech.phase === 'uploading'
                  ? '识别中…' : serverSpeech.phase === 'starting' ? '正在开麦克风…' : '听不清？换个识别方式'}
              </button>
              <p className="mission-note">这个方式会把录音发给你配置的语音服务，识别完可以先改再发。</p>
            </>
          )}
        </div>
      ) : (
        <div className="mission-done">
          <Scene seriesId={episode.seriesId} still cast={[{ id: partnerId, name: partnerName, mood: 'laughing' }]} />
          <h2 className="zh">聊得不错！</h2>
          <p className="zh">
            用上了 {lastTurn?.usedSoFar.length ?? 0}/{mustUse.length} 个表达
            {terms.filter(({ id }) => saidSoFar.has(id)).length ? `：${terms.filter(({ id }) => saidSoFar.has(id)).map(({ expr }) => expr.term).join('、')}` : ''}
          </p>
          <button className="btn main block" onClick={onDone}>记进度</button>
        </div>
      )}
    </div>
  )
}

export { markUsedInSpeech }
