import { useCallback, useEffect, useRef, useState } from 'react'
import {
  clampPlanDays,
  clearGuestStudyPlan,
  clearPendingDeletedPlanDeck,
  createDefaultPlanConfig,
  deleteServerStudyPlan,
  fetchServerStudyPlan,
  getMaxCheckedDay,
  loadCachedUserStudyPlan,
  loadGuestStudyPlan,
  loadPendingDeletedPlanDecks,
  loadUserPlanDirty,
  mergeServerStudyPlan,
  mergeStudyPlanStoresLocal,
  MIN_PLAN_DAYS,
  recordPendingDeletedPlanDeck,
  saveCachedUserStudyPlan,
  saveGuestStudyPlan,
  saveServerStudyPlan,
  saveUserPlanDirty,
} from '../services/planService'
import { ApiHttpError } from '../services/progressService'
import type { StudyPlanCheckin, StudyPlanConfig, StudyPlanStore } from '../types/plan'
import type { AuthUser } from '../types/progress'

export function useStudyPlan(user: AuthUser | null) {
  const [store, setStore] = useState<StudyPlanStore | null>(() => loadGuestStudyPlan())
  const [syncing, setSyncing] = useState(false)
  const [syncNotice, setSyncNotice] = useState<string | null>(null)
  const dirtyRef = useRef(false)
  const storeRef = useRef<StudyPlanStore | null>(store)
  storeRef.current = store

  const persistLocal = useCallback(
    (next: StudyPlanStore | null, activeUser: AuthUser | null) => {
      if (activeUser) {
        saveCachedUserStudyPlan(activeUser.id, next)
      } else {
        saveGuestStudyPlan(next)
      }
    },
    []
  )

  const flushPendingDeletedDecks = useCallback(async (userId: number): Promise<boolean> => {
    const pending = loadPendingDeletedPlanDecks(userId)
    let allCleared = true
    for (const deckId of pending) {
      try {
        await deleteServerStudyPlan(deckId)
        clearPendingDeletedPlanDeck(userId, deckId)
      } catch (err) {
        if (err instanceof ApiHttpError && err.status === 401) throw err
        allCleared = false
      }
    }
    return allCleared
  }, [])

  // Load/merge plan when switching between guest and authenticated account
  useEffect(() => {
    if (!user) {
      dirtyRef.current = false
      setSyncNotice(null)
      setStore(loadGuestStudyPlan())
      return
    }

    let active = true
    setSyncing(true)
    setSyncNotice(null)

    const guestStore = loadGuestStudyPlan()
    const cachedUserStore = loadCachedUserStudyPlan(user.id)
    const hasPendingOffline = loadUserPlanDirty(user.id)
    const hasPendingDeletes = loadPendingDeletedPlanDecks(user.id).length > 0
    const displayStore = mergeStudyPlanStoresLocal(cachedUserStore, guestStore)

    if (displayStore) {
      setStore(displayStore)
    }

    const localToUpload = hasPendingOffline ? displayStore : guestStore
    const syncPromise = (async () => {
      if (hasPendingDeletes) {
        await flushPendingDeletedDecks(user.id)
      }
      return localToUpload
        ? mergeServerStudyPlan(localToUpload)
        : fetchServerStudyPlan()
    })()

    syncPromise
      .then((serverStore) => {
        if (!active) return
        dirtyRef.current = false
        saveUserPlanDirty(user.id, false)
        const remainingDeletes = loadPendingDeletedPlanDecks(user.id).length > 0
        setSyncNotice(remainingDeletes ? '部分云端计划删除暂未完成，稍后自动重试' : null)
        setStore(serverStore)
        saveCachedUserStudyPlan(user.id, serverStore)
        if (guestStore) clearGuestStudyPlan()
      })
      .catch((err) => {
        if (!active) return
        if (err instanceof ApiHttpError && err.status === 503) {
          setSyncNotice('云端计划表尚未迁移，当前已先保存在本地浏览器')
        } else if (err instanceof ApiHttpError && err.status === 401) {
          setStore(loadGuestStudyPlan())
        } else {
          if (localToUpload) {
            dirtyRef.current = true
            saveUserPlanDirty(user.id, true)
          }
          if (localToUpload || loadPendingDeletedPlanDecks(user.id).length > 0) {
            setSyncNotice('网络暂不可用，计划改动已先缓存在本地')
          }
        }
      })
      .finally(() => {
        if (active) setSyncing(false)
      })

    return () => {
      active = false
    }
  }, [user?.id, flushPendingDeletedDecks])

  // Auto-retry pending deletions and merges on reconnect
  useEffect(() => {
    if (!user) return
    let active = true
    const handleOnline = () => {
      const hasPendingDeletes = loadPendingDeletedPlanDecks(user.id).length > 0
      const hasPendingMerge = dirtyRef.current && Boolean(storeRef.current)
      if (!hasPendingDeletes && !hasPendingMerge) return
      setSyncing(true)
      void (async () => {
        try {
          const allDeletesCleared = hasPendingDeletes
            ? await flushPendingDeletedDecks(user.id)
            : true
          if (!active) return
          if (dirtyRef.current && storeRef.current) {
            const serverStore = await mergeServerStudyPlan(storeRef.current)
            if (!active) return
            dirtyRef.current = false
            saveUserPlanDirty(user.id, false)
            setStore(serverStore)
            saveCachedUserStudyPlan(user.id, serverStore)
          }
          if (!active) return
          const remainingDeletes = loadPendingDeletedPlanDecks(user.id).length > 0
          if (allDeletesCleared && !dirtyRef.current && !remainingDeletes) {
            setSyncNotice(null)
          }
        } catch {
          // Keep dirty/deleted flags for next attempt
        } finally {
          if (active) setSyncing(false)
        }
      })()
    }
    window.addEventListener('online', handleOnline)
    return () => {
      active = false
      window.removeEventListener('online', handleOnline)
    }
  }, [user, flushPendingDeletedDecks])

  const syncSinglePlan = useCallback(
    (plan: StudyPlanConfig, setActive: boolean) => {
      if (!user) return
      setSyncing(true)
      void saveServerStudyPlan(plan, setActive)
        .then((serverStore) => {
          if (!dirtyRef.current || Object.keys(storeRef.current?.plans ?? {}).length <= 1) {
            dirtyRef.current = false
            saveUserPlanDirty(user.id, false)
          }
          if (loadPendingDeletedPlanDecks(user.id).length === 0) {
            setSyncNotice(null)
          }
          if (serverStore) {
            setStore((prev) => {
              // Avoid clobbering even newer optimistic updates
              if (prev && prev.updatedAt > serverStore.updatedAt) return prev
              saveCachedUserStudyPlan(user.id, serverStore)
              return serverStore
            })
          }
        })
        .catch((err) => {
          dirtyRef.current = true
          saveUserPlanDirty(user.id, true)
          if (err instanceof ApiHttpError && err.status === 503) {
            setSyncNotice('云端计划表尚未迁移，当前已先保存在本地浏览器')
          } else {
            setSyncNotice('同步暂未成功，改动已安全保存在本地')
          }
        })
        .finally(() => {
          setSyncing(false)
        })
    },
    [user]
  )

  const upsertPlan = useCallback(
    (deckId: string, totalDays: number, weeklyReviewDay: boolean) => {
      const now = Date.now()
      const prevStore = storeRef.current
      const existing = prevStore?.plans[deckId]
      const minDays = existing ? Math.max(MIN_PLAN_DAYS, getMaxCheckedDay(existing.checkins)) : MIN_PLAN_DAYS
      const nextPlan: StudyPlanConfig = existing
        ? {
            ...existing,
            totalDays: clampPlanDays(totalDays, minDays),
            weeklyReviewDay,
            updatedAt: now,
          }
        : {
            ...createDefaultPlanConfig(deckId, totalDays, weeklyReviewDay),
            startedAt: now,
            updatedAt: now,
          }

      const nextStore: StudyPlanStore = {
        activeDeckId: deckId,
        plans: {
          ...(prevStore?.plans ?? {}),
          [deckId]: nextPlan,
        },
        updatedAt: now,
      }
      storeRef.current = nextStore
      setStore(nextStore)
      persistLocal(nextStore, user)
      if (user) clearPendingDeletedPlanDeck(user.id, deckId)
      syncSinglePlan(nextPlan, true)
      return nextPlan
    },
    [user, persistLocal, syncSinglePlan]
  )

  const selectPlanDeck = useCallback(
    (deckId: string) => {
      const prevStore = storeRef.current
      if (!prevStore || !(deckId in prevStore.plans)) return
      const now = Date.now()
      const updatedPlan: StudyPlanConfig = {
        ...prevStore.plans[deckId],
        updatedAt: now,
      }
      const nextStore: StudyPlanStore = {
        activeDeckId: deckId,
        plans: { ...prevStore.plans, [deckId]: updatedPlan },
        updatedAt: now,
      }
      storeRef.current = nextStore
      setStore(nextStore)
      persistLocal(nextStore, user)
      if (user) clearPendingDeletedPlanDeck(user.id, deckId)
      syncSinglePlan(updatedPlan, true)
    },
    [user, persistLocal, syncSinglePlan]
  )

  const toggleCheckin = useCallback(
    (deckId: string, checkin: StudyPlanCheckin) => {
      const prevStore = storeRef.current
      const existing = prevStore?.plans[deckId]
      if (!existing) return
      const now = Date.now()
      const key = String(checkin.dayIndex)
      const nextCheckins = { ...existing.checkins }
      if (key in nextCheckins) {
        delete nextCheckins[key]
      } else {
        nextCheckins[key] = { ...checkin, completedAt: now }
      }
      const minDays = Math.max(MIN_PLAN_DAYS, getMaxCheckedDay(nextCheckins))
      const nextPlan: StudyPlanConfig = {
        ...existing,
        totalDays: clampPlanDays(existing.totalDays, minDays),
        updatedAt: now,
        checkins: nextCheckins,
      }
      const nextStore: StudyPlanStore = {
        activeDeckId: deckId,
        plans: {
          ...prevStore.plans,
          [deckId]: nextPlan,
        },
        updatedAt: now,
      }
      storeRef.current = nextStore
      setStore(nextStore)
      persistLocal(nextStore, user)
      if (user) clearPendingDeletedPlanDeck(user.id, deckId)
      syncSinglePlan(nextPlan, true)
    },
    [user, persistLocal, syncSinglePlan]
  )

  const resetPlan = useCallback(
    (deckId: string) => {
      const prevStore = storeRef.current
      if (!prevStore || !(deckId in prevStore.plans)) return
      const nextPlans = { ...prevStore.plans }
      delete nextPlans[deckId]
      const remainingIds = Object.keys(nextPlans)
      const nextStore: StudyPlanStore | null =
        remainingIds.length > 0
          ? {
              activeDeckId:
                prevStore.activeDeckId === deckId ? remainingIds[0] : prevStore.activeDeckId,
              plans: nextPlans,
              updatedAt: Date.now(),
            }
          : null
      storeRef.current = nextStore
      setStore(nextStore)
      persistLocal(nextStore, user)
      if (user) {
        setSyncing(true)
        void deleteServerStudyPlan(deckId)
          .then(() => {
            clearPendingDeletedPlanDeck(user.id, deckId)
            if (!storeRef.current) {
              dirtyRef.current = false
              saveUserPlanDirty(user.id, false)
            }
            if (!dirtyRef.current && loadPendingDeletedPlanDecks(user.id).length === 0) {
              setSyncNotice(null)
            }
          })
          .catch((err) => {
            if (err instanceof ApiHttpError && err.status === 401) return
            recordPendingDeletedPlanDeck(user.id, deckId)
            setSyncNotice('已重置本地计划，云端删除稍后重试')
          })
          .finally(() => setSyncing(false))
      }
    },
    [user, persistLocal]
  )

  return {
    store,
    syncing,
    syncNotice,
    upsertPlan,
    selectPlanDeck,
    toggleCheckin,
    resetPlan,
  }
}
