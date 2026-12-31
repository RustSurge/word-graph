import { useMemo, useState } from 'react'
import { Flame } from 'lucide-react'
import { getThemeConfig } from '../constants/themes'
import { formatLocalDate } from '../services/planService'
import { buildLearningActivityHeatmap, type HeatmapDayCell } from '../services/statsService'
import type { StudyPlanStore } from '../types/plan'
import type { WordProgressMap } from '../types/progress'
import type { ThemeMode } from '../types/vocab'

interface LearningHeatmapProps {
  progressMap: WordProgressMap
  planStore?: StudyPlanStore | null
  theme: ThemeMode
  compact?: boolean
}

const WEEKDAY_LABELS = ['一', '', '三', '', '五', '', ''] as const

function getLevelPalette(theme: ThemeMode, isDark: boolean): readonly [string, string, string, string, string] {
  if (isDark) {
    return ['rgba(255,255,255,0.06)', '#0E4429', '#006D32', '#26A641', '#39D353']
  }
  if (theme === 'parchment') {
    return ['rgba(120,90,40,0.10)', '#D5E5B8', '#98C379', '#569A46', '#2D6A2E']
  }
  return ['rgba(15,23,42,0.06)', '#C6E48B', '#7BC96F', '#239A3B', '#196127']
}

export function LearningHeatmap({
  progressMap,
  planStore = null,
  theme,
  compact = false,
}: LearningHeatmapProps) {
  const tCfg = getThemeConfig(theme)
  const palette = useMemo(() => getLevelPalette(theme, tCfg.isDark), [theme, tCfg.isDark])
  const todayDate = formatLocalDate()
  const summary = useMemo(
    () => buildLearningActivityHeatmap(progressMap, planStore, 91, todayDate),
    [progressMap, planStore, todayDate]
  )

  const cellByDate = useMemo(() => {
    const map = new Map<string, HeatmapDayCell>()
    for (const week of summary.weeks) {
      for (const cell of week) {
        map.set(cell.date, cell)
      }
    }
    return map
  }, [summary.weeks])

  const [hoveredDate, setHoveredDate] = useState<string | null>(null)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const activeDate = hoveredDate ?? selectedDate
  const activeCell = activeDate ? (cellByDate.get(activeDate) ?? null) : null

  const monthByWeekIdx = useMemo(() => {
    const map = new Map<number, string>()
    for (const m of summary.monthLabels) {
      map.set(m.weekIndex, m.label)
    }
    return map
  }, [summary.monthLabels])

  const maxWeeklyTotal = useMemo(() => {
    let maxVal = 1
    for (const w of summary.weeklyTrend) {
      const total = w.knownCount + w.newCount
      if (total > maxVal) maxVal = total
    }
    return maxVal
  }, [summary.weeklyTrend])

  const cellSizeClass = compact ? 'w-3 h-3' : 'w-3 h-3 sm:w-3.5 sm:h-3.5'
  const knownBarColor = tCfg.isDark ? '#4ADE80' : '#16A34A'
  const newBarColor = tCfg.isDark ? '#FBBF24' : '#D97706'

  return (
    <div
      className={`rounded-2xl border ${compact ? 'p-4' : 'p-4 sm:p-5'} space-y-4 ${tCfg.subtleBgClass} ${tCfg.borderClass}`}
    >
      {/* Header & key metrics */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: tCfg.isDark
                ? 'rgba(249, 115, 22, 0.16)'
                : 'rgba(234, 88, 12, 0.12)',
              color: tCfg.isDark ? '#FB923C' : '#EA580C',
            }}
          >
            <Flame className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold leading-tight">近 90 天学习热力图</h3>
            <p className={`text-[11px] font-mono ${tCfg.mutedTextClass}`}>
              {summary.startDate} ~ {summary.endDate} · 最长连续 {summary.longestStreak} 天
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs tabular-nums flex-wrap">
          <div>
            <div className={`text-[10px] ${tCfg.mutedTextClass}`}>连续学习</div>
            <div
              className="font-mono font-bold text-sm"
              style={{ color: tCfg.isDark ? '#FB923C' : '#EA580C' }}
            >
              {summary.currentStreak} 天
            </div>
          </div>
          <div>
            <div className={`text-[10px] ${tCfg.mutedTextClass}`}>活跃天数</div>
            <div className="font-mono font-bold text-sm">{summary.activeDays} 天</div>
          </div>
          <div>
            <div className={`text-[10px] ${tCfg.mutedTextClass}`}>近 7 天掌握</div>
            <div
              className="font-mono font-bold text-sm"
              style={{ color: knownBarColor }}
            >
              {summary.recent7Known} 词
            </div>
          </div>
        </div>
      </div>

      {/* Main content: 90-day grid + 8-week trend */}
      <div className={`grid gap-4 ${compact ? 'grid-cols-1 xl:grid-cols-[minmax(0,1fr)_280px]' : 'grid-cols-1 lg:grid-cols-[minmax(0,1fr)_260px]'}`}>
        {/* 7-row Monday-aligned Heatmap Grid */}
        <div className="min-w-0 space-y-2">
          <div className="overflow-x-auto thin-scrollbar pb-1">
            <div className="inline-flex flex-col gap-1 min-w-max pr-4">
              {/* Month labels row */}
              <div className="flex items-center gap-1 pl-5 text-[10px] font-mono opacity-75">
                {summary.weeks.map((_, wIdx) => (
                  <div
                    key={wIdx}
                    className={`shrink-0 leading-none h-3 ${compact ? 'w-3' : 'w-3 sm:w-3.5'}`}
                  >
                    <span className="whitespace-nowrap">{monthByWeekIdx.get(wIdx) ?? ''}</span>
                  </div>
                ))}
              </div>

              {/* Grid with weekday labels */}
              <div className="flex items-start gap-1.5">
                <div className="w-3.5 grid grid-rows-7 gap-1 pr-0.5 text-[10px] leading-none opacity-65 shrink-0">
                  {WEEKDAY_LABELS.map((lbl, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center justify-end ${compact ? 'h-3' : 'h-3 sm:h-3.5'}`}
                    >
                      {lbl}
                    </div>
                  ))}
                </div>

                <div
                  className="grid grid-flow-col grid-rows-7 gap-1"
                  onMouseLeave={() => setHoveredDate(null)}
                >
                  {summary.weeks.flatMap((week) =>
                    week.map((cell) => {
                      const isSelected = selectedDate === cell.date
                      if (!cell.inWindow) {
                        return (
                          <div
                            key={cell.date}
                            className={`${cellSizeClass} rounded-[3px] opacity-0 pointer-events-none`}
                            aria-hidden="true"
                          />
                        )
                      }
                      const desc = `${cell.date}：掌握 ${cell.knownCount} 词 · 生词 ${cell.newCount} 词 · 打卡 ${cell.checkinCount} 次`
                      return (
                        <button
                          key={cell.date}
                          type="button"
                          onMouseEnter={() => setHoveredDate(cell.date)}
                          onFocus={() => setHoveredDate(cell.date)}
                          onClick={() =>
                            setSelectedDate((prev) => (prev === cell.date ? null : cell.date))
                          }
                          title={desc}
                          aria-label={desc}
                          style={{
                            backgroundColor: palette[cell.level],
                            boxShadow: isSelected
                              ? `0 0 0 1.5px ${tCfg.swatch}`
                              : cell.isToday
                                ? `inset 0 0 0 1px ${tCfg.swatch}`
                                : undefined,
                          }}
                          className={`${cellSizeClass} rounded-[3px] transition-transform cursor-pointer hover:scale-110 focus:outline-none`}
                        />
                      )
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Detail strip + Legend */}
          <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
            <div className={`min-h-[16px] font-mono ${tCfg.mutedTextClass}`}>
              {activeCell ? (
                <span>
                  <strong className={tCfg.pageTextClass}>{activeCell.date}</strong> · 掌握{' '}
                  <span style={{ color: knownBarColor }}>{activeCell.knownCount}</span> 词 · 生词{' '}
                  <span style={{ color: newBarColor }}>{activeCell.newCount}</span> 词 · 打卡{' '}
                  {activeCell.checkinCount} 次
                </span>
              ) : (
                <span>
                  悬停或点击格子查看明细（累计打卡 {summary.totalCheckins} 次）
                </span>
              )}
            </div>

            <div className={`inline-flex items-center gap-1 text-[10px] shrink-0 ${tCfg.mutedTextClass}`}>
              <span>少</span>
              {palette.map((bg, lvl) => (
                <span
                  key={lvl}
                  className="w-2.5 h-2.5 rounded-[2px] inline-block"
                  style={{ backgroundColor: bg }}
                />
              ))}
              <span>多</span>
            </div>
          </div>
        </div>

        {/* Pure-CSS 8-week mastery trend */}
        <div
          className={`flex flex-col justify-between gap-2 pt-3 border-t ${
            compact
              ? 'xl:pt-0 xl:border-t-0 xl:border-l xl:pl-4'
              : 'lg:pt-0 lg:border-t-0 lg:border-l lg:pl-4'
          } ${tCfg.borderClass}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold">近 8 周掌握趋势</span>
            <div className={`flex items-center gap-2 text-[10px] ${tCfg.mutedTextClass}`}>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs" style={{ backgroundColor: knownBarColor }} />
                掌握
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-xs" style={{ backgroundColor: newBarColor }} />
                生词
              </span>
            </div>
          </div>

          <div className={`grid grid-cols-8 gap-1.5 items-end ${compact ? 'h-20' : 'h-24'} pt-1`}>
            {summary.weeklyTrend.map((week) => {
              const total = week.knownCount + week.newCount
              const tooltip = `${week.weekStart} ~ ${week.weekEnd}：掌握 ${week.knownCount} 词 · 生词 ${week.newCount} 词 · 打卡 ${week.checkinCount} 次`
              return (
                <div
                  key={week.weekStart}
                  className="h-full flex flex-col items-center justify-end gap-0.5 min-w-0"
                  title={tooltip}
                >
                  <div className="flex-1 w-full flex flex-col justify-end items-center gap-0.5">
                    {total > 0 && (
                      <span className={`text-[9px] font-mono leading-none tabular-nums ${tCfg.mutedTextClass}`}>
                        {total}
                      </span>
                    )}
                    <div
                      className={`shrink-0 w-full max-w-[20px] rounded-t-md overflow-hidden flex flex-col-reverse ${
                        total === 0 ? 'h-[3px]' : ''
                      }`}
                      style={{
                        height: total === 0 ? '3px' : `${Math.min(82, Math.max(8, Math.round((total / maxWeeklyTotal) * 82)))}%`,
                        backgroundColor: total === 0 ? palette[0] : 'transparent',
                      }}
                    >
                      {week.knownCount > 0 && (
                        <div
                          style={{
                            flexGrow: week.knownCount,
                            minHeight: '2px',
                            backgroundColor: knownBarColor,
                          }}
                        />
                      )}
                      {week.newCount > 0 && (
                        <div
                          style={{
                            flexGrow: week.newCount,
                            minHeight: '2px',
                            backgroundColor: newBarColor,
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          <div className={`grid grid-cols-8 gap-1.5 text-center font-mono text-[9px] leading-none ${tCfg.mutedTextClass}`}>
            {summary.weeklyTrend.map((week) => (
              <span key={week.weekStart} className="truncate">
                {week.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
