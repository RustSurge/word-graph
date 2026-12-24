import type {
  AuthUser,
  WordLearningStatus,
  WordProgressEntry,
  WordProgressMap,
} from '../types/progress'
import type { VocabNode } from '../types/vocab'

const GUEST_PROGRESS_STORAGE_KEY = 'word-graph-guest-progress-v1'

export function normalizeProgressKey(word: string): string {
  return word.trim().toLowerCase()
}

export function loadGuestProgress(): WordProgressMap {
  if (typeof window === 'undefined') return {}
  try {
    const raw = localStorage.getItem(GUEST_PROGRESS_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const clean: WordProgressMap = {}
    for (const [k, v] of Object.entries(parsed)) {
      const key = normalizeProgressKey(k)
      if (!key || !v || typeof v !== 'object') continue
      const entry = v as Partial<WordProgressEntry>
      if (entry.status !== 'new' && entry.status !== 'known') continue
      const updatedAt =
        typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt) && entry.updatedAt > 0
          ? entry.updatedAt
          : Date.now()
      clean[key] = { status: entry.status, updatedAt }
    }
    return clean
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
    throw new Error(typeof data?.error === 'string' ? data.error : '拉取云端学习进度失败')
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
    throw new Error(typeof data?.error === 'string' ? data.error : '同步本地进度到云端失败')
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
