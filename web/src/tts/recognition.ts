// Browser speech recognition (Edge works; Chrome needs Google, which Clarine's network blocks).

export interface RecognitionLike {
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

export function getRecognition(): RecognitionLike | null {
  const w = window as unknown as { SpeechRecognition?: new () => RecognitionLike; webkitSpeechRecognition?: new () => RecognitionLike }
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition
  if (!Ctor) return null
  try {
    const rec = new Ctor()
    rec.lang = 'zh-CN'
    rec.interimResults = true
    // Android repeats itself in continuous mode; there listen() starts it again after every pause.
    rec.continuous = !/Android/.test(navigator.userAgent)
    return rec
  } catch {
    return null // some Chromium builds construct but cannot run
  }
}

export function isChromeNotEdge() {
  const ua = navigator.userAgent
  return /Chrome\//.test(ua) && !/Edg\//.test(ua)
}
