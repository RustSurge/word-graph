export interface VocabDeck {
  id: string
  /** Full series title shown inside the picker menu */
  series: string
  /** Compact series prefix shown on the toolbar pill */
  shortSeries: string
  /** 1-based part index within the series */
  index: number
  /** Subtitle describing the deck tier */
  subtitle: string
  wordCount: number
  groupCount: number
  sentenceCount: number | null
  vocabUrl: string
  essayUrl: string | null
}

const BASE = import.meta.env.BASE_URL

export const VOCAB_DECKS: VocabDeck[] = [
  {
    id: 'cet4-01',
    series: '英语四级 · 高频词库',
    shortSeries: 'CET4 高频',
    index: 1,
    subtitle: '基础核心高频',
    wordCount: 351,
    groupCount: 10,
    sentenceCount: 35,
    vocabUrl: `${BASE}data/words-351.json`,
    essayUrl: `${BASE}data/essay-351.json`,
  },
  {
    id: 'cet4-02',
    series: '英语四级 · 高频词库',
    shortSeries: 'CET4 高频',
    index: 2,
    subtitle: '进阶拓展高频',
    wordCount: 507,
    groupCount: 12,
    sentenceCount: 52,
    vocabUrl: `${BASE}data/words-507.json`,
    essayUrl: `${BASE}data/essay-507.json`,
  },
]

export const DEFAULT_DECK_ID = VOCAB_DECKS[0].id

export const TOTAL_SERIES_WORDS = VOCAB_DECKS.reduce((sum, d) => sum + d.wordCount, 0)

export function getDeckById(deckId: string): VocabDeck {
  return VOCAB_DECKS.find((d) => d.id === deckId) ?? VOCAB_DECKS[0]
}

export function formatDeckFraction(deck: VocabDeck): string {
  const sameSeries = VOCAB_DECKS.filter((d) => d.series === deck.series)
  const total = sameSeries.length
  const padLen = total >= 10 ? 2 : 2
  return `${String(deck.index).padStart(padLen, '0')}/${String(total).padStart(padLen, '0')}`
}
