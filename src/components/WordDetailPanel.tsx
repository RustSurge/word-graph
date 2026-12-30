import { useEffect, useRef } from 'react'
import { BookOpenText, Compass, Sparkles } from 'lucide-react'
import { getThemeConfig, resolveGroupColor } from '../constants/themes'
import type { WordLearningStatus, WordProgressMap } from '../types/progress'
import type { ThemeMode, VocabGroup, VocabNode } from '../types/vocab'
import { WordCardHeader } from './WordCardHeader'

interface WordDetailPanelProps {
  node: VocabNode | null
  group: VocabGroup | undefined
  groupWords: VocabNode[]
  theme: ThemeMode
  progressMap: WordProgressMap
  desktopTopOffset?: number
  onClose: () => void
  onSelectWord: (node: VocabNode) => void
  onFocusGroup: (groupId: string) => void
  onJumpToEssay?: (wordId: string) => void
  onToggleWordStatus: (wordKey: string, targetStatus: WordLearningStatus) => void
}

export function WordDetailPanel({
  node,
  group,
  groupWords,
  theme,
  progressMap,
  desktopTopOffset = 128,
  onClose,
  onSelectWord,
  onFocusGroup,
  onJumpToEssay,
  onToggleWordStatus,
}: WordDetailPanelProps) {
  const bodyScrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (bodyScrollRef.current) {
      bodyScrollRef.current.scrollTop = 0
    }
  }, [node?.id])

  if (!node) return null

  const tCfg = getThemeConfig(theme)
  const centerNode = groupWords.find((w) => w.isCenter)
  const peerWords = groupWords.filter((w) => w.id !== node.id)
  const groupAccent = group ? resolveGroupColor(group.id, group.color, theme) : tCfg.swatch

  return (
    <aside
      aria-label="单词详情"
      style={{ ['--graph-panel-top' as string]: `${desktopTopOffset}px` }}
      className={`fixed z-30 border backdrop-blur-xl transition-all
        bottom-0 inset-x-0 rounded-t-2xl max-h-[54vh] flex flex-col overflow-hidden
        md:bottom-auto md:top-[var(--graph-panel-top,128px)] md:right-4 md:left-auto md:w-[332px] md:rounded-2xl md:max-h-[calc(100vh-var(--graph-panel-top,128px)-20px)]
        ${tCfg.panelSolidClass}`}
    >
      {/* Mobile drag indicator */}
      <div className="flex justify-center pt-2 pb-1 md:hidden">
        <div className={`w-10 h-1 rounded-full ${tCfg.isDark ? 'bg-white/20' : 'bg-black/15'}`} />
      </div>

      {/* Unified Header (same US/UK phonetics + POS-aligned meanings as EssayWordPanel) */}
      <WordCardHeader
        word={node.word}
        phoneticUs={node.phoneticUs}
        phoneticUk={node.phoneticUk}
        fallbackPhonetic={node.phonetic}
        meanings={node.meanings}
        fallbackPos={node.pos}
        fallbackMeaning={node.meaning}
        theme={theme}
        speechScope="graph"
        progressStatus={progressMap[node.id.toLowerCase()]?.status ?? null}
        onToggleProgress={(targetStatus) => onToggleWordStatus(node.id, targetStatus)}
        onClose={onClose}
        className="px-4 pt-2.5 md:pt-4 pb-3.5"
        badge={
          node.isCenter ? (
            <span
              className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-semibold ${tCfg.accentSoftClass}`}
            >
              <Sparkles className="w-3 h-3" />
              中心词
            </span>
          ) : undefined
        }
        actionButton={
          onJumpToEssay ? (
            <button
              type="button"
              onClick={() => onJumpToEssay(node.id)}
              className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
              title="在语境短文中定位该词"
            >
              <BookOpenText className="w-3 h-3" />
              短文定位
            </button>
          ) : undefined
        }
        footer={
          group ? (
            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onFocusGroup(group.id)}
                className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium transition cursor-pointer hover:opacity-90"
                style={{ backgroundColor: `${groupAccent}16`, color: groupAccent }}
                title="聚焦查看整个分组"
              >
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: groupAccent }} />
                {group.nameEn ? `${group.nameEn} · ${group.name}` : group.name}
                <Compass className="w-3 h-3 ml-0.5" />
              </button>
            </div>
          ) : undefined
        }
      />

      {/* Connected / Group words */}
      <div
        ref={bodyScrollRef}
        className="px-4 py-3 overflow-y-auto thin-scrollbar flex-1 min-h-0 space-y-3"
      >
        {!node.isCenter && centerNode && (
          <div>
            <div className={`text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${tCfg.mutedTextClass}`}>
              所属中心词
            </div>
            <button
              type="button"
              onClick={() => onSelectWord(centerNode)}
              className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between text-left transition cursor-pointer ${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
            >
              <div>
                <span className="font-bold text-sm">{centerNode.word}</span>
                <span className={`ml-2 text-xs ${tCfg.mutedTextClass}`}>{centerNode.meaning}</span>
              </div>
              <span className="text-[10px] font-medium" style={{ color: tCfg.swatch }}>
                查看
              </span>
            </button>
          </div>
        )}

        <div>
          <div className={`text-[11px] font-semibold uppercase tracking-wider mb-2 ${tCfg.mutedTextClass}`}>
            {node.isCenter ? `该中心词关联单词 (${peerWords.length})` : `同组其他单词 (${peerWords.length})`}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {peerWords.map((peer) => {
              const peerStatus = progressMap[peer.id.toLowerCase()]?.status
              return (
                <button
                  key={peer.id}
                  type="button"
                  onClick={() => onSelectWord(peer)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border transition cursor-pointer ${
                    peer.isCenter
                      ? `${tCfg.accentSoftClass} border-transparent font-semibold`
                      : `${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.hoverBgClass}`
                  }`}
                  title={`${peer.word} ${peer.meaning}`}
                >
                  {peerStatus === 'new' && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                  )}
                  {peerStatus === 'known' && (
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  )}
                  <span>{peer.word}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </aside>
  )
}
