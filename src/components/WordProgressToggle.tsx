import { Bookmark, CheckCircle2 } from 'lucide-react'
import { getThemeConfig } from '../constants/themes'
import type { WordLearningStatus } from '../types/progress'
import type { ThemeMode } from '../types/vocab'

interface WordProgressToggleProps {
  status: WordLearningStatus | null
  theme: ThemeMode
  onToggle: (targetStatus: WordLearningStatus) => void
}

export function WordProgressToggle({ status, theme, onToggle }: WordProgressToggleProps) {
  const tCfg = getThemeConfig(theme)
  const isNew = status === 'new'
  const isKnown = status === 'known'

  const newStyle = isNew
    ? {
        backgroundColor: tCfg.isDark ? 'rgba(245, 158, 11, 0.18)' : 'rgba(217, 119, 6, 0.12)',
        borderColor: tCfg.isDark ? 'rgba(251, 191, 36, 0.55)' : 'rgba(217, 119, 6, 0.45)',
        color: tCfg.isDark ? '#FBBF24' : '#B45309',
      }
    : undefined

  const knownStyle = isKnown
    ? {
        backgroundColor: tCfg.isDark ? 'rgba(34, 197, 94, 0.18)' : 'rgba(22, 163, 74, 0.12)',
        borderColor: tCfg.isDark ? 'rgba(74, 222, 128, 0.55)' : 'rgba(22, 163, 74, 0.45)',
        color: tCfg.isDark ? '#4ADE80' : '#15803D',
      }
    : undefined

  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label="词汇学习状态">
      <button
        type="button"
        onClick={() => onToggle('new')}
        aria-pressed={isNew}
        style={newStyle}
        className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full border transition cursor-pointer ${
          isNew ? 'font-semibold' : `${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
        }`}
        title={isNew ? '已标为生词（再次点击取消）' : '标为生词（跨词库共享）'}
      >
        <Bookmark className={`w-3 h-3 ${isNew ? 'fill-current' : ''}`} />
        <span>生词</span>
      </button>

      <button
        type="button"
        onClick={() => onToggle('known')}
        aria-pressed={isKnown}
        style={knownStyle}
        className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full border transition cursor-pointer ${
          isKnown
            ? 'font-semibold'
            : `${tCfg.borderClass} ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
        }`}
        title={isKnown ? '已掌握（再次点击取消）' : '标为已掌握（跨词库共享）'}
      >
        <CheckCircle2 className="w-3 h-3" />
        <span>已掌握</span>
      </button>
    </div>
  )
}
