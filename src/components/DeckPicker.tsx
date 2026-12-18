import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Layers } from 'lucide-react'
import {
  formatDeckFraction,
  getDeckById,
  groupDecksBySeries,
  type VocabDeck,
} from '../constants/decks'
import { getThemeConfig } from '../constants/themes'
import type { ThemeMode } from '../types/vocab'

interface DeckPickerProps {
  activeDeckId: string
  theme: ThemeMode
  onChangeDeck: (deckId: string) => void
}

export function DeckPicker({ activeDeckId, theme, onChangeDeck }: DeckPickerProps) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const tCfg = getThemeConfig(theme)
  const activeDeck = getDeckById(activeDeckId)
  const activeFraction = formatDeckFraction(activeDeck)
  const seriesGroups = groupDecksBySeries()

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
              className={`w-11 shrink-0 text-center font-mono text-[11px] font-bold py-0.5 rounded-md leading-none tabular-nums ${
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
          </div>
        </div>
        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
      </button>
    )
  }

  return (
    <div ref={menuRef} className="pointer-events-auto relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl border text-xs font-semibold backdrop-blur-md transition cursor-pointer ${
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
          <div className="space-y-2">
            {seriesGroups.map((group, gIdx) => (
              <div key={group.series}>
                {gIdx > 0 && <div className={`my-1.5 mx-2 border-t ${tCfg.borderClass}`} />}
                <div
                  className={`px-2.5 pt-1 pb-1 flex items-center justify-between gap-2 text-[11px] ${tCfg.mutedTextClass}`}
                >
                  <span className="font-semibold truncate">{group.series}</span>
                  <span className="font-mono text-[10px] tabular-nums inline-flex items-center shrink-0">
                    {group.decks.length > 1 && (
                      <>
                        <span>{group.decks.length} 辑</span>
                        <span className="mx-1 opacity-60">·</span>
                      </>
                    )}
                    <span className="min-w-[44px] text-right">{group.totalWords} 词</span>
                  </span>
                </div>
                <div className="space-y-0.5">{group.decks.map(renderDeckItem)}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
