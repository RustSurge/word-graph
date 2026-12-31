import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  BookOpenText,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Ear,
  Flame,
  Headphones,
  HelpCircle,
  Keyboard,
  Loader2,
  Network,
  PenLine,
  Repeat1,
  RotateCcw,
  Settings2,
  Sparkles,
  Volume2,
} from 'lucide-react'
import { LearningHeatmap } from '../../components/LearningHeatmap'
import { ModuleSwitcher } from '../../components/ModuleSwitcher'
import { ToolbarUserControls, type UserToolbarBundle } from '../../components/ToolbarUserControls'
import { WordProgressToggle } from '../../components/WordProgressToggle'
import {
  formatDeckFraction,
  getDeckById,
  groupDecksBySeries,
  VOCAB_DECKS,
} from '../../constants/decks'
import { formatPosAbbr, getThemeConfig } from '../../constants/themes'
import { essayService } from '../../services/essayService'
import {
  buildStudyPlanSchedule,
  clampPlanDays,
  DEFAULT_PLAN_DAYS,
  DEFAULT_PLAN_DECK_ID,
  formatLocalDate,
  getMaxCheckedDay,
  MAX_PLAN_DAYS,
  MIN_PLAN_DAYS,
  selectReviewFocusSentenceIds,
} from '../../services/planService'
import { summarizeDeckProgress } from '../../services/progressService'
import {
  loadSavedSpeechAccent,
  speakWord,
  useActiveSpeechKey,
  vocabService,
  type SpeechAccent,
} from '../../services/vocabService'
import type { AppModule, EssayDataset, EssaySentence } from '../../types/essay'
import type {
  PlanEssayFocus,
  PlanVocabSession,
  StudyPlanCheckin,
  StudyPlanConfig,
  StudyPlanStore,
} from '../../types/plan'
import type { WordLearningStatus, WordProgressMap } from '../../types/progress'
import type { ThemeMode, VocabDataset, VocabNode } from '../../types/vocab'

type WordFilterTab = 'all' | 'unmarked' | 'new' | 'known'

const PRESET_DAYS = [14, 21, 30, 45, 60] as const

interface DeckBundle {
  deckId: string
  dataset: VocabDataset
  essay: EssayDataset
}

interface PlanModuleProps {
  activeModule: AppModule
  theme: ThemeMode
  progressMap: WordProgressMap
  userToolbar: UserToolbarBundle
  planStore: StudyPlanStore | null
  planSyncing: boolean
  planSyncNotice: string | null
  onChangeModule: (module: AppModule) => void
  onChangeTheme: (theme: ThemeMode) => void
  onToggleWordStatus: (wordKey: string, targetStatus: WordLearningStatus) => void
  onUpsertPlan: (deckId: string, totalDays: number, weeklyReviewDay: boolean) => StudyPlanConfig
  onSelectPlanDeck: (deckId: string) => void
  onToggleCheckin: (deckId: string, checkin: StudyPlanCheckin) => void
  onResetPlan: (deckId: string) => void
  onOpenPlanEssay: (focus: PlanEssayFocus) => void
  onStartPlanReviewSession: (session: PlanVocabSession) => void
  onJumpToDeckWord: (deckId: string, wordId: string, targetModule: AppModule) => void
}

function getDeckRecommendTag(deckId: string): string | null {
  if (deckId === 'story-a1') return '追剧零基础'
  if (deckId === 'story-b1') return '追剧职场'
  if (deckId === 'cet4-01') return '轻松起步'
  if (deckId === 'oxford-a1') return '零基础推荐'
  return null
}

function useDeckBundle(deckId: string | null) {
  const [bundleState, setBundleState] = useState<DeckBundle | null>(() => {
    if (!deckId) return null
    const d = getDeckById(deckId)
    if (!d.essayUrl) return null
    const ds = vocabService.getCachedDataset(d.vocabUrl)
    const es = essayService.getCachedEssay(d.essayUrl)
    return ds && es ? { deckId, dataset: ds, essay: es } : null
  })
  const [errorState, setErrorState] = useState<{ deckId: string; error: string } | null>(null)

  const deck = deckId ? getDeckById(deckId) : null
  const cachedDataset = deck ? vocabService.getCachedDataset(deck.vocabUrl) : null
  const cachedEssay = deck?.essayUrl ? essayService.getCachedEssay(deck.essayUrl) : null
  const resolvedDataset =
    cachedDataset ?? (deckId && bundleState?.deckId === deckId ? bundleState.dataset : null)
  const resolvedEssay =
    cachedEssay ?? (deckId && bundleState?.deckId === deckId ? bundleState.essay : null)

  const bundle = useMemo<DeckBundle | null>(
    () =>
      !deckId || !resolvedDataset || !resolvedEssay
        ? null
        : { deckId, dataset: resolvedDataset, essay: resolvedEssay },
    [deckId, resolvedDataset, resolvedEssay]
  )
  const deckMissingEssay = Boolean(deck && !deck.essayUrl)
  const error = deckMissingEssay
    ? '当前词库暂未配套语境短文'
    : bundle
      ? null
      : deckId && errorState?.deckId === deckId
        ? errorState.error
        : null
  const loading = Boolean(deckId) && !bundle && !error

  useEffect(() => {
    if (!deckId) return
    const targetDeck = getDeckById(deckId)
    if (!targetDeck.essayUrl) return
    if (
      vocabService.getCachedDataset(targetDeck.vocabUrl) &&
      essayService.getCachedEssay(targetDeck.essayUrl)
    ) {
      return
    }

    let active = true
    Promise.all([
      vocabService.loadDataset(targetDeck.vocabUrl),
      essayService.loadEssay(targetDeck.essayUrl),
    ])
      .then(([dataset, essay]) => {
        if (!active) return
        setBundleState({ deckId, dataset, essay })
        setErrorState((prev) => (prev?.deckId === deckId ? null : prev))
      })
      .catch((err: unknown) => {
        if (!active) return
        setErrorState({
          deckId,
          error: err instanceof Error ? err.message : '加载词库与短文数据失败',
        })
      })
    return () => {
      active = false
    }
  }, [deckId])

  return { bundle, loading, error }
}

export function PlanModule({
  activeModule,
  theme,
  progressMap,
  userToolbar,
  planStore,
  planSyncing,
  planSyncNotice,
  onChangeModule,
  onChangeTheme,
  onToggleWordStatus,
  onUpsertPlan,
  onSelectPlanDeck,
  onToggleCheckin,
  onResetPlan,
  onOpenPlanEssay,
  onStartPlanReviewSession,
  onJumpToDeckWord,
}: PlanModuleProps) {
  const tCfg = getThemeConfig(theme)
  const activeSpeechKey = useActiveSpeechKey()
  const seriesGroups = useMemo(() => groupDecksBySeries(), [])

  const activePlan = planStore ? planStore.plans[planStore.activeDeckId] ?? null : null
  const [editing, setEditing] = useState(() => !activePlan)
  const [draftDeckId, setDraftDeckId] = useState(
    () => activePlan?.deckId ?? DEFAULT_PLAN_DECK_ID
  )
  const [expandedSeries, setExpandedSeries] = useState<Record<string, boolean>>(() => ({
    [getDeckById(activePlan?.deckId ?? DEFAULT_PLAN_DECK_ID).series]: true,
  }))
  const [draftDays, setDraftDays] = useState(
    () => activePlan?.totalDays ?? DEFAULT_PLAN_DAYS
  )
  const [draftDaysText, setDraftDaysText] = useState(
    () => String(activePlan?.totalDays ?? DEFAULT_PLAN_DAYS)
  )
  const [draftWeeklyReview, setDraftWeeklyReview] = useState(
    () => activePlan?.weeklyReviewDay ?? true
  )
  const [confirmReset, setConfirmReset] = useState(false)
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(1)
  const [wordFilter, setWordFilter] = useState<WordFilterTab>('all')
  const [preferredAccent, setPreferredAccent] = useState<SpeechAccent>(loadSavedSpeechAccent)
  const [, setCachedDeckReady] = useState(false)
  const userOpenedEditorRef = useRef(false)
  const prevHasActivePlanRef = useRef(Boolean(activePlan))
  const prevScheduleDeckIdRef = useRef<string | null>(null)

  // Sync US/UK accent preference when returning from Essay audio controls
  useEffect(() => {
    if (activeModule === 'plan') {
      setPreferredAccent(loadSavedSpeechAccent())
    }
  }, [activeModule])

  // Warm deck cache while setup panel is open so users see live "已掌握 X / Y" per deck
  useEffect(() => {
    if (!editing) return
    let active = true
    vocabService
      .loadAllDecks()
      .then(() => {
        if (active) setCachedDeckReady(true)
      })
      .catch(() => {
        // Optional enhancement; ignore errors
      })
    return () => {
      active = false
    }
  }, [editing])

  // Ensure the series containing the currently selected draft deck is expanded when editing
  useEffect(() => {
    if (!editing) return
    const targetSeries = getDeckById(draftDeckId).series
    setExpandedSeries((prev) => (prev[targetSeries] ? prev : { ...prev, [targetSeries]: true }))
  }, [editing, draftDeckId])

  // Open setup when all plans are reset; auto-exit initial setup when cloud plan finishes loading
  useEffect(() => {
    const hasActive = Boolean(activePlan)
    if (!hasActive) {
      userOpenedEditorRef.current = false
      setEditing(true)
    } else if (!prevHasActivePlanRef.current && !userOpenedEditorRef.current) {
      setEditing(false)
    }
    prevHasActivePlanRef.current = hasActive
  }, [activePlan])

  const openEditor = (seedDeckId?: string) => {
    const targetDeckId = seedDeckId ?? activePlan?.deckId ?? DEFAULT_PLAN_DECK_ID
    const existing = planStore?.plans[targetDeckId]
    const nextDays = existing?.totalDays ?? DEFAULT_PLAN_DAYS
    userOpenedEditorRef.current = true
    setDraftDeckId(targetDeckId)
    setDraftDays(nextDays)
    setDraftDaysText(String(nextDays))
    setDraftWeeklyReview(existing?.weeklyReviewDay ?? true)
    setConfirmReset(false)
    setEditing(true)
  }

  const handlePickDraftDeck = (nextDeckId: string) => {
    setDraftDeckId(nextDeckId)
    setConfirmReset(false)
    const existing = planStore?.plans[nextDeckId]
    if (existing) {
      setDraftDays(existing.totalDays)
      setDraftDaysText(String(existing.totalDays))
      setDraftWeeklyReview(existing.weeklyReviewDay)
    } else {
      const clamped = clampPlanDays(draftDays, MIN_PLAN_DAYS)
      setDraftDays(clamped)
      setDraftDaysText(String(clamped))
    }
  }

  const viewDeckId = editing ? draftDeckId : activePlan?.deckId ?? DEFAULT_PLAN_DECK_ID
  const { bundle, loading, error } = useDeckBundle(viewDeckId)

  const existingDraftPlan = planStore?.plans[draftDeckId] ?? null
  const draftMinDays = existingDraftPlan
    ? Math.max(MIN_PLAN_DAYS, getMaxCheckedDay(existingDraftPlan.checkins))
    : MIN_PLAN_DAYS

  const draftPreviewSchedule = useMemo(() => {
    if (!editing || !bundle) return null
    const now = Date.now()
    const tempConfig: StudyPlanConfig = {
      deckId: draftDeckId,
      totalDays: clampPlanDays(draftDays, draftMinDays),
      weeklyReviewDay: draftWeeklyReview,
      startedAt: existingDraftPlan?.startedAt ?? now,
      updatedAt: now,
      checkins: existingDraftPlan?.checkins ?? {},
    }
    return buildStudyPlanSchedule(bundle.essay, bundle.dataset.nodes, tempConfig, progressMap)
  }, [editing, bundle, draftDeckId, draftDays, draftMinDays, draftWeeklyReview, existingDraftPlan, progressMap])

  const activeSchedule = useMemo(() => {
    if (editing || !activePlan || !bundle || bundle.dataset.meta.totalWords === 0) return null
    return buildStudyPlanSchedule(bundle.essay, bundle.dataset.nodes, activePlan, progressMap)
  }, [editing, activePlan, bundle, progressMap])

  // Reset to target deck's current day whenever switching decks; otherwise clamp within totalDays
  useEffect(() => {
    if (!activeSchedule) return
    if (prevScheduleDeckIdRef.current !== activeSchedule.deckId) {
      prevScheduleDeckIdRef.current = activeSchedule.deckId
      setSelectedDayIndex(activeSchedule.currentDayIndex)
      setWordFilter('all')
      return
    }
    setSelectedDayIndex((prev) =>
      prev >= 1 && prev <= activeSchedule.totalDays ? prev : activeSchedule.currentDayIndex
    )
  }, [activeSchedule?.deckId, activeSchedule?.totalDays, activeSchedule?.currentDayIndex])

  const nodeMap = useMemo(() => {
    const map = new Map<string, VocabNode>()
    if (bundle) {
      for (const n of bundle.dataset.nodes) {
        map.set(n.id.toLowerCase(), n)
      }
    }
    return map
  }, [bundle])

  const sentenceMap = useMemo(() => {
    const map = new Map<string, EssaySentence>()
    if (bundle) {
      for (const p of bundle.essay.paragraphs) {
        for (const s of p.sentences) {
          map.set(s.id, s)
        }
      }
    }
    return map
  }, [bundle])

  const selectedDay = activeSchedule
    ? activeSchedule.days[Math.min(Math.max(selectedDayIndex, 1), activeSchedule.totalDays) - 1] ?? null
    : null

  const activeDeck = getDeckById(activePlan?.deckId ?? draftDeckId)
  const deckMastery = useMemo(
    () => (bundle ? summarizeDeckProgress(progressMap, bundle.dataset.nodes) : null),
    [bundle, progressMap]
  )

  const savedPlanDeckIds = useMemo(
    () => (planStore ? Object.keys(planStore.plans) : []),
    [planStore]
  )

  const dayWordStats = useMemo(() => {
    if (!selectedDay) return { newCount: 0, knownCount: 0, unmarkedCount: 0 }
    let newCount = 0
    let knownCount = 0
    let unmarkedCount = 0
    for (const wk of selectedDay.newWordKeys) {
      const st = progressMap[wk]?.status
      if (st === 'new') newCount += 1
      else if (st === 'known') knownCount += 1
      else unmarkedCount += 1
    }
    return { newCount, knownCount, unmarkedCount }
  }, [selectedDay, progressMap])

  const filteredDayWordKeys = useMemo(() => {
    if (!selectedDay) return []
    return selectedDay.newWordKeys.filter((wk) => {
      const st = progressMap[wk]?.status
      if (wordFilter === 'new') return st === 'new'
      if (wordFilter === 'known') return st === 'known'
      if (wordFilter === 'unmarked') return !st
      return true
    })
  }, [selectedDay, progressMap, wordFilter])

  const recentReviewSentenceIds = useMemo(() => {
    if (!bundle || !activeSchedule || !selectedDay || !selectedDay.isReviewDay) return []
    return selectReviewFocusSentenceIds(
      bundle.essay,
      bundle.dataset.nodes,
      activeSchedule,
      selectedDay,
      progressMap,
      6
    )
  }, [bundle, activeSchedule, selectedDay, progressMap])

  const dictationWordKeys = useMemo(() => {
    if (!selectedDay) return []
    if (selectedDay.isReviewDay) {
      const newOnes = selectedDay.reviewWordKeys.filter((wk) => progressMap[wk]?.status === 'new')
      return (newOnes.length > 0 ? newOnes : selectedDay.reviewWordKeys).slice(0, 20)
    }
    const newOnes = selectedDay.newWordKeys.filter((wk) => progressMap[wk]?.status === 'new')
    const unmastered = selectedDay.newWordKeys.filter((wk) => progressMap[wk]?.status !== 'known')
    return (newOnes.length > 0 ? newOnes : unmastered.length > 0 ? unmastered : selectedDay.newWordKeys).slice(
      0,
      20
    )
  }, [selectedDay, progressMap])

  const clozeWordKeysForDay = useMemo(() => {
    if (!selectedDay) return []
    if (selectedDay.isReviewDay) return selectedDay.reviewWordKeys
    const newOnes = selectedDay.newWordKeys.filter((wk) => progressMap[wk]?.status === 'new')
    const unmarked = selectedDay.newWordKeys.filter((wk) => !progressMap[wk]?.status)
    const unmastered = [...newOnes, ...unmarked]
    return unmastered.length > 0 ? unmastered : selectedDay.newWordKeys
  }, [selectedDay, progressMap])

  const step3Review = useMemo(() => {
    if (!selectedDay) return { words: [] as string[], isTodayFallback: false }
    if (selectedDay.reviewWordKeys.length > 0) {
      return { words: selectedDay.reviewWordKeys, isTodayFallback: false }
    }
    if (!selectedDay.isReviewDay && selectedDay.newWordKeys.length > 0) {
      const markedNew: string[] = []
      const unmarked: string[] = []
      for (const wk of selectedDay.newWordKeys) {
        const st = progressMap[wk]?.status
        if (st === 'new') markedNew.push(wk)
        else if (!st) unmarked.push(wk)
      }
      const unmastered = [...markedNew, ...unmarked]
      return {
        words: (unmastered.length > 0 ? unmastered : selectedDay.newWordKeys).slice(0, 30),
        isTodayFallback: true,
      }
    }
    return { words: [] as string[], isTodayFallback: false }
  }, [selectedDay, progressMap])

  const handleConfirmSetup = () => {
    const parsed = Number.parseInt(draftDaysText, 10)
    const rawDays = Number.isFinite(parsed) ? parsed : draftDays
    const safeDays = clampPlanDays(rawDays, draftMinDays)
    userOpenedEditorRef.current = false
    setDraftDays(safeDays)
    setDraftDaysText(String(safeDays))
    const saved = onUpsertPlan(draftDeckId, safeDays, draftWeeklyReview)
    const nextCheckDay = (() => {
      for (let d = 1; d <= saved.totalDays; d += 1) {
        if (!saved.checkins[String(d)]) return d
      }
      return saved.totalDays
    })()
    prevScheduleDeckIdRef.current = saved.deckId
    setSelectedDayIndex(nextCheckDay)
    setWordFilter('all')
    setEditing(false)
    setConfirmReset(false)
  }

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      {/* Top Header */}
      <header className="shrink-0 z-30 px-3 md:px-5 pt-3 md:pt-4 pb-2">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2 lg:flex-nowrap lg:gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <ModuleSwitcher activeModule={activeModule} theme={theme} onChange={onChangeModule} />
            {activePlan && !editing && (
              <span
                className={`hidden sm:inline-flex h-[38px] items-center gap-1.5 px-3 rounded-xl border text-xs font-semibold backdrop-blur-md ${tCfg.panelClass}`}
              >
                <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" style={{ color: tCfg.swatch }} />
                <span>
                  {activeDeck.shortSeries} · {formatDeckFraction(activeDeck)}
                </span>
                <span className="opacity-40">·</span>
                <span className="font-mono">{activePlan.totalDays} 天计划</span>
              </span>
            )}
          </div>

          <div
            className={`h-[38px] flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md shrink-0 whitespace-nowrap ${tCfg.panelClass}`}
          >
            {planSyncing && (
              <Loader2 className={`w-3.5 h-3.5 animate-spin ml-1.5 ${tCfg.mutedTextClass}`} />
            )}
            <ToolbarUserControls
              theme={theme}
              onChangeTheme={onChangeTheme}
              userToolbar={userToolbar}
            />
          </div>
        </div>
      </header>

      {/* Main Scrollable Area */}
      <div className="flex-1 min-h-0 overflow-y-auto thin-scrollbar px-3 md:px-5 pb-8 pt-1">
        <div className="mx-auto max-w-7xl space-y-4">
          {planSyncNotice && (
            <div
              role="status"
              className="px-3.5 py-2 rounded-xl border text-xs"
              style={{
                backgroundColor: tCfg.isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(217, 119, 6, 0.1)',
                borderColor: tCfg.isDark ? 'rgba(251, 191, 36, 0.35)' : 'rgba(217, 119, 6, 0.3)',
                color: tCfg.isDark ? '#FBBF24' : '#B45309',
              }}
            >
              {planSyncNotice}
            </div>
          )}

          {editing ? (
            /* ==================== Plan Setup / Edit View ==================== */
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4">
              <section
                className={`rounded-2xl border backdrop-blur-xl p-4 sm:p-6 space-y-5 ${tCfg.panelClass}`}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <h1 className="text-lg sm:text-xl font-extrabold tracking-tight flex items-center gap-2">
                      <CalendarCheck2 className="w-5 h-5" style={{ color: tCfg.swatch }} />
                      <span>{existingDraftPlan ? '调整学习计划' : '制定你的语境学习计划'}</span>
                    </h1>
                    <p className={`mt-1 text-xs sm:text-sm leading-relaxed ${tCfg.mutedTextClass}`}>
                      全站 {VOCAB_DECKS.length} 套词库任选、天数自由调节（7–120 天）。系统会用动态规划按<strong>每日新词均衡</strong>自动切分连续短文句子，底子弱也不会前几天被单词淹没。
                    </p>
                  </div>
                  {activePlan && (
                    <button
                      type="button"
                      onClick={() => {
                        userOpenedEditorRef.current = false
                        setEditing(false)
                        setConfirmReset(false)
                      }}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                    >
                      返回当前计划
                    </button>
                  )}
                </div>

                {/* Step A: Pick Deck */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-bold tracking-wide">1. 选择目标词库（可随时切换）</h2>
                    <span className={`text-[11px] ${tCfg.mutedTextClass}`}>
                      跨词库共享进度 · 已掌握自动标绿
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {seriesGroups.map((group) => {
                      const isExpanded = Boolean(expandedSeries[group.series])
                      const savedPlanCount = group.decks.filter(
                        (d) => Boolean(planStore?.plans[d.id])
                      ).length
                      return (
                        <div
                          key={group.series}
                          className={`rounded-xl border overflow-hidden ${tCfg.borderClass}`}
                        >
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() =>
                              setExpandedSeries((prev) => ({
                                ...prev,
                                [group.series]: !prev[group.series],
                              }))
                            }
                            className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-xs transition cursor-pointer ${
                              isExpanded ? tCfg.subtleBgClass : ''
                            } ${tCfg.hoverBgClass}`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <ChevronDown
                                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${tCfg.mutedTextClass} ${
                                  isExpanded ? 'rotate-0' : '-rotate-90'
                                }`}
                              />
                              <span className="font-semibold truncate">{group.series}</span>
                              {savedPlanCount > 0 && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 border ${tCfg.borderClass} ${tCfg.mutedTextClass}`}
                                >
                                  已有 {savedPlanCount} 个计划
                                </span>
                              )}
                            </span>
                            <span
                              className={`font-mono text-[11px] tabular-nums shrink-0 ${tCfg.mutedTextClass}`}
                            >
                              {group.decks.length} 辑 · {group.totalWords} 词
                            </span>
                          </button>
                          {isExpanded && (
                            <div className="p-2 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                              {group.decks.map((deck) => {
                                const selected = deck.id === draftDeckId
                                const tag = getDeckRecommendTag(deck.id)
                                const hasSavedPlan = Boolean(planStore?.plans[deck.id])
                                const cachedDs = vocabService.getCachedDataset(deck.vocabUrl)
                                const stats = cachedDs
                                  ? summarizeDeckProgress(progressMap, cachedDs.nodes)
                                  : null
                                return (
                                  <button
                                    key={deck.id}
                                    type="button"
                                    onClick={() => handlePickDraftDeck(deck.id)}
                                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                                      selected
                                        ? `${tCfg.accentSoftClass} border-current/40`
                                        : `${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.hoverBgClass}`
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1.5">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="font-mono text-xs font-bold">
                                          {formatDeckFraction(deck)}
                                        </span>
                                        <span className="text-xs font-semibold truncate">
                                          {deck.subtitle}
                                        </span>
                                      </div>
                                      {selected && <Check className="w-3.5 h-3.5 shrink-0" />}
                                    </div>
                                    <div
                                      className={`mt-1 text-[11px] font-mono tabular-nums ${tCfg.mutedTextClass}`}
                                    >
                                      {deck.wordCount} 词 · {deck.sentenceCount ?? 0} 句
                                      {stats && stats.knownCount > 0
                                        ? ` · 已会 ${stats.knownCount}`
                                        : ''}
                                    </div>
                                    {(tag || hasSavedPlan) && (
                                      <div className="mt-1.5 flex items-center gap-1 flex-wrap">
                                        {tag && (
                                          <span
                                            className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
                                            style={{
                                              backgroundColor:
                                                deck.id === 'cet4-01'
                                                  ? tCfg.isDark
                                                    ? 'rgba(34, 197, 94, 0.18)'
                                                    : 'rgba(22, 163, 74, 0.12)'
                                                  : `${tCfg.swatch}1E`,
                                              color:
                                                deck.id === 'cet4-01'
                                                  ? tCfg.isDark
                                                    ? '#4ADE80'
                                                    : '#15803D'
                                                  : tCfg.swatch,
                                            }}
                                          >
                                            {tag}
                                          </span>
                                        )}
                                        {hasSavedPlan && (
                                          <span
                                            className={`px-1.5 py-0.5 rounded text-[10px] border ${tCfg.borderClass} ${tCfg.mutedTextClass}`}
                                          >
                                            已有进度
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Step B: Pick Days */}
                <div className="space-y-3 pt-2 border-t border-dashed border-current/10">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h2 className="text-xs font-bold tracking-wide">2. 设定计划天数（中途可随时改）</h2>
                    <span className={`text-[11px] font-mono ${tCfg.mutedTextClass}`}>
                      范围 {draftMinDays}–{MAX_PLAN_DAYS} 天
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {PRESET_DAYS.map((d) => {
                      const disabled = d < draftMinDays
                      const active = clampPlanDays(draftDays, draftMinDays) === d
                      return (
                        <button
                          key={d}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            setDraftDays(d)
                            setDraftDaysText(String(d))
                          }}
                          className={`px-3 py-1.5 rounded-xl border font-mono text-xs font-semibold transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                            active
                              ? `${tCfg.accentBtnClass} border-transparent`
                              : `${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.hoverBgClass}`
                          }`}
                        >
                          {d} 天
                        </button>
                      )
                    })}

                    <label className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                      <span className={tCfg.mutedTextClass}>自定义</span>
                      <input
                        type="number"
                        min={draftMinDays}
                        max={MAX_PLAN_DAYS}
                        value={draftDaysText}
                        onChange={(e) => {
                          const raw = e.target.value
                          setDraftDaysText(raw)
                          const parsed = Number.parseInt(raw, 10)
                          if (Number.isFinite(parsed) && parsed >= draftMinDays && parsed <= MAX_PLAN_DAYS) {
                            setDraftDays(parsed)
                          }
                        }}
                        onBlur={() => {
                          const parsed = Number.parseInt(draftDaysText, 10)
                          const next = clampPlanDays(
                            Number.isFinite(parsed) ? parsed : draftDays,
                            draftMinDays
                          )
                          setDraftDays(next)
                          setDraftDaysText(String(next))
                        }}
                        aria-label="自定义计划天数"
                        className="w-14 bg-transparent font-mono font-bold text-center outline-none"
                      />
                      <span className={tCfg.mutedTextClass}>天</span>
                    </label>
                  </div>

                  <input
                    type="range"
                    min={draftMinDays}
                    max={MAX_PLAN_DAYS}
                    value={clampPlanDays(draftDays, draftMinDays)}
                    onChange={(e) => {
                      const next = Number(e.target.value)
                      setDraftDays(next)
                      setDraftDaysText(String(next))
                    }}
                    aria-label="拖动调整计划天数"
                    className="w-full accent-current cursor-pointer"
                  />

                  <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer select-none ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                    <input
                      type="checkbox"
                      checked={draftWeeklyReview}
                      onChange={(e) => setDraftWeeklyReview(e.target.checked)}
                      className="mt-0.5 accent-current cursor-pointer"
                    />
                    <div className="text-xs leading-relaxed">
                      <div className="font-semibold">每 7 天设为纯复习日（6 学 1 复）</div>
                      <div className={tCfg.mutedTextClass}>
                        第 7、14、21… 天不加新词，只做本周错词复习与慢速回听，特别适合英语底子弱、容易消化不良时开启。
                      </div>
                    </div>
                  </label>
                </div>
              </section>

              {/* Right: Live Preview Card */}
              <aside
                className={`rounded-2xl border backdrop-blur-xl p-4 sm:p-6 flex flex-col justify-between gap-4 h-fit lg:sticky lg:top-4 ${tCfg.panelSolidClass}`}
              >
                <div className="space-y-4">
                  <div>
                    <div className={`text-[11px] font-semibold ${tCfg.mutedTextClass}`}>排期实时预览</div>
                    <h2 className="mt-1 text-base font-extrabold">
                      {getDeckById(draftDeckId).shortSeries} ·{' '}
                      {formatDeckFraction(getDeckById(draftDeckId))}（
                      {clampPlanDays(draftDays, draftMinDays)} 天）
                    </h2>
                  </div>

                  {loading ? (
                    <div className="py-10 flex flex-col items-center gap-2">
                      <Loader2 className="w-5 h-5 animate-spin" style={{ color: tCfg.swatch }} />
                      <span className={`text-xs ${tCfg.mutedTextClass}`}>正在均衡计算每日句段...</span>
                    </div>
                  ) : error || !draftPreviewSchedule ? (
                    <div className="py-6 text-xs text-rose-500">{error ?? '暂无预览数据'}</div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div className={`rounded-xl border p-3 ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                          <div className={tCfg.mutedTextClass}>日均新词</div>
                          <div className="mt-1 text-lg font-extrabold font-mono tabular-nums">
                            {draftPreviewSchedule.avgNewPerStudyDay}
                            <span className={`ml-1 text-[11px] font-normal ${tCfg.mutedTextClass}`}>词/天</span>
                          </div>
                          <div className={`text-[10px] font-mono ${tCfg.mutedTextClass}`}>
                            区间 {draftPreviewSchedule.minNewPerStudyDay}–{draftPreviewSchedule.maxNewPerStudyDay}
                          </div>
                        </div>
                        <div className={`rounded-xl border p-3 ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                          <div className={tCfg.mutedTextClass}>日程构成</div>
                          <div className="mt-1 text-lg font-extrabold font-mono tabular-nums">
                            {draftPreviewSchedule.studyDaysCount}
                            <span className={`mx-1 text-xs font-normal ${tCfg.mutedTextClass}`}>学</span>
                            {draftPreviewSchedule.reviewDaysCount}
                            <span className={`ml-1 text-xs font-normal ${tCfg.mutedTextClass}`}>复</span>
                          </div>
                          <div className={`text-[10px] ${tCfg.mutedTextClass}`}>
                            共覆盖 {draftPreviewSchedule.totalDeckWords} 词
                          </div>
                        </div>
                      </div>

                      <div className={`rounded-xl border p-3 text-xs space-y-1.5 ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                        <div className="flex items-center justify-between">
                          <span className={tCfg.mutedTextClass}>当前已掌握（跨词库）</span>
                          <span className="font-mono font-bold">
                            {deckMastery?.knownCount ?? 0} / {draftPreviewSchedule.totalDeckWords} 词
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className={tCfg.mutedTextClass}>Day 1 起步任务</span>
                          <span className="font-mono font-semibold">
                            {draftPreviewSchedule.days[0]?.sentenceIds.length ?? 0} 句 ·{' '}
                            {draftPreviewSchedule.days[0]?.newWordKeys.length ?? 0} 新词
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className={tCfg.mutedTextClass}>预计每日耗时</span>
                          <span className="font-mono font-semibold">
                            约 {draftPreviewSchedule.days[0]?.estimatedMinutes ?? 15}–
                            {Math.max(
                              draftPreviewSchedule.days[0]?.estimatedMinutes ?? 15,
                              draftPreviewSchedule.days[Math.min(10, draftPreviewSchedule.days.length - 1)]
                                ?.estimatedMinutes ?? 20
                            )}{' '}
                            分钟
                          </span>
                        </div>
                      </div>

                      {existingDraftPlan && Object.keys(existingDraftPlan.checkins).length > 0 && (
                        <div
                          className="px-3 py-2 rounded-xl border text-[11px] leading-relaxed"
                          style={{
                            backgroundColor: `${tCfg.swatch}12`,
                            borderColor: `${tCfg.swatch}35`,
                          }}
                        >
                          检测到本词库已完成{' '}
                          <span className="font-mono font-bold">
                            {Object.keys(existingDraftPlan.checkins).length}
                          </span>{' '}
                          天打卡：保存后历史进度会保持锁定，仅重新均衡剩余未完成天数。
                        </div>
                      )}

                      <p className={`text-[11px] leading-relaxed ${tCfg.mutedTextClass}`}>
                        提示：基础很弱推荐 <strong>情景剧 A-01 · 30 天（~12 词/天）</strong>、
                        <strong>CET4 基础 01 · 30 天（~12–14 词/天）</strong> 或{' '}
                        <strong>Oxford A1 · 45 天（~20 词/天）</strong>。
                      </p>
                    </>
                  )}
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={loading || !draftPreviewSchedule}
                    onClick={handleConfirmSetup}
                    className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-45 ${tCfg.accentBtnClass}`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{existingDraftPlan ? '保存并重排剩余天数' : '开启学习计划'}</span>
                  </button>

                  {existingDraftPlan && (
                    confirmReset ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className={`py-2 rounded-xl border text-xs font-medium cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                        >
                          取消
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onResetPlan(existingDraftPlan.deckId)
                            setConfirmReset(false)
                          }}
                          className="py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-semibold text-rose-500 cursor-pointer hover:bg-rose-500/20"
                        >
                          确认重置
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className={`w-full py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer ${tCfg.borderClass} ${tCfg.mutedTextClass} hover:text-rose-500`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>重置本词库计划与打卡</span>
                      </button>
                    )
                  )}
                </div>
              </aside>
            </div>
          ) : loading || !activeSchedule || !selectedDay || !activePlan ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3">
              {error ? (
                <p className="text-sm text-rose-500">{error}</p>
              ) : (
                <>
                  <div
                    className="w-8 h-8 rounded-full border-2 animate-spin"
                    style={{ borderColor: tCfg.swatch, borderTopColor: 'transparent' }}
                  />
                  <p className={`text-sm ${tCfg.mutedTextClass}`}>正在生成学习计划工作台...</p>
                </>
              )}
            </div>
          ) : (
            /* ==================== Active Plan 4-Step Workspace ==================== */
            <>
              {/* Top Overview Banner */}
              <section
                className={`rounded-2xl border backdrop-blur-xl p-4 sm:p-5 space-y-3 ${tCfg.panelClass}`}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-md font-mono text-xs font-bold ${tCfg.accentSoftClass}`}
                      >
                        {activeDeck.shortSeries} · {formatDeckFraction(activeDeck)}
                      </span>
                      <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
                        {activeSchedule.totalDays} 日语境闯关计划
                      </h1>
                      {activeSchedule.streakDays > 0 && (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold"
                          style={{
                            backgroundColor: tCfg.isDark
                              ? 'rgba(245, 158, 11, 0.2)'
                              : 'rgba(217, 119, 6, 0.13)',
                            color: tCfg.isDark ? '#FBBF24' : '#B45309',
                          }}
                        >
                          <Flame className="w-3.5 h-3.5" />
                          <span>连续打卡 {activeSchedule.streakDays} 天</span>
                        </span>
                      )}
                    </div>
                    <p className={`text-xs font-mono tabular-nums ${tCfg.mutedTextClass}`}>
                      已完成 {activeSchedule.completedCount} / {activeSchedule.totalDays} 天 · 词库掌握{' '}
                      {deckMastery?.knownCount ?? 0} / {activeSchedule.totalDeckWords} 词 · 日均{' '}
                      {activeSchedule.avgNewPerStudyDay} 新词（
                      {activeSchedule.minNewPerStudyDay}–{activeSchedule.maxNewPerStudyDay}）
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {selectedDay.dayIndex !== activeSchedule.currentDayIndex && (
                      <button
                        type="button"
                        onClick={() => setSelectedDayIndex(activeSchedule.currentDayIndex)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${tCfg.accentSoftClass} border-transparent`}
                      >
                        回到当前 Day {activeSchedule.currentDayIndex}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditor(activePlan.deckId)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      <span>调整天数 / 换词库</span>
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className={tCfg.mutedTextClass}>计划打卡进度</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {Math.round(
                          (activeSchedule.completedCount / Math.max(1, activeSchedule.totalDays)) * 100
                        )}
                        %
                      </span>
                    </div>
                    <div
                      className={`h-1.5 w-full rounded-full overflow-hidden ${
                        tCfg.isDark ? 'bg-white/10' : 'bg-slate-900/10'
                      }`}
                    >
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${(activeSchedule.completedCount / Math.max(1, activeSchedule.totalDays)) * 100}%`,
                          backgroundColor: tCfg.swatch,
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className={tCfg.mutedTextClass}>词库实际掌握</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {Math.round(
                          ((deckMastery?.knownCount ?? 0) /
                            Math.max(1, activeSchedule.totalDeckWords)) *
                            100
                        )}
                        %
                      </span>
                    </div>
                    <div
                      className={`h-1.5 w-full rounded-full overflow-hidden flex ${
                        tCfg.isDark ? 'bg-white/10' : 'bg-slate-900/10'
                      }`}
                    >
                      {(deckMastery?.knownCount ?? 0) > 0 && (
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${((deckMastery?.knownCount ?? 0) / Math.max(1, activeSchedule.totalDeckWords)) * 100}%`,
                            backgroundColor: tCfg.isDark ? '#4ADE80' : '#16A34A',
                          }}
                        />
                      )}
                      {(deckMastery?.newCount ?? 0) > 0 && (
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${((deckMastery?.newCount ?? 0) / Math.max(1, activeSchedule.totalDeckWords)) * 100}%`,
                            backgroundColor: tCfg.isDark ? '#FBBF24' : '#D97706',
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* Switch between multiple saved deck plans */}
                {savedPlanDeckIds.length > 1 && (
                  <div className="pt-2 border-t border-dashed border-current/10 flex items-center gap-1.5 flex-wrap">
                    <span className={`text-[11px] mr-1 ${tCfg.mutedTextClass}`}>已开启计划：</span>
                    {savedPlanDeckIds.map((id) => {
                      const d = getDeckById(id)
                      const isCur = id === activePlan.deckId
                      const count = Object.keys(planStore?.plans[id]?.checkins ?? {}).length
                      const tot = planStore?.plans[id]?.totalDays ?? 30
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectPlanDeck(id)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono transition cursor-pointer ${
                            isCur
                              ? `${tCfg.accentSoftClass} border-transparent font-bold`
                              : `${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.hoverBgClass}`
                          }`}
                        >
                          {d.shortSeries}·{formatDeckFraction(d)} ({count}/{tot})
                        </button>
                      )
                    })}
                  </div>
                )}
              </section>

              {/* Main 2-Column Workspace */}
              <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_350px] gap-4">
                {/* Left: Selected Day 4-Step Flow */}
                <section
                  className={`rounded-2xl border backdrop-blur-xl p-4 sm:p-6 space-y-5 ${tCfg.panelClass}`}
                >
                  {/* Day Navigation Header */}
                  <div className={`pb-4 border-b flex items-center justify-between gap-2 flex-wrap ${tCfg.borderClass}`}>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg sm:text-xl font-extrabold font-mono">
                          Day {selectedDay.dayIndex}
                        </h2>
                        {selectedDay.isCompleted ? (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold"
                            style={{
                              backgroundColor: tCfg.isDark
                                ? 'rgba(34, 197, 94, 0.18)'
                                : 'rgba(22, 163, 74, 0.12)',
                              color: tCfg.isDark ? '#4ADE80' : '#15803D',
                            }}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>已完成 ({selectedDay.completedDate})</span>
                          </span>
                        ) : selectedDay.dayIndex === activeSchedule.currentDayIndex ? (
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${tCfg.accentSoftClass}`}>
                            当前推荐学习日
                          </span>
                        ) : null}
                        {selectedDay.isReviewDay && (
                          <span
                            className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                            style={{
                              backgroundColor: tCfg.isDark
                                ? 'rgba(139, 92, 246, 0.2)'
                                : 'rgba(124, 58, 237, 0.12)',
                              color: tCfg.isDark ? '#C4B5FD' : '#6D28D9',
                            }}
                          >
                            {selectedDay.isConsolidationDay ? '巩固缓冲日' : '周复习日（无新词）'}
                          </span>
                        )}
                      </div>
                      <div className={`flex items-center gap-3 text-xs font-mono ${tCfg.mutedTextClass} flex-wrap`}>
                        {!selectedDay.isReviewDay && (
                          <>
                            <span>{selectedDay.sentenceIds.length} 句短文</span>
                            <span>{selectedDay.newWordKeys.length} 个新词</span>
                          </>
                        )}
                        {selectedDay.reviewWordKeys.length > 0 ? (
                          <span>{selectedDay.reviewWordKeys.length} 个复习词</span>
                        ) : step3Review.isTodayFallback ? (
                          <span>巩固今日 {step3Review.words.length} 词</span>
                        ) : null}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />约 {selectedDay.estimatedMinutes} 分钟
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={selectedDay.dayIndex <= 1}
                        onClick={() => {
                          setWordFilter('all')
                          setSelectedDayIndex((d) => Math.max(1, d - 1))
                        }}
                        className={`p-1.5 rounded-lg border transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                        aria-label="上一天"
                        title="上一天"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={selectedDay.dayIndex >= activeSchedule.totalDays}
                        onClick={() => {
                          setWordFilter('all')
                          setSelectedDayIndex((d) => Math.min(activeSchedule.totalDays, d + 1))
                        }}
                        className={`p-1.5 rounded-lg border transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                        aria-label="下一天"
                        title="下一天"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Step 1: Audio Essay Reading */}
                  <div className={`rounded-xl border p-4 space-y-3 ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <h3 className="text-sm font-bold flex items-center gap-1.5">
                          <Headphones className="w-4 h-4" style={{ color: tCfg.swatch }} />
                          <span>
                            第 1 步 ·{' '}
                            {selectedDay.isReviewDay ? '慢速回听本周重点句子' : '磨耳精读今日句段'}
                          </span>
                        </h3>
                        <p className={`mt-1 text-xs ${tCfg.mutedTextClass}`}>
                          {selectedDay.isReviewDay
                            ? '纯复习日不新增句子，推荐用慢速回听前几天的句子培养语感。'
                            : `章节：${selectedDay.chapterLabels.join(' · ') || '语境故事'} · 共 ${selectedDay.sentenceIds.length} 句（先盲听 1 遍，再开译文精读 1 遍）`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {(selectedDay.isReviewDay ? recentReviewSentenceIds : selectedDay.sentenceIds)
                          .length > 0 && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenPlanEssay({
                                  deckId: activePlan.deckId,
                                  dayIndex: selectedDay.dayIndex,
                                  sentenceIds: selectedDay.isReviewDay
                                    ? recentReviewSentenceIds
                                    : selectedDay.sentenceIds,
                                  autoPlay: true,
                                  rate: 0.75,
                                  clozeMode: false,
                                  blindMode: true,
                                  clozeWordKeys: clozeWordKeysForDay,
                                })
                              }
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                            >
                              <Ear className="w-3.5 h-3.5" />
                              <span>0.75x 盲听</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenPlanEssay({
                                  deckId: activePlan.deckId,
                                  dayIndex: selectedDay.dayIndex,
                                  sentenceIds: selectedDay.isReviewDay
                                    ? recentReviewSentenceIds
                                    : selectedDay.sentenceIds,
                                  autoPlay: true,
                                  rate: 0.75,
                                  clozeMode: false,
                                  blindMode: false,
                                  clozeWordKeys: clozeWordKeysForDay,
                                })
                              }
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer hover:opacity-90 ${tCfg.accentBtnClass}`}
                            >
                              <Headphones className="w-3.5 h-3.5" />
                              <span>0.75x 慢速连播</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onOpenPlanEssay({
                                  deckId: activePlan.deckId,
                                  dayIndex: selectedDay.dayIndex,
                                  sentenceIds: selectedDay.isReviewDay
                                    ? recentReviewSentenceIds
                                    : selectedDay.sentenceIds,
                                  autoPlay: true,
                                  rate: 1,
                                  clozeMode: false,
                                  blindMode: false,
                                  clozeWordKeys: clozeWordKeysForDay,
                                })
                              }
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                              <span>1.0x 原速连播</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {!selectedDay.isReviewDay && selectedDay.sentenceIds.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {selectedDay.sentenceIds.slice(0, 4).map((sid) => {
                          const s = sentenceMap.get(sid)
                          if (!s) return null
                          return (
                            <div
                              key={sid}
                              className={`px-3 py-2 rounded-lg border text-xs leading-relaxed ${tCfg.borderClass}`}
                            >
                              <span className="font-mono text-[10px] opacity-60 mr-2">{sid}</span>
                              <span>{s.en}</span>
                            </div>
                          )
                        })}
                        {selectedDay.sentenceIds.length > 4 && (
                          <p className={`text-[11px] px-1 ${tCfg.mutedTextClass}`}>
                            ……还有 {selectedDay.sentenceIds.length - 4} 句，点击上方按钮进入短文仅播今日句段。
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Step 2: Today's New Words Checklist */}
                  {!selectedDay.isReviewDay && (
                    <div className={`rounded-xl border p-4 space-y-3 ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <h3 className="text-sm font-bold flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4" style={{ color: tCfg.swatch }} />
                            <span>
                              第 2 步 · 快速筛查今日新词（{selectedDay.newWordKeys.length} 词）
                            </span>
                          </h3>
                          <p className={`mt-1 text-xs ${tCfg.mutedTextClass}`}>
                            本来就认识的点「已掌握」，不认识的点「生词」——{' '}
                            <span className="font-mono">
                              已掌握 {dayWordStats.knownCount} · 生词 {dayWordStats.newCount} · 待筛查{' '}
                              {dayWordStats.unmarkedCount}
                            </span>
                          </p>
                        </div>

                        <div className={`flex items-center p-0.5 rounded-lg border text-[11px] ${tCfg.borderClass}`}>
                          {([
                            { key: 'all', label: '全部' },
                            { key: 'unmarked', label: `待筛 ${dayWordStats.unmarkedCount}` },
                            { key: 'new', label: `生词 ${dayWordStats.newCount}` },
                            { key: 'known', label: `已掌握 ${dayWordStats.knownCount}` },
                          ] as const).map((tabItem) => (
                            <button
                              key={tabItem.key}
                              type="button"
                              onClick={() => setWordFilter(tabItem.key)}
                              className={`px-2 py-1 rounded-md font-medium transition cursor-pointer ${
                                wordFilter === tabItem.key ? tCfg.accentSoftClass : tCfg.mutedTextClass
                              }`}
                            >
                              {tabItem.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {filteredDayWordKeys.length === 0 ? (
                        <p className={`py-4 text-center text-xs ${tCfg.mutedTextClass}`}>
                          当前筛选下暂无单词。
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-96 overflow-y-auto thin-scrollbar pr-0.5">
                          {filteredDayWordKeys.map((wk) => {
                            const node = nodeMap.get(wk)
                            const status = progressMap[wk]?.status ?? null
                            const displayWord = node?.word ?? wk
                            const spKey = `plan-word:${wk}:${preferredAccent}`
                            const speaking = activeSpeechKey === spKey
                            const ipa =
                              preferredAccent === 'uk'
                                ? (node?.phoneticUk ?? node?.phonetic)
                                : (node?.phoneticUs ?? node?.phonetic)
                            return (
                              <div
                                key={wk}
                                className={`rounded-xl border p-2.5 flex flex-col gap-1.5 ${tCfg.borderClass}`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <button
                                        type="button"
                                        onClick={() => speakWord(displayWord, spKey, preferredAccent)}
                                        className={`inline-flex items-center gap-1 font-bold text-sm transition cursor-pointer hover:opacity-80 ${
                                          speaking ? 'underline' : ''
                                        }`}
                                        title={preferredAccent === 'uk' ? '点击朗读英音' : '点击朗读美音'}
                                      >
                                        <span>{displayWord}</span>
                                        <Volume2
                                          className={`w-3 h-3 opacity-70 ${speaking ? 'animate-pulse' : ''}`}
                                        />
                                      </button>
                                      {node?.pos && (
                                        <span className={`text-[10px] font-mono ${tCfg.mutedTextClass}`}>
                                          {formatPosAbbr(node.pos)}
                                        </span>
                                      )}
                                      {ipa && (
                                        <span className={`text-[10px] font-mono opacity-80 ${tCfg.mutedTextClass}`}>
                                          {ipa}
                                        </span>
                                      )}
                                    </div>
                                    <div className={`text-[11px] truncate ${tCfg.mutedTextClass}`}>
                                      {node?.meaning ?? '暂无释义'}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onJumpToDeckWord(activePlan.deckId, node?.id ?? wk, 'graph')
                                      }
                                      className={`p-1 rounded-md transition cursor-pointer ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
                                      title="在词汇图谱查看"
                                      aria-label="在词汇图谱查看"
                                    >
                                      <Network className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onJumpToDeckWord(activePlan.deckId, node?.id ?? wk, 'essay')
                                      }
                                      className={`p-1 rounded-md transition cursor-pointer ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
                                      title="在语境短文查看"
                                      aria-label="在语境短文查看"
                                    >
                                      <BookOpenText className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                                <div className="flex items-center justify-end">
                                  <WordProgressToggle
                                    status={status}
                                    theme={theme}
                                    onToggle={(target) => onToggleWordStatus(wk, target)}
                                  />
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Step 3: Ebbinghaus Review (or Day 1 today-word reinforcement) */}
                  <div className={`rounded-xl border p-4 flex items-center justify-between gap-3 flex-wrap ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                    <div>
                      <h3 className="text-sm font-bold flex items-center gap-1.5">
                        <Repeat1 className="w-4 h-4" style={{ color: tCfg.swatch }} />
                        <span>
                          第 {selectedDay.isReviewDay ? '2' : '3'} 步 ·{' '}
                          {step3Review.isTodayFallback ? '巩固今日新词' : '艾宾浩斯巩固复习'}（
                          {step3Review.words.length} 词）
                        </span>
                      </h3>
                      <p className={`mt-1 text-xs ${tCfg.mutedTextClass}`}>
                        {selectedDay.reviewSourceDays.length > 0
                          ? `自动抓取自 ${selectedDay.reviewSourceDays.map((d) => `Day ${d}`).join('、')}（生词优先）`
                          : step3Review.isTodayFallback
                            ? 'Day 1 起步先用闪卡/四选一巩固今日新词；从明天起会自动推送 1/2/4/7/15 天前的未掌握词。'
                            : '当前暂无需要复习的历史词条。'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        disabled={step3Review.words.length === 0}
                        onClick={() =>
                          onStartPlanReviewSession({
                            deckId: activePlan.deckId,
                            title: step3Review.isTodayFallback
                              ? `Day ${selectedDay.dayIndex} 今日新词巩固`
                              : `Day ${selectedDay.dayIndex} 艾宾浩斯复习`,
                            wordKeys: step3Review.words,
                            initialTab: 'flashcard',
                          })
                        }
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${tCfg.accentSoftClass}`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{step3Review.isTodayFallback ? '闪卡巩固今日词' : '闪卡自测'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={step3Review.words.length === 0}
                        onClick={() =>
                          onStartPlanReviewSession({
                            deckId: activePlan.deckId,
                            title: step3Review.isTodayFallback
                              ? `Day ${selectedDay.dayIndex} 今日新词四选一`
                              : `Day ${selectedDay.dayIndex} 词义四选一`,
                            wordKeys: step3Review.words,
                            initialTab: 'quiz',
                            initialQuizKind: 'choice',
                          })
                        }
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                      >
                        <HelpCircle className="w-3.5 h-3.5" />
                        <span>{step3Review.isTodayFallback ? '今日词四选一' : '词义四选一'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Step 4: Dictation & Daily Check-in */}
                  <div className={`rounded-xl border p-4 flex items-center justify-between gap-3 flex-wrap ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                    <div>
                      <h3 className="text-sm font-bold flex items-center gap-1.5">
                        <Keyboard className="w-4 h-4" style={{ color: tCfg.swatch }} />
                        <span>
                          第 {selectedDay.isReviewDay ? '3' : '4'} 步 · 听写收尾与今日打卡
                        </span>
                      </h3>
                      <p className={`mt-1 text-xs ${tCfg.mutedTextClass}`}>
                        {dictationWordKeys.length > 0
                          ? `用听音拼写巩固 ${dictationWordKeys.length} 个重点词，完成后点亮 Day ${selectedDay.dayIndex}。`
                          : '点击右侧按钮点亮今日进度，进度按天推进不搞断签惩罚。'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {(selectedDay.isReviewDay ? recentReviewSentenceIds : selectedDay.sentenceIds)
                        .length > 0 &&
                        clozeWordKeysForDay.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPlanEssay({
                                deckId: activePlan.deckId,
                                dayIndex: selectedDay.dayIndex,
                                sentenceIds: selectedDay.isReviewDay
                                  ? recentReviewSentenceIds
                                  : selectedDay.sentenceIds,
                                autoPlay: true,
                                rate: 0.75,
                                clozeMode: true,
                                blindMode: false,
                                clozeWordKeys: clozeWordKeysForDay,
                              })
                            }
                            className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                          >
                            <PenLine className="w-3.5 h-3.5" />
                            <span>语境挖空填空</span>
                          </button>
                        )}
                      {dictationWordKeys.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            onStartPlanReviewSession({
                              deckId: activePlan.deckId,
                              title: `Day ${selectedDay.dayIndex} 听音拼写收尾`,
                              wordKeys: dictationWordKeys,
                              initialTab: 'quiz',
                              initialQuizKind: 'dictation',
                            })
                          }
                          className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl border text-xs font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                        >
                          <Keyboard className="w-3.5 h-3.5" />
                          <span>听音拼写 ({dictationWordKeys.length})</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          onToggleCheckin(activePlan.deckId, {
                            dayIndex: selectedDay.dayIndex,
                            completedDate: formatLocalDate(),
                            completedAt: Date.now(),
                            sentenceIds: selectedDay.sentenceIds,
                            newWordKeys: selectedDay.newWordKeys,
                            isReviewDay: selectedDay.isReviewDay,
                          })
                        }}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
                          selectedDay.isCompleted
                            ? `border ${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                            : `${tCfg.accentBtnClass} hover:opacity-90`
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {selectedDay.isCompleted
                            ? `已完成 · 撤销 Day ${selectedDay.dayIndex}`
                            : `完成 Day ${selectedDay.dayIndex} 打卡`}
                        </span>
                      </button>

                      {selectedDay.isCompleted && selectedDay.dayIndex < activeSchedule.totalDays && (
                        <button
                          type="button"
                          onClick={() => {
                            setWordFilter('all')
                            setSelectedDayIndex(selectedDay.dayIndex + 1)
                          }}
                          className={`inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${tCfg.accentBtnClass}`}
                        >
                          <span>进入 Day {selectedDay.dayIndex + 1}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </section>

                {/* Right: Check-in Calendar Grid */}
                <aside
                  className={`rounded-2xl border backdrop-blur-xl p-4 sm:p-5 h-fit lg:sticky lg:top-4 space-y-3 ${tCfg.panelSolidClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold">闯关日历（{activeSchedule.totalDays} 天）</h3>
                    <span className={`text-[11px] font-mono ${tCfg.mutedTextClass}`}>
                      {activeSchedule.completedCount}/{activeSchedule.totalDays}
                    </span>
                  </div>

                  <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-5 gap-1.5 max-h-[60vh] overflow-y-auto thin-scrollbar pr-0.5">
                    {activeSchedule.days.map((day) => {
                      const isSelected = day.dayIndex === selectedDay.dayIndex
                      const isCurrent = day.dayIndex === activeSchedule.currentDayIndex && !day.isCompleted
                      return (
                        <button
                          key={day.dayIndex}
                          type="button"
                          onClick={() => {
                            setWordFilter('all')
                            setSelectedDayIndex(day.dayIndex)
                          }}
                          style={
                            isSelected
                              ? {
                                  borderColor: tCfg.swatch,
                                  boxShadow: `0 0 0 1px ${tCfg.swatch}`,
                                }
                              : day.isCompleted
                                ? {
                                    backgroundColor: tCfg.isDark
                                      ? 'rgba(34, 197, 94, 0.14)'
                                      : 'rgba(22, 163, 74, 0.1)',
                                    borderColor: tCfg.isDark
                                      ? 'rgba(74, 222, 128, 0.35)'
                                      : 'rgba(22, 163, 74, 0.3)',
                                  }
                                : isCurrent
                                  ? {
                                      backgroundColor: `${tCfg.swatch}14`,
                                      borderColor: `${tCfg.swatch}66`,
                                    }
                                  : undefined
                          }
                          className={`rounded-xl border p-1.5 flex flex-col items-center justify-center gap-0.5 text-center transition cursor-pointer ${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                          title={
                            day.isReviewDay
                              ? `Day ${day.dayIndex}：纯复习日`
                              : `Day ${day.dayIndex}：${day.sentenceIds.length} 句 · ${day.newWordKeys.length} 新词`
                          }
                        >
                          <div className="flex items-center gap-0.5 font-mono text-xs font-bold leading-none">
                            <span>{day.dayIndex}</span>
                            {day.isCompleted && (
                              <Check
                                className="w-2.5 h-2.5"
                                style={{ color: tCfg.isDark ? '#4ADE80' : '#15803D' }}
                              />
                            )}
                          </div>
                          <span
                            className={`text-[9px] font-mono leading-tight ${
                              day.isReviewDay ? 'font-semibold' : tCfg.mutedTextClass
                            }`}
                            style={
                              day.isReviewDay
                                ? { color: tCfg.isDark ? '#C4B5FD' : '#6D28D9' }
                                : undefined
                            }
                          >
                            {day.isReviewDay ? '复习' : `+${day.newWordKeys.length}`}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  <div className={`pt-2 border-t flex items-center justify-between gap-2 text-[10px] ${tCfg.borderClass} ${tCfg.mutedTextClass}`}>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: tCfg.isDark ? '#4ADE80' : '#16A34A' }}
                      />
                      已完成
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: tCfg.swatch }} />
                      当前日
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: tCfg.isDark ? '#C4B5FD' : '#6D28D9' }}
                      />
                      纯复习日
                    </span>
                  </div>
                </aside>
              </div>

              <LearningHeatmap
                compact
                progressMap={progressMap}
                planStore={planStore}
                theme={theme}
              />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
