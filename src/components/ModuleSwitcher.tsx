import { BookOpenText, Network } from 'lucide-react'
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
      className={`pointer-events-auto inline-flex items-center p-1 rounded-xl border backdrop-blur-md shadow-lg ${tCfg.panelClass}`}
    >
      <button
        type="button"
        role="tab"
        aria-selected={activeModule === 'graph'}
        onClick={() => onChange('graph')}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
          activeModule === 'graph'
            ? `${tCfg.accentBtnClass} shadow-sm`
            : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
        }`}
      >
        <Network className="w-3.5 h-3.5" />
        <span>知识图谱</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={activeModule === 'essay'}
        onClick={() => onChange('essay')}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
          activeModule === 'essay'
            ? `${tCfg.accentBtnClass} shadow-sm`
            : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
        }`}
      >
        <BookOpenText className="w-3.5 h-3.5" />
        <span>语境作文</span>
      </button>
    </div>
  )
}
