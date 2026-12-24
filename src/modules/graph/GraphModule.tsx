import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GraphControls } from '../../components/GraphControls'
import { GroupFilterBar } from '../../components/GroupFilterBar'
import { TopToolbar } from '../../components/TopToolbar'
import { WordDetailPanel } from '../../components/WordDetailPanel'
import { WordGraph, type WordGraphHandle } from '../../components/WordGraph'
import { getThemeConfig } from '../../constants/themes'
import { summarizeDeckProgress } from '../../services/progressService'
import type { AppModule } from '../../types/essay'
import type { AuthUser, WordLearningStatus, WordProgressMap } from '../../types/progress'
import type { ThemeMode, VocabDataset, VocabGroup, VocabNode } from '../../types/vocab'

interface GraphModuleProps {
  dataset: VocabDataset
  groupMap: Map<string, VocabGroup>
  nodeMap: Map<string, VocabNode>
  groupWordsMap: Map<string, VocabNode[]>
  activeModule: AppModule
  activeDeckId: string
  isVisible: boolean
  theme: ThemeMode
  pendingFocusWordId: string | null
  user: AuthUser | null
  syncing: boolean
  progressMap: WordProgressMap
  progressStats: { newCount: number; knownCount: number; totalCount: number }
  onOpenAuth: () => void
  onLogout: () => Promise<void>
  onToggleWordStatus: (wordKey: string, targetStatus: WordLearningStatus) => void
  onClearPendingFocus: () => void
  onChangeModule: (module: AppModule) => void
  onChangeDeck: (deckId: string) => void
  onChangeTheme: (theme: ThemeMode) => void
  onJumpToEssay?: (wordId: string) => void
  onJumpToDeckWord: (deckId: string, wordId: string) => void
}

export function GraphModule({
  dataset,
  groupMap,
  nodeMap,
  groupWordsMap,
  activeModule,
  activeDeckId,
  isVisible,
  theme,
  pendingFocusWordId,
  user,
  syncing,
  progressMap,
  progressStats,
  onOpenAuth,
  onLogout,
  onToggleWordStatus,
  onClearPendingFocus,
  onChangeModule,
  onChangeDeck,
  onChangeTheme,
  onJumpToEssay,
  onJumpToDeckWord,
}: GraphModuleProps) {
  const graphRef = useRef<WordGraphHandle | null>(null)
  const topStackRef = useRef<HTMLDivElement | null>(null)
  const [selectedNode, setSelectedNode] = useState<VocabNode | null>(null)
  const [activeGroupId, setActiveGroupId] = useState<string | null>(
    () => dataset.groups[0]?.id ?? null
  )
  const [filterNewOnly, setFilterNewOnly] = useState(false)
  const [showMeaning, setShowMeaning] = useState(false)
  const [showGroupBoxes, setShowGroupBoxes] = useState(true)
  const [panelTopOffset, setPanelTopOffset] = useState(128)

  const deckProgress = useMemo(
    () => summarizeDeckProgress(progressMap, dataset.nodes),
    [progressMap, dataset.nodes]
  )

  useEffect(() => {
    if (deckProgress.newCount === 0 && filterNewOnly) {
      setFilterNewOnly(false)
    }
  }, [deckProgress.newCount, filterNewOnly])

  const tCfg = getThemeConfig(theme)

  // Track actual height of stacked TopToolbar + GroupFilterBar so WordDetailPanel never collides on wrap
  useEffect(() => {
    const el = topStackRef.current
    if (!el || !isVisible) return
    const measure = () => {
      const rect = el.getBoundingClientRect()
      if (rect.bottom > 0) {
        setPanelTopOffset(Math.ceil(rect.bottom) + 12)
      }
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [isVisible, activeDeckId, dataset.groups.length])

  // Ensure Cytoscape refreshes viewport bounds after display:none -> block reflow
  useEffect(() => {
    if (!isVisible || pendingFocusWordId) return
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        graphRef.current?.resize()
      })
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [isVisible, pendingFocusWordId])

  // Handle cross-module jump from Essay -> Graph with exact unobstructed centering
  useEffect(() => {
    if (!isVisible || !pendingFocusWordId) return
    const target = nodeMap.get(pendingFocusWordId)
    if (!target) {
      onClearPendingFocus()
      return
    }
    setSelectedNode(target)
    setActiveGroupId(target.groupId)
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        graphRef.current?.resize()
        graphRef.current?.focusNode(target.id)
        onClearPendingFocus()
      })
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [isVisible, pendingFocusWordId, nodeMap, onClearPendingFocus])

  // Escape clears selected node in Graph tab
  useEffect(() => {
    if (!isVisible) return
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement
      if (activeEl instanceof HTMLInputElement || activeEl instanceof HTMLTextAreaElement) return
      if (e.key === 'Escape' && selectedNode) {
        setSelectedNode(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isVisible, selectedNode])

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
    setFilterNewOnly(false)
    setActiveGroupId(groupId)
    setSelectedNode(null)
    graphRef.current?.focusGroup(groupId)
  }, [])

  const handleToggleFilterNew = useCallback(() => {
    setFilterNewOnly((prev) => {
      const next = !prev
      if (next) {
        setActiveGroupId(null)
        setSelectedNode(null)
        graphRef.current?.fitAll()
      }
      return next
    })
  }, [])

  const handleResetAll = useCallback(() => {
    setFilterNewOnly(false)
    setSelectedNode(null)
    setActiveGroupId(null)
    graphRef.current?.fitAll()
  }, [])

  const activeGroup = selectedNode ? groupMap.get(selectedNode.groupId) : undefined
  const activeGroupWords = selectedNode ? (groupWordsMap.get(selectedNode.groupId) ?? []) : []

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div className="relative z-10 w-full h-full">
        <WordGraph
          ref={graphRef}
          dataset={dataset}
          selectedNodeId={selectedNode?.id ?? null}
          activeGroupId={activeGroupId}
          showMeaning={showMeaning}
          showGroupBoxes={showGroupBoxes}
          theme={theme}
          progressMap={progressMap}
          filterNewOnly={filterNewOnly}
          onSelectNode={handleSelectNode}
          onSelectGroup={handleSelectGroup}
        />
      </div>

      <div
        ref={topStackRef}
        className="pointer-events-none fixed top-0 inset-x-0 z-30 px-3 md:px-5 pt-3 md:pt-4"
      >
        <div className="mx-auto max-w-7xl flex flex-col gap-2">
          <TopToolbar
            activeModule={activeModule}
            activeDeckId={activeDeckId}
            isVisible={isVisible}
            onChangeModule={onChangeModule}
            onChangeDeck={onChangeDeck}
            nodes={dataset.nodes}
            groupMap={groupMap}
            showMeaning={showMeaning}
            showGroupBoxes={showGroupBoxes}
            theme={theme}
            user={user}
            syncing={syncing}
            progressMap={progressMap}
            progressStats={progressStats}
            onOpenAuth={onOpenAuth}
            onLogout={onLogout}
            onToggleMeaning={() => setShowMeaning((v) => !v)}
            onToggleGroupBoxes={() => setShowGroupBoxes((v) => !v)}
            onChangeTheme={onChangeTheme}
            onSelectSearchResult={handleJumpToWord}
            onSelectGlobalResult={(match) => onJumpToDeckWord(match.deck.id, match.node.id)}
          />

          <GroupFilterBar
            groups={dataset.groups}
            totalWords={dataset.meta.totalWords}
            activeGroupId={activeGroupId}
            theme={theme}
            newWordCount={deckProgress.newCount}
            knownWordCount={deckProgress.knownCount}
            filterNewOnly={filterNewOnly}
            onToggleFilterNew={handleToggleFilterNew}
            onSelectGroup={handleSelectGroup}
          />
        </div>
      </div>

      <GraphControls
        theme={theme}
        hasSelection={Boolean(selectedNode)}
        onZoomIn={() => graphRef.current?.zoomIn()}
        onZoomOut={() => graphRef.current?.zoomOut()}
        onFitAll={handleResetAll}
        onRelayout={() => graphRef.current?.relayout()}
      />

      {!selectedNode && (
        <div
          className={`pointer-events-none hidden md:flex fixed bottom-5 right-4 z-20 items-center gap-2 px-3 py-1.5 rounded-full text-xs border backdrop-blur-md ${tCfg.panelClass} ${tCfg.mutedTextClass}`}
        >
          <span>滚轮缩放 · 拖拽平移 · 按 / 搜词 · 点击单词查看释义</span>
        </div>
      )}

      <WordDetailPanel
        node={selectedNode}
        group={activeGroup}
        groupWords={activeGroupWords}
        theme={theme}
        progressMap={progressMap}
        desktopTopOffset={panelTopOffset}
        onClose={() => setSelectedNode(null)}
        onSelectWord={handleJumpToWord}
        onFocusGroup={handleSelectGroup}
        onJumpToEssay={onJumpToEssay}
        onToggleWordStatus={onToggleWordStatus}
      />
    </div>
  )
}
