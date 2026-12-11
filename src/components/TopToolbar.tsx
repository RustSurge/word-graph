import { useEffect, useMemo, useRef, useState } from 'react'
import { Box, Languages, Search, X } from 'lucide-react'
import { getThemeConfig, resolveGroupColor } from '../constants/themes'
import type { AppModule } from '../types/essay'
import type { ThemeMode, VocabGroup, VocabNode } from '../types/vocab'
import { ModuleSwitcher } from './ModuleSwitcher'
import { ThemePicker } from './ThemePicker'

interface TopToolbarProps {
  activeModule: AppModule
  isVisible: boolean
  onChangeModule: (module: AppModule) => void
  totalWords: number
  totalGroups: number
  nodes: VocabNode[]
  groupMap: Map<string, VocabGroup>
  showMeaning: boolean
  showGroupBoxes: boolean
  theme: ThemeMode
  onToggleMeaning: () => void
  onToggleGroupBoxes: () => void
  onChangeTheme: (theme: ThemeMode) => void
  onSelectSearchResult: (node: VocabNode) => void
  onResetAll: () => void
}

export function TopToolbar({
  activeModule,
  isVisible,
  onChangeModule,
  totalWords,
  totalGroups,
  nodes,
  groupMap,
  showMeaning,
  showGroupBoxes,
  theme,
  onToggleMeaning,
  onToggleGroupBoxes,
  onChangeTheme,
  onSelectSearchResult,
  onResetAll,
}: TopToolbarProps) {
  const [query, setQuery] = useState('')
  const [isFocused, setIsFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const tCfg = getThemeConfig(theme)

  // Keyboard shortcut: `/` or Ctrl/Cmd+K focuses search input when Graph tab is active
  useEffect(() => {
    if (!isVisible) return
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement
      const isTyping =
        activeEl instanceof HTMLInputElement ||
        activeEl instanceof HTMLTextAreaElement ||
        (activeEl as HTMLElement | null)?.isContentEditable

      if ((e.key === '/' && !isTyping) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault()
        inputRef.current?.focus()
        inputRef.current?.select()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isVisible])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    const exactPrefix: VocabNode[] = []
    const contains: VocabNode[] = []
    for (const n of nodes) {
      const w = n.word.toLowerCase()
      const m = n.meaning.toLowerCase()
      if (w.startsWith(q)) {
        exactPrefix.push(n)
      } else if (w.includes(q) || m.includes(q)) {
        contains.push(n)
      }
    }
    return [...exactPrefix, ...contains].slice(0, 10)
  }, [query, nodes])

  const handlePick = (node: VocabNode) => {
    onSelectSearchResult(node)
    setQuery('')
    setIsFocused(false)
    inputRef.current?.blur()
  }

  return (
    <header className="pointer-events-none fixed top-0 inset-x-0 z-30 p-3 md:p-4">
      <div className="mx-auto max-w-7xl flex flex-wrap items-center gap-2 md:gap-3">
        {/* Module Switcher (Graph / Essay) */}
        <ModuleSwitcher activeModule={activeModule} theme={theme} onChange={onChangeModule} />

        {/* Stats pill (click to reset graph view) */}
        <button
          type="button"
          onClick={onResetAll}
          className={`pointer-events-auto hidden xl:flex items-center gap-1.5 px-3 py-2 rounded-xl border backdrop-blur-md shadow-lg text-xs font-medium transition cursor-pointer ${tCfg.panelClass} ${tCfg.hoverBgClass}`}
          title="点击回到全图视角"
        >
          <span>{totalWords} 词</span>
          <span className={tCfg.mutedTextClass}>·</span>
          <span>{totalGroups} 组</span>
        </button>

        {/* Search Input */}
        <div className="pointer-events-auto relative flex-1 min-w-[160px] max-w-md">
          <div
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border backdrop-blur-md shadow-lg transition ${tCfg.panelClass}`}
          >
            <Search className={`w-4 h-4 shrink-0 ${tCfg.mutedTextClass}`} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setTimeout(() => setIsFocused(false), 150)}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && results.length > 0) {
                  handlePick(results[0])
                } else if (e.key === 'Escape') {
                  setQuery('')
                  setIsFocused(false)
                  inputRef.current?.blur()
                }
              }}
              placeholder="搜索英文单词或中文释义..."
              className="w-full bg-transparent text-sm outline-none placeholder:opacity-55"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                className={`p-0.5 rounded-md transition cursor-pointer ${tCfg.mutedTextClass}`}
                aria-label="清空搜索"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd
                className={`hidden md:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono border opacity-65 ${tCfg.borderClass} ${tCfg.mutedTextClass}`}
                title="按 / 快速搜索"
              >
                /
              </kbd>
            )}
          </div>

          {isFocused && query.trim().length > 0 && (
            <div
              className={`absolute left-0 right-0 mt-1.5 rounded-xl border backdrop-blur-xl shadow-2xl overflow-hidden max-h-72 overflow-y-auto thin-scrollbar ${tCfg.panelSolidClass}`}
            >
              {results.length === 0 ? (
                <div className={`px-3.5 py-4 text-xs text-center ${tCfg.mutedTextClass}`}>
                  未找到匹配 “{query.trim()}” 的单词
                </div>
              ) : (
                results.map((item) => {
                  const g = groupMap.get(item.groupId)
                  const gColor = g ? resolveGroupColor(g.id, g.color, theme) : '#6366F1'
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        handlePick(item)
                      }}
                      className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition cursor-pointer ${tCfg.hoverBgClass}`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{item.word}</span>
                          <span className={`text-[11px] ${tCfg.mutedTextClass}`}>{item.pos}</span>
                          {item.isCenter && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${tCfg.accentSoftClass}`}>
                              中心词
                            </span>
                          )}
                        </div>
                        <div className={`text-xs truncate ${tCfg.mutedTextClass}`}>{item.meaning}</div>
                      </div>
                      {g && (
                        <span
                          className="shrink-0 text-[10px] px-2 py-0.5 rounded-full font-medium"
                          style={{ backgroundColor: `${gColor}24`, color: gColor }}
                        >
                          {g.name}
                        </span>
                      )}
                    </button>
                  )
                })
              )}
            </div>
          )}
        </div>

        {/* Action Toggles + Theme Switcher */}
        <div
          className={`pointer-events-auto flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md shadow-lg ml-auto ${tCfg.panelClass}`}
        >
          <button
            type="button"
            onClick={onToggleMeaning}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              showMeaning ? `${tCfg.accentBtnClass} shadow-sm` : tCfg.hoverBgClass
            }`}
            title="切换节点显示英文/中英双语"
          >
            <Languages className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{showMeaning ? '双语' : '仅英文'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleGroupBoxes}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              showGroupBoxes ? tCfg.accentSoftClass : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
            }`}
            title="显示或隐藏分组边框"
          >
            <Box className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">分组框</span>
          </button>

          <ThemePicker theme={theme} onChangeTheme={onChangeTheme} />
        </div>
      </div>
    </header>
  )
}
