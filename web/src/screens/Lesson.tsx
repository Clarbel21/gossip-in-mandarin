import { useEffect, useRef, useState } from 'react'
import { CastMember } from '../types'
import { lessonXp, saidTerm, sameText } from '../lesson/build.mjs'
import type { Exercise } from '../lesson/build.mjs'
import { playComplete, playCorrect, playWrong, setSoundOn, soundOn } from '../lesson/sfx'
import { assignVoices, zhVoices } from '../tts/voices'
import { playRecordedLine, stopRecordedLine } from '../tts/recordings'
import { getRecognition, isChromeNotEdge, RecognitionLike } from '../tts/recognition'
import { CharacterAvatar } from '../components/CharacterAvatar'
import { CloseIcon, FlameIcon, MicIcon, SoundIcon, SpeakerIcon, TrophyIcon } from '../components/Icons'

// Duolingo-style lesson after each episode: bite-size exercises built from the
// episode's own lines (web/src/lesson/build.mjs), instant right/wrong feedback,
// wrong answers come back at the end, XP on the finish screen.

export interface LessonResult { xp: number; total: number; firstTry: number; seconds: number; spoken: string[]; practised: { id: string; ok: boolean }[] }

interface Props {
  items: Exercise[]          // from buildLesson (after an episode) or buildReview (due expressions)
  cast: CastMember[]         // for voices and speaker avatars
  mode?: 'lesson' | 'review' | 'drill'
  streak: number
  onClose(): void
  onFinish(r: LessonResult): void
  onMission?(): void         // lesson only: go on to the speaking mission
  onHome(): void
}

const TITLE: Record<Exercise['kind'], string> = {
  meaning: '这个表达是什么意思？',
  term: '用中文怎么说？',
  cloze: '选词填空',
  listen: '你听到的是哪一句？',
  line: '这句话是什么意思？',
  order: '把这句话拼出来',
  speak: '大声说出来',
}

type Status = 'answering' | 'right' | 'wrong'

export function Lesson({ items, cast, mode = 'lesson', streak, onClose, onFinish, onMission, onHome }: Props) {
  const lesson = items
  const [queue, setQueue] = useState<Exercise[]>(lesson)
  const [idx, setIdx] = useState(0)
  const [status, setStatus] = useState<Status>('answering')
  const [picked, setPicked] = useState<number | null>(null)
  const [built, setBuilt] = useState<number[]>([]) // indexes into tiles
  const [heard, setHeard] = useState('')
  const [listening, setListening] = useState(false)
  const [micHint, setMicHint] = useState('')
  const [combo, setCombo] = useState(0)
  const [sound, setSound] = useState(soundOn)
  const [result, setResult] = useState<LessonResult | null>(null)
  const missed = useRef(new Set<string>())
  const doneKeys = useRef(new Set<string>())
  const practised = useRef(new Map<string, boolean>())
  const spoken = useRef<string[]>([])
  const started = useRef(Date.now())
  const recRef = useRef<RecognitionLike | null>(null)
  const voices = useRef<ReturnType<typeof assignVoices>>({})

  const ex = queue[idx]
  const total = lesson.length
  const progress = doneKeys.current.size / total

  useEffect(() => {
    const load = () => { if (zhVoices().length) voices.current = assignVoices(cast) }
    load()
    window.speechSynthesis?.addEventListener?.('voiceschanged', load)
    return () => { window.speechSynthesis?.removeEventListener?.('voiceschanged', load); hush() }
  }, [cast])

  // Story lines play in the character's recorded voice; the rest use the device voice.
  function say(text?: string, speaker?: string, rate = 1) {
    if (!text) return
    hush()
    if (!speaker) { sayWithDevice(text, speaker, rate); return }
    playRecordedLine(text, speaker, rate).then((played) => { if (!played) sayWithDevice(text, speaker, rate) })
  }

  function hush() {
    stopRecordedLine()
    window.speechSynthesis?.cancel()
  }

  function sayWithDevice(text: string, speaker?: string, rate = 1) {
    if (!('speechSynthesis' in window)) return
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'zh-CN'
    u.rate = rate
    const v = (speaker && voices.current[speaker]) || zhVoices()[0]
    if (v) { u.voice = v.voice; u.lang = v.lang }
    window.speechSynthesis.speak(u)
  }

  // Listening exercises play on arrival.
  useEffect(() => {
    if (ex?.kind === 'listen') { const t = setTimeout(() => say(ex.speakText, ex.speaker), 250); return () => clearTimeout(t) }
  }, [ex?.key, idx])

  if (result) return <Finish cast={cast} mode={mode} r={result} streak={streak} onMission={onMission} onHome={onHome} />
  if (!ex) return null

  const canCheck = status === 'answering' && (
    ex.kind === 'order' ? built.length === ex.tiles.length
      : ex.kind === 'speak' ? false
        : picked !== null)

  function grade(ok: boolean) {
    setStatus(ok ? 'right' : 'wrong')
    if ('exprId' in ex && ex.exprId) {
      const prev = practised.current.get(ex.exprId)
      practised.current.set(ex.exprId, (prev ?? true) && ok)
    }
    if (ok) {
      playCorrect()
      setCombo((c) => c + 1)
      if (ex.kind !== 'listen' && ex.kind !== 'meaning') say(ex.speakText, ex.speaker)
    } else {
      playWrong()
      setCombo(0)
      missed.current.add(ex.key)
    }
  }

  function check() {
    if (!canCheck) return
    if (ex.kind === 'order') grade(sameText(built.map((i) => ex.tiles[i]).join(''), ex.answer.join('')))
    else if ('options' in ex) grade(picked === ex.answer)
  }

  function next() {
    hush()
    let q = queue
    if (status === 'wrong') q = [...queue, { ...ex, key: ex.key + '+' }] // try it again at the end
    else doneKeys.current.add(ex.key.replace(/\++$/, ''))
    setPicked(null); setBuilt([]); setHeard(''); setMicHint(''); setStatus('answering')
    if (idx + 1 >= q.length) {
      const firstTry = lesson.filter((x) => !missed.current.has(x.key)).length
      const r: LessonResult = {
        xp: lessonXp(total, firstTry), total, firstTry,
        seconds: Math.round((Date.now() - started.current) / 1000),
        spoken: spoken.current,
        practised: [...practised.current].map(([id, ok]) => ({ id, ok })),
      }
      playComplete()
      setResult(r)
      onFinish(r)
      return
    }
    setQueue(q)
    setIdx(idx + 1)
  }

  function skipSpeaking() {
    // "Can't speak now": no penalty, the item just counts as done.
    setStatus('right')
  }

  function toggleMic() {
    if (ex.kind !== 'speak') return
    setMicHint('')
    if (listening) { recRef.current?.stop(); return }
    const rec = getRecognition()
    if (!rec) { setMicHint('这个浏览器不能语音识别。大声读一遍，然后点「我读出来了」。'); return }
    recRef.current = rec
    let text = ''
    const watchdog = window.setTimeout(() => {
      if (!text) setMicHint(isChromeNotEdge()
        ? 'Chrome 的语音识别要连 Google，可能连不上。换 Edge，或者读完点「我读出来了」。'
        : '识别没反应。读完点「我读出来了」也行。')
    }, 7000)
    rec.onstart = () => setListening(true)
    rec.onresult = (ev) => {
      let all = ''
      for (let i = 0; i < ev.results.length; i++) all += ev.results[i][0].transcript
      text = all
      setHeard(all)
    }
    rec.onerror = (ev) => { if (ev.error === 'not-allowed') setMicHint('麦克风权限被拒了，在地址栏允许后再试。') }
    rec.onend = () => {
      window.clearTimeout(watchdog)
      setListening(false)
      if (!text) return
      const ok = saidTerm(text, ex.term)
      if (ok) spoken.current.push(ex.exprId)
      grade(ok)
    }
    try { rec.start() } catch { setMicHint('麦克风启动失败，检查权限后再试。') }
  }

  const speakerName = (id?: string) => cast.find((c) => c.id === id)?.name

  return (
    <div className={`screen lesson${status !== 'answering' ? ' answered' : ''}`}>
      <div className="lesson-top">
        <button className="close-btn" aria-label="退出本课" onClick={() => { hush(); onClose() }}><CloseIcon /></button>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={doneKeys.current.size} aria-label="本课进度">
          <span style={{ width: `${Math.max(4, progress * 100)}%` }} />
        </div>
        <button className="sound-btn" aria-pressed={sound} aria-label={sound ? '关掉音效' : '打开音效'}
          onClick={() => { setSoundOn(!sound); setSound(!sound) }}><SoundIcon on={sound} /></button>
      </div>
      {combo >= 3 && status === 'right' && <div className="combo" role="status"><FlameIcon size={16} />连对 {combo} 题！</div>}

      <h2 className="lesson-q zh">{mode === 'drill' && ex.kind === 'meaning' ? '这个词是什么意思？' : TITLE[ex.kind]}</h2>

      {ex.kind === 'meaning' && (
        <div className="lesson-prompt">
          <button className="say-btn" aria-label="朗读" onClick={() => say(ex.speakText)}><SpeakerIcon /></button>
          <div><div className="lesson-term zh">{ex.prompt}</div><div className="lesson-pin">{ex.pinyin}</div></div>
        </div>
      )}
      {ex.kind === 'term' && <div className="lesson-prompt"><div className="lesson-en">“{ex.prompt}”</div></div>}
      {ex.kind === 'cloze' && (
        <div className="lesson-bubble">
          {ex.speaker && <CharacterAvatar id={ex.speaker} name={speakerName(ex.speaker)} size={52} />}
          <div className="bubble">
            <div className="zh lesson-line">{ex.before}<span className={`blank${picked !== null ? ' filled' : ''}`}>{picked !== null ? ex.options[picked] : '　　　'}</span>{ex.after}</div>
            <div className="lesson-sub">{ex.en}</div>
          </div>
        </div>
      )}
      {ex.kind === 'listen' && (
        <div className="lesson-listen">
          <button className="say-big" aria-label="再听一遍" onClick={() => say(ex.speakText, ex.speaker)}><SpeakerIcon size={34} /></button>
          <button className="say-slow" aria-label="慢速再听" onClick={() => say(ex.speakText, ex.speaker, 0.65)}>慢速</button>
        </div>
      )}
      {ex.kind === 'line' && (
        <div className="lesson-bubble">
          {ex.speaker && <CharacterAvatar id={ex.speaker} name={speakerName(ex.speaker)} size={52} />}
          <button className="bubble" onClick={() => say(ex.speakText, ex.speaker)}>
            <div className="zh lesson-line">{ex.prompt}</div>
          </button>
        </div>
      )}
      {ex.kind === 'order' && (
        <>
          <div className="lesson-bubble">
            {ex.speaker && <CharacterAvatar id={ex.speaker} name={speakerName(ex.speaker)} size={52} />}
            <div className="bubble"><div className="lesson-en">{ex.en}</div></div>
          </div>
          <div className="order-answer" aria-label="你的句子">
            {built.map((ti, i) => (
              <button key={i} className="tile zh" disabled={status !== 'answering'} onClick={() => setBuilt(built.filter((_, j) => j !== i))}>{ex.tiles[ti]}</button>
            ))}
          </div>
          <div className="order-bank">
            {ex.tiles.map((t, ti) => (
              <button key={ti} className={`tile zh${built.includes(ti) ? ' used' : ''}`} disabled={built.includes(ti) || status !== 'answering'}
                onClick={() => setBuilt([...built, ti])}>{t}</button>
            ))}
          </div>
        </>
      )}
      {ex.kind === 'speak' && (
        <div className="lesson-speak">
          <button className="bubble" onClick={() => say(ex.text)}>
            <div className="zh lesson-line">{highlight(ex.text, ex.term)}</div>
            <div className="lesson-sub">{ex.en}</div>
          </button>
          <button className={`mic-big${listening ? ' on' : ''}`} aria-label={listening ? '停止' : '开始说'} onClick={toggleMic} disabled={status !== 'answering'}>
            <MicIcon size={34} />
          </button>
          {heard && <div className="heard zh">听到：{heard}</div>}
          {micHint && <div className="mic-hint">{micHint}</div>}
          {status === 'answering' && (
            <div className="speak-alt">
              <button className="link-btn" onClick={() => { spoken.current.push(ex.exprId); grade(true) }}>我读出来了</button>
              <button className="link-btn" onClick={skipSpeaking}>现在不方便说</button>
            </div>
          )}
        </div>
      )}

      {'options' in ex && (
        <div className={`choices${ex.kind === 'meaning' || ex.kind === 'line' ? ' en' : ' zh'}`}>
          {ex.options.map((o, i) => {
            const state = status === 'answering' ? (picked === i ? ' picked' : '')
              : i === ex.answer ? ' right' : picked === i ? ' wrong' : ' dim'
            return (
              <button key={i} className={`choice${state}`} disabled={status !== 'answering'} onClick={() => setPicked(i)}>
                <span className="choice-n">{i + 1}</span><span className="choice-t">{o}</span>
              </button>
            )
          })}
        </div>
      )}

      <div className="lesson-spacer" />
      {status === 'answering' ? (
        ex.kind !== 'speak' && <button className="btn green block lesson-check" disabled={!canCheck} onClick={check}>检查</button>
      ) : (
        <div className={`feedback ${status}`} role="alert">
          <div className="feedback-head">{status === 'right' ? praise(combo) : '正确答案：'}</div>
          {status === 'wrong' && <div className="feedback-answer zh">{answerText(ex)}</div>}
          {status === 'wrong' && 'en' in ex && ex.kind !== 'order' && <div className="feedback-en">{ex.en}</div>}
          <button className={`btn block ${status === 'right' ? 'green' : 'red'}`} onClick={next}>{status === 'right' ? '继续' : '知道了'}</button>
        </div>
      )}
    </div>
  )
}

function praise(combo: number) {
  const words = ['答对了！', '太棒了！', '漂亮！', '没错！', '厉害！']
  return words[combo % words.length]
}

function answerText(ex: Exercise): string {
  if (ex.kind === 'order') return ex.answer.join('')
  if (ex.kind === 'speak') return ex.text
  if (ex.kind === 'cloze') return ex.before + ex.options[ex.answer] + ex.after
  return ex.options[ex.answer]
}

function highlight(text: string, term: string) {
  const at = text.indexOf(term)
  if (at < 0) return text
  return <>{text.slice(0, at)}<mark className="term-mark">{term}</mark>{text.slice(at + term.length)}</>
}

function Finish({ cast, mode, r, streak, onMission, onHome }: { cast: CastMember[]; mode: 'lesson' | 'review' | 'drill'; r: LessonResult; streak: number; onMission?(): void; onHome(): void }) {
  const acc = Math.round((r.firstTry / Math.max(r.total, 1)) * 100)
  const mins = Math.floor(r.seconds / 60)
  const secs = String(r.seconds % 60).padStart(2, '0')
  return (
    <div className="screen center lesson-finish">
      <div className="confetti" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}</div>
      {cast[0] ? <CharacterAvatar id={cast[0].id} name={cast[0].name} mood="smug" size={120} /> : <TrophyIcon size={110} />}
      <h1 className="finish-title zh">{mode === 'review' ? '复盘完成！' : mode === 'drill' ? '这组词学完了！' : '本课完成！'}</h1>
      <p className="screen-sub">{acc === 100 ? '全对，一题没错！' : '错的题已经帮你再练了一遍。'}</p>
      <div className="stat-row">
        <div className="stat yellow"><b>总经验</b><span>+{r.xp} XP</span></div>
        <div className="stat green"><b>{acc === 100 ? '完美' : '正确率'}</b><span>{acc}%</span></div>
        <div className="stat sky"><b>用时</b><span>{mins}:{secs}</span></div>
      </div>
      {streak > 0 && <p className="streak-line"><FlameIcon size={18} />连续学习 {streak} 天</p>}
      <div className="lesson-spacer" />
      {onMission
        ? <><button className="btn green block" onClick={onMission}><MicIcon size={20} />去开口任务</button>
          <button className="link-btn" onClick={onHome}>回首页</button></>
        : <button className="btn green block" onClick={onHome}>继续</button>}
    </div>
  )
}
