import type { StudyPlanStore } from '../types/plan'
import type { WordProgressMap } from '../types/progress'
import { formatLocalDate } from './planService'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const DAY_MS = 86_400_000

export interface HeatmapDayCell {
  date: string
  inWindow: boolean
  isFuture: boolean
  isToday: boolean
  /** 0 = Mon ... 6 = Sun */
  dayOfWeek: number
  knownCount: number
  newCount: number
  checkinCount: number
  activityScore: number
  level: 0 | 1 | 2 | 3 | 4
}

export interface WeeklyTrendPoint {
  weekStart: string
  weekEnd: string
  label: string
  knownCount: number
  newCount: number
  checkinCount: number
  activityScore: number
}

export interface LearningHeatmapSummary {
  startDate: string
  endDate: string
  days: number
  /** Columns aligned Mon (row 0) through Sun (row 6) */
  weeks: HeatmapDayCell[][]
  monthLabels: Array<{ weekIndex: number; label: string }>
  activeDays: number
  currentStreak: number
  longestStreak: number
  recent7Known: number
  recent7New: number
  totalCheckins: number
  weeklyTrend: WeeklyTrendPoint[]
}

interface DayTotals {
  knownCount: number
  newCount: number
  checkinCount: number
}

function parseUtcDayMs(dateStr: string): number | null {
  if (!DATE_RE.test(dateStr)) return null
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return null
  return Date.UTC(y, m - 1, d)
}

function formatUtcDate(ms: number): string {
  const dt = new Date(ms)
  const y = dt.getUTCFullYear()
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0')
  const d = String(dt.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function shiftDate(dateStr: string, deltaDays: number): string {
  const ms = parseUtcDayMs(dateStr)
  if (ms === null) return dateStr
  return formatUtcDate(ms + deltaDays * DAY_MS)
}

function getMondayIndex(dateStr: string): number {
  const ms = parseUtcDayMs(dateStr)
  if (ms === null) return 0
  return (new Date(ms).getUTCDay() + 6) % 7
}

function computeActivityLevel(score: number): 0 | 1 | 2 | 3 | 4 {
  if (score <= 0) return 0
  if (score <= 4) return 1
  if (score <= 12) return 2
  if (score <= 24) return 3
  return 4
}

function getOrCreateTotals(map: Map<string, DayTotals>, date: string): DayTotals {
  let entry = map.get(date)
  if (!entry) {
    entry = { knownCount: 0, newCount: 0, checkinCount: 0 }
    map.set(date, entry)
  }
  return entry
}

function formatShortMonthDay(dateStr: string): string {
  const [, m, d] = dateStr.split('-').map(Number)
  return `${m}/${d}`
}

export function buildLearningActivityHeatmap(
  progressMap: WordProgressMap,
  planStore: StudyPlanStore | null | undefined,
  days = 91,
  todayDate = formatLocalDate()
): LearningHeatmapSummary {
  const safeDays = Math.max(7, Math.min(366, Math.round(days)))
  const endDate = DATE_RE.test(todayDate) ? todayDate : formatLocalDate()
  const startDate = shiftDate(endDate, -(safeDays - 1))

  const totalsByDate = new Map<string, DayTotals>()

  for (const item of Object.values(progressMap)) {
    if (!item || (item.status !== 'known' && item.status !== 'new')) continue
    if (typeof item.updatedAt !== 'number' || !Number.isFinite(item.updatedAt) || item.updatedAt <= 0) {
      continue
    }
    const date = formatLocalDate(item.updatedAt)
    if (date > endDate) continue
    const totals = getOrCreateTotals(totalsByDate, date)
    if (item.status === 'known') totals.knownCount += 1
    else totals.newCount += 1
  }

  let totalCheckins = 0
  if (planStore?.plans) {
    for (const plan of Object.values(planStore.plans)) {
      if (!plan?.checkins) continue
      for (const checkin of Object.values(plan.checkins)) {
        if (!checkin) continue
        const rawDate =
          typeof checkin.completedDate === 'string' && DATE_RE.test(checkin.completedDate)
            ? checkin.completedDate
            : typeof checkin.completedAt === 'number' &&
                Number.isFinite(checkin.completedAt) &&
                checkin.completedAt > 0
              ? formatLocalDate(checkin.completedAt)
              : null
        if (!rawDate || rawDate > endDate) continue
        getOrCreateTotals(totalsByDate, rawDate).checkinCount += 1
        totalCheckins += 1
      }
    }
  }

  const getScore = (t?: DayTotals): number =>
    t ? t.knownCount + t.newCount + t.checkinCount * 5 : 0

  // Monday-aligned 7-row grid spanning [startDate, endDate]
  const gridStart = shiftDate(startDate, -getMondayIndex(startDate))
  const gridEnd = shiftDate(endDate, 6 - getMondayIndex(endDate))
  const gridStartMs = parseUtcDayMs(gridStart) ?? 0
  const gridEndMs = parseUtcDayMs(gridEnd) ?? 0
  const totalGridDays = Math.round((gridEndMs - gridStartMs) / DAY_MS) + 1
  const weekCount = Math.max(1, Math.ceil(totalGridDays / 7))

  const weeks: HeatmapDayCell[][] = []
  const monthLabels: Array<{ weekIndex: number; label: string }> = []

  for (let w = 0; w < weekCount; w++) {
    const col: HeatmapDayCell[] = []
    let newMonthInWeek: number | null = null

    for (let dow = 0; dow < 7; dow++) {
      const date = formatUtcDate(gridStartMs + (w * 7 + dow) * DAY_MS)
      const inWindow = date >= startDate && date <= endDate
      const isFuture = date > endDate
      const totals = inWindow ? totalsByDate.get(date) : undefined
      const knownCount = totals?.knownCount ?? 0
      const newCount = totals?.newCount ?? 0
      const checkinCount = totals?.checkinCount ?? 0
      const activityScore = getScore(totals)
      if (inWindow && date.endsWith('-01')) {
        newMonthInWeek = Number(date.slice(5, 7))
      }
      col.push({
        date,
        inWindow,
        isFuture,
        isToday: date === endDate,
        dayOfWeek: dow,
        knownCount,
        newCount,
        checkinCount,
        activityScore,
        level: inWindow ? computeActivityLevel(activityScore) : 0,
      })
    }

    weeks.push(col)

    if (w === 0) {
      const firstInWindow = col.find((c) => c.inWindow)
      if (firstInWindow) {
        const m = Number(firstInWindow.date.slice(5, 7))
        monthLabels.push({ weekIndex: 0, label: `${m}月` })
      }
    } else if (newMonthInWeek !== null) {
      const last = monthLabels[monthLabels.length - 1]
      const label = `${newMonthInWeek}月`
      if (!last) {
        monthLabels.push({ weekIndex: w, label })
      } else if (w - last.weekIndex < 2) {
        if (last.weekIndex === 0) {
          monthLabels[monthLabels.length - 1] = { weekIndex: w, label }
        }
      } else {
        monthLabels.push({ weekIndex: w, label })
      }
    }
  }

  // Active days within [startDate, endDate]
  let activeDays = 0
  const startMs = parseUtcDayMs(startDate) ?? 0
  for (let i = 0; i < safeDays; i++) {
    const d = formatUtcDate(startMs + i * DAY_MS)
    if (getScore(totalsByDate.get(d)) > 0) {
      activeDays += 1
    }
  }

  // Longest streak across ALL dates <= endDate so longestStreak >= currentStreak always holds
  const sortedActiveDates = Array.from(totalsByDate.entries())
    .filter(([d, t]) => d <= endDate && getScore(t) > 0)
    .map(([d]) => d)
    .sort()
  let longestStreak = 0
  let run = 0
  let prevMs: number | null = null
  for (const d of sortedActiveDates) {
    const ms = parseUtcDayMs(d)
    if (ms === null) continue
    if (prevMs !== null && ms - prevMs === DAY_MS) {
      run += 1
    } else {
      run = 1
    }
    if (run > longestStreak) longestStreak = run
    prevMs = ms
  }

  // Current streak across ALL dates in progressMap + planStore (anchored at today or yesterday)
  const isActive = (date: string): boolean => getScore(totalsByDate.get(date)) > 0
  let currentStreak = 0
  let cursor: string | null = isActive(endDate)
    ? endDate
    : isActive(shiftDate(endDate, -1))
      ? shiftDate(endDate, -1)
      : null
  while (cursor && isActive(cursor)) {
    currentStreak += 1
    cursor = shiftDate(cursor, -1)
  }

  // Recent 7 days (including today)
  let recent7Known = 0
  let recent7New = 0
  for (let i = 0; i < 7; i++) {
    const d = shiftDate(endDate, -i)
    const totals = totalsByDate.get(d)
    if (!totals) continue
    recent7Known += totals.knownCount
    recent7New += totals.newCount
  }

  // Last 8 Mon–Sun weeks mastery trend
  const currentWeekStart = shiftDate(endDate, -getMondayIndex(endDate))
  const weeklyTrend: WeeklyTrendPoint[] = []
  for (let offset = -7; offset <= 0; offset++) {
    const weekStart = shiftDate(currentWeekStart, offset * 7)
    const weekEnd = shiftDate(weekStart, 6)
    let knownCount = 0
    let newCount = 0
    let checkinCount = 0
    for (let dow = 0; dow < 7; dow++) {
      const d = shiftDate(weekStart, dow)
      if (d > endDate) break
      const totals = totalsByDate.get(d)
      if (!totals) continue
      knownCount += totals.knownCount
      newCount += totals.newCount
      checkinCount += totals.checkinCount
    }
    weeklyTrend.push({
      weekStart,
      weekEnd,
      label: formatShortMonthDay(weekStart),
      knownCount,
      newCount,
      checkinCount,
      activityScore: knownCount + newCount + checkinCount * 5,
    })
  }

  return {
    startDate,
    endDate,
    days: safeDays,
    weeks,
    monthLabels,
    activeDays,
    currentStreak,
    longestStreak,
    recent7Known,
    recent7New,
    totalCheckins,
    weeklyTrend,
  }
}
