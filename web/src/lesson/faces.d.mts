import type { Mood } from '../components/CharacterAvatar'

export interface Face { mood: Mood; chars: number }
export function faceFor(text: string | undefined, otherwise?: Mood): Mood
export function lineFaces(line: { text: string; tone?: string }, index?: number): Face[]
export function reaction(mood: Mood, seat?: number): Mood
