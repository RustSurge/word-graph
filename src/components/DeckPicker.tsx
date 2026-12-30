import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Layers } from 'lucide-react'
import {
  formatDeckFraction,
  getDeckById,
  groupDecksBySeries,
  type VocabDeck,
} from '../constants/decks'
import { getThemeConfig } from '../constants/themes'
import { summarizeDeckProgress, summarizeProgress } from '../services/progressService'
import { vocabService } from '../services/vocabService'
import type { WordProgressMap } from '../types/progress'
import type { ThemeMode } from '../types/vocab'

interface DeckPickerProps {
  activeDeckId: string
  theme: ThemeMode
  progressMap: WordProgressMap
  onChangeDeck: (deckId: string) => void
}

export function DeckPicker({ activeDeckId, theme, progressMap, onChangeDeck }: DeckPickerProps) {
  const [open, setOpen] = useState(false)
  const [, setAllDecksReady] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const tCfg = getThemeConfig(theme)
  const activeDeck = getDeckById(activeDeckId)
  const activeFraction = formatDeckFraction(activeDeck)
  const seriesGroups = useMemo(() => groupDecksBySeries(), [])
  const totalStats = useMemo(() => summarizeProgress(progressMap), [progressMap])
  const [expandedSeries, setExpandedSeries] = useState<Record<string, boolean>>(() => ({
    [activeDeck.series]: true,
  }))

  useEffect(() => {
    if (open) {
      setExpandedSeries((prev) =>
        prev[activeDeck.series] ? prev : { [activeDeck.series]: true }
      )
    }
  }, [open, activeDeck.series])

  useEffect(() => {
    if (!open || totalStats.totalCount === 0) return
    let active = true
    vocabService
      .loadAllDecks()
      .then(() => {
        if (active) setAllDecksReady(true)
      })
      .catch(() => {
        // Fallback gracefully to cached decks only
      })
    return () => {
      active = false
    }
  }, [open, totalStats.totalCount])

  useEffect(() => {
    if (!open) return
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutsideClick)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const renderDeckItem = (deck: VocabDeck) => {
    const active = deck.id === activeDeck.id
    const fraction = formatDeckFraction(deck)
    const cachedDataset = vocabService.getCachedDataset(deck.vocabUrl)
    const deckStats =
      cachedDataset && totalStats.totalCount > 0
        ? summarizeDeckProgress(progressMap, cachedDataset.nodes)
        : null
    return (
      <button
        key={deck.id}
        type="button"
        onClick={() => {
          onChangeDeck(deck.id)
          setOpen(false)
        }}
        className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
          active ? tCfg.accentSoftClass : tCfg.hoverBgClass
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className={`w-12 shrink-0 text-center font-mono text-[11px] font-bold py-0.5 rounded-md leading-none tabular-nums ${
                active ? 'bg-current/12' : tCfg.subtleBgClass
              }`}
            >
              {fraction}
            </span>
            <span className="text-xs font-semibold truncate">{deck.subtitle}</span>
          </div>
          <div className={`mt-1 text-[11px] truncate tabular-nums ${tCfg.mutedTextClass}`}>
            {deck.wordCount} 词 · {deck.groupCount} 组 ·{' '}
            {deck.sentenceCount ? `${deck.sentenceCount} 句` : '图谱已就绪'}
            {deckStats && (deckStats.knownCount > 0 || deckStats.newCount > 0) && (
              <>
                {' · '}
                {deckStats.knownCount > 0 && `已掌握 ${deckStats.knownCount}`}
                {deckStats.knownCount > 0 && deckStats.newCount > 0 && ' · '}
                {deckStats.newCount > 0 && `生词 ${deckStats.newCount}`}
              </>
            )}
          </div>
          {deckStats && (deckStats.knownCount > 0 || deckStats.newCount > 0) && (
            <div
              className={`mt-1.5 h-1 w-full rounded-full overflow-hidden flex ${
                tCfg.isDark ? 'bg-white/10' : 'bg-slate-900/10'
              }`}
            >
              {deckStats.knownCount > 0 && (
                <div
                  className="h-full"
                  style={{
                    width: `${(deckStats.knownCount / Math.max(1, deck.wordCount)) * 100}%`,
                    backgroundColor: tCfg.isDark ? '#4ADE80' : '#16A34A',
                  }}
                />
              )}
              {deckStats.newCount > 0 && (
                <div
                  className="h-full"
                  style={{
                    width: `${(deckStats.newCount / Math.max(1, deck.wordCount)) * 100}%`,
                    backgroundColor: tCfg.isDark ? '#FBBF24' : '#D97706',
                  }}
                />
              )}
            </div>
          )}
        </div>
        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
      </button>
    )
  }

  return (
    <div ref={menuRef} className="pointer-events-auto relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 backdrop-blur-md transition cursor-pointer ${
          open ? `${tCfg.panelSolidClass}` : `${tCfg.panelClass} ${tCfg.hoverBgClass}`
        }`}
        title={`${activeDeck.series} · ${activeFraction}（${activeDeck.wordCount} 词）`}
        aria-label="切换词库"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Layers className="w-3.5 h-3.5 shrink-0" style={{ color: tCfg.swatch }} />
        <span className="hidden sm:inline leading-none">{activeDeck.shortSeries}</span>
        <span className="hidden sm:inline opacity-40 leading-none">·</span>
        <span className="font-mono text-xs font-bold leading-none">{activeFraction}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${tCfg.mutedTextClass} ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute left-0 mt-2 w-72 max-h-[75vh] overflow-y-auto thin-scrollbar rounded-2xl border backdrop-blur-xl p-1.5 z-50 ${tCfg.panelSolidClass}`}
        >
          <div className="space-y-1.5">
            {seriesGroups.map((group, gIdx) => {
              const isExpanded = Boolean(expandedSeries[group.series])
              return (
                <div key={group.series}>
                  {gIdx > 0 && <div className={`my-1 mx-2 border-t ${tCfg.borderClass}`} />}
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedSeries((prev) => ({
                        ...prev,
                        [group.series]: !prev[group.series],
                      }))
                    }
                    className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-2 text-[11px] transition cursor-pointer ${
                      isExpanded ? tCfg.subtleBgClass : ''
                    } ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <ChevronDown
                        className={`w-3 h-3 shrink-0 transition-transform duration-150 ${
                          isExpanded ? 'rotate-0' : '-rotate-90'
                        }`}
                      />
                      <span className="font-semibold truncate">{group.series}</span>
                    </span>
                    <span className="font-mono text-[10px] tabular-nums inline-flex items-center shrink-0">
                      {group.decks.length > 1 && (
                        <>
                          <span>{group.decks.length} 辑</span>
                          <span className="mx-1 opacity-60">·</span>
                        </>
                      )}
                      <span className="min-w-[44px] text-right">{group.totalWords} 词</span>
                    </span>
                  </button>
                  {isExpanded && (
                    <div className="mt-1 space-y-0.5">{group.decks.map(renderDeckItem)}</div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
