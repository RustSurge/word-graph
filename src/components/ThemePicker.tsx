import { useEffect, useRef, useState } from 'react'
import { Check, Palette } from 'lucide-react'
import { getThemeConfig, THEME_LIST, type ThemeConfig } from '../constants/themes'
import type { ThemeMode } from '../types/vocab'

interface ThemePickerProps {
  theme: ThemeMode
  onChangeTheme: (theme: ThemeMode) => void
}

export function ThemePicker({ theme, onChangeTheme }: ThemePickerProps) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const tCfg = getThemeConfig(theme)

  const darkThemes = THEME_LIST.filter((t) => t.isDark)
  const lightThemes = THEME_LIST.filter((t) => !t.isDark)

  useEffect(() => {
    if (!open) return
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [open])

  const renderItem = (item: ThemeConfig) => {
    const active = item.id === theme
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onChangeTheme(item.id)
          setOpen(false)
        }}
        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
          active ? tCfg.accentSoftClass : tCfg.hoverBgClass
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center"
            style={{
              backgroundColor: item.swatchRing,
              boxShadow: `0 0 0 1.5px ${item.swatch}`,
            }}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.swatch }} />
          </span>
          <div className="min-w-0 leading-tight">
            <div className="text-xs font-semibold truncate">{item.name}</div>
            <div className={`text-[10px] truncate ${tCfg.mutedTextClass}`}>{item.desc}</div>
          </div>
        </div>
        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
      </button>
    )
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
          open ? tCfg.accentSoftClass : tCfg.hoverBgClass
        }`}
        title="切换配色主题"
        aria-label="切换主题"
      >
        <Palette className="w-3.5 h-3.5" />
        <span
          className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
          style={{ backgroundColor: tCfg.swatch }}
        />
        <span className="hidden md:inline">{tCfg.name}</span>
      </button>

      {open && (
        <div
          className={`absolute right-0 mt-2 w-56 rounded-2xl border backdrop-blur-xl shadow-2xl p-1.5 z-50 max-h-[72vh] overflow-y-auto thin-scrollbar ${tCfg.panelSolidClass}`}
        >
          <div className={`px-2.5 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider ${tCfg.mutedTextClass}`}>
            深色主题 ({darkThemes.length})
          </div>
          <div className="space-y-0.5">{darkThemes.map(renderItem)}</div>

          <div className={`my-1.5 mx-2 border-t ${tCfg.borderClass}`} />

          <div className={`px-2.5 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider ${tCfg.mutedTextClass}`}>
            浅色主题 ({lightThemes.length})
          </div>
          <div className="space-y-0.5">{lightThemes.map(renderItem)}</div>
        </div>
      )}
    </div>
  )
}
