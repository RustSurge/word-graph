import { VOCAB_DECKS } from '../constants/decks'
import type { EssayDataset } from '../types/essay'
import type {
  PlanDayItem,
  StudyPlanCheckin,
  StudyPlanConfig,
  StudyPlanSchedule,
  StudyPlanStore,
} from '../types/plan'
import type { WordProgressMap } from '../types/progress'
import type { VocabNode } from '../types/vocab'
import { ApiHttpError } from './progressService'

export const MIN_PLAN_DAYS = 7
export const MAX_PLAN_DAYS = 120
export const DEFAULT_PLAN_DAYS = 30
export const DEFAULT_PLAN_DECK_ID = 'oxford-a1'
export const EBBINGHAUS_OFFSETS = [1, 2, 4, 7, 15] as const

const GUEST_PLAN_STORAGE_KEY = 'word-graph-guest-plan-v1'
const USER_PLAN_KEY_PREFIX = 'word-graph-user-plan-v1:'
const USER_PLAN_DIRTY_KEY_PREFIX = 'word-graph-user-plan-dirty-v1:'
const USER_PLAN_DELETED_KEY_PREFIX = 'word-graph-user-plan-deleted-v1:'
const VALID_DECK_IDS = new Set(VOCAB_DECKS.map((d) => d.id))
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function formatLocalDate(ts = Date.now()): string {
  const d = new Date(ts)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseUtcDayMs(dateStr: string): number | null {
  if (!DATE_RE.test(dateStr)) return null
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return null
  return Date.UTC(y, m - 1, d)
}

function shiftDateString(dateStr: string, deltaDays: number): string {
  const ms = parseUtcDayMs(dateStr)
  if (ms === null) return dateStr
  const next = new Date(ms + deltaDays * 86_400_000)
  const y = next.getUTCFullYear()
  const m = String(next.getUTCMonth() + 1).padStart(2, '0')
  const day = String(next.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function clampPlanDays(rawDays: number, minDays = MIN_PLAN_DAYS): number {
  const lower = Math.max(MIN_PLAN_DAYS, Math.floor(minDays))
  if (!Number.isFinite(rawDays)) return Math.max(lower, DEFAULT_PLAN_DAYS)
  return Math.min(MAX_PLAN_DAYS, Math.max(lower, Math.round(rawDays)))
}

export function getMaxCheckedDay(checkins: Record<string, StudyPlanCheckin>): number {
  let maxDay = 0
  for (const c of Object.values(checkins)) {
    if (c.dayIndex > maxDay) maxDay = c.dayIndex
  }
  return maxDay
}

export function createDefaultPlanConfig(
  deckId = DEFAULT_PLAN_DECK_ID,
  totalDays = DEFAULT_PLAN_DAYS,
  weeklyReviewDay = true
): StudyPlanConfig {
  const validDeckId = VALID_DECK_IDS.has(deckId) ? deckId : DEFAULT_PLAN_DECK_ID
  const now = Date.now()
  return {
    deckId: validDeckId,
    totalDays: clampPlanDays(totalDays),
    weeklyReviewDay: Boolean(weeklyReviewDay),
    startedAt: now,
    updatedAt: now,
    checkins: {},
  }
}

export function sanitizeStudyPlanCheckin(raw: unknown): StudyPlanCheckin | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const c = raw as Partial<StudyPlanCheckin>
  const dayIndex =
    typeof c.dayIndex === 'number' && Number.isInteger(c.dayIndex) && c.dayIndex >= 1 && c.dayIndex <= MAX_PLAN_DAYS
      ? c.dayIndex
      : 0
  if (dayIndex === 0) return null
  const completedAt =
    typeof c.completedAt === 'number' && Number.isFinite(c.completedAt) && c.completedAt > 0
      ? Math.floor(c.completedAt)
      : Date.now()
  const completedDate =
    typeof c.completedDate === 'string' && DATE_RE.test(c.completedDate)
      ? c.completedDate
      : formatLocalDate(completedAt)
  const sentenceIds = Array.isArray(c.sentenceIds)
    ? Array.from(
        new Set(
          c.sentenceIds
            .filter((s): s is string => typeof s === 'string')
            .map((s) => s.trim())
            .filter(Boolean)
        )
      )
    : []
  const newWordKeys = Array.isArray(c.newWordKeys)
    ? Array.from(
        new Set(
          c.newWordKeys
            .filter((w): w is string => typeof w === 'string')
            .map((w) => w.trim().toLowerCase())
            .filter(Boolean)
        )
      )
    : []
  return {
    dayIndex,
    completedDate,
    completedAt,
    sentenceIds,
    newWordKeys,
    isReviewDay: Boolean(c.isReviewDay),
  }
}

export function sanitizeStudyPlanConfig(raw: unknown): StudyPlanConfig | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const obj = raw as Partial<StudyPlanConfig>
  if (typeof obj.deckId !== 'string' || !VALID_DECK_IDS.has(obj.deckId)) return null

  const checkins: Record<string, StudyPlanCheckin> = {}
  if (obj.checkins && typeof obj.checkins === 'object' && !Array.isArray(obj.checkins)) {
    for (const val of Object.values(obj.checkins)) {
      const clean = sanitizeStudyPlanCheckin(val)
      if (!clean) continue
      const k = String(clean.dayIndex)
      const prev = checkins[k]
      if (!prev || clean.completedAt >= prev.completedAt) {
        checkins[k] = clean
      }
    }
  }

  const maxChecked = getMaxCheckedDay(checkins)
  const totalDays = clampPlanDays(
    typeof obj.totalDays === 'number' ? obj.totalDays : DEFAULT_PLAN_DAYS,
    Math.max(MIN_PLAN_DAYS, maxChecked)
  )
  const now = Date.now()
  const startedAt =
    typeof obj.startedAt === 'number' && Number.isFinite(obj.startedAt) && obj.startedAt > 0
      ? Math.floor(obj.startedAt)
      : now
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt > 0
      ? Math.floor(obj.updatedAt)
      : startedAt

  return {
    deckId: obj.deckId,
    totalDays,
    weeklyReviewDay: obj.weeklyReviewDay !== false,
    startedAt,
    updatedAt,
    checkins,
  }
}

export function sanitizeStudyPlanStore(raw: unknown): StudyPlanStore | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const obj = raw as Partial<StudyPlanStore>
  if (!obj.plans || typeof obj.plans !== 'object' || Array.isArray(obj.plans)) return null

  const plans: Record<string, StudyPlanConfig> = {}
  let latestPlanUpdatedAt = 0
  for (const val of Object.values(obj.plans)) {
    const clean = sanitizeStudyPlanConfig(val)
    if (!clean) continue
    plans[clean.deckId] = clean
    if (clean.updatedAt > latestPlanUpdatedAt) latestPlanUpdatedAt = clean.updatedAt
  }

  const deckIds = Object.keys(plans)
  if (deckIds.length === 0) return null

  const activeDeckId =
    typeof obj.activeDeckId === 'string' && obj.activeDeckId in plans
      ? obj.activeDeckId
      : deckIds[0]
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt > 0
      ? Math.floor(obj.updatedAt)
      : latestPlanUpdatedAt || Date.now()

  return { activeDeckId, plans, updatedAt }
}

export function mergeStudyPlanStoresLocal(
  base: StudyPlanStore | null,
  incoming: StudyPlanStore | null
): StudyPlanStore | null {
  if (!base && !incoming) return null
  if (!base) return sanitizeStudyPlanStore(incoming)
  if (!incoming) return sanitizeStudyPlanStore(base)

  const plans: Record<string, StudyPlanConfig> = {}
  const allDeckIds = new Set([...Object.keys(base.plans), ...Object.keys(incoming.plans)])

  for (const deckId of allDeckIds) {
    const pA = base.plans[deckId]
    const pB = incoming.plans[deckId]
    if (pA && !pB) {
      plans[deckId] = { ...pA, checkins: { ...pA.checkins } }
      continue
    }
    if (!pA && pB) {
      plans[deckId] = { ...pB, checkins: { ...pB.checkins } }
      continue
    }
    if (!pA || !pB) continue

    const checkins: Record<string, StudyPlanCheckin> = { ...pA.checkins }
    for (const [k, entry] of Object.entries(pB.checkins)) {
      const prev = checkins[k]
      if (!prev || entry.completedAt >= prev.completedAt) {
        checkins[k] = entry
      }
    }
    const maxChecked = getMaxCheckedDay(checkins)
    const newer = pB.updatedAt >= pA.updatedAt ? pB : pA
    const totalDays = clampPlanDays(newer.totalDays, Math.max(MIN_PLAN_DAYS, maxChecked))

    plans[deckId] = {
      deckId,
      totalDays,
      weeklyReviewDay: newer.weeklyReviewDay,
      startedAt: Math.min(pA.startedAt, pB.startedAt),
      updatedAt: Math.max(pA.updatedAt, pB.updatedAt),
      checkins,
    }
  }

  const deckIds = Object.keys(plans)
  if (deckIds.length === 0) return null

  const newerStore = incoming.updatedAt >= base.updatedAt ? incoming : base
  const activeDeckId =
    newerStore.activeDeckId in plans
      ? newerStore.activeDeckId
      : base.activeDeckId in plans
        ? base.activeDeckId
        : deckIds[0]

  return {
    activeDeckId,
    plans,
    updatedAt: Math.max(base.updatedAt, incoming.updatedAt),
  }
}

export interface ExtractedPlanSentence {
  id: string
  paraId: string
  chapterLabel: string
  en: string
  /** All deck words present in this sentence (lowercase normalized IDs) */
  allWordKeys: string[]
  /** Deck words appearing for the first time in story order */
  newWordKeys: string[]
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function extractSentenceDeckWords(
  essay: EssayDataset,
  nodes: VocabNode[]
): ExtractedPlanSentence[] {
  const deckIdSet = new Set(nodes.map((n) => n.id.toLowerCase()))
  const compoundKeys = Array.from(deckIdSet).filter((k) => /[\s'-]/.test(k))
  const compoundMatcher =
    compoundKeys.length > 0
      ? new RegExp(
          `(?<![A-Za-z])(?:${compoundKeys
            .sort((a, b) => b.length - a.length)
            .map((k) => escapeRegExp(k).replace(/\s+/g, '\\s+'))
            .join('|')})(?![A-Za-z])`,
          'gi'
        )
      : null

  const rawSentences: ExtractedPlanSentence[] = []
  const seenGlobally = new Set<string>()
  const wordRegex = /[A-Za-z]+(?:[-'][A-Za-z]+)*/g
  const alphaRegex = /[A-Za-z]+/g

  for (const para of essay.paragraphs) {
    const chapterLabel = para.titleZh.replace(/^[一二三四五六七八九十百]+、/, '')
    for (const s of para.sentences) {
      const hits = new Set<string>()
      const roles = essay.sentenceRoles?.[s.id]
      if (roles) {
        for (const key of Object.keys(roles)) {
          const lower = key.toLowerCase()
          if (deckIdSet.has(lower)) hits.add(lower)
        }
      }
      if (compoundMatcher) {
        compoundMatcher.lastIndex = 0
        let match: RegExpExecArray | null
        while ((match = compoundMatcher.exec(s.en)) !== null) {
          const norm = match[0].toLowerCase().replace(/\s+/g, ' ')
          if (deckIdSet.has(norm)) hits.add(norm)
        }
      }
      const normalizedEn = s.en.replace(/['’]/g, "'")
      let wordMatch: RegExpExecArray | null
      wordRegex.lastIndex = 0
      while ((wordMatch = wordRegex.exec(normalizedEn)) !== null) {
        const lower = wordMatch[0].toLowerCase()
        if (deckIdSet.has(lower)) hits.add(lower)
      }
      alphaRegex.lastIndex = 0
      while ((wordMatch = alphaRegex.exec(normalizedEn)) !== null) {
        const lower = wordMatch[0].toLowerCase()
        if (deckIdSet.has(lower)) hits.add(lower)
      }

      const allWordKeys = Array.from(hits)
      const newWordKeys: string[] = []
      for (const k of allWordKeys) {
        if (!seenGlobally.has(k)) {
          seenGlobally.add(k)
          newWordKeys.push(k)
        }
      }

      rawSentences.push({
        id: s.id,
        paraId: para.id,
        chapterLabel,
        en: s.en,
        allWordKeys,
        newWordKeys,
      })
    }
  }

  // Ensure 100% deck coverage by attaching any rare unmatched words to the final sentence
  if (rawSentences.length > 0 && seenGlobally.size < deckIdSet.size) {
    const last = rawSentences[rawSentences.length - 1]
    for (const k of deckIdSet) {
      if (!seenGlobally.has(k)) {
        seenGlobally.add(k)
        last.allWordKeys.push(k)
        last.newWordKeys.push(k)
      }
    }
  }

  return rawSentences
}

/**
 * Exact DP partitioning of N consecutive sentence weights into M buckets
 * minimizing sum((bucketSum - target)^2). Requires 1 <= bucketCount <= N.
 */
export function partitionSentencesBalanced(
  newWordCounts: number[],
  bucketCount: number
): Array<[number, number]> {
  const n = newWordCounts.length
  const m = bucketCount
  if (n === 0 || m <= 0) return []
  if (m === 1) return [[0, n]]
  if (m >= n) {
    return newWordCounts.slice(0, m).map((_, idx) => [idx, idx + 1])
  }

  const pref = new Float64Array(n + 1)
  for (let i = 0; i < n; i += 1) {
    pref[i + 1] = pref[i] + newWordCounts[i]
  }
  const target = pref[n] / m
  const stride = n + 1
  const dp = new Float64Array((m + 1) * stride)
  const parent = new Int32Array((m + 1) * stride)
  dp.fill(Number.POSITIVE_INFINITY)
  dp[0] = 0

  for (let d = 1; d <= m; d += 1) {
    const minJ = d
    const maxJ = n - (m - d)
    const rowOff = d * stride
    const prevRowOff = (d - 1) * stride
    for (let j = minJ; j <= maxJ; j += 1) {
      let bestCost = Number.POSITIVE_INFINITY
      let bestI = d - 1
      for (let i = d - 1; i < j; i += 1) {
        const segSum = pref[j] - pref[i]
        const diff = segSum - target
        const cost = dp[prevRowOff + i] + diff * diff
        if (cost < bestCost) {
          bestCost = cost
          bestI = i
        }
      }
      dp[rowOff + j] = bestCost
      parent[rowOff + j] = bestI
    }
  }

  const ranges: Array<[number, number]> = new Array(m)
  let cur = n
  for (let d = m; d >= 1; d -= 1) {
    const prev = parent[d * stride + cur]
    ranges[d - 1] = [prev, cur]
    cur = prev
  }
  return ranges
}

export function computeStreakDays(completedDates: Iterable<string>, todayDate: string): number {
  const dateSet = new Set<string>()
  for (const d of completedDates) {
    if (DATE_RE.test(d)) dateSet.add(d)
  }
  if (dateSet.size === 0) return 0

  let cursor = dateSet.has(todayDate) ? todayDate : shiftDateString(todayDate, -1)
  if (!dateSet.has(cursor)) return 0

  let streak = 0
  while (dateSet.has(cursor)) {
    streak += 1
    cursor = shiftDateString(cursor, -1)
  }
  return streak
}

function buildConsolidationDaySet(openStudyDays: number[], extraCount: number): Set<number> {
  const chosen = new Set<number>()
  if (extraCount <= 0 || openStudyDays.length === 0) return chosen
  if (extraCount >= openStudyDays.length) {
    for (const d of openStudyDays) chosen.add(d)
    return chosen
  }
  const len = openStudyDays.length
  for (let i = 0; i < extraCount; i += 1) {
    let idx = Math.floor(((i + 1) * len) / (extraCount + 1))
    if (idx >= len) idx = len - 1
    while (chosen.has(openStudyDays[idx]) && idx > 0) idx -= 1
    while (chosen.has(openStudyDays[idx]) && idx < len - 1) idx += 1
    chosen.add(openStudyDays[idx])
  }
  return chosen
}

export function buildStudyPlanSchedule(
  essay: EssayDataset,
  nodes: VocabNode[],
  config: StudyPlanConfig,
  progressMap: WordProgressMap,
  todayDate = formatLocalDate()
): StudyPlanSchedule {
  const allSentences = extractSentenceDeckWords(essay, nodes)
  const sentenceById = new Map(allSentences.map((s) => [s.id, s]))
  const deckIdSet = new Set(nodes.map((n) => n.id.toLowerCase()))

  const maxChecked = getMaxCheckedDay(config.checkins)
  const totalDays = clampPlanDays(config.totalDays, Math.max(MIN_PLAN_DAYS, maxChecked))

  // 1. Gather locked days and covered sentences/words
  const lockedDayMap = new Map<number, StudyPlanCheckin>()
  const lockedSentenceIds = new Set<string>()
  const lockedWordKeys = new Set<string>()
  for (let d = 1; d <= totalDays; d += 1) {
    const checkin = config.checkins[String(d)]
    if (!checkin) continue
    lockedDayMap.set(d, checkin)
    for (const sid of checkin.sentenceIds) lockedSentenceIds.add(sid)
    for (const wk of checkin.newWordKeys) {
      if (deckIdSet.has(wk)) lockedWordKeys.add(wk)
    }
  }

  // 2. Remaining sentences with incremental new words excluding lockedWordKeys
  const remainingSentences: Array<{
    id: string
    chapterLabel: string
    newWordKeys: string[]
  }> = []
  const assignedWords = new Set<string>(lockedWordKeys)
  for (const s of allSentences) {
    if (lockedSentenceIds.has(s.id)) continue
    const newWordKeys: string[] = []
    for (const wk of s.allWordKeys) {
      if (!assignedWords.has(wk)) {
        assignedWords.add(wk)
        newWordKeys.push(wk)
      }
    }
    remainingSentences.push({
      id: s.id,
      chapterLabel: s.chapterLabel,
      newWordKeys,
    })
  }

  // Ensure any deck word not covered by locked checkins or remaining sentences is attached
  if (remainingSentences.length > 0 && assignedWords.size < deckIdSet.size) {
    const lastRem = remainingSentences[remainingSentences.length - 1]
    for (const wk of deckIdSet) {
      if (!assignedWords.has(wk)) {
        assignedWords.add(wk)
        lastRem.newWordKeys.push(wk)
      }
    }
  }

  // 3. Classify open days into weekly review vs study vs consolidation days
  const openDays: number[] = []
  for (let d = 1; d <= totalDays; d += 1) {
    if (!lockedDayMap.has(d)) openDays.push(d)
  }

  const weeklyReviewSet = new Set<number>()
  let openStudyDays: number[] = []
  if (config.weeklyReviewDay) {
    for (const d of openDays) {
      if (d % 7 === 0) weeklyReviewSet.add(d)
      else openStudyDays.push(d)
    }
    // If all remaining open days fell on multiples of 7 while sentences remain, convert them back to study days
    if (openStudyDays.length === 0 && remainingSentences.length > 0) {
      openStudyDays = [...openDays]
      weeklyReviewSet.clear()
    }
  } else {
    openStudyDays = [...openDays]
  }

  const consolidationSet = new Set<number>()
  if (remainingSentences.length === 0) {
    for (const d of openStudyDays) consolidationSet.add(d)
    openStudyDays = []
  } else if (openStudyDays.length > remainingSentences.length) {
    const extra = openStudyDays.length - remainingSentences.length
    for (const d of buildConsolidationDaySet(openStudyDays, extra)) {
      consolidationSet.add(d)
    }
    openStudyDays = openStudyDays.filter((d) => !consolidationSet.has(d))
  }

  // 4. Partition remaining sentences across openStudyDays via balanced DP
  const openAssignment = new Map<
    number,
    { sentenceIds: string[]; chapterLabels: string[]; newWordKeys: string[] }
  >()
  if (openStudyDays.length > 0 && remainingSentences.length > 0) {
    const weights = remainingSentences.map((s) => s.newWordKeys.length)
    const ranges = partitionSentencesBalanced(weights, openStudyDays.length)
    for (let i = 0; i < openStudyDays.length; i += 1) {
      const [start, end] = ranges[i]
      const slice = remainingSentences.slice(start, end)
      const sentenceIds = slice.map((s) => s.id)
      const chapterLabels = Array.from(new Set(slice.map((s) => s.chapterLabel)))
      const newWordKeys: string[] = []
      for (const s of slice) {
        for (const wk of s.newWordKeys) newWordKeys.push(wk)
      }
      openAssignment.set(openStudyDays[i], { sentenceIds, chapterLabels, newWordKeys })
    }
  }

  // 5. Build day list in order and compute Ebbinghaus review queues
  const dayLearnedMap = new Map<number, string[]>()
  const days: PlanDayItem[] = []
  let studyDaysCount = 0
  let reviewDaysCount = 0
  const studyNewCounts: number[] = []
  const completedDates: string[] = []
  let todayCompleted = false

  for (let d = 1; d <= totalDays; d += 1) {
    const locked = lockedDayMap.get(d)
    let isReviewDay = false
    let isConsolidationDay = false
    let sentenceIds: string[] = []
    let chapterLabels: string[] = []
    let newWordKeys: string[] = []

    if (locked) {
      isReviewDay = locked.isReviewDay
      sentenceIds = [...locked.sentenceIds]
      newWordKeys = [...locked.newWordKeys]
      chapterLabels = Array.from(
        new Set(
          sentenceIds
            .map((id) => sentenceById.get(id)?.chapterLabel)
            .filter((lbl): lbl is string => Boolean(lbl))
        )
      )
      completedDates.push(locked.completedDate)
      if (locked.completedDate === todayDate) todayCompleted = true
    } else if (weeklyReviewSet.has(d)) {
      isReviewDay = true
    } else if (consolidationSet.has(d)) {
      isReviewDay = true
      isConsolidationDay = true
    } else {
      const assigned = openAssignment.get(d)
      if (assigned) {
        sentenceIds = assigned.sentenceIds
        chapterLabels = assigned.chapterLabels
        newWordKeys = assigned.newWordKeys
      } else {
        isReviewDay = true
        isConsolidationDay = true
      }
    }

    dayLearnedMap.set(d, newWordKeys)

    // Determine source days for review
    const rawSourceDays = isReviewDay
      ? [d - 6, d - 5, d - 4, d - 3, d - 2, d - 1, d - 15]
      : EBBINGHAUS_OFFSETS.map((off) => d - off)
    const reviewSourceDays = Array.from(
      new Set(rawSourceDays.filter((src) => src >= 1 && (dayLearnedMap.get(src)?.length ?? 0) > 0))
    ).sort((a, b) => a - b)

    const seenReview = new Set<string>()
    const newStatusWords: string[] = []
    const unmarkedWords: string[] = []
    const knownWords: string[] = []

    for (const srcDay of reviewSourceDays) {
      const list = dayLearnedMap.get(srcDay) ?? []
      for (const wk of list) {
        if (seenReview.has(wk)) continue
        seenReview.add(wk)
        const st = progressMap[wk]?.status
        if (st === 'new') newStatusWords.push(wk)
        else if (st === 'known') knownWords.push(wk)
        else unmarkedWords.push(wk)
      }
    }

    const unmastered = [...newStatusWords, ...unmarkedWords]
    const reviewWordKeys = (
      isReviewDay && unmastered.length < 5
        ? [...unmastered, ...knownWords.slice(0, 15)]
        : unmastered
    ).slice(0, 40)

    const estimatedMinutes = isReviewDay
      ? Math.max(8, Math.min(25, Math.ceil(reviewWordKeys.length * 0.45)))
      : Math.max(
          10,
          Math.min(
            35,
            Math.ceil(sentenceIds.length * 1.2 + newWordKeys.length * 0.35 + reviewWordKeys.length * 0.25)
          )
        )

    if (isReviewDay) {
      reviewDaysCount += 1
    } else {
      studyDaysCount += 1
      studyNewCounts.push(newWordKeys.length)
    }

    days.push({
      dayIndex: d,
      isReviewDay,
      ...(isConsolidationDay ? { isConsolidationDay: true } : {}),
      isLocked: Boolean(locked),
      isCompleted: Boolean(locked),
      completedDate: locked?.completedDate,
      sentenceIds,
      chapterLabels,
      newWordKeys,
      reviewWordKeys,
      reviewSourceDays,
      estimatedMinutes,
    })
  }

  const completedCount = lockedDayMap.size
  const firstUncompleted = days.find((item) => !item.isCompleted)
  const currentDayIndex = firstUncompleted ? firstUncompleted.dayIndex : totalDays
  const minNewPerStudyDay = studyNewCounts.length > 0 ? Math.min(...studyNewCounts) : 0
  const maxNewPerStudyDay = studyNewCounts.length > 0 ? Math.max(...studyNewCounts) : 0
  const avgNewPerStudyDay =
    studyNewCounts.length > 0
      ? Number((studyNewCounts.reduce((a, b) => a + b, 0) / studyNewCounts.length).toFixed(1))
      : 0

  return {
    deckId: config.deckId,
    totalDays,
    studyDaysCount,
    reviewDaysCount,
    totalDeckWords: nodes.length,
    days,
    minNewPerStudyDay,
    maxNewPerStudyDay,
    avgNewPerStudyDay,
    currentDayIndex,
    completedCount,
    streakDays: computeStreakDays(completedDates, todayDate),
    todayCompleted,
  }
}

export function selectReviewFocusSentenceIds(
  essay: EssayDataset,
  nodes: VocabNode[],
  schedule: StudyPlanSchedule,
  day: PlanDayItem,
  progressMap: WordProgressMap,
  limit = 6
): string[] {
  if (!day.isReviewDay || limit <= 0) return []
  const allSentences = extractSentenceDeckWords(essay, nodes)
  const sentenceInfoById = new Map(
    allSentences.map((s, orderIdx) => [s.id, { orderIdx, allWordKeys: s.allWordKeys }])
  )

  const candidateIds = new Set<string>()
  for (const srcDay of day.reviewSourceDays) {
    const src = schedule.days[srcDay - 1]
    if (!src) continue
    for (const sid of src.sentenceIds) {
      if (sentenceInfoById.has(sid)) candidateIds.add(sid)
    }
  }

  const candidates = Array.from(candidateIds)
  if (candidates.length <= limit) {
    return candidates.sort(
      (a, b) => (sentenceInfoById.get(a)?.orderIdx ?? 0) - (sentenceInfoById.get(b)?.orderIdx ?? 0)
    )
  }

  const reviewSet = new Set(day.reviewWordKeys)
  const scored = candidates.map((id) => {
    const info = sentenceInfoById.get(id)!
    let hitCount = 0
    let score = 0
    for (const wk of info.allWordKeys) {
      if (!reviewSet.has(wk)) continue
      hitCount += 1
      score += progressMap[wk]?.status === 'new' ? 3 : 1
    }
    return { id, orderIdx: info.orderIdx, hitCount, score }
  })

  scored.sort(
    (a, b) => b.score - a.score || b.hitCount - a.hitCount || b.orderIdx - a.orderIdx
  )

  return scored
    .slice(0, limit)
    .sort((a, b) => a.orderIdx - b.orderIdx)
    .map((item) => item.id)
}

// ==================== Local Storage & Cloud Sync Helpers ====================

export function loadGuestStudyPlan(): StudyPlanStore | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(GUEST_PLAN_STORAGE_KEY)
    if (!raw) return null
    return sanitizeStudyPlanStore(JSON.parse(raw) as unknown)
  } catch {
    return null
  }
}

export function saveGuestStudyPlan(store: StudyPlanStore | null): void {
  if (typeof window === 'undefined') return
  try {
    if (!store || Object.keys(store.plans).length === 0) {
      localStorage.removeItem(GUEST_PLAN_STORAGE_KEY)
    } else {
      localStorage.setItem(GUEST_PLAN_STORAGE_KEY, JSON.stringify(store))
    }
  } catch {
    // ignore storage errors
  }
}

export function clearGuestStudyPlan(): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(GUEST_PLAN_STORAGE_KEY)
  } catch {
    // ignore storage errors
  }
}

function getUserPlanCacheKey(userId: number): string {
  return `${USER_PLAN_KEY_PREFIX}${userId}`
}

export function loadCachedUserStudyPlan(userId: number): StudyPlanStore | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem(getUserPlanCacheKey(userId))
    if (!raw) return null
    return sanitizeStudyPlanStore(JSON.parse(raw) as unknown)
  } catch {
    return null
  }
}

export function saveCachedUserStudyPlan(userId: number, store: StudyPlanStore | null): void {
  if (typeof window === 'undefined') return
  try {
    const key = getUserPlanCacheKey(userId)
    if (!store || Object.keys(store.plans).length === 0) {
      localStorage.removeItem(key)
    } else {
      localStorage.setItem(key, JSON.stringify(store))
    }
  } catch {
    // ignore storage errors
  }
}

function getUserPlanDirtyKey(userId: number): string {
  return `${USER_PLAN_DIRTY_KEY_PREFIX}${userId}`
}

export function loadUserPlanDirty(userId: number): boolean {
  if (typeof window === 'undefined') return false
  try {
    return localStorage.getItem(getUserPlanDirtyKey(userId)) === '1'
  } catch {
    return false
  }
}

export function saveUserPlanDirty(userId: number, dirty: boolean): void {
  if (typeof window === 'undefined') return
  try {
    const key = getUserPlanDirtyKey(userId)
    if (dirty) {
      localStorage.setItem(key, '1')
    } else {
      localStorage.removeItem(key)
    }
  } catch {
    // ignore storage errors
  }
}

function getUserPlanDeletedKey(userId: number): string {
  return `${USER_PLAN_DELETED_KEY_PREFIX}${userId}`
}

export function loadPendingDeletedPlanDecks(userId: number): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(getUserPlanDeletedKey(userId))
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    const out = new Set<string>()
    for (const item of parsed) {
      if (typeof item === 'string' && VALID_DECK_IDS.has(item)) {
        out.add(item)
      }
    }
    return Array.from(out)
  } catch {
    return []
  }
}

export function savePendingDeletedPlanDecks(userId: number, deckIds: readonly string[]): void {
  if (typeof window === 'undefined') return
  try {
    const key = getUserPlanDeletedKey(userId)
    const unique = Array.from(new Set(deckIds.filter((id) => VALID_DECK_IDS.has(id))))
    if (unique.length === 0) {
      localStorage.removeItem(key)
    } else {
      localStorage.setItem(key, JSON.stringify(unique))
    }
  } catch {
    // ignore storage errors
  }
}

export function recordPendingDeletedPlanDeck(userId: number, deckId: string): void {
  if (!VALID_DECK_IDS.has(deckId)) return
  const current = loadPendingDeletedPlanDecks(userId)
  if (current.includes(deckId)) return
  savePendingDeletedPlanDecks(userId, [...current, deckId])
}

export function clearPendingDeletedPlanDeck(userId: number, deckId: string): void {
  const current = loadPendingDeletedPlanDecks(userId)
  if (!current.includes(deckId)) return
  savePendingDeletedPlanDecks(
    userId,
    current.filter((id) => id !== deckId)
  )
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown> | null> {
  const ct = res.headers.get('content-type') ?? ''
  if (!ct.includes('application/json')) return null
  try {
    return (await res.json()) as Record<string, unknown>
  } catch {
    return null
  }
}

export async function fetchServerStudyPlan(): Promise<StudyPlanStore | null> {
  const res = await fetch('/api/plan', { credentials: 'same-origin' })
  const data = await parseJsonSafe(res)
  if (!res.ok || !data) {
    throw new ApiHttpError(
      typeof data?.error === 'string' ? data.error : '拉取云端学习计划失败',
      res.status
    )
  }
  return sanitizeStudyPlanStore(data.store)
}

export async function saveServerStudyPlan(
  plan: StudyPlanConfig,
  setActive = true
): Promise<StudyPlanStore | null> {
  const res = await fetch('/api/plan', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plan, setActive }),
  })
  const data = await parseJsonSafe(res)
  if (!res.ok || !data) {
    throw new ApiHttpError(
      typeof data?.error === 'string' ? data.error : '保存学习计划到云端失败',
      res.status
    )
  }
  return sanitizeStudyPlanStore(data.store)
}

export async function mergeServerStudyPlan(store: StudyPlanStore): Promise<StudyPlanStore | null> {
  const res = await fetch('/api/plan/merge', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ store }),
  })
  const data = await parseJsonSafe(res)
  if (!res.ok || !data) {
    throw new ApiHttpError(
      typeof data?.error === 'string' ? data.error : '合并学习计划到云端失败',
      res.status
    )
  }
  return sanitizeStudyPlanStore(data.store)
}

export async function deleteServerStudyPlan(deckId: string): Promise<StudyPlanStore | null> {
  const res = await fetch(`/api/plan/${encodeURIComponent(deckId)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  })
  const data = await parseJsonSafe(res)
  if (!res.ok || !data) {
    throw new ApiHttpError(
      typeof data?.error === 'string' ? data.error : '重置云端学习计划失败',
      res.status
    )
  }
  return sanitizeStudyPlanStore(data.store)
}
