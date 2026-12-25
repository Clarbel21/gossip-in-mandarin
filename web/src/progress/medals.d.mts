import type { LearnerState } from '../types'

export type MedalId = 'episodes' | 'speaking' | 'collector' | 'streak' | 'shows' | 'graduate'
export interface MedalState { id: MedalId; title: string; tier: number; value: number; target: number | null; note: string }

export function medals(state: LearnerState): MedalState[]
