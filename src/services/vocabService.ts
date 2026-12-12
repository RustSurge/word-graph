import type { VocabDataset, VocabNode } from '../types/vocab'

/**
 * Unified data provider interface.
 * Phase 1: reads static JSON from /data/words-351.json.
 * Phase 2 (6000+ words): swap implementation to Bun + Hono + SQLite REST API
 * without changing any graph or UI components.
 */
export interface VocabDataProvider {
  loadDataset(): Promise<VocabDataset>
  getWordDetail?(id: string): Promise<VocabNode | null>
}

const DEFAULT_VOCAB_URL = `${import.meta.env.BASE_URL}data/words-351.json`

class JsonVocabProvider implements VocabDataProvider {
  private readonly url: string
  private cache: VocabDataset | null = null

  constructor(url = DEFAULT_VOCAB_URL) {
    this.url = url
  }

  async loadDataset(): Promise<VocabDataset> {
    if (this.cache) return this.cache
    const res = await fetch(this.url)
    if (!res.ok) {
      throw new Error(`加载词库数据失败 (${res.status})`)
    }
    const data = (await res.json()) as VocabDataset
    this.cache = data
    return data
  }

  async getWordDetail(id: string): Promise<VocabNode | null> {
    const data = await this.loadDataset()
    return data.nodes.find((n) => n.id === id) ?? null
  }
}

/**
 * Future Bun + Hono + SQLite provider template:
 *
 * class ApiVocabProvider implements VocabDataProvider {
 *   constructor(private baseUrl = '/api') {}
 *   async loadDataset(): Promise<VocabDataset> {
 *     const res = await fetch(`${this.baseUrl}/graph/skeleton`)
 *     return res.json()
 *   }
 *   async getWordDetail(id: string): Promise<VocabNode | null> {
 *     const res = await fetch(`${this.baseUrl}/words/${encodeURIComponent(id)}`)
 *     return res.ok ? res.json() : null
 *   }
 * }
 */

export const vocabService: VocabDataProvider = new JsonVocabProvider(DEFAULT_VOCAB_URL)

/** Zero-dependency browser English pronunciation using Web Speech API */
export function speakWord(word: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false
  }
  try {
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(word)
    utterance.lang = 'en-US'
    utterance.rate = 0.92
    window.speechSynthesis.speak(utterance)
    return true
  } catch {
    return false
  }
}
