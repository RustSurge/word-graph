import { Hono, type Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { generateRandomHex, hashPassword, sha256Hex, verifyPassword } from '../lib/crypto'

export interface D1PreparedStatementCompat {
  bind(...values: unknown[]): D1PreparedStatementCompat
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>
  run(): Promise<{ success: boolean }>
}

export interface D1DatabaseCompat {
  prepare(query: string): D1PreparedStatementCompat
  batch(statements: D1PreparedStatementCompat[]): Promise<unknown[]>
}

export interface Env {
  DB: D1DatabaseCompat
}

export interface AuthUser {
  id: number
  username: string
}

type WordLearningStatus = 'new' | 'known'
type WordProgressMap = Record<string, { status: WordLearningStatus; updatedAt: number }>

const SESSION_COOKIE = 'wkg_session'
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000
const SESSION_TTL_SEC = 30 * 24 * 60 * 60

export const app = new Hono<{
  Bindings: Env
  Variables: { user: AuthUser | null }
}>().basePath('/api')

// Fail fast with actionable JSON if Cloudflare D1 binding is missing
app.use('*', async (c, next) => {
  if (!c.env?.DB) {
    return c.json(
      { error: '云端数据库 D1 (DB) 尚未绑定，请先在 Cloudflare 控制台完成 D1 绑定与迁移' },
      503
    )
  }
  await next()
})

function validateUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (trimmed.length < 2 || trimmed.length > 24) return null
  if (/[\s<>"'`\\/\x00-\x1f]/.test(trimmed)) return null
  return trimmed
}

function validatePassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  if (raw.length < 6 || raw.length > 128) return null
  return raw
}

function normalizeWordKey(raw: string): string | null {
  const key = raw.trim().toLowerCase()
  if (!key || key.length > 80) return null
  return key
}

function isValidStatus(raw: unknown): raw is WordLearningStatus {
  return raw === 'new' || raw === 'known'
}

async function resolveSessionUser(c: Context<{ Bindings: Env; Variables: { user: AuthUser | null } }>): Promise<AuthUser | null> {
  const token = getCookie(c, SESSION_COOKIE)
  if (!token) return null
  const tokenHash = await sha256Hex(token)
  const now = Date.now()
  const row = await c.env.DB.prepare(
    `SELECT u.id AS id, u.username AS username, s.expires_at AS expires_at, s.id AS session_id
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?1
     LIMIT 1`
  )
    .bind(tokenHash)
    .first<{ id: number; username: string; expires_at: number; session_id: string }>()

  if (!row) return null
  if (row.expires_at <= now) {
    await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?1').bind(row.session_id).run()
    return null
  }
  return { id: row.id, username: row.username }
}

async function issueSession(
  c: Context<{ Bindings: Env; Variables: { user: AuthUser | null } }>,
  userId: number
): Promise<void> {
  const token = generateRandomHex(32)
  const sessionId = generateRandomHex(16)
  const tokenHash = await sha256Hex(token)
  const now = Date.now()
  const expiresAt = now + SESSION_TTL_MS

  // Prune expired sessions opportunistically and insert new session
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?1').bind(now),
    c.env.DB.prepare(
      'INSERT INTO sessions (id, token_hash, user_id, expires_at, created_at) VALUES (?1, ?2, ?3, ?4, ?5)'
    ).bind(sessionId, tokenHash, userId, expiresAt, now),
  ])

  const isHttps = new URL(c.req.url).protocol === 'https:'
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    path: '/',
    maxAge: SESSION_TTL_SEC,
    secure: isHttps,
  })
}

async function fetchUserProgress(db: D1DatabaseCompat, userId: number): Promise<WordProgressMap> {
  const { results } = await db
    .prepare('SELECT word_key, status, updated_at FROM user_word_progress WHERE user_id = ?1')
    .bind(userId)
    .all<{ word_key: string; status: WordLearningStatus; updated_at: number }>()

  const items: WordProgressMap = {}
  for (const row of results) {
    if (isValidStatus(row.status)) {
      items[row.word_key] = { status: row.status, updatedAt: Number(row.updated_at) }
    }
  }
  return items
}

// ==================== Auth Routes ====================

app.get('/auth/me', async (c) => {
  const user = await resolveSessionUser(c)
  return c.json({ user })
})

app.post('/auth/register', async (c) => {
  let body: Record<string, unknown>
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: '请求格式无效' }, 400)
  }

  const username = validateUsername(body.username)
  if (!username) {
    return c.json({ error: '用户名需为 2–24 个非空白字符，且不能包含特殊符号' }, 400)
  }
  const password = validatePassword(body.password)
  if (!password) {
    return c.json({ error: '密码长度需在 6–128 个字符之间' }, 400)
  }

  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE username = ?1 LIMIT 1')
    .bind(username)
    .first<{ id: number }>()
  if (existing) {
    return c.json({ error: '该用户名已被注册' }, 409)
  }

  const passwordHash = await hashPassword(password)
  const now = Date.now()
  try {
    await c.env.DB.prepare(
      'INSERT INTO users (username, password_hash, created_at) VALUES (?1, ?2, ?3)'
    )
      .bind(username, passwordHash, now)
      .run()
  } catch {
    return c.json({ error: '该用户名已被注册' }, 409)
  }

  const created = await c.env.DB.prepare('SELECT id, username FROM users WHERE username = ?1 LIMIT 1')
    .bind(username)
    .first<{ id: number; username: string }>()
  if (!created) {
    return c.json({ error: '注册失败，请重试' }, 500)
  }

  await issueSession(c, created.id)
  return c.json({ user: { id: created.id, username: created.username } }, 201)
})

app.post('/auth/login', async (c) => {
  let body: Record<string, unknown>
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: '请求格式无效' }, 400)
  }

  const username = validateUsername(body.username)
  const password = validatePassword(body.password)
  if (!username || !password) {
    return c.json({ error: '请输入有效的用户名和密码' }, 400)
  }

  const userRow = await c.env.DB.prepare(
    'SELECT id, username, password_hash FROM users WHERE username = ?1 LIMIT 1'
  )
    .bind(username)
    .first<{ id: number; username: string; password_hash: string }>()

  if (!userRow) {
    return c.json({ error: '用户名或密码错误' }, 401)
  }

  const ok = await verifyPassword(password, userRow.password_hash)
  if (!ok) {
    return c.json({ error: '用户名或密码错误' }, 401)
  }

  await issueSession(c, userRow.id)
  return c.json({ user: { id: userRow.id, username: userRow.username } })
})

app.post('/auth/logout', async (c) => {
  const token = getCookie(c, SESSION_COOKIE)
  if (token) {
    const tokenHash = await sha256Hex(token)
    await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(tokenHash).run()
  }
  const isHttps = new URL(c.req.url).protocol === 'https:'
  deleteCookie(c, SESSION_COOKIE, { path: '/', secure: isHttps })
  return c.json({ ok: true })
})

app.post('/auth/password', async (c) => {
  const user = await resolveSessionUser(c)
  if (!user) return c.json({ error: '请先登录' }, 401)

  let body: Record<string, unknown>
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: '请求格式无效' }, 400)
  }

  const currentPassword = validatePassword(body.currentPassword)
  const newPassword = validatePassword(body.newPassword)
  if (!currentPassword || !newPassword) {
    return c.json({ error: '当前密码与新密码长度需在 6–128 个字符之间' }, 400)
  }
  if (currentPassword === newPassword) {
    return c.json({ error: '新密码不能与当前密码相同' }, 400)
  }

  const userRow = await c.env.DB.prepare(
    'SELECT password_hash FROM users WHERE id = ?1 LIMIT 1'
  )
    .bind(user.id)
    .first<{ password_hash: string }>()
  if (!userRow) {
    return c.json({ error: '账号不存在或已被删除' }, 404)
  }

  const ok = await verifyPassword(currentPassword, userRow.password_hash)
  if (!ok) {
    // Use 403 so clients only treat 401 as an expired/missing session
    return c.json({ error: '当前密码不正确' }, 403)
  }

  const nextHash = await hashPassword(newPassword)
  const currentToken = getCookie(c, SESSION_COOKIE)
  const currentTokenHash = currentToken ? await sha256Hex(currentToken) : null

  const ops: D1PreparedStatementCompat[] = [
    c.env.DB.prepare('UPDATE users SET password_hash = ?1 WHERE id = ?2').bind(nextHash, user.id),
  ]
  if (currentTokenHash) {
    // Keep current browser active while revoking older sessions on other devices
    ops.push(
      c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?1 AND token_hash != ?2').bind(
        user.id,
        currentTokenHash
      )
    )
  }
  await c.env.DB.batch(ops)

  return c.json({ ok: true })
})

// ==================== Progress Routes ====================

app.get('/progress', async (c) => {
  const user = await resolveSessionUser(c)
  if (!user) return c.json({ error: '请先登录' }, 401)
  const items = await fetchUserProgress(c.env.DB, user.id)
  return c.json({ items })
})

app.put('/progress/:wordKey', async (c) => {
  const user = await resolveSessionUser(c)
  if (!user) return c.json({ error: '请先登录' }, 401)

  let rawParam = c.req.param('wordKey')
  try {
    rawParam = decodeURIComponent(rawParam)
  } catch {
    return c.json({ error: '无效的单词键' }, 400)
  }
  const wordKey = normalizeWordKey(rawParam)
  if (!wordKey) return c.json({ error: '无效的单词键' }, 400)

  let body: { status?: unknown; updatedAt?: unknown }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: '请求格式无效' }, 400)
  }

  if (body.status === null) {
    if (
      typeof body.updatedAt === 'number' &&
      Number.isFinite(body.updatedAt) &&
      body.updatedAt > 0
    ) {
      await c.env.DB.prepare(
        'DELETE FROM user_word_progress WHERE user_id = ?1 AND word_key = ?2 AND updated_at <= ?3'
      )
        .bind(user.id, wordKey, Math.floor(body.updatedAt))
        .run()
    } else {
      await c.env.DB.prepare(
        'DELETE FROM user_word_progress WHERE user_id = ?1 AND word_key = ?2'
      )
        .bind(user.id, wordKey)
        .run()
    }
    return c.json({ ok: true, wordKey, status: null })
  }

  if (!isValidStatus(body.status)) {
    return c.json({ error: '无效的标记状态' }, 400)
  }

  const updatedAt =
    typeof body.updatedAt === 'number' && Number.isFinite(body.updatedAt) && body.updatedAt > 0
      ? Math.floor(body.updatedAt)
      : Date.now()

  await c.env.DB.prepare(
    `INSERT INTO user_word_progress (user_id, word_key, status, updated_at)
     VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT(user_id, word_key) DO UPDATE SET
       status = excluded.status,
       updated_at = excluded.updated_at
     WHERE excluded.updated_at >= user_word_progress.updated_at`
  )
    .bind(user.id, wordKey, body.status, updatedAt)
    .run()

  return c.json({ ok: true, wordKey, status: body.status, updatedAt })
})

app.post('/progress/merge', async (c) => {
  const user = await resolveSessionUser(c)
  if (!user) return c.json({ error: '请先登录' }, 401)

  let body: { items?: unknown }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: '请求格式无效' }, 400)
  }

  if (!body.items || typeof body.items !== 'object' || Array.isArray(body.items)) {
    return c.json({ error: 'items 参数无效' }, 400)
  }

  const rawEntries = Object.entries(body.items as Record<string, unknown>)
  if (rawEntries.length > 10_000) {
    return c.json({ error: '单次同步词汇数量超出限制' }, 400)
  }

  const statements: D1PreparedStatementCompat[] = []
  const now = Date.now()

  for (const [rawKey, rawVal] of rawEntries) {
    const wordKey = normalizeWordKey(rawKey)
    if (!wordKey || !rawVal || typeof rawVal !== 'object') continue
    const val = rawVal as { status?: unknown; updatedAt?: unknown }
    if (!isValidStatus(val.status)) continue
    const updatedAt =
      typeof val.updatedAt === 'number' && Number.isFinite(val.updatedAt) && val.updatedAt > 0
        ? Math.floor(val.updatedAt)
        : now
    statements.push(
      c.env.DB.prepare(
        `INSERT INTO user_word_progress (user_id, word_key, status, updated_at)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(user_id, word_key) DO UPDATE SET
           status = excluded.status,
           updated_at = excluded.updated_at
         WHERE excluded.updated_at >= user_word_progress.updated_at`
      ).bind(user.id, wordKey, val.status, updatedAt)
    )
  }

  for (let i = 0; i < statements.length; i += 80) {
    await c.env.DB.batch(statements.slice(i, i + 80))
  }

  const items = await fetchUserProgress(c.env.DB, user.id)
  return c.json({ items })
})

export const onRequest = (context: { request: Request; env: Env }) => {
  return app.fetch(context.request, context.env)
}
