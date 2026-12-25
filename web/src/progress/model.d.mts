import type { EpisodeV2, LearnerState } from '../types'

export interface ProgressIndex {
  episodeLevels: Record<string, number>
  expressionLevels: Record<string, number>
}

export interface ProgressCounts {
  episodes: number
  rated: number
  hard: number
  spoken: number
  reviewed: number
  solid: number
  solidShare: number
  threeHardInARow: boolean
}

export interface Readiness {
  A: boolean
  B: boolean
  C: boolean
  D: boolean
  ready: boolean
  stretch: boolean
}

export interface ProgressThresholds {
  episodes: number
  spoken: number
  ratedWindow: number
  maxHard: number
  reviewed: number
  solidShare: number
}

export interface ProgressSuggestion {
  kind: 'level-up' | 'support' | 'ease-off'
  level: number
  reason: string
  supportMode?: boolean
  spoken?: number
}

export interface ApiProgress {
  level: number
  readiness: Readiness
  counts: ProgressCounts
  thresholds: ProgressThresholds | null
  suggestion: ProgressSuggestion | null
  stretchEpisodeId: string | null
}

export interface Dashboard {
  level: number
  source: 'api' | 'local' | null
  streak: LearnerState['streak'] & { activeToday: boolean }
  episodes: {
    total: number
    atLevel: string[]
    withTitles: { id: string; title: string }[]
  }
  byLevel: {
    level: number
    known: number
    spoken: number
    solid: number
    available: number
  }[]
  speechUse: {
    used: number
    never: number
    total: number
    recent: { id: string; term: string; level: number | null; uses: number }[]
  }
  pathTo7: {
    level: number
    percent: number
    next: number | null
    steps: { level: number; signals: number; target: number }[]
  }
  signals: { key: 'A' | 'B' | 'C' | 'D'; label: string; passed: boolean; detail: string }[]
  nextLevel: { key: 'A' | 'C' | 'D'; label: string; value: number; target: number }[] // empty at HSK 7
  readiness: Readiness & { passed: number }
  suggestion: ProgressSuggestion | null
  due: number
  day: string
}

export const LEVELS: number[]

export function buildIndex(episodes: EpisodeV2[], spoken?: { id: string; level?: number }[]): ProgressIndex

export function localProgress(
  state: LearnerState,
  index?: ProgressIndex,
  options?: { today?: string; lastSuggestedOn?: string; nextStartNumber?: number },
): ApiProgress

export function buildDashboard(args: {
  learner: LearnerState
  progress: ApiProgress
  index?: ProgressIndex
  terms?: Record<string, string>
  episodes?: EpisodeV2[]
  today: string
}): Dashboard
