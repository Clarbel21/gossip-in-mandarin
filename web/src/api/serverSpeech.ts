import { useEffect, useRef, useState } from 'react'

export function useServerSpeech(onText: (text: string) => void, onError: (message: string) => void) {
  const [available, setAvailable] = useState(false)
  const [phase, setPhase] = useState<'idle' | 'starting' | 'recording' | 'uploading'>('idle')
  const recorder = useRef<MediaRecorder | null>(null)
  const alive = useRef(false)
  const timer = useRef<number>()
  const upload = useRef<AbortController>()

  useEffect(() => {
    alive.current = true
    const capability = new AbortController()
    if (import.meta.env.VITE_STATIC !== '1' && typeof navigator.mediaDevices?.getUserMedia === 'function' &&
        typeof MediaRecorder !== 'undefined') {
      fetch('/api/stt', { signal: capability.signal })
        .then((res) => res.ok ? res.json() : null)
        .then((data) => { if (!capability.signal.aborted) setAvailable(data?.available === true) })
        .catch(() => {})
    }
    return () => {
      alive.current = false
      capability.abort()
      upload.current?.abort()
      window.clearTimeout(timer.current)
      const current = recorder.current
      if (current) {
        current.onstop = null
        current.ondataavailable = null
        current.onerror = null
        if (current.state !== 'inactive') current.stop()
        current.stream.getTracks().forEach((track) => track.stop())
        recorder.current = null
      }
    }
  }, [])

  async function toggle() {
    const current = recorder.current
    if (current?.state === 'recording') { current.stop(); return }
    if (phase !== 'idle') return
    const supported = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']
      .find((format) => MediaRecorder.isTypeSupported(format))
    if (!supported) { onError('此浏览器不支持备用录音格式。'); return }
    setPhase('starting')
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current) { stream.getTracks().forEach((track) => track.stop()); return }
      const recording = new MediaRecorder(stream, { mimeType: supported })
      recorder.current = recording
      const chunks: Blob[] = []
      const release = () => {
        window.clearTimeout(timer.current)
        recording.stream.getTracks().forEach((track) => track.stop())
        recorder.current = null
      }
      recording.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data) }
      recording.onerror = () => {
        recording.onstop = null
        release()
        if (alive.current) { setPhase('idle'); onError('备用录音失败，请重试。') }
      }
      recording.onstop = async () => {
        release()
        if (!alive.current) return
        const audio = new Blob(chunks, { type: recording.mimeType || supported })
        if (!audio.size) { setPhase('idle'); onError('没录到声音，请再试一次。'); return }
        setPhase('uploading')
        const controller = new AbortController()
        upload.current = controller
        try {
          const result = await fetch('/api/stt', {
            method: 'POST', headers: { 'Content-Type': audio.type }, body: audio, signal: controller.signal,
          })
          if (!result.ok) throw new Error(String(result.status))
          const data = await result.json()
          if (typeof data.text !== 'string' || !data.text.trim()) {
            if (alive.current && !controller.signal.aborted) onError('没有识别出文字，可以重录或打字。')
          } else if (alive.current && !controller.signal.aborted) onText(data.text)
        } catch {
          if (alive.current && !controller.signal.aborted) onError('服务器识别暂时不可用，可以重录或打字。')
        } finally {
          if (upload.current === controller) upload.current = undefined
          if (alive.current && !controller.signal.aborted) setPhase('idle')
        }
      }
      recording.start()
      setPhase('recording')
      timer.current = window.setTimeout(() => {
        if (recording.state === 'recording') recording.stop()
      }, 30_000)
    } catch {
      stream?.getTracks().forEach((track) => track.stop())
      recorder.current = null
      if (alive.current) { setPhase('idle'); onError('无法开启麦克风，请检查浏览器权限。') }
    }
  }
  return { available, phase, toggle }
}
