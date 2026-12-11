import { Maximize2, Minus, Plus, RefreshCw } from 'lucide-react'
import { getThemeConfig } from '../constants/themes'
import type { ThemeMode } from '../types/vocab'

interface GraphControlsProps {
  theme: ThemeMode
  hasSelection: boolean
  onZoomIn: () => void
  onZoomOut: () => void
  onFitAll: () => void
  onRelayout: () => void
}

export function GraphControls({
  theme,
  hasSelection,
  onZoomIn,
  onZoomOut,
  onFitAll,
  onRelayout,
}: GraphControlsProps) {
  const tCfg = getThemeConfig(theme)
  const btnClass = `p-2.5 rounded-xl transition cursor-pointer ${tCfg.hoverBgClass}`

  return (
    <div
      className={`fixed left-3 md:left-4 z-20 flex flex-col gap-1 p-1 rounded-2xl border backdrop-blur-md shadow-lg transition-all ${
        hasSelection ? 'bottom-[56vh] md:bottom-5' : 'bottom-4 md:bottom-5'
      } ${tCfg.panelClass}`}
    >
      <button type="button" onClick={onZoomIn} className={btnClass} title="放大画布" aria-label="放大">
        <Plus className="w-4 h-4" />
      </button>
      <button type="button" onClick={onZoomOut} className={btnClass} title="缩小画布" aria-label="缩小">
        <Minus className="w-4 h-4" />
      </button>
      <div className={`h-px mx-1.5 border-t ${tCfg.borderClass}`} />
      <button type="button" onClick={onFitAll} className={btnClass} title="全屏适配全部单词" aria-label="适配全图">
        <Maximize2 className="w-4 h-4" />
      </button>
      <button type="button" onClick={onRelayout} className={btnClass} title="恢复固定坐标布局" aria-label="恢复固定布局">
        <RefreshCw className="w-4 h-4" />
      </button>
    </div>
  )
}
