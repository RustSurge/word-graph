export interface VocabMeta {
  title: string
  version: string
  totalWords: number
  totalGroups: number
  totalEdges: number
}

export interface VocabGroup {
  id: string
  name: string
  nameEn?: string
  /** Optional 2-char short Chinese label for compact GroupFilterBar pills */
  shortName?: string
  centerWordId: string
  color: string
  wordCount: number
}

export interface PosMeaningItem {
  /** Standard dictionary POS abbreviation, e.g. 'n.', 'v.', 'adj.', 'adv.' */
  pos: string
  /** Chinese meanings separated by full-width Chinese semicolon '；' */
  def: string
}

export interface VocabNode {
  id: string
  word: string
  phonetic: string
  phoneticUs?: string
  phoneticUk?: string
  pos: string
  meaning: string
  meanings?: PosMeaningItem[]
  groupId: string
  isCenter: boolean
  /** Precomputed coordinates for instant rendering (used when scaling to 6000+ words) */
  x?: number
  y?: number
}

export interface VocabEdge {
  id: string
  source: string
  target: string
  groupId: string
  relation: string
}

export interface VocabDataset {
  meta: VocabMeta
  groups: VocabGroup[]
  nodes: VocabNode[]
  edges: VocabEdge[]
}

export type ThemeMode = 'mist' | 'midnight' | 'parchment'
