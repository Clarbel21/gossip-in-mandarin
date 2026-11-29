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

export interface PlayerState {
  idx: number
  playing: boolean
  paused: boolean
  rate: number
  supported: boolean
  voices: Record<string, ZhVoice | null>
  voiceLabel: string
}

export function usePlayer(episode: EpisodeV2) {
  const [state, setState] = useState<PlayerState>({
    idx: -1, playing: false, paused: false, rate: 1,
    supported: typeof window !== 'undefined' && 'speechSynthesis' in window,
    voices: {}, voiceLabel: '',
  })
  const session = useRef(0)
  const voicesRef = useRef<Record<string, ZhVoice | null>>({})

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
    window.speechSynthesis?.cancel()
    setState((s) => ({ ...s, playing: false, paused: false, idx: -1 }))
  }, [])

  const speakFrom = useCallback((start: number, rate: number) => {
    if (!('speechSynthesis' in window)) return
    stop()
    const mySession = session.current
    setState((s) => ({ ...s, playing: true, paused: false }))

    const speakOne = (i: number) => {
      if (mySession !== session.current) return
      if (i >= episode.lines.length) {
        setState((s) => ({ ...s, playing: false, paused: false, idx: -1 }))
        return
      }
      const line = episode.lines[i]
      setState((s) => ({ ...s, idx: i }))
      const u = new SpeechSynthesisUtterance(line.text)
      u.lang = 'zh-CN'
      const v = voicesRef.current[line.speaker]
      if (v) { u.voice = v.voice; u.lang = v.lang }
      u.rate = rate
      u.onend = () => {
        if (mySession !== session.current) return
        const pause = Number(line.pauseAfterMs) || 0
        if (pause > 0) setTimeout(() => { if (mySession === session.current) speakOne(i + 1) }, pause)
        else speakOne(i + 1)
      }
      u.onerror = () => { if (mySession === session.current) { setState((s) => ({ ...s, playing: false, paused: false, idx: -1 })) } }
      // Chrome ignores speak() called in the same tick as cancel()
      setTimeout(() => { if (mySession === session.current) window.speechSynthesis.speak(u) }, 60)
    }
    speakOne(Math.max(0, Math.min(start, episode.lines.length - 1)))
  }, [episode, stop])

  const playAll = useCallback((rate = state.rate) => speakFrom(0, rate), [speakFrom, state.rate])
  const playLine = useCallback((i: number, rate = state.rate) => speakFrom(i, rate), [speakFrom, state.rate])

  const setRate = useCallback((rate: number) => {
    setState((s) => ({ ...s, rate }))
    if (state.playing) speakFrom(state.idx, rate)
  }, [state.playing, state.idx, speakFrom])

  const pause = useCallback(() => {
    window.speechSynthesis?.pause()
    setState((s) => ({ ...s, paused: true }))
  }, [])

  const resume = useCallback(() => {
    window.speechSynthesis?.resume()
    setState((s) => ({ ...s, paused: false }))
  }, [])

  useEffect(() => () => { session.current += 1; window.speechSynthesis?.cancel() }, [episode])

  return { state, playAll, playLine, stop, pause, resume, setRate }
}
