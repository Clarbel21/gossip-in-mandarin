import { useCallback, useEffect, useRef, useState } from 'react'
import { EpisodeV2 } from '../types'
import { assignVoices, zhVoices, ZhVoice } from './voices'

// Ported from public/app.js's Player (TTS with segment replay, rate, dramatic
// pauses, session guard against stale onend) — adapted for dialogue: each
// segment speaks with its SPEAKER's voice (cast[].voice names the Azure
// neural voice; browser TTS assigns a distinct ranked zh voice per speaker),
// so the gossip sounds like people talking, not one narrator.
// Server-side Azure synthesis is not wired in the new frontend yet: the old
// /api/tts takes ONE voice per request; multi-voice needs a T0.5 decision.
//
// Stall resistance (fix for "episode stops mid-story"):
// 1. Chromium's synthesis silently freezes a long utterance after ~15s of
//    continuous speech (no onend, no onerror). A per-line watchdog estimates
//    the line's duration; if the line is still "playing" past it, the engine
//    is cancelled and the line retried (up to 2×), then skipped.
// 2. The established companion workaround: while actively speaking, call
//    speechSynthesis.resume() every few seconds — a no-op when not frozen.
//    It never fires while the user paused on purpose.
// 3. A single utterance error no longer kills the episode: retry the line,
//    then continue with the next one.

export interface PlayerState {
  idx: number
  playing: boolean
  paused: boolean
  rate: number
  supported: boolean
  voices: Record<string, ZhVoice | null>
  voiceLabel: string
}

const MAX_ATTEMPTS = 3 // 1 normal + 2 stall/error retries per line

export function usePlayer(episode: EpisodeV2) {
  const [state, setState] = useState<PlayerState>({
    idx: -1, playing: false, paused: false, rate: 1,
    supported: typeof window !== 'undefined' && 'speechSynthesis' in window,
    voices: {}, voiceLabel: '',
  })
  const session = useRef(0)
  const voicesRef = useRef<Record<string, ZhVoice | null>>({})
  const playingRef = useRef(false)
  const pausedRef = useRef(false)
  const lineTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const resumeTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  const clearTimers = () => {
    if (lineTimer.current) { clearTimeout(lineTimer.current); lineTimer.current = null }
    if (resumeTimer.current) { clearInterval(resumeTimer.current); resumeTimer.current = null }
  }

  useEffect(() => {
    // Chrome may load voices asynchronously.
    const load = () => {
      if (zhVoices().length && Object.keys(voicesRef.current).length === 0) {
        voicesRef.current = assignVoices(episode.cast)
        setState((s) => ({
          ...s, voices: voicesRef.current,
          voiceLabel: episode.cast.map((c) => `${c.name} → ${voicesRef.current[c.id]?.name ?? '默认'}`).join(' · '),
        }))
      }
    }
    load()
    window.speechSynthesis?.addEventListener?.('voiceschanged', load)
    return () => { window.speechSynthesis?.removeEventListener?.('voiceschanged', load) }
  }, [episode])

  const stop = useCallback(() => {
    session.current += 1
    clearTimers()
    window.speechSynthesis?.cancel()
    playingRef.current = false
    pausedRef.current = false
    setState((s) => ({ ...s, playing: false, paused: false, idx: -1 }))
  }, [])

  // Chromium freeze workaround — see header comment. Refs only, so the
  // interval never works against a stale closure.
  const startResumeWatchdog = () => {
    if (resumeTimer.current) return
    resumeTimer.current = setInterval(() => {
      if (!playingRef.current || pausedRef.current) return
      const s = window.speechSynthesis
      if (s && (s.speaking || s.pending)) s.resume()
    }, 7000)
  }

  const speakFrom = useCallback((start: number, rate: number) => {
    if (!('speechSynthesis' in window)) return
    session.current += 1
    const mySession = session.current
    clearTimers()
    window.speechSynthesis.cancel()
    playingRef.current = true
    pausedRef.current = false
    setState((s) => ({ ...s, playing: true, paused: false }))

    const speakOne = (i: number, attempt: number) => {
      if (mySession !== session.current) return
      if (i >= episode.lines.length) {
        clearTimers()
        playingRef.current = false
        setState((s) => ({ ...s, playing: false, paused: false, idx: -1 }))
        return
      }
      const line = episode.lines[i]
      setState((s) => ({ ...s, idx: i }))
      const u = new SpeechSynthesisUtterance(line.text)
      u.lang = 'zh-CN'
      const v = voicesRef.current[line.speaker]
      if (v) { u.voice = v.voice; u.lang = v.lang; u.pitch = v.pitch ?? 1 }
      u.rate = rate

      // per-utterance guard: cancel()/retry must not let the OLD utterance's
      // onend/onerror advance the chain on top of the retry
      const token = { cancelled: false }
      const settle = () => {
        token.cancelled = true
        if (lineTimer.current) { clearTimeout(lineTimer.current); lineTimer.current = null }
      }

      const advance = (pauseMs: number) => {
        if (mySession !== session.current) return
        if (pauseMs > 0) {
          lineTimer.current = setTimeout(() => {
            if (mySession === session.current) speakOne(i + 1, 0)
          }, pauseMs)
        } else {
          speakOne(i + 1, 0)
        }
      }

      u.onend = () => {
        if (token.cancelled || mySession !== session.current) return
        settle()
        advance(Number(line.pauseAfterMs) || 0)
      }
      u.onerror = () => {
        if (token.cancelled || mySession !== session.current) return
        settle()
        window.speechSynthesis.cancel()
        if (attempt + 1 < MAX_ATTEMPTS) {
          setTimeout(() => { if (mySession === session.current) speakOne(i, attempt + 1) }, 150)
        } else {
          advance(0) // skip a permanently broken line instead of dying
        }
      }
      // stall watchdog: Chromium can freeze a long utterance without firing
      // onend/onerror at all. Estimate: ~700ms per char, scaled by rate,
      // with a generous floor.
      // While the user has paused on purpose the line is not stalled:
      // re-arm instead of cancelling/skipping (otherwise a long pause would
      // silently walk through the episode).
      const estMs = Math.max(15000, (line.text.length * 700) / rate + 8000)
      const onStall = () => {
        if (token.cancelled || mySession !== session.current) return
        if (pausedRef.current) { lineTimer.current = setTimeout(onStall, estMs); return }
        settle()
        window.speechSynthesis.cancel()
        if (attempt + 1 < MAX_ATTEMPTS) {
          setTimeout(() => { if (mySession === session.current) speakOne(i, attempt + 1) }, 150)
        } else {
          advance(0)
        }
      }
      lineTimer.current = setTimeout(onStall, estMs)

      // Chrome ignores speak() called in the same tick as cancel()
      setTimeout(() => {
        if (mySession !== session.current) return
        startResumeWatchdog()
        window.speechSynthesis.speak(u)
      }, 60)
    }
    speakOne(Math.max(0, Math.min(start, episode.lines.length - 1)), 0)
  }, [episode, stop])

  const playAll = useCallback((rate = state.rate) => speakFrom(0, rate), [speakFrom, state.rate])
  const playLine = useCallback((i: number, rate = state.rate) => speakFrom(i, rate), [speakFrom, state.rate])

  const setRate = useCallback((rate: number) => {
    setState((s) => ({ ...s, rate }))
    if (state.playing) speakFrom(state.idx, rate)
  }, [state.playing, state.idx, speakFrom])

  const pause = useCallback(() => {
    pausedRef.current = true
    window.speechSynthesis?.pause()
    setState((s) => ({ ...s, paused: true }))
  }, [])

  const resume = useCallback(() => {
    pausedRef.current = false
    window.speechSynthesis?.resume()
    setState((s) => ({ ...s, paused: false }))
  }, [])

  useEffect(() => {
    return () => {
      session.current += 1
      clearTimers()
      window.speechSynthesis?.cancel()
    }
  }, [episode])

  useScreenAwake(state.playing && !state.paused)

  return { state, playAll, playLine, stop, pause, resume, setRate }
}

// Phones stop speech synthesis when the screen locks, which cut episodes off
// mid-story. Keep the screen on while an episode is actually playing.
type WakeLock = { release(): Promise<void> }
function useScreenAwake(active: boolean) {
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeLock> } }
    if (!active || !nav.wakeLock) return
    let lock: WakeLock | null = null
    let alive = true
    const acquire = () => {
      if (document.visibilityState !== 'visible') return
      nav.wakeLock?.request('screen').then((l) => {
        if (alive) lock = l
        else l.release().catch(() => {})
      }).catch(() => {})
    }
    acquire()
    // the lock is dropped whenever the app goes to the background; take it again on return
    document.addEventListener('visibilitychange', acquire)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', acquire)
      lock?.release().catch(() => {})
    }
  }, [active])
}
