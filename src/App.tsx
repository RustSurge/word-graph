import { useCallback, useEffect, useRef, useState } from 'react'
import { GraphControls } from './components/GraphControls'
import { GroupFilterBar } from './components/GroupFilterBar'
import { TopToolbar } from './components/TopToolbar'
import { WordDetailPanel } from './components/WordDetailPanel'
import { WordGraph, type WordGraphHandle } from './components/WordGraph'
import { getThemeConfig, THEME_MAP } from './constants/themes'
import { useVocabData } from './hooks/useVocabData'
import type { ThemeMode, VocabNode } from './types/vocab'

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
  const { dataset, loading, error, groupMap, groupWordsMap } = useVocabData()
  const graphRef = useRef<WordGraphHandle | null>(null)

  const [selectedNode, setSelectedNode] = useState<VocabNode | null>(null)
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null)
  const [showMeaning, setShowMeaning] = useState(false)
  const [showGroupBoxes, setShowGroupBoxes] = useState(true)
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme)

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // ignore storage errors
    }
  }, [theme])

  const tCfg = getThemeConfig(theme)

  const handleSelectNode = useCallback((node: VocabNode | null) => {
    setSelectedNode(node)
    if (node) {
      setActiveGroupId(node.groupId)
    }
  }, [])

  const handleJumpToWord = useCallback((node: VocabNode) => {
    setSelectedNode(node)
    setActiveGroupId(node.groupId)
    graphRef.current?.focusNode(node.id)
  }, [])

  const handleSelectGroup = useCallback((groupId: string | null) => {
    setActiveGroupId(groupId)
    setSelectedNode(null)
    graphRef.current?.focusGroup(groupId)
  }, [])

  const handleResetAll = useCallback(() => {
    setSelectedNode(null)
    setActiveGroupId(null)
    graphRef.current?.fitAll()
  }, [])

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

  const activeGroup = selectedNode ? groupMap.get(selectedNode.groupId) : undefined
  const activeGroupWords = selectedNode ? (groupWordsMap.get(selectedNode.groupId) ?? []) : []

  return (
    <main className={`relative w-full h-full overflow-hidden transition-colors duration-300 ${tCfg.canvasClass} ${tCfg.pageTextClass}`}>
      {/* Fullscreen Knowledge Graph Canvas */}
      <div className="relative z-10 w-full h-full">
        <WordGraph
          ref={graphRef}
          dataset={dataset}
          selectedNodeId={selectedNode?.id ?? null}
          activeGroupId={activeGroupId}
          showMeaning={showMeaning}
          showGroupBoxes={showGroupBoxes}
          theme={theme}
          onSelectNode={handleSelectNode}
          onSelectGroup={handleSelectGroup}
        />
      </div>

      {/* Top Search & Controls */}
      <TopToolbar
        totalWords={dataset.meta.totalWords}
        totalGroups={dataset.meta.totalGroups}
        nodes={dataset.nodes}
        groupMap={groupMap}
        showMeaning={showMeaning}
        showGroupBoxes={showGroupBoxes}
        theme={theme}
        onToggleMeaning={() => setShowMeaning((v) => !v)}
        onToggleGroupBoxes={() => setShowGroupBoxes((v) => !v)}
        onChangeTheme={setTheme}
        onSelectSearchResult={handleJumpToWord}
        onResetAll={handleResetAll}
      />

      {/* Group Navigation Pills */}
      <GroupFilterBar
        groups={dataset.groups}
        totalWords={dataset.meta.totalWords}
        activeGroupId={activeGroupId}
        theme={theme}
        onSelectGroup={handleSelectGroup}
      />

      {/* Canvas Zoom / Reset Controls */}
      <GraphControls
        theme={theme}
        hasSelection={Boolean(selectedNode)}
        onZoomIn={() => graphRef.current?.zoomIn()}
        onZoomOut={() => graphRef.current?.zoomOut()}
        onFitAll={handleResetAll}
        onRelayout={() => graphRef.current?.relayout()}
      />

      {/* Subtle hint badge on bottom-right (PC only when no selection) */}
      {!selectedNode && (
        <div
          className={`pointer-events-none hidden md:flex fixed bottom-5 right-4 z-20 items-center gap-2 px-3 py-1.5 rounded-full text-xs border backdrop-blur-md ${tCfg.panelClass} ${tCfg.mutedTextClass}`}
        >
          <span>滚轮缩放 · 拖拽画布 · 点击任意单词查看释义与发音</span>
        </div>
      )}

      {/* Word Detail Card (PC right panel / Mobile bottom sheet) */}
      <WordDetailPanel
        node={selectedNode}
        group={activeGroup}
        groupWords={activeGroupWords}
        theme={theme}
        onClose={() => setSelectedNode(null)}
        onSelectWord={handleJumpToWord}
        onFocusGroup={handleSelectGroup}
      />
    </main>
  )
}

export default App
