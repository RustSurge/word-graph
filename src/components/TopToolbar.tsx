import { useEffect, useMemo, useRef, useState } from 'react'
import { Box, Check, Languages, Network, Palette, Search, X } from 'lucide-react'
import { getThemeConfig, resolveGroupColor, THEME_LIST } from '../constants/themes'
import type { ThemeMode, VocabGroup, VocabNode } from '../types/vocab'

interface TopToolbarProps {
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
  const [themeMenuOpen, setThemeMenuOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const themeMenuRef = useRef<HTMLDivElement | null>(null)

  const tCfg = getThemeConfig(theme)

  useEffect(() => {
    if (!themeMenuOpen) return
    const handleOutsideClick = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [themeMenuOpen])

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
      <div className="mx-auto max-w-6xl flex flex-wrap items-center gap-2 md:gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={onResetAll}
          className={`pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-xl border backdrop-blur-md shadow-lg transition cursor-pointer ${tCfg.panelClass} ${tCfg.hoverBgClass}`}
          title="回到全图视角"
        >
          <span className={`flex items-center justify-center w-7 h-7 rounded-lg ${tCfg.accentSoftClass}`}>
            <Network className="w-4 h-4" />
          </span>
          <div className="text-left leading-tight">
            <div className="text-sm font-bold tracking-tight">单词知识图谱</div>
            <div className={`text-[11px] ${tCfg.mutedTextClass}`}>
              {totalWords} 词 · {totalGroups} 组
            </div>
          </div>
        </button>

        {/* Search Input */}
        <div className="pointer-events-auto relative flex-1 min-w-[170px] max-w-md">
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
              placeholder="搜英文单词或中文释义..."
              className={`w-full bg-transparent text-sm outline-none placeholder:opacity-55`}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className={`p-0.5 rounded-md transition cursor-pointer ${tCfg.mutedTextClass}`}
                aria-label="清空搜索"
              >
                <X className="w-3.5 h-3.5" />
              </button>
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

          {/* 5-Theme Picker */}
          <div ref={themeMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setThemeMenuOpen((o) => !o)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                themeMenuOpen ? tCfg.accentSoftClass : tCfg.hoverBgClass
              }`}
              title="切换图谱配色主题"
              aria-label="切换主题"
            >
              <Palette className="w-3.5 h-3.5" />
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                style={{ backgroundColor: tCfg.swatch }}
              />
              <span className="hidden md:inline">{tCfg.name}</span>
            </button>

            {themeMenuOpen && (
              <div
                className={`absolute right-0 mt-2 w-48 rounded-2xl border backdrop-blur-xl shadow-2xl p-1.5 z-50 ${tCfg.panelSolidClass}`}
              >
                <div className={`px-2.5 py-1.5 text-[11px] font-semibold ${tCfg.mutedTextClass}`}>
                  选择图谱主题 ({THEME_LIST.length})
                </div>
                <div className="space-y-0.5">
                  {THEME_LIST.map((item) => {
                    const active = item.id === theme
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onChangeTheme(item.id)
                          setThemeMenuOpen(false)
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                          active ? tCfg.accentSoftClass : tCfg.hoverBgClass
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center ring-2"
                            style={{
                              backgroundColor: item.swatchRing,
                              boxShadow: `0 0 0 1.5px ${item.swatch}`,
                            }}
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: item.swatch }}
                            />
                          </span>
                          <div className="min-w-0 leading-tight">
                            <div className="text-xs font-semibold truncate">{item.name}</div>
                            <div className={`text-[10px] truncate ${tCfg.mutedTextClass}`}>{item.desc}</div>
                          </div>
                        </div>
                        {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
