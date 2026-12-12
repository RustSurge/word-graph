import { BookOpenText, Compass, Sparkles, Volume2, X } from 'lucide-react'
import { getThemeConfig, resolveGroupColor } from '../constants/themes'
import { speakWord, useActiveSpeechKey } from '../services/vocabService'
import type { ThemeMode, VocabGroup, VocabNode } from '../types/vocab'

interface WordDetailPanelProps {
  node: VocabNode | null
  group: VocabGroup | undefined
  groupWords: VocabNode[]
  theme: ThemeMode
  onClose: () => void
  onSelectWord: (node: VocabNode) => void
  onFocusGroup: (groupId: string) => void
  onJumpToEssay?: (wordId: string) => void
}

export function WordDetailPanel({
  node,
  group,
  groupWords,
  theme,
  onClose,
  onSelectWord,
  onFocusGroup,
  onJumpToEssay,
}: WordDetailPanelProps) {
  if (!node) return null

  const tCfg = getThemeConfig(theme)
  const activeSpeechKey = useActiveSpeechKey()
  const speechKey = `graph-word:${node.id}`
  const isSpeaking = activeSpeechKey === speechKey
  const centerNode = groupWords.find((w) => w.isCenter)
  const peerWords = groupWords.filter((w) => w.id !== node.id)
  const groupAccent = group ? resolveGroupColor(group.id, group.color, theme) : '#6366F1'

  return (
    <aside
      aria-label="单词详情"
      className={`fixed z-30 border backdrop-blur-xl transition-all
        bottom-0 inset-x-0 rounded-t-2xl max-h-[54vh] flex flex-col
        md:bottom-auto md:top-[128px] md:right-4 md:left-auto md:w-80 md:rounded-2xl md:max-h-[calc(100vh-152px)]
        ${tCfg.panelSolidClass}`}
    >
      {/* Mobile drag indicator */}
      <div className="flex justify-center pt-2 pb-1 md:hidden">
        <div className={`w-10 h-1 rounded-full ${tCfg.isDark ? 'bg-white/20' : 'bg-black/15'}`} />
      </div>

      {/* Header */}
      <div className={`px-4 pt-2 md:pt-4 pb-3 border-b ${tCfg.borderClass}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-extrabold tracking-tight break-words">{node.word}</h2>
              {node.isCenter && (
                <span className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full font-semibold ${tCfg.accentSoftClass}`}>
                  <Sparkles className="w-3 h-3" />
                  中心词
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-2 flex-wrap">
              <span className={`text-sm font-mono ${tCfg.mutedTextClass}`}>{node.phonetic}</span>
              <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${tCfg.subtleBgClass}`}>
                {node.pos}
              </span>
              <button
                type="button"
                onClick={() => speakWord(node.word, speechKey)}
                className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full transition cursor-pointer hover:opacity-85 ${
                  isSpeaking ? tCfg.accentBtnClass : tCfg.accentSoftClass
                }`}
                title={isSpeaking ? '点击停止朗读' : '点击朗读发音'}
              >
                <Volume2 className={`w-3.5 h-3.5 ${isSpeaking ? 'animate-pulse' : ''}`} />
                {isSpeaking ? '停止' : '发音'}
              </button>
              {onJumpToEssay && (
                <button
                  type="button"
                  onClick={() => onJumpToEssay(node.id)}
                  className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
                  title="在语境作文中定位该词"
                >
                  <BookOpenText className="w-3 h-3" />
                  作文定位
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg transition cursor-pointer ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
            aria-label="关闭详情"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 text-base font-medium leading-relaxed">{node.meaning}</p>

        {group && (
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onFocusGroup(group.id)}
              className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium transition cursor-pointer hover:opacity-90"
              style={{ backgroundColor: `${groupAccent}16`, color: groupAccent }}
              title="聚焦查看整个分组"
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: groupAccent }} />
              {group.nameEn} · {group.name}
              <Compass className="w-3 h-3 ml-0.5" />
            </button>
          </div>
        )}
      </div>

      {/* Connected / Group words */}
      <div className="px-4 py-3 overflow-y-auto thin-scrollbar flex-1 space-y-3">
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
            {peerWords.map((peer) => (
              <button
                key={peer.id}
                type="button"
                onClick={() => onSelectWord(peer)}
                className={`px-2.5 py-1 rounded-lg text-xs border transition cursor-pointer ${
                  peer.isCenter
                    ? `${tCfg.accentSoftClass} border-transparent font-semibold`
                    : `${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.hoverBgClass}`
                }`}
                title={`${peer.word} ${peer.meaning}`}
              >
                {peer.word}
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  )
}
