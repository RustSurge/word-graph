import type { SpeechRate } from '../services/vocabService'

export interface StudyPlanCheckin {
  dayIndex: number
  completedDate: string
  completedAt: number
  sentenceIds: string[]
  newWordKeys: string[]
  isReviewDay: boolean
}

export interface StudyPlanConfig {
  deckId: string
  totalDays: number
  weeklyReviewDay: boolean
  startedAt: number
  updatedAt: number
  /** Keyed by String(dayIndex) */
  checkins: Record<string, StudyPlanCheckin>
}

export interface StudyPlanStore {
  activeDeckId: string
  /** Keyed by deckId */
  plans: Record<string, StudyPlanConfig>
  updatedAt: number
}

export interface PlanDayItem {
  dayIndex: number
  isReviewDay: boolean
  isConsolidationDay?: boolean
  isLocked: boolean
  isCompleted: boolean
  completedDate?: string
  sentenceIds: string[]
  chapterLabels: string[]
  newWordKeys: string[]
  reviewWordKeys: string[]
  reviewSourceDays: number[]
  estimatedMinutes: number
}

export interface StudyPlanSchedule {
  deckId: string
  totalDays: number
  studyDaysCount: number
  reviewDaysCount: number
  totalDeckWords: number
  days: PlanDayItem[]
  minNewPerStudyDay: number
  maxNewPerStudyDay: number
  avgNewPerStudyDay: number
  currentDayIndex: number
  completedCount: number
  streakDays: number
  todayCompleted: boolean
}

export interface PlanEssayFocus {
  deckId: string
  dayIndex: number
  sentenceIds: string[]
  autoPlay: boolean
  rate?: SpeechRate
  focusId?: number
  clozeMode?: boolean
  clozeWordKeys?: string[]
  blindMode?: boolean
}

export interface PlanVocabSession {
  deckId?: string
  title: string
  wordKeys: string[]
  initialTab: 'flashcard' | 'quiz'
  initialQuizKind?: 'choice' | 'dictation'
}
