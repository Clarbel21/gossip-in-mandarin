import type { LearnerState } from '../types'

export function localDay(date?: Date): string
export function localDayAfter(count: number, date?: Date): string
export function daysBetween(a: string, b: string): number
export function nextStreak(streak: LearnerState['streak'], date?: Date): LearnerState['streak']
export function liveStreak(streak: { current: number; lastDay: string }, date?: Date): number
