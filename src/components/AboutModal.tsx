import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, RefreshCw, Smartphone, Wifi, WifiOff, X } from 'lucide-react'
import { VOCAB_DECKS } from '../constants/decks'
import { getThemeConfig } from '../constants/themes'
import { usePwaInstall } from '../hooks/usePwaInstall'
import type { ThemeMode } from '../types/vocab'

interface AboutModalProps {
  open: boolean
  theme: ThemeMode
  onClose: () => void
}

type UpdateState =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'offline' }
  | { kind: 'dev' }
  | { kind: 'up-to-date' }
  | { kind: 'update-available'; remoteVersion: string; remoteCommit: string }
  | { kind: 'error'; message: string }

interface RemoteVersionInfo {
  version: string
  commit: string
}

function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  if (/iPhone|iPad|iPod/i.test(ua)) return true
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
}

function waitForWorkerSettled(worker: ServiceWorker, timeoutMs = 2500): Promise<void> {
  if (
    worker.state === 'installed' ||
    worker.state === 'activated' ||
    worker.state === 'redundant'
  ) {
    return Promise.resolve()
  }
  return new Promise((resolve) => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      window.clearTimeout(timer)
      worker.removeEventListener('statechange', onStateChange)
      resolve()
    }
    const onStateChange = () => {
      if (
        worker.state === 'installed' ||
        worker.state === 'activated' ||
        worker.state === 'redundant'
      ) {
        finish()
      }
    }
    const timer = window.setTimeout(finish, timeoutMs)
    worker.addEventListener('statechange', onStateChange)
  })
}

async function fetchRemoteVersion(): Promise<RemoteVersionInfo | null> {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return null
    const ct = (res.headers.get('content-type') || '').toLowerCase()
    if (!ct.includes('application/json')) return null
    const data = (await res.json()) as Partial<RemoteVersionInfo>
    if (typeof data.version !== 'string' || !data.version.trim()) return null
    return {
      version: data.version.trim(),
      commit: typeof data.commit === 'string' ? data.commit.trim() : '',
    }
  } catch {
    return null
  }
}

export function AboutModal({ open, theme, onClose }: AboutModalProps) {
  const tCfg = getThemeConfig(theme)
  const { canInstall, promptInstall } = usePwaInstall()
  const currentVersion = (typeof __APP_VERSION__ === 'string' && __APP_VERSION__) || 'dev'
  const currentCommit = (typeof __APP_COMMIT__ === 'string' && __APP_COMMIT__) || ''

  const [online, setOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )
  const [updateState, setUpdateState] = useState<UpdateState>({ kind: 'idle' })

  const mountedRef = useRef(true)
  const checkingRef = useRef(false)
  const prevOpenRef = useRef(false)

  const standalone = useMemo(() => isStandaloneMode(), [])
  const iosTip = useMemo(() => isIosDevice(), [])
  const totalWords = useMemo(
    () => VOCAB_DECKS.reduce((sum, d) => sum + d.wordCount, 0),
    []
  )

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    if (!open) {
      prevOpenRef.current = false
      return
    }
    const justOpened = !prevOpenRef.current
    prevOpenRef.current = true
    if (justOpened) {
      setUpdateState((prev) =>
        prev.kind === 'update-available' || prev.kind === 'checking' ? prev : { kind: 'idle' }
      )
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  const handleCheckUpdate = useCallback(async () => {
    if (checkingRef.current) return
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setUpdateState({ kind: 'offline' })
      return
    }
    if (import.meta.env.DEV) {
      setUpdateState({ kind: 'dev' })
      return
    }

    checkingRef.current = true
    setUpdateState({ kind: 'checking' })

    const sw = typeof navigator !== 'undefined' && 'serviceWorker' in navigator
      ? navigator.serviceWorker
      : null
    let controllerChanged = false
    const onControllerChange = () => {
      controllerChanged = true
    }
    sw?.addEventListener('controllerchange', onControllerChange)

    try {
      const [remote, registration] = await Promise.all([
        fetchRemoteVersion(),
        sw
          ? sw
              .getRegistration()
              .then(async (reg) => {
                if (!reg) return null
                await reg.update().catch(() => undefined)
                return reg
              })
              .catch(() => null)
          : Promise.resolve(null),
      ])

      if (registration?.installing) {
        await waitForWorkerSettled(registration.installing, 2500)
      }

      if (!mountedRef.current) return

      const hasSwUpdate = Boolean(registration?.waiting) || controllerChanged
      const versionMismatch = Boolean(remote && remote.version !== currentVersion)
      const commitMismatch = Boolean(
        remote &&
          remote.commit &&
          currentCommit &&
          remote.commit !== currentCommit
      )

      if (versionMismatch || commitMismatch || hasSwUpdate) {
        setUpdateState({
          kind: 'update-available',
          remoteVersion: remote?.version ?? '',
          remoteCommit: remote?.commit ?? '',
        })
      } else if (remote) {
        setUpdateState({ kind: 'up-to-date' })
      } else {
        setUpdateState({
          kind: 'error',
          message: '检查更新失败，请检查网络后重试',
        })
      }
    } catch {
      if (mountedRef.current) {
        setUpdateState({
          kind: 'error',
          message: '检查更新失败，请检查网络后重试',
        })
      }
    } finally {
      sw?.removeEventListener('controllerchange', onControllerChange)
      checkingRef.current = false
    }
  }, [currentVersion, currentCommit])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="关于英语词汇图谱"
        className={`relative z-10 w-full max-w-md rounded-2xl border backdrop-blur-xl p-5 sm:p-6 space-y-4 ${tCfg.panelSolidClass}`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/favicon.svg"
              alt="英语词汇图谱"
              className="w-10 h-10 rounded-xl shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-base font-bold leading-tight truncate">英语词汇图谱</h2>
              <p className={`text-xs truncate ${tCfg.mutedTextClass}`}>
                Word Knowledge Graph
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-lg transition cursor-pointer shrink-0 ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
            aria-label="关闭关于弹窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Version & Update Card */}
        <div className={`rounded-xl border p-4 space-y-3 ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className={`text-xs font-medium ${tCfg.mutedTextClass}`}>当前版本</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono text-sm font-bold tracking-tight">
                {currentVersion}
              </span>
              {currentCommit && (
                <span
                  className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] font-semibold ${tCfg.accentSoftClass}`}
                >
                  #{currentCommit}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
            <span className={tCfg.mutedTextClass}>运行状态</span>
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center gap-1 font-medium"
                style={{
                  color: online
                    ? tCfg.isDark
                      ? '#4ADE80'
                      : '#15803D'
                    : tCfg.isDark
                      ? '#FBBF24'
                      : '#B45309',
                }}
              >
                {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                <span>{online ? '在线' : '离线'}</span>
              </span>
              <span className={`px-2 py-0.5 rounded-full border text-[10px] ${tCfg.borderClass} ${tCfg.mutedTextClass}`}>
                {standalone ? '已安装独立应用' : '浏览器访问'}
              </span>
            </div>
          </div>

          <div className={`pt-2 border-t space-y-2.5 ${tCfg.borderClass}`}>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={updateState.kind === 'checking'}
                onClick={() => {
                  void handleCheckUpdate()
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${updateState.kind === 'checking' ? 'animate-spin' : ''}`}
                />
                <span>{updateState.kind === 'checking' ? '正在检查...' : '检查更新'}</span>
              </button>

              {updateState.kind === 'update-available' && (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer hover:opacity-90 ${tCfg.accentBtnClass}`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>立即刷新更新</span>
                </button>
              )}
            </div>

            {updateState.kind === 'up-to-date' && (
              <p
                className="text-[11px] font-medium flex items-center gap-1.5"
                style={{ color: tCfg.isDark ? '#4ADE80' : '#15803D' }}
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>当前已是最新版本</span>
              </p>
            )}

            {updateState.kind === 'update-available' && (
              <p
                className="text-[11px] font-medium leading-relaxed"
                style={{ color: tCfg.isDark ? '#FBBF24' : '#B45309' }}
              >
                发现新版本
                {updateState.remoteVersion ? ` ${updateState.remoteVersion}` : ''}
                {updateState.remoteCommit ? ` (#${updateState.remoteCommit})` : ''}
                ，点击「立即刷新更新」加载最新内容。
              </p>
            )}

            {updateState.kind === 'offline' && (
              <p className={`text-[11px] ${tCfg.mutedTextClass}`}>
                当前处于离线状态，联网后可检查更新。
              </p>
            )}

            {updateState.kind === 'dev' && (
              <p className={`text-[11px] ${tCfg.mutedTextClass}`}>
                本地开发模式，构建部署后自动检测线上最新版本。
              </p>
            )}

            {updateState.kind === 'error' && (
              <p className="text-[11px] text-rose-500">{updateState.message}</p>
            )}
          </div>

          {!standalone && (
            canInstall ? (
              <button
                type="button"
                onClick={() => {
                  void promptInstall()
                }}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer ${tCfg.borderClass} ${tCfg.hoverBgClass}`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>安装到主屏幕</span>
              </button>
            ) : iosTip ? (
              <p className={`text-[11px] leading-relaxed ${tCfg.mutedTextClass}`}>
                iPhone / iPad：点击浏览器底部分享 →「添加到主屏幕」即可离线使用
              </p>
            ) : null
          )}
        </div>

        {/* Compact Info Footer */}
        <div className={`space-y-1 text-[11px] leading-relaxed ${tCfg.mutedTextClass}`}>
          <p>
            共 <span className="font-mono font-semibold">{VOCAB_DECKS.length}</span> 套词库 ·{' '}
            <span className="font-mono font-semibold">{totalWords.toLocaleString()}</span>{' '}
            词条（CET4 · Oxford A1–C1 · 情景剧 A/B 双季）
          </p>
          <p>本地自动保存，登录后通过 Cloudflare D1 跨设备同步，支持 PWA 离线学习。</p>
        </div>
      </div>
    </div>
  )
}
