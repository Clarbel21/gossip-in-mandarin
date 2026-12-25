// Contracts v2 (docs/contracts.md on claude/T0.1-T1.2): Episode v2 (§3),
// series bible v1 (§4), expression object (§5), learner state (§6).

export const GIM_KEY = 'gim:v2'

export interface CastMember {
  id: string
  name: string
  age?: number
  role?: string
  personality?: string
  speechHabits?: string[]
  catchphrases?: string[]
  voice?: string
}

export type LineTone =
  | 'hook' | 'setup' | 'curious' | 'confiding' | 'surprised' | 'twist'
  | 'thoughtful' | 'invite' | 'teasing' | 'annoyed' | 'deadpan' | 'excited'

export interface EpisodeLine {
  speaker: string
  tone?: LineTone
  text: string
  en: string
  pinyin?: string
  pauseAfterMs?: number
  targets?: string[] // expression ids used in THIS line (contracts §3 cross-ref)
}

export interface Expression {
  id: string
  term: string
  pinyin: string
  meaningEn: string
  meaningZh?: string
  register: 'spoken' | 'slang' | 'neutral' | 'written'
  usageNote?: string
  example: string
  exampleEn: string
  level?: number
  grammarRef?: string
}

export interface EpisodeMission {
  question: string
  questionEn: string
  mustUse: string[]
  starter: string
  partnerRole?: string
}

export interface EpisodeGrading {
  knownCoverage: number
  challengeShare?: number
  coverageByLevel?: Record<string, number>
  aboveLevel?: string[]
  gradedAt?: string
}

export interface EpisodeV2 {
  schemaVersion: 2
  id: string
  seriesId: string
  episode: number
  level: 4 | 5 | 6 | 7
  title: string
  teaser: string
  teaserEn?: string
  previously?: string
  cast: CastMember[]
  lines: EpisodeLine[]
  targets: Expression[]
  reviewTargets: string[]
  mission: EpisodeMission
  grading?: EpisodeGrading // filled by server/grading (T0.6), may be absent
  focus?: { words?: string[]; grammar?: string[] } // HSK 5–6 coverage (contracts §1b)
  source: { type: 'fiction' | 'real'; note?: string; facts?: string[]; disclaimer?: string }
}

export interface SeriesBible {
  schemaVersion: 1
  id: string
  title: string
  titleEn: string
  premise: string
  premiseEn?: string
  setting: string
  levelRange: [number, number]
  cast: CastMember[]
  offscreen?: { name: string; who: string }[]
  runningThreads?: string[]
  styleNotes?: string[]
  episodes?: { n: number; title: string; level: number; beat: string; cliffhanger?: string; expressionIdeas?: string[] }[]
}

// ---- learner state (contracts §6) ----

export interface ExpressionCard {
  firstSeen: string // ISO datetime
  due: string       // YYYY-MM-DD local day
  interval: number  // days
  ease: number
  reviews: number
  lapses: number
  usedInSpeech: number
  lastUsed?: string // ISO datetime
}

/** XP from lessons (optional, contracts §6). byDay keeps the last 60 days. */
export interface LearnerXp { total: number; byDay: Record<string, number>; dailyGoal?: number }

/** A word saved by tapping it (contracts §6). Its schedule is the card with the same id in `expressions`. */
export interface SavedWord {
  term: string
  pinyin: string
  meaningEn: string
  example?: string   // the line it was tapped in
  exampleEn?: string
  at: string         // ISO datetime of the last save or removal
  removed?: true
}

/** How much of an episode was understood: 大部分 / 一半左右 / 很吃力. */
export type EpisodeRating = 'easy' | 'ok' | 'hard'

export interface LearnerState {
  version: 2
  level: number
  expressions: Record<string, ExpressionCard>
  episodesDone: string[]
  streak: { current: number; lastDay: string }
  xp?: LearnerXp
  bestStreak?: number // longest streak so far
  avatar?: { id: string; mood: string; at: string } // character on 我的; the later choice wins
  episodeFeedback?: Record<string, { rating: EpisodeRating; at: string }> // docs/levels.md §4
  levelHistory?: { level: number; at: string; reason: 'placement' | 'promotion' | 'manual' | 'stepdown' }[]
  savedWords?: Record<string, SavedWord> // by `word:<词>`
}
