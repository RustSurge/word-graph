import { useEffect, useRef } from 'react'
import {
  Blocks,
  BookMarked,
  Lightbulb,
  MessageSquareQuote,
  Network,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react'
import { getThemeConfig, resolveGroupColor } from '../../constants/themes'
import { speakWord } from '../../services/vocabService'
import type { EssaySentence, EssayWordDetail, WordSentenceRole } from '../../types/essay'
import type { ThemeMode, VocabGroup, VocabNode } from '../../types/vocab'

interface EssayWordPanelProps {
  selectedWord: string | null
  sentence: EssaySentence | null
  detail: EssayWordDetail | null
  sentenceRole: WordSentenceRole | null
  vocabNode: VocabNode | null
  group: VocabGroup | undefined
  detailedWords: string[]
  theme: ThemeMode
  onClose: () => void
  onSelectDetailedWord: (word: string) => void
  onJumpToGraph: (nodeId: string) => void
}

function renderHighlightedSentence(text: string, targetWord: string, accentColor: string, isDark: boolean) {
  const tokens = text.split(/([A-Za-z]+)/g)
  const lowerTarget = targetWord.toLowerCase()
  return tokens.map((part, idx) => {
    if (part.toLowerCase() === lowerTarget) {
      return (
        <mark
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded-md font-bold not-italic"
          style={{
            backgroundColor: isDark ? `${accentColor}33` : `${accentColor}26`,
            color: isDark ? accentColor : '#0F172A',
            boxShadow: `inset 0 0 0 1px ${accentColor}66`,
          }}
        >
          {part}
        </mark>
      )
    }
    return <span key={idx}>{part}</span>
  })
}

export function EssayWordPanel({
  selectedWord,
  sentence,
  detail,
  sentenceRole,
  vocabNode,
  group,
  detailedWords,
  theme,
  onClose,
  onSelectDetailedWord,
  onJumpToGraph,
}: EssayWordPanelProps) {
  const tCfg = getThemeConfig(theme)
  const accent = group ? resolveGroupColor(group.id, group.color, theme) : tCfg.swatch
  const bodyScrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (bodyScrollRef.current) {
      bodyScrollRef.current.scrollTop = 0
    }
  }, [selectedWord, sentence?.id])

  if (!selectedWord) {
    return (
      <aside
        className={`hidden lg:flex flex-col items-center justify-center text-center p-8 rounded-2xl border backdrop-blur-xl h-full ${tCfg.panelClass}`}
      >
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 ${tCfg.accentSoftClass}`}>
          <Sparkles className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold">点击左侧单词查看解析</h3>
        <p className={`mt-1.5 text-xs leading-relaxed max-w-xs ${tCfg.mutedTextClass}`}>
          点击短文中的任意单词即可查看释义与用法，带下划线的单词已支持完整 5 板块精析。
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-1.5 max-w-xs">
          {detailedWords.slice(0, 8).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => onSelectDetailedWord(w)}
              className={`px-2.5 py-1 rounded-lg text-xs border transition cursor-pointer ${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
            >
              {w}
            </button>
          ))}
        </div>
      </aside>
    )
  }

  const displayWord = detail?.word ?? vocabNode?.word ?? selectedWord
  const phonetic = detail?.phonetic ?? vocabNode?.phonetic ?? ''
  const pos = detail?.pos ?? vocabNode?.pos ?? ''
  const meaning = detail?.meaning ?? vocabNode?.meaning ?? '语境辅助词'

  return (
    <aside
      aria-label="单词精析卡片"
      className={`
        fixed inset-x-0 bottom-0 z-40 rounded-t-2xl max-h-[80vh] flex flex-col min-h-0 overflow-hidden border shadow-2xl backdrop-blur-xl
        lg:static lg:z-auto lg:rounded-2xl lg:max-h-full lg:h-full lg:shadow-xl
        ${tCfg.panelSolidClass}
      `}
    >
      {/* Mobile handle */}
      <div className="flex justify-center pt-2 pb-1 lg:hidden">
        <div className={`w-10 h-1 rounded-full ${tCfg.isDark ? 'bg-white/20' : 'bg-black/15'}`} />
      </div>

      {/* 1. 单词信息 (Fixed Header) */}
      <div className={`px-4 sm:px-5 pt-3 lg:pt-4 pb-3.5 border-b shrink-0 ${tCfg.borderClass}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-extrabold tracking-tight">{displayWord}</h2>
              {detail && (
                <span
                  className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold"
                  style={{ backgroundColor: `${accent}24`, color: accent }}
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  已精析
                </span>
              )}
              {group && (
                <span
                  className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-medium"
                  style={{ backgroundColor: `${accent}18`, color: accent }}
                >
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
                  {group.name}
                </span>
              )}
            </div>

            <div className="mt-1.5 flex items-center gap-2 flex-wrap">
              {phonetic && (
                <span className={`text-sm font-mono ${tCfg.mutedTextClass}`}>{phonetic}</span>
              )}
              {pos && (
                <span className={`text-[11px] px-2 py-0.5 rounded-md font-medium ${tCfg.subtleBgClass}`}>
                  {pos}
                </span>
              )}
              <button
                type="button"
                onClick={() => speakWord(displayWord)}
                className={`inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full font-medium transition cursor-pointer hover:opacity-85 ${tCfg.accentSoftClass}`}
                title="点击朗读单词发音"
              >
                <Volume2 className="w-3.5 h-3.5" />
                发音
              </button>
              {vocabNode && (
                <button
                  type="button"
                  onClick={() => onJumpToGraph(vocabNode.id)}
                  className={`inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full border transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                  title="在知识图谱中定位该词"
                >
                  <Network className="w-3 h-3" />
                  图谱定位
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg transition cursor-pointer lg:hidden ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
            aria-label="关闭卡片"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-2.5 text-base font-semibold leading-snug">{meaning}</p>
      </div>

      {/* Scrollable Body */}
      <div
        ref={bodyScrollRef}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain thin-scrollbar px-4 sm:px-5 py-4 space-y-4"
      >
        {detail ? (
          <>
            {/* 2. 记忆口诀 */}
            <section
              className="rounded-xl p-3.5 border"
              style={{
                backgroundColor: `${accent}14`,
                borderColor: `${accent}38`,
              }}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold mb-1" style={{ color: accent }}>
                <Lightbulb className="w-3.5 h-3.5" />
                <span>记忆口诀</span>
              </div>
              <p className="text-sm font-semibold leading-relaxed">{detail.mnemonic}</p>
            </section>

            {/* 3. 句中状态 */}
            {(sentenceRole ?? detail.sentenceRole) && (
              <section className={`rounded-xl p-3.5 border ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                <div className="flex items-center gap-1.5 text-xs font-bold mb-2">
                  <BookMarked className="w-3.5 h-3.5" style={{ color: accent }} />
                  <span>句中状态</span>
                </div>

                {sentence && (
                  <p className={`text-xs leading-relaxed mb-2.5 pb-2.5 border-b ${tCfg.borderClass}`}>
                    {renderHighlightedSentence(sentence.en, displayWord, accent, tCfg.isDark)}
                  </p>
                )}

                {(() => {
                  const role = (sentenceRole ?? detail.sentenceRole)!
                  return (
                    <>
                      <div className="grid grid-cols-2 gap-2 text-xs mb-2.5">
                        <div className={`rounded-lg px-2.5 py-1.5 border ${tCfg.borderClass}`}>
                          <div className={`text-[10px] ${tCfg.mutedTextClass}`}>本句词性</div>
                          <div className="font-semibold mt-0.5">{role.posInSentence}</div>
                        </div>
                        <div className={`rounded-lg px-2.5 py-1.5 border ${tCfg.borderClass}`}>
                          <div className={`text-[10px] ${tCfg.mutedTextClass}`}>本句释义</div>
                          <div className="font-semibold mt-0.5">{role.meaningInSentence}</div>
                        </div>
                      </div>

                      <div className="space-y-1.5 text-xs leading-relaxed">
                        <div>
                          <span className={`font-semibold ${tCfg.mutedTextClass}`}>形态与成分：</span>
                          <span>{role.formStatus}</span>
                        </div>
                        <div>
                          <span className={`font-semibold ${tCfg.mutedTextClass}`}>句中搭配：</span>
                          <code
                            className="px-1.5 py-0.5 rounded font-mono text-[11px] font-semibold"
                            style={{ backgroundColor: `${accent}20`, color: accent }}
                          >
                            {role.collocation}
                          </code>
                        </div>
                        <p className={`pt-1 ${tCfg.mutedTextClass}`}>{role.grammarNote}</p>
                      </div>
                    </>
                  )
                })()}
              </section>
            )}

            {/* 4. 常见场景 */}
            <section>
              <div className="flex items-center gap-1.5 text-xs font-bold mb-2">
                <MessageSquareQuote className="w-3.5 h-3.5" style={{ color: accent }} />
                <span>常见场景</span>
              </div>
              <div className="space-y-2">
                {detail.scenarios.map((sc, i) => (
                  <div
                    key={i}
                    className={`rounded-xl p-3 border transition ${tCfg.subtleBgClass} ${tCfg.borderClass}`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-2 flex-wrap min-w-0">
                        <span className="text-xs font-bold" style={{ color: accent }}>
                          {sc.phrase}
                        </span>
                        <span className="text-xs font-medium">{sc.meaning}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => speakWord(sc.en)}
                        className={`p-1 rounded-md shrink-0 transition cursor-pointer ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
                        title="朗读例句"
                        aria-label="朗读例句"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="text-xs font-medium leading-relaxed">{sc.en}</div>
                    <div className={`text-[11px] mt-0.5 ${tCfg.mutedTextClass}`}>{sc.zh}</div>
                  </div>
                ))}
              </div>
            </section>

            {/* 5. 常见结构 */}
            <section>
              <div className="flex items-center gap-1.5 text-xs font-bold mb-2">
                <Blocks className="w-3.5 h-3.5" style={{ color: accent }} />
                <span>常见结构</span>
              </div>
              <div className={`rounded-xl border divide-y overflow-hidden ${tCfg.borderClass}`}>
                {detail.structures.map((st, i) => (
                  <div key={i} className={`px-3 py-2.5 ${tCfg.subtleBgClass}`}>
                    <div className="text-xs font-bold" style={{ color: accent }}>
                      {st.pattern}
                    </div>
                    <div className="mt-0.5 flex items-baseline justify-between gap-2 flex-wrap">
                      <span className="text-xs font-medium font-mono">{st.example}</span>
                      <span className={`text-[11px] ${tCfg.mutedTextClass}`}>{st.zh}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : (
          /* Graceful fallback for sentences 2..35 before their deep cards are authored */
          <div className="space-y-4">
            {sentence && (
              <section className={`rounded-xl p-3.5 border ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                <div className="text-xs font-bold mb-1.5">所在句子</div>
                <p className="text-xs leading-relaxed">
                  {renderHighlightedSentence(sentence.en, displayWord, accent, tCfg.isDark)}
                </p>
                <p className={`text-xs mt-1.5 ${tCfg.mutedTextClass}`}>{sentence.zh}</p>
              </section>
            )}

            <section className={`rounded-xl p-3.5 border border-dashed ${tCfg.borderClass}`}>
              <div className="text-xs font-semibold mb-1">精析内容待补充</div>
              <p className={`text-xs leading-relaxed ${tCfg.mutedTextClass}`}>
                当前已完成<strong>第 1 段</strong>全部单词的完整精析，可先点击下方示例词语或第 1 段任意词查看：
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {detailedWords.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onSelectDetailedWord(w)}
                    className={`px-2 py-1 rounded-lg text-xs font-medium border transition cursor-pointer ${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </aside>
  )
}
