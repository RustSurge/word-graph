import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Bookmark,
  BookOpenText,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
  Ear,
  Eye,
  EyeOff,
  Headphones,
  HelpCircle,
  Highlighter,
  List,
  Network,
  Pause,
  PenLine,
  Play,
  RotateCcw,
  Search,
  Shuffle,
  Volume2,
  X,
} from 'lucide-react'
import { DeckPicker } from '../../components/DeckPicker'
import { EssayAudioBar } from '../../components/EssayAudioBar'
import { GlobalSearchResults } from '../../components/GlobalSearchResults'
import { ModuleSwitcher } from '../../components/ModuleSwitcher'
import { ToolbarUserControls, type UserToolbarBundle } from '../../components/ToolbarUserControls'
import { DEFAULT_DECK_ID, formatDeckFraction, getDeckById } from '../../constants/decks'
import {
  classifyPosCategory,
  formatPosAbbr,
  getThemeConfig,
  POS_LEGEND_ITEMS,
  resolveMeaningRows,
  resolvePosColor,
  type PosCategory,
} from '../../constants/themes'
import { useEssayData } from '../../hooks/useEssayData'
import { useGlobalDeckSearch } from '../../hooks/useGlobalDeckSearch'
import {
  buildEssayClozeBlanks,
  isClozeAnswerMatch,
  type ClozeAnswerEntry,
  type ClozeBlankSpec,
  type ClozeSourceMode,
} from '../../services/clozeService'
import {
  buildScopedPlaylistIds,
  getNextPlaybackSentenceId,
  getPrevPlaybackSentenceId,
  getSpeechSessionId,
  loadSavedSpeechAccent,
  loadSavedSpeechRate,
  saveSpeechAccent,
  saveSpeechRate,
  speakWord,
  stopSpeaking,
  useActiveSpeechKey,
  useSpeechSessionId,
  type GlobalSearchMatch,
  type PlaybackScope,
  type SpeechAccent,
  type SpeechRate,
} from '../../services/vocabService'
import type { AppModule, EssaySentence } from '../../types/essay'
import type { PlanEssayFocus } from '../../types/plan'
import type { WordLearningStatus, WordProgressMap } from '../../types/progress'
import type { PosMeaningItem, ThemeMode, VocabGroup, VocabNode } from '../../types/vocab'
import { EssayWordPanel } from './EssayWordPanel'

interface EssayModuleProps {
  activeModule: AppModule
  activeDeckId: string
  isVisible: boolean
  theme: ThemeMode
  nodeMap: Map<string, VocabNode>
  groupMap: Map<string, VocabGroup>
  pendingFocusWordId: string | null
  progressMap: WordProgressMap
  userToolbar: UserToolbarBundle
  onToggleWordStatus: (wordKey: string, targetStatus: WordLearningStatus) => void
  onSetWordStatus: (wordKey: string, nextStatus: WordLearningStatus | null) => void
  onClearPendingFocus: () => void
  onChangeModule: (module: AppModule) => void
  onChangeDeck: (deckId: string) => void
  onChangeTheme: (theme: ThemeMode) => void
  onJumpToGraph: (nodeId: string) => void
  onJumpToDeckWord: (deckId: string, wordId: string) => void
  planFocus?: PlanEssayFocus | null
  onClearPlanFocus?: () => void
  onConsumePlanAutoPlay?: () => void
  onBackToPlan?: () => void
}

interface ActiveSelection {
  word: string
  sentenceId: string
  /** Optional occurrence index within the sentence for accurate ← / → stepping */
  wordIndex?: number
}

interface HoveredWordInfo {
  word: string
  sentenceId: string
  wordIndex: number
  phonetic: string
  meaningRows: PosMeaningItem[]
  accentColor: string
  rect: { left: number; top: number; bottom: number; width: number }
}

interface TextSegment {
  text: string
  isWord: boolean
  /** Normalized lookup key (handles phrases with collapsed spaces) */
  lookupKey?: string
}

interface RenderedToken extends TextSegment {
  wordIndex: number
  hasDeepDetail: boolean
  posCat: PosCategory
}

interface WordHoverMeta {
  word: string
  phonetic: string
  meaningRows: PosMeaningItem[]
  summaryMeaning: string
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildTargetMatchRegex(termLower: string): RegExp {
  const pattern = escapeRegExp(termLower).replace(/\s+/g, '\\s+')
  return new RegExp(`(?<![A-Za-z])${pattern}(?![A-Za-z])`, 'i')
}

function tokenizeSentenceText(
  sentenceEn: string,
  compoundMatcher: RegExp | null
): TextSegment[] {
  const splitAlpha = (chunk: string): TextSegment[] => {
    const out: TextSegment[] = []
    for (const part of chunk.split(/((?<=[A-Za-z])['’]s(?![A-Za-z])|[A-Za-z]+)/g)) {
      if (!part) continue
      const isWord = /^[A-Za-z]+$/.test(part)
      out.push({
        text: part,
        isWord,
        lookupKey: isWord ? part.toLowerCase() : undefined,
      })
    }
    return out
  }

  if (!compoundMatcher) return splitAlpha(sentenceEn)

  const segments: TextSegment[] = []
  let lastIdx = 0
  compoundMatcher.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = compoundMatcher.exec(sentenceEn)) !== null) {
    if (match.index > lastIdx) {
      segments.push(...splitAlpha(sentenceEn.slice(lastIdx, match.index)))
    }
    const raw = match[0]
    segments.push({
      text: raw,
      isWord: true,
      lookupKey: raw.toLowerCase().replace(/\s+/g, ' '),
    })
    lastIdx = match.index + raw.length
  }
  if (lastIdx < sentenceEn.length) {
    segments.push(...splitAlpha(sentenceEn.slice(lastIdx)))
  }
  return segments
}

export function EssayModule({
  activeModule,
  activeDeckId,
  isVisible,
  theme,
  nodeMap,
  groupMap,
  pendingFocusWordId,
  progressMap,
  userToolbar,
  onToggleWordStatus,
  onSetWordStatus,
  onClearPendingFocus,
  onChangeModule,
  onChangeDeck,
  onChangeTheme,
  onJumpToGraph,
  onJumpToDeckWord,
  planFocus = null,
  onClearPlanFocus,
  onConsumePlanAutoPlay,
  onBackToPlan,
}: EssayModuleProps) {
  const activeDeck = getDeckById(activeDeckId)
  const matchingPlanFocus = planFocus && planFocus.deckId === activeDeckId ? planFocus : null
  const { essay, loading, error } = useEssayData(activeDeck.essayUrl)
  const [selection, setSelection] = useState<ActiveSelection | null>(null)
  const [initialized, setInitialized] = useState(false)
  const [showTranslation, setShowTranslation] = useState(true)
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set())
  const [highlightVocab, setHighlightVocab] = useState(true)
  const [onlyNewSentences, setOnlyNewSentences] = useState(false)
  const [blindListen, setBlindListen] = useState(false)
  const [blindRevealedIds, setBlindRevealedIds] = useState<Set<string>>(() => new Set())
  const [activeParaId, setActiveParaId] = useState<string | null>(null)
  const [chapterMenuOpen, setChapterMenuOpen] = useState(false)
  const [hoveredWord, setHoveredWord] = useState<HoveredWordInfo | null>(null)

  // Cloze (fill-in-the-blank) self-test state
  const [clozeActive, setClozeActive] = useState(false)
  const [clozeSource, setClozeSource] = useState<ClozeSourceMode>('new')
  const [clozeCoreSeed, setClozeCoreSeed] = useState(0)
  const [clozeAutoMarkKnown, setClozeAutoMarkKnown] = useState(true)
  const [clozeShowAllHints, setClozeShowAllHints] = useState(false)
  const [clozeFrozenKeys, setClozeFrozenKeys] = useState<Set<string> | null>(null)
  const [clozeAnswers, setClozeAnswers] = useState<Record<string, ClozeAnswerEntry>>({})
  const clozeInputRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const clozeAnswersRef = useRef<Record<string, ClozeAnswerEntry>>(clozeAnswers)
  clozeAnswersRef.current = clozeAnswers
  const clozeDataRef = useRef<{
    blanks: ClozeBlankSpec[]
    blankByKey: Map<string, ClozeBlankSpec>
  }>({
    blanks: [],
    blankByKey: new Map(),
  })

  // In-essay quick word search
  const [essayQuery, setEssayQuery] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [searchActiveIdx, setSearchActiveIdx] = useState(0)
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const searchItemRefs = useRef<Array<HTMLButtonElement | null>>([])
  const searchBlurTimerRef = useRef<number | null>(null)
  const readerScrollRef = useRef<HTMLDivElement | null>(null)
  const chapterMenuRef = useRef<HTMLDivElement | null>(null)
  const programmaticLockUntilRef = useRef(0)
  const programmaticTargetTopRef = useRef<number | null>(null)
  const scrollRafRef = useRef<number | null>(null)

  // Continuous sentence audio player state
  const [playerStatus, setPlayerStatus] = useState<'idle' | 'playing' | 'paused'>('idle')
  const [playerSentenceId, setPlayerSentenceId] = useState<string | null>(null)
  const [playerScope, setPlayerScope] = useState<PlaybackScope>('all')
  const [playerScopeParaId, setPlayerScopeParaId] = useState<string | null>(null)
  const [playerScopeSentenceIds, setPlayerScopeSentenceIds] = useState<string[] | null>(null)
  const [speechRate, setSpeechRate] = useState<SpeechRate>(loadSavedSpeechRate)
  const [speechAccent, setSpeechAccent] = useState<SpeechAccent>(loadSavedSpeechAccent)
  const [loopSentence, setLoopSentence] = useState(false)
  const [playerError, setPlayerError] = useState<string | null>(null)
  const nextSentenceTimerRef = useRef<number | null>(null)
  const playerSessionIdRef = useRef<number | null>(null)
  const handledPlanFocusIdRef = useRef<number | null>(null)

  const handleToggleTranslation = () => {
    setShowTranslation((prev) => {
      if (prev) setRevealedIds(new Set())
      return !prev
    })
  }

  const handleToggleRevealSentence = (sentenceId: string) => {
    if (showTranslation) return
    setRevealedIds((prev) => {
      const next = new Set(prev)
      if (next.has(sentenceId)) {
        next.delete(sentenceId)
      } else {
        next.add(sentenceId)
      }
      return next
    })
  }

  const tCfg = getThemeConfig(theme)
  const activeSpeechKey = useActiveSpeechKey()
  const speechSessionId = useSpeechSessionId()

  const compoundMatcher = useMemo(() => {
    if (!essay) return null
    const keys = new Set<string>()
    for (const k of Object.keys(essay.wordDetails)) {
      if (/[\s'-]/.test(k)) keys.add(k.toLowerCase())
    }
    for (const k of nodeMap.keys()) {
      if (/[\s'-]/.test(k)) keys.add(k.toLowerCase())
    }
    if (keys.size === 0) return null
    const sorted = Array.from(keys).sort((a, b) => b.length - a.length)
    const alts = sorted.map((k) => escapeRegExp(k).replace(/\s+/g, '\\s+')).join('|')
    return new RegExp(`(?<![A-Za-z])(?:${alts})(?![A-Za-z])`, 'gi')
  }, [essay, nodeMap])

  // Reset chapter tracking when essay loads (must run before pendingFocusWordId jump effect)
  useEffect(() => {
    if (!essay) return
    programmaticLockUntilRef.current = 0
    programmaticTargetTopRef.current = null
    setHoveredWord(null)
    setClozeActive(false)
    setClozeAnswers({})
    setClozeFrozenKeys(null)
    setBlindListen(false)
    setBlindRevealedIds(new Set())
    setActiveParaId(essay.paragraphs[0]?.id ?? null)
    setChapterMenuOpen(false)
  }, [essay])

  // Only once on very first open (desktop): pre-select the first mapped word of Sentence 1
  useEffect(() => {
    if (!essay || !isVisible || initialized || pendingFocusWordId || matchingPlanFocus) return
    setInitialized(true)
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      const firstSentence = essay.paragraphs[0]?.sentences[0]
      if (firstSentence) {
        const wordSegs = tokenizeSentenceText(firstSentence.en, compoundMatcher).filter(
          (seg) => seg.isWord && seg.lookupKey
        )
        const mappedIdx = wordSegs.findIndex(
          (seg) => seg.lookupKey! in essay.wordDetails || nodeMap.has(seg.lookupKey!)
        )
        const chosenIdx = mappedIdx >= 0 ? mappedIdx : 0
        const chosenWord = wordSegs[chosenIdx]?.lookupKey
        if (chosenWord) {
          setSelection({ word: chosenWord, sentenceId: firstSentence.id, wordIndex: chosenIdx })
        }
      }
    }
  }, [essay, isVisible, initialized, pendingFocusWordId, matchingPlanFocus, compoundMatcher, nodeMap])

  // Handle cross-module jump from Graph -> Essay: locate sentence containing the word & scroll smoothly
  useEffect(() => {
    if (!essay || !isVisible || !pendingFocusWordId) return
    const targetLower = pendingFocusWordId.toLowerCase()
    const regex = buildTargetMatchRegex(targetLower)

    let matchedSentenceId: string | null = null
    let matchedParaId: string | null = null
    for (const para of essay.paragraphs) {
      for (const s of para.sentences) {
        if (regex.test(s.en)) {
          matchedSentenceId = s.id
          matchedParaId = para.id
          break
        }
      }
      if (matchedSentenceId) break
    }

    if (!matchedSentenceId) {
      onClearPendingFocus()
      return
    }

    setInitialized(true)
    setClozeActive(false)
    setBlindListen(false)
    setBlindRevealedIds(new Set())
    setOnlyNewSentences(false)
    if (matchedParaId) {
      programmaticTargetTopRef.current = null
      programmaticLockUntilRef.current = Date.now() + 900
      setActiveParaId(matchedParaId)
    }
    setSelection({ word: targetLower, sentenceId: matchedSentenceId })
    const elId = `essay-sentence-${matchedSentenceId}`
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        document.getElementById(elId)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        onClearPendingFocus()
      })
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [essay, isVisible, pendingFocusWordId, onClearPendingFocus])

  const sentenceMap = useMemo(() => {
    const map = new Map<string, EssaySentence>()
    if (essay) {
      for (const p of essay.paragraphs) {
        for (const s of p.sentences) {
          map.set(s.id, s)
        }
      }
    }
    return map
  }, [essay])

  const detailedWordList = useMemo(() => {
    if (!essay) return []
    const s1 = essay.paragraphs[0]?.sentences[0]?.en ?? ''
    const seen = new Set<string>()
    const ordered: string[] = []
    for (const seg of tokenizeSentenceText(s1, compoundMatcher)) {
      if (!seg.isWord || !seg.lookupKey) continue
      const w = seg.lookupKey
      if (w in essay.wordDetails && !seen.has(w)) {
        seen.add(w)
        ordered.push(w)
      }
    }
    return ordered
  }, [essay, compoundMatcher])

  const renderedTokensBySentence = useMemo(() => {
    const map = new Map<string, RenderedToken[]>()
    if (!essay) return map
    for (const p of essay.paragraphs) {
      for (const s of p.sentences) {
        const isDetailedSentence = Boolean(s.detailed)
        const roleMap = essay.sentenceRoles?.[s.id]
        let wordCounter = -1
        const rendered: RenderedToken[] = tokenizeSentenceText(s.en, compoundMatcher).map((seg) => {
          if (!seg.isWord || !seg.lookupKey) {
            return {
              text: seg.text,
              isWord: false,
              wordIndex: -1,
              hasDeepDetail: false,
              posCat: 'func',
            }
          }
          wordCounter += 1
          const lower = seg.lookupKey
          const detail = essay.wordDetails[lower]
          const vocab = nodeMap.get(lower)
          const rolePos = roleMap?.[lower]?.posInSentence
          return {
            text: seg.text,
            isWord: true,
            lookupKey: lower,
            wordIndex: wordCounter,
            hasDeepDetail:
              lower in essay.wordDetails && (isDetailedSentence || Boolean(roleMap?.[lower])),
            posCat: classifyPosCategory(rolePos ?? detail?.pos ?? vocab?.pos),
          }
        })
        map.set(s.id, rendered)
      }
    }
    return map
  }, [essay, compoundMatcher, nodeMap])

  const wordHoverMetaMap = useMemo(() => {
    const map = new Map<string, WordHoverMeta>()
    if (!essay) return map
    const addKey = (lower: string) => {
      if (map.has(lower)) return
      const detail = essay.wordDetails[lower]
      const vocab = nodeMap.get(lower)
      const meaningRows = resolveMeaningRows(
        detail?.meanings ?? vocab?.meanings,
        detail?.pos ?? vocab?.pos,
        detail?.meaning ?? vocab?.meaning ?? ''
      )
      map.set(lower, {
        word: detail?.word ?? vocab?.word ?? lower,
        phonetic: detail?.phoneticUs ?? vocab?.phoneticUs ?? detail?.phonetic ?? vocab?.phonetic ?? '',
        meaningRows,
        summaryMeaning: meaningRows.map((r) => r.def).join('；'),
      })
    }
    for (const key of Object.keys(essay.wordDetails)) addKey(key.toLowerCase())
    for (const key of nodeMap.keys()) addKey(key.toLowerCase())
    return map
  }, [essay, nodeMap])

  const searchableWords = useMemo(() => {
    if (!essay) return []
    const seen = new Set<string>()
    const items: Array<{
      word: string
      meaning: string
      pos: string
      sentenceId: string
      wordIndex: number
    }> = []
    for (const p of essay.paragraphs) {
      for (const s of p.sentences) {
        const tokens = renderedTokensBySentence.get(s.id) ?? []
        for (const seg of tokens) {
          if (!seg.isWord || !seg.lookupKey) continue
          const lower = seg.lookupKey
          if (seen.has(lower)) continue
          seen.add(lower)
          const detail = essay.wordDetails[lower]
          const vocab = nodeMap.get(lower)
          if (!detail && !vocab) continue
          items.push({
            word: detail?.word ?? vocab?.word ?? lower,
            meaning: detail?.meaning ?? vocab?.meaning ?? '',
            pos: detail?.pos ?? vocab?.pos ?? '',
            sentenceId: s.id,
            wordIndex: seg.wordIndex,
          })
        }
      }
    }
    return items
  }, [essay, renderedTokensBySentence, nodeMap])

  const normalizedEssayQuery = essayQuery.trim().replace(/^[/／、]+/, '').toLowerCase()

  const searchResults = useMemo(() => {
    const q = normalizedEssayQuery
    if (!q) return []
    const exact: typeof searchableWords = []
    const exactPrefix: typeof searchableWords = []
    const contains: typeof searchableWords = []
    for (const item of searchableWords) {
      const w = item.word.toLowerCase()
      const m = item.meaning.toLowerCase()
      if (w === q) {
        exact.push(item)
      } else if (w.startsWith(q)) {
        exactPrefix.push(item)
      } else if (w.includes(q) || m.includes(q)) {
        contains.push(item)
      }
    }
    return [...exact, ...exactPrefix, ...contains].slice(0, 8)
  }, [normalizedEssayQuery, searchableWords])

  const {
    loading: globalLoading,
    error: globalError,
    globalMatches,
  } = useGlobalDeckSearch(normalizedEssayQuery, activeDeckId, searchFocused)

  const totalSearchSelectable = searchResults.length + globalMatches.length

  useEffect(() => {
    setSearchActiveIdx(0)
  }, [essayQuery])

  useEffect(() => {
    if (searchActiveIdx >= totalSearchSelectable && totalSearchSelectable > 0) {
      setSearchActiveIdx(0)
    }
  }, [searchActiveIdx, totalSearchSelectable])

  useEffect(() => {
    searchItemRefs.current.length = totalSearchSelectable
    if (searchFocused && totalSearchSelectable > 0 && searchActiveIdx >= 0) {
      searchItemRefs.current[searchActiveIdx]?.scrollIntoView({ block: 'nearest' })
    }
  }, [searchActiveIdx, searchFocused, totalSearchSelectable])

  useEffect(() => {
    return () => {
      if (searchBlurTimerRef.current !== null) window.clearTimeout(searchBlurTimerRef.current)
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current)
        scrollRafRef.current = null
      }
    }
  }, [])

  const focusClozeBlank = useCallback((blankKey: string) => {
    if (scrollRafRef.current !== null) {
      cancelAnimationFrame(scrollRafRef.current)
      scrollRafRef.current = null
    }
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null
      const el = clozeInputRefs.current[blankKey]
      if (!el) return
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el.focus({ preventScroll: true })
    })
  }, [])

  const handlePickEssaySearch = (item: (typeof searchableWords)[number]) => {
    const lowerTarget = item.word.toLowerCase()
    if (clozeActive) {
      const unsolvedTarget =
        clozeDataRef.current.blanks.find(
          (b) =>
            b.sentenceId === item.sentenceId &&
            b.lookupKey === lowerTarget &&
            clozeAnswersRef.current[b.blankKey]?.state !== 'correct' &&
            clozeAnswersRef.current[b.blankKey]?.state !== 'revealed'
        ) ??
        clozeDataRef.current.blanks.find(
          (b) =>
            b.lookupKey === lowerTarget &&
            clozeAnswersRef.current[b.blankKey]?.state !== 'correct' &&
            clozeAnswersRef.current[b.blankKey]?.state !== 'revealed'
        )
      if (unsolvedTarget) {
        const ownerPara = essay?.paragraphs.find((p) =>
          p.sentences.some((s) => s.id === unsolvedTarget.sentenceId)
        )
        if (ownerPara) {
          programmaticTargetTopRef.current = null
          programmaticLockUntilRef.current = Date.now() + 900
          setActiveParaId(ownerPara.id)
        }
        setEssayQuery('')
        setSearchFocused(false)
        setSearchActiveIdx(0)
        searchInputRef.current?.blur()
        focusClozeBlank(unsolvedTarget.blankKey)
        return
      }
    }

    const wasFiltered = onlyNewSentences
    setInitialized(true)
    if (wasFiltered) setOnlyNewSentences(false)
    const ownerPara = essay?.paragraphs.find((p) => p.sentences.some((s) => s.id === item.sentenceId))
    if (ownerPara) {
      programmaticTargetTopRef.current = null
      programmaticLockUntilRef.current = Date.now() + 900
      setActiveParaId(ownerPara.id)
    }
    setSelection({
      word: lowerTarget,
      sentenceId: item.sentenceId,
      wordIndex: item.wordIndex,
    })
    if (blindListen) {
      setBlindRevealedIds((prev) => {
        if (prev.has(item.sentenceId)) return prev
        const next = new Set(prev)
        next.add(item.sentenceId)
        return next
      })
    }
    setEssayQuery('')
    setSearchFocused(false)
    setSearchActiveIdx(0)
    searchInputRef.current?.blur()
    if (scrollRafRef.current !== null) {
      cancelAnimationFrame(scrollRafRef.current)
      scrollRafRef.current = null
    }
    const performScroll = () => {
      document
        .getElementById(`essay-sentence-${item.sentenceId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    if (wasFiltered) {
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = requestAnimationFrame(() => {
          scrollRafRef.current = null
          performScroll()
        })
      })
    } else {
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = null
        performScroll()
      })
    }
  }

  const handlePickGlobalEssaySearch = (match: GlobalSearchMatch) => {
    setEssayQuery('')
    setSearchFocused(false)
    setSearchActiveIdx(0)
    searchInputRef.current?.blur()
    onJumpToDeckWord(match.deck.id, match.node.id)
  }

  useEffect(() => {
    if (!isVisible) setHoveredWord(null)
  }, [isVisible])

  useEffect(() => {
    if (!chapterMenuOpen) return
    const handleOutside = (e: MouseEvent) => {
      if (chapterMenuRef.current && !chapterMenuRef.current.contains(e.target as Node)) {
        setChapterMenuOpen(false)
      }
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChapterMenuOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleKey)
    }
  }, [chapterMenuOpen])

  const scrollToParagraph = (paraId: string) => {
    const wasFiltered = onlyNewSentences
    if (wasFiltered) setOnlyNewSentences(false)
    setActiveParaId(paraId)
    setChapterMenuOpen(false)
    if (scrollRafRef.current !== null) {
      cancelAnimationFrame(scrollRafRef.current)
      scrollRafRef.current = null
    }

    const performScroll = () => {
      const scroller = readerScrollRef.current
      const el = document.getElementById(`essay-para-${paraId}`)
      if (scroller && el) {
        const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
        const targetTop = Math.min(maxScroll, Math.max(0, el.offsetTop - scroller.offsetTop - 16))
        programmaticTargetTopRef.current = targetTop
        programmaticLockUntilRef.current = Date.now() + 900
        scroller.scrollTo({ top: targetTop, behavior: 'smooth' })
      } else {
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }

    if (wasFiltered) {
      programmaticTargetTopRef.current = null
      programmaticLockUntilRef.current = Date.now() + 900
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = requestAnimationFrame(() => {
          scrollRafRef.current = null
          performScroll()
        })
      })
    } else {
      performScroll()
    }
  }

  const essayNewState = useMemo(() => {
    const sentencesWithNew = new Set<string>()
    const newOccurrences: Array<{
      word: string
      sentenceId: string
      paraId: string
      wordIndex: number
    }> = []
    if (!essay) return { sentencesWithNew, newOccurrences }

    for (const para of essay.paragraphs) {
      for (const s of para.sentences) {
        const tokens = renderedTokensBySentence.get(s.id) ?? []
        for (const seg of tokens) {
          if (!seg.isWord || !seg.lookupKey) continue
          if (progressMap[seg.lookupKey]?.status === 'new') {
            sentencesWithNew.add(s.id)
            newOccurrences.push({
              word: seg.lookupKey,
              sentenceId: s.id,
              paraId: para.id,
              wordIndex: seg.wordIndex,
            })
          }
        }
      }
    }
    return { sentencesWithNew, newOccurrences }
  }, [essay, renderedTokensBySentence, progressMap])

  const effectiveNewSentenceIdSet = useMemo(() => {
    if (
      !clozeActive ||
      clozeSource !== 'new' ||
      !clozeFrozenKeys ||
      clozeFrozenKeys.size === 0 ||
      !essay
    ) {
      return essayNewState.sentencesWithNew
    }
    const merged = new Set(essayNewState.sentencesWithNew)
    for (const para of essay.paragraphs) {
      for (const s of para.sentences) {
        if (merged.has(s.id)) continue
        const tokens = renderedTokensBySentence.get(s.id) ?? []
        if (tokens.some((seg) => seg.isWord && seg.lookupKey && clozeFrozenKeys.has(seg.lookupKey))) {
          merged.add(s.id)
        }
      }
    }
    return merged
  }, [
    clozeActive,
    clozeSource,
    clozeFrozenKeys,
    essay,
    essayNewState.sentencesWithNew,
    renderedTokensBySentence,
  ])

  useEffect(() => {
    if (onlyNewSentences && effectiveNewSentenceIdSet.size === 0) {
      setOnlyNewSentences(false)
    }
  }, [onlyNewSentences, effectiveNewSentenceIdSet.size])

  const handleJumpNextNewWord = () => {
    if (clozeActive) {
      const unsolved = clozeDataRef.current.blanks.filter((b) => {
        const st = clozeAnswersRef.current[b.blankKey]?.state
        return st !== 'correct' && st !== 'revealed'
      })
      if (unsolved.length > 0) {
        const activeEl = document.activeElement
        const curIdx = unsolved.findIndex((b) => clozeInputRefs.current[b.blankKey] === activeEl)
        const nextBlank = unsolved[(curIdx + 1) % unsolved.length]
        const ownerPara = essay?.paragraphs.find((p) =>
          p.sentences.some((s) => s.id === nextBlank.sentenceId)
        )
        if (ownerPara) {
          programmaticTargetTopRef.current = null
          programmaticLockUntilRef.current = Date.now() + 900
          setActiveParaId(ownerPara.id)
        }
        focusClozeBlank(nextBlank.blankKey)
        return
      }
    }

    const list = essayNewState.newOccurrences
    if (list.length === 0) return
    const curIdx = selection
      ? list.findIndex(
          (item) =>
            item.sentenceId === selection.sentenceId &&
            (typeof selection.wordIndex === 'number'
              ? item.wordIndex === selection.wordIndex
              : item.word === selection.word.toLowerCase())
        )
      : -1
    const nextItem = list[(curIdx + 1) % list.length]
    setInitialized(true)
    programmaticTargetTopRef.current = null
    programmaticLockUntilRef.current = Date.now() + 900
    setActiveParaId(nextItem.paraId)
    setSelection({
      word: nextItem.word,
      sentenceId: nextItem.sentenceId,
      wordIndex: nextItem.wordIndex,
    })
    if (blindListen) {
      setBlindRevealedIds((prev) => {
        if (prev.has(nextItem.sentenceId)) return prev
        const next = new Set(prev)
        next.add(nextItem.sentenceId)
        return next
      })
    }
    if (scrollRafRef.current !== null) {
      cancelAnimationFrame(scrollRafRef.current)
      scrollRafRef.current = null
    }
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null
      document
        .getElementById(`essay-sentence-${nextItem.sentenceId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }

  useEffect(() => {
    const scroller = readerScrollRef.current
    if (!scroller || !essay) return
    let raf = 0

    const clearProgrammaticLock = () => {
      programmaticLockUntilRef.current = 0
      programmaticTargetTopRef.current = null
    }

    const updateActivePara = () => {
      setHoveredWord(null)
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const scrollTop = scroller.scrollTop
        if (Date.now() < programmaticLockUntilRef.current) {
          const targetTop = programmaticTargetTopRef.current
          if (targetTop !== null && Math.abs(scrollTop - targetTop) <= 4) {
            clearProgrammaticLock()
          }
          return
        }
        clearProgrammaticLock()

        const atBottom =
          scroller.scrollHeight > scroller.clientHeight &&
          scrollTop >= scroller.scrollHeight - scroller.clientHeight - 8
        if (atBottom && essay.paragraphs.length > 0) {
          setActiveParaId(essay.paragraphs[essay.paragraphs.length - 1].id)
          return
        }

        let current = essay.paragraphs[0]?.id ?? null
        for (const p of essay.paragraphs) {
          const el = document.getElementById(`essay-para-${p.id}`)
          if (!el) continue
          if (el.offsetTop - scroller.offsetTop - scrollTop <= 88) {
            current = p.id
          } else {
            break
          }
        }
        setActiveParaId(current)
      })
    }

    scroller.addEventListener('scroll', updateActivePara, { passive: true })
    scroller.addEventListener('scrollend', clearProgrammaticLock)
    scroller.addEventListener('wheel', clearProgrammaticLock, { passive: true })
    scroller.addEventListener('touchstart', clearProgrammaticLock, { passive: true })
    scroller.addEventListener('pointerdown', clearProgrammaticLock)
    return () => {
      cancelAnimationFrame(raf)
      scroller.removeEventListener('scroll', updateActivePara)
      scroller.removeEventListener('scrollend', clearProgrammaticLock)
      scroller.removeEventListener('wheel', clearProgrammaticLock)
      scroller.removeEventListener('touchstart', clearProgrammaticLock)
      scroller.removeEventListener('pointerdown', clearProgrammaticLock)
    }
  }, [essay])

  const selectedSentence = selection ? (sentenceMap.get(selection.sentenceId) ?? null) : null
  const lowerSelected = selection?.word.toLowerCase() ?? null
  // Layer 1: reusable dictionary word card (available whenever the word has been authored)
  const selectedDetail = essay && lowerSelected ? (essay.wordDetails[lowerSelected] ?? null) : null
  // Layer 2: sentence-specific role for the exact clicked sentence
  const selectedSentenceRole =
    essay && lowerSelected && selection
      ? (essay.sentenceRoles?.[selection.sentenceId]?.[lowerSelected] ?? null)
      : null
  const selectedVocabNode = lowerSelected ? (nodeMap.get(lowerSelected) ?? null) : null
  const selectedGroup = selectedVocabNode ? groupMap.get(selectedVocabNode.groupId) : undefined

  const handleSelectSentence1Word = (word: string) => {
    setSelection({ word, sentenceId: 's1' })
  }

  const visiblePlaylist = useMemo(() => {
    if (!essay) return []
    const list: Array<{ id: string; en: string; paraId: string; chapterLabel: string }> = []
    for (const para of essay.paragraphs) {
      const chapterLabel = para.titleZh.replace(/^[一二三四五六七八九十百]+、/, '')
      for (const s of para.sentences) {
        if (onlyNewSentences && !effectiveNewSentenceIdSet.has(s.id)) continue
        list.push({ id: s.id, en: s.en, paraId: para.id, chapterLabel })
      }
    }
    return list
  }, [essay, onlyNewSentences, effectiveNewSentenceIdSet])

  const visiblePlaylistMap = useMemo(
    () => new Map(visiblePlaylist.map((item) => [item.id, item])),
    [visiblePlaylist]
  )
  const activePlaylist = useMemo(() => {
    if (playerScope === 'para' && playerScopeParaId) {
      return visiblePlaylist.filter((item) => item.paraId === playerScopeParaId)
    }
    if (playerScope === 'plan' && playerScopeSentenceIds && playerScopeSentenceIds.length > 0) {
      const allowed = new Set(playerScopeSentenceIds)
      return visiblePlaylist.filter((item) => allowed.has(item.id))
    }
    return visiblePlaylist
  }, [visiblePlaylist, playerScope, playerScopeParaId, playerScopeSentenceIds])
  const activePlaylistIds = useMemo(
    () =>
      buildScopedPlaylistIds(
        visiblePlaylist,
        playerScope,
        playerScopeParaId,
        playerScopeSentenceIds
      ),
    [visiblePlaylist, playerScope, playerScopeParaId, playerScopeSentenceIds]
  )
  const activePlaylistMap = useMemo(
    () => new Map(activePlaylist.map((item) => [item.id, item])),
    [activePlaylist]
  )

  const planFocusSentenceIdSet = useMemo(
    () => (matchingPlanFocus ? new Set(matchingPlanFocus.sentenceIds) : null),
    [matchingPlanFocus]
  )
  const planClozeWordKeySet = useMemo(
    () =>
      matchingPlanFocus?.clozeWordKeys && matchingPlanFocus.clozeWordKeys.length > 0
        ? new Set(matchingPlanFocus.clozeWordKeys.map((k) => k.toLowerCase()))
        : null,
    [matchingPlanFocus]
  )
  const allEssaySentences = useMemo(
    () => (essay ? essay.paragraphs.flatMap((p) => p.sentences) : []),
    [essay]
  )
  const visibleEssaySentences = useMemo(
    () =>
      onlyNewSentences
        ? allEssaySentences.filter((s) => effectiveNewSentenceIdSet.has(s.id))
        : allEssaySentences,
    [allEssaySentences, onlyNewSentences, effectiveNewSentenceIdSet]
  )

  const snapshotCurrentNewKeys = useCallback((): Set<string> => {
    const keys = new Set<string>()
    for (const [k, entry] of Object.entries(progressMap)) {
      if (entry.status === 'new') keys.add(k.toLowerCase())
    }
    return keys
  }, [progressMap])

  const clozeData = useMemo(() => {
    if (!clozeActive || !essay) {
      return { blanks: [] as ClozeBlankSpec[], blankByKey: new Map<string, ClozeBlankSpec>() }
    }
    return buildEssayClozeBlanks({
      sentences: visibleEssaySentences,
      tokensBySentence: renderedTokensBySentence,
      mode: clozeSource,
      progressMap,
      nodeMap,
      hoverMetaMap: wordHoverMetaMap,
      sentenceRoles: essay.sentenceRoles,
      frozenNewKeys: clozeSource === 'new' ? clozeFrozenKeys : null,
      planSentenceIds: planFocusSentenceIdSet,
      planWordKeys: planClozeWordKeySet,
      coreSeed: clozeCoreSeed,
    })
  }, [
    clozeActive,
    essay,
    visibleEssaySentences,
    renderedTokensBySentence,
    clozeSource,
    progressMap,
    nodeMap,
    wordHoverMetaMap,
    clozeFrozenKeys,
    planFocusSentenceIdSet,
    planClozeWordKeySet,
    clozeCoreSeed,
  ])
  clozeDataRef.current = clozeData

  const unsolvedClozeState = useMemo(() => {
    const blankKeys = new Set<string>()
    const lookupKeys = new Set<string>()
    const wordsBySentence = new Map<string, string[]>()
    if (!clozeActive) return { blankKeys, lookupKeys, wordsBySentence }
    for (const b of clozeData.blanks) {
      const st = clozeAnswers[b.blankKey]?.state
      if (st === 'correct' || st === 'revealed') continue
      blankKeys.add(b.blankKey)
      lookupKeys.add(b.lookupKey)
      const list = wordsBySentence.get(b.sentenceId)
      if (list) {
        list.push(b.expectedSurface, b.lookupKey)
      } else {
        wordsBySentence.set(b.sentenceId, [b.expectedSurface, b.lookupKey])
      }
    }
    return { blankKeys, lookupKeys, wordsBySentence }
  }, [clozeActive, clozeData.blanks, clozeAnswers])

  const visibleDetailedWordList = useMemo(() => {
    const firstSentenceId = essay?.paragraphs[0]?.sentences[0]?.id ?? null
    if (blindListen && firstSentenceId && !blindRevealedIds.has(firstSentenceId)) {
      return []
    }
    return clozeActive
      ? detailedWordList.filter((w) => !unsolvedClozeState.lookupKeys.has(w.toLowerCase()))
      : detailedWordList
  }, [essay, blindListen, blindRevealedIds, clozeActive, detailedWordList, unsolvedClozeState.lookupKeys])

  // Clear right-panel word detail whenever it would spoil an unsolved Cloze blank
  useEffect(() => {
    if (!clozeActive || !selection) return
    const selLower = selection.word.toLowerCase()
    const hitsUnsolved = clozeData.blanks.some((b) => {
      if (b.lookupKey !== selLower) return false
      const st = clozeAnswersRef.current[b.blankKey]?.state
      return st !== 'correct' && st !== 'revealed'
    })
    if (hitsUnsolved) {
      setSelection(null)
    }
  }, [clozeActive, clozeData, selection])

  // Fall back away from 'plan' Cloze source if user dismissed the study-plan banner
  useEffect(() => {
    if (!clozeActive || clozeSource !== 'plan') return
    if (planClozeWordKeySet && planClozeWordKeySet.size > 0) return
    const nextSource: ClozeSourceMode = essayNewState.sentencesWithNew.size > 0 ? 'new' : 'core'
    setClozeSource(nextSource)
    setClozeFrozenKeys(nextSource === 'new' ? snapshotCurrentNewKeys() : null)
    setClozeAnswers({})
  }, [
    clozeActive,
    clozeSource,
    planClozeWordKeySet,
    essayNewState.sentencesWithNew.size,
    snapshotCurrentNewKeys,
  ])

  const clozeStats = useMemo(() => {
    let correct = 0
    let revealed = 0
    for (const b of clozeData.blanks) {
      const st = clozeAnswers[b.blankKey]?.state
      if (st === 'correct') correct += 1
      else if (st === 'revealed') revealed += 1
    }
    return {
      total: clozeData.blanks.length,
      correct,
      revealed,
      done: correct + revealed,
    }
  }, [clozeData.blanks, clozeAnswers])

  const hasClozeInteraction = useMemo(
    () =>
      Object.values(clozeAnswers).some(
        (e) => e.value.length > 0 || e.state !== 'idle' || e.hintShown
      ),
    [clozeAnswers]
  )

  const activateCloze = useCallback(
    (preferredSource?: ClozeSourceMode) => {
      if (!essay) return
      const nextSource: ClozeSourceMode =
        preferredSource ??
        (planClozeWordKeySet && planClozeWordKeySet.size > 0
          ? 'plan'
          : essayNewState.sentencesWithNew.size > 0
            ? 'new'
            : 'core')
      const nextFrozen = nextSource === 'new' ? snapshotCurrentNewKeys() : null
      setClozeSource(nextSource)
      setClozeFrozenKeys(nextFrozen)
      setClozeAnswers({})
      setHoveredWord(null)
      setBlindListen(false)
      setBlindRevealedIds(new Set())
      setClozeActive(true)

      // Hide right-panel word detail if it would spoil one of the blank targets
      if (selection) {
        const preview = buildEssayClozeBlanks({
          sentences: visibleEssaySentences,
          tokensBySentence: renderedTokensBySentence,
          mode: nextSource,
          progressMap,
          nodeMap,
          hoverMetaMap: wordHoverMetaMap,
          sentenceRoles: essay.sentenceRoles,
          frozenNewKeys: nextFrozen,
          planSentenceIds: planFocusSentenceIdSet,
          planWordKeys: planClozeWordKeySet,
          coreSeed: clozeCoreSeed,
        })
        const selLower = selection.word.toLowerCase()
        if (preview.blanks.some((b) => b.lookupKey === selLower)) {
          setSelection(null)
        }
      }
    },
    [
      essay,
      planClozeWordKeySet,
      essayNewState.sentencesWithNew.size,
      snapshotCurrentNewKeys,
      selection,
      visibleEssaySentences,
      renderedTokensBySentence,
      progressMap,
      nodeMap,
      wordHoverMetaMap,
      planFocusSentenceIdSet,
      clozeCoreSeed,
    ]
  )

  const handleSwitchClozeSource = useCallback(
    (nextSource: ClozeSourceMode) => {
      activateCloze(nextSource)
    },
    [activateCloze]
  )

  const handleResetCloze = useCallback(() => {
    setClozeAnswers({})
    if (clozeSource === 'new') {
      setClozeFrozenKeys(snapshotCurrentNewKeys())
    }
  }, [clozeSource, snapshotCurrentNewKeys])

  const handleRetryRevealedCloze = useCallback(() => {
    const firstRevealed = clozeData.blanks.find(
      (b) => clozeAnswersRef.current[b.blankKey]?.state === 'revealed'
    )
    setClozeAnswers((prev) => {
      const next: Record<string, ClozeAnswerEntry> = {}
      for (const [k, entry] of Object.entries(prev)) {
        if (entry.state !== 'revealed') next[k] = entry
      }
      return next
    })
    if (firstRevealed) {
      focusClozeBlank(firstRevealed.blankKey)
    }
  }, [clozeData.blanks, focusClozeBlank])

  const checkClozeBlank = useCallback(
    (blank: ClozeBlankSpec, advanceOnCorrect: boolean) => {
      const current = clozeAnswers[blank.blankKey]
      const rawVal = current?.value ?? ''
      if (!rawVal.trim()) {
        if (advanceOnCorrect) {
          setClozeAnswers((prev) => ({
            ...prev,
            [blank.blankKey]: {
              value: rawVal,
              state: prev[blank.blankKey]?.state ?? 'idle',
              attempts: prev[blank.blankKey]?.attempts ?? 0,
              hintShown: true,
            },
          }))
        }
        return
      }

      if (isClozeAnswerMatch(rawVal, blank.expectedSurface)) {
        setClozeAnswers((prev) => ({
          ...prev,
          [blank.blankKey]: {
            value: blank.expectedSurface,
            state: 'correct',
            attempts: (prev[blank.blankKey]?.attempts ?? 0) + 1,
            hintShown: prev[blank.blankKey]?.hintShown ?? false,
          },
        }))
        if (clozeAutoMarkKnown) {
          onSetWordStatus(blank.lookupKey, 'known')
        }
        if (advanceOnCorrect) {
          const curIdx = clozeData.blanks.findIndex((b) => b.blankKey === blank.blankKey)
          const ordered =
            curIdx >= 0
              ? [...clozeData.blanks.slice(curIdx + 1), ...clozeData.blanks.slice(0, curIdx)]
              : clozeData.blanks
          const nextBlank = ordered.find((b) => {
            if (b.blankKey === blank.blankKey) return false
            const st = clozeAnswers[b.blankKey]?.state
            return st !== 'correct' && st !== 'revealed'
          })
          if (nextBlank) {
            focusClozeBlank(nextBlank.blankKey)
          }
        }
      } else {
        setClozeAnswers((prev) => ({
          ...prev,
          [blank.blankKey]: {
            value: rawVal,
            state: 'wrong',
            attempts: (prev[blank.blankKey]?.attempts ?? 0) + 1,
            hintShown: true,
          },
        }))
        onSetWordStatus(blank.lookupKey, 'new')
      }
    },
    [clozeAnswers, clozeAutoMarkKnown, clozeData.blanks, focusClozeBlank, onSetWordStatus]
  )

  const handleClozeHintOrReveal = useCallback(
    (blank: ClozeBlankSpec) => {
      const current = clozeAnswers[blank.blankKey]
      const hintAlreadyVisible =
        clozeShowAllHints || Boolean(current?.hintShown) || current?.state === 'wrong'
      if (!hintAlreadyVisible) {
        setClozeAnswers((prev) => ({
          ...prev,
          [blank.blankKey]: {
            value: prev[blank.blankKey]?.value ?? '',
            state: prev[blank.blankKey]?.state ?? 'idle',
            attempts: prev[blank.blankKey]?.attempts ?? 0,
            hintShown: true,
          },
        }))
        return
      }
      setClozeAnswers((prev) => ({
        ...prev,
        [blank.blankKey]: {
          value: blank.expectedSurface,
          state: 'revealed',
          attempts: prev[blank.blankKey]?.attempts ?? 0,
          hintShown: true,
        },
      }))
      onSetWordStatus(blank.lookupKey, 'new')
    },
    [clozeAnswers, clozeShowAllHints, onSetWordStatus]
  )

  const playerConfigRef = useRef({
    visiblePlaylist,
    visiblePlaylistMap,
    activePlaylistIds,
    speechRate,
    speechAccent,
    loopSentence,
    playerStatus,
    playerScope,
    playerScopeParaId,
    playerScopeSentenceIds,
  })
  playerConfigRef.current = {
    visiblePlaylist,
    visiblePlaylistMap,
    activePlaylistIds,
    speechRate,
    speechAccent,
    loopSentence,
    playerStatus,
    playerScope,
    playerScopeParaId,
    playerScopeSentenceIds,
  }

  const clearNextTimer = useCallback(() => {
    if (nextSentenceTimerRef.current !== null) {
      window.clearTimeout(nextSentenceTimerRef.current)
      nextSentenceTimerRef.current = null
    }
  }, [])

  const scrollSentenceIntoView = useCallback(
    (sentenceId: string, paraId: string, waitLayout = false) => {
      programmaticTargetTopRef.current = null
      programmaticLockUntilRef.current = Date.now() + 900
      setActiveParaId(paraId)
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current)
        scrollRafRef.current = null
      }
      const performScroll = () => {
        document
          .getElementById(`essay-sentence-${sentenceId}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
      if (waitLayout) {
        scrollRafRef.current = requestAnimationFrame(() => {
          scrollRafRef.current = requestAnimationFrame(() => {
            scrollRafRef.current = null
            performScroll()
          })
        })
      } else {
        scrollRafRef.current = requestAnimationFrame(() => {
          scrollRafRef.current = null
          performScroll()
        })
      }
    },
    []
  )

  const stopPlayback = useCallback(() => {
    clearNextTimer()
    playerSessionIdRef.current = null
    stopSpeaking()
    setPlayerStatus('idle')
    setPlayerSentenceId(null)
    setPlayerScope('all')
    setPlayerScopeParaId(null)
    setPlayerScopeSentenceIds(null)
    setPlayerError(null)
  }, [clearNextTimer])

  const getChapterAwareStartId = useCallback(() => {
    const selectionItem = selection ? visiblePlaylistMap.get(selection.sentenceId) : undefined
    const preferredFromSelection =
      selectionItem && (!activeParaId || selectionItem.paraId === activeParaId)
        ? selectionItem.id
        : null
    const preferredFromChapter = activeParaId
      ? visiblePlaylist.find((item) => item.paraId === activeParaId)?.id ?? null
      : null
    return preferredFromSelection ?? preferredFromChapter ?? visiblePlaylist[0]?.id ?? null
  }, [selection, visiblePlaylistMap, activeParaId, visiblePlaylist])

  const playSentenceById = useCallback(
    (
      sentenceId: string,
      options?: {
        rate?: SpeechRate
        accent?: SpeechAccent
        scope?: PlaybackScope
        scopeParaId?: string | null
        scopeSentenceIds?: string[] | null
        resetLoop?: boolean
      }
    ) => {
      const cfg = playerConfigRef.current
      const item = cfg.visiblePlaylistMap.get(sentenceId)
      if (!item) {
        stopPlayback()
        return
      }
      const wasIdle = cfg.playerStatus === 'idle'
      const nextScope: PlaybackScope = options?.scope ?? cfg.playerScope
      const nextScopeParaId =
        nextScope === 'para' ? (options?.scopeParaId ?? item.paraId) : null
      const nextScopeSentenceIds =
        nextScope === 'plan'
          ? (options?.scopeSentenceIds ?? cfg.playerScopeSentenceIds)
          : null
      const nextLoop = options?.resetLoop ? false : cfg.loopSentence
      const nextIds = buildScopedPlaylistIds(
        cfg.visiblePlaylist,
        nextScope,
        nextScopeParaId,
        nextScopeSentenceIds
      )

      playerConfigRef.current = {
        ...cfg,
        playerScope: nextScope,
        playerScopeParaId: nextScopeParaId,
        playerScopeSentenceIds: nextScopeSentenceIds,
        loopSentence: nextLoop,
        activePlaylistIds: nextIds,
      }

      clearNextTimer()
      setPlayerScope(nextScope)
      setPlayerScopeParaId(nextScopeParaId)
      setPlayerScopeSentenceIds(nextScopeSentenceIds)
      if (options?.resetLoop) setLoopSentence(false)
      setPlayerError(null)
      setPlayerSentenceId(item.id)
      setPlayerStatus('playing')
      scrollSentenceIntoView(item.id, item.paraId, wasIdle)

      const started = speakWord(item.en, `essay-player:${item.id}`, options?.accent ?? cfg.speechAccent, {
        rate: options?.rate ?? cfg.speechRate,
        forceRestart: true,
        onEnd: () => {
          const latest = playerConfigRef.current
          const nextId = getNextPlaybackSentenceId(
            latest.activePlaylistIds,
            item.id,
            latest.loopSentence
          )
          if (!nextId) {
            playerSessionIdRef.current = null
            setPlayerStatus('idle')
            setPlayerSentenceId(null)
            setPlayerScope('all')
            setPlayerScopeParaId(null)
            setPlayerScopeSentenceIds(null)
            return
          }
          clearNextTimer()
          nextSentenceTimerRef.current = window.setTimeout(() => {
            nextSentenceTimerRef.current = null
            playSentenceById(nextId)
          }, latest.loopSentence ? 450 : 350)
        },
        onError: (reason) => {
          clearNextTimer()
          playerSessionIdRef.current = null
          setPlayerStatus('paused')
          if (reason !== 'canceled' && reason !== 'interrupted') {
            setPlayerError('当前浏览器语音朗读暂不可用，请检查系统语音或稍后重试')
          }
        },
      })
      if (started) {
        playerSessionIdRef.current = getSpeechSessionId()
      } else {
        playerSessionIdRef.current = null
        setPlayerStatus('paused')
      }
    },
    [clearNextTimer, scrollSentenceIntoView, stopPlayback]
  )

  const togglePlayPause = useCallback(() => {
    if (playerStatus === 'playing') {
      clearNextTimer()
      playerSessionIdRef.current = null
      stopSpeaking()
      setPlayerStatus('paused')
      return
    }
    if (playerStatus === 'paused' && playerSentenceId && activePlaylistMap.has(playerSentenceId)) {
      playSentenceById(playerSentenceId)
      return
    }
    const startId = getChapterAwareStartId()
    if (startId) {
      playSentenceById(startId, { scope: 'all', resetLoop: true })
    }
  }, [
    playerStatus,
    playerSentenceId,
    activePlaylistMap,
    getChapterAwareStartId,
    clearNextTimer,
    playSentenceById,
  ])

  const handleTopContinuousToggle = useCallback(() => {
    if (playerScope === 'all' && playerStatus === 'playing') {
      togglePlayPause()
      return
    }
    if (
      playerScope === 'all' &&
      playerStatus === 'paused' &&
      playerSentenceId &&
      visiblePlaylistMap.has(playerSentenceId)
    ) {
      playSentenceById(playerSentenceId, { scope: 'all' })
      return
    }
    const startId =
      (playerScope === 'para' || playerScope === 'plan') &&
      playerSentenceId &&
      visiblePlaylistMap.has(playerSentenceId)
        ? playerSentenceId
        : getChapterAwareStartId()
    if (startId) {
      playSentenceById(startId, { scope: 'all', resetLoop: true })
    }
  }, [
    playerScope,
    playerStatus,
    playerSentenceId,
    visiblePlaylistMap,
    togglePlayPause,
    playSentenceById,
    getChapterAwareStartId,
  ])

  const handleChangeRate = useCallback(
    (nextRate: SpeechRate) => {
      saveSpeechRate(nextRate)
      setSpeechRate(nextRate)
      playerConfigRef.current.speechRate = nextRate
      if (playerStatus === 'playing' && playerSentenceId) {
        playSentenceById(playerSentenceId, { rate: nextRate })
      }
    },
    [playerStatus, playerSentenceId, playSentenceById]
  )

  const handleChangeAccent = useCallback(
    (nextAccent: SpeechAccent) => {
      saveSpeechAccent(nextAccent)
      setSpeechAccent(nextAccent)
      playerConfigRef.current.speechAccent = nextAccent
      if (playerStatus === 'playing' && playerSentenceId) {
        playSentenceById(playerSentenceId, { accent: nextAccent })
      }
    },
    [playerStatus, playerSentenceId, playSentenceById]
  )

  const handlePrevSentence = useCallback(() => {
    if (!playerSentenceId) return
    const prevId = getPrevPlaybackSentenceId(activePlaylistIds, playerSentenceId)
    if (!prevId) return
    if (playerStatus === 'playing') {
      playSentenceById(prevId)
    } else {
      const target = activePlaylistMap.get(prevId)
      setPlayerSentenceId(prevId)
      if (target) scrollSentenceIntoView(target.id, target.paraId)
    }
  }, [
    playerSentenceId,
    activePlaylistIds,
    activePlaylistMap,
    playerStatus,
    playSentenceById,
    scrollSentenceIntoView,
  ])

  const handleNextSentence = useCallback(() => {
    if (!playerSentenceId) return
    const nextId = getNextPlaybackSentenceId(activePlaylistIds, playerSentenceId, false)
    if (!nextId) return
    if (playerStatus === 'playing') {
      playSentenceById(nextId)
    } else {
      const target = activePlaylistMap.get(nextId)
      setPlayerSentenceId(nextId)
      if (target) scrollSentenceIntoView(target.id, target.paraId)
    }
  }, [
    playerSentenceId,
    activePlaylistIds,
    activePlaylistMap,
    playerStatus,
    playSentenceById,
    scrollSentenceIntoView,
  ])

  const handleToggleBlindListen = useCallback(() => {
    setBlindListen((prev) => {
      const next = !prev
      setBlindRevealedIds(new Set())
      if (next) {
        setClozeActive(false)
        setSelection(null)
        setHoveredWord(null)
      }
      return next
    })
  }, [])

  const handleToggleBlindReveal = useCallback(
    (sentenceId: string) => {
      const willHide = blindRevealedIds.has(sentenceId)
      setBlindRevealedIds((prev) => {
        const next = new Set(prev)
        if (next.has(sentenceId)) next.delete(sentenceId)
        else next.add(sentenceId)
        return next
      })
      if (willHide) {
        setHoveredWord((prev) => (prev?.sentenceId === sentenceId ? null : prev))
        setSelection((cur) => (cur?.sentenceId === sentenceId ? null : cur))
      }
    },
    [blindRevealedIds]
  )

  const handleBlindSlowPlay = useCallback(() => {
    if (playerStatus === 'playing') {
      togglePlayPause()
      return
    }
    saveSpeechRate(0.75)
    setSpeechRate(0.75)
    playerConfigRef.current.speechRate = 0.75
    if (playerStatus === 'paused' && playerSentenceId && activePlaylistMap.has(playerSentenceId)) {
      playSentenceById(playerSentenceId, { rate: 0.75 })
      return
    }
    if (matchingPlanFocus && matchingPlanFocus.sentenceIds.length > 0) {
      const firstId = matchingPlanFocus.sentenceIds.find((id) => visiblePlaylistMap.has(id))
      if (firstId) {
        playSentenceById(firstId, {
          scope: 'plan',
          scopeSentenceIds: matchingPlanFocus.sentenceIds,
          rate: 0.75,
          resetLoop: true,
        })
        return
      }
    }
    const startId = getChapterAwareStartId()
    if (startId) {
      playSentenceById(startId, { scope: 'all', rate: 0.75, resetLoop: true })
    }
  }, [
    playerStatus,
    playerSentenceId,
    activePlaylistMap,
    togglePlayPause,
    matchingPlanFocus,
    visiblePlaylistMap,
    playSentenceById,
    getChapterAwareStartId,
  ])

  const blindTotalCount = visibleEssaySentences.length
  const blindRevealedCount = useMemo(() => {
    if (!blindListen || blindRevealedIds.size === 0) return 0
    let count = 0
    for (const s of visibleEssaySentences) {
      if (blindRevealedIds.has(s.id)) count += 1
    }
    return count
  }, [blindListen, blindRevealedIds, visibleEssaySentences])

  useEffect(() => {
    return () => {
      clearNextTimer()
    }
  }, [clearNextTimer])

  useEffect(() => {
    if (!isVisible || !essay) {
      clearNextTimer()
      playerSessionIdRef.current = null
      setPlayerStatus('idle')
      setPlayerSentenceId(null)
      setPlayerScope('all')
      setPlayerScopeParaId(null)
      setPlayerScopeSentenceIds(null)
      setPlayerError(null)
    }
  }, [isVisible, essay, clearNextTimer])

  // Handle jump from Study Plan -> Essay once per focusId so later progress edits don't re-scroll
  useEffect(() => {
    if (!matchingPlanFocus) {
      handledPlanFocusIdRef.current = null
      return
    }
    if (!isVisible || !essay || matchingPlanFocus.sentenceIds.length === 0) {
      return
    }
    const focusKey = matchingPlanFocus.focusId ?? 0
    if (handledPlanFocusIdRef.current === focusKey) {
      return
    }
    const targetIds = matchingPlanFocus.sentenceIds
    const hasHiddenPlanSentence =
      onlyNewSentences && targetIds.some((id) => !effectiveNewSentenceIdSet.has(id))
    if (hasHiddenPlanSentence) {
      setOnlyNewSentences(false)
      return
    }
    const firstId = targetIds.find((id) => visiblePlaylistMap.has(id))
    if (!firstId) return
    const firstItem = visiblePlaylistMap.get(firstId)
    if (!firstItem) return

    handledPlanFocusIdRef.current = focusKey
    setInitialized(true)

    if (matchingPlanFocus.blindMode === true) {
      setClozeActive(false)
      setBlindListen(true)
      setBlindRevealedIds(new Set())
      setSelection(null)
      setHoveredWord(null)
    } else if (matchingPlanFocus.blindMode === false) {
      setBlindListen(false)
      setBlindRevealedIds(new Set())
    }

    if (matchingPlanFocus.clozeMode === true) {
      activateCloze(
        matchingPlanFocus.clozeWordKeys && matchingPlanFocus.clozeWordKeys.length > 0
          ? 'plan'
          : undefined
      )
    } else if (matchingPlanFocus.clozeMode === false) {
      setClozeActive(false)
    }

    if (matchingPlanFocus.autoPlay) {
      if (matchingPlanFocus.rate) {
        saveSpeechRate(matchingPlanFocus.rate)
        setSpeechRate(matchingPlanFocus.rate)
        playerConfigRef.current.speechRate = matchingPlanFocus.rate
      }
      playSentenceById(firstId, {
        scope: 'plan',
        scopeSentenceIds: targetIds,
        rate: matchingPlanFocus.rate,
        resetLoop: true,
      })
      onConsumePlanAutoPlay?.()
    } else {
      scrollSentenceIntoView(firstId, firstItem.paraId, true)
    }
  }, [
    isVisible,
    essay,
    matchingPlanFocus,
    onlyNewSentences,
    effectiveNewSentenceIdSet,
    visiblePlaylistMap,
    activateCloze,
    playSentenceById,
    scrollSentenceIntoView,
    onConsumePlanAutoPlay,
  ])

  // If user plays a single-word pill or an external modal calls stopSpeaking(), pause cleanly
  useEffect(() => {
    if (playerStatus !== 'playing') return
    const expectedSession = playerSessionIdRef.current
    const isExternalSession =
      expectedSession === null || speechSessionId !== expectedSession
    const isExternalSpeech = Boolean(
      activeSpeechKey && !activeSpeechKey.startsWith('essay-player:')
    )
    if (isExternalSession || isExternalSpeech) {
      clearNextTimer()
      playerSessionIdRef.current = null
      setPlayerStatus('paused')
    }
  }, [activeSpeechKey, speechSessionId, playerStatus, clearNextTimer])

  // Stop cleanly if the currently active sentence is filtered out (e.g. toggling 生词句)
  useEffect(() => {
    if (playerSentenceId && !activePlaylistMap.has(playerSentenceId)) {
      stopPlayback()
    }
  }, [playerSentenceId, activePlaylistMap, stopPlayback])

  const currentPlaylistIndex = playerSentenceId ? activePlaylistIds.indexOf(playerSentenceId) : -1
  const activePlaylistItem =
    currentPlaylistIndex >= 0 ? activePlaylist[currentPlaylistIndex] : null

  // Keyboard shortcuts in Essay tab: `/` or Ctrl/Cmd+K focuses search, Space pauses/resumes active player, ← / → step word-by-word, Esc clears selection
  useEffect(() => {
    if (!isVisible || !essay) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return
      const activeEl = document.activeElement
      const isTyping =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        (activeEl as HTMLElement | null)?.isContentEditable

      if (
        (e.key === '/' && !isTyping && !e.ctrlKey && !e.metaKey && !e.altKey) ||
        ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k')
      ) {
        e.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
        return
      }

      if (isTyping) return

      if (
        e.key === ' ' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        playerStatus !== 'idle' &&
        !(activeEl instanceof HTMLSelectElement)
      ) {
        e.preventDefault()
        if (!e.repeat) togglePlayPause()
        return
      }

      if (e.key === 'Escape') {
        setSelection(null)
        return
      }

      if (
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        const currentSentence = selection
          ? sentenceMap.get(selection.sentenceId)
          : essay.paragraphs[0]?.sentences[0]
        if (!currentSentence) return
        if (blindListen && !blindRevealedIds.has(currentSentence.id)) return

        const selectableWords = (renderedTokensBySentence.get(currentSentence.id) ?? []).filter(
          (seg) =>
            seg.isWord &&
            seg.lookupKey &&
            !(clozeActive && unsolvedClozeState.blankKeys.has(`${currentSentence.id}:${seg.wordIndex}`))
        )
        if (selectableWords.length === 0) return

        e.preventDefault()

        let currentIdx = -1
        if (selection && selection.sentenceId === currentSentence.id) {
          if (typeof selection.wordIndex === 'number') {
            currentIdx = selectableWords.findIndex((seg) => seg.wordIndex === selection.wordIndex)
          }
          if (currentIdx === -1) {
            currentIdx = selectableWords.findIndex(
              (seg) => seg.lookupKey === selection.word.toLowerCase()
            )
          }
        }

        const delta = e.key === 'ArrowRight' ? 1 : -1
        const nextIdx =
          currentIdx === -1
            ? delta > 0
              ? 0
              : selectableWords.length - 1
            : (currentIdx + delta + selectableWords.length) % selectableWords.length

        const nextSeg = selectableWords[nextIdx]
        setSelection({
          word: nextSeg.lookupKey as string,
          sentenceId: currentSentence.id,
          wordIndex: nextSeg.wordIndex,
        })
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    isVisible,
    essay,
    selection,
    sentenceMap,
    renderedTokensBySentence,
    playerStatus,
    togglePlayPause,
    clozeActive,
    unsolvedClozeState.blankKeys,
    blindListen,
    blindRevealedIds,
  ])

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      {/* Top Header */}
      <header className="shrink-0 z-30 px-3 md:px-5 pt-3 md:pt-4 pb-2">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2 lg:flex-nowrap lg:gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <ModuleSwitcher activeModule={activeModule} theme={theme} onChange={onChangeModule} />
            <DeckPicker
              activeDeckId={activeDeckId}
              theme={theme}
              progressMap={progressMap}
              onChangeDeck={onChangeDeck}
            />
          </div>

          {activeDeck.essayUrl && (
            <div className="relative order-3 lg:order-2 basis-full lg:basis-auto w-full lg:flex-1 lg:min-w-[200px] lg:max-w-[440px] lg:mx-auto">
              <div
                className={`h-[38px] flex items-center gap-2 px-3 rounded-xl border backdrop-blur-md transition ${tCfg.panelClass}`}
              >
                <Search className={`w-4 h-4 shrink-0 ${tCfg.mutedTextClass}`} />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={essayQuery}
                  onFocus={() => {
                    if (searchBlurTimerRef.current !== null) {
                      window.clearTimeout(searchBlurTimerRef.current)
                      searchBlurTimerRef.current = null
                    }
                    setSearchFocused(true)
                  }}
                  onBlur={() => {
                    searchBlurTimerRef.current = window.setTimeout(() => setSearchFocused(false), 150)
                  }}
                  onChange={(e) => setEssayQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' && totalSearchSelectable > 0) {
                      e.preventDefault()
                      setSearchActiveIdx((i) => (i + 1) % totalSearchSelectable)
                    } else if (e.key === 'ArrowUp' && totalSearchSelectable > 0) {
                      e.preventDefault()
                      setSearchActiveIdx(
                        (i) => (i - 1 + totalSearchSelectable) % totalSearchSelectable
                      )
                    } else if (e.key === 'Enter' && totalSearchSelectable > 0) {
                      e.preventDefault()
                      const idx =
                        searchActiveIdx >= 0 && searchActiveIdx < totalSearchSelectable
                          ? searchActiveIdx
                          : 0
                      if (idx < searchResults.length) {
                        handlePickEssaySearch(searchResults[idx])
                      } else {
                        handlePickGlobalEssaySearch(globalMatches[idx - searchResults.length])
                      }
                    } else if (e.key === 'Escape') {
                      setEssayQuery('')
                      setSearchFocused(false)
                      searchInputRef.current?.blur()
                    }
                  }}
                  placeholder="在短文中搜词跳转..."
                  className="w-full bg-transparent text-sm outline-none placeholder:opacity-55"
                />
                {essayQuery ? (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setEssayQuery('')
                      searchInputRef.current?.focus()
                    }}
                    className={`p-0.5 rounded-md transition cursor-pointer ${tCfg.mutedTextClass}`}
                    aria-label="清空短文搜索"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <kbd
                    className={`hidden md:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono border opacity-65 shrink-0 ${tCfg.borderClass} ${tCfg.mutedTextClass}`}
                    title="未输入时按 / 或 Ctrl+K 快速聚焦搜索"
                  >
                    Ctrl K
                  </kbd>
                )}
              </div>

              {searchFocused && normalizedEssayQuery.length > 0 && (
                <div
                  className={`absolute left-0 right-0 mt-1.5 rounded-xl border backdrop-blur-xl overflow-hidden max-h-80 overflow-y-auto thin-scrollbar z-50 ${tCfg.panelSolidClass}`}
                >
                  {searchResults.map((item, idx) => {
                    const isActive = idx === searchActiveIdx
                    return (
                      <button
                        key={`${item.word}-${item.sentenceId}`}
                        ref={(el) => {
                          searchItemRefs.current[idx] = el
                        }}
                        type="button"
                        onMouseEnter={() => setSearchActiveIdx(idx)}
                        onMouseDown={(e) => {
                          e.preventDefault()
                          handlePickEssaySearch(item)
                        }}
                        className={`w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                          isActive ? tCfg.accentSoftClass : tCfg.hoverBgClass
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm">{item.word}</span>
                            {item.pos && (
                              <span className={`text-[11px] font-mono ${tCfg.mutedTextClass}`}>
                                {formatPosAbbr(item.pos)}
                              </span>
                            )}
                          </div>
                          {item.meaning && (
                            <div className={`text-xs truncate ${tCfg.mutedTextClass}`}>
                              {item.meaning}
                            </div>
                          )}
                        </div>
                        <span className={`shrink-0 text-[10px] font-mono ${tCfg.mutedTextClass}`}>
                          定位
                        </span>
                      </button>
                    )
                  })}

                  <GlobalSearchResults
                    query={normalizedEssayQuery}
                    activeDeckId={activeDeckId}
                    localCount={searchResults.length}
                    theme={theme}
                    loading={globalLoading}
                    error={globalError}
                    matches={globalMatches}
                    activeIdx={searchActiveIdx}
                    onHoverItem={setSearchActiveIdx}
                    onSelectMatch={handlePickGlobalEssaySearch}
                    registerItemRef={(idx, el) => {
                      searchItemRefs.current[idx] = el
                    }}
                  />
                </div>
              )}
            </div>
          )}

          <div
            className={`h-[38px] flex items-center gap-0.5 sm:gap-1 p-1 rounded-xl border backdrop-blur-md shrink-0 order-2 lg:order-3 whitespace-nowrap ${tCfg.panelClass}`}
          >
            <button
              type="button"
              onClick={handleToggleTranslation}
              className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                showTranslation ? tCfg.accentSoftClass : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
              }`}
              title="点击显示或隐藏译文"
            >
              {showTranslation ? <Eye className="w-3.5 h-3.5 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
              <span className="hidden lg:inline">译文</span>
            </button>

            <button
              type="button"
              onClick={() => setHighlightVocab((v) => !v)}
              className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
                highlightVocab ? tCfg.accentSoftClass : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
              }`}
              title="切换词性下划线标注"
            >
              <Highlighter className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">词汇标注</span>
            </button>

            <button
              type="button"
              disabled={!essay}
              onClick={() => {
                if (clozeActive) setClozeActive(false)
                else activateCloze()
              }}
              aria-pressed={clozeActive}
              className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                clozeActive ? tCfg.accentSoftClass : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
              }`}
              title={clozeActive ? '退出挖空填空模式' : '开启行内挖空填空自测（Cloze）'}
            >
              <PenLine className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">挖空</span>
            </button>

            <button
              type="button"
              disabled={!essay}
              onClick={handleToggleBlindListen}
              aria-pressed={blindListen}
              className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                blindListen ? tCfg.accentSoftClass : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
              }`}
              title={blindListen ? '退出盲听练习模式' : '开启盲听磨耳模式（模糊英文与中文，点击单句核对）'}
            >
              <Ear className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">盲听</span>
            </button>

            <ToolbarUserControls
              theme={theme}
              onChangeTheme={onChangeTheme}
              userToolbar={userToolbar}
            />
          </div>
        </div>
      </header>

      {/* Instant lightweight word hover popover (desktop fine pointer) */}
      {hoveredWord && (() => {
        const winW = typeof window !== 'undefined' ? window.innerWidth : 1280
        const centerX = hoveredWord.rect.left + hoveredWord.rect.width / 2
        const clampedLeft = Math.max(136, Math.min(winW - 136, centerX))
        const placeBelow = hoveredWord.rect.top < 215
        return (
          <div
            role="tooltip"
            className={`pointer-events-none fixed z-50 min-w-[160px] max-w-[290px] px-3 py-2.5 rounded-xl border backdrop-blur-xl shadow-lg ${tCfg.panelSolidClass}`}
            style={{
              left: `${clampedLeft}px`,
              top: placeBelow ? `${hoveredWord.rect.bottom + 8}px` : `${hoveredWord.rect.top - 8}px`,
              transform: placeBelow ? 'translate(-50%, 0)' : 'translate(-50%, -100%)',
            }}
          >
            <div className="text-sm font-bold leading-tight">{hoveredWord.word}</div>
            {hoveredWord.phonetic && (
              <div className={`mt-1.5 text-[11px] font-mono leading-tight ${tCfg.mutedTextClass}`}>
                {hoveredWord.phonetic}
              </div>
            )}
            {hoveredWord.meaningRows.length > 0 && (
              <div className="mt-2 space-y-1">
                {hoveredWord.meaningRows.map((row, rIdx) =>
                  row.pos ? (
                    <div
                      key={`${row.pos}-${rIdx}`}
                      className="grid grid-cols-[46px_minmax(0,1fr)] items-baseline gap-1.5 text-xs leading-snug"
                    >
                      <span
                        className="font-mono font-semibold text-[11px] px-1.5 py-0.5 rounded text-center leading-tight"
                        style={{
                          backgroundColor: `${hoveredWord.accentColor}20`,
                          color: hoveredWord.accentColor,
                        }}
                      >
                        {row.pos}
                      </span>
                      <span className="font-medium break-words">{row.def}</span>
                    </div>
                  ) : (
                    <p key={rIdx} className="text-xs font-medium leading-snug">
                      {row.def}
                    </p>
                  )
                )}
              </div>
            )}
          </div>
        )
      })()}

      {/* Main Content Split: Left Essay Reader + Right Deep Word Panel */}
      <div className="flex-1 min-h-0 px-3 md:px-5 pb-4 pt-1">
        {!activeDeck.essayUrl ? (
          <div className="mx-auto max-w-7xl h-full flex items-center justify-center">
            <div
              className={`max-w-md w-full rounded-2xl border backdrop-blur-xl p-6 sm:p-8 text-center ${tCfg.panelSolidClass}`}
            >
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-4 ${tCfg.accentSoftClass}`}
              >
                <BookOpenText className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-bold tracking-tight">
                {activeDeck.shortSeries} · {formatDeckFraction(activeDeck)} 语境短文筹备中
              </h2>
              <p className={`mt-2 text-xs sm:text-sm leading-relaxed ${tCfg.mutedTextClass}`}>
                当前 {activeDeck.wordCount} 词（{activeDeck.groupCount} 大主题分组）词汇图谱已完整上线，支持美/英双音标与分项释义。你可以先浏览本组图谱，或切回默认精读词库阅读完整短文。
              </p>
              <div className="mt-5 flex items-center justify-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => onChangeModule('graph')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer hover:opacity-90 ${tCfg.accentBtnClass}`}
                >
                  <Network className="w-3.5 h-3.5" />
                  查看 {formatDeckFraction(activeDeck)} 词汇图谱
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDeck(DEFAULT_DECK_ID)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                >
                  切回推荐精读短文
                </button>
              </div>
            </div>
          </div>
        ) : loading ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-3">
            <div
              className="w-8 h-8 rounded-full border-2 animate-spin"
              style={{ borderColor: tCfg.swatch, borderTopColor: 'transparent' }}
            />
            <p className={`text-sm ${tCfg.mutedTextClass}`}>
              正在加载 {activeDeck.wordCount} 词语境短文...
            </p>
          </div>
        ) : error || !essay ? (
          <div className="w-full h-full flex items-center justify-center text-rose-400 text-sm">
            {error ?? '未找到短文数据'}
          </div>
        ) : (
          <div className="mx-auto max-w-7xl h-full min-h-0 grid grid-cols-1 grid-rows-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_450px] gap-4">
            {/* Left: Clean Chapter Selector Bar + Scrollable Essay Reader + Fixed Bottom-Left POS Legend */}
            <section
              className={`min-h-0 flex flex-col overflow-hidden rounded-2xl border backdrop-blur-xl ${tCfg.panelClass}`}
            >
              {essay.paragraphs.length > 0 && (() => {
                const totalCh = essay.paragraphs.length
                const currentIdx = Math.max(
                  0,
                  essay.paragraphs.findIndex((p) => p.id === activeParaId)
                )
                const currentPara = essay.paragraphs[currentIdx] ?? essay.paragraphs[0]
                const isAllPlaying = playerScope === 'all' && playerStatus === 'playing'
                const isAllPaused = playerScope === 'all' && playerStatus === 'paused'
                return (
                  <div
                    ref={chapterMenuRef}
                    className={`relative shrink-0 px-4 sm:px-6 md:px-7 py-2 border-b flex items-center justify-between gap-2 z-20 ${tCfg.borderClass}`}
                  >
                    {totalCh > 1 ? (
                      <button
                        type="button"
                        onClick={() => setChapterMenuOpen((o) => !o)}
                        className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer min-w-0 ${
                          chapterMenuOpen ? tCfg.accentSoftClass : `${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.hoverBgClass}`
                        }`}
                        aria-expanded={chapterMenuOpen}
                        aria-haspopup="menu"
                        title="点击展开全部章节目录"
                      >
                        <List className="w-3.5 h-3.5 shrink-0" style={{ color: tCfg.swatch }} />
                        <span className="font-mono text-[11px] opacity-75 shrink-0">
                          {currentIdx + 1}/{totalCh}
                        </span>
                        <span className="truncate">
                          {currentPara.titleZh.replace(/^[一二三四五六七八九十百]+、/, '')}
                        </span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${tCfg.mutedTextClass} ${
                            chapterMenuOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-2 px-1 text-xs font-semibold min-w-0 truncate">
                        <List className="w-3.5 h-3.5 shrink-0" style={{ color: tCfg.swatch }} />
                        <span className="truncate">
                          {currentPara.titleZh.replace(/^[一二三四五六七八九十百]+、/, '')}
                        </span>
                      </span>
                    )}

                    <div className="flex items-center gap-1 shrink-0">
                      <span className={`hidden lg:inline text-[11px] font-mono mr-1 ${tCfg.mutedTextClass}`}>
                        {activeDeck.wordCount} 词 · {activeDeck.groupCount} 组 · {essay.meta.totalSentences} 句
                      </span>

                      <button
                        type="button"
                        disabled={visiblePlaylist.length === 0}
                        onClick={handleTopContinuousToggle}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                          isAllPlaying || isAllPaused
                            ? `${tCfg.accentSoftClass} border-transparent font-semibold`
                            : `${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                        }`}
                        aria-pressed={isAllPlaying}
                        title={
                          isAllPlaying
                            ? '暂停全篇连续朗读 (Space)'
                            : isAllPaused
                              ? '继续全篇连续朗读 (Space)'
                              : '从当前句或本章开始全篇连续朗读'
                        }
                      >
                        {isAllPlaying ? (
                          <Pause className="w-3 h-3 shrink-0" />
                        ) : isAllPaused ? (
                          <Play className="w-3 h-3 shrink-0" />
                        ) : (
                          <Headphones className="w-3 h-3 shrink-0" />
                        )}
                        <span className="hidden sm:inline">
                          {isAllPlaying ? '暂停' : isAllPaused ? '继续' : '连播'}
                        </span>
                      </button>

                      {(essayNewState.sentencesWithNew.size > 0 ||
                        (onlyNewSentences && effectiveNewSentenceIdSet.size > 0)) && (
                        <>
                          <button
                            type="button"
                            onClick={() => setOnlyNewSentences((v) => !v)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                              onlyNewSentences
                                ? 'font-semibold'
                                : `${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                            }`}
                            style={
                              onlyNewSentences
                                ? {
                                    backgroundColor: tCfg.isDark
                                      ? 'rgba(245, 158, 11, 0.2)'
                                      : 'rgba(217, 119, 6, 0.13)',
                                    borderColor: tCfg.isDark
                                      ? 'rgba(251, 191, 36, 0.55)'
                                      : 'rgba(217, 119, 6, 0.45)',
                                    color: tCfg.isDark ? '#FBBF24' : '#B45309',
                                  }
                                : undefined
                            }
                            aria-pressed={onlyNewSentences}
                            title="只显示包含本词库生词的句子"
                          >
                            <Bookmark className={`w-3 h-3 ${onlyNewSentences ? 'fill-current' : ''}`} />
                            <span>
                              生词句{' '}
                              {onlyNewSentences
                                ? effectiveNewSentenceIdSet.size
                                : essayNewState.sentencesWithNew.size}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={handleJumpNextNewWord}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
                            title="顺序定位到短文中的下一个生词"
                          >
                            <CornerDownRight className="w-3 h-3" />
                            <span className="hidden sm:inline">下个生词</span>
                          </button>
                        </>
                      )}

                      {totalCh > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={currentIdx <= 0}
                            onClick={() => {
                              if (currentIdx > 0) {
                                scrollToParagraph(essay.paragraphs[currentIdx - 1].id)
                              }
                            }}
                            className={`p-1 rounded-lg border transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                            title="上一章"
                            aria-label="上一章"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={currentIdx >= totalCh - 1}
                            onClick={() => {
                              if (currentIdx < totalCh - 1) {
                                scrollToParagraph(essay.paragraphs[currentIdx + 1].id)
                              }
                            }}
                            className={`p-1 rounded-lg border transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                            title="下一章"
                            aria-label="下一章"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>

                    {chapterMenuOpen && (
                      <div
                        className={`absolute left-4 right-4 sm:left-6 sm:right-auto sm:w-[540px] max-w-[calc(100%-2rem)] top-full mt-1.5 p-2 rounded-2xl border backdrop-blur-xl shadow-lg z-30 grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-80 overflow-y-auto thin-scrollbar ${tCfg.panelSolidClass}`}
                      >
                        {essay.paragraphs.map((para, idx) => {
                          const isCurrent = idx === currentIdx
                          return (
                            <button
                              key={para.id}
                              type="button"
                              onClick={() => scrollToParagraph(para.id)}
                              className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-left text-xs transition cursor-pointer ${
                                isCurrent ? `${tCfg.accentSoftClass} font-semibold` : tCfg.hoverBgClass
                              }`}
                            >
                              <span
                                className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md shrink-0 ${
                                  isCurrent ? 'bg-current/12 font-bold' : tCfg.subtleBgClass
                                }`}
                              >
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <span className="truncate">
                                {para.titleZh.replace(/^[一二三四五六七八九十百]+、/, '')}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })()}

              {matchingPlanFocus && matchingPlanFocus.sentenceIds.length > 0 && (() => {
                const isPlanPlaying = playerScope === 'plan' && playerStatus === 'playing'
                const isPlanPaused = playerScope === 'plan' && playerStatus === 'paused'
                const playLabel = isPlanPlaying
                  ? '暂停今日连播'
                  : isPlanPaused
                    ? '继续今日连播'
                    : `仅播今日句 (${speechRate === 1 ? '1.0x' : `${speechRate}x`})`
                return (
                  <div
                    className={`shrink-0 px-4 sm:px-6 md:px-7 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${tCfg.accentSoftClass} ${tCfg.borderClass}`}
                  >
                    <span className="font-semibold">
                      学习计划 Day {matchingPlanFocus.dayIndex} · 今日精读{' '}
                      {matchingPlanFocus.sentenceIds.length} 句
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          if (isPlanPlaying || isPlanPaused) {
                            togglePlayPause()
                          } else {
                            const firstId = matchingPlanFocus.sentenceIds.find((id) =>
                              visiblePlaylistMap.has(id)
                            )
                            if (firstId) {
                              playSentenceById(firstId, {
                                scope: 'plan',
                                scopeSentenceIds: matchingPlanFocus.sentenceIds,
                                rate: speechRate,
                                resetLoop: true,
                              })
                            }
                          }
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer hover:opacity-90 ${tCfg.accentBtnClass}`}
                      >
                        {isPlanPlaying ? (
                          <Pause className="w-3 h-3" />
                        ) : (
                          <Play className="w-3 h-3" />
                        )}
                        <span>{playLabel}</span>
                      </button>
                      {onBackToPlan && (
                        <button
                          type="button"
                          onClick={onBackToPlan}
                          className={`px-2.5 py-1 rounded-lg border font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                        >
                          返回学习计划
                        </button>
                      )}
                      {planClozeWordKeySet && planClozeWordKeySet.size > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (clozeActive && clozeSource === 'plan') {
                              setClozeActive(false)
                            } else {
                              activateCloze('plan')
                            }
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-medium transition cursor-pointer ${
                            clozeActive && clozeSource === 'plan'
                              ? `${tCfg.accentBtnClass} border-transparent`
                              : `${tCfg.borderClass} ${tCfg.hoverBgClass}`
                          }`}
                        >
                          <PenLine className="w-3 h-3" />
                          <span>{clozeActive && clozeSource === 'plan' ? '退出挖空' : '今日词挖空'}</span>
                        </button>
                      )}
                      {onClearPlanFocus && (
                        <button
                          type="button"
                          onClick={onClearPlanFocus}
                          className={`p-1 rounded-lg border transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                          title="退出今日精读高亮"
                          aria-label="退出今日精读高亮"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })()}

              {clozeActive && (
                <div
                  role="region"
                  aria-label="短文挖空填空控制栏"
                  className={`shrink-0 px-4 sm:px-6 md:px-7 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${tCfg.subtleBgClass} ${tCfg.borderClass}`}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <div
                      className={`inline-flex items-center p-0.5 rounded-lg border ${tCfg.borderClass}`}
                    >
                      {planClozeWordKeySet && planClozeWordKeySet.size > 0 && (
                        <button
                          type="button"
                          onClick={() => handleSwitchClozeSource('plan')}
                          className={`px-2 py-0.5 rounded-md font-medium transition cursor-pointer ${
                            clozeSource === 'plan'
                              ? tCfg.accentSoftClass
                              : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                          }`}
                        >
                          今日词
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={
                          clozeSource !== 'new' && essayNewState.sentencesWithNew.size === 0
                        }
                        onClick={() => handleSwitchClozeSource('new')}
                        className={`px-2 py-0.5 rounded-md font-medium transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                          clozeSource === 'new'
                            ? tCfg.accentSoftClass
                            : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                        }`}
                      >
                        生词
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwitchClozeSource('core')}
                        className={`px-2 py-0.5 rounded-md font-medium transition cursor-pointer ${
                          clozeSource === 'core'
                            ? tCfg.accentSoftClass
                            : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                        }`}
                      >
                        核心词
                      </button>
                    </div>

                    {clozeStats.total > 0 ? (
                      clozeStats.done === clozeStats.total ? (
                        <>
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold font-mono tabular-nums"
                            style={{
                              backgroundColor: tCfg.isDark
                                ? 'rgba(34, 197, 94, 0.18)'
                                : 'rgba(22, 163, 74, 0.12)',
                              color: tCfg.isDark ? '#4ADE80' : '#15803D',
                            }}
                          >
                            <Check className="w-3 h-3 shrink-0" />
                            <span>
                              全部完成 · 正确率{' '}
                              {Math.round((clozeStats.correct / clozeStats.total) * 100)}%
                            </span>
                          </span>
                          {clozeStats.revealed > 0 && (
                            <button
                              type="button"
                              onClick={handleRetryRevealedCloze}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>重练看答案词 ({clozeStats.revealed})</span>
                            </button>
                          )}
                          {clozeSource === 'plan' && onBackToPlan && (
                            <button
                              type="button"
                              onClick={onBackToPlan}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold transition cursor-pointer hover:opacity-90 ${tCfg.accentBtnClass}`}
                            >
                              <span>返回计划打卡</span>
                            </button>
                          )}
                        </>
                      ) : (
                        <span className={`font-mono text-[11px] tabular-nums ${tCfg.mutedTextClass}`}>
                          已完成 <strong className={tCfg.pageTextClass}>{clozeStats.done}</strong> /{' '}
                          {clozeStats.total}（答对 {clozeStats.correct} · 看答案 {clozeStats.revealed}）
                        </span>
                      )
                    ) : (
                      <span className={`text-[11px] ${tCfg.mutedTextClass}`}>
                        当前来源暂无挖空词，
                        <button
                          type="button"
                          onClick={() => handleSwitchClozeSource('core')}
                          className="underline font-semibold cursor-pointer"
                          style={{ color: tCfg.swatch }}
                        >
                          切到核心词练习
                        </button>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <label
                      className={`inline-flex items-center gap-1 text-[11px] cursor-pointer select-none mr-1 ${tCfg.mutedTextClass}`}
                    >
                      <input
                        type="checkbox"
                        checked={clozeAutoMarkKnown}
                        onChange={(e) => setClozeAutoMarkKnown(e.target.checked)}
                        className="accent-current cursor-pointer"
                      />
                      <span>答对标已掌握</span>
                    </label>

                    <button
                      type="button"
                      aria-pressed={clozeShowAllHints}
                      onClick={() => setClozeShowAllHints((v) => !v)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                        clozeShowAllHints
                          ? `${tCfg.accentSoftClass} border-transparent font-semibold`
                          : `${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                      }`}
                    >
                      <HelpCircle className="w-3 h-3" />
                      <span>首字母提示</span>
                    </button>

                    {clozeSource === 'core' && (
                      <button
                        type="button"
                        onClick={() => {
                          setClozeCoreSeed((s) => s + 1)
                          setClozeAnswers({})
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
                      >
                        <Shuffle className="w-3 h-3" />
                        <span>换一批</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={!hasClozeInteraction}
                      onClick={handleResetCloze}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>重置</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setClozeActive(false)}
                      className={`p-1 rounded-lg border transition cursor-pointer ${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
                      title="退出挖空填空"
                      aria-label="退出挖空填空"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {blindListen && (
                <div
                  role="region"
                  aria-label="盲听练习控制栏"
                  className={`shrink-0 px-4 sm:px-6 md:px-7 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${tCfg.subtleBgClass} ${tCfg.borderClass}`}
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Ear className="w-3.5 h-3.5 shrink-0" style={{ color: tCfg.swatch }} />
                      <span>盲听练习</span>
                    </span>
                    <span className={`font-mono text-[11px] tabular-nums ${tCfg.mutedTextClass}`}>
                      · 已核对 <strong className={tCfg.pageTextClass}>{blindRevealedCount}</strong> /{' '}
                      {blindTotalCount} 句
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={handleBlindSlowPlay}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer hover:opacity-90 ${tCfg.accentBtnClass}`}
                    >
                      {playerStatus === 'playing' ? (
                        <Pause className="w-3 h-3" />
                      ) : playerStatus === 'paused' && playerSentenceId && activePlaylistMap.has(playerSentenceId) ? (
                        <Play className="w-3 h-3" />
                      ) : (
                        <Headphones className="w-3 h-3" />
                      )}
                      <span>
                        {playerStatus === 'playing'
                          ? '暂停'
                          : playerStatus === 'paused' && playerSentenceId && activePlaylistMap.has(playerSentenceId)
                            ? '继续 0.75x 磨耳'
                            : '0.75x 慢速磨耳'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={blindTotalCount === 0}
                      onClick={() => {
                        if (blindTotalCount > 0 && blindRevealedCount === blindTotalCount) {
                          setBlindRevealedIds(new Set())
                          setSelection(null)
                          setHoveredWord(null)
                        } else {
                          setBlindRevealedIds(new Set(visibleEssaySentences.map((s) => s.id)))
                        }
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
                    >
                      {blindTotalCount > 0 && blindRevealedCount === blindTotalCount ? (
                        <EyeOff className="w-3 h-3" />
                      ) : (
                        <Eye className="w-3 h-3" />
                      )}
                      <span>
                        {blindTotalCount > 0 && blindRevealedCount === blindTotalCount
                          ? '全部遮罩'
                          : '全部揭示'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleBlindListen}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
                    >
                      <X className="w-3 h-3" />
                      <span>退出盲听</span>
                    </button>
                  </div>
                </div>
              )}

              <div
                ref={readerScrollRef}
                className="flex-1 min-h-0 overflow-y-auto thin-scrollbar p-4 sm:p-6 md:p-7"
              >
                {/* Essay Title */}
                <div className={`pb-4 mb-5 border-b ${tCfg.borderClass}`}>
                  <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
                    {essay.meta.title}
                  </h1>
                  <div className="mt-1.5 flex items-center justify-between gap-2 flex-wrap">
                    <p className={`text-sm ${tCfg.mutedTextClass}`}>{essay.meta.titleZh}</p>
                    <span className={`inline-flex items-center gap-1.5 text-[11px] ${tCfg.mutedTextClass}`}>
                      <span>点击任意单词查看用法</span>
                      <span className="hidden md:inline-flex items-center gap-1 font-mono">
                        <span>·</span>
                        <kbd className={`px-1 rounded border text-[10px] ${tCfg.borderClass}`}>←</kbd>
                        <kbd className={`px-1 rounded border text-[10px] ${tCfg.borderClass}`}>→</kbd>
                        <span>逐词切换</span>
                      </span>
                    </span>
                  </div>
                </div>

              {/* Paragraphs */}
              <div className="space-y-6 pb-20 lg:pb-6">
                {essay.paragraphs.map((para) => {
                  const visibleSentences = onlyNewSentences
                    ? para.sentences.filter((s) => effectiveNewSentenceIdSet.has(s.id))
                    : para.sentences
                  if (visibleSentences.length === 0) return null
                  return (
                  <article key={para.id} id={`essay-para-${para.id}`} className="space-y-3 scroll-mt-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold tracking-tight flex items-center gap-2">
                        <span>{para.titleZh}</span>
                        <span className={`text-xs font-normal hidden sm:inline ${tCfg.mutedTextClass}`}>
                          {para.title}
                        </span>
                      </h2>
                      {(() => {
                        const isThisParaScope =
                          playerScope === 'para' &&
                          playerScopeParaId === para.id &&
                          playerStatus !== 'idle'
                        const isThisParaPlaying = isThisParaScope && playerStatus === 'playing'
                        const isThisParaPaused = isThisParaScope && playerStatus === 'paused'
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              if (isThisParaPlaying) {
                                togglePlayPause()
                              } else if (
                                isThisParaPaused &&
                                playerSentenceId &&
                                visibleSentences.some((s) => s.id === playerSentenceId)
                              ) {
                                playSentenceById(playerSentenceId, {
                                  scope: 'para',
                                  scopeParaId: para.id,
                                })
                              } else if (visibleSentences[0]) {
                                playSentenceById(visibleSentences[0].id, {
                                  scope: 'para',
                                  scopeParaId: para.id,
                                  resetLoop: true,
                                })
                              }
                            }}
                            className={`inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg transition cursor-pointer ${
                              isThisParaScope
                                ? tCfg.accentSoftClass
                                : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                            }`}
                            title={
                              isThisParaPlaying
                                ? '暂停本段朗读 (Space)'
                                : isThisParaPaused
                                  ? '从暂停句继续本段朗读 (Space)'
                                  : '仅朗读本段（读完自动停止）'
                            }
                          >
                            {isThisParaPlaying ? (
                              <Pause className="w-3.5 h-3.5" />
                            ) : isThisParaPaused ? (
                              <Play className="w-3.5 h-3.5" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {isThisParaPlaying ? '暂停' : isThisParaPaused ? '继续' : '朗读本段'}
                            </span>
                          </button>
                        )
                      })()}
                    </div>

                    <div className="space-y-3">
                      {visibleSentences.map((sentence) => {
                        const tokens = renderedTokensBySentence.get(sentence.id) ?? []
                        const isPlayerCurrent = playerSentenceId === sentence.id
                        const isPlayerPlayingThis = isPlayerCurrent && playerStatus === 'playing'
                        const isPlanSentence = Boolean(planFocusSentenceIdSet?.has(sentence.id))
                        const isBlindHidden = blindListen && !blindRevealedIds.has(sentence.id)

                        return (
                          <div
                            key={sentence.id}
                            id={`essay-sentence-${sentence.id}`}
                            style={
                              isPlayerCurrent
                                ? {
                                    borderColor: `${tCfg.swatch}75`,
                                    backgroundColor: `${tCfg.swatch}${tCfg.isDark ? '18' : '0D'}`,
                                    boxShadow: `inset 3px 0 0 ${tCfg.swatch}`,
                                  }
                                : isPlanSentence
                                  ? {
                                      borderColor: `${tCfg.swatch}55`,
                                      boxShadow: `inset 2px 0 0 ${tCfg.swatch}99`,
                                    }
                                  : undefined
                            }
                            className={`group rounded-xl p-3.5 transition-colors border ${tCfg.subtleBgClass} ${tCfg.borderClass}`}
                          >
                            {(isPlanSentence && matchingPlanFocus) || blindListen ? (
                              <div className="mb-1.5 flex items-center gap-1.5 flex-wrap">
                                {isPlanSentence && matchingPlanFocus && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${tCfg.accentSoftClass}`}
                                  >
                                    Day {matchingPlanFocus.dayIndex} 今日句
                                  </span>
                                )}
                                {blindListen && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleBlindReveal(sentence.id)}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-medium transition cursor-pointer ${
                                      isBlindHidden
                                        ? `${tCfg.accentSoftClass} border-transparent`
                                        : `${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                                    }`}
                                  >
                                    {isBlindHidden ? (
                                      <Ear className="w-2.5 h-2.5" />
                                    ) : (
                                      <Eye className="w-2.5 h-2.5" />
                                    )}
                                    <span>
                                      {isBlindHidden ? '盲听中 · 点击核对原文' : '已核对 · 重新遮罩'}
                                    </span>
                                  </button>
                                )}
                              </div>
                            ) : null}
                            <div className="flex items-start gap-2">
                              <p
                                onClick={
                                  isBlindHidden
                                    ? () => handleToggleBlindReveal(sentence.id)
                                    : undefined
                                }
                                title={isBlindHidden ? '点击核对原文' : undefined}
                                className={`flex-1 min-w-0 text-[17px] sm:text-[18px] leading-[1.9] tracking-[0.01em] font-normal transition-all duration-200 ${
                                  isBlindHidden
                                    ? 'blur-[7px] opacity-25 hover:opacity-40 select-none cursor-pointer'
                                    : ''
                                }`}
                              >
                                {tokens.map((seg, idx) => {
                                  if (!seg.isWord || !seg.lookupKey) {
                                    return <span key={idx}>{seg.text}</span>
                                  }

                                  const currentWordIdx = seg.wordIndex
                                  const token = seg.text
                                  const lower = seg.lookupKey
                                  const isSelected =
                                    selection?.sentenceId === sentence.id &&
                                    (typeof selection.wordIndex === 'number'
                                      ? selection.wordIndex === currentWordIdx
                                      : selection.word.toLowerCase() === lower)
                                  const hasDeepDetail = seg.hasDeepDetail
                                  const posCat = seg.posCat
                                  const underlineColor = resolvePosColor(posCat, theme)
                                  const isFuncWord = posCat === 'func'
                                  const isHovered =
                                    hoveredWord?.sentenceId === sentence.id &&
                                    hoveredWord.wordIndex === currentWordIdx
                                  const wordMeta = wordHoverMetaMap.get(lower)
                                  const role = essay.sentenceRoles?.[sentence.id]?.[lower]
                                  const hoverWord = wordMeta?.word ?? token
                                  const hoverPhonetic = wordMeta?.phonetic ?? ''
                                  const hoverMeaningRows =
                                    wordMeta && wordMeta.meaningRows.length > 0
                                      ? wordMeta.meaningRows
                                      : role?.meaningInSentence
                                        ? resolveMeaningRows(
                                            undefined,
                                            role.posInSentence,
                                            role.meaningInSentence
                                          )
                                        : []
                                  const hoverSummaryMeaning =
                                    wordMeta?.summaryMeaning ||
                                    hoverMeaningRows.map((r) => r.def).join('；')

                                  const wordProgressStatus = progressMap[lower]?.status ?? null
                                  const clozeBlank = clozeActive
                                    ? clozeData.blankByKey.get(`${sentence.id}:${currentWordIdx}`)
                                    : undefined
                                  if (clozeBlank) {
                                    const entry = clozeAnswers[clozeBlank.blankKey]
                                    const st = entry?.state ?? 'idle'
                                    if (st === 'correct' || st === 'revealed') {
                                      return (
                                        <button
                                          key={idx}
                                          type="button"
                                          onClick={() => {
                                            setHoveredWord(null)
                                            setSelection({
                                              word: lower,
                                              sentenceId: sentence.id,
                                              wordIndex: currentWordIdx,
                                            })
                                          }}
                                          className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0 mx-0.5 text-[0.94em] font-semibold cursor-pointer align-baseline border transition"
                                          style={
                                            st === 'correct'
                                              ? {
                                                  backgroundColor: tCfg.isDark
                                                    ? 'rgba(34, 197, 94, 0.2)'
                                                    : 'rgba(22, 163, 74, 0.12)',
                                                  borderColor: tCfg.isDark
                                                    ? 'rgba(74, 222, 128, 0.45)'
                                                    : 'rgba(22, 163, 74, 0.35)',
                                                  color: tCfg.isDark ? '#4ADE80' : '#15803D',
                                                }
                                              : {
                                                  backgroundColor: tCfg.isDark
                                                    ? 'rgba(245, 158, 11, 0.2)'
                                                    : 'rgba(217, 119, 6, 0.12)',
                                                  borderColor: tCfg.isDark
                                                    ? 'rgba(251, 191, 36, 0.45)'
                                                    : 'rgba(217, 119, 6, 0.38)',
                                                  color: tCfg.isDark ? '#FBBF24' : '#B45309',
                                                }
                                          }
                                          title={
                                            st === 'correct'
                                              ? `回答正确：${clozeBlank.expectedSurface}`
                                              : `已显示答案（留存生词）：${clozeBlank.expectedSurface}`
                                          }
                                        >
                                          {st === 'correct' && <Check className="w-3 h-3 shrink-0" />}
                                          <span>{clozeBlank.expectedSurface}</span>
                                        </button>
                                      )
                                    }

                                    const showMask = clozeShowAllHints || Boolean(entry?.hintShown)
                                    const willReveal = showMask || st === 'wrong'
                                    const placeholder = showMask
                                      ? clozeBlank.firstLetterHint
                                      : clozeBlank.meaningHint ||
                                        `${clozeBlank.expectedSurface.length}字母`
                                    return (
                                      <span
                                        key={idx}
                                        className="inline-flex items-baseline gap-0.5 mx-0.5 align-baseline"
                                      >
                                        <input
                                          ref={(el) => {
                                            clozeInputRefs.current[clozeBlank.blankKey] = el
                                          }}
                                          type="text"
                                          autoCapitalize="none"
                                          autoCorrect="off"
                                          spellCheck={false}
                                          value={entry?.value ?? ''}
                                          placeholder={placeholder}
                                          aria-label={
                                            clozeBlank.meaningHint
                                              ? `填空：${clozeBlank.meaningHint}`
                                              : `填空（${clozeBlank.expectedSurface.length} 字母）`
                                          }
                                          style={{
                                            width: `${Math.max(5.5, Math.min(18, clozeBlank.expectedSurface.length + 2.5))}ch`,
                                            borderBottomColor:
                                              st === 'wrong' ? '#F43F5E' : `${tCfg.swatch}B0`,
                                            backgroundColor:
                                              st === 'wrong'
                                                ? 'rgba(244, 63, 94, 0.12)'
                                                : `${tCfg.swatch}${tCfg.isDark ? '14' : '0A'}`,
                                          }}
                                          onChange={(e) => {
                                            const nextVal = e.target.value
                                            setClozeAnswers((prev) => ({
                                              ...prev,
                                              [clozeBlank.blankKey]: {
                                                value: nextVal,
                                                state: 'idle',
                                                attempts: prev[clozeBlank.blankKey]?.attempts ?? 0,
                                                hintShown:
                                                  prev[clozeBlank.blankKey]?.hintShown ?? false,
                                              },
                                            }))
                                          }}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              e.preventDefault()
                                              checkClozeBlank(clozeBlank, true)
                                            } else if (e.key === 'Escape') {
                                              e.preventDefault()
                                              e.currentTarget.blur()
                                            }
                                          }}
                                          onBlur={() => {
                                            const cur = clozeAnswers[clozeBlank.blankKey]
                                            if (
                                              cur &&
                                              cur.value.trim().length > 0 &&
                                              cur.state === 'idle' &&
                                              isClozeAnswerMatch(
                                                cur.value,
                                                clozeBlank.expectedSurface
                                              )
                                            ) {
                                              checkClozeBlank(clozeBlank, false)
                                            }
                                          }}
                                          className="px-1.5 py-0 rounded-t-md border-0 border-b-2 text-[0.9em] font-mono outline-none placeholder:text-[0.72em] placeholder:font-sans placeholder:opacity-65 transition"
                                        />
                                        <button
                                          type="button"
                                          onMouseDown={(e) => e.preventDefault()}
                                          onClick={() => handleClozeHintOrReveal(clozeBlank)}
                                          className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold transition cursor-pointer shrink-0 ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
                                          title={
                                            !willReveal
                                              ? `提示：${clozeBlank.meaningHint || clozeBlank.firstLetterHint}`
                                              : '显示答案（并保留在生词本）'
                                          }
                                          aria-label={
                                            !willReveal ? '显示首字母提示' : '显示正确答案'
                                          }
                                        >
                                          ?
                                        </button>
                                      </span>
                                    )
                                  }

                                  const wordStyle = isSelected
                                    ? {
                                        backgroundColor: tCfg.swatch,
                                        color: tCfg.isDark ? '#0F1218' : '#FFFFFF',
                                      }
                                    : wordProgressStatus === 'new'
                                      ? {
                                          backgroundColor: tCfg.isDark
                                            ? 'rgba(245, 158, 11, 0.2)'
                                            : 'rgba(217, 119, 6, 0.13)',
                                          boxShadow: `inset 0 -2px 0 ${tCfg.isDark ? '#F59E0B' : '#D97706'}`,
                                        }
                                      : highlightVocab && hasDeepDetail
                                        ? isHovered
                                          ? {
                                              backgroundColor: `${underlineColor}${tCfg.isDark ? '29' : '1A'}`,
                                              boxShadow: `inset 0 -2px 0 ${underlineColor}${tCfg.isDark ? 'E0' : 'CC'}`,
                                            }
                                          : {
                                              boxShadow: isFuncWord
                                                ? `inset 0 -1px 0 ${underlineColor}${tCfg.isDark ? '34' : '2E'}`
                                                : `inset 0 -1.5px 0 ${underlineColor}${tCfg.isDark ? '9E' : '8C'}`,
                                            }
                                        : isHovered
                                          ? {
                                              backgroundColor: tCfg.isDark
                                                ? 'rgba(255, 255, 255, 0.1)'
                                                : 'rgba(15, 23, 42, 0.07)',
                                            }
                                          : undefined

                                  return (
                                    <button
                                      key={idx}
                                      type="button"
                                      onMouseEnter={(e) => {
                                        if (isBlindHidden) return
                                        if (
                                          typeof window !== 'undefined' &&
                                          window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
                                          (hoverMeaningRows.length > 0 || hoverPhonetic)
                                        ) {
                                          const r = e.currentTarget.getBoundingClientRect()
                                          setHoveredWord({
                                            word: hoverWord,
                                            sentenceId: sentence.id,
                                            wordIndex: currentWordIdx,
                                            phonetic: hoverPhonetic,
                                            meaningRows: hoverMeaningRows,
                                            accentColor: highlightVocab ? underlineColor : tCfg.swatch,
                                            rect: {
                                              left: r.left,
                                              top: r.top,
                                              bottom: r.bottom,
                                              width: r.width,
                                            },
                                          })
                                        }
                                      }}
                                      onMouseLeave={() => {
                                        setHoveredWord((prev) =>
                                          prev &&
                                          prev.sentenceId === sentence.id &&
                                          prev.wordIndex === currentWordIdx
                                            ? null
                                            : prev
                                        )
                                      }}
                                      onClick={() => {
                                        if (isBlindHidden) return
                                        setHoveredWord(null)
                                        setSelection({
                                          word: lower,
                                          sentenceId: sentence.id,
                                          wordIndex: currentWordIdx,
                                        })
                                      }}
                                      tabIndex={isBlindHidden ? -1 : undefined}
                                      className={`inline rounded-md px-0.5 pb-[2px] -mx-0.5 transition-[background-color,box-shadow,color] duration-150 align-baseline font-medium ${
                                        isBlindHidden ? 'pointer-events-none' : 'cursor-pointer'
                                      }`}
                                      style={wordStyle}
                                      aria-label={
                                        hoverSummaryMeaning ? `${hoverWord}，${hoverSummaryMeaning}` : hoverWord
                                      }
                                    >
                                      {token}
                                    </button>
                                  )
                                })}
                              </p>

                              {(() => {
                                const sentKey = `essay-sent:${sentence.id}`
                                const isSingleSpeaking = activeSpeechKey === sentKey
                                return (
                                  <div className="mt-1 shrink-0 flex items-center gap-0.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        speakWord(sentence.en, sentKey, speechAccent, {
                                          rate: speechRate,
                                        })
                                      }
                                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                                        isSingleSpeaking
                                          ? `${tCfg.accentSoftClass} opacity-100`
                                          : `opacity-70 md:opacity-45 md:group-hover:opacity-100 md:focus:opacity-100 ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                                      }`}
                                      title={isSingleSpeaking ? '停止朗读此句' : '仅朗读此句（读完即停）'}
                                      aria-label={isSingleSpeaking ? '停止朗读此句' : '仅朗读此句'}
                                    >
                                      <Volume2
                                        className={`w-3.5 h-3.5 ${isSingleSpeaking ? 'animate-pulse' : ''}`}
                                      />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (isPlayerCurrent) {
                                          togglePlayPause()
                                        } else {
                                          playSentenceById(sentence.id, {
                                            scope: 'all',
                                            resetLoop: true,
                                          })
                                        }
                                      }}
                                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                                        isPlayerCurrent
                                          ? `${tCfg.accentSoftClass} opacity-100`
                                          : `opacity-70 md:opacity-45 md:group-hover:opacity-100 md:focus:opacity-100 ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                                      }`}
                                      title={
                                        isPlayerPlayingThis
                                          ? '暂停连续朗读 (Space)'
                                          : isPlayerCurrent
                                            ? '继续连续朗读 (Space)'
                                            : '从此句开始连播至结尾'
                                      }
                                      aria-label={
                                        isPlayerPlayingThis
                                          ? '暂停连续朗读'
                                          : isPlayerCurrent
                                            ? '继续连续朗读'
                                            : '从此句开始连播至结尾'
                                      }
                                    >
                                      {isPlayerPlayingThis ? (
                                        <Pause className="w-3.5 h-3.5" />
                                      ) : (
                                        <Play className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  </div>
                                )
                              })()}
                            </div>

                            <p
                              onClick={() =>
                                isBlindHidden
                                  ? handleToggleBlindReveal(sentence.id)
                                  : handleToggleRevealSentence(sentence.id)
                              }
                              className={`mt-2 text-xs sm:text-[13px] leading-relaxed transition-all duration-200 ${tCfg.mutedTextClass} ${
                                isBlindHidden
                                  ? 'blur-[6px] opacity-20 hover:opacity-35 select-none cursor-pointer'
                                  : showTranslation || revealedIds.has(sentence.id)
                                    ? 'blur-0 opacity-100'
                                    : 'blur-[5px] opacity-35 hover:opacity-55 select-none cursor-pointer'
                              } ${!isBlindHidden && !showTranslation && revealedIds.has(sentence.id) ? 'cursor-pointer' : ''}`}
                              title={
                                isBlindHidden
                                  ? '点击核对原文与译文'
                                  : showTranslation
                                    ? undefined
                                    : '点击显示或隐藏译文'
                              }
                            >
                              {sentence.zh}
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  </article>
                  )
                })}
              </div>
              </div>

              {activePlaylistItem && playerStatus !== 'idle' && (
                <EssayAudioBar
                  theme={theme}
                  status={playerStatus}
                  scope={playerScope}
                  currentIndex={currentPlaylistIndex}
                  totalCount={activePlaylist.length}
                  chapterLabel={activePlaylistItem.chapterLabel}
                  rate={speechRate}
                  accent={speechAccent}
                  loopSentence={loopSentence}
                  errorMessage={playerError}
                  onTogglePlayPause={togglePlayPause}
                  onPrev={handlePrevSentence}
                  onNext={handleNextSentence}
                  onChangeRate={handleChangeRate}
                  onChangeAccent={handleChangeAccent}
                  onToggleLoop={() => setLoopSentence((v) => !v)}
                  onStop={stopPlayback}
                />
              )}

              <footer
                aria-label="词性标注颜色说明"
                className={`shrink-0 px-4 sm:px-6 md:px-7 py-2 border-t flex items-center gap-x-4 gap-y-1 flex-wrap text-[11px] transition-opacity duration-150 ${tCfg.borderClass} ${tCfg.mutedTextClass} ${
                  highlightVocab ? 'opacity-100' : 'opacity-40'
                }`}
              >
                <span className="font-medium opacity-75">词性</span>
                {POS_LEGEND_ITEMS.map((item) => {
                  const color = resolvePosColor(item.key, theme)
                  const isFunc = item.key === 'func'
                  return (
                    <span
                      key={item.key}
                      className="inline-flex items-center gap-1.5 cursor-default"
                      title={item.detail}
                    >
                      <span
                        className="inline-block w-3.5 rounded-full"
                        style={{
                          height: isFunc ? '1.5px' : '2px',
                          backgroundColor: color,
                          opacity: isFunc ? 0.55 : 0.88,
                        }}
                      />
                      <span>
                        {item.label}{' '}
                        <span className="font-mono opacity-75">{item.abbr}</span>
                      </span>
                    </span>
                  )
                })}
              </footer>
            </section>

            {/* Right: Deep Word Analysis Card (PC side panel / Mobile bottom sheet) */}
            <EssayWordPanel
              selectedWord={
                blindListen && selection && !blindRevealedIds.has(selection.sentenceId)
                  ? null
                  : (selection?.word ?? null)
              }
              sentence={selectedSentence}
              detail={selectedDetail}
              sentenceRole={selectedSentenceRole}
              vocabNode={selectedVocabNode}
              group={selectedGroup}
              detailedWords={visibleDetailedWordList}
              theme={theme}
              speechAccent={speechAccent}
              progressStatus={
                lowerSelected ? (progressMap[lowerSelected]?.status ?? null) : null
              }
              maskedClozeWords={
                clozeActive && selection
                  ? unsolvedClozeState.wordsBySentence.get(selection.sentenceId)
                  : undefined
              }
              blindMode={blindListen}
              onClose={() => setSelection(null)}
              onSelectDetailedWord={handleSelectSentence1Word}
              onJumpToGraph={onJumpToGraph}
              onToggleWordStatus={onToggleWordStatus}
            />
          </div>
        )}
      </div>
    </div>
  )
}
