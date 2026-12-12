import type { EssayDataset } from '../types/essay'

export interface EssayDataProvider {
  loadEssay(): Promise<EssayDataset>
}

const DEFAULT_ESSAY_URL = `${import.meta.env.BASE_URL}data/essay-351.json`

class JsonEssayProvider implements EssayDataProvider {
  private readonly url: string
  private cache: EssayDataset | null = null

  constructor(url = DEFAULT_ESSAY_URL) {
    this.url = url
  }

  async loadEssay(): Promise<EssayDataset> {
    if (this.cache) return this.cache
    const res = await fetch(this.url)
    if (!res.ok) {
      throw new Error(`加载作文数据失败 (${res.status})`)
    }
    const data = (await res.json()) as EssayDataset
    this.cache = data
    return data
  }
}

export const essayService: EssayDataProvider = new JsonEssayProvider(DEFAULT_ESSAY_URL)
