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
  nameEn: string
  centerWordId: string
  color: string
  wordCount: number
}

export interface VocabNode {
  id: string
  word: string
  phonetic: string
  pos: string
  meaning: string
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

export type ThemeMode =
  | 'onedark'
  | 'gerry-oceanic'
  | 'gerry-storm'
  | 'nord'
  | 'tokyo-night'
  | 'gruvbox-dark'
  | 'gerry-light'
  | 'catppuccin-latte'
  | 'solarized-light'
  | 'everforest-light'
  | 'paper'
