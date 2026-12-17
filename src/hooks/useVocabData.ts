import { useEffect, useMemo, useState } from 'react'
import { vocabService } from '../services/vocabService'
import type { VocabDataset, VocabGroup, VocabNode } from '../types/vocab'

interface UseVocabDataResult {
  dataset: VocabDataset | null
  loading: boolean
  error: string | null
  groupMap: Map<string, VocabGroup>
  nodeMap: Map<string, VocabNode>
  groupWordsMap: Map<string, VocabNode[]>
}

export function useVocabData(vocabUrl: string): UseVocabDataResult {
  const [dataset, setDataset] = useState<VocabDataset | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    vocabService
      .loadDataset(vocabUrl)
      .then((data) => {
        if (!active) return
        setDataset(data)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setDataset(null)
        setError(err instanceof Error ? err.message : '加载词库数据失败')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [vocabUrl])

  const { groupMap, nodeMap, groupWordsMap } = useMemo(() => {
    const gMap = new Map<string, VocabGroup>()
    const nMap = new Map<string, VocabNode>()
    const gwMap = new Map<string, VocabNode[]>()

    if (dataset) {
      for (const g of dataset.groups) {
        gMap.set(g.id, g)
        gwMap.set(g.id, [])
      }
      for (const n of dataset.nodes) {
        nMap.set(n.id, n)
        const list = gwMap.get(n.groupId)
        if (list) list.push(n)
      }
      // Put center word first, then sort alphabetically
      for (const list of gwMap.values()) {
        list.sort((a, b) => {
          if (a.isCenter !== b.isCenter) return a.isCenter ? -1 : 1
          return a.word.localeCompare(b.word)
        })
      }
    }

    return { groupMap: gMap, nodeMap: nMap, groupWordsMap: gwMap }
  }, [dataset])

  return { dataset, loading, error, groupMap, nodeMap, groupWordsMap }
}
