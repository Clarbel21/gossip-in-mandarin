import type { EpisodeV2, Expression } from '../types'

interface Choice { options: string[]; answer: number }
interface Base { key: string; speakText?: string; speaker?: string }

export type Exercise = Base & (
  | ({ kind: 'meaning'; exprId: string; prompt: string; pinyin: string } & Choice)
  | ({ kind: 'term'; exprId: string; prompt: string } & Choice)
  | ({ kind: 'cloze'; exprId: string; before: string; after: string; en: string } & Choice)
  | ({ kind: 'listen'; en: string } & Choice)
  | ({ kind: 'line'; prompt: string } & Choice)
  | { kind: 'order'; en: string; answer: string[]; tiles: string[] }
  | { kind: 'speak'; exprId: string; term: string; text: string; en: string }
)

export function rng(seed?: number | string): () => number
export function tiles(text: string, maxTiles?: number, keep?: string[]): string[]
export function buildLesson(ep: EpisodeV2, pool?: Expression[], seed?: number | string): Exercise[]
export function sameText(a: string, b: string): boolean
export function termInSentence(text: string, term: string): string | null
export function gradeSpoken(transcript: string, sentence: string, term: string): 'partial' | 'right' | 'wrong'
export function lessonXp(total: number, firstTryCorrect: number): number
export function buildReview(due: Expression[], pool?: Expression[], seed?: number | string, max?: number): Exercise[]
export function buildDrill(words: Expression[], pool?: Expression[], seed?: number | string): Exercise[]
