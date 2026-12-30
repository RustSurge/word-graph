import { BookOpenText, CalendarCheck2, Network } from 'lucide-react'
import { getThemeConfig } from '../constants/themes'
import type { AppModule } from '../types/essay'
import type { ThemeMode } from '../types/vocab'

interface ModuleSwitcherProps {
  activeModule: AppModule
  theme: ThemeMode
  onChange: (module: AppModule) => void
}

export function ModuleSwitcher({ activeModule, theme, onChange }: ModuleSwitcherProps) {
  const tCfg = getThemeConfig(theme)

  return (
    <div
      role="tablist"
      aria-label="功能板块切换"
      className={`pointer-events-auto h-[38px] inline-flex items-center p-1 rounded-xl border backdrop-blur-md shrink-0 whitespace-nowrap ${tCfg.panelClass}`}
    >
      <button
        type="button"
        role="tab"
        aria-selected={activeModule === 'graph'}
        onClick={() => onChange('graph')}
        className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
          activeModule === 'graph'
            ? `${tCfg.accentBtnClass} shadow-sm`
            : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
        }`}
      >
        <Network className="w-3.5 h-3.5 shrink-0" />
        <span className="sm:hidden">图谱</span>
        <span className="hidden sm:inline">词汇图谱</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeModule === 'essay'}
        onClick={() => onChange('essay')}
        className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
          activeModule === 'essay'
            ? `${tCfg.accentBtnClass} shadow-sm`
            : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
        }`}
      >
        <BookOpenText className="w-3.5 h-3.5 shrink-0" />
        <span className="sm:hidden">短文</span>
        <span className="hidden sm:inline">语境短文</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeModule === 'plan'}
        onClick={() => onChange('plan')}
        className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
          activeModule === 'plan'
            ? `${tCfg.accentBtnClass} shadow-sm`
            : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
        }`}
      >
        <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" />
        <span className="sm:hidden">计划</span>
        <span className="hidden sm:inline">学习计划</span>
      </button>
    </div>
  )
}
