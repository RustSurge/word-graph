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

interface StudyPlanCheckinDto {
  dayIndex: number
  completedDate: string
  completedAt: number
  sentenceIds: string[]
  newWordKeys: string[]
  isReviewDay: boolean
}

interface StudyPlanConfigDto {
  deckId: string
  totalDays: number
  weeklyReviewDay: boolean
  startedAt: number
  updatedAt: number
  checkins: Record<string, StudyPlanCheckinDto>
}

interface StudyPlanStoreDto {
  activeDeckId: string
  plans: Record<string, StudyPlanConfigDto>
  updatedAt: number
}

const DECK_ID_RE = /^[a-z0-9-]{2,40}$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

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

// ==================== Study Plan Helpers & Routes ====================

function isMissingPlanTableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '')
  return /no such table/i.test(msg) && /user_study_plans|user_plan_checkins/i.test(msg)
}

function clampPlanDays(raw: unknown, minDays = 7): number {
  const lower = Math.max(7, Math.floor(minDays))
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return Math.max(lower, 30)
  return Math.min(120, Math.max(lower, Math.round(raw)))
}

function sanitizeStringList(raw: unknown, maxLen: number, lowercase = false): string[] {
  if (!Array.isArray(raw)) return []
  const out = new Set<string>()
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const val = lowercase ? item.trim().toLowerCase() : item.trim()
    if (!val || val.length > 80) continue
    out.add(val)
    if (out.size >= maxLen) break
  }
  return Array.from(out)
}

function sanitizePlanCheckinDto(raw: unknown): StudyPlanCheckinDto | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const c = raw as Partial<StudyPlanCheckinDto>
  if (typeof c.dayIndex !== 'number' || !Number.isInteger(c.dayIndex) || c.dayIndex < 1 || c.dayIndex > 120) {
    return null
  }
  const completedAt =
    typeof c.completedAt === 'number' && Number.isFinite(c.completedAt) && c.completedAt > 0
      ? Math.floor(c.completedAt)
      : Date.now()
  const completedDate =
    typeof c.completedDate === 'string' && DATE_RE.test(c.completedDate)
      ? c.completedDate
      : new Date(completedAt).toISOString().slice(0, 10)
  return {
    dayIndex: c.dayIndex,
    completedDate,
    completedAt,
    sentenceIds: sanitizeStringList(c.sentenceIds, 300, false),
    newWordKeys: sanitizeStringList(c.newWordKeys, 1200, true),
    isReviewDay: Boolean(c.isReviewDay),
  }
}

function sanitizePlanConfigDto(raw: unknown): StudyPlanConfigDto | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const p = raw as Partial<StudyPlanConfigDto>
  if (typeof p.deckId !== 'string' || !DECK_ID_RE.test(p.deckId)) return null

  const checkins: Record<string, StudyPlanCheckinDto> = {}
  let maxDay = 0
  if (p.checkins && typeof p.checkins === 'object' && !Array.isArray(p.checkins)) {
    for (const val of Object.values(p.checkins)) {
      const clean = sanitizePlanCheckinDto(val)
      if (!clean) continue
      const k = String(clean.dayIndex)
      const prev = checkins[k]
      if (!prev || clean.completedAt >= prev.completedAt) {
        checkins[k] = clean
      }
      if (clean.dayIndex > maxDay) maxDay = clean.dayIndex
    }
  }

  const now = Date.now()
  const startedAt =
    typeof p.startedAt === 'number' && Number.isFinite(p.startedAt) && p.startedAt > 0
      ? Math.floor(p.startedAt)
      : now
  const updatedAt =
    typeof p.updatedAt === 'number' && Number.isFinite(p.updatedAt) && p.updatedAt > 0
      ? Math.floor(p.updatedAt)
      : startedAt

  return {
    deckId: p.deckId,
    totalDays: clampPlanDays(p.totalDays, Math.max(7, maxDay)),
    weeklyReviewDay: p.weeklyReviewDay !== false,
    startedAt,
    updatedAt,
    checkins,
  }
}

function sanitizePlanStoreDto(raw: unknown): StudyPlanStoreDto | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const s = raw as Partial<StudyPlanStoreDto>
  if (!s.plans || typeof s.plans !== 'object' || Array.isArray(s.plans)) return null

  const plans: Record<string, StudyPlanConfigDto> = {}
  let latestUpdated = 0
  for (const val of Object.values(s.plans)) {
    const clean = sanitizePlanConfigDto(val)
    if (!clean) continue
    plans[clean.deckId] = clean
    if (clean.updatedAt > latestUpdated) latestUpdated = clean.updatedAt
  }
  const deckIds = Object.keys(plans)
  if (deckIds.length === 0) return null

  const activeDeckId =
    typeof s.activeDeckId === 'string' && s.activeDeckId in plans ? s.activeDeckId : deckIds[0]
  const updatedAt =
    typeof s.updatedAt === 'number' && Number.isFinite(s.updatedAt) && s.updatedAt > 0
      ? Math.floor(s.updatedAt)
      : latestUpdated || Date.now()

  return { activeDeckId, plans, updatedAt }
}

function parseJsonArraySafe(raw: string, lowercase = false): string[] {
  try {
    return sanitizeStringList(JSON.parse(raw) as unknown, 1200, lowercase)
  } catch {
    return []
  }
}

async function fetchUserStudyPlanStore(
  db: D1DatabaseCompat,
  userId: number
): Promise<StudyPlanStoreDto | null> {
  const { results: planRows } = await db
    .prepare(
      `SELECT deck_id, total_days, weekly_review_day, is_active, started_at, updated_at
       FROM user_study_plans
       WHERE user_id = ?1
       ORDER BY updated_at DESC`
    )
    .bind(userId)
    .all<{
      deck_id: string
      total_days: number
      weekly_review_day: number
      is_active: number
      started_at: number
      updated_at: number
    }>()

  if (planRows.length === 0) return null

  const { results: checkinRows } = await db
    .prepare(
      `SELECT deck_id, day_index, completed_date, completed_at, sentence_ids_json, new_word_keys_json, is_review_day
       FROM user_plan_checkins
       WHERE user_id = ?1
       ORDER BY day_index ASC`
    )
    .bind(userId)
    .all<{
      deck_id: string
      day_index: number
      completed_date: string
      completed_at: number
      sentence_ids_json: string
      new_word_keys_json: string
      is_review_day: number
    }>()

  const plans: Record<string, StudyPlanConfigDto> = {}
  let activeDeckId = planRows[0].deck_id
  let maxUpdatedAt = 0

  for (const row of planRows) {
    if (row.is_active === 1) activeDeckId = row.deck_id
    const updatedAt = Number(row.updated_at)
    if (updatedAt > maxUpdatedAt) maxUpdatedAt = updatedAt
    plans[row.deck_id] = {
      deckId: row.deck_id,
      totalDays: Number(row.total_days),
      weeklyReviewDay: Number(row.weekly_review_day) === 1,
      startedAt: Number(row.started_at),
      updatedAt,
      checkins: {},
    }
  }

  for (const row of checkinRows) {
    const plan = plans[row.deck_id]
    if (!plan) continue
    plan.checkins[String(row.day_index)] = {
      dayIndex: Number(row.day_index),
      completedDate: row.completed_date,
      completedAt: Number(row.completed_at),
      sentenceIds: parseJsonArraySafe(row.sentence_ids_json, false),
      newWordKeys: parseJsonArraySafe(row.new_word_keys_json, true),
      isReviewDay: Number(row.is_review_day) === 1,
    }
  }

  return {
    activeDeckId,
    plans,
    updatedAt: maxUpdatedAt || Date.now(),
  }
}

async function writePlanConfigToDb(
  db: D1DatabaseCompat,
  userId: number,
  plan: StudyPlanConfigDto,
  setActive: boolean
): Promise<void> {
  const ops: D1PreparedStatementCompat[] = []
  if (setActive) {
    ops.push(db.prepare('UPDATE user_study_plans SET is_active = 0 WHERE user_id = ?1').bind(userId))
  }
  ops.push(
    db
      .prepare(
        `INSERT INTO user_study_plans (user_id, deck_id, total_days, weekly_review_day, is_active, started_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
         ON CONFLICT(user_id, deck_id) DO UPDATE SET
           total_days = excluded.total_days,
           weekly_review_day = excluded.weekly_review_day,
           is_active = CASE WHEN ?5 = 1 THEN 1 ELSE user_study_plans.is_active END,
           started_at = MIN(user_study_plans.started_at, excluded.started_at),
           updated_at = excluded.updated_at`
      )
      .bind(
        userId,
        plan.deckId,
        plan.totalDays,
        plan.weeklyReviewDay ? 1 : 0,
        setActive ? 1 : 0,
        plan.startedAt,
        plan.updatedAt
      )
  )
  ops.push(
    db
      .prepare('DELETE FROM user_plan_checkins WHERE user_id = ?1 AND deck_id = ?2')
      .bind(userId, plan.deckId)
  )
  for (const c of Object.values(plan.checkins)) {
    ops.push(
      db
        .prepare(
          `INSERT INTO user_plan_checkins
             (user_id, deck_id, day_index, completed_date, completed_at, sentence_ids_json, new_word_keys_json, is_review_day)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`
        )
        .bind(
          userId,
          plan.deckId,
          c.dayIndex,
          c.completedDate,
          c.completedAt,
          JSON.stringify(c.sentenceIds),
          JSON.stringify(c.newWordKeys),
          c.isReviewDay ? 1 : 0
        )
    )
  }

  for (let i = 0; i < ops.length; i += 80) {
    await db.batch(ops.slice(i, i + 80))
  }
}

app.get('/plan', async (c) => {
  const user = await resolveSessionUser(c)
  if (!user) return c.json({ error: '请先登录' }, 401)
  try {
    const store = await fetchUserStudyPlanStore(c.env.DB, user.id)
    return c.json({ store })
  } catch (err) {
    if (isMissingPlanTableError(err)) {
      return c.json(
        { error: '云端学习计划表尚未迁移，请先执行 0002_study_plan.sql（bun run cf:migrate:remote）' },
        503
      )
    }
    throw err
  }
})

app.put('/plan', async (c) => {
  const user = await resolveSessionUser(c)
  if (!user) return c.json({ error: '请先登录' }, 401)

  let body: { plan?: unknown; setActive?: unknown }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: '请求格式无效' }, 400)
  }

  const plan = sanitizePlanConfigDto(body.plan)
  if (!plan) return c.json({ error: '学习计划配置无效' }, 400)
  const setActive = body.setActive !== false

  try {
    await writePlanConfigToDb(c.env.DB, user.id, plan, setActive)
    const store = await fetchUserStudyPlanStore(c.env.DB, user.id)
    return c.json({ store })
  } catch (err) {
    if (isMissingPlanTableError(err)) {
      return c.json(
        { error: '云端学习计划表尚未迁移，请先执行 0002_study_plan.sql（bun run cf:migrate:remote）' },
        503
      )
    }
    throw err
  }
})

app.post('/plan/merge', async (c) => {
  const user = await resolveSessionUser(c)
  if (!user) return c.json({ error: '请先登录' }, 401)

  let body: { store?: unknown }
  try {
    body = await c.req.json()
  } catch {
    return c.json({ error: '请求格式无效' }, 400)
  }

  const incoming = sanitizePlanStoreDto(body.store)
  if (!incoming) return c.json({ error: '待合并的学习计划数据无效' }, 400)

  try {
    const existing = await fetchUserStudyPlanStore(c.env.DB, user.id)
    const allDeckIds = new Set([
      ...(existing ? Object.keys(existing.plans) : []),
      ...Object.keys(incoming.plans),
    ])

    const mergedActiveDeckId =
      existing && existing.updatedAt > incoming.updatedAt
        ? existing.activeDeckId
        : incoming.activeDeckId

    for (const deckId of allDeckIds) {
      const pA = existing?.plans[deckId]
      const pB = incoming.plans[deckId]
      if (pA && !pB) {
        if (deckId === mergedActiveDeckId) {
          await writePlanConfigToDb(c.env.DB, user.id, pA, true)
        }
        continue
      }
      if (!pA && pB) {
        await writePlanConfigToDb(c.env.DB, user.id, pB, deckId === mergedActiveDeckId)
        continue
      }
      if (!pA || !pB) continue

      const checkins: Record<string, StudyPlanCheckinDto> = { ...pA.checkins }
      let maxChecked = 0
      for (const [k, entry] of Object.entries(pB.checkins)) {
        const prev = checkins[k]
        if (!prev || entry.completedAt >= prev.completedAt) {
          checkins[k] = entry
        }
      }
      for (const entry of Object.values(checkins)) {
        if (entry.dayIndex > maxChecked) maxChecked = entry.dayIndex
      }
      const newer = pB.updatedAt >= pA.updatedAt ? pB : pA
      const mergedPlan: StudyPlanConfigDto = {
        deckId,
        totalDays: clampPlanDays(newer.totalDays, Math.max(7, maxChecked)),
        weeklyReviewDay: newer.weeklyReviewDay,
        startedAt: Math.min(pA.startedAt, pB.startedAt),
        updatedAt: Math.max(pA.updatedAt, pB.updatedAt),
        checkins,
      }
      await writePlanConfigToDb(c.env.DB, user.id, mergedPlan, deckId === mergedActiveDeckId)
    }

    const store = await fetchUserStudyPlanStore(c.env.DB, user.id)
    return c.json({ store })
  } catch (err) {
    if (isMissingPlanTableError(err)) {
      return c.json(
        { error: '云端学习计划表尚未迁移，请先执行 0002_study_plan.sql（bun run cf:migrate:remote）' },
        503
      )
    }
    throw err
  }
})

app.delete('/plan/:deckId', async (c) => {
  const user = await resolveSessionUser(c)
  if (!user) return c.json({ error: '请先登录' }, 401)
  const deckId = c.req.param('deckId').trim()
  if (!DECK_ID_RE.test(deckId)) return c.json({ error: '无效的词库 ID' }, 400)

  try {
    await c.env.DB.batch([
      c.env.DB.prepare('DELETE FROM user_plan_checkins WHERE user_id = ?1 AND deck_id = ?2').bind(
        user.id,
        deckId
      ),
      c.env.DB.prepare('DELETE FROM user_study_plans WHERE user_id = ?1 AND deck_id = ?2').bind(
        user.id,
        deckId
      ),
    ])

    const remaining = await fetchUserStudyPlanStore(c.env.DB, user.id)
    if (remaining) {
      const hasActiveRow = await c.env.DB.prepare(
        'SELECT deck_id FROM user_study_plans WHERE user_id = ?1 AND is_active = 1 LIMIT 1'
      )
        .bind(user.id)
        .first<{ deck_id: string }>()
      if (!hasActiveRow) {
        await c.env.DB.prepare(
          'UPDATE user_study_plans SET is_active = 1 WHERE user_id = ?1 AND deck_id = ?2'
        )
          .bind(user.id, remaining.activeDeckId)
          .run()
      }
    }

    return c.json({ store: remaining })
  } catch (err) {
    if (isMissingPlanTableError(err)) {
      return c.json(
        { error: '云端学习计划表尚未迁移，请先执行 0002_study_plan.sql（bun run cf:migrate:remote）' },
        503
      )
    }
    throw err
  }
})

export const onRequest = (context: { request: Request; env: Env }) => {
  return app.fetch(context.request, context.env)
}
