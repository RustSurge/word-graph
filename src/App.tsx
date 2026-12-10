import { useCallback, useRef, useState } from 'react'
import { GraphControls } from './components/GraphControls'
import { GroupFilterBar } from './components/GroupFilterBar'
import { TopToolbar } from './components/TopToolbar'
import { WordDetailPanel } from './components/WordDetailPanel'
import { WordGraph, type WordGraphHandle } from './components/WordGraph'
import { useVocabData } from './hooks/useVocabData'
import type { ThemeMode, VocabNode } from './types/vocab'

export function App() {
  const { dataset, loading, error, groupMap, groupWordsMap } = useVocabData()
  const graphRef = useRef<WordGraphHandle | null>(null)

  const [selectedNode, setSelectedNode] = useState<VocabNode | null>(null)
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null)
  const [showMeaning, setShowMeaning] = useState(false)
  const [showGroupBoxes, setShowGroupBoxes] = useState(true)
  const [theme, setTheme] = useState<ThemeMode>('dark')

  const isDark = theme === 'dark'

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
      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-950 text-slate-200 gap-3">
        <div className="w-9 h-9 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
        <p className="text-sm text-slate-400">正在加载英语单词知识图谱...</p>
      </div>
    )
  }

  if (error || !dataset) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-950 text-slate-200 p-6 text-center">
        <p className="text-base font-semibold text-rose-400">加载失败</p>
        <p className="mt-1 text-sm text-slate-400">{error ?? '未找到词库数据'}</p>
      </div>
    )
  }

  const activeGroup = selectedNode ? groupMap.get(selectedNode.groupId) : undefined
  const activeGroupWords = selectedNode ? (groupWordsMap.get(selectedNode.groupId) ?? []) : []

  return (
    <main
      className={`relative w-full h-full overflow-hidden transition-colors duration-200 ${
        isDark ? 'bg-[#090d16] text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      {/* Subtle radial ambient background */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: isDark
            ? 'radial-gradient(circle at 20% 20%, rgba(79,70,229,0.12), transparent 45%), radial-gradient(circle at 80% 80%, rgba(16,185,129,0.08), transparent 45%)'
            : 'radial-gradient(circle at 20% 20%, rgba(79,70,229,0.06), transparent 45%), radial-gradient(circle at 80% 80%, rgba(16,185,129,0.05), transparent 45%)',
        }}
      />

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
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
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
          className={`pointer-events-none hidden md:flex fixed bottom-5 right-4 z-20 items-center gap-2 px-3 py-1.5 rounded-full text-xs border backdrop-blur-md ${
            isDark
              ? 'bg-slate-900/75 border-slate-700/60 text-slate-400'
              : 'bg-white/80 border-slate-200 text-slate-500'
          }`}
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
