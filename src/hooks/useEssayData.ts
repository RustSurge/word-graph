import { useEffect, useState } from 'react'
import { essayService } from '../services/essayService'
import type { EssayDataset } from '../types/essay'

export function useEssayData(essayUrl: string | null) {
  const [essay, setEssay] = useState<EssayDataset | null>(null)
  const [loading, setLoading] = useState(Boolean(essayUrl))
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!essayUrl) {
      setEssay(null)
      setLoading(false)
      setError(null)
      return
    }
    let active = true
    setLoading(true)
    setError(null)
    essayService
      .loadEssay(essayUrl)
      .then((data) => {
        if (!active) return
        setEssay(data)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setEssay(null)
        setError(err instanceof Error ? err.message : '加载作文数据失败')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [essayUrl])

  return { essay, loading, error }
}
