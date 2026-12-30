import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ApiHttpError,
  applyPendingSyncLocal,
  changeAccountPassword,
  clearGuestProgress,
  clearPendingSyncEntry,
  fetchServerProgress,
  fetchSessionUser,
  loadGuestProgress,
  loadPendingSync,
  loginAccount,
  logoutAccount,
  mergeProgressMapsLocal,
  mergeServerProgress,
  normalizeProgressKey,
  recordPendingSyncEntry,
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

  const flushPendingSync = useCallback(
    async (userId: number, extraGuest?: WordProgressMap): Promise<WordProgressMap> => {
      const pending = loadPendingSync(userId)
      const upserts: WordProgressMap = {}
      const deletes: Array<[string, number]> = []

      for (const [key, entry] of Object.entries(pending)) {
        if (entry.status === null) {
          deletes.push([key, entry.updatedAt])
        } else {
          upserts[key] = { status: entry.status, updatedAt: entry.updatedAt }
        }
      }

      for (const [key, updatedAt] of deletes) {
        try {
          await updateServerWordProgress(key, null, updatedAt)
          clearPendingSyncEntry(userId, key, updatedAt)
        } catch (err) {
          if (err instanceof ApiHttpError && err.status === 401) throw err
          // Keep failed deletion in pending queue for next retry
        }
      }

      const hasExtraGuest = extraGuest ? Object.keys(extraGuest).length > 0 : false
      const mergedUpserts = mergeProgressMapsLocal(extraGuest ?? {}, upserts)
      let serverItems: WordProgressMap
      if (Object.keys(mergedUpserts).length > 0) {
        serverItems = await mergeServerProgress(mergedUpserts)
        for (const [key, entry] of Object.entries(upserts)) {
          clearPendingSyncEntry(userId, key, entry.updatedAt)
        }
        if (hasExtraGuest) clearGuestProgress()
      } else {
        serverItems = await fetchServerProgress()
      }

      return applyPendingSyncLocal(serverItems, loadPendingSync(userId))
    },
    []
  )

  // Restore active cloud session (and merge any guest marks or queued offline edits)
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
            const synced = await flushPendingSync(sessionUser.id, guestItems)
            if (active) setProgressMap(synced)
          } catch (err) {
            if (err instanceof ApiHttpError && err.status === 401) {
              if (active) {
                setUser(null)
                setProgressMap(loadGuestProgress())
              }
            } else if (active) {
              // Keep existing map with any pending local edits applied if initial cloud fetch fails
              setProgressMap((prev) => applyPendingSyncLocal(prev, loadPendingSync(sessionUser.id)))
            }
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
  }, [flushPendingSync])

  // Auto-flush queued edits when connectivity returns
  useEffect(() => {
    if (!user) return
    let active = true
    const handleOnline = () => {
      if (Object.keys(loadPendingSync(user.id)).length === 0) return
      setSyncing(true)
      void flushPendingSync(user.id)
        .then((synced) => {
          if (active) setProgressMap(synced)
        })
        .catch((err) => {
          if (err instanceof ApiHttpError && err.status === 401 && active) {
            setUser(null)
          }
        })
        .finally(() => {
          if (active) setSyncing(false)
        })
    }
    window.addEventListener('online', handleOnline)
    return () => {
      active = false
      window.removeEventListener('online', handleOnline)
    }
  }, [user, flushPendingSync])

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
        void updateServerWordProgress(key, nextStatus, now)
          .then(() => {
            clearPendingSyncEntry(user.id, key, now)
          })
          .catch((err) => {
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
              return
            }
            // Queue transient network/5xx errors for automatic retry on reconnect or reload
            recordPendingSyncEntry(user.id, key, nextStatus, now)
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
        const serverItems = await flushPendingSync(authedUser.id, guestItems)
        setProgressMap(serverItems)
      } finally {
        setSyncing(false)
      }
    },
    [flushPendingSync]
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
          setProgressMap(applyPendingSyncLocal(merged, loadPendingSync(user.id)))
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

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    try {
      await changeAccountPassword(currentPassword, newPassword)
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 401) {
        setUser(null)
        setProgressMap(loadGuestProgress())
      }
      throw err
    }
  }, [])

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
