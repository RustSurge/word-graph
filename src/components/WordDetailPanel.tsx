import { Compass, Sparkles, Volume2, X } from 'lucide-react'
import { speakWord } from '../services/vocabService'
import type { ThemeMode, VocabGroup, VocabNode } from '../types/vocab'

interface WordDetailPanelProps {
  node: VocabNode | null
  group: VocabGroup | undefined
  groupWords: VocabNode[]
  theme: ThemeMode
  onClose: () => void
  onSelectWord: (node: VocabNode) => void
  onFocusGroup: (groupId: string) => void
}

export function WordDetailPanel({
  node,
  group,
  groupWords,
  theme,
  onClose,
  onSelectWord,
  onFocusGroup,
}: WordDetailPanelProps) {
  if (!node) return null

  const isDark = theme === 'dark'
  const centerNode = groupWords.find((w) => w.isCenter)
  const peerWords = groupWords.filter((w) => w.id !== node.id)

  return (
    <aside
      aria-label="单词详情"
      className={`fixed z-30 shadow-2xl border backdrop-blur-xl transition-all
        bottom-0 inset-x-0 rounded-t-2xl max-h-[54vh] flex flex-col
        md:bottom-auto md:top-[128px] md:right-4 md:left-auto md:w-80 md:rounded-2xl md:max-h-[calc(100vh-152px)]
        ${
          isDark
            ? 'bg-slate-900/92 border-slate-700/80 text-slate-100'
            : 'bg-white/95 border-slate-200 text-slate-900'
        }`}
    >
      {/* Mobile drag indicator */}
      <div className="flex justify-center pt-2 pb-1 md:hidden">
        <div className={`w-10 h-1 rounded-full ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`} />
      </div>

      {/* Header */}
      <div className="px-4 pt-2 md:pt-4 pb-3 border-b border-slate-500/15">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-extrabold tracking-tight break-words">{node.word}</h2>
              {node.isCenter && (
                <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-semibold">
                  <Sparkles className="w-3 h-3" />
                  中心词
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-2 flex-wrap">
              <span className={`text-sm font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {node.phonetic}
              </span>
              <span
                className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                  isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {node.pos}
              </span>
              <button
                type="button"
                onClick={() => speakWord(node.word)}
                className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 hover:bg-indigo-500/25 transition cursor-pointer"
                title="点击朗读发音"
              >
                <Volume2 className="w-3.5 h-3.5" />
                发音
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg transition cursor-pointer ${
              isDark ? 'text-slate-400 hover:bg-slate-800 hover:text-slate-200' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
            }`}
            aria-label="关闭详情"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Meaning */}
        <p className={`mt-3 text-base font-medium leading-relaxed ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
          {node.meaning}
        </p>

        {/* Group badge */}
        {group && (
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onFocusGroup(group.id)}
              className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-medium transition cursor-pointer hover:opacity-90"
              style={{ backgroundColor: `${group.color}24`, color: group.color }}
              title="聚焦查看整个分组"
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: group.color }} />
              {group.name} · {group.nameEn}
              <Compass className="w-3 h-3 ml-0.5" />
            </button>
          </div>
        )}
      </div>

      {/* Connected / Group words */}
      <div className="px-4 py-3 overflow-y-auto thin-scrollbar flex-1 space-y-3">
        {!node.isCenter && centerNode && (
          <div>
            <div className={`text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              所属中心词
            </div>
            <button
              type="button"
              onClick={() => onSelectWord(centerNode)}
              className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between text-left transition cursor-pointer ${
                isDark
                  ? 'bg-slate-800/70 border-slate-700 hover:border-indigo-500/60'
                  : 'bg-slate-50 border-slate-200 hover:border-indigo-400'
              }`}
            >
              <div>
                <span className="font-bold text-sm">{centerNode.word}</span>
                <span className={`ml-2 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {centerNode.meaning}
                </span>
              </div>
              <span className="text-[10px] text-indigo-400 font-medium">查看</span>
            </button>
          </div>
        )}

        <div>
          <div className={`text-[11px] font-semibold uppercase tracking-wider mb-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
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
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-400 font-semibold'
                    : isDark
                      ? 'border-slate-700/80 bg-slate-800/60 text-slate-200 hover:border-indigo-400/60 hover:bg-slate-800'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-400 hover:bg-white'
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
