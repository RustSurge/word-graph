import { useMemo, useState } from 'react'
import { BarChart3, ChevronDown, Network } from 'lucide-react'
import { formatDeckFraction } from '../constants/decks'
import { getThemeConfig } from '../constants/themes'
import { summarizeAllDecksProgress, type DeckSearchEntry } from '../services/vocabService'
import type { StudyPlanStore } from '../types/plan'
import type { WordProgressMap } from '../types/progress'
import type { ThemeMode } from '../types/vocab'
import { LearningHeatmap } from './LearningHeatmap'

interface VocabStatsTabProps {
  entries: DeckSearchEntry[]
  progressMap: WordProgressMap
  planStore?: StudyPlanStore | null
  theme: ThemeMode
  onSelectDeckFilter: (deckId: string) => void
  onOpenDeckGraph: (deckId: string, firstWordId: string) => void
}

export function VocabStatsTab({
  entries,
  progressMap,
  planStore = null,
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
    return Array.from(map.entries()).map(([series, decks]) => {
      const totalWords = decks.reduce((sum, d) => sum + d.totalWords, 0)
      const knownCount = decks.reduce((sum, d) => sum + d.knownCount, 0)
      const newCount = decks.reduce((sum, d) => sum + d.newCount, 0)
      const knownPercent = totalWords > 0 ? Math.round((knownCount / totalWords) * 100) : 0
      return {
        series,
        decks,
        totalWords,
        knownCount,
        newCount,
        knownPercent,
        hasProgress: knownCount > 0 || newCount > 0,
      }
    })
  }, [summary.decks])

  const [expandedSeries, setExpandedSeries] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {}
    let anyWithProgress = false
    for (const group of seriesGroups) {
      if (group.hasProgress) {
        initial[group.series] = true
        anyWithProgress = true
      }
    }
    if (!anyWithProgress) {
      if (seriesGroups[0]) initial[seriesGroups[0].series] = true
      const firstSitcom = seriesGroups.find((g) => g.series.includes('情景剧 A'))
      if (firstSitcom) initial[firstSitcom.series] = true
    }
    return initial
  })

  const allExpanded =
    seriesGroups.length > 0 && seriesGroups.every((g) => Boolean(expandedSeries[g.series]))

  const handleToggleAllSeries = () => {
    if (allExpanded) {
      setExpandedSeries({})
    } else {
      const next: Record<string, boolean> = {}
      for (const g of seriesGroups) next[g.series] = true
      setExpandedSeries(next)
    }
  }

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

          <div className="flex items-center gap-4 text-xs tabular-nums flex-wrap">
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
            {seriesGroups.length > 1 && (
              <button
                type="button"
                onClick={handleToggleAllSeries}
                className={`px-2.5 py-1 rounded-xl border text-[11px] font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass} ${tCfg.mutedTextClass}`}
              >
                {allExpanded ? '全部收起' : '全部展开'}
              </button>
            )}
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

      {/* 90-day Learning Activity Heatmap & 8-week Trend */}
      <LearningHeatmap
        progressMap={progressMap}
        planStore={planStore}
        theme={theme}
      />

      {/* Per-Series Deck Breakdown */}
      {seriesGroups.map((group) => {
        const { series: seriesTitle, decks: deckItems, totalWords, knownCount, newCount, knownPercent } = group
        const isExpanded = Boolean(expandedSeries[seriesTitle])
        return (
          <div
            key={seriesTitle}
            className={`rounded-2xl border overflow-hidden ${tCfg.borderClass}`}
          >
            <button
              type="button"
              aria-expanded={isExpanded}
              onClick={() =>
                setExpandedSeries((prev) => ({
                  ...prev,
                  [seriesTitle]: !prev[seriesTitle],
                }))
              }
              className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                isExpanded ? tCfg.subtleBgClass : ''
              } ${tCfg.hoverBgClass}`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${tCfg.mutedTextClass} ${
                    isExpanded ? 'rotate-0' : '-rotate-90'
                  }`}
                />
                <span className="text-xs font-bold truncate">{seriesTitle}</span>
                <span
                  className={`shrink-0 px-1.5 py-0.5 rounded-md font-mono text-[10px] tabular-nums ${tCfg.subtleBgClass} ${tCfg.mutedTextClass}`}
                >
                  {deckItems.length} 辑
                </span>
              </span>

              <span className="flex items-center gap-2.5 shrink-0">
                <span className={`font-mono text-[11px] tabular-nums ${tCfg.mutedTextClass}`}>
                  已掌握 {knownCount}/{totalWords} ({knownPercent}%)
                  {newCount > 0 && ` · 生词 ${newCount}`}
                </span>
                <span
                  className={`hidden sm:flex w-16 h-1.5 rounded-full overflow-hidden shrink-0 ${
                    tCfg.isDark ? 'bg-white/8' : 'bg-slate-900/8'
                  }`}
                >
                  {knownCount > 0 && (
                    <span
                      className="h-full"
                      style={{
                        width: `${(knownCount / Math.max(1, totalWords)) * 100}%`,
                        backgroundColor: tCfg.isDark ? '#4ADE80' : '#16A34A',
                      }}
                    />
                  )}
                  {newCount > 0 && (
                    <span
                      className="h-full"
                      style={{
                        width: `${(newCount / Math.max(1, totalWords)) * 100}%`,
                        backgroundColor: tCfg.isDark ? '#FBBF24' : '#D97706',
                      }}
                    />
                  )}
                </span>
              </span>
            </button>

            {isExpanded && (
              <div className={`p-2.5 border-t grid grid-cols-1 sm:grid-cols-2 gap-2.5 ${tCfg.borderClass}`}>
                {deckItems.map(({ deck, totalWords: dTotal, newCount: dNew, knownCount: dKnown, knownPercent: dPct }) => {
                  const entry = entries.find((e) => e.deck.id === deck.id)
                  const firstWordId = entry?.nodes[0]?.id
                  const hasMarked = dNew > 0 || dKnown > 0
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
                            已掌握 {dKnown}/{dTotal} ({dPct}%) · 生词 {dNew}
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
                        {dKnown > 0 && (
                          <div
                            className="h-full"
                            style={{
                              width: `${(dKnown / Math.max(1, dTotal)) * 100}%`,
                              backgroundColor: tCfg.isDark ? '#4ADE80' : '#16A34A',
                            }}
                          />
                        )}
                        {dNew > 0 && (
                          <div
                            className="h-full"
                            style={{
                              width: `${(dNew / Math.max(1, dTotal)) * 100}%`,
                              backgroundColor: tCfg.isDark ? '#FBBF24' : '#D97706',
                            }}
                          />
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
