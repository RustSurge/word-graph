import type { EssayDataset } from '../types/essay'

export interface EssayDataProvider {
  loadEssay(url?: string): Promise<EssayDataset>
}

const DEFAULT_ESSAY_URL = `${import.meta.env.BASE_URL}data/essay-351.json`

class JsonEssayProvider implements EssayDataProvider {
  private readonly defaultUrl: string
  private readonly cache = new Map<string, EssayDataset>()

  constructor(defaultUrl = DEFAULT_ESSAY_URL) {
    this.defaultUrl = defaultUrl
  }

  async loadEssay(url = this.defaultUrl): Promise<EssayDataset> {
    const cached = this.cache.get(url)
    if (cached) return cached
    const res = await fetch(url)
    if (!res.ok) {
      throw new Error(`加载作文数据失败 (${res.status})`)
    }
    const data = (await res.json()) as EssayDataset
    this.cache.set(url, data)
    return data
  }
}

export const essayService: EssayDataProvider = new JsonEssayProvider(DEFAULT_ESSAY_URL)
