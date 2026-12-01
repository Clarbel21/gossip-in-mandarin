import { useEffect, useMemo, useRef, useState } from 'react'
import { EpisodeV2, LearnerState } from '../types'
import { markUsedInSpeech } from '../state/learner'
import { assignVoices } from '../tts/voices'
import { startMission, missionTurn } from '../api/mission'
import { useServerSpeech } from '../api/serverSpeech'
import type { MissionHistoryItem, MissionStart, MissionTurn } from '../api/mission'

interface Props {
  episode: EpisodeV2
  learner: LearnerState
  onDone(): void
  onTypedUse(id: string): void // marks usedInSpeech + lastUsed
}

// T2.3 speaking edition: the Mission screen talks to the partner. Mic
// (Web Speech API, zh-CN) with a typing fallback; partner replies are spoken
// with their cast voice; the mustUse checklist ticks live; upgrade shows as
// 「母语者会说：…」 and the nudge as a small hint. All partner traffic goes
// through src/api/mission.ts — the real T2.2 backend (PR #14), proxied to
// localhost:3000 in dev; the fake stays in src/api/missionFake.ts for tests.

interface RecognitionLike {
  lang: string
  interimResults: boolean
  continuous: boolean
  start(): void
  stop(): void
  onresult: ((ev: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: ((ev: { error: string }) => void) | null
}

function getRecognition(): RecognitionLike | null {
  const w = window as unknown as { SpeechRecognition?: new () => RecognitionLike; webkitSpeechRecognition?: new () => RecognitionLike }
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition
  if (!Ctor) return null
  try {
    const rec = new Ctor()
    rec.lang = 'zh-CN'
    rec.interimResults = true
    rec.continuous = false
    return rec
  } catch {
    return null // some Chromium builds construct but cannot run
  }
}

export function Mission({ episode, learner, onDone, onTypedUse }: Props) {
  const [start, setStart] = useState<MissionStart | null>(null)
  const [history, setHistory] = useState<MissionHistoryItem[]>([])
  const [lastTurn, setLastTurn] = useState<MissionTurn | null>(null)
  const [draft, setDraft] = useState(episode.mission.starter)
  const [thinking, setThinking] = useState(false)
  const [listening, setListening] = useState(false)
  const [sttSupported, setSttSupported] = useState(true)
  const [micError, setMicError] = useState('')
  const serverSpeech = useServerSpeech(setDraft, setMicError)
  const recRef = useRef<RecognitionLike | null>(null)
  const finalRef = useRef('')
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
    })
    return () => { alive = false }
  }, [episode])

  // speak the partner's reply with their cast voice (browser TTS; the
  // server-side Azure voice arrives with Codex's T0.5/T2.2 work)
  useEffect(() => {
    if (!lastTurn || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(lastTurn.reply)
    u.lang = 'zh-CN'
    if (partnerVoice) { u.voice = partnerVoice.voice; u.lang = partnerVoice.lang }
    window.speechSynthesis.speak(u)
    return () => { window.speechSynthesis?.cancel() }
  }, [lastTurn, partnerVoice])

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
    terms.filter(({ expr }) => normalized.includes(expr.term.replace(/[，。？！、：；…—\s]/g, ''))).map(({ id }) => id)
  ), [terms, normalized])
  const saidSoFar = useMemo(() => new Set(lastTurn?.usedSoFar ?? []), [lastTurn])
  const isHit = (id: string) => saidSoFar.has(id) || draftHits.has(id)

  const done = lastTurn?.done ?? false
  const starterUsed = history.filter((h) => h.role === 'user').length > 0

  function speakPartner(text: string) {
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'zh-CN'
    if (partnerVoice) { u.voice = partnerVoice.voice; u.lang = partnerVoice.lang }
    window.speechSynthesis.speak(u)
  }

  function toggleMic() {
    setMicError('')
    if (listening) { recRef.current?.stop(); return }
    const rec = recRef.current ?? getRecognition()
    if (!rec) {
      setSttSupported(false)
      setMicError('此浏览器不支持语音输入，直接打字就行（Chrome / Edge 支持）。')
      return
    }
    recRef.current = rec
    finalRef.current = ''
    rec.onstart = () => { setListening(true); setSttSupported(true) }
    rec.onresult = (ev) => {
      let interim = ''
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i]
        if (r.isFinal) finalRef.current += r[0].transcript
        else interim += r[0].transcript
      }
      setDraft(finalRef.current + interim)
    }
    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed') setMicError('麦克风权限被拒了 — 在浏览器地址栏允许后重试。')
      else if (ev.error === 'no-speech') setMicError('没听到声音，再按一次试试。')
    }
    rec.onend = () => {
      setListening(false)
      const said = finalRef.current.trim()
      if (said) send(said) // speaking finishes → auto-send, like talking to a friend
    }
    try { rec.start() } catch { setMicError('麦克风启动失败，检查权限后重试。') }
  }

  async function send(textArg?: string) {
    const text = (textArg ?? draft).trim()
    if (!text || thinking || done) return
    if (!start) return
    setDraft('')
    setThinking(true)
    const historyNext: MissionHistoryItem[] = [...history, { role: 'user', text }]
    setHistory(historyNext)
    try {
      // history = everything BEFORE this line (opener + prior turns);
      // `text` is sent separately, exactly like T2.1's missionTurn.
      const turn = await missionTurn({ episode }, history, text)
      setHistory((h) => [...h, { role: 'partner', text: turn.reply }])
      setLastTurn(turn)
      if (turn.done) for (const id of turn.usedSoFar) onTypedUse(id)
    } catch {
      setMicError('对话伙伴掉线了，再发一次？')
    } finally {
      setThinking(false)
    }
  }

  const usedCount = (id: string) => learner.expressions[id]?.usedInSpeech ?? 0

  return (
    <div className="screen">
      <h1 className="screen-title">开口任务 · 和{partnerName || '搭档'}聊</h1>
      <div className="mission-question">
        <div className="mission-q">{episode.mission.question}</div>
        <div className="mission-qEn">{episode.mission.questionEn}</div>
      </div>

      <div className="mustuse">
        <div className="mustuse-label">必须说出口：</div>
        {terms.map(({ id, expr }) => (
          <div key={id} className={`mustuse-row${isHit(id) ? ' hit' : ''}`}>
            <span className="tick">{isHit(id) ? '✅' : '⬜'}</span>
            <b>{expr.term}</b>
            <span className="mustuse-pinyin">{expr.pinyin}</span>
            <span className="mustuse-meaning">{expr.meaningEn}</span>
            {learner.expressions[id] && <span className="mustuse-count">已说 {usedCount(id)} 次</span>}
          </div>
        ))}
      </div>

      <div className="mission-chat">
        {history.map((h, i) =>
          h.role === 'partner' ? (
            <div key={i} className="bubble partner">
              <div className="bubble-name">{partnerName}</div>
              <div>{h.text}</div>
              <button className="bubble-replay" onClick={() => speakPartner(h.text)}>🔊 再听一遍</button>
            </div>
          ) : (
            <div key={i} className="bubble user">
              <div>{h.text}</div>
              {lastTurn && i === history.length - 2 && lastTurn.upgrade && (
                <div className="upgrade-card">
                  💡 <b>母语者会说：</b>
                  <span className="heard">{lastTurn.upgrade.heard}</span>→ <b>{lastTurn.upgrade.better}</b>
                  <div className="upgrade-why">{lastTurn.upgrade.why}</div>
                </div>
              )}
            </div>
          )
        )}
        {thinking && <div className="thinking">{partnerName || '搭档'}正在输入…</div>}
        <div ref={chatEndRef} />
      </div>

      {lastTurn?.notChinese && <span className="notzh-tag">😅 用中文再说一遍 — 我在听</span>}
      {lastTurn?.nudge && !done && <div className="nudge">小抄 · {lastTurn.nudge}</div>}
      {micError && <div className="stt-note">{micError}</div>}

      {!done ? (
        <>
          <div className="mic-row">
            <button
              className={`mic-btn${listening ? ' rec' : ''}`}
              onClick={toggleMic}
              disabled={serverSpeech.phase !== 'idle'}
              title={listening ? '结束这句' : '按住说话（点击开始/结束）'}
            >
              {listening ? '⏹' : '🎤'}
            </button>
            <textarea
              className="mission-input"
              value={draft}
              rows={2}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={listening ? '在听……说吧 🎤' : starterUsed ? '接着说你的看法……' : episode.mission.starter}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  if (serverSpeech.phase === 'idle') send()
                }
              }}
            />
          </div>
          {!sttSupported && <p className="mission-note">此浏览器不支持语音输入，直接打字就行。</p>}
          {serverSpeech.available && (
            <>
              <button className="stop-btn" type="button" disabled={listening || thinking ||
                serverSpeech.phase === 'starting' || serverSpeech.phase === 'uploading'} onClick={() => {
                  setMicError('')
                  window.speechSynthesis?.cancel()
                  void serverSpeech.toggle()
                }}>
                {serverSpeech.phase === 'recording' ? '停止并识别' : serverSpeech.phase === 'uploading'
                  ? '服务器识别中…' : serverSpeech.phase === 'starting' ? '正在开启麦克风…' : '🎙 备用语音识别'}
              </button>
              <p className="mission-note">备用识别会将录音发送给配置的语音服务。识别后可修改文字再发送。</p>
            </>
          )}
          <button className="primary" onClick={() => send()} disabled={thinking || !draft.trim() || serverSpeech.phase !== 'idle'}>
            {thinking ? '对方在回复…' : '说完了 → 发送'}
          </button>
          {!starterUsed && <p className="mission-note">第一句可以拿开场白改一改 — 或者直接🎤说。</p>}
        </>
      ) : (
        <div className="mission-done">
          <b>这局聊完了 🍉</b>
          <p>
            用上 {lastTurn?.usedSoFar.length ?? 0}/{mustUse.length} 个表达：
            {terms.filter(({ id }) => saidSoFar.has(id)).map(({ expr }) => expr.term).join('、') || '（还没有）'}
          </p>
          <button className="primary" onClick={onDone}>记进度 → 回表达本</button>
        </div>
      )}
    </div>
  )
}

export { markUsedInSpeech }
