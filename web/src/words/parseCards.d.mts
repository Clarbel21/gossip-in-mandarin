import type { Glossary } from './segment.mjs'

export const MAX_TERM: number
export interface Draft { term: string; pinyin: string; meaningEn: string }
export function parseCards(text: string): Draft[]
export function suggest(term: string, words: Glossary): { pinyin: string; meaningEn: string }[]
