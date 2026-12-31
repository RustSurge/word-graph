export interface VocabDeck {
  id: string
  /** Full series title shown inside the picker menu */
  series: string
  /** Compact series prefix shown on the toolbar pill */
  shortSeries: string
  /** 1-based part index within the series */
  index: number
  /** Optional explicit badge override for standalone series decks (e.g. 'A1', 'A2') */
  badgeText?: string
  /** Subtitle describing the deck tier */
  subtitle: string
  wordCount: number
  groupCount: number
  sentenceCount: number | null
  vocabUrl: string
  essayUrl: string | null
}

const BASE = import.meta.env.BASE_URL
const DATA_QUERY =
  typeof __DATA_VERSION__ === 'string' && __DATA_VERSION__ ? `?v=${__DATA_VERSION__}` : ''

export const VOCAB_DECKS: VocabDeck[] = [
  {
    id: 'cet4-01',
    series: 'CET4 · 英语四级',
    shortSeries: 'CET4',
    index: 1,
    subtitle: '基础 01',
    wordCount: 351,
    groupCount: 10,
    sentenceCount: 56,
    vocabUrl: `${BASE}data/words-351.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-351.json${DATA_QUERY}`,
  },
  {
    id: 'cet4-02',
    series: 'CET4 · 英语四级',
    shortSeries: 'CET4',
    index: 2,
    subtitle: '基础 02',
    wordCount: 507,
    groupCount: 12,
    sentenceCount: 80,
    vocabUrl: `${BASE}data/words-507.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-507.json${DATA_QUERY}`,
  },
  {
    id: 'oxford-a1',
    series: 'Oxford · CEFR 分级',
    shortSeries: 'Oxford',
    index: 1,
    badgeText: 'A1',
    subtitle: '入门词汇',
    wordCount: 900,
    groupCount: 14,
    sentenceCount: 132,
    vocabUrl: `${BASE}data/words-a1.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-a1.json${DATA_QUERY}`,
  },
  {
    id: 'oxford-a2',
    series: 'Oxford · CEFR 分级',
    shortSeries: 'Oxford',
    index: 2,
    badgeText: 'A2',
    subtitle: '基础词汇',
    wordCount: 793,
    groupCount: 13,
    sentenceCount: 120,
    vocabUrl: `${BASE}data/words-a2.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-a2.json${DATA_QUERY}`,
  },
  {
    id: 'oxford-b1',
    series: 'Oxford · CEFR 分级',
    shortSeries: 'Oxford',
    index: 3,
    badgeText: 'B1',
    subtitle: '中级词汇',
    wordCount: 690,
    groupCount: 12,
    sentenceCount: 110,
    vocabUrl: `${BASE}data/words-b1.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-b1.json${DATA_QUERY}`,
  },
  {
    id: 'oxford-b2-1',
    series: 'Oxford · CEFR 分级',
    shortSeries: 'Oxford',
    index: 4,
    badgeText: 'B2·上',
    subtitle: '中高级词汇（上）',
    wordCount: 652,
    groupCount: 12,
    sentenceCount: 99,
    vocabUrl: `${BASE}data/words-b2-1.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-b2-1.json${DATA_QUERY}`,
  },
  {
    id: 'oxford-b2-2',
    series: 'Oxford · CEFR 分级',
    shortSeries: 'Oxford',
    index: 5,
    badgeText: 'B2·下',
    subtitle: '中高级词汇（下）',
    wordCount: 646,
    groupCount: 12,
    sentenceCount: 99,
    vocabUrl: `${BASE}data/words-b2-2.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-b2-2.json${DATA_QUERY}`,
  },
  {
    id: 'oxford-c1-1',
    series: 'Oxford · CEFR 分级',
    shortSeries: 'Oxford',
    index: 6,
    badgeText: 'C1·上',
    subtitle: '高级词汇（上）',
    wordCount: 643,
    groupCount: 12,
    sentenceCount: 99,
    vocabUrl: `${BASE}data/words-c1-1.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-c1-1.json${DATA_QUERY}`,
  },
  {
    id: 'oxford-c1-2',
    series: 'Oxford · CEFR 分级',
    shortSeries: 'Oxford',
    index: 7,
    badgeText: 'C1·下',
    subtitle: '高级词汇（下）',
    wordCount: 633,
    groupCount: 12,
    sentenceCount: 99,
    vocabUrl: `${BASE}data/words-c1-2.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-c1-2.json${DATA_QUERY}`,
  },
  {
    id: 'story-a1',
    series: '情景剧 A 阶 · 生活通关',
    shortSeries: '生活剧',
    index: 1,
    badgeText: 'A-01',
    subtitle: '初来乍到 · 开口破冰',
    wordCount: 319,
    groupCount: 8,
    sentenceCount: 100,
    vocabUrl: `${BASE}data/words-story-a1.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-story-a1.json${DATA_QUERY}`,
  },
  {
    id: 'story-a2',
    series: '情景剧 A 阶 · 生活通关',
    shortSeries: '生活剧',
    index: 2,
    badgeText: 'A-02',
    subtitle: '烟火人间 · 三餐起居',
    wordCount: 329,
    groupCount: 8,
    sentenceCount: 100,
    vocabUrl: `${BASE}data/words-story-a2.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-story-a2.json${DATA_QUERY}`,
  },
  {
    id: 'story-a3',
    series: '情景剧 A 阶 · 生活通关',
    shortSeries: '生活剧',
    index: 3,
    badgeText: 'A-03',
    subtitle: '出门闯荡 · 穿搭出行',
    wordCount: 320,
    groupCount: 8,
    sentenceCount: 100,
    vocabUrl: `${BASE}data/words-story-a3.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-story-a3.json${DATA_QUERY}`,
  },
  {
    id: 'story-a4',
    series: '情景剧 A 阶 · 生活通关',
    shortSeries: '生活剧',
    index: 4,
    badgeText: 'A-04',
    subtitle: '成长日常 · 校园打工',
    wordCount: 365,
    groupCount: 8,
    sentenceCount: 108,
    vocabUrl: `${BASE}data/words-story-a4.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-story-a4.json${DATA_QUERY}`,
  },
  {
    id: 'story-a5',
    series: '情景剧 A 阶 · 生活通关',
    shortSeries: '生活剧',
    index: 5,
    badgeText: 'A-05',
    subtitle: '热爱生活 · 兴趣社交',
    wordCount: 360,
    groupCount: 8,
    sentenceCount: 108,
    vocabUrl: `${BASE}data/words-story-a5.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-story-a5.json${DATA_QUERY}`,
  },
  {
    id: 'story-b1',
    series: '情景剧 B 阶 · 职场进阶',
    shortSeries: '职场剧',
    index: 1,
    badgeText: 'B-01',
    subtitle: '职场突围 · 商业协作',
    wordCount: 376,
    groupCount: 8,
    sentenceCount: 112,
    vocabUrl: `${BASE}data/words-story-b1.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-story-b1.json${DATA_QUERY}`,
  },
  {
    id: 'story-b2',
    series: '情景剧 B 阶 · 职场进阶',
    shortSeries: '职场剧',
    index: 2,
    badgeText: 'B-02',
    subtitle: '读懂人心 · 情感传媒',
    wordCount: 434,
    groupCount: 8,
    sentenceCount: 120,
    vocabUrl: `${BASE}data/words-story-b2.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-story-b2.json${DATA_QUERY}`,
  },
  {
    id: 'story-b3',
    series: '情景剧 B 阶 · 职场进阶',
    shortSeries: '职场剧',
    index: 3,
    badgeText: 'B-03',
    subtitle: '硬核生活 · 科技医疗',
    wordCount: 395,
    groupCount: 8,
    sentenceCount: 112,
    vocabUrl: `${BASE}data/words-story-b3.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-story-b3.json${DATA_QUERY}`,
  },
  {
    id: 'story-b4',
    series: '情景剧 B 阶 · 职场进阶',
    shortSeries: '职场剧',
    index: 4,
    badgeText: 'B-04',
    subtitle: '大城风云 · 社会法治',
    wordCount: 373,
    groupCount: 8,
    sentenceCount: 112,
    vocabUrl: `${BASE}data/words-story-b4.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-story-b4.json${DATA_QUERY}`,
  },
  {
    id: 'story-b5',
    series: '情景剧 B 阶 · 职场进阶',
    shortSeries: '职场剧',
    index: 5,
    badgeText: 'B-05',
    subtitle: '远方时代 · 生态突破',
    wordCount: 410,
    groupCount: 8,
    sentenceCount: 120,
    vocabUrl: `${BASE}data/words-story-b5.json${DATA_QUERY}`,
    essayUrl: `${BASE}data/essay-story-b5.json${DATA_QUERY}`,
  },
]

export const DEFAULT_DECK_ID = VOCAB_DECKS[0].id

export const TOTAL_SERIES_WORDS = VOCAB_DECKS.reduce((sum, d) => sum + d.wordCount, 0)

export function getDeckById(deckId: string): VocabDeck {
  return VOCAB_DECKS.find((d) => d.id === deckId) ?? VOCAB_DECKS[0]
}

export function formatDeckFraction(deck: VocabDeck): string {
  if (deck.badgeText) return deck.badgeText
  const sameSeries = VOCAB_DECKS.filter((d) => d.series === deck.series)
  const total = sameSeries.length
  return `${String(deck.index).padStart(2, '0')}/${String(total).padStart(2, '0')}`
}

export function groupDecksBySeries(): Array<{ series: string; totalWords: number; decks: VocabDeck[] }> {
  const groups = new Map<string, VocabDeck[]>()
  for (const deck of VOCAB_DECKS) {
    const list = groups.get(deck.series) ?? []
    list.push(deck)
    groups.set(deck.series, list)
  }
  return Array.from(groups.entries()).map(([series, decks]) => ({
    series,
    totalWords: decks.reduce((sum, d) => sum + d.wordCount, 0),
    decks,
  }))
}
