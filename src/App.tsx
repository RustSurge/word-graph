import { useCallback, useEffect, useState } from 'react'
import { getThemeConfig, THEME_MAP } from './constants/themes'
import { useVocabData } from './hooks/useVocabData'
import { EssayModule } from './modules/essay/EssayModule'
import { GraphModule } from './modules/graph/GraphModule'
import type { AppModule } from './types/essay'
import type { ThemeMode } from './types/vocab'

const THEME_STORAGE_KEY = 'word-graph-theme'

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeMode | null
    if (saved && saved in THEME_MAP) return saved
  } catch {
    // ignore storage errors
  }
  return 'midnight'
}

export function App() {
  const { dataset, loading, error, groupMap, nodeMap, groupWordsMap } = useVocabData()
  const [activeModule, setActiveModule] = useState<AppModule>('graph')
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme)
  const [pendingFocusWordId, setPendingFocusWordId] = useState<string | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // ignore storage errors
    }
  }, [theme])

  const handleJumpToGraph = useCallback((nodeId: string) => {
    setPendingFocusWordId(nodeId)
    setActiveModule('graph')
  }, [])

  const handleClearPendingFocus = useCallback(() => {
    setPendingFocusWordId(null)
  }, [])

  const tCfg = getThemeConfig(theme)

  if (loading) {
    return (
      <div className={`w-full h-full flex flex-col items-center justify-center gap-3 ${tCfg.canvasClass} ${tCfg.pageTextClass}`}>
        <div className="w-9 h-9 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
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
          pendingFocusWordId={pendingFocusWordId}
          onClearPendingFocus={handleClearPendingFocus}
          onChangeModule={setActiveModule}
          onChangeTheme={setTheme}
        />
      </div>

      {activeModule === 'essay' && (
        <EssayModule
          activeModule={activeModule}
          theme={theme}
          nodeMap={nodeMap}
          groupMap={groupMap}
          onChangeModule={setActiveModule}
          onChangeTheme={setTheme}
          onJumpToGraph={handleJumpToGraph}
        />
      )}
    </main>
  )
}

export default App
