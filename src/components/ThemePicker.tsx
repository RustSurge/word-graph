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

  useEffect(() => {
    if (!open) return
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutsideClick)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      window.removeEventListener('keydown', handleKeyDown)
    }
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
        className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
          active ? tCfg.accentSoftClass : tCfg.hoverBgClass
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center"
            style={{
              backgroundColor: item.swatchRing,
              boxShadow: `inset 0 0 0 1px ${item.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)'}, 0 0 0 1.5px ${item.swatch}`,
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: item.swatch }} />
          </span>
          <div className="min-w-0 leading-tight">
            <div className="text-xs font-semibold truncate">
              {item.name}
              <span className={`ml-1.5 text-[10px] font-normal ${tCfg.mutedTextClass}`}>{item.nameEn}</span>
            </div>
            <div className={`text-[10px] mt-0.5 truncate ${tCfg.mutedTextClass}`}>{item.desc}</div>
          </div>
        </div>
        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
      </button>
    )
  }

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
          open ? tCfg.accentSoftClass : tCfg.hoverBgClass
        }`}
        title="切换配色主题"
        aria-label="切换主题"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Palette className="w-3.5 h-3.5 shrink-0" />
        <span
          className="w-2.5 h-2.5 rounded-full shrink-0"
          style={{
            backgroundColor: tCfg.swatch,
            boxShadow: tCfg.isDark ? '0 0 0 1px rgba(255,255,255,0.2)' : '0 0 0 1px rgba(15,23,42,0.12)',
          }}
        />
        <span className="hidden md:inline">{tCfg.name}</span>
      </button>

      {open && (
        <div
          className={`absolute right-0 mt-2 w-56 rounded-2xl border backdrop-blur-xl p-1.5 z-50 ${tCfg.panelSolidClass}`}
        >
          <div className="space-y-0.5">{THEME_LIST.map(renderItem)}</div>
        </div>
      )}
    </div>
  )
}
