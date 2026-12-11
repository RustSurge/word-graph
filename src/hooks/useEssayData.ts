import { useEffect, useState } from 'react'
import { essayService } from '../services/essayService'
import type { EssayDataset } from '../types/essay'

export function useEssayData() {
  const [essay, setEssay] = useState<EssayDataset | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    essayService
      .loadEssay()
      .then((data) => {
        if (!active) return
        setEssay(data)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(err instanceof Error ? err.message : '加载作文数据失败')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return { essay, loading, error }
}
