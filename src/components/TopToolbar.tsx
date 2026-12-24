import { useEffect, useMemo, useRef, useState } from 'react'
import { Box, Languages, Search, X } from 'lucide-react'
import { getThemeConfig, resolveGroupColor } from '../constants/themes'
import { useGlobalDeckSearch } from '../hooks/useGlobalDeckSearch'
import type { GlobalSearchMatch } from '../services/vocabService'
import type { AppModule } from '../types/essay'
import type { AuthUser, WordProgressMap } from '../types/progress'
import type { ThemeMode, VocabGroup, VocabNode } from '../types/vocab'
import { AccountMenuButton } from './AccountMenuButton'
import { DeckPicker } from './DeckPicker'
import { GlobalSearchResults } from './GlobalSearchResults'
import { ModuleSwitcher } from './ModuleSwitcher'
import { ThemePicker } from './ThemePicker'

interface TopToolbarProps {
  activeModule: AppModule
  activeDeckId: string
  isVisible: boolean
  onChangeModule: (module: AppModule) => void
  onChangeDeck: (deckId: string) => void
  nodes: VocabNode[]
  groupMap: Map<string, VocabGroup>
  showMeaning: boolean
  showGroupBoxes: boolean
  theme: ThemeMode
  user: AuthUser | null
  syncing: boolean
  progressMap: WordProgressMap
  progressStats: { newCount: number; knownCount: number; totalCount: number }
  onOpenAuth: () => void
  onLogout: () => Promise<void>
  onToggleMeaning: () => void
  onToggleGroupBoxes: () => void
  onChangeTheme: (theme: ThemeMode) => void
  onSelectSearchResult: (node: VocabNode) => void
  onSelectGlobalResult: (match: GlobalSearchMatch) => void
}

export function TopToolbar({
  activeModule,
  activeDeckId,
  isVisible,
  onChangeModule,
  onChangeDeck,
  nodes,
  groupMap,
  showMeaning,
  showGroupBoxes,
  theme,
  user,
  syncing,
  progressMap,
  progressStats,
  onOpenAuth,
  onLogout,
  onToggleMeaning,
  onToggleGroupBoxes,
  onChangeTheme,
  onSelectSearchResult,
  onSelectGlobalResult,
}: TopToolbarProps) {
  const [query, setQuery] = useState('')
  const [isFocused, setIsFocused] = useState(false)
  const [activeIdx, setActiveIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([])
  const blurTimerRef = useRef<number | null>(null)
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

  const normalizedQuery = query.trim().replace(/^[/／、]+/, '').toLowerCase()

  const results = useMemo(() => {
    const q = normalizedQuery
    if (!q) return []
    const exact: VocabNode[] = []
    const exactPrefix: VocabNode[] = []
    const contains: VocabNode[] = []
    for (const n of nodes) {
      const w = n.word.toLowerCase()
      const m = n.meaning.toLowerCase()
      if (w === q) {
        exact.push(n)
      } else if (w.startsWith(q)) {
        exactPrefix.push(n)
      } else if (w.includes(q) || m.includes(q)) {
        contains.push(n)
      }
    }
    return [...exact, ...exactPrefix, ...contains].slice(0, 8)
  }, [normalizedQuery, nodes])

  const {
    loading: globalLoading,
    error: globalError,
    globalMatches,
  } = useGlobalDeckSearch(normalizedQuery, activeDeckId, isFocused)

  const totalSelectable = results.length + globalMatches.length

  useEffect(() => {
    setActiveIdx(0)
  }, [query])

  useEffect(() => {
    if (activeIdx >= totalSelectable && totalSelectable > 0) {
      setActiveIdx(0)
    }
  }, [activeIdx, totalSelectable])

  useEffect(() => {
    itemRefs.current.length = totalSelectable
    if (isFocused && totalSelectable > 0 && activeIdx >= 0) {
      itemRefs.current[activeIdx]?.scrollIntoView({ block: 'nearest' })
    }
  }, [activeIdx, isFocused, totalSelectable])

  useEffect(() => {
    return () => {
      if (blurTimerRef.current !== null) window.clearTimeout(blurTimerRef.current)
    }
  }, [])

  const handlePick = (node: VocabNode) => {
    onSelectSearchResult(node)
    setQuery('')
    setIsFocused(false)
    setActiveIdx(0)
    inputRef.current?.blur()
  }

  const handlePickGlobal = (match: GlobalSearchMatch) => {
    onSelectGlobalResult(match)
    setQuery('')
    setIsFocused(false)
    setActiveIdx(0)
    inputRef.current?.blur()
  }

  return (
    <header className="pointer-events-none relative z-30 w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 md:grid md:grid-cols-[1fr_minmax(220px,480px)_1fr] md:items-center md:gap-3">
        {/* Left: Module Switcher + Deck Picker */}
        <div className="flex items-center gap-2 shrink-0 md:justify-self-start">
          <ModuleSwitcher activeModule={activeModule} theme={theme} onChange={onChangeModule} />
          <DeckPicker
            activeDeckId={activeDeckId}
            theme={theme}
            progressMap={progressMap}
            onChangeDeck={onChangeDeck}
          />
        </div>

        {/* Center: Search Input */}
        <div className="pointer-events-auto relative order-3 md:order-2 basis-full md:basis-auto w-full md:justify-self-center">
          <div
            className={`h-[38px] flex items-center gap-2 px-3 rounded-xl border backdrop-blur-md transition ${tCfg.panelClass}`}
          >
            <Search className={`w-4 h-4 shrink-0 ${tCfg.mutedTextClass}`} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onFocus={() => {
                if (blurTimerRef.current !== null) {
                  window.clearTimeout(blurTimerRef.current)
                  blurTimerRef.current = null
                }
                setIsFocused(true)
              }}
              onBlur={() => {
                blurTimerRef.current = window.setTimeout(() => setIsFocused(false), 150)
              }}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && totalSelectable > 0) {
                  e.preventDefault()
                  setActiveIdx((i) => (i + 1) % totalSelectable)
                } else if (e.key === 'ArrowUp' && totalSelectable > 0) {
                  e.preventDefault()
                  setActiveIdx((i) => (i - 1 + totalSelectable) % totalSelectable)
                } else if (e.key === 'Enter' && totalSelectable > 0) {
                  e.preventDefault()
                  const idx = activeIdx >= 0 && activeIdx < totalSelectable ? activeIdx : 0
                  if (idx < results.length) {
                    handlePick(results[idx])
                  } else {
                    handlePickGlobal(globalMatches[idx - results.length])
                  }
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
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setQuery('')
                  inputRef.current?.focus()
                }}
                className={`p-0.5 rounded-md transition cursor-pointer ${tCfg.mutedTextClass}`}
                aria-label="清空搜索"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <kbd
                className={`hidden md:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono border opacity-65 shrink-0 ${tCfg.borderClass} ${tCfg.mutedTextClass}`}
                title="未输入时按 / 或 Ctrl+K 快速聚焦搜索"
              >
                Ctrl K
              </kbd>
            )}
          </div>

          {isFocused && normalizedQuery.length > 0 && (
            <div
              className={`absolute left-0 right-0 mt-1.5 rounded-xl border backdrop-blur-xl overflow-hidden max-h-80 overflow-y-auto thin-scrollbar ${tCfg.panelSolidClass}`}
            >
              {results.map((item, idx) => {
                const g = groupMap.get(item.groupId)
                const gColor = g ? resolveGroupColor(g.id, g.color, theme) : '#6366F1'
                const isActive = idx === activeIdx
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current[idx] = el
                    }}
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      handlePick(item)
                    }}
                    className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                      isActive ? tCfg.accentSoftClass : tCfg.hoverBgClass
                    }`}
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
              })}

              <GlobalSearchResults
                query={normalizedQuery}
                activeDeckId={activeDeckId}
                localCount={results.length}
                theme={theme}
                loading={globalLoading}
                error={globalError}
                matches={globalMatches}
                activeIdx={activeIdx}
                onHoverItem={setActiveIdx}
                onSelectMatch={handlePickGlobal}
                registerItemRef={(idx, el) => {
                  itemRefs.current[idx] = el
                }}
              />
            </div>
          )}
        </div>

        {/* Right: Uniform Feature Toggles + Theme Switcher */}
        <div
          className={`pointer-events-auto h-[38px] flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md shrink-0 order-2 md:order-3 md:justify-self-end ${tCfg.panelClass}`}
        >
          <button
            type="button"
            onClick={onToggleMeaning}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              showMeaning ? tCfg.accentSoftClass : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
            }`}
            title="显示或隐藏节点中文释义"
          >
            <Languages className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">释义</span>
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
          <AccountMenuButton
            user={user}
            syncing={syncing}
            stats={progressStats}
            theme={theme}
            onOpenAuth={onOpenAuth}
            onLogout={onLogout}
          />
        </div>
      </div>
    </header>
  )
}
