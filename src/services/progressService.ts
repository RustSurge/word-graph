import type {
  AuthUser,
  WordLearningStatus,
  WordProgressEntry,
  WordProgressMap,
} from '../types/progress'
import type { VocabNode } from '../types/vocab'

const GUEST_PROGRESS_STORAGE_KEY = 'word-graph-guest-progress-v1'
const PENDING_SYNC_KEY_PREFIX = 'word-graph-pending-sync-v1:'

export interface PendingSyncEntry {
  status: WordLearningStatus | null
  updatedAt: number
}

export type PendingSyncMap = Record<string, PendingSyncEntry>

export function normalizeProgressKey(word: string): string {
  return word.trim().toLowerCase()
}

export function sanitizeProgressMap(raw: unknown): WordProgressMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const clean: WordProgressMap = {}
  const fallbackNow = Date.now()
  for (const [k, v] of Object.entries(raw)) {
    const key = normalizeProgressKey(k)
    if (!key || !v || typeof v !== 'object') continue
    const entry = v as Partial<WordProgressEntry>
    if (entry.status !== 'new' && entry.status !== 'known') continue
    const updatedAt =
      typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt) && entry.updatedAt > 0
        ? Math.floor(entry.updatedAt)
        : fallbackNow
    clean[key] = { status: entry.status, updatedAt }
  }
  return clean
}

export function mergeProgressMapsLocal(
  base: WordProgressMap,
  incoming: WordProgressMap
): WordProgressMap {
  const merged: WordProgressMap = { ...base }
  for (const [key, entry] of Object.entries(incoming)) {
    const prev = merged[key]
    if (!prev || entry.updatedAt >= prev.updatedAt) {
      merged[key] = entry
    }
  }
  return merged
}

export function loadGuestProgress(): WordProgressMap {
  if (typeof window === 'undefined') return {}
  try {
    const raw = localStorage.getItem(GUEST_PROGRESS_STORAGE_KEY)
    if (!raw) return {}
    return sanitizeProgressMap(JSON.parse(raw) as unknown)
  } catch {
    return {}
  }
}

export function saveGuestProgress(progress: WordProgressMap): void {
  if (typeof window === 'undefined') return
  try {
    if (Object.keys(progress).length === 0) {
      localStorage.removeItem(GUEST_PROGRESS_STORAGE_KEY)
    } else {
      localStorage.setItem(GUEST_PROGRESS_STORAGE_KEY, JSON.stringify(progress))
    }
  } catch {
    // ignore storage errors
  }
}

export function clearGuestProgress(): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.removeItem(GUEST_PROGRESS_STORAGE_KEY)
  } catch {
    // ignore storage errors
  }
}

function getPendingSyncStorageKey(userId: number): string {
  return `${PENDING_SYNC_KEY_PREFIX}${userId}`
}

export function sanitizePendingSyncMap(raw: unknown): PendingSyncMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const clean: PendingSyncMap = {}
  const fallbackNow = Date.now()
  for (const [k, v] of Object.entries(raw)) {
    const key = normalizeProgressKey(k)
    if (!key || !v || typeof v !== 'object') continue
    const entry = v as Partial<PendingSyncEntry>
    if (entry.status !== 'new' && entry.status !== 'known' && entry.status !== null) continue
    const updatedAt =
      typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt) && entry.updatedAt > 0
        ? Math.floor(entry.updatedAt)
        : fallbackNow
    clean[key] = { status: entry.status, updatedAt }
  }
  return clean
}

export function loadPendingSync(userId: number): PendingSyncMap {
  if (typeof window === 'undefined') return {}
  try {
    const raw = localStorage.getItem(getPendingSyncStorageKey(userId))
    if (!raw) return {}
    return sanitizePendingSyncMap(JSON.parse(raw) as unknown)
  } catch {
    return {}
  }
}

export function savePendingSync(userId: number, map: PendingSyncMap): void {
  if (typeof window === 'undefined') return
  try {
    const storageKey = getPendingSyncStorageKey(userId)
    if (Object.keys(map).length === 0) {
      localStorage.removeItem(storageKey)
    } else {
      localStorage.setItem(storageKey, JSON.stringify(map))
    }
  } catch {
    // ignore storage errors
  }
}

export function recordPendingSyncEntry(
  userId: number,
  wordKey: string,
  status: WordLearningStatus | null,
  updatedAt: number
): void {
  const key = normalizeProgressKey(wordKey)
  if (!key) return
  const current = loadPendingSync(userId)
  const existing = current[key]
  if (!existing || updatedAt >= existing.updatedAt) {
    current[key] = { status, updatedAt: Math.floor(updatedAt) }
    savePendingSync(userId, current)
  }
}

export function clearPendingSyncEntry(
  userId: number,
  wordKey: string,
  maxUpdatedAt: number
): void {
  const key = normalizeProgressKey(wordKey)
  if (!key) return
  const current = loadPendingSync(userId)
  const existing = current[key]
  if (!existing || existing.updatedAt > maxUpdatedAt) return
  delete current[key]
  savePendingSync(userId, current)
}

export function applyPendingSyncLocal(
  base: WordProgressMap,
  pending: PendingSyncMap
): WordProgressMap {
  const merged: WordProgressMap = { ...base }
  for (const [key, entry] of Object.entries(pending)) {
    const prev = merged[key]
    if (!prev || entry.updatedAt >= prev.updatedAt) {
      if (entry.status === null) {
        delete merged[key]
      } else {
        merged[key] = { status: entry.status, updatedAt: entry.updatedAt }
      }
    }
  }
  return merged
}

export function summarizeProgress(progress: WordProgressMap): {
  newCount: number
  knownCount: number
  totalCount: number
} {
  let newCount = 0
  let knownCount = 0
  for (const entry of Object.values(progress)) {
    if (entry.status === 'new') newCount += 1
    else if (entry.status === 'known') knownCount += 1
  }
  return { newCount, knownCount, totalCount: newCount + knownCount }
}

export function summarizeDeckProgress(
  progress: WordProgressMap,
  nodes: VocabNode[]
): { newCount: number; knownCount: number } {
  let newCount = 0
  let knownCount = 0
  for (const n of nodes) {
    const entry = progress[n.id.toLowerCase()]
    if (!entry) continue
    if (entry.status === 'new') newCount += 1
    else if (entry.status === 'known') knownCount += 1
  }
  return { newCount, knownCount }
}

export class ApiHttpError extends Error {
  readonly status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function parseJsonSafe(res: Response): Promise<Record<string, unknown> | null> {
  const ct = res.headers.get('content-type') ?? ''
  if (!ct.includes('application/json')) return null
  try {
    return (await res.json()) as Record<string, unknown>
  } catch {
    return null
  }
}

export async function fetchSessionUser(): Promise<{ user: AuthUser | null; apiAvailable: boolean }> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'same-origin' })
    const data = await parseJsonSafe(res)
    if (!res.ok || !data || !('user' in data)) {
      return { user: null, apiAvailable: false }
    }
    return {
      user: (data.user as AuthUser | null) ?? null,
      apiAvailable: true,
    }
  } catch {
    return { user: null, apiAvailable: false }
  }
}

async function submitAuth(
  endpoint: '/api/auth/login' | '/api/auth/register',
  username: string,
  password: string
): Promise<AuthUser> {
  let res: Response
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
  } catch {
    throw new Error('无法连接服务端，请确认网络或使用 wrangler pages dev 启动本地后端')
  }

  const data = await parseJsonSafe(res)
  if (!data) {
    throw new Error('当前静态预览环境未启用云端账号接口（部署至 Cloudflare Pages 或使用 cf:dev 后可用）')
  }
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : '请求失败，请稍后重试')
  }
  return data.user as AuthUser
}

export function loginAccount(username: string, password: string): Promise<AuthUser> {
  return submitAuth('/api/auth/login', username, password)
}

export function registerAccount(username: string, password: string): Promise<AuthUser> {
  return submitAuth('/api/auth/register', username, password)
}

export async function logoutAccount(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
  } catch {
    // ignore network failure on logout
  }
}

export async function fetchServerProgress(): Promise<WordProgressMap> {
  const res = await fetch('/api/progress', { credentials: 'same-origin' })
  const data = await parseJsonSafe(res)
  if (!res.ok || !data) {
    throw new ApiHttpError(
      typeof data?.error === 'string' ? data.error : '拉取云端学习进度失败',
      res.status
    )
  }
  return (data.items as WordProgressMap) ?? {}
}

export async function mergeServerProgress(items: WordProgressMap): Promise<WordProgressMap> {
  const res = await fetch('/api/progress/merge', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  })
  const data = await parseJsonSafe(res)
  if (!res.ok || !data) {
    throw new ApiHttpError(
      typeof data?.error === 'string' ? data.error : '同步本地进度到云端失败',
      res.status
    )
  }
  return (data.items as WordProgressMap) ?? {}
}

export async function updateServerWordProgress(
  wordKey: string,
  status: WordLearningStatus | null,
  updatedAt: number
): Promise<void> {
  const res = await fetch(`/api/progress/${encodeURIComponent(wordKey)}`, {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, updatedAt }),
  })
  if (!res.ok) {
    const data = await parseJsonSafe(res)
    throw new ApiHttpError(
      typeof data?.error === 'string' ? data.error : '保存学习进度失败',
      res.status
    )
  }
}

export async function changeAccountPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  let res: Response
  try {
    res = await fetch('/api/auth/password', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    })
  } catch {
    throw new Error('无法连接服务端，请确认网络后重试')
  }

  const data = await parseJsonSafe(res)
  if (!data) {
    throw new Error('当前静态预览环境不支持修改云端密码')
  }
  if (!res.ok) {
    throw new ApiHttpError(
      typeof data.error === 'string' ? data.error : '修改密码失败，请稍后重试',
      res.status
    )
  }
}

export function downloadProgressBackup(
  progressMap: WordProgressMap,
  username?: string | null
): void {
  if (typeof window === 'undefined') return
  const stats = summarizeProgress(progressMap)
  const payload = {
    app: 'word-knowledge-graph',
    version: 1,
    exportedAt: new Date().toISOString(),
    username: username ?? null,
    stats,
    items: progressMap,
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const dateTag = new Date().toISOString().slice(0, 10)
  const a = document.createElement('a')
  a.href = url
  a.download = `word-graph-progress-${dateTag}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function parseProgressBackupJson(rawText: string): WordProgressMap {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch {
    throw new Error('备份文件不是有效的 JSON 格式')
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('备份文件结构无效')
  }
  const obj = parsed as Record<string, unknown>
  const candidate = 'items' in obj && obj.items && typeof obj.items === 'object' ? obj.items : obj
  const clean = sanitizeProgressMap(candidate)
  if (Object.keys(clean).length === 0) {
    throw new Error('备份文件中未包含有效的生词或已掌握记录')
  }
  return clean
}
