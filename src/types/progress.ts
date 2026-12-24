export type WordLearningStatus = 'new' | 'known'

export interface WordProgressEntry {
  status: WordLearningStatus
  updatedAt: number
}

/** Cross-deck shared progress keyed by normalized lowercase word_key */
export type WordProgressMap = Record<string, WordProgressEntry>

export interface AuthUser {
  id: number
  username: string
}
