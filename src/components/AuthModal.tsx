import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Cloud, Eye, EyeOff, KeyRound, Loader2, X } from 'lucide-react'
import { getThemeConfig } from '../constants/themes'
import type { ThemeMode } from '../types/vocab'

export type AuthModalMode = 'login' | 'register' | 'password'

interface AuthModalProps {
  open: boolean
  initialMode?: AuthModalMode
  currentUsername?: string | null
  theme: ThemeMode
  guestCount: number
  onClose: () => void
  onLogin: (username: string, password: string) => Promise<void>
  onRegister: (username: string, password: string) => Promise<void>
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>
}

export function AuthModal({
  open,
  initialMode = 'login',
  currentUsername,
  theme,
  guestCount,
  onClose,
  onLogin,
  onRegister,
  onChangePassword,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const usernameRef = useRef<HTMLInputElement | null>(null)
  const currentPassRef = useRef<HTMLInputElement | null>(null)
  const closeTimerRef = useRef<number | null>(null)
  const tCfg = getThemeConfig(theme)

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
        closeTimerRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (!open) {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
        closeTimerRef.current = null
      }
      return
    }
    setMode(initialMode)
    setError(null)
    setSuccessMsg(null)
    setPassword('')
    setNewPassword('')
    setConfirmPassword('')
  }, [open, initialMode])

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => {
      if (mode === 'password') {
        currentPassRef.current?.focus()
      } else {
        usernameRef.current?.focus()
      }
    }, 40)
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', handleKey)
    }
  }, [open, mode, submitting, onClose])

  if (!open) return null

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (mode === 'password') {
      if (password.length < 6) {
        setError('当前密码长度至少为 6 个字符')
        return
      }
      if (newPassword.length < 6) {
        setError('新密码长度至少需要 6 个字符')
        return
      }
      if (newPassword === password) {
        setError('新密码不能与当前密码相同')
        return
      }
      if (newPassword !== confirmPassword) {
        setError('两次输入的新密码不一致')
        return
      }

      setSubmitting(true)
      try {
        await onChangePassword(password, newPassword)
        setPassword('')
        setNewPassword('')
        setConfirmPassword('')
        setSuccessMsg('密码已更新，其他设备登录态已自动注销。')
        if (closeTimerRef.current !== null) {
          window.clearTimeout(closeTimerRef.current)
        }
        closeTimerRef.current = window.setTimeout(() => {
          closeTimerRef.current = null
          onClose()
        }, 900)
      } catch (err) {
        setError(err instanceof Error ? err.message : '修改密码失败，请稍后重试')
      } finally {
        setSubmitting(false)
      }
      return
    }

    const cleanName = username.trim()
    if (cleanName.length < 2 || cleanName.length > 24 || /[\s<>"'`\\/]/.test(cleanName)) {
      setError('用户名需为 2–24 个非空白字符，且不能包含特殊符号')
      return
    }
    if (password.length < 6) {
      setError('密码长度至少需要 6 个字符')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'register') {
        await onRegister(cleanName, password)
      } else {
        await onLogin(cleanName, password)
      }
      setPassword('')
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        onClick={() => !submitting && onClose()}
        className="fixed inset-0 bg-black/45 backdrop-blur-xs"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          mode === 'password'
            ? '修改账号密码'
            : mode === 'login'
              ? '登录云端进度账号'
              : '注册云端进度账号'
        }
        className={`relative z-10 w-full max-w-sm rounded-2xl border p-5 backdrop-blur-xl ${tCfg.panelSolidClass}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              {mode === 'password' ? (
                <KeyRound className="w-4 h-4" style={{ color: tCfg.swatch }} />
              ) : (
                <Cloud className="w-4 h-4" style={{ color: tCfg.swatch }} />
              )}
              <span>
                {mode === 'password'
                  ? '修改登录密码'
                  : mode === 'login'
                    ? '登录账号'
                    : '注册新账号'}
              </span>
            </h2>
            <p className={`mt-1 text-xs ${tCfg.mutedTextClass}`}>
              {mode === 'password'
                ? currentUsername
                  ? `当前账号：${currentUsername} · 修改后将保留当前设备登录状态`
                  : '更新当前账号的登录密码'
                : '云端保存生词与掌握进度，跨设备自动同步'}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className={`p-1 rounded-lg transition cursor-pointer ${tCfg.mutedTextClass} ${tCfg.hoverBgClass}`}
            aria-label="关闭弹窗"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {mode !== 'password' && (
          <div className={`mt-4 grid grid-cols-2 gap-1 p-1 rounded-xl border ${tCfg.subtleBgClass} ${tCfg.borderClass}`}>
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setError(null)
              }}
              className={`py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                mode === 'login' ? tCfg.accentBtnClass : tCfg.mutedTextClass
              }`}
            >
              登录
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register')
                setError(null)
              }}
              className={`py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                mode === 'register' ? tCfg.accentBtnClass : tCfg.mutedTextClass
              }`}
            >
              注册
            </button>
          </div>
        )}

        {mode !== 'password' && guestCount > 0 && (
          <div
            className="mt-3 px-3 py-2 rounded-xl border text-xs leading-relaxed"
            style={{
              backgroundColor: `${tCfg.swatch}12`,
              borderColor: `${tCfg.swatch}35`,
            }}
          >
            当前浏览器已标记 <span className="font-mono font-bold">{guestCount}</span> 个本地单词，
            {mode === 'login' ? '登录' : '注册'}成功后将自动合并同步到云端（跨词库共享）。
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {mode === 'password' ? (
            <>
              <div>
                <label className={`block text-xs font-medium mb-1 ${tCfg.mutedTextClass}`} htmlFor="wkg-cur-pass">
                  当前密码
                </label>
                <div className={`flex items-center rounded-xl border px-3 transition ${tCfg.borderClass}`}>
                  <input
                    id="wkg-cur-pass"
                    ref={currentPassRef}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="输入当前使用的密码"
                    className="w-full py-2 text-sm bg-transparent outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className={`p-1 rounded-md cursor-pointer ${tCfg.mutedTextClass}`}
                    aria-label={showPassword ? '隐藏密码' : '显示密码'}
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${tCfg.mutedTextClass}`} htmlFor="wkg-new-pass">
                  新密码
                </label>
                <input
                  id="wkg-new-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="至少 6 位新密码"
                  className={`w-full px-3 py-2 rounded-xl border text-sm bg-transparent outline-none transition ${tCfg.borderClass} focus:border-current`}
                />
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${tCfg.mutedTextClass}`} htmlFor="wkg-confirm-pass">
                  确认新密码
                </label>
                <input
                  id="wkg-confirm-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="再次输入新密码"
                  className={`w-full px-3 py-2 rounded-xl border text-sm bg-transparent outline-none transition ${tCfg.borderClass} focus:border-current`}
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className={`block text-xs font-medium mb-1 ${tCfg.mutedTextClass}`} htmlFor="wkg-auth-user">
                  用户名
                </label>
                <input
                  id="wkg-auth-user"
                  ref={usernameRef}
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="2–24 个字符（支持字母/数字/下划线）"
                  className={`w-full px-3 py-2 rounded-xl border text-sm bg-transparent outline-none transition ${tCfg.borderClass} focus:border-current`}
                />
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${tCfg.mutedTextClass}`} htmlFor="wkg-auth-pass">
                  密码
                </label>
                <div className={`flex items-center rounded-xl border px-3 transition ${tCfg.borderClass}`}>
                  <input
                    id="wkg-auth-pass"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="至少 6 位密码"
                    className="w-full py-2 text-sm bg-transparent outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className={`p-1 rounded-md cursor-pointer ${tCfg.mutedTextClass}`}
                    aria-label={showPassword ? '隐藏密码' : '显示密码'}
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </>
          )}

          {error && (
            <div className="px-3 py-2 rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs text-rose-500 leading-relaxed">
              {error}
            </div>
          )}

          {successMsg && (
            <div
              className={`px-3 py-2 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-xs leading-relaxed ${
                tCfg.isDark ? 'text-emerald-400' : 'text-emerald-600'
              }`}
            >
              {successMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={`w-full py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${tCfg.accentBtnClass} disabled:opacity-60`}
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {submitting
                ? '提交中...'
                : mode === 'password'
                  ? '确认修改密码'
                  : mode === 'login'
                    ? '登录并同步进度'
                    : '注册并同步进度'}
            </span>
          </button>
        </form>
      </div>
    </div>
  )
}
