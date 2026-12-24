import type { EpisodeV2 } from '../types'

export interface Guess { at: number; speaker: string; options: string[]; answer: number }
export function buildGuess(ep: EpisodeV2, episodes: EpisodeV2[], seed?: number | string): Guess | null
