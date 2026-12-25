import { useEffect, useRef, useState } from 'react'
import { CastMember, Expression } from '../types'
import { gradeSpoken, lessonXp, sameText, termInSentence } from '../lesson/build.mjs'
import { faceFor } from '../lesson/faces.mjs'
import type { Exercise } from '../lesson/build.mjs'
import { playComplete, playCorrect, playWrong, setSoundOn, soundOn } from '../lesson/sfx'
import { assignVoices, zhVoices } from '../tts/voices'
import { playRecordedLine, playRecordedText, stopRecordedLine } from '../tts/recordings'
import { getRecognition, isChromeNotEdge } from '../tts/recognition'
import { listen, Listening } from '../tts/listen.mjs'
import { CharacterBust, Scene } from '../components/CharacterAvatar'
import { CloseIcon, FlameIcon, MicIcon, SoundIcon, SpeakerIcon, TrophyIcon } from '../components/Icons'

// Duolingo-style lesson after each episode: bite-size exercises built from the
// episode's own lines (web/src/lesson/build.mjs), asked by the characters who
// said them, instant right/wrong feedback with a usage note,
// wrong answers come back at the end, XP on the finish screen.

export interface LessonResult { xp: number; total: number; firstTry: number; seconds: number; spoken: string[]; practised: { id: string; ok: boolean }[] }

interface Props {
  items: Exercise[]          // from buildLesson (after an episode) or buildReview (due expressions)
  cast: CastMember[]         // for voices and speaker avatars
  notes: Record<string, Expression> // usage notes for the feedback sheet
  seriesId?: string          // lesson only: the show's backdrop
  mode?: 'lesson' | 'review' | 'drill'
  streak: number
  onClose(): void
  onFinish(r: LessonResult): void
  onMission?(): void         // lesson only: go on to the speaking mission
  onHome(): void
}

// The question on top; with a speaker it is about what they said in the story.
function question(ex: Exercise, who: string | undefined, drill: boolean): string {
  switch (ex.kind) {
    case 'meaning': return who ? `${who}说的这个表达是什么意思？` : drill ? '这个词是什么意思？' : '这个表达是什么意思？'
    case 'term': return '用中文怎么说？'
    case 'cloze': return who ? `${who}用了哪个词？` : '选词填空'
    case 'listen': return who ? `${who}说的是哪一句？` : '你听到的是哪一句？'
    case 'line': return who ? `${who}这句话是什么意思？` : '这句话是什么意思？'
    case 'order': return who ? `${who}这句话是怎么说的？` : '把这句话拼出来'
    case 'speak': return '轮到你了，大声说出来'
  }
}

type Status = 'answering' | 'right' | 'wrong'

export function Lesson({ items, cast, notes, seriesId, mode = 'lesson', streak, onClose, onFinish, onMission, onHome }: Props) {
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
  const mic = useRef<Listening | null>(null)
  const voices = useRef<ReturnType<typeof assignVoices>>({})

  const ex = queue[idx]
  const total = lesson.length
  const progress = doneKeys.current.size / total

  useEffect(() => {
    const load = () => { if (zhVoices().length) voices.current = assignVoices(cast) }
    load()
    window.speechSynthesis?.addEventListener?.('voiceschanged', load)
    return () => { window.speechSynthesis?.removeEventListener?.('voiceschanged', load); hush(); dropMic() }
  }, [cast])

  // Story lines, words and examples play in the characters' recorded voices; the device voice is the fallback.
  function say(text?: string, speaker?: string, rate = 1) {
    if (!text) return
    hush()
    const line = speaker ? playRecordedLine(text, speaker, rate) : Promise.resolve(false)
    line.then((played) => played || playRecordedText(text, rate))
      .then((played) => { if (!played) sayWithDevice(text, speaker, rate) })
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

  if (result) return <Finish cast={cast} seriesId={seriesId} mode={mode} r={result} streak={streak} onMission={onMission} onHome={onHome} />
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

  function saidIt() {
    dropMic()
    if (ex.kind === 'speak') spoken.current.push(ex.exprId)
    grade(true)
  }

  function skipSpeaking() {
    dropMic()
    // "Can't speak now": no penalty, the item just counts as done.
    setStatus('right')
  }

  function dropMic() {
    const m = mic.current
    mic.current = null
    m?.stop()
  }

  function toggleMic() {
    if (ex.kind !== 'speak') return
    setMicHint('')
    if (listening) { mic.current?.stop(); return }
    const rec = getRecognition()
    if (!rec) { setMicHint('这个浏览器不能语音识别。大声读一遍，然后点「我读出来了」。'); return }
    hush() // or the microphone hears the example
    setHeard('')
    let started = false
    const watchdog = window.setTimeout(() => {
      if (!started) setMicHint(isChromeNotEdge()
        ? 'Chrome 的语音识别要连 Google，可能连不上。换 Edge，或者读完点「我读出来了」。'
        : '识别没反应。读完点「我读出来了」也行。')
    }, 7000)
    let session: Listening | null = null
    try {
      session = mic.current = listen(rec, {
        isComplete: (text) => sameText(text, ex.text),
        onStart: () => setListening(true),
        onText: (text) => { started = true; setMicHint(''); setHeard(text) },
        onError: (code) => { if (code === 'not-allowed') setMicHint('麦克风权限被拒了，在地址栏允许后再试。') },
        onEnd: (text) => {
          window.clearTimeout(watchdog)
          setListening(false)
          if (!text || mic.current !== session) return // nothing heard, or they moved on
          const verdict = gradeSpoken(text, ex.text, ex.term)
          if (verdict === 'partial') { setMicHint('没听全，不算错。再点一下，从头说一遍。'); return }
          const ok = verdict === 'right'
          if (ok) spoken.current.push(ex.exprId)
          grade(ok)
        },
      })
    } catch { window.clearTimeout(watchdog); setMicHint('麦克风启动失败，检查权限后再试。') }
  }

  const who = cast.find((c) => c.id === ex.speaker)?.name
  const note = 'exprId' in ex ? notes[ex.exprId] : undefined
  // 放鸽子 is written 放我鸽子 in this sentence: say so, or the card looks like a mistake.
  const form = ex.kind === 'speak' ? termInSentence(ex.text, ex.term) : null
  const splitForm = ex.kind === 'speak' && form !== ex.term ? form : null
  const short = (ex.kind === 'cloze' || ex.kind === 'term') && ex.options.every((o) => o.length <= 6)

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

      <h2 className="lesson-q">{question(ex, who, mode === 'drill')}</h2>

      <div className={`panel${ex.speaker ? ' with-face' : ''}`}>
        {ex.speaker && <CharacterBust key={ex.speaker} id={ex.speaker} name={who} mood={status === 'right' ? 'laughing' : status === 'wrong' ? 'shocked' : faceFor(ex.speakText)} />}
        <div className="panel-text">
          {ex.kind === 'meaning' && <><div className="lesson-term zh">{ex.prompt}</div><div className="lesson-pin">{ex.pinyin}</div></>}
          {ex.kind === 'term' && <div className="lesson-en">{ex.prompt}</div>}
          {ex.kind === 'order' && <div className="lesson-en">{ex.en}</div>}
          {ex.kind === 'line' && <div className="zh lesson-line">{ex.prompt}</div>}
          {ex.kind === 'cloze' && <>
            <div className="zh lesson-line">{ex.before}<span className={`blank${picked !== null ? ' filled' : ''}`}>{picked !== null ? ex.options[picked] : '　　　'}</span>{ex.after}</div>
            <div className="lesson-sub">{ex.en}</div>
          </>}
          {ex.kind === 'speak' && <>
            <div className="zh lesson-line">{highlight(ex.text, termInSentence(ex.text, ex.term))}</div>
            <div className="lesson-sub">{ex.en}</div>
          </>}
          {ex.kind === 'listen' && (
            <div className="lesson-listen">
              <button className="say-big" aria-label="再听一遍" onClick={() => say(ex.speakText, ex.speaker)}><SpeakerIcon size={30} /></button>
              <button className="say-slow" aria-label="慢速再听" onClick={() => say(ex.speakText, ex.speaker, 0.65)}>慢速</button>
            </div>
          )}
          {(ex.kind === 'meaning' || ex.kind === 'line' || ex.kind === 'speak') && (
            <button className="say-btn" aria-label="朗读" onClick={() => say(ex.speakText, ex.speaker)}><SpeakerIcon />听一下</button>
          )}
        </div>
      </div>

      {ex.kind === 'order' && (
        <>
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
          <button className={`mic-big${listening ? ' on' : ''}`} aria-label={listening ? '停止' : '开始说'} onClick={toggleMic} disabled={status !== 'answering'}>
            <MicIcon size={34} />
          </button>
          {heard && <div className="heard zh">听到：{heard}</div>}
          {listening && !micHint && <div className="mic-hint">在听……说完会自动停</div>}
          {micHint && <div className="mic-hint">{micHint}</div>}
          {status === 'answering' && (
            <div className="speak-alt">
              <button className="link-btn" onClick={saidIt}>我读出来了</button>
              <button className="link-btn" onClick={skipSpeaking}>现在不方便说</button>
            </div>
          )}
        </div>
      )}

      {'options' in ex && (
        <div className={`choices${ex.kind === 'meaning' || ex.kind === 'line' ? ' en' : ' zh'}${short ? ' grid' : ''}`}>
          {ex.options.map((o, i) => {
            const state = status === 'answering' ? (picked === i ? ' picked' : '')
              : i === ex.answer ? ' right' : picked === i ? ' wrong' : ' dim'
            return (
              <button key={i} className={`choice${state}`} disabled={status !== 'answering'} onClick={() => setPicked(i)}>
                <span className="choice-t">{o}</span>
              </button>
            )
          })}
        </div>
      )}

      <div className="lesson-spacer" />
      {status === 'answering' ? (
        ex.kind !== 'speak' && <button className="btn main block lesson-check" disabled={!canCheck} onClick={check}>检查</button>
      ) : (
        <div className={`feedback ${status}`} role="alert">
          <div className="feedback-head">{status === 'right' ? praise(combo) : '正确答案：'}</div>
          {status === 'wrong' && <div className="feedback-answer zh">{answerText(ex)}</div>}
          {status === 'wrong' && 'en' in ex && ex.kind !== 'order' && <div className="feedback-en">{ex.en}</div>}
          {note && (
            <div className="feedback-note">
              <b className="zh">{note.term}</b><span>{note.pinyin}</span>
              {splitForm && <p>In this sentence: <span className="zh">{splitForm}</span></p>}
              <p>{ex.kind === 'meaning' && status === 'wrong' ? '' : `${note.meaningEn}. `}{note.usageNote}</p>
            </div>
          )}
          <button className="btn block main" onClick={next}>{status === 'right' ? '继续' : '知道了'}</button>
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

function highlight(text: string, term: string | null) {
  if (!term) return text
  const at = text.indexOf(term)
  return <>{text.slice(0, at)}<mark className="term-mark">{term}</mark>{text.slice(at + term.length)}</>
}

function Finish({ cast, seriesId, mode, r, streak, onMission, onHome }: { cast: CastMember[]; seriesId?: string; mode: 'lesson' | 'review' | 'drill'; r: LessonResult; streak: number; onMission?(): void; onHome(): void }) {
  const acc = Math.round((r.firstTry / Math.max(r.total, 1)) * 100)
  const mins = Math.floor(r.seconds / 60)
  const secs = String(r.seconds % 60).padStart(2, '0')
  return (
    <div className="screen center lesson-finish">
      <div className="confetti" aria-hidden="true">{Array.from({ length: 18 }, (_, i) => <i key={i} style={{ ['--i' as string]: i }} />)}</div>
      {seriesId ? <Scene seriesId={seriesId} still cast={cast.map((c) => ({ id: c.id, name: c.name, mood: 'laughing' }))} /> : <TrophyIcon size={96} />}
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
        ? <><button className="btn main block" onClick={onMission}><MicIcon size={20} />去开口任务</button>
          <button className="link-btn" onClick={onHome}>回首页</button></>
        : <button className="btn main block" onClick={onHome}>继续</button>}
    </div>
  )
}
