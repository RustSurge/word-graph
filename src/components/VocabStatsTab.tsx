import { useMemo } from 'react'
import { BarChart3, Network } from 'lucide-react'
import { formatDeckFraction } from '../constants/decks'
import { getThemeConfig } from '../constants/themes'
import { summarizeAllDecksProgress, type DeckSearchEntry } from '../services/vocabService'
import type { WordProgressMap } from '../types/progress'
import type { ThemeMode } from '../types/vocab'

interface VocabStatsTabProps {
  entries: DeckSearchEntry[]
  progressMap: WordProgressMap
  theme: ThemeMode
  onSelectDeckFilter: (deckId: string) => void
  onOpenDeckGraph: (deckId: string, firstWordId: string) => void
}

export function VocabStatsTab({
  entries,
  progressMap,
  theme,
  onSelectDeckFilter,
  onOpenDeckGraph,
}: VocabStatsTabProps) {
  const tCfg = getThemeConfig(theme)
  const summary = useMemo(
    () => summarizeAllDecksProgress(entries, progressMap),
    [entries, progressMap]
  )

  const overallPercent =
    summary.uniqueTotalWords > 0
      ? Math.round((summary.uniqueKnownCount / summary.uniqueTotalWords) * 100)
      : 0

  const seriesGroups = useMemo(() => {
    const map = new Map<string, typeof summary.decks>()
    for (const item of summary.decks) {
      const list = map.get(item.deck.series) ?? []
      list.push(item)
      map.set(item.deck.series, list)
    }
    return Array.from(map.entries())
  }, [summary.decks])

  return (
    <div className="space-y-5">
      {/* Top Overview Banner */}
      <div className={`rounded-2xl border p-4 sm:p-5 ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tCfg.accentSoftClass}`}
            >
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">全系列词库掌握度看板</h3>
              <p className={`text-[11px] ${tCfg.mutedTextClass}`}>
                去重汇总 {summary.decks.length} 套词库共 {summary.uniqueTotalWords} 个独立核心词
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs tabular-nums">
            <div>
              <div className={`text-[11px] ${tCfg.mutedTextClass}`}>已掌握</div>
              <div
                className="font-mono font-bold text-sm"
                style={{ color: tCfg.isDark ? '#4ADE80' : '#15803D' }}
              >
                {summary.uniqueKnownCount} 词 ({overallPercent}%)
              </div>
            </div>
            <div>
              <div className={`text-[11px] ${tCfg.mutedTextClass}`}>生词待巩固</div>
              <div
                className="font-mono font-bold text-sm"
                style={{ color: tCfg.isDark ? '#FBBF24' : '#B45309' }}
              >
                {summary.uniqueNewCount} 词
              </div>
            </div>
          </div>
        </div>

        <div
          className={`mt-3 h-2 w-full rounded-full overflow-hidden flex ${
            tCfg.isDark ? 'bg-white/8' : 'bg-slate-900/8'
          }`}
        >
          {summary.uniqueKnownCount > 0 && (
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${(summary.uniqueKnownCount / Math.max(1, summary.uniqueTotalWords)) * 100}%`,
                backgroundColor: tCfg.isDark ? '#4ADE80' : '#16A34A',
              }}
            />
          )}
          {summary.uniqueNewCount > 0 && (
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${(summary.uniqueNewCount / Math.max(1, summary.uniqueTotalWords)) * 100}%`,
                backgroundColor: tCfg.isDark ? '#FBBF24' : '#D97706',
              }}
            />
          )}
        </div>
      </div>

      {/* Per-Series Deck Breakdown */}
      {seriesGroups.map(([seriesTitle, deckItems]) => (
        <div key={seriesTitle} className="space-y-2.5">
          <h4 className={`text-xs font-semibold px-0.5 ${tCfg.mutedTextClass}`}>{seriesTitle}</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {deckItems.map(({ deck, totalWords, newCount, knownCount, knownPercent }) => {
              const entry = entries.find((e) => e.deck.id === deck.id)
              const firstWordId = entry?.nodes[0]?.id
              const hasMarked = newCount > 0 || knownCount > 0
              return (
                <div
                  key={deck.id}
                  className={`rounded-xl border p-3.5 transition ${tCfg.subtleBgClass} ${tCfg.borderClass}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-1.5 py-0.5 rounded-md font-mono text-[11px] font-bold ${tCfg.accentSoftClass}`}
                        >
                          {formatDeckFraction(deck)}
                        </span>
                        <span className="text-xs font-bold truncate">{deck.subtitle}</span>
                      </div>
                      <p className={`mt-1 text-[11px] font-mono tabular-nums ${tCfg.mutedTextClass}`}>
                        已掌握 {knownCount}/{totalWords} ({knownPercent}%) · 生词 {newCount}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {hasMarked && (
                        <button
                          type="button"
                          onClick={() => onSelectDeckFilter(deck.id)}
                          className={`px-2 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                          title="在词汇列表中查看本词库已标记词汇"
                        >
                          筛选
                        </button>
                      )}
                      {firstWordId && (
                        <button
                          type="button"
                          onClick={() => onOpenDeckGraph(deck.id, firstWordId)}
                          className={`p-1.5 rounded-lg border transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass} ${tCfg.mutedTextClass}`}
                          title={`打开 ${deck.shortSeries} ${formatDeckFraction(deck)} 图谱`}
                          aria-label={`打开 ${deck.shortSeries} 图谱`}
                        >
                          <Network className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    className={`mt-2.5 h-1.5 w-full rounded-full overflow-hidden flex ${
                      tCfg.isDark ? 'bg-white/8' : 'bg-slate-900/8'
                    }`}
                  >
                    {knownCount > 0 && (
                      <div
                        className="h-full"
                        style={{
                          width: `${(knownCount / Math.max(1, totalWords)) * 100}%`,
                          backgroundColor: tCfg.isDark ? '#4ADE80' : '#16A34A',
                        }}
                      />
                    )}
                    {newCount > 0 && (
                      <div
                        className="h-full"
                        style={{
                          width: `${(newCount / Math.max(1, totalWords)) * 100}%`,
                          backgroundColor: tCfg.isDark ? '#FBBF24' : '#D97706',
                        }}
                      />
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
