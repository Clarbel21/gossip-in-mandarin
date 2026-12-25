/// <reference lib="webworker" />
// Runs the live voice model (MOSS-TTS-Nano, Apache 2.0) off the main thread, so
// the page never freezes while a reply is being spoken. Nothing typed or said
// leaves the device. How the model files are made: scripts/voices/live/README.md.
import * as ort from 'onnxruntime-web/wasm'
import mjsUrl from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import { syllables, tokenizer } from './text.mjs'

declare const self: DedicatedWorkerGlobalScope

const RATE = 48000
const FRAME_SECONDS = 0.08
const BOOKS = 16
const CODES = 1024

interface Index {
  weights: Record<string, [file: string, bytes: number][]>
  byte0: number
  before: number[]
  after: number[]
  end: number[]
  slot: number
  reply: number
  pad: number
}

type In = { type: 'load'; base: string; cache: string } | { type: 'speak'; id: number; voice: string; text: string } | { type: 'cancel' }

let model: Promise<Awaited<ReturnType<typeof load>>> | null = null
let queue: Promise<unknown> = Promise.resolve()
let cancelled = -1 // ids up to here are no longer wanted
let newest = -1

self.onmessage = ({ data }: MessageEvent<In>) => {
  if (data.type === 'load') {
    model ??= load(data.base, data.cache)
    model.then(() => self.postMessage({ type: 'ready' }), (e) => self.postMessage({ type: 'failed', error: String(e) }))
    return
  }
  if (data.type === 'cancel') { cancelled = newest; return }
  const { id, voice, text } = data
  newest = id
  queue = queue.then(async () => {
    if (id <= cancelled) throw new Error('cancelled')
    if (!model) throw new Error('not loaded')
    const audio = await speak(await model, voice, text)
    self.postMessage({ type: 'audio', id, audio, rate: RATE }, [audio.buffer])
  }).catch((e) => self.postMessage({ type: 'error', id, error: String(e) }))
}

async function load(base: string, cacheName: string) {
  ort.env.wasm.wasmPaths = { mjs: mjsUrl, wasm: wasmUrl }
  // More threads (about twice as fast) need a cross-origin isolated page: see public/sw.js.
  ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1
  const cache = await caches.open(cacheName)
  const index: Index = await (await kept(cache, `${base}index.json`)).json()
  const total = Object.values(index.weights).flat().reduce((n, [, bytes]) => n + bytes, 0)
  let done = 0
  const step = (n: number) => { done += n; self.postMessage({ type: 'progress', done: Math.min(1, done / total) }) }
  const weights: Record<string, Uint8Array> = {}
  for (const [name, parts] of Object.entries(index.weights)) {
    const whole = new Uint8Array(parts.reduce((n, [, bytes]) => n + bytes, 0))
    let at = 0
    for (const [file, bytes] of parts) {
      const part = new Uint8Array(await (await kept(cache, base + file, step)).arrayBuffer())
      if (part.length !== bytes) { await cache.delete(base + file); throw new Error(`${file}: ${part.length} of ${bytes} bytes`) }
      whole.set(part, at)
      at += bytes
    }
    weights[name] = whole
  }
  const graph = async (name: string, data: string) => ort.InferenceSession.create(
    new Uint8Array(await (await kept(cache, `${base}${name}.onnx`)).arrayBuffer()),
    { executionProviders: ['wasm'], externalData: [{ path: data, data: weights[data] }] },
  )
  const pieces = await (await kept(cache, `${base}pieces.json`)).json()
  const voices: Record<string, number[][]> = await (await kept(cache, `${base}voices.json`)).json()
  return {
    index,
    voices,
    encode: tokenizer(pieces, index.byte0),
    prefill: await graph('prefill', 'lm.data'),
    step: await graph('step', 'lm.data'),
    frame: await graph('frame', 'frame.data'),
    codec: await graph('codec', 'codec.data'),
  }
}

/** From the device if it was downloaded before; else download and keep it. */
async function kept(cache: Cache, url: string, onBytes?: (n: number) => void): Promise<Response> {
  const hit = await cache.match(url)
  if (hit) { onBytes?.(Number(hit.headers.get('content-length'))); return hit }
  const r = await fetch(url)
  if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`)
  const chunks: Uint8Array[] = []
  const reader = r.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    onBytes?.(value.length)
  }
  const blob = new Blob(chunks as BlobPart[])
  const response = new Response(blob, { headers: { 'content-length': String(blob.size) } })
  await cache.put(url, response.clone()).catch(() => {}) // storage full: works this time, downloads again next time
  return response
}

type Model = Awaited<ReturnType<typeof load>>

async function speak(m: Model, voice: string, text: string): Promise<Float32Array> {
  const codes = m.voices[voice]
  if (!codes) throw new Error(`no voice for ${voice}`)
  const n = syllables(text)
  // Now and then a take stops halfway or rambles on; the length gives it away. Try once more, keep the likelier one.
  const most = Math.ceil((2 + n * 0.45) / FRAME_SECONDS)
  const least = Math.floor((n * 0.11) / FRAME_SECONDS)
  const first = await generate(m, codes, text, most)
  const ok = (f: number[][]) => f.length >= least && f.length < most
  const frames = ok(first) ? first : await generate(m, codes, text, most).then((again) => (ok(again) || !first.length ? again : first))
  if (!frames.length) throw new Error('nothing was said')
  const out = await m.codec.run({
    audio_codes: new ort.Tensor('int32', Int32Array.from(frames.flat()), [1, frames.length, BOOKS]),
    audio_code_lengths: new ort.Tensor('int32', [frames.length], [1]),
  })
  const samples = Number(out.audio_lengths.data[0])
  const [, channels, width] = out.audio.dims
  const data = out.audio.data as Float32Array
  const mono = new Float32Array(samples)
  for (let c = 0; c < channels; c++) for (let i = 0; i < samples; i++) mono[i] += data[c * width + i] / channels
  return mono
}

async function generate(m: Model, voice: number[][], text: string, most: number): Promise<number[][]> {
  const { before, after, end, slot, reply, pad } = m.index
  const row = (id: number, code?: number[]) => [id, ...(code ?? new Array<number>(BOOKS).fill(pad))]
  const rows = [
    ...before.map((id) => row(id)),
    ...voice.map((code) => row(slot, code)),
    ...[...after, ...m.encode(text), ...end].map((id) => row(id)),
  ]
  const ids = (r: number[][]) => new ort.Tensor('int32', Int32Array.from(r.flat()), [1, r.length, BOOKS + 1])
  let length = rows.length
  let out = await m.prefill.run({
    input_ids: ids(rows),
    attention_mask: new ort.Tensor('int32', new Int32Array(length).fill(1), [1, length]),
  })
  const seen = new Int32Array(BOOKS * CODES)
  const frames: number[][] = []
  while (frames.length < most) {
    const hidden = out.global_hidden
    const size = hidden.dims[hidden.dims.length - 1]
    const next = await m.frame.run({
      global_hidden: new ort.Tensor('float32', (hidden.data as Float32Array).slice(-size), [1, size]),
      repetition_seen_mask: new ort.Tensor('int32', seen, [1, BOOKS, CODES]),
      assistant_random_u: new ort.Tensor('float32', [Math.random() * 0.9999999], [1]),
      audio_random_u: new ort.Tensor('float32', Float32Array.from({ length: BOOKS }, () => Math.random() * 0.9999999), [1, BOOKS]),
    })
    if (!Number(next.should_continue.data[0])) break
    const code = Array.from(next.frame_token_ids.data as Int32Array, Number)
    code.forEach((c, book) => { seen[book * CODES + c] = 1 })
    frames.push(code)
    const feeds: Record<string, ort.Tensor> = {
      input_ids: ids([row(reply, code)]),
      past_valid_lengths: new ort.Tensor('int32', [length], [1]),
    }
    for (const name of Object.keys(out)) if (name.startsWith('present_')) feeds[name.replace('present_', 'past_')] = out[name]
    out = await m.step.run(feeds)
    length += 1
  }
  return frames
}
