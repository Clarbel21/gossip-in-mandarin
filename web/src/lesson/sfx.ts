// Answer sounds, made in the browser with Web Audio (no sound files, no CDN),
// plus a short vibration on phones that support it.

let ctx: AudioContext | null = null
const MUTE_KEY = 'gim:sound-off'

export function soundOn(): boolean {
  try { return localStorage.getItem(MUTE_KEY) !== '1' } catch { return true }
}
export function setSoundOn(on: boolean) {
  try { if (on) localStorage.removeItem(MUTE_KEY); else localStorage.setItem(MUTE_KEY, '1') } catch { /* ignore */ }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.18) {
  if (!ctx) return
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.value = freq
  const t = ctx.currentTime + start
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(gain, t + 0.015)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(ctx.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

function ready(): boolean {
  if (!soundOn()) return false
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return false
    ctx = ctx ?? new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    return true
  } catch { return false }
}

function buzz(pattern: number | number[]) {
  try { navigator.vibrate?.(pattern) } catch { /* iOS has no vibrate */ }
}

export function playCorrect() {
  buzz(12)
  if (!ready()) return
  tone(784, 0, 0.12, 'triangle')
  tone(1175, 0.09, 0.22, 'triangle')
}

export function playWrong() {
  buzz([30, 40, 30])
  if (!ready()) return
  tone(220, 0, 0.18, 'square', 0.07)
  tone(185, 0.12, 0.25, 'square', 0.07)
}

export function playComplete() {
  buzz([20, 60, 20, 60, 40])
  if (!ready()) return
  ;[523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3, 'triangle', 0.16))
}
