import { useEffect, useMemo, useState } from 'react'
import { BookOpenText, Eye, EyeOff, Highlighter, Network, Volume2 } from 'lucide-react'
import { DeckPicker } from '../../components/DeckPicker'
import { ModuleSwitcher } from '../../components/ModuleSwitcher'
import { ThemePicker } from '../../components/ThemePicker'
import { DEFAULT_DECK_ID, formatDeckFraction, getDeckById } from '../../constants/decks'
import {
  classifyPosCategory,
  getThemeConfig,
  POS_LEGEND_ITEMS,
  resolvePosColor,
} from '../../constants/themes'
import { useEssayData } from '../../hooks/useEssayData'
import { speakWord, useActiveSpeechKey } from '../../services/vocabService'
import type { AppModule, EssaySentence } from '../../types/essay'
import type { ThemeMode, VocabGroup, VocabNode } from '../../types/vocab'
import { EssayWordPanel } from './EssayWordPanel'

interface EssayModuleProps {
  activeModule: AppModule
  activeDeckId: string
  isVisible: boolean
  theme: ThemeMode
  nodeMap: Map<string, VocabNode>
  groupMap: Map<string, VocabGroup>
  pendingFocusWordId: string | null
  onClearPendingFocus: () => void
  onChangeModule: (module: AppModule) => void
  onChangeDeck: (deckId: string) => void
  onChangeTheme: (theme: ThemeMode) => void
  onJumpToGraph: (nodeId: string) => void
}

interface ActiveSelection {
  word: string
  sentenceId: string
  /** Optional occurrence index within the sentence for accurate ← / → stepping */
  wordIndex?: number
}

interface TextSegment {
  text: string
  isWord: boolean
  /** Normalized lookup key (handles phrases with collapsed spaces) */
  lookupKey?: string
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
    for (const part of chunk.split(/([A-Za-z]+)/g)) {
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
  onClearPendingFocus,
  onChangeModule,
  onChangeDeck,
  onChangeTheme,
  onJumpToGraph,
}: EssayModuleProps) {
  const activeDeck = getDeckById(activeDeckId)
  const { essay, loading, error } = useEssayData(activeDeck.essayUrl)
  const [selection, setSelection] = useState<ActiveSelection | null>(null)
  const [initialized, setInitialized] = useState(false)
  const [showTranslation, setShowTranslation] = useState(true)
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set())
  const [highlightVocab, setHighlightVocab] = useState(true)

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

  // Only once on very first open (desktop): pre-select the very first word of Sentence 1
  useEffect(() => {
    if (!essay || !isVisible || initialized || pendingFocusWordId) return
    setInitialized(true)
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      const firstSentence = essay.paragraphs[0]?.sentences[0]
      if (firstSentence) {
        const firstWord = tokenizeSentenceText(firstSentence.en, compoundMatcher).find(
          (seg) => seg.isWord
        )?.lookupKey
        if (firstWord) {
          setSelection({ word: firstWord, sentenceId: firstSentence.id, wordIndex: 0 })
        }
      }
    }
  }, [essay, isVisible, initialized, pendingFocusWordId, compoundMatcher])

  // Handle cross-module jump from Graph -> Essay: locate sentence containing the word & scroll smoothly
  useEffect(() => {
    if (!essay || !isVisible || !pendingFocusWordId) return
    const targetLower = pendingFocusWordId.toLowerCase()
    const regex = buildTargetMatchRegex(targetLower)

    let matchedSentenceId: string | null = null
    for (const para of essay.paragraphs) {
      for (const s of para.sentences) {
        if (regex.test(s.en)) {
          matchedSentenceId = s.id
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
    for (const m of s1.matchAll(/[A-Za-z]+/g)) {
      const w = m[0].toLowerCase()
      if (w in essay.wordDetails && !seen.has(w)) {
        seen.add(w)
        ordered.push(w)
      }
    }
    return ordered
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

  // Keyboard shortcuts in Essay tab: ← / → step word-by-word in current sentence, Esc clears selection
  useEffect(() => {
    if (!isVisible || !essay) return
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement
      if (activeEl instanceof HTMLInputElement || activeEl instanceof HTMLTextAreaElement) return

      if (e.key === 'Escape') {
        setSelection(null)
        return
      }

      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const currentSentence = selection
          ? sentenceMap.get(selection.sentenceId)
          : essay.paragraphs[0]?.sentences[0]
        if (!currentSentence) return

        const words = tokenizeSentenceText(currentSentence.en, compoundMatcher)
          .filter((seg) => seg.isWord && seg.lookupKey)
          .map((seg) => seg.lookupKey as string)
        if (words.length === 0) return

        e.preventDefault()

        let currentIdx = -1
        if (selection && selection.sentenceId === currentSentence.id) {
          if (typeof selection.wordIndex === 'number' && selection.wordIndex < words.length) {
            currentIdx = selection.wordIndex
          } else {
            currentIdx = words.indexOf(selection.word.toLowerCase())
          }
        }

        const delta = e.key === 'ArrowRight' ? 1 : -1
        const nextIdx =
          currentIdx === -1
            ? delta > 0
              ? 0
              : words.length - 1
            : (currentIdx + delta + words.length) % words.length

        setSelection({
          word: words[nextIdx],
          sentenceId: currentSentence.id,
          wordIndex: nextIdx,
        })
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isVisible, essay, selection, sentenceMap, compoundMatcher])

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      {/* Top Header */}
      <header className="shrink-0 z-30 px-3 md:px-5 pt-3 md:pt-4 pb-2">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <ModuleSwitcher activeModule={activeModule} theme={theme} onChange={onChangeModule} />
            <DeckPicker activeDeckId={activeDeckId} theme={theme} onChangeDeck={onChangeDeck} />
          </div>

          <div
            className={`flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md ${tCfg.panelClass}`}
          >
            <button
              type="button"
              onClick={handleToggleTranslation}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                showTranslation ? tCfg.accentSoftClass : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
              }`}
              title="点击显示或隐藏译文"
            >
              {showTranslation ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">译文</span>
            </button>

            <button
              type="button"
              onClick={() => setHighlightVocab((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                highlightVocab ? tCfg.accentSoftClass : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
              }`}
              title="切换词性下划线标注"
            >
              <Highlighter className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">词汇标注</span>
            </button>

            <ThemePicker theme={theme} onChangeTheme={onChangeTheme} />
          </div>
        </div>
      </header>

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
                当前 {activeDeck.wordCount} 词（{activeDeck.groupCount} 大主题分组）知识图谱已完整上线，支持美/英双音标与分项释义。你可以先浏览本组图谱，或切回 01/02 阅读完整精析短文。
              </p>
              <div className="mt-5 flex items-center justify-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => onChangeModule('graph')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer hover:opacity-90 ${tCfg.accentBtnClass}`}
                >
                  <Network className="w-3.5 h-3.5" />
                  查看 {formatDeckFraction(activeDeck)} 知识图谱
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDeck(DEFAULT_DECK_ID)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                >
                  切回 01/02 语境短文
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
            {/* Left: Scrollable Essay Reader + Fixed Bottom-Left POS Legend */}
            <section
              className={`min-h-0 flex flex-col overflow-hidden rounded-2xl border backdrop-blur-xl ${tCfg.panelClass}`}
            >
              <div className="flex-1 min-h-0 overflow-y-auto thin-scrollbar p-4 sm:p-6 md:p-7">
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
                  {essay.paragraphs.length > 6 && (
                    <nav aria-label="章节快速跳转" className="mt-3 flex items-center gap-1.5 flex-wrap">
                      {essay.paragraphs.map((para, idx) => (
                        <button
                          key={para.id}
                          type="button"
                          onClick={() =>
                            document
                              .getElementById(`essay-para-${para.id}`)
                              ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                          }
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition cursor-pointer ${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.hoverBgClass} ${tCfg.mutedTextClass}`}
                          title={para.titleZh}
                        >
                          {idx + 1}. {para.titleZh.replace(/^[一二三四五六七八九十百]+、/, '').split('、')[0]}
                        </button>
                      ))}
                    </nav>
                  )}
                </div>

              {/* Paragraphs */}
              <div className="space-y-6 pb-20 lg:pb-6">
                {essay.paragraphs.map((para) => (
                  <article key={para.id} id={`essay-para-${para.id}`} className="space-y-3 scroll-mt-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold tracking-tight flex items-center gap-2">
                        <span>{para.titleZh}</span>
                        <span className={`text-xs font-normal hidden sm:inline ${tCfg.mutedTextClass}`}>
                          {para.title}
                        </span>
                      </h2>
                      {(() => {
                        const paraKey = `essay-para:${para.id}`
                        const isParaSpeaking = activeSpeechKey === paraKey
                        return (
                          <button
                            type="button"
                            onClick={() => speakWord(para.sentences.map((s) => s.en).join(' '), paraKey)}
                            className={`inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg transition cursor-pointer ${
                              isParaSpeaking
                                ? tCfg.accentSoftClass
                                : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                            }`}
                            title={isParaSpeaking ? '点击停止朗读' : '朗读本段'}
                          >
                            <Volume2 className={`w-3.5 h-3.5 ${isParaSpeaking ? 'animate-pulse' : ''}`} />
                            <span>{isParaSpeaking ? '停止' : '朗读'}</span>
                          </button>
                        )
                      })()}
                    </div>

                    <div className="space-y-3">
                      {para.sentences.map((sentence) => {
                        const isDetailedSentence = Boolean(sentence.detailed)
                        const tokens = tokenizeSentenceText(sentence.en, compoundMatcher)

                        let wordCounter = -1
                        return (
                          <div
                            key={sentence.id}
                            id={`essay-sentence-${sentence.id}`}
                            className={`group rounded-xl p-3.5 transition-colors border ${tCfg.subtleBgClass} ${tCfg.borderClass}`}
                          >
                            <div className="flex items-start gap-2">
                              <p className="flex-1 min-w-0 text-[17px] sm:text-[18px] leading-[1.9] tracking-[0.01em] font-normal">
                                {tokens.map((seg, idx) => {
                                  if (!seg.isWord || !seg.lookupKey) {
                                    return <span key={idx}>{seg.text}</span>
                                  }

                                  wordCounter += 1
                                  const currentWordIdx = wordCounter
                                  const token = seg.text
                                  const lower = seg.lookupKey
                                  const isSelected =
                                    selection?.sentenceId === sentence.id &&
                                    (typeof selection.wordIndex === 'number'
                                      ? selection.wordIndex === currentWordIdx
                                      : selection.word.toLowerCase() === lower)
                                  const hasDeepDetail =
                                    lower in essay.wordDetails &&
                                    (isDetailedSentence || Boolean(essay.sentenceRoles?.[sentence.id]?.[lower]))
                                  const vocab = nodeMap.get(lower)
                                  const rolePos = essay.sentenceRoles?.[sentence.id]?.[lower]?.posInSentence
                                  const posCat = classifyPosCategory(
                                    rolePos ?? essay.wordDetails[lower]?.pos ?? vocab?.pos
                                  )
                                  const underlineColor = resolvePosColor(posCat, theme)
                                  const isFuncWord = posCat === 'func'

                                  return (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() =>
                                        setSelection({
                                          word: lower,
                                          sentenceId: sentence.id,
                                          wordIndex: currentWordIdx,
                                        })
                                      }
                                      className={`inline rounded-md px-0.5 -mx-0.5 transition-colors cursor-pointer align-baseline font-medium ${
                                        !isSelected && !(hasDeepDetail && highlightVocab)
                                          ? 'hover:underline decoration-dotted underline-offset-4'
                                          : ''
                                      }`}
                                      style={
                                        isSelected
                                          ? {
                                              backgroundColor: tCfg.swatch,
                                              color: tCfg.isDark ? '#0F1218' : '#FFFFFF',
                                            }
                                          : hasDeepDetail && highlightVocab
                                            ? {
                                                boxShadow: isFuncWord
                                                  ? `inset 0 -1.5px 0 ${underlineColor}${tCfg.isDark ? '52' : '48'}`
                                                  : `inset 0 -2px 0 ${underlineColor}${tCfg.isDark ? 'B3' : '9E'}`,
                                              }
                                            : undefined
                                      }
                                      title={
                                        vocab
                                          ? `${vocab.word} ${vocab.phonetic} · ${vocab.meaning}`
                                          : token
                                      }
                                    >
                                      {token}
                                    </button>
                                  )
                                })}
                              </p>

                              {(() => {
                                const sentKey = `essay-sent:${sentence.id}`
                                const isSentSpeaking = activeSpeechKey === sentKey
                                return (
                                  <button
                                    type="button"
                                    onClick={() => speakWord(sentence.en, sentKey)}
                                    className={`mt-1 shrink-0 p-1.5 rounded-lg transition cursor-pointer ${
                                      isSentSpeaking
                                        ? `${tCfg.accentSoftClass} opacity-100`
                                        : `opacity-45 group-hover:opacity-100 focus:opacity-100 ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                                    }`}
                                    title={isSentSpeaking ? '停止朗读本句' : '朗读本句'}
                                    aria-label={isSentSpeaking ? '停止朗读本句' : '朗读本句'}
                                  >
                                    <Volume2 className={`w-3.5 h-3.5 ${isSentSpeaking ? 'animate-pulse' : ''}`} />
                                  </button>
                                )
                              })()}
                            </div>

                            <p
                              onClick={() => handleToggleRevealSentence(sentence.id)}
                              className={`mt-2 text-xs sm:text-[13px] leading-relaxed transition-all duration-200 ${tCfg.mutedTextClass} ${
                                showTranslation || revealedIds.has(sentence.id)
                                  ? 'blur-0 opacity-100'
                                  : 'blur-[5px] opacity-35 hover:opacity-55 select-none cursor-pointer'
                              } ${!showTranslation && revealedIds.has(sentence.id) ? 'cursor-pointer' : ''}`}
                              title={showTranslation ? undefined : '点击显示或隐藏译文'}
                            >
                              {sentence.zh}
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  </article>
                ))}
              </div>
              </div>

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
              selectedWord={selection?.word ?? null}
              sentence={selectedSentence}
              detail={selectedDetail}
              sentenceRole={selectedSentenceRole}
              vocabNode={selectedVocabNode}
              group={selectedGroup}
              detailedWords={detailedWordList}
              theme={theme}
              onClose={() => setSelection(null)}
              onSelectDetailedWord={handleSelectSentence1Word}
              onJumpToGraph={onJumpToGraph}
            />
          </div>
        )}
      </div>
    </div>
  )
}
