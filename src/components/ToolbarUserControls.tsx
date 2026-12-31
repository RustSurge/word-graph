import { BookMarked, Info, Smartphone } from 'lucide-react'
import { getThemeConfig } from '../constants/themes'
import { usePwaInstall } from '../hooks/usePwaInstall'
import type { AuthUser, WordLearningStatus, WordProgressMap } from '../types/progress'
import type { ThemeMode } from '../types/vocab'
import { AccountMenuButton } from './AccountMenuButton'
import { ThemePicker } from './ThemePicker'

export interface UserToolbarBundle {
  user: AuthUser | null
  syncing: boolean
  stats: { newCount: number; knownCount: number; totalCount: number }
  onOpenAuth: () => void
  onOpenChangePassword: () => void
  onOpenVocabBook: (filter?: WordLearningStatus | 'all') => void
  onOpenAbout: () => void
  onExportProgress: () => void
  onImportProgress: (items: WordProgressMap) => Promise<{ importedCount: number }>
  onLogout: () => Promise<void>
}

interface ToolbarUserControlsProps {
  theme: ThemeMode
  onChangeTheme: (theme: ThemeMode) => void
  userToolbar: UserToolbarBundle
}

export function ToolbarUserControls({
  theme,
  onChangeTheme,
  userToolbar,
}: ToolbarUserControlsProps) {
  const tCfg = getThemeConfig(theme)
  const { newCount, totalCount } = userToolbar.stats
  const { canInstall, promptInstall } = usePwaInstall()

  return (
    <>
      <button
        type="button"
        onClick={() => userToolbar.onOpenVocabBook(newCount > 0 ? 'new' : 'all')}
        className={`relative flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
        title={
          totalCount > 0
            ? `打开全局生词本与闪卡自测（生词 ${newCount} · 已记录 ${totalCount}）`
            : '打开全局生词本与闪卡自测'
        }
        aria-label="打开全局生词本"
      >
        <BookMarked
          className="w-3.5 h-3.5 shrink-0"
          style={newCount > 0 ? { color: tCfg.isDark ? '#FBBF24' : '#D97706' } : undefined}
        />
        <span className="hidden xl:inline">生词本</span>
        {newCount > 0 && (
          <span
            className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold leading-tight shrink-0"
            style={{
              backgroundColor: tCfg.isDark ? 'rgba(245, 158, 11, 0.2)' : 'rgba(217, 119, 6, 0.14)',
              color: tCfg.isDark ? '#FBBF24' : '#B45309',
            }}
          >
            {newCount}
          </span>
        )}
      </button>

      {canInstall && (
        <button
          type="button"
          onClick={() => {
            void promptInstall()
          }}
          className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
          title="安装到手机或桌面主屏幕，支持离线阅读"
          aria-label="安装应用"
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xl:inline">安装</span>
        </button>
      )}

      <ThemePicker theme={theme} onChangeTheme={onChangeTheme} />

      <AccountMenuButton
        user={userToolbar.user}
        syncing={userToolbar.syncing}
        stats={userToolbar.stats}
        theme={theme}
        onOpenAuth={userToolbar.onOpenAuth}
        onOpenChangePassword={userToolbar.onOpenChangePassword}
        onOpenVocabBook={userToolbar.onOpenVocabBook}
        onExportProgress={userToolbar.onExportProgress}
        onImportProgress={userToolbar.onImportProgress}
        onLogout={userToolbar.onLogout}
      />

      <button
        type="button"
        onClick={userToolbar.onOpenAbout}
        className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition cursor-pointer ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
        title="关于与检查更新"
        aria-label="关于与检查更新"
      >
        <Info className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden xl:inline">关于</span>
      </button>
    </>
  )
}
