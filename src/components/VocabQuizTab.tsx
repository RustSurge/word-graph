import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Headphones,
  HelpCircle,
  Keyboard,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react'
import { formatDeckFraction } from '../constants/decks'
import { getThemeConfig, resolveMeaningRows } from '../constants/themes'
import {
  buildMeaningQuizOptions,
  shuffleItems,
  speakWord,
  stopSpeaking,
  useActiveSpeechKey,
  type DeckSearchEntry,
  type MeaningQuizChoice,
  type ResolvedProgressWord,
  type SpeechAccent,
} from '../services/vocabService'
import type { WordLearningStatus } from '../types/progress'
import type { ThemeMode } from '../types/vocab'

type QuizKind = 'choice' | 'dictation'

interface QuizRecord {
  item: ResolvedProgressWord
  correct: boolean
  userAnswer: string
}

interface VocabQuizTabProps {
  sourceItems: ResolvedProgressWord[]
  entries: DeckSearchEntry[]
  theme: ThemeMode
  initialQuizKind?: QuizKind
  onSetWordStatus: (wordKey: string, nextStatus: WordLearningStatus | null) => void
  onBackToList: () => void
}

function normalizeSpelling(raw: string): string {
  return raw.trim().toLowerCase().replace(/['’]/g, "'").replace(/\s+/g, ' ')
}

export function VocabQuizTab({
  sourceItems,
  entries,
  theme,
  initialQuizKind = 'choice',
  onSetWordStatus,
  onBackToList,
}: VocabQuizTabProps) {
  const [quizKind, setQuizKind] = useState<QuizKind>(initialQuizKind)
  const [queue, setQueue] = useState<ResolvedProgressWord[]>([])
  const [idx, setIdx] = useState(0)
  const [autoMarkKnown, setAutoMarkKnown] = useState(true)
  const [records, setRecords] = useState<QuizRecord[]>([])
  const [roundId, setRoundId] = useState(0)

  // 4-choice state
  const [pickedChoiceIdx, setPickedChoiceIdx] = useState<number | null>(null)

  // Dictation state
  const [typedWord, setTypedWord] = useState('')
  const [dictationSubmitted, setDictationSubmitted] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const dictationInputRef = useRef<HTMLInputElement | null>(null)
  const dictationNextBtnRef = useRef<HTMLButtonElement | null>(null)

  const activeSpeechKey = useActiveSpeechKey()
  const tCfg = getThemeConfig(theme)

  const eligibleSource = useMemo(() => {
    if (quizKind === 'choice') {
      return sourceItems.filter((item) => item.meaning.trim().length > 0)
    }
    return sourceItems
  }, [sourceItems, quizKind])

  const startRound = (kind: QuizKind = quizKind) => {
    stopSpeaking()
    const base =
      kind === 'choice'
        ? sourceItems.filter((item) => item.meaning.trim().length > 0)
        : sourceItems
    const nextQueue = shuffleItems(base).slice(0, 20)
    setQueue(nextQueue)
    setIdx(0)
    setRecords([])
    setPickedChoiceIdx(null)
    setTypedWord('')
    setDictationSubmitted(false)
    setShowHint(false)
    setRoundId((r) => r + 1)
  }

  useEffect(() => {
    setQuizKind(initialQuizKind)
  }, [initialQuizKind])

  useEffect(() => {
    startRound(quizKind)
    // Intentionally initialize round when switching quizKind or opening empty queue
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quizKind])

  useEffect(() => {
    return () => {
      stopSpeaking()
    }
  }, [])

  const currentItem = queue[idx] ?? null
  const isFinished = queue.length > 0 && idx >= queue.length

  const choiceOptions: MeaningQuizChoice[] = useMemo(() => {
    if (!currentItem || quizKind !== 'choice') return []
    return buildMeaningQuizOptions(currentItem, entries, 4)
  }, [currentItem, entries, quizKind])

  // Auto-speak target word in dictation mode & focus input
  useEffect(() => {
    if (!currentItem || isFinished) return
    if (quizKind === 'dictation') {
      const key = `vocab-quiz:${currentItem.wordKey}:us`
      const timer = window.setTimeout(() => {
        speakWord(currentItem.word, key, 'us')
        dictationInputRef.current?.focus()
      }, 90)
      return () => window.clearTimeout(timer)
    }
  }, [currentItem, idx, roundId, isFinished, quizKind])

  const recordOutcome = useCallback(
    (item: ResolvedProgressWord, correct: boolean, userAnswer: string) => {
      if (!correct) {
        onSetWordStatus(item.wordKey, 'new')
      } else if (autoMarkKnown) {
        onSetWordStatus(item.wordKey, 'known')
      }
      setRecords((prev) => [...prev, { item, correct, userAnswer }])
    },
    [autoMarkKnown, onSetWordStatus]
  )

  const handlePickChoice = useCallback(
    (cIdx: number) => {
      if (!currentItem || pickedChoiceIdx !== null) return
      const choice = choiceOptions[cIdx]
      if (!choice) return
      setPickedChoiceIdx(cIdx)
      recordOutcome(currentItem, choice.isCorrect, choice.meaning)
    },
    [currentItem, pickedChoiceIdx, choiceOptions, recordOutcome]
  )

  const handleDictationSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!currentItem) return
    if (dictationSubmitted) {
      handleNext()
      return
    }
    const clean = normalizeSpelling(typedWord)
    if (!clean) return
    const expected = normalizeSpelling(currentItem.word)
    setDictationSubmitted(true)
    recordOutcome(currentItem, clean === expected, typedWord.trim())
  }

  const handleDictationGiveUp = () => {
    if (!currentItem || dictationSubmitted) return
    setDictationSubmitted(true)
    recordOutcome(currentItem, false, typedWord.trim() || '（未作答）')
  }

  useEffect(() => {
    if (quizKind === 'dictation' && dictationSubmitted) {
      const timer = window.setTimeout(() => dictationNextBtnRef.current?.focus(), 20)
      return () => window.clearTimeout(timer)
    }
  }, [quizKind, dictationSubmitted])

  const handleNext = useCallback(() => {
    stopSpeaking()
    setPickedChoiceIdx(null)
    setTypedWord('')
    setDictationSubmitted(false)
    setShowHint(false)
    setIdx((v) => v + 1)
  }, [])

  // Keyboard shortcuts for 4-choice (1-4 pick option, Enter/Space next after answer)
  useEffect(() => {
    if (!currentItem || isFinished || quizKind !== 'choice') return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if (pickedChoiceIdx === null) {
        const n = Number(e.key)
        if (n >= 1 && n <= choiceOptions.length) {
          e.preventDefault()
          if (!e.repeat) handlePickChoice(n - 1)
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (e.target instanceof HTMLButtonElement) return
        e.preventDefault()
        if (!e.repeat) handleNext()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [currentItem, isFinished, quizKind, pickedChoiceIdx, choiceOptions.length, handlePickChoice, handleNext])

  if (eligibleSource.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center px-4">
        <p className="text-sm font-semibold">当前筛选范围内没有可测验的词汇</p>
        <p className={`mt-1 text-xs max-w-sm ${tCfg.mutedTextClass}`}>
          切换筛选条件（如「全部」或包含释义的词库词条）后再开始测验。
        </p>
        <button
          type="button"
          onClick={onBackToList}
          className={`mt-4 px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
        >
          返回词汇列表
        </button>
      </div>
    )
  }

  const renderAudioBtn = (word: string, accent: SpeechAccent, label: string) => {
    const key = `vocab-quiz:${word.toLowerCase()}:${accent}`
    const playing = activeSpeechKey === key
    return (
      <button
        type="button"
        onClick={() => speakWord(word, key, accent)}
        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs font-medium transition cursor-pointer ${
          playing
            ? tCfg.accentSoftClass
            : `${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
        }`}
      >
        <Volume2 className={`w-3.5 h-3.5 ${playing ? 'animate-pulse' : ''}`} />
        <span>{label}</span>
      </button>
    )
  }

  return (
    <div className="h-full flex flex-col gap-4 max-w-xl mx-auto">
      {/* Quiz Top Controls */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className={`flex items-center p-0.5 rounded-xl border text-xs ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
          <button
            type="button"
            onClick={() => setQuizKind('choice')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
              quizKind === 'choice' ? tCfg.accentSoftClass : tCfg.mutedTextClass
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>词义四选一</span>
          </button>
          <button
            type="button"
            onClick={() => setQuizKind('dictation')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
              quizKind === 'dictation' ? tCfg.accentSoftClass : tCfg.mutedTextClass
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>听音拼写</span>
          </button>
        </div>

        <label className={`inline-flex items-center gap-1.5 text-[11px] cursor-pointer select-none ${tCfg.mutedTextClass}`}>
          <input
            type="checkbox"
            checked={autoMarkKnown}
            onChange={(e) => setAutoMarkKnown(e.target.checked)}
            className="accent-current rounded cursor-pointer"
          />
          <span>答对自动标为已掌握</span>
        </label>
      </div>

      {isFinished ? (
        (() => {
          const correctCount = records.filter((r) => r.correct).length
          const wrongRecords = records.filter((r) => !r.correct)
          const accuracy = records.length > 0 ? Math.round((correctCount / records.length) * 100) : 0
          return (
            <div className={`flex-1 rounded-2xl border p-5 sm:p-6 flex flex-col justify-between gap-4 ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
              <div className="text-center">
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center mx-auto mb-2.5"
                  style={{
                    backgroundColor: tCfg.isDark ? 'rgba(34, 197, 94, 0.16)' : 'rgba(22, 163, 74, 0.12)',
                    color: tCfg.isDark ? '#4ADE80' : '#16A34A',
                  }}
                >
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold">
                  {quizKind === 'choice' ? '词义四选一' : '听音拼写'}测验完成 · 正确率 {accuracy}%
                </h3>
                <p className={`mt-1 text-xs ${tCfg.mutedTextClass}`}>
                  共测验 {records.length} 题 · 答对{' '}
                  <span className="font-mono font-bold text-emerald-500">{correctCount}</span> 题 · 答错{' '}
                  <span className="font-mono font-bold text-rose-500">{wrongRecords.length}</span> 题
                  {wrongRecords.length > 0 ? '（错词已自动保留在生词本）' : ''}
                </p>
              </div>

              {wrongRecords.length > 0 && (
                <div className="max-h-44 overflow-y-auto thin-scrollbar space-y-1.5">
                  <div className={`text-[11px] font-semibold ${tCfg.mutedTextClass}`}>本轮错词速览：</div>
                  {wrongRecords.map(({ item }) => (
                    <div
                      key={item.wordKey}
                      className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${tCfg.borderClass}`}
                    >
                      <span className="font-bold">{item.word}</span>
                      <span className={`truncate ${tCfg.mutedTextClass}`}>{item.meaning || '暂无释义'}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => startRound(quizKind)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${tCfg.accentBtnClass}`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>再抽一轮</span>
                </button>
                <button
                  type="button"
                  onClick={onBackToList}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                >
                  返回词汇列表
                </button>
              </div>
            </div>
          )
        })()
      ) : currentItem ? (
        <div className="flex-1 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between text-xs">
            <span className={`font-mono ${tCfg.mutedTextClass}`}>
              第 {idx + 1} / {queue.length} 题
            </span>
            {currentItem.primaryOccurrence && (
              <span className={`font-mono text-[11px] ${tCfg.mutedTextClass}`}>
                {currentItem.primaryOccurrence.deck.shortSeries} ·{' '}
                {formatDeckFraction(currentItem.primaryOccurrence.deck)}
              </span>
            )}
          </div>

          {quizKind === 'choice' ? (
            <div className="flex-1 flex flex-col justify-center gap-4">
              <div className={`rounded-2xl border p-5 text-center ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  {currentItem.word}
                </h3>
                {(currentItem.phoneticUs ?? currentItem.phonetic) && (
                  <p className={`mt-1 text-xs font-mono ${tCfg.mutedTextClass}`}>
                    {currentItem.phoneticUs ?? currentItem.phonetic}
                  </p>
                )}
                <div className="mt-3 flex items-center justify-center gap-2">
                  {renderAudioBtn(currentItem.word, 'us', '美音')}
                  {renderAudioBtn(currentItem.word, 'uk', '英音')}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {choiceOptions.map((opt, cIdx) => {
                  const answered = pickedChoiceIdx !== null
                  const isPicked = pickedChoiceIdx === cIdx
                  const highlightCorrect = answered && opt.isCorrect
                  const highlightWrong = answered && isPicked && !opt.isCorrect
                  return (
                    <button
                      key={opt.wordKey}
                      type="button"
                      disabled={answered}
                      onClick={() => handlePickChoice(cIdx)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm flex items-center justify-between gap-2 transition cursor-pointer disabled:cursor-default ${
                        highlightCorrect
                          ? 'bg-emerald-500/15 border-emerald-500/50 font-semibold'
                          : highlightWrong
                            ? 'bg-rose-500/15 border-rose-500/50'
                            : `${tCfg.subtleBgClass} ${tCfg.borderClass} ${!answered ? tCfg.hoverBgClass : 'opacity-65'}`
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span className={`font-mono text-xs opacity-65 shrink-0`}>
                          {cIdx + 1}.
                        </span>
                        <span className="truncate">{opt.meaning}</span>
                      </span>
                      {highlightCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                      {highlightWrong && <XCircle className="w-4 h-4 text-rose-500 shrink-0" />}
                    </button>
                  )
                })}
              </div>

              {pickedChoiceIdx !== null && (
                <button
                  type="button"
                  onClick={handleNext}
                  className={`w-full py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${tCfg.accentBtnClass}`}
                >
                  <span>{idx + 1 >= queue.length ? '查看测验结果' : '下一题 (Enter)'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            <form onSubmit={handleDictationSubmit} className="flex-1 flex flex-col justify-center gap-4">
              <div className={`rounded-2xl border p-5 sm:p-6 text-center space-y-3 ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                <div className="flex items-center justify-center gap-2">
                  <Headphones className="w-4 h-4" style={{ color: tCfg.swatch }} />
                  <span className={`text-xs font-medium ${tCfg.mutedTextClass}`}>
                    听读音并拼写出英文单词
                  </span>
                </div>

                <div className="flex items-center justify-center gap-2">
                  {renderAudioBtn(currentItem.word, 'us', '再听美音')}
                  {renderAudioBtn(currentItem.word, 'uk', '再听英音')}
                </div>

                {currentItem.meaning && (
                  <p className="text-sm font-medium pt-1">
                    {resolveMeaningRows(currentItem.meanings, currentItem.pos, currentItem.meaning)
                      .map((r) => (r.pos ? `${r.pos} ${r.def}` : r.def))
                      .join(' · ')}
                  </p>
                )}

                {showHint && !dictationSubmitted && (
                  <p className={`text-xs font-mono ${tCfg.mutedTextClass}`}>
                    首字母提示：{currentItem.word.slice(0, 1)}
                    {currentItem.word.slice(1).replace(/[A-Za-z]/g, '_')}（共 {currentItem.word.length} 字符）
                  </p>
                )}
              </div>

              <div className="space-y-2.5">
                <input
                  ref={dictationInputRef}
                  type="text"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  readOnly={dictationSubmitted}
                  value={typedWord}
                  onChange={(e) => setTypedWord(e.target.value)}
                  placeholder="输入听到的英文单词，按 Enter 检查..."
                  className={`w-full px-4 py-3 rounded-xl border text-center font-mono text-base outline-none transition bg-transparent ${tCfg.borderClass} focus:border-current ${
                    dictationSubmitted ? 'opacity-75' : ''
                  }`}
                />

                {dictationSubmitted && (() => {
                  const isCorrect =
                    normalizeSpelling(typedWord) === normalizeSpelling(currentItem.word)
                  return (
                    <div
                      className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                        isCorrect
                          ? 'bg-emerald-500/12 border-emerald-500/35'
                          : 'bg-rose-500/12 border-rose-500/35'
                      }`}
                    >
                      <span>
                        正确拼写：<strong className="font-mono text-sm">{currentItem.word}</strong>
                        {(currentItem.phoneticUs ?? currentItem.phonetic)
                          ? ` ${currentItem.phoneticUs ?? currentItem.phonetic}`
                          : ''}
                      </span>
                      {isCorrect ? (
                        <span className={tCfg.isDark ? 'text-emerald-400 font-semibold' : 'text-emerald-600 font-semibold'}>
                          拼写正确
                        </span>
                      ) : (
                        <span className="text-rose-500 font-semibold">已加入错词复习</span>
                      )}
                    </div>
                  )
                })()}
              </div>

              <div className="flex items-center gap-2">
                {!dictationSubmitted ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowHint(true)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass} ${tCfg.mutedTextClass}`}
                    >
                      提示首字母
                    </button>
                    <button
                      type="button"
                      onClick={handleDictationGiveUp}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass} ${tCfg.mutedTextClass}`}
                    >
                      不会/看答案
                    </button>
                    <button
                      type="submit"
                      disabled={!typedWord.trim()}
                      className={`flex-1 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-45 ${tCfg.accentBtnClass}`}
                    >
                      提交检查 (Enter)
                    </button>
                  </>
                ) : (
                  <button
                    ref={dictationNextBtnRef}
                    type="button"
                    onClick={handleNext}
                    className={`w-full py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${tCfg.accentBtnClass}`}
                  >
                    <span>{idx + 1 >= queue.length ? '查看测验结果' : '下一题 (Enter)'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      ) : null}
    </div>
  )
}
