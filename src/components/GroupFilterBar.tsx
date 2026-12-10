import { getThemeConfig, resolveGroupColor } from '../constants/themes'
import type { ThemeMode, VocabGroup } from '../types/vocab'

interface GroupFilterBarProps {
  groups: VocabGroup[]
  totalWords: number
  activeGroupId: string | null
  theme: ThemeMode
  onSelectGroup: (groupId: string | null) => void
}

export function GroupFilterBar({
  groups,
  totalWords,
  activeGroupId,
  theme,
  onSelectGroup,
}: GroupFilterBarProps) {
  const tCfg = getThemeConfig(theme)

  return (
    <nav
      aria-label="主题分组筛选"
      className="pointer-events-none fixed top-[68px] md:top-[72px] inset-x-0 z-20 px-3 md:px-4"
    >
      <div className="mx-auto max-w-6xl">
        <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          <button
            type="button"
            onClick={() => onSelectGroup(null)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium border backdrop-blur-md transition cursor-pointer ${
              activeGroupId === null
                ? `${tCfg.accentBtnClass} border-transparent shadow-md`
                : `${tCfg.panelClass} ${tCfg.hoverBgClass}`
            }`}
          >
            全部 ({totalWords})
          </button>

          {groups.map((g) => {
            const active = activeGroupId === g.id
            const accent = resolveGroupColor(g.id, g.color, theme)
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onSelectGroup(active ? null : g.id)}
                className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border backdrop-blur-md transition cursor-pointer ${
                  active
                    ? tCfg.isDark
                      ? 'text-slate-950 font-semibold shadow-md'
                      : 'text-slate-900 font-semibold shadow-md'
                    : `${tCfg.panelClass} ${tCfg.hoverBgClass}`
                }`}
                style={
                  active
                    ? tCfg.isDark
                      ? { backgroundColor: accent, borderColor: accent }
                      : { backgroundColor: `${accent}2E`, borderColor: accent }
                    : undefined
                }
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: active && tCfg.isDark ? '#0B1020' : accent }}
                />
                <span>{g.name}</span>
                <span
                  className={`text-[10px] ${
                    active
                      ? tCfg.isDark
                        ? 'text-slate-900/75'
                        : 'text-slate-700'
                      : tCfg.mutedTextClass
                  }`}
                >
                  {g.centerWordId} · {g.wordCount}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
