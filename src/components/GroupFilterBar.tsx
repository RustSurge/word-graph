import { getThemeConfig, resolveGroupColor } from '../constants/themes'
import type { ThemeMode, VocabGroup } from '../types/vocab'

interface GroupFilterBarProps {
  groups: VocabGroup[]
  totalWords: number
  activeGroupId: string | null
  theme: ThemeMode
  onSelectGroup: (groupId: string | null) => void
}

const SHORT_GROUP_LABELS: Record<string, string> = {
  g_people: '人物',
  g_study: '教育',
  g_work: '工作',
  g_health: '健康',
  g_time: '时间',
  g_action: '动作',
  g_mind: '思维',
  g_quality: '性质',
  g_pronoun: '指代',
  g_grammar: '连接',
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
      className="pointer-events-none fixed top-[64px] md:top-[68px] inset-x-0 z-20 px-3 md:px-5"
    >
      <div className="mx-auto max-w-7xl">
        <div className="pointer-events-auto md:pointer-events-none flex items-center md:items-start gap-2 overflow-x-auto md:overflow-visible no-scrollbar py-1">
          <button
            type="button"
            onClick={() => onSelectGroup(null)}
            className={`pointer-events-auto shrink-0 px-2.5 py-1 rounded-full text-xs font-medium border backdrop-blur-md transition cursor-pointer ${
              activeGroupId === null
                ? `${tCfg.accentBtnClass} border-transparent shadow-sm`
                : `${tCfg.panelClass} ${tCfg.hoverBgClass}`
            }`}
            title={`全部 ${groups.length} 组 · 共 ${totalWords} 词`}
          >
            全部 {totalWords}
          </button>

          <div className="flex items-center gap-1.5 flex-nowrap md:flex-wrap min-w-0">
            {groups.map((g) => {
              const active = activeGroupId === g.id
              const accent = resolveGroupColor(g.id, g.color, theme)
              const shortName = SHORT_GROUP_LABELS[g.id] ?? g.name.slice(0, 2)
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onSelectGroup(active ? null : g.id)}
                  className={`pointer-events-auto shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border backdrop-blur-md transition cursor-pointer ${
                    active
                      ? tCfg.isDark
                        ? 'text-slate-950 font-semibold shadow-sm'
                        : 'text-slate-900 font-semibold shadow-sm'
                      : `${tCfg.panelClass} ${tCfg.hoverBgClass}`
                  }`}
                  style={
                    active
                      ? tCfg.isDark
                        ? { backgroundColor: accent, borderColor: accent }
                        : { backgroundColor: `${accent}2E`, borderColor: accent }
                      : undefined
                  }
                  title={`${g.nameEn} · ${g.name}（中心词：${g.centerWordId} · 共 ${g.wordCount} 词）`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: active && tCfg.isDark ? '#0B1020' : accent }}
                  />
                  <span className="text-xs font-semibold">{g.centerWordId}</span>
                  <span
                    className={`text-xs ${
                      active
                        ? tCfg.isDark
                          ? 'text-slate-900/85'
                          : 'text-slate-800'
                        : tCfg.mutedTextClass
                    }`}
                  >
                    {shortName}
                  </span>
                  <span
                    className={`text-[11px] font-mono ${
                      active
                        ? tCfg.isDark
                          ? 'text-slate-900/70'
                          : 'text-slate-600'
                        : `${tCfg.mutedTextClass} opacity-80`
                    }`}
                  >
                    {g.wordCount}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </nav>
  )
}
