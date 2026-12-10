import { useMemo, useRef, useState } from 'react'
import { Box, Languages, Moon, Network, Search, Sun, X } from 'lucide-react'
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
  onToggleTheme: () => void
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
  onToggleTheme,
  onSelectSearchResult,
  onResetAll,
}: TopToolbarProps) {
  const [query, setQuery] = useState('')
  const [isFocused, setIsFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const isDark = theme === 'dark'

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
          className={`pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-xl border backdrop-blur-md shadow-lg transition cursor-pointer ${
            isDark
              ? 'bg-slate-900/85 border-slate-700/70 text-slate-100 hover:bg-slate-800/90'
              : 'bg-white/90 border-slate-200 text-slate-900 hover:bg-white'
          }`}
          title="回到全图视角"
        >
          <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-400">
            <Network className="w-4 h-4" />
          </span>
          <div className="text-left leading-tight">
            <div className="text-sm font-bold tracking-tight">单词知识图谱</div>
            <div className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {totalWords} 词 · {totalGroups} 组
            </div>
          </div>
        </button>

        {/* Search Input */}
        <div className="pointer-events-auto relative flex-1 min-w-[180px] max-w-md">
          <div
            className={`flex items-center gap-2 px-3 py-2 rounded-xl border backdrop-blur-md shadow-lg transition ${
              isDark
                ? 'bg-slate-900/85 border-slate-700/70 focus-within:border-indigo-500/80'
                : 'bg-white/90 border-slate-200 focus-within:border-indigo-500'
            }`}
          >
            <Search className={`w-4 h-4 shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />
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
              className={`w-full bg-transparent text-sm outline-none ${
                isDark ? 'text-slate-100 placeholder:text-slate-500' : 'text-slate-900 placeholder:text-slate-400'
              }`}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className={`p-0.5 rounded-md transition cursor-pointer ${
                  isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-400 hover:text-slate-700'
                }`}
                aria-label="清空搜索"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Dropdown results */}
          {isFocused && query.trim().length > 0 && (
            <div
              className={`absolute left-0 right-0 mt-1.5 rounded-xl border backdrop-blur-xl shadow-2xl overflow-hidden max-h-72 overflow-y-auto thin-scrollbar ${
                isDark ? 'bg-slate-900/95 border-slate-700/80' : 'bg-white/95 border-slate-200'
              }`}
            >
              {results.length === 0 ? (
                <div className={`px-3.5 py-4 text-xs text-center ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  未找到匹配 “{query.trim()}” 的单词
                </div>
              ) : (
                results.map((item) => {
                  const g = groupMap.get(item.groupId)
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        handlePick(item)
                      }}
                      className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                        isDark ? 'hover:bg-slate-800/80' : 'hover:bg-slate-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm">{item.word}</span>
                          <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            {item.pos}
                          </span>
                          {item.isCenter && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-400 font-medium">
                              中心词
                            </span>
                          )}
                        </div>
                        <div className={`text-xs truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          {item.meaning}
                        </div>
                      </div>
                      {g && (
                        <span
                          className="shrink-0 text-[10px] px-2 py-0.5 rounded-full font-medium"
                          style={{ backgroundColor: `${g.color}22`, color: g.color }}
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

        {/* Action Toggles */}
        <div
          className={`pointer-events-auto flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md shadow-lg ml-auto ${
            isDark ? 'bg-slate-900/85 border-slate-700/70' : 'bg-white/90 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={onToggleMeaning}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              showMeaning
                ? 'bg-indigo-500 text-white shadow-sm'
                : isDark
                  ? 'text-slate-300 hover:bg-slate-800'
                  : 'text-slate-600 hover:bg-slate-100'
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
              showGroupBoxes
                ? 'bg-indigo-500/20 text-indigo-400'
                : isDark
                  ? 'text-slate-400 hover:bg-slate-800'
                  : 'text-slate-500 hover:bg-slate-100'
            }`}
            title="显示或隐藏分组边框"
          >
            <Box className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">分组框</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className={`p-1.5 rounded-lg transition cursor-pointer ${
              isDark ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-600 hover:bg-slate-100'
            }`}
            title={isDark ? '切换到浅色模式' : '切换到深色模式'}
            aria-label="切换明暗主题"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </header>
  )
}
