import { useEffect, useRef, useState } from 'react'
import { Cloud, Loader2, LogOut, User } from 'lucide-react'
import { getThemeConfig } from '../constants/themes'
import type { AuthUser } from '../types/progress'
import type { ThemeMode } from '../types/vocab'

interface AccountMenuButtonProps {
  user: AuthUser | null
  syncing: boolean
  stats: { newCount: number; knownCount: number; totalCount: number }
  theme: ThemeMode
  onOpenAuth: () => void
  onLogout: () => Promise<void>
}

export function AccountMenuButton({
  user,
  syncing,
  stats,
  theme,
  onOpenAuth,
  onLogout,
}: AccountMenuButtonProps) {
  const [open, setOpen] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const tCfg = getThemeConfig(theme)

  useEffect(() => {
    if (!open) return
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

  if (!user) {
    return (
      <button
        type="button"
        onClick={onOpenAuth}
        className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
        title={
          stats.totalCount > 0
            ? `本地已标记 ${stats.totalCount} 词（生词 ${stats.newCount} · 已掌握 ${stats.knownCount}），点击登录云端同步`
            : '登录或注册账号以云端同步学习进度'
        }
      >
        <User className="w-3.5 h-3.5" />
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
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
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
          className={`absolute right-0 mt-2 w-60 rounded-2xl border backdrop-blur-xl p-2 z-50 ${tCfg.panelSolidClass}`}
        >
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
            <div className={`mt-2 grid grid-cols-2 gap-1.5 text-[11px]`}>
              <div className={`px-2 py-1.5 rounded-lg border ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                <div className={tCfg.mutedTextClass}>生词本</div>
                <div className="font-mono font-bold text-xs mt-0.5">{stats.newCount} 词</div>
              </div>
              <div className={`px-2 py-1.5 rounded-lg border ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
                <div className={tCfg.mutedTextClass}>已掌握</div>
                <div className="font-mono font-bold text-xs mt-0.5">{stats.knownCount} 词</div>
              </div>
            </div>
          </div>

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
