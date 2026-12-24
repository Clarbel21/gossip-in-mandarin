import type { Expression, LearnerState, SavedWord } from '../types'

export type WordToSave = Pick<SavedWord, 'term' | 'pinyin' | 'meaningEn' | 'example' | 'exampleEn'>
export function wordId(term: string): string
export function saveWord(state: LearnerState, word: WordToSave, at?: string): LearnerState
export function removeWord(state: LearnerState, id: string, at?: string): LearnerState
export function isSaved(state: LearnerState, term: string): boolean
export function savedCards(state: LearnerState): Expression[]
export function clearGptSentences(state: LearnerState): LearnerState
export function mergeSavedWords(a?: Record<string, SavedWord>, b?: Record<string, SavedWord>): Record<string, SavedWord>
