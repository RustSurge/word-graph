import { useEffect, useMemo, useState } from 'react'
import {
  searchAcrossDecks,
  vocabService,
  type DeckSearchEntry,
  type GlobalSearchMatch,
} from '../services/vocabService'

/**
 * Automatically preloads & searches across all decks asynchronously when the
 * user focuses the search box or enters a query—no manual click required.
 */
export function useGlobalDeckSearch(
  normalizedQuery: string,
  activeDeckId: string,
  isSearchFocused: boolean
) {
  const [entries, setEntries] = useState<DeckSearchEntry[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const shouldWarm = isSearchFocused || normalizedQuery.length > 0

  useEffect(() => {
    if (!shouldWarm || entries) return
    let cancelled = false
    setLoading(true)
    setError(null)
    vocabService
      .loadAllDecks()
      .then((loaded) => {
        if (cancelled) return
        setEntries(loaded)
        setLoading(false)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : '加载全系列词库失败')
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [shouldWarm, entries])

  const globalMatches: GlobalSearchMatch[] = useMemo(() => {
    if (!entries || !normalizedQuery) return []
    return searchAcrossDecks(entries, normalizedQuery, activeDeckId, 16)
  }, [entries, normalizedQuery, activeDeckId])

  return {
    loading,
    error,
    globalMatches,
  }
}
