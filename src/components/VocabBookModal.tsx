import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  BarChart3,
  BookMarked,
  BookOpenText,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  HelpCircle,
  Layers,
  Loader2,
  Network,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Upload,
  Volume2,
  X,
} from 'lucide-react'
import { formatDeckFraction, VOCAB_DECKS } from '../constants/decks'
import { getThemeConfig, resolveMeaningRows } from '../constants/themes'
import { parseProgressBackupJson } from '../services/progressService'
import {
  resolveProgressWords,
  shuffleItems,
  speakWord,
  stopSpeaking,
  useActiveSpeechKey,
  vocabService,
  type DeckSearchEntry,
  type ResolvedProgressWord,
  type SpeechAccent,
} from '../services/vocabService'
import type { AppModule } from '../types/essay'
import type { PlanVocabSession, StudyPlanStore } from '../types/plan'
import type { WordLearningStatus, WordProgressMap } from '../types/progress'
import type { ThemeMode } from '../types/vocab'
import { VocabQuizTab } from './VocabQuizTab'
import { VocabStatsTab } from './VocabStatsTab'
import { WordProgressToggle } from './WordProgressToggle'

type StatusFilter = WordLearningStatus | 'all'
type BookTab = 'list' | 'flashcard' | 'quiz' | 'stats'

interface VocabBookModalProps {
  open: boolean
  initialFilter?: StatusFilter
  activeDeckId: string
  theme: ThemeMode
  progressMap: WordProgressMap
  planStore?: StudyPlanStore | null
  stats: { newCount: number; knownCount: number; totalCount: number }
  scopedSession?: PlanVocabSession | null
  onClearScopedSession?: () => void
  onClose: () => void
  onToggleWordStatus: (wordKey: string, targetStatus: WordLearningStatus) => void
  onSetWordStatus: (wordKey: string, nextStatus: WordLearningStatus | null) => void
  onJumpToDeckWord: (deckId: string, wordId: string, targetModule: AppModule) => void
  onExportProgress: () => void
  onImportProgress: (items: WordProgressMap) => Promise<{ importedCount: number }>
}

export function VocabBookModal({
  open,
  initialFilter = 'new',
  activeDeckId,
  theme,
  progressMap,
  planStore = null,
  stats,
  scopedSession = null,
  onClearScopedSession,
  onClose,
  onToggleWordStatus,
  onSetWordStatus,
  onJumpToDeckWord,
  onExportProgress,
  onImportProgress,
}: VocabBookModalProps) {
  const [tab, setTab] = useState<BookTab>('list')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialFilter)
  const [deckFilter, setDeckFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [maskMeanings, setMaskMeanings] = useState(false)
  const [revealedListKeys, setRevealedListKeys] = useState<Set<string>>(() => new Set())
  const [allEntries, setAllEntries] = useState<DeckSearchEntry[] | null>(null)
  const [loadingDecks, setLoadingDecks] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [ioNotice, setIoNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  // Flashcard session state
  const [reviewQueue, setReviewQueue] = useState<ResolvedProgressWord[]>([])
  const [cardIdx, setCardIdx] = useState(0)
  const [cardRevealed, setCardRevealed] = useState(false)
  const [masteredInRound, setMasteredInRound] = useState(0)
  const [againInRound, setAgainInRound] = useState(0)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const prevOpenRef = useRef(false)
  const initializedSessionRef = useRef<PlanVocabSession | null>(null)
  const activeSpeechKey = useActiveSpeechKey()
  const tCfg = getThemeConfig(theme)

  useEffect(() => {
    if (!open) {
      prevOpenRef.current = false
      initializedSessionRef.current = null
      stopSpeaking()
      return
    }
    const justOpened = !prevOpenRef.current
    prevOpenRef.current = true
    if (justOpened) {
      setStatusFilter(initialFilter)
      setDeckFilter('all')
      if (!scopedSession) {
        setTab('list')
      }
      setIoNotice(null)
      setRevealedListKeys(new Set())
    }
  }, [open, initialFilter, scopedSession])

  useEffect(() => {
    if (!open || allEntries) return
    let cancelled = false
    setLoadingDecks(true)
    setLoadError(null)
    vocabService
      .loadAllDecks()
      .then((entries) => {
        if (!cancelled) setAllEntries(entries)
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : '加载全系列词库索引失败')
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDecks(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, allEntries])

  useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  const resolvedAll = useMemo(() => {
    if (!allEntries) return []
    return resolveProgressWords(allEntries, progressMap, activeDeckId)
  }, [allEntries, progressMap, activeDeckId])

  const scopedResolved = useMemo(() => {
    if (!allEntries || !scopedSession) return []
    const occIndex = new Map<string, ResolvedProgressWord['occurrences']>()
    for (const entry of allEntries) {
      for (const node of entry.nodes) {
        const key = node.id.toLowerCase()
        const occ = { deck: entry.deck, node, group: entry.groupMap.get(node.groupId) }
        const list = occIndex.get(key)
        if (list) list.push(occ)
        else occIndex.set(key, [occ])
      }
    }
    const seen = new Set<string>()
    const out: ResolvedProgressWord[] = []
    for (const rawKey of scopedSession.wordKeys) {
      const wordKey = rawKey.trim().toLowerCase()
      if (!wordKey || seen.has(wordKey)) continue
      seen.add(wordKey)
      const occurrences = occIndex.get(wordKey) ?? []
      const preferredDeckId = scopedSession.deckId ?? activeDeckId
      const primary =
        occurrences.find((o) => o.deck.id === preferredDeckId) ?? occurrences[0] ?? null
      const prog = progressMap[wordKey]
      out.push({
        wordKey,
        word: primary?.node.word ?? wordKey,
        phonetic: primary?.node.phonetic,
        phoneticUs: primary?.node.phoneticUs,
        phoneticUk: primary?.node.phoneticUk,
        pos: primary?.node.pos ?? '',
        meaning: primary?.node.meaning ?? '',
        meanings: primary?.node.meanings,
        status: prog?.status ?? 'new',
        updatedAt: prog?.updatedAt ?? 0,
        primaryOccurrence: primary,
        occurrences,
      })
    }
    return out
  }, [allEntries, scopedSession, activeDeckId, progressMap])

  const deckOptions = useMemo(() => {
    if (!allEntries) return []
    const deckCountMap = new Map<string, number>()
    for (const item of resolvedAll) {
      if (statusFilter !== 'all' && item.status !== statusFilter) continue
      const seenDeckIds = new Set<string>()
      for (const occ of item.occurrences) {
        if (seenDeckIds.has(occ.deck.id)) continue
        seenDeckIds.add(occ.deck.id)
        deckCountMap.set(occ.deck.id, (deckCountMap.get(occ.deck.id) ?? 0) + 1)
      }
    }
    return allEntries
      .filter((e) => (deckCountMap.get(e.deck.id) ?? 0) > 0)
      .map((e) => ({ deck: e.deck, count: deckCountMap.get(e.deck.id) ?? 0 }))
  }, [allEntries, resolvedAll, statusFilter])

  const groupedDeckOptions = useMemo(() => {
    const map = new Map<string, typeof deckOptions>()
    for (const opt of deckOptions) {
      const list = map.get(opt.deck.series) ?? []
      list.push(opt)
      map.set(opt.deck.series, list)
    }
    return Array.from(map.entries()).map(([series, items]) => ({ series, items }))
  }, [deckOptions])

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return resolvedAll.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      if (
        deckFilter !== 'all' &&
        !item.occurrences.some((occ) => occ.deck.id === deckFilter)
      ) {
        return false
      }
      if (q) {
        const hitWord = item.word.toLowerCase().includes(q)
        const hitMeaning = item.meaning.toLowerCase().includes(q)
        if (!hitWord && !hitMeaning) return false
      }
      return true
    })
  }, [resolvedAll, statusFilter, deckFilter, searchQuery])

  const startFlashcards = useCallback((items: ResolvedProgressWord[], shuffled = false) => {
    if (items.length === 0) return
    const nextQueue = shuffled ? shuffleItems(items) : [...items]
    setReviewQueue(nextQueue)
    setCardIdx(0)
    setCardRevealed(false)
    setMasteredInRound(0)
    setAgainInRound(0)
    setTab('flashcard')
  }, [])

  useEffect(() => {
    if (!open || !scopedSession || !allEntries) return
    if (initializedSessionRef.current === scopedSession) return
    initializedSessionRef.current = scopedSession
    if (scopedSession.initialTab === 'flashcard') {
      startFlashcards(scopedResolved, false)
    } else {
      setTab('quiz')
    }
  }, [open, scopedSession, allEntries, scopedResolved, startFlashcards])

  const effectiveItems = scopedSession ? scopedResolved : filteredItems

  const currentCard = reviewQueue[cardIdx] ?? null
  const isRoundFinished = tab === 'flashcard' && reviewQueue.length > 0 && cardIdx >= reviewQueue.length

  const handleReviewDecision = useCallback(
    (outcome: 'again' | 'mastered') => {
      if (!currentCard) return
      stopSpeaking()
      if (outcome === 'mastered') {
        onSetWordStatus(currentCard.wordKey, 'known')
        setMasteredInRound((c) => c + 1)
      } else {
        if (progressMap[currentCard.wordKey]?.status !== 'new') {
          onSetWordStatus(currentCard.wordKey, 'new')
        }
        setAgainInRound((c) => c + 1)
      }
      setCardRevealed(false)
      setCardIdx((idx) => idx + 1)
    },
    [currentCard, onSetWordStatus, progressMap]
  )

  // Flashcard keyboard shortcuts (Space reveal, 1/ArrowLeft again, 2/ArrowRight mastered)
  useEffect(() => {
    if (!open || tab !== 'flashcard' || isRoundFinished || !currentCard) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if (e.key === ' ') {
        e.preventDefault()
        if (!e.repeat) setCardRevealed((v) => !v)
      } else if (e.key === '1' || e.key === 'ArrowLeft') {
        e.preventDefault()
        if (!e.repeat) handleReviewDecision('again')
      } else if (e.key === '2' || e.key === 'ArrowRight') {
        e.preventDefault()
        if (!e.repeat) handleReviewDecision('mastered')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, tab, isRoundFinished, currentCard, handleReviewDecision])

  if (!open) return null

  const renderAccentAudio = (word: string, accent: SpeechAccent, ipa?: string) => {
    const key = `vocab-book:${word.toLowerCase()}:${accent}`
    const playing = activeSpeechKey === key
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          speakWord(word, key, accent)
        }}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-mono transition cursor-pointer ${
          playing
            ? tCfg.accentSoftClass
            : `${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
        }`}
        title={accent === 'us' ? '朗读美音' : '朗读英音'}
      >
        <Volume2 className={`w-3 h-3 shrink-0 ${playing ? 'animate-pulse' : ''}`} />
        <span className="text-[10px] font-sans font-semibold opacity-75">
          {accent === 'us' ? '美' : '英'}
        </span>
        {ipa && <span className="truncate max-w-[100px]">{ipa}</span>}
      </button>
    )
  }

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const items = parseProgressBackupJson(text)
      const { importedCount } = await onImportProgress(items)
      setIoNotice({ kind: 'ok', text: `成功导入并合并 ${importedCount} 条词汇记录` })
    } catch (err) {
      setIoNotice({ kind: 'err', text: err instanceof Error ? err.message : '导入失败' })
    }
  }

  const handleJump = (deckId: string, wordId: string, targetModule: AppModule) => {
    stopSpeaking()
    onClose()
    onJumpToDeckWord(deckId, wordId, targetModule)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="全局生词本与闪卡自测"
        className={`relative z-10 w-full max-w-3xl h-[min(86vh,700px)] rounded-2xl border backdrop-blur-xl flex flex-col overflow-hidden ${tCfg.panelSolidClass}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleImportFile}
          className="hidden"
        />

        {/* Modal Header */}
        <div className={`shrink-0 px-4 sm:px-6 py-3.5 border-b flex items-center justify-between gap-2.5 flex-wrap ${tCfg.borderClass}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: tCfg.isDark ? 'rgba(245, 158, 11, 0.16)' : 'rgba(217, 119, 6, 0.12)',
                color: tCfg.isDark ? '#FBBF24' : '#D97706',
              }}
            >
              <BookMarked className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">全局生词本与复习</h2>
              <p className={`text-[11px] truncate ${tCfg.mutedTextClass}`}>
                跨全部词库共享 · 生词 {stats.newCount} · 已掌握 {stats.knownCount}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 max-w-full">
            <div className={`flex items-center p-0.5 rounded-xl border overflow-x-auto no-scrollbar ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking()
                  if (scopedSession) {
                    initializedSessionRef.current = null
                    onClearScopedSession?.()
                  }
                  setTab('list')
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  tab === 'list' ? tCfg.accentBtnClass : tCfg.mutedTextClass
                }`}
              >
                词汇列表
              </button>
              <button
                type="button"
                disabled={tab !== 'flashcard' && effectiveItems.length === 0}
                onClick={() => {
                  stopSpeaking()
                  startFlashcards(effectiveItems, false)
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  tab === 'flashcard' ? tCfg.accentBtnClass : tCfg.mutedTextClass
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>闪卡</span>
              </button>
              <button
                type="button"
                disabled={tab !== 'quiz' && effectiveItems.length === 0}
                onClick={() => {
                  stopSpeaking()
                  setTab('quiz')
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                  tab === 'quiz' ? tCfg.accentBtnClass : tCfg.mutedTextClass
                }`}
              >
                <HelpCircle className="w-3 h-3" />
                <span>测验</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking()
                  if (scopedSession) {
                    initializedSessionRef.current = null
                    onClearScopedSession?.()
                  }
                  setTab('stats')
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                  tab === 'stats' ? tCfg.accentBtnClass : tCfg.mutedTextClass
                }`}
              >
                <BarChart3 className="w-3 h-3" />
                <span>看板</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className={`p-1.5 rounded-lg transition cursor-pointer ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
              aria-label="关闭生词本"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scoped study-plan session banner */}
        {scopedSession && (
          <div
            className={`shrink-0 px-4 sm:px-6 py-2 border-b flex items-center justify-between gap-2 text-xs ${tCfg.accentSoftClass} ${tCfg.borderClass}`}
          >
            <span className="font-medium truncate">
              当前队列：{scopedSession.title}（{scopedResolved.length} 词）
            </span>
            <button
              type="button"
              onClick={() => {
                initializedSessionRef.current = null
                onClearScopedSession?.()
                setTab('list')
              }}
              className={`px-2 py-0.5 rounded-lg border text-[11px] font-medium shrink-0 transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
            >
              查看全部生词本
            </button>
          </div>
        )}

        {/* Sub-Toolbar for list filtering */}
        {tab === 'list' && (
          <div className={`shrink-0 px-4 sm:px-6 py-2.5 border-b flex flex-wrap items-center gap-2 ${tCfg.borderClass}`}>
            <div className={`flex items-center p-0.5 rounded-xl border text-xs ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
              {([
                { key: 'new', label: `生词 ${stats.newCount}` },
                { key: 'known', label: `已掌握 ${stats.knownCount}` },
                { key: 'all', label: `全部 ${stats.totalCount}` },
              ] as const).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(item.key)
                    setDeckFilter('all')
                  }}
                  className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                    statusFilter === item.key ? tCfg.accentSoftClass : tCfg.mutedTextClass
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
              <Layers className={`w-3.5 h-3.5 shrink-0 ${tCfg.mutedTextClass}`} />
              <select
                value={deckFilter}
                onChange={(e) => setDeckFilter(e.target.value)}
                aria-label="按词库筛选"
                className="bg-transparent outline-none cursor-pointer text-xs pr-1"
              >
                <option value="all" className="text-slate-900">
                  全部词库
                </option>
                {groupedDeckOptions.map(({ series, items }) => (
                  <optgroup key={series} label={series} className="text-slate-900">
                    {items.map(({ deck, count }) => (
                      <option key={deck.id} value={deck.id} className="text-slate-900">
                        {deck.shortSeries} · {formatDeckFraction(deck)} ({count})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div className={`flex-1 min-w-[140px] flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
              <Search className={`w-3.5 h-3.5 shrink-0 ${tCfg.mutedTextClass}`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="筛选单词或释义..."
                className="w-full bg-transparent outline-none placeholder:opacity-55"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className={`cursor-pointer ${tCfg.mutedTextClass}`}
                  aria-label="清空筛选"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setMaskMeanings((v) => !v)
                setRevealedListKeys(new Set())
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs font-medium transition cursor-pointer ${
                maskMeanings
                  ? tCfg.accentSoftClass
                  : `${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
              }`}
              title="开启后默认隐藏中文释义，适合快速自测记忆"
            >
              {maskMeanings ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{maskMeanings ? '已遮罩释义' : '遮罩释义'}</span>
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto thin-scrollbar p-4 sm:p-6">
          {loadingDecks ? (
            <div className="h-full flex flex-col items-center justify-center gap-2.5">
              <Loader2 className="w-6 h-6 animate-spin" style={{ color: tCfg.swatch }} />
              <p className={`text-xs ${tCfg.mutedTextClass}`}>正在聚合全系列 {VOCAB_DECKS.length} 个词库信息...</p>
            </div>
          ) : loadError ? (
            <div className="h-full flex items-center justify-center text-sm text-rose-500">
              {loadError}
            </div>
          ) : tab === 'stats' && allEntries ? (
            <VocabStatsTab
              entries={allEntries}
              progressMap={progressMap}
              planStore={planStore}
              theme={theme}
              onSelectDeckFilter={(deckId) => {
                setStatusFilter('all')
                setDeckFilter(deckId)
                setTab('list')
              }}
              onOpenDeckGraph={(deckId, firstWordId) => handleJump(deckId, firstWordId, 'graph')}
            />
          ) : tab === 'quiz' && allEntries ? (
            <VocabQuizTab
              key={
                scopedSession
                  ? `scoped:${scopedSession.deckId ?? ''}:${scopedSession.title}:${scopedSession.initialQuizKind ?? 'choice'}:${scopedSession.wordKeys.length}`
                  : 'global'
              }
              sourceItems={effectiveItems}
              entries={allEntries}
              theme={theme}
              initialQuizKind={scopedSession?.initialQuizKind ?? 'choice'}
              onSetWordStatus={onSetWordStatus}
              onBackToList={() => {
                if (scopedSession) onClearScopedSession?.()
                setTab('list')
              }}
            />
          ) : tab === 'flashcard' ? (
            isRoundFinished ? (
              <div className="h-full flex items-center justify-center">
                <div
                  className={`max-w-md w-full rounded-2xl border p-6 text-center ${tCfg.subtleBgClass} ${tCfg.borderClass}`}
                >
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3"
                    style={{
                      backgroundColor: tCfg.isDark ? 'rgba(34, 197, 94, 0.16)' : 'rgba(22, 163, 74, 0.12)',
                      color: tCfg.isDark ? '#4ADE80' : '#16A34A',
                    }}
                  >
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold">本轮闪卡抽测完成！</h3>
                  <p className={`mt-1.5 text-xs leading-relaxed ${tCfg.mutedTextClass}`}>
                    共复习 <span className="font-mono font-bold">{reviewQueue.length}</span> 词 · 新掌握{' '}
                    <span className="font-mono font-bold text-emerald-500">{masteredInRound}</span> 词 · 待继续巩固{' '}
                    <span className="font-mono font-bold text-amber-500">{againInRound}</span> 词
                  </p>
                  <div className="mt-5 flex items-center justify-center gap-2.5 flex-wrap">
                    {effectiveItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => startFlashcards(effectiveItems, true)}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${tCfg.accentBtnClass}`}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>再来一轮（打乱当前列表 {effectiveItems.length} 词）</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (scopedSession) onClearScopedSession?.()
                        setTab('list')
                      }}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                    >
                      返回词汇列表
                    </button>
                  </div>
                </div>
              </div>
            ) : currentCard ? (
              (() => {
                const meaningRows = resolveMeaningRows(
                  currentCard.meanings,
                  currentCard.pos,
                  currentCard.meaning
                )
                const primaryOcc = currentCard.primaryOccurrence
                return (
                  <div className="h-full flex flex-col justify-between gap-4 max-w-xl mx-auto">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-mono ${tCfg.mutedTextClass}`}>
                        进度 {cardIdx + 1} / {reviewQueue.length}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startFlashcards(effectiveItems, true)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                          title="随机打乱剩余与本轮顺序"
                        >
                          <Shuffle className="w-3 h-3" />
                          <span>打乱重抽</span>
                        </button>
                      </div>
                    </div>

                    <div
                      onClick={() => setCardRevealed((v) => !v)}
                      className={`flex-1 min-h-[260px] rounded-2xl border p-6 sm:p-8 flex flex-col items-center justify-center text-center cursor-pointer transition ${tCfg.subtleBgClass} ${tCfg.borderClass}`}
                    >
                      {primaryOcc && (
                        <span
                          className={`mb-3 text-[11px] font-mono px-2.5 py-0.5 rounded-full border ${tCfg.borderClass} ${tCfg.mutedTextClass}`}
                        >
                          {primaryOcc.deck.shortSeries} · {formatDeckFraction(primaryOcc.deck)}
                          {primaryOcc.group ? ` · ${primaryOcc.group.shortName ?? primaryOcc.group.name}` : ''}
                        </span>
                      )}

                      <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                        {currentCard.word}
                      </h3>

                      <div className="mt-3 flex items-center justify-center gap-2 flex-wrap">
                        {renderAccentAudio(
                          currentCard.word,
                          'us',
                          currentCard.phoneticUs ?? currentCard.phonetic
                        )}
                        {renderAccentAudio(
                          currentCard.word,
                          'uk',
                          currentCard.phoneticUk ?? currentCard.phonetic
                        )}
                      </div>

                      {cardRevealed ? (
                        <div className="mt-6 w-full max-w-md space-y-2 text-left">
                          {meaningRows.length > 0 ? (
                            meaningRows.map((row, idx) =>
                              row.pos ? (
                                <div
                                  key={`${row.pos}-${idx}`}
                                  className="grid grid-cols-[52px_minmax(0,1fr)] items-baseline gap-2 text-sm"
                                >
                                  <span
                                    className="font-mono font-semibold text-xs px-1.5 py-0.5 rounded text-center"
                                    style={{
                                      backgroundColor: `${tCfg.swatch}1E`,
                                      color: tCfg.swatch,
                                    }}
                                  >
                                    {row.pos}
                                  </span>
                                  <span className="font-medium leading-relaxed">{row.def}</span>
                                </div>
                              ) : (
                                <p key={idx} className="text-sm font-medium text-center">
                                  {row.def}
                                </p>
                              )
                            )
                          ) : (
                            <p className={`text-xs text-center ${tCfg.mutedTextClass}`}>暂无详细释义</p>
                          )}

                          {primaryOcc && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="pt-3 flex items-center justify-center gap-2"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  handleJump(primaryOcc.deck.id, primaryOcc.node.id, 'graph')
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                              >
                                <Network className="w-3 h-3" />
                                <span>在图谱查看</span>
                              </button>
                              {primaryOcc.deck.essayUrl && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleJump(primaryOcc.deck.id, primaryOcc.node.id, 'essay')
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                                >
                                  <BookOpenText className="w-3 h-3" />
                                  <span>在短文中查看</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className={`mt-6 text-xs ${tCfg.mutedTextClass}`}>
                          点击卡片或按 <kbd className={`px-1.5 py-0.5 rounded border font-mono ${tCfg.borderClass}`}>Space</kbd> 查看释义
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleReviewDecision('again')}
                        className={`py-2.5 px-4 rounded-xl border text-xs sm:text-sm font-semibold transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                        style={{
                          color: tCfg.isDark ? '#FBBF24' : '#B45309',
                        }}
                      >
                        仍需巩固 · 下一张 (1)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewDecision('mastered')}
                        className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${tCfg.accentBtnClass}`}
                      >
                        已掌握 · 下一张 (2)
                      </button>
                    </div>
                  </div>
                )
              })()
            ) : null
          ) : filteredItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <BookMarked className={`w-9 h-9 mb-3 opacity-35 ${tCfg.mutedTextClass}`} />
              <p className="text-sm font-semibold">
                {stats.totalCount === 0 ? '生词本暂时还是空的' : '当前筛选条件下没有匹配词汇'}
              </p>
              <p className={`mt-1 text-xs max-w-sm leading-relaxed ${tCfg.mutedTextClass}`}>
                在词汇图谱或语境短文单词卡片中点击「生词」或「已掌握」，所有词库的标记会自动汇总到这里。
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredItems.map((item) => {
                const meaningRows = resolveMeaningRows(item.meanings, item.pos, item.meaning)
                const isRevealed = !maskMeanings || revealedListKeys.has(item.wordKey)
                return (
                  <div
                    key={item.wordKey}
                    className={`rounded-xl border p-3.5 transition ${tCfg.subtleBgClass} ${tCfg.borderClass}`}
                  >
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap min-w-0">
                        <span className="text-base font-bold">{item.word}</span>
                        {renderAccentAudio(item.word, 'us', item.phoneticUs ?? item.phonetic)}
                        {renderAccentAudio(item.word, 'uk', item.phoneticUk ?? item.phonetic)}
                      </div>

                      <WordProgressToggle
                        status={item.status}
                        theme={theme}
                        onToggle={(target) => onToggleWordStatus(item.wordKey, target)}
                      />
                    </div>

                    {meaningRows.length > 0 && (
                      <div
                        onClick={() => {
                          if (!maskMeanings) return
                          setRevealedListKeys((prev) => {
                            const next = new Set(prev)
                            if (next.has(item.wordKey)) next.delete(item.wordKey)
                            else next.add(item.wordKey)
                            return next
                          })
                        }}
                        className={`mt-2 space-y-1 transition ${
                          maskMeanings ? 'cursor-pointer' : ''
                        } ${isRevealed ? '' : 'blur-[5px] opacity-40 select-none'}`}
                        title={maskMeanings ? '点击显示或隐藏释义' : undefined}
                      >
                        {meaningRows.map((row, idx) =>
                          row.pos ? (
                            <div
                              key={`${row.pos}-${idx}`}
                              className="grid grid-cols-[44px_minmax(0,1fr)] items-baseline gap-1.5 text-xs"
                            >
                              <span
                                className="font-mono font-semibold text-[11px] px-1 rounded text-center"
                                style={{
                                  backgroundColor: `${tCfg.swatch}1C`,
                                  color: tCfg.swatch,
                                }}
                              >
                                {row.pos}
                              </span>
                              <span className="font-medium leading-snug">{row.def}</span>
                            </div>
                          ) : (
                            <p key={idx} className="text-xs font-medium">
                              {row.def}
                            </p>
                          )
                        )}
                      </div>
                    )}

                    {item.occurrences.length > 0 && (
                      <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
                        {item.occurrences.slice(0, 4).map((occ) => (
                          <div
                            key={`${occ.deck.id}:${occ.node.id}`}
                            className={`inline-flex items-center rounded-lg border text-[11px] overflow-hidden ${tCfg.borderClass}`}
                          >
                            <button
                              type="button"
                              onClick={() => handleJump(occ.deck.id, occ.node.id, 'graph')}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 transition cursor-pointer ${tCfg.hoverBgClass}`}
                              title={`跳转到 ${occ.deck.shortSeries} ${formatDeckFraction(occ.deck)} 词汇图谱`}
                            >
                              <Network className="w-2.5 h-2.5 opacity-70" />
                              <span className="font-mono font-medium">
                                {occ.deck.shortSeries}·{formatDeckFraction(occ.deck)}
                              </span>
                            </button>
                            {occ.deck.essayUrl && (
                              <button
                                type="button"
                                onClick={() => handleJump(occ.deck.id, occ.node.id, 'essay')}
                                className={`inline-flex items-center px-1.5 py-0.5 border-l transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass} ${tCfg.mutedTextClass}`}
                                title={`跳转到 ${occ.deck.shortSeries} ${formatDeckFraction(occ.deck)} 语境短文`}
                              >
                                <BookOpenText className="w-2.5 h-2.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Footer with backup/import + quick flashcard launch */}
        <div
          className={`shrink-0 px-4 sm:px-6 py-2.5 border-t flex items-center justify-between gap-2 flex-wrap text-xs ${tCfg.borderClass}`}
        >
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              disabled={stats.totalCount === 0}
              onClick={() => {
                onExportProgress()
                setIoNotice({ kind: 'ok', text: `已导出 ${stats.totalCount} 条进度 JSON` })
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${tCfg.borderClass} ${tCfg.hoverBgClass} ${tCfg.mutedTextClass}`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>导出备份</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass} ${tCfg.mutedTextClass}`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>导入恢复</span>
            </button>

            {ioNotice && (
              <span
                className={`text-[11px] px-2 ${
                  ioNotice.kind === 'ok'
                    ? tCfg.isDark
                      ? 'text-emerald-400'
                      : 'text-emerald-600'
                    : 'text-rose-500'
                }`}
              >
                {ioNotice.text}
              </span>
            )}
          </div>

          {tab === 'list' && filteredItems.length > 0 && (
            <button
              type="button"
              onClick={() => startFlashcards(filteredItems, true)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${tCfg.accentBtnClass}`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>抽测当前 {filteredItems.length} 词</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
