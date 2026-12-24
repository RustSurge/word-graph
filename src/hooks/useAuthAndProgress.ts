import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ApiHttpError,
  changeAccountPassword,
  clearGuestProgress,
  fetchServerProgress,
  fetchSessionUser,
  loadGuestProgress,
  loginAccount,
  logoutAccount,
  mergeProgressMapsLocal,
  mergeServerProgress,
  normalizeProgressKey,
  registerAccount,
  saveGuestProgress,
  summarizeProgress,
  updateServerWordProgress,
} from '../services/progressService'
import type { AuthUser, WordLearningStatus, WordProgressMap } from '../types/progress'

export function useAuthAndProgress() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [apiAvailable, setApiAvailable] = useState<boolean>(true)
  const [authChecking, setAuthChecking] = useState<boolean>(true)
  const [progressMap, setProgressMap] = useState<WordProgressMap>(() => loadGuestProgress())
  const [syncing, setSyncing] = useState<boolean>(false)

  // Restore active cloud session (and merge any guest marks made before reload)
  useEffect(() => {
    let active = true
    fetchSessionUser()
      .then(async ({ user: sessionUser, apiAvailable: hasApi }) => {
        if (!active) return
        setApiAvailable(hasApi)
        setUser(sessionUser)
        if (sessionUser) {
          setSyncing(true)
          try {
            const guestItems = loadGuestProgress()
            const hasGuest = Object.keys(guestItems).length > 0
            const merged = hasGuest
              ? await mergeServerProgress(guestItems)
              : await fetchServerProgress()
            if (hasGuest) clearGuestProgress()
            if (active) setProgressMap(merged)
          } catch {
            // Keep existing map silently if initial cloud fetch fails
          } finally {
            if (active) setSyncing(false)
          }
        }
      })
      .finally(() => {
        if (active) setAuthChecking(false)
      })
    return () => {
      active = false
    }
  }, [])

  const setWordStatus = useCallback(
    (rawWordKey: string, nextStatus: WordLearningStatus | null) => {
      const key = normalizeProgressKey(rawWordKey)
      if (!key) return
      const now = Date.now()

      setProgressMap((prev) => {
        const next: WordProgressMap = { ...prev }
        if (nextStatus === null) {
          delete next[key]
        } else {
          next[key] = { status: nextStatus, updatedAt: now }
        }
        if (!user) {
          saveGuestProgress(next)
        }
        return next
      })

      if (user) {
        void updateServerWordProgress(key, nextStatus, now).catch((err) => {
          // If session expired on another device, seamlessly persist this change locally so it merges on next login
          if (err instanceof ApiHttpError && err.status === 401) {
            setUser(null)
            const guestNext = loadGuestProgress()
            if (nextStatus === null) {
              delete guestNext[key]
            } else {
              guestNext[key] = { status: nextStatus, updatedAt: now }
            }
            saveGuestProgress(guestNext)
          }
        })
      }
    },
    [user]
  )

  const toggleWordStatus = useCallback(
    (rawWordKey: string, targetStatus: WordLearningStatus) => {
      const key = normalizeProgressKey(rawWordKey)
      if (!key) return
      const current = progressMap[key]?.status ?? null
      setWordStatus(key, current === targetStatus ? null : targetStatus)
    },
    [progressMap, setWordStatus]
  )

  const authenticate = useCallback(
    async (mode: 'login' | 'register', username: string, password: string) => {
      const authedUser =
        mode === 'register'
          ? await registerAccount(username, password)
          : await loginAccount(username, password)

      setApiAvailable(true)
      setUser(authedUser)
      setSyncing(true)
      try {
        const guestItems = loadGuestProgress()
        const hasGuest = Object.keys(guestItems).length > 0
        const serverItems = hasGuest
          ? await mergeServerProgress(guestItems)
          : await fetchServerProgress()
        if (hasGuest) clearGuestProgress()
        setProgressMap(serverItems)
      } finally {
        setSyncing(false)
      }
    },
    []
  )

  const logout = useCallback(async () => {
    await logoutAccount()
    setUser(null)
    setProgressMap(loadGuestProgress())
  }, [])

  const importProgress = useCallback(
    async (importedItems: WordProgressMap): Promise<{ importedCount: number }> => {
      const importedCount = Object.keys(importedItems).length
      if (importedCount === 0) return { importedCount: 0 }

      if (user) {
        setSyncing(true)
        try {
          const merged = await mergeServerProgress(importedItems)
          setProgressMap(merged)
          return { importedCount }
        } catch (err) {
          if (err instanceof ApiHttpError && err.status === 401) {
            setUser(null)
            const fallbackMerged = mergeProgressMapsLocal(loadGuestProgress(), importedItems)
            saveGuestProgress(fallbackMerged)
            setProgressMap(fallbackMerged)
            return { importedCount }
          }
          throw err
        } finally {
          setSyncing(false)
        }
      }

      setProgressMap((prev) => {
        const next = mergeProgressMapsLocal(prev, importedItems)
        saveGuestProgress(next)
        return next
      })
      return { importedCount }
    },
    [user]
  )

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      try {
        await changeAccountPassword(currentPassword, newPassword)
      } catch (err) {
        if (err instanceof ApiHttpError && err.status === 401 && !user) {
          setUser(null)
        }
        throw err
      }
    },
    [user]
  )

  const stats = useMemo(() => summarizeProgress(progressMap), [progressMap])

  return {
    user,
    apiAvailable,
    authChecking,
    syncing,
    progressMap,
    stats,
    setWordStatus,
    toggleWordStatus,
    importProgress,
    changePassword,
    login: (u: string, p: string) => authenticate('login', u, p),
    register: (u: string, p: string) => authenticate('register', u, p),
    logout,
  }
}
