export type AppModule = 'graph' | 'essay'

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

export interface EssayWordDetail {
  word: string
  phonetic: string
  meaning: string
  pos: string
  mnemonic: string
  sentenceRole: WordSentenceRole
  scenarios: WordScenario[]
  structures: WordStructure[]
}

export interface EssayMeta {
  title: string
  titleZh: string
  coveredWords: number
  totalTargetWords: number
  detailedSentences: number
  detailedWords: number
}

export interface EssayDataset {
  meta: EssayMeta
  paragraphs: EssayParagraph[]
  wordDetails: Record<string, EssayWordDetail>
}
