import type { ReactNode } from 'react'
import { Volume2, X } from 'lucide-react'
import { getThemeConfig, resolveMeaningRows } from '../constants/themes'
import { speakWord, useActiveSpeechKey, type SpeechAccent } from '../services/vocabService'
import type { WordLearningStatus } from '../types/progress'
import type { PosMeaningItem, ThemeMode } from '../types/vocab'
import { WordProgressToggle } from './WordProgressToggle'

interface WordCardHeaderProps {
  word: string
  phoneticUs?: string
  phoneticUk?: string
  fallbackPhonetic?: string
  meanings?: PosMeaningItem[]
  fallbackPos?: string
  fallbackMeaning?: string
  theme: ThemeMode
  speechScope: string
  progressStatus?: WordLearningStatus | null
  onToggleProgress?: (targetStatus: WordLearningStatus) => void
  badge?: ReactNode
  actionButton?: ReactNode
  footer?: ReactNode
  onClose?: () => void
  /** If true, close button only renders on mobile (< lg); used by docked Essay side panel */
  closeButtonMobileOnly?: boolean
  /** Responsive horizontal/top padding override */
  className?: string
}

export function WordCardHeader({
  word,
  phoneticUs,
  phoneticUk,
  fallbackPhonetic,
  meanings,
  fallbackPos,
  fallbackMeaning,
  theme,
  speechScope,
  progressStatus = null,
  onToggleProgress,
  badge,
  actionButton,
  footer,
  onClose,
  closeButtonMobileOnly = false,
  className = 'px-4 sm:px-5 pt-3 lg:pt-4 pb-3.5',
}: WordCardHeaderProps) {
  const tCfg = getThemeConfig(theme)
  const activeSpeechKey = useActiveSpeechKey()

  const usIpa = phoneticUs ?? fallbackPhonetic ?? ''
  const ukIpa = phoneticUk ?? fallbackPhonetic ?? ''
  const lowerWord = word.toLowerCase()

  const meaningRows: PosMeaningItem[] = resolveMeaningRows(meanings, fallbackPos, fallbackMeaning)

  const renderAccentPill = (accent: SpeechAccent, label: string, ipa: string) => {
    const key = `${speechScope}:${lowerWord}:${accent}`
    const isSpeaking = activeSpeechKey === key
    return (
      <span
        className={`inline-flex items-center gap-1.5 pl-2.5 pr-1 py-0.5 rounded-full border text-xs ${tCfg.subtleBgClass} ${tCfg.borderClass}`}
      >
        {ipa && (
          <span className={`font-mono text-xs leading-none select-text ${tCfg.mutedTextClass}`}>
            {ipa}
          </span>
        )}
        <button
          type="button"
          onClick={() => speakWord(word, key, accent)}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
            isSpeaking ? tCfg.accentBtnClass : `${tCfg.accentSoftClass} hover:opacity-85`
          }`}
          title={isSpeaking ? `点击停止${label}式发音` : `点击播放${label}式发音`}
          aria-label={`${label}式发音 ${ipa}`}
        >
          <Volume2 className={`w-3 h-3 shrink-0 ${isSpeaking ? 'animate-pulse' : ''}`} />
          <span>{label}</span>
        </button>
      </span>
    )
  }

  return (
    <div className={`${className} border-b shrink-0 ${tCfg.borderClass}`}>
      {/* Row 1: Word + optional badge on left, action + close on right */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <h2 className="text-2xl font-extrabold tracking-tight leading-none pt-0.5 break-words">{word}</h2>
          {badge}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {actionButton}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                closeButtonMobileOnly ? 'lg:hidden' : ''
              } ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
              aria-label="关闭卡片"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Row 2: US & UK side-by-side clickable pronunciation pills (Layout A) */}
      <div className="mt-2.5 flex items-center gap-2 flex-wrap">
        {renderAccentPill('us', '美', usIpa)}
        {renderAccentPill('uk', '英', ukIpa)}
      </div>

      {onToggleProgress && (
        <div className="mt-2.5">
          <WordProgressToggle status={progressStatus} theme={theme} onToggle={onToggleProgress} />
        </div>
      )}

      {/* Row 3: POS-aligned Chinese meanings (one row per POS, Chinese semicolon '；') */}
      {meaningRows.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {meaningRows.map((item, idx) =>
            item.pos ? (
              <div
                key={`${item.pos}-${idx}`}
                className="grid grid-cols-[48px_minmax(0,1fr)] items-baseline gap-2 text-sm leading-snug"
              >
                <span
                  className={`font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded-md text-center leading-tight ${tCfg.subtleBgClass} ${tCfg.mutedTextClass}`}
                >
                  {item.pos}
                </span>
                <span className="font-medium break-words">{item.def}</span>
              </div>
            ) : (
              <p key={idx} className="text-sm font-medium leading-snug">
                {item.def}
              </p>
            )
          )}
        </div>
      )}

      {footer}
    </div>
  )
}
