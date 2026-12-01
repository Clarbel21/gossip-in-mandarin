import type { LearnerState } from '../types'

type ProgressLearner = LearnerState & {
  episodeFeedback?: Record<string, { rating: 'easy' | 'ok' | 'hard'; at: string }>
  levelUpSnoozeUntilEpisodes?: number
  settings?: { supportMode?: boolean }
}

export interface ProgressReport {
  level: number
  readiness: { A: boolean; B: boolean; C: boolean; D: boolean }
  counts: { episodes: number; rated: number; hard: number; spoken: number; reviewed: number; solidShare: number }
  thresholds: { episodes: number; spoken: number; ratedWindow: number; maxHard: number; reviewed: number; solidShare: number } | null
}

interface LevelTotal { level: number | null; saved: number; solid: number; spoken: number }

export function createProgressModel(
  episodes: { id: string; level: number; targets: { id: string; level?: number }[] }[],
  curriculum: { id: string; level: number }[],
): (learner: ProgressLearner, today: string) => {
  byLevel: LevelTotal[]
  spoken: number
  uses: number
  streak: number
  report: ProgressReport
}

export function fetchProgress(
  learner: ProgressLearner,
  today: string,
  signal?: AbortSignal,
  request?: typeof fetch,
): Promise<ProgressReport | null>

export function pathToHsk7(report: ProgressReport): { completed: number; met: number }
