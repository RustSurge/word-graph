import { VOCAB_DECKS } from '../constants/decks'
import type { EssayDataset } from '../types/essay'

export interface EssayDataProvider {
  loadEssay(url?: string): Promise<EssayDataset>
  getCachedEssay(url: string): EssayDataset | null
}

const DEFAULT_ESSAY_URL = VOCAB_DECKS[0].essayUrl ?? `${import.meta.env.BASE_URL}data/essay-351.json`

class JsonEssayProvider implements EssayDataProvider {
  private readonly defaultUrl: string
  private readonly cache = new Map<string, EssayDataset>()
  private readonly inFlight = new Map<string, Promise<EssayDataset>>()

  constructor(defaultUrl = DEFAULT_ESSAY_URL) {
    this.defaultUrl = defaultUrl
  }

  getCachedEssay(url: string): EssayDataset | null {
    return this.cache.get(url) ?? null
  }

  async loadEssay(url = this.defaultUrl): Promise<EssayDataset> {
    const cached = this.cache.get(url)
    if (cached) return cached
    const pending = this.inFlight.get(url)
    if (pending) return pending

    const request = fetch(url)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`加载短文数据失败 (${res.status})`)
        }
        const data = (await res.json()) as EssayDataset
        this.cache.set(url, data)
        return data
      })
      .finally(() => {
        this.inFlight.delete(url)
      })

    this.inFlight.set(url, request)
    return request
  }
}

export const essayService: EssayDataProvider = new JsonEssayProvider(DEFAULT_ESSAY_URL)
