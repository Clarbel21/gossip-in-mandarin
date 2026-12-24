import type { RecognitionLike } from './recognition'

export interface ListenOptions {
  /** ms of silence after the last words that counts as "finished talking" */
  pause?: number
  /** ms to wait for the first words */
  patience?: number
  isComplete?(text: string): boolean
  onStart?(): void
  onText?(text: string): void
  onError?(code: string): void
  /** Called once, with everything that was heard ('' when nothing was) */
  onEnd?(text: string): void
}
export interface Listening { stop(): void }
export function listen(rec: RecognitionLike, options: ListenOptions): Listening
export function saidEnough(heard: string, sentence: string): boolean
