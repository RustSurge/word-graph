import { useEffect, useState } from 'react'
import { essayService } from '../services/essayService'
import type { EssayDataset } from '../types/essay'

export function useEssayData(essayUrl: string | null) {
  const [state, setState] = useState<{
    url: string | null
    essay: EssayDataset | null
    error: string | null
  }>(() => ({
    url: essayUrl,
    essay: essayUrl ? essayService.getCachedEssay(essayUrl) : null,
    error: null,
  }))

  const cached = essayUrl ? essayService.getCachedEssay(essayUrl) : null
  const essay = essayUrl ? cached ?? (state.url === essayUrl ? state.essay : null) : null
  const error = !essayUrl || cached ? null : state.url === essayUrl ? state.error : null
  const loading = Boolean(essayUrl) && !essay && !error

  useEffect(() => {
    if (!essayUrl) return
    if (essayService.getCachedEssay(essayUrl)) return
    let active = true
    essayService
      .loadEssay(essayUrl)
      .then((data) => {
        if (!active) return
        setState({ url: essayUrl, essay: data, error: null })
      })
      .catch((err: unknown) => {
        if (!active) return
        setState({
          url: essayUrl,
          essay: null,
          error: err instanceof Error ? err.message : '加载短文数据失败',
        })
      })
    return () => {
      active = false
    }
  }, [essayUrl])

  return { essay, loading, error }
}
