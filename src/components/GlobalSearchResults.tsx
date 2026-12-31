import { Globe2, Loader2 } from 'lucide-react'
import { formatDeckFraction, getDeckById, VOCAB_DECKS } from '../constants/decks'
import { formatPosAbbr, getThemeConfig, resolveGroupColor } from '../constants/themes'
import type { GlobalSearchMatch } from '../services/vocabService'
import type { ThemeMode } from '../types/vocab'

interface GlobalSearchResultsProps {
  query: string
  activeDeckId: string
  localCount: number
  theme: ThemeMode
  loading: boolean
  error: string | null
  matches: GlobalSearchMatch[]
  activeIdx: number
  onHoverItem: (globalRenderIdx: number) => void
  onSelectMatch: (match: GlobalSearchMatch) => void
  registerItemRef: (globalRenderIdx: number, el: HTMLButtonElement | null) => void
}

export function GlobalSearchResults({
  query,
  activeDeckId,
  localCount,
  theme,
  loading,
  error,
  matches,
  activeIdx,
  onHoverItem,
  onSelectMatch,
  registerItemRef,
}: GlobalSearchResultsProps) {
  const tCfg = getThemeConfig(theme)
  const activeDeck = getDeckById(activeDeckId)
  const activeBadge = `${activeDeck.shortSeries} · ${formatDeckFraction(activeDeck)}`
  const otherDeckCount = Math.max(VOCAB_DECKS.length - 1, 0)

  // Avoid showing redundant chrome when local matches exist and other decks have none
  if (localCount > 0 && !loading && !error && matches.length === 0) {
    return null
  }

  return (
    <div className={localCount > 0 ? `border-t ${tCfg.borderClass}` : ''}>
      <div
        className={`px-3.5 py-1.5 flex items-center justify-between gap-2 text-[11px] font-medium ${tCfg.subtleBgClass} ${tCfg.mutedTextClass}`}
      >
        <span className="inline-flex items-center gap-1.5 truncate">
          <Globe2 className="w-3 h-3 shrink-0" />
          <span className="truncate">
            {localCount === 0
              ? `当前词库（${activeBadge}）无匹配 · 全系列查找`
              : `其他词库匹配（其余 ${otherDeckCount} 辑）`}
          </span>
        </span>
        {loading ? (
          <Loader2 className="w-3 h-3 animate-spin shrink-0" />
        ) : (
          !error && <span className="font-mono shrink-0">{matches.length} 项</span>
        )}
      </div>

      {loading ? (
        <div className={`px-3.5 py-3 flex items-center justify-center gap-2 text-xs ${tCfg.mutedTextClass}`}>
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>正在检索全系列 {VOCAB_DECKS.length} 套词库...</span>
        </div>
      ) : error ? (
        <div className="px-3.5 py-3 text-xs text-center text-rose-400">{error}</div>
      ) : matches.length === 0 ? (
        <div className={`px-3.5 py-3.5 text-xs text-center ${tCfg.mutedTextClass}`}>
          全系列 {VOCAB_DECKS.length} 套词库中均未找到匹配 “{query}” 的单词
        </div>
      ) : (
        matches.map((match, i) => {
          const renderIdx = localCount + i
          const isActive = renderIdx === activeIdx
          const deckBadge = `${match.deck.shortSeries} · ${formatDeckFraction(match.deck)}`
          const gColor = match.group
            ? resolveGroupColor(match.group.id, match.group.color, theme)
            : '#6366F1'
          return (
            <button
              key={`${match.deck.id}:${match.node.id}`}
              ref={(el) => registerItemRef(renderIdx, el)}
              type="button"
              onMouseEnter={() => onHoverItem(renderIdx)}
              onMouseDown={(e) => {
                e.preventDefault()
                onSelectMatch(match)
              }}
              className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                isActive ? tCfg.accentSoftClass : tCfg.hoverBgClass
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm">{match.node.word}</span>
                  <span className={`text-[11px] font-mono ${tCfg.mutedTextClass}`}>
                    {formatPosAbbr(match.node.pos)}
                  </span>
                </div>
                <div className={`text-xs truncate ${tCfg.mutedTextClass}`}>{match.node.meaning}</div>
              </div>
              <div className="shrink-0 flex items-center gap-1.5">
                {match.group && (
                  <span
                    className="hidden sm:inline-block text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                    style={{ backgroundColor: `${gColor}20`, color: gColor }}
                  >
                    {match.group.name}
                  </span>
                )}
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-md font-mono font-semibold ${tCfg.accentSoftClass}`}
                >
                  {deckBadge}
                </span>
              </div>
            </button>
          )
        })
      )}
    </div>
  )
}
