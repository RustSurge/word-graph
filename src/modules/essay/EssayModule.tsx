import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Eye, EyeOff, Sparkles, Volume2 } from 'lucide-react'
import { ModuleSwitcher } from '../../components/ModuleSwitcher'
import { ThemePicker } from '../../components/ThemePicker'
import { getThemeConfig, resolveGroupColor } from '../../constants/themes'
import { useEssayData } from '../../hooks/useEssayData'
import { speakWord } from '../../services/vocabService'
import type { AppModule, EssaySentence } from '../../types/essay'
import type { ThemeMode, VocabGroup, VocabNode } from '../../types/vocab'
import { EssayWordPanel } from './EssayWordPanel'

interface EssayModuleProps {
  activeModule: AppModule
  isVisible: boolean
  theme: ThemeMode
  nodeMap: Map<string, VocabNode>
  groupMap: Map<string, VocabGroup>
  pendingFocusWordId: string | null
  onClearPendingFocus: () => void
  onChangeModule: (module: AppModule) => void
  onChangeTheme: (theme: ThemeMode) => void
  onJumpToGraph: (nodeId: string) => void
}

interface ActiveSelection {
  word: string
  sentenceId: string
}

export function EssayModule({
  activeModule,
  isVisible,
  theme,
  nodeMap,
  groupMap,
  pendingFocusWordId,
  onClearPendingFocus,
  onChangeModule,
  onChangeTheme,
  onJumpToGraph,
}: EssayModuleProps) {
  const { essay, loading, error } = useEssayData()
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

  // Only once on very first open (desktop): pre-select "about" in Sentence 1
  useEffect(() => {
    if (!essay || !isVisible || initialized || pendingFocusWordId) return
    setInitialized(true)
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setSelection({ word: 'about', sentenceId: 's1' })
    }
  }, [essay, isVisible, initialized, pendingFocusWordId])

  // Handle cross-module jump from Graph -> Essay: locate sentence containing the word & scroll smoothly
  useEffect(() => {
    if (!essay || !isVisible || !pendingFocusWordId) return
    const targetLower = pendingFocusWordId.toLowerCase()
    const regex = new RegExp(`\\b${targetLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')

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
  const selectedDetail =
    essay && lowerSelected && selection?.sentenceId === 's1'
      ? (essay.wordDetails[lowerSelected] ?? null)
      : essay && lowerSelected && essay.wordDetails[lowerSelected] && selectedSentence?.detailed
        ? essay.wordDetails[lowerSelected]
        : null
  const selectedVocabNode = lowerSelected ? (nodeMap.get(lowerSelected) ?? null) : null
  const selectedGroup = selectedVocabNode ? groupMap.get(selectedVocabNode.groupId) : undefined

  const handleSelectSentence1Word = (word: string) => {
    setSelection({ word, sentenceId: 's1' })
  }

  return (
    <div className="w-full h-full flex flex-col overflow-hidden">
      {/* Top Header */}
      <header className="shrink-0 z-30 px-3 md:px-5 pt-3 md:pt-4 pb-2">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <ModuleSwitcher activeModule={activeModule} theme={theme} onChange={onChangeModule} />
            {essay && (
              <span
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium backdrop-blur-md ${tCfg.panelClass}`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  全覆盖 {essay.meta.coveredWords}/{essay.meta.totalTargetWords} 词 · 第 1 句已全词精析
                </span>
              </span>
            )}
          </div>

          <div
            className={`flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md shadow-lg ${tCfg.panelClass}`}
          >
            <button
              type="button"
              onClick={handleToggleTranslation}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                showTranslation ? tCfg.accentSoftClass : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
              }`}
              title="显示或隐藏中文译文（隐藏后悬停/点击单句可偷看）"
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
              title="标出第 1 句精析词"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">精析标记</span>
            </button>

            <ThemePicker theme={theme} onChangeTheme={onChangeTheme} />
          </div>
        </div>
      </header>

      {/* Main Content Split: Left Essay Reader + Right Deep Word Panel */}
      <div className="flex-1 min-h-0 px-3 md:px-5 pb-4 pt-1">
        {loading ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
            <p className={`text-sm ${tCfg.mutedTextClass}`}>正在加载 351 词精读作文...</p>
          </div>
        ) : error || !essay ? (
          <div className="w-full h-full flex items-center justify-center text-rose-400 text-sm">
            {error ?? '未找到作文数据'}
          </div>
        ) : (
          <div className="mx-auto max-w-7xl h-full min-h-0 grid grid-cols-1 grid-rows-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_450px] gap-4">
            {/* Left: Scrollable Essay Reader */}
            <section
              className={`min-h-0 rounded-2xl border backdrop-blur-xl overflow-y-auto thin-scrollbar p-4 sm:p-6 md:p-7 ${tCfg.panelClass}`}
            >
              {/* Essay Title */}
              <div className={`pb-4 mb-5 border-b ${tCfg.borderClass}`}>
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold ${tCfg.accentSoftClass}`}>
                    351 高频词全景语境作文
                  </span>
                  <span className={`text-[11px] ${tCfg.mutedTextClass}`}>
                    点击任意单词查看详解 · 标有彩色下划线的第 1 句含完整 5 板块精析
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
                  {essay.meta.title}
                </h1>
                <p className={`mt-1 text-sm ${tCfg.mutedTextClass}`}>{essay.meta.titleZh}</p>
              </div>

              {/* Paragraphs */}
              <div className="space-y-6 pb-20 lg:pb-6">
                {essay.paragraphs.map((para) => (
                  <article key={para.id} className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold tracking-tight flex items-center gap-2">
                        <span>{para.titleZh}</span>
                        <span className={`text-xs font-normal hidden sm:inline ${tCfg.mutedTextClass}`}>
                          {para.title}
                        </span>
                      </h2>
                      <button
                        type="button"
                        onClick={() => speakWord(para.sentences.map((s) => s.en).join(' '))}
                        className={`inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg transition cursor-pointer ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
                        title="朗读本段"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>朗读</span>
                      </button>
                    </div>

                    <div className="space-y-3">
                      {para.sentences.map((sentence) => {
                        const isSentenceActive = selection?.sentenceId === sentence.id
                        const isDetailedSentence = Boolean(sentence.detailed)
                        const tokens = sentence.en.split(/([A-Za-z]+)/g)

                        return (
                          <div
                            key={sentence.id}
                            id={`essay-sentence-${sentence.id}`}
                            className={`rounded-xl p-3.5 transition border ${
                              isDetailedSentence
                                ? isSentenceActive
                                  ? `${tCfg.subtleBgClass} border-indigo-400/50 shadow-sm`
                                  : `${tCfg.subtleBgClass} ${tCfg.borderClass}`
                                : isSentenceActive
                                  ? `${tCfg.subtleBgClass} ${tCfg.borderClass}`
                                  : 'border-transparent hover:border-slate-500/20'
                            }`}
                          >
                            {isDetailedSentence && (
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <span className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-semibold ${tCfg.accentSoftClass}`}>
                                  <Sparkles className="w-3 h-3" />
                                  第 1 句 · 全部 {detailedWordList.length} 词已完成精析（点词体验）
                                </span>
                                <button
                                  type="button"
                                  onClick={() => speakWord(sentence.en)}
                                  className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md transition cursor-pointer ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
                                  title="朗读第 1 句"
                                >
                                  <Volume2 className="w-3.5 h-3.5" />
                                  听整句
                                </button>
                              </div>
                            )}

                            <p className="text-[17px] sm:text-[18px] leading-[1.9] tracking-[0.01em] font-normal">
                              {tokens.map((token, idx) => {
                                const isWord = /^[A-Za-z]+$/.test(token)
                                if (!isWord) {
                                  return <span key={idx}>{token}</span>
                                }

                                const lower = token.toLowerCase()
                                const isSelected =
                                  selection?.sentenceId === sentence.id &&
                                  selection.word.toLowerCase() === lower
                                const hasDeepDetail =
                                  isDetailedSentence && lower in essay.wordDetails
                                const vocab = nodeMap.get(lower)
                                const group = vocab ? groupMap.get(vocab.groupId) : undefined
                                const wordAccent = group
                                  ? resolveGroupColor(group.id, group.color, theme)
                                  : tCfg.swatch

                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => setSelection({ word: lower, sentenceId: sentence.id })}
                                    className={`inline rounded-md px-0.5 -mx-0.5 transition cursor-pointer align-baseline ${
                                      isSelected
                                        ? 'font-bold shadow-sm'
                                        : hasDeepDetail && highlightVocab
                                          ? 'font-medium hover:opacity-100'
                                          : 'hover:underline decoration-dotted underline-offset-4'
                                    }`}
                                    style={
                                      isSelected
                                        ? {
                                            backgroundColor: wordAccent,
                                            color: tCfg.isDark ? '#0B1020' : '#FFFFFF',
                                          }
                                        : hasDeepDetail && highlightVocab
                                          ? {
                                              borderBottom: `2px solid ${wordAccent}99`,
                                              paddingBottom: '1px',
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

                            <p
                              onClick={() => handleToggleRevealSentence(sentence.id)}
                              className={`mt-2 text-xs sm:text-[13px] leading-relaxed transition-all duration-200 ${tCfg.mutedTextClass} ${
                                showTranslation || revealedIds.has(sentence.id)
                                  ? 'blur-0 opacity-100'
                                  : 'blur-[5px] opacity-35 hover:blur-0 hover:opacity-100 select-none cursor-pointer'
                              } ${!showTranslation && revealedIds.has(sentence.id) ? 'cursor-pointer' : ''}`}
                              title={
                                showTranslation
                                  ? undefined
                                  : revealedIds.has(sentence.id)
                                    ? '点击重新遮盖本句译文'
                                    : '悬停或点击偷看本句译文'
                              }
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
            </section>

            {/* Right: Deep Word Analysis Card (PC side panel / Mobile bottom sheet) */}
            <EssayWordPanel
              selectedWord={selection?.word ?? null}
              sentence={selectedSentence}
              detail={selectedDetail}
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
