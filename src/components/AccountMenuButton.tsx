import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { BookMarked, Cloud, Download, KeyRound, Loader2, LogOut, Upload, User } from 'lucide-react'
import { getThemeConfig } from '../constants/themes'
import { parseProgressBackupJson } from '../services/progressService'
import type { AuthUser, WordLearningStatus, WordProgressMap } from '../types/progress'
import type { ThemeMode } from '../types/vocab'

interface AccountMenuButtonProps {
  user: AuthUser | null
  syncing: boolean
  stats: { newCount: number; knownCount: number; totalCount: number }
  theme: ThemeMode
  onOpenAuth: () => void
  onOpenChangePassword: () => void
  onOpenVocabBook: (filter?: WordLearningStatus | 'all') => void
  onExportProgress: () => void
  onImportProgress: (items: WordProgressMap) => Promise<{ importedCount: number }>
  onLogout: () => Promise<void>
}

export function AccountMenuButton({
  user,
  syncing,
  stats,
  theme,
  onOpenAuth,
  onOpenChangePassword,
  onOpenVocabBook,
  onExportProgress,
  onImportProgress,
  onLogout,
}: AccountMenuButtonProps) {
  const [open, setOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const tCfg = getThemeConfig(theme)

  useEffect(() => {
    if (!open) {
      setFeedback(null)
      return
    }
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const items = parseProgressBackupJson(text)
      const { importedCount } = await onImportProgress(items)
      setFeedback({ kind: 'ok', text: `已导入合并 ${importedCount} 词` })
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : '导入失败' })
    }
  }

  if (!user) {
    return (
      <button
        type="button"
        onClick={onOpenAuth}
        className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
        title={
          stats.totalCount > 0
            ? `本地已标记 ${stats.totalCount} 词（生词 ${stats.newCount} · 已掌握 ${stats.knownCount}），点击登录云端同步`
            : '登录或注册账号以云端同步学习进度'
        }
      >
        <User className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">登录</span>
        {stats.totalCount > 0 && (
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: tCfg.swatch }}
            aria-hidden="true"
          />
        )}
      </button>
    )
  }

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${
          open ? tCfg.accentSoftClass : `${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`
        }`}
        title={`已登录 ${user.username}（生词 ${stats.newCount} · 已掌握 ${stats.knownCount}）`}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        {syncing ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : (
          <Cloud className="w-3.5 h-3.5 shrink-0" style={{ color: tCfg.isDark ? '#4ADE80' : '#16A34A' }} />
        )}
        <span className="hidden sm:inline max-w-[76px] truncate">{user.username}</span>
      </button>

      {open && (
        <div
          className={`absolute right-0 mt-2 w-64 rounded-2xl border backdrop-blur-xl p-2 z-50 ${tCfg.panelSolidClass}`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="px-2.5 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold truncate">{user.username}</span>
              <span
                className="text-[10px] px-1.5 py-0.5 rounded font-medium"
                style={{
                  backgroundColor: tCfg.isDark ? 'rgba(34, 197, 94, 0.16)' : 'rgba(22, 163, 74, 0.12)',
                  color: tCfg.isDark ? '#4ADE80' : '#15803D',
                }}
              >
                云端同步中
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onOpenVocabBook('new')
                }}
                className={`px-2 py-1.5 rounded-lg border text-left transition cursor-pointer ${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
              >
                <div className={tCfg.mutedTextClass}>生词本</div>
                <div className="font-mono font-bold text-xs mt-0.5">{stats.newCount} 词</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onOpenVocabBook('known')
                }}
                className={`px-2 py-1.5 rounded-lg border text-left transition cursor-pointer ${tCfg.subtleBgClass} ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
              >
                <div className={tCfg.mutedTextClass}>已掌握</div>
                <div className="font-mono font-bold text-xs mt-0.5">{stats.knownCount} 词</div>
              </button>
            </div>
          </div>

          <div className={`my-1 border-t ${tCfg.borderClass}`} />

          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onOpenVocabBook('new')
            }}
            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${tCfg.hoverBgClass}`}
          >
            <BookMarked className="w-3.5 h-3.5 shrink-0" style={{ color: tCfg.swatch }} />
            <span>全局生词本与闪卡自测</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onExportProgress()
              setFeedback({ kind: 'ok', text: `已导出 ${stats.totalCount} 条进度备份` })
            }}
            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${tCfg.hoverBgClass}`}
          >
            <Download className={`w-3.5 h-3.5 shrink-0 ${tCfg.mutedTextClass}`} />
            <span>导出进度备份 (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${tCfg.hoverBgClass}`}
          >
            <Upload className={`w-3.5 h-3.5 shrink-0 ${tCfg.mutedTextClass}`} />
            <span>导入进度恢复 (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onOpenChangePassword()
            }}
            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${tCfg.hoverBgClass}`}
          >
            <KeyRound className={`w-3.5 h-3.5 shrink-0 ${tCfg.mutedTextClass}`} />
            <span>修改登录密码</span>
          </button>

          {feedback && (
            <div
              className={`mx-2 my-1 px-2.5 py-1.5 rounded-lg text-[11px] ${
                feedback.kind === 'ok'
                  ? `bg-emerald-500/12 ${tCfg.isDark ? 'text-emerald-400' : 'text-emerald-600'}`
                  : 'bg-rose-500/12 text-rose-500'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className={`my-1 border-t ${tCfg.borderClass}`} />

          <button
            type="button"
            disabled={loggingOut}
            onClick={async () => {
              setLoggingOut(true)
              try {
                await onLogout()
                setOpen(false)
              } finally {
                setLoggingOut(false)
              }
            }}
            className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-rose-500 transition cursor-pointer ${tCfg.hoverBgClass} disabled:opacity-50`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>{loggingOut ? '正在退出...' : '退出登录'}</span>
          </button>
        </div>
      )}
    </div>
  )
}
