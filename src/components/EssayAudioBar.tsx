import { Pause, Play, Repeat1, SkipBack, SkipForward, X } from 'lucide-react'
import { getThemeConfig } from '../constants/themes'
import {
  SPEECH_RATE_OPTIONS,
  type PlaybackScope,
  type SpeechAccent,
  type SpeechRate,
} from '../services/vocabService'
import type { ThemeMode } from '../types/vocab'

interface EssayAudioBarProps {
  theme: ThemeMode
  status: 'playing' | 'paused'
  scope: PlaybackScope
  currentIndex: number
  totalCount: number
  chapterLabel?: string
  rate: SpeechRate
  accent: SpeechAccent
  loopSentence: boolean
  errorMessage?: string | null
  onTogglePlayPause: () => void
  onPrev: () => void
  onNext: () => void
  onChangeRate: (rate: SpeechRate) => void
  onChangeAccent: (accent: SpeechAccent) => void
  onToggleLoop: () => void
  onStop: () => void
}

function formatRateLabel(rate: SpeechRate): string {
  return rate === 1 ? '1.0x' : `${rate}x`
}

export function EssayAudioBar({
  theme,
  status,
  scope,
  currentIndex,
  totalCount,
  chapterLabel,
  rate,
  accent,
  loopSentence,
  errorMessage,
  onTogglePlayPause,
  onPrev,
  onNext,
  onChangeRate,
  onChangeAccent,
  onToggleLoop,
  onStop,
}: EssayAudioBarProps) {
  const tCfg = getThemeConfig(theme)
  const isPlaying = status === 'playing'

  return (
    <div
      role="region"
      aria-label="短文连续朗读控制栏"
      className={`shrink-0 px-4 sm:px-6 md:px-7 py-2 border-t flex flex-wrap items-center justify-between gap-2 text-xs ${tCfg.subtleBgClass} ${tCfg.borderClass}`}
    >
      {/* Left: Transport controls + progress */}
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          disabled={currentIndex <= 0}
          onClick={onPrev}
          className={`p-1.5 rounded-lg border transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
          title="上一句"
          aria-label="上一句"
        >
          <SkipBack className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onTogglePlayPause}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold transition cursor-pointer hover:opacity-90 ${tCfg.accentBtnClass}`}
          title={isPlaying ? '暂停朗读 (Space)' : '继续朗读 (Space)'}
          aria-label={isPlaying ? '暂停朗读' : '继续朗读'}
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isPlaying ? '暂停' : '继续'}</span>
        </button>

        <button
          type="button"
          disabled={currentIndex >= totalCount - 1}
          onClick={onNext}
          className={`p-1.5 rounded-lg border transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
          title="下一句"
          aria-label="下一句"
        >
          <SkipForward className="w-3.5 h-3.5" />
        </button>

        <div className="ml-1 flex items-center gap-1.5 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${isPlaying ? 'animate-pulse' : 'opacity-45'}`}
            style={{ backgroundColor: tCfg.swatch }}
            aria-hidden="true"
          />
          <span className="font-mono text-[11px] font-semibold tabular-nums shrink-0">
            第 {currentIndex + 1} / {totalCount} 句
          </span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 ${
              loopSentence
                ? tCfg.accentSoftClass
                : `border ${tCfg.borderClass} ${tCfg.mutedTextClass}`
            }`}
          >
            {scope === 'para'
              ? loopSentence
                ? '本段 · 循环'
                : '本段'
              : scope === 'plan'
                ? loopSentence
                  ? '今日 · 循环'
                  : '今日'
                : loopSentence
                  ? '全篇 · 循环'
                  : '全篇'}
          </span>
          {chapterLabel && (
            <span className={`hidden xl:inline text-[11px] truncate max-w-[160px] ${tCfg.mutedTextClass}`}>
              · {chapterLabel}
            </span>
          )}
        </div>
      </div>

      {/* Right: Speed, accent, single-sentence loop, close */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <div
          role="group"
          aria-label="朗读语速"
          className={`inline-flex items-center p-0.5 rounded-lg border ${tCfg.borderClass}`}
        >
          {SPEECH_RATE_OPTIONS.map((opt) => {
            const active = opt === rate
            return (
              <button
                key={opt}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeRate(opt)}
                className={`px-1.5 py-0.5 rounded-md font-mono text-[11px] font-medium transition cursor-pointer ${
                  active ? tCfg.accentSoftClass : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                }`}
                title={`切换语速至 ${formatRateLabel(opt)}`}
              >
                {formatRateLabel(opt)}
              </button>
            )
          })}
        </div>

        <div
          role="group"
          aria-label="朗读口音"
          className={`inline-flex items-center p-0.5 rounded-lg border ${tCfg.borderClass}`}
        >
          {(['us', 'uk'] as const).map((opt) => {
            const active = opt === accent
            return (
              <button
                key={opt}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeAccent(opt)}
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-semibold transition cursor-pointer ${
                  active ? tCfg.accentSoftClass : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
                }`}
                title={opt === 'us' ? '切换为美式发音' : '切换为英式发音'}
              >
                {opt === 'us' ? '美' : '英'}
              </button>
            )
          })}
        </div>

        <button
          type="button"
          aria-pressed={loopSentence}
          onClick={onToggleLoop}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
            loopSentence
              ? `${tCfg.accentSoftClass} border-transparent font-semibold`
              : `${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
          }`}
          title={loopSentence ? '已开启单句循环复读（点击关闭）' : '开启单句循环复读'}
        >
          <Repeat1 className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">单句循环</span>
        </button>

        <button
          type="button"
          onClick={onStop}
          className={`p-1 rounded-lg border transition cursor-pointer ${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
          title="停止并关闭播放器"
          aria-label="停止并关闭播放器"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {errorMessage && (
        <div role="status" className="w-full text-[11px] text-rose-500 leading-snug">
          {errorMessage}
        </div>
      )}
    </div>
  )
}
