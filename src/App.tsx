import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_THEME, getThemeConfig, THEME_MAP } from './constants/themes'
import { useVocabData } from './hooks/useVocabData'
import { EssayModule } from './modules/essay/EssayModule'
import { GraphModule } from './modules/graph/GraphModule'
import type { AppModule } from './types/essay'
import type { ThemeMode } from './types/vocab'

const THEME_STORAGE_KEY = 'word-graph-theme'

const LEGACY_THEME_MAP: Record<string, ThemeMode> = {
  onedark: 'midnight',
  'gerry-oceanic': 'midnight',
  nord: 'midnight',
  'tokyo-night': 'midnight',
  'gruvbox-dark': 'midnight',
  forest: 'midnight',
  cyber: 'midnight',
  'gerry-storm': 'midnight',
  'gerry-light': 'mist',
  'catppuccin-latte': 'mist',
  'everforest-light': 'mist',
  porcelain: 'mist',
  'solarized-light': 'parchment',
  paper: 'parchment',
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved) {
      if (saved in THEME_MAP) return saved as ThemeMode
      if (saved in LEGACY_THEME_MAP) return LEGACY_THEME_MAP[saved]
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_THEME
}

export function App() {
  const { dataset, loading, error, groupMap, nodeMap, groupWordsMap } = useVocabData()
  const [activeModule, setActiveModule] = useState<AppModule>('graph')
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme)
  const [pendingGraphWordId, setPendingGraphWordId] = useState<string | null>(null)
  const [pendingEssayWordId, setPendingEssayWordId] = useState<string | null>(null)
  // Lazy-mount EssayModule on first visit, then keep it mounted to preserve scroll & selection state
  const [essayMounted, setEssayMounted] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // ignore storage errors
    }
    const cfg = getThemeConfig(theme)
    document.documentElement.style.backgroundColor = cfg.swatchRing
  }, [theme])

  const handleChangeModule = useCallback((mod: AppModule) => {
    if (mod === 'essay') setEssayMounted(true)
    setActiveModule(mod)
  }, [])

  const handleJumpToGraph = useCallback((nodeId: string) => {
    setPendingGraphWordId(nodeId)
    setActiveModule('graph')
  }, [])

  const handleJumpToEssay = useCallback((nodeId: string) => {
    setEssayMounted(true)
    setPendingEssayWordId(nodeId)
    setActiveModule('essay')
  }, [])

  const handleClearPendingGraphFocus = useCallback(() => {
    setPendingGraphWordId(null)
  }, [])

  const handleClearPendingEssayFocus = useCallback(() => {
    setPendingEssayWordId(null)
  }, [])

  const tCfg = getThemeConfig(theme)

  if (loading) {
    return (
      <div className={`w-full h-full flex flex-col items-center justify-center gap-3 ${tCfg.canvasClass} ${tCfg.pageTextClass}`}>
        <div
          className="w-9 h-9 rounded-full border-2 animate-spin"
          style={{ borderColor: tCfg.swatch, borderTopColor: 'transparent' }}
        />
        <p className={`text-sm ${tCfg.mutedTextClass}`}>正在加载英语单词知识图谱...</p>
      </div>
    )
  }

  if (error || !dataset) {
    return (
      <div className={`w-full h-full flex flex-col items-center justify-center p-6 text-center ${tCfg.canvasClass} ${tCfg.pageTextClass}`}>
        <p className="text-base font-semibold text-rose-400">加载失败</p>
        <p className={`mt-1 text-sm ${tCfg.mutedTextClass}`}>{error ?? '未找到词库数据'}</p>
      </div>
    )
  }

  return (
    <main className={`relative w-full h-full overflow-hidden transition-colors duration-300 ${tCfg.canvasClass} ${tCfg.pageTextClass}`}>
      {/* Keep GraphModule mounted so Cytoscape never rebuilds or loses viewport state */}
      <div className={activeModule === 'graph' ? 'w-full h-full' : 'hidden'}>
        <GraphModule
          dataset={dataset}
          groupMap={groupMap}
          nodeMap={nodeMap}
          groupWordsMap={groupWordsMap}
          activeModule={activeModule}
          isVisible={activeModule === 'graph'}
          theme={theme}
          pendingFocusWordId={pendingGraphWordId}
          onClearPendingFocus={handleClearPendingGraphFocus}
          onChangeModule={handleChangeModule}
          onChangeTheme={setTheme}
          onJumpToEssay={handleJumpToEssay}
        />
      </div>

      {/* Keep EssayModule mounted after first visit so reading position & selected word persist */}
      {essayMounted && (
        <div className={activeModule === 'essay' ? 'w-full h-full' : 'hidden'}>
          <EssayModule
            activeModule={activeModule}
            isVisible={activeModule === 'essay'}
            theme={theme}
            nodeMap={nodeMap}
            groupMap={groupMap}
            pendingFocusWordId={pendingEssayWordId}
            onClearPendingFocus={handleClearPendingEssayFocus}
            onChangeModule={handleChangeModule}
            onChangeTheme={setTheme}
            onJumpToGraph={handleJumpToGraph}
          />
        </div>
      )}
    </main>
  )
}

export default App
