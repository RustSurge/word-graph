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
  const isDark = theme === 'dark'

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
                ? 'bg-indigo-500 text-white border-indigo-400 shadow-md'
                : isDark
                  ? 'bg-slate-900/80 border-slate-700/70 text-slate-300 hover:bg-slate-800'
                  : 'bg-white/85 border-slate-200 text-slate-700 hover:bg-white'
            }`}
          >
            全部 ({totalWords})
          </button>

          {groups.map((g) => {
            const active = activeGroupId === g.id
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onSelectGroup(active ? null : g.id)}
                className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border backdrop-blur-md transition cursor-pointer ${
                  active
                    ? 'text-white shadow-md'
                    : isDark
                      ? 'bg-slate-900/80 border-slate-700/70 text-slate-300 hover:bg-slate-800'
                      : 'bg-white/85 border-slate-200 text-slate-700 hover:bg-white'
                }`}
                style={
                  active
                    ? { backgroundColor: g.color, borderColor: g.color }
                    : undefined
                }
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: active ? '#FFFFFF' : g.color }}
                />
                <span>{g.name}</span>
                <span className={`text-[10px] ${active ? 'text-white/85' : isDark ? 'text-slate-400' : 'text-slate-500'}`}>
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
