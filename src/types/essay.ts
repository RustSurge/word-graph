import type { PosMeaningItem } from './vocab'

export type AppModule = 'graph' | 'essay' | 'plan'

export interface EssaySentence {
  id: string
  en: string
  zh: string
  detailed?: boolean
}

export interface EssayParagraph {
  id: string
  title: string
  titleZh: string
  sentences: EssaySentence[]
}

export interface WordSentenceRole {
  posInSentence: string
  meaningInSentence: string
  formStatus: string
  grammarNote: string
  collocation: string
}

export interface WordScenario {
  phrase: string
  meaning: string
  en: string
  zh: string
}

export interface WordStructure {
  pattern: string
  example: string
  zh: string
}

/** Reusable dictionary-level word card shared across all sentences */
export interface EssayWordDetail {
  word: string
  phonetic: string
  phoneticUs?: string
  phoneticUk?: string
  meaning: string
  meanings?: PosMeaningItem[]
  pos: string
  mnemonic: string
  /** Optional legacy fallback role if sentenceRoles doesn't have an override */
  sentenceRole?: WordSentenceRole
  scenarios: WordScenario[]
  structures: WordStructure[]
}

export interface EssayMeta {
  title: string
  titleZh: string
  coveredWords: number
  totalTargetWords: number
  detailedSentences: number
  totalSentences?: number
  detailedWords: number
}

export interface EssayDataset {
  meta: EssayMeta
  paragraphs: EssayParagraph[]
  /** Layer 1: reusable word cards keyed by lowercase word */
  wordDetails: Record<string, EssayWordDetail>
  /** Layer 2: context-specific role keyed by sentenceId -> lowercase word */
  sentenceRoles?: Record<string, Record<string, WordSentenceRole>>
}
