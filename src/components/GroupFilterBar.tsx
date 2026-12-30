import { Bookmark } from 'lucide-react'
import { getThemeConfig, resolveGroupColor } from '../constants/themes'
import type { ThemeMode, VocabGroup } from '../types/vocab'

interface GroupFilterBarProps {
  groups: VocabGroup[]
  totalWords: number
  activeGroupId: string | null
  theme: ThemeMode
  newWordCount?: number
  knownWordCount?: number
  filterNewOnly?: boolean
  onToggleFilterNew?: () => void
  onSelectGroup: (groupId: string | null) => void
}

export function GroupFilterBar({
  groups,
  totalWords,
  activeGroupId,
  theme,
  newWordCount = 0,
  knownWordCount = 0,
  filterNewOnly = false,
  onToggleFilterNew,
  onSelectGroup,
}: GroupFilterBarProps) {
  const tCfg = getThemeConfig(theme)

  return (
    <nav aria-label="主题分组筛选" className="pointer-events-none relative z-20 w-full">
      <div className="relative">
        <div className="pointer-events-auto md:pointer-events-none flex items-center md:items-start gap-2 overflow-x-auto md:overflow-visible no-scrollbar py-1 pr-6 md:pr-0">
          <button
            type="button"
            onClick={() => onSelectGroup(null)}
            className={`pointer-events-auto shrink-0 px-2.5 py-1 rounded-full text-xs font-medium border backdrop-blur-md transition cursor-pointer ${
              activeGroupId === null && !filterNewOnly
                ? `${tCfg.accentBtnClass} border-transparent shadow-sm`
                : `${tCfg.panelClass} ${tCfg.hoverBgClass}`
            }`}
            title={`全部 ${groups.length} 组 · 共 ${totalWords} 词${knownWordCount > 0 ? ` · 已掌握 ${knownWordCount}` : ''}`}
          >
            全部 {totalWords}
          </button>

          {newWordCount > 0 && onToggleFilterNew && (
            <button
              type="button"
              onClick={onToggleFilterNew}
              style={
                filterNewOnly
                  ? {
                      backgroundColor: tCfg.isDark ? 'rgba(245, 158, 11, 0.22)' : 'rgba(217, 119, 6, 0.14)',
                      borderColor: tCfg.isDark ? 'rgba(251, 191, 36, 0.7)' : 'rgba(217, 119, 6, 0.6)',
                      color: tCfg.isDark ? '#FBBF24' : '#B45309',
                    }
                  : undefined
              }
              className={`pointer-events-auto shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border backdrop-blur-md transition cursor-pointer ${
                filterNewOnly ? 'font-semibold shadow-sm' : `${tCfg.panelClass} ${tCfg.hoverBgClass}`
              }`}
              title={filterNewOnly ? '点击取消生词高亮筛选' : `高亮本辑已标记的 ${newWordCount} 个生词`}
            >
              <Bookmark className={`w-3 h-3 ${filterNewOnly ? 'fill-current' : 'text-amber-500'}`} />
              <span>生词 {newWordCount}</span>
            </button>
          )}

          <div className="flex items-center gap-1.5 flex-nowrap md:flex-wrap min-w-0">
            {groups.map((g) => {
              const active = activeGroupId === g.id
              const accent = resolveGroupColor(g.id, g.color, theme)
              const shortName = g.shortName ?? g.name.slice(0, 2)
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onSelectGroup(active ? null : g.id)}
                  className={`pointer-events-auto shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border backdrop-blur-md transition cursor-pointer ${
                    active ? `${tCfg.pageTextClass} font-semibold shadow-sm` : `${tCfg.panelClass} ${tCfg.hoverBgClass}`
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: tCfg.isDark ? `${accent}24` : `${accent}16`,
                          borderColor: tCfg.isDark ? `${accent}88` : `${accent}70`,
                        }
                      : undefined
                  }
                  title={`${g.nameEn ? `${g.nameEn} · ${g.name}` : g.name}（中心词：${g.centerWordId} · 共 ${g.wordCount} 词）`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: accent }}
                  />
                  <span className="text-xs font-semibold">{g.centerWordId}</span>
                  <span className={`text-xs ${active ? 'opacity-90' : tCfg.mutedTextClass}`}>
                    {shortName}
                  </span>
                  <span className={`text-[11px] font-mono ${tCfg.mutedTextClass} ${active ? 'opacity-90' : 'opacity-75'}`}>
                    {g.wordCount}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
        <div
          aria-hidden="true"
          className="md:hidden pointer-events-none absolute inset-y-0 right-0 w-7"
          style={{
            background: `linear-gradient(to left, ${tCfg.swatchRing}, transparent)`,
          }}
        />
      </div>
    </nav>
  )
}
