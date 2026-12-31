-- ============================================================================
-- 单词图谱（Word Knowledge Graph）Cloudflare D1 全量数据库初始化脚本
-- 说明：合并原 0001_init.sql 与 0002_study_plan.sql，包含：
--   1. users              用户账号表
--   2. sessions           登录会话表
--   3. user_word_progress 跨词库单词学习进度表
--   4. user_study_plans   用户学习计划配置表
--   5. user_plan_checkins 学习计划每日打卡快照表
--   6. _schema_docs       表与字段中文注释元数据表
-- 执行：本地 bun run cf:migrate:local / 远程 bun run cf:migrate:remote
-- 注：仅使用 CREATE TABLE IF NOT EXISTS（不含 DROP TABLE），避免误删线上数据。
-- ============================================================================

-- 1. 用户账号表（users）：存储注册账号与加盐哈希密码
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,                 -- 用户自增主键 ID
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,         -- 登录用户名（2–24 字符，不区分大小写唯一）
  password_hash TEXT NOT NULL,                          -- 密码哈希值（格式：pbkdf2_sha256$迭代次数$随机盐Hex$派生密钥Hex）
  created_at INTEGER NOT NULL                           -- 注册时间戳（毫秒级 Unix Epoch）
);

-- 2. 登录会话表（sessions）：存储 HttpOnly Cookie 对应的服务端会话令牌哈希
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,                                  -- 会话记录随机唯一 ID（32 位 Hex）
  token_hash TEXT NOT NULL UNIQUE,                      -- 客户端会话令牌的 SHA-256 摘要（不明文存储原始 Token）
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- 关联用户 ID，注销或删号时级联清理会话
  expires_at INTEGER NOT NULL,                          -- 会话过期时间戳（毫秒，默认签发后 30 天）
  created_at INTEGER NOT NULL                           -- 会话签发时间戳（毫秒）
);

-- 会话按用户查询索引（用于后续清理某用户全端会话）
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
-- 会话过期清理索引（用于签发新会话时批量清除已过期记录）
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

-- 3. 跨词库单词学习进度表（user_word_progress）：按规范化词头全词库共享「生词 / 已掌握」状态
CREATE TABLE IF NOT EXISTS user_word_progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- 关联用户 ID，删号时级联删除进度
  word_key TEXT NOT NULL,                               -- 规范化小写单词键（如 abandon、make-up，全系列词库共享同一状态）
  status TEXT NOT NULL CHECK (status IN ('new', 'known')), -- 学习状态：'new'=生词本，'known'=已掌握（取消标记直接删除该行）
  updated_at INTEGER NOT NULL,                          -- 客户端最后更新时间戳（毫秒，用于游客登录后按最新时间合并覆盖）
  PRIMARY KEY (user_id, word_key)                       -- 复合主键：确保同一用户对同一单词仅存一条状态记录
);

-- 按用户与状态筛选索引（快速统计各用户生词数与已掌握数）
CREATE INDEX IF NOT EXISTS idx_progress_user_status ON user_word_progress(user_id, status);

-- 4. 用户学习计划表（user_study_plans）：每个用户对每套词库最多保存一份当前计划配置
CREATE TABLE IF NOT EXISTS user_study_plans (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- 关联用户 ID，删号时级联删除计划
  deck_id TEXT NOT NULL,                                           -- 词库 ID（如 cet4-01、oxford-a1、story-a1）
  total_days INTEGER NOT NULL CHECK (total_days BETWEEN 7 AND 120), -- 计划总天数（7–120 天，可中途调整）
  weekly_review_day INTEGER NOT NULL DEFAULT 1 CHECK (weekly_review_day IN (0, 1)), -- 是否每 7 天设纯复习日（1=开启，0=关闭）
  is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)), -- 是否为当前激活展示的计划（1=当前激活）
  started_at INTEGER NOT NULL,                                     -- 计划首次创建时间戳（毫秒）
  updated_at INTEGER NOT NULL,                                     -- 计划最后修改时间戳（毫秒，用于多端合并）
  PRIMARY KEY (user_id, deck_id)                                   -- 复合主键：同一用户同一词库唯一一份计划
);

-- 按用户查询激活计划索引
CREATE INDEX IF NOT EXISTS idx_study_plans_user_active ON user_study_plans(user_id, is_active);

-- 5. 学习计划每日打卡表（user_plan_checkins）：锁定已完成天的句段与新词快照，中途改天数不打乱历史记录
CREATE TABLE IF NOT EXISTS user_plan_checkins (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- 关联用户 ID，删号时级联删除打卡
  deck_id TEXT NOT NULL,                                           -- 所属词库 ID（如 cet4-01、oxford-a1、story-a1）
  day_index INTEGER NOT NULL CHECK (day_index BETWEEN 1 AND 120),  -- 计划第几天（1..total_days）
  completed_date TEXT NOT NULL,                                    -- 完成当天的本地日期（YYYY-MM-DD，用于计算连续天数）
  completed_at INTEGER NOT NULL,                                   -- 打卡时间戳（毫秒，合并冲突时最新写入胜出）
  sentence_ids_json TEXT NOT NULL DEFAULT '[]',                    -- 当天锁定精读的短文句 ID 列表（JSON 数组）
  new_word_keys_json TEXT NOT NULL DEFAULT '[]',                   -- 当天锁定学习的新词键列表（JSON 数组）
  is_review_day INTEGER NOT NULL DEFAULT 0 CHECK (is_review_day IN (0, 1)), -- 是否为纯复习日（1=复习日，0=学习日）
  PRIMARY KEY (user_id, deck_id, day_index),                       -- 复合主键：同一计划每天唯一一条打卡
  FOREIGN KEY (user_id, deck_id) REFERENCES user_study_plans(user_id, deck_id) ON DELETE CASCADE -- 重置计划时级联清理打卡
);

-- 按用户与词库查询打卡列表索引
CREATE INDEX IF NOT EXISTS idx_plan_checkins_user_deck ON user_plan_checkins(user_id, deck_id);

-- 6. 数据库表与字段注释字典表（_schema_docs）：与主词库 db/vocab.db 保持一致，便于控制台检索结构说明
CREATE TABLE IF NOT EXISTS _schema_docs (
  table_name TEXT NOT NULL,                             -- 表名
  column_name TEXT NOT NULL,                            -- 字段名（'*' 表示整表说明）
  data_type TEXT NOT NULL,                              -- SQLite 数据类型
  nullable INTEGER NOT NULL CHECK (nullable IN (0, 1)), -- 是否允许 NULL（0=NOT NULL，1=可空）
  description TEXT NOT NULL,                            -- 中文业务含义与约束说明
  PRIMARY KEY (table_name, column_name)
);

-- 写入各表及字段详细中文注释
INSERT OR REPLACE INTO _schema_docs (table_name, column_name, data_type, nullable, description) VALUES
  ('users', '*', 'TABLE', 0, '云端用户账号表，记录用户名与 Web Crypto PBKDF2-SHA256 加盐密码哈希，支持跨设备登录同步学习进度。'),
  ('users', 'id', 'INTEGER', 0, '用户自增主键 ID'),
  ('users', 'username', 'TEXT', 0, '登录用户名（不区分大小写唯一，保留用户注册大小写展示）'),
  ('users', 'password_hash', 'TEXT', 0, '加盐 PBKDF2-SHA256 密码哈希（pbkdf2_sha256$100000$salt$hash），严禁存储明文密码'),
  ('users', 'created_at', 'INTEGER', 0, '账号注册时间（毫秒时间戳）'),

  ('sessions', '*', 'TABLE', 0, '登录会话表，对应浏览器 HttpOnly Cookie（wkg_session）的服务端校验状态。'),
  ('sessions', 'id', 'TEXT', 0, '会话唯一标识（随机 16 字节 Hex）'),
  ('sessions', 'token_hash', 'TEXT', 0, '浏览器持有随机令牌的 SHA-256 哈希，用于无状态边缘节点安全校验'),
  ('sessions', 'user_id', 'INTEGER', 0, '所属用户 ID（外键关联 users.id，级联删除）'),
  ('sessions', 'expires_at', 'INTEGER', 0, '会话过期时间（毫秒时间戳，默认 30 天有效期）'),
  ('sessions', 'created_at', 'INTEGER', 0, '会话创建时间（毫秒时间戳）'),

  ('user_word_progress', '*', 'TABLE', 0, '用户单词掌握进度表，按 word_key 跨全站 19 套词库（CET4 / Oxford A1–C1 / 情景剧双季）共享生词与已掌握状态。'),
  ('user_word_progress', 'user_id', 'INTEGER', 0, '所属用户 ID（外键关联 users.id，级联删除）'),
  ('user_word_progress', 'word_key', 'TEXT', 0, '统一小写单词键（如 abandon、decision-making），全词库通用'),
  ('user_word_progress', 'status', 'TEXT', 0, '学习标记状态：''new'' 表示生词，''known'' 表示已掌握；取消标记时删除对应行'),
  ('user_word_progress', 'updated_at', 'INTEGER', 0, '最后更新毫秒时间戳，用于离线/游客记录与云端合并时按最新写入胜出'),

  ('user_study_plans', '*', 'TABLE', 0, '用户自定义学习计划表，支持在任意词库上配置 7–120 天语境学习计划与每周复习日开关。'),
  ('user_study_plans', 'user_id', 'INTEGER', 0, '所属用户 ID（外键关联 users.id，级联删除）'),
  ('user_study_plans', 'deck_id', 'TEXT', 0, '词库标识（如 cet4-01、oxford-a1、story-a1）'),
  ('user_study_plans', 'total_days', 'INTEGER', 0, '计划总天数（约束范围 7–120，支持中途重排剩余天数）'),
  ('user_study_plans', 'weekly_review_day', 'INTEGER', 0, '每 7 天纯复习日开关：1=开启（6 学 1 复），0=关闭'),
  ('user_study_plans', 'is_active', 'INTEGER', 0, '是否为当前学习计划页面默认展示的词库计划：1=是，0=否'),
  ('user_study_plans', 'started_at', 'INTEGER', 0, '计划首次创建的毫秒时间戳'),
  ('user_study_plans', 'updated_at', 'INTEGER', 0, '计划配置最后更新的毫秒时间戳，用于游客/多端合并'),

  ('user_plan_checkins', '*', 'TABLE', 0, '学习计划每日打卡快照表，记录已完成天数的日期及句段/新词快照，修改总天数时历史进度保持锁定不变。'),
  ('user_plan_checkins', 'user_id', 'INTEGER', 0, '所属用户 ID（外键关联 users.id，级联删除）'),
  ('user_plan_checkins', 'deck_id', 'TEXT', 0, '所属词库标识（复合外键关联 user_study_plans，级联删除）'),
  ('user_plan_checkins', 'day_index', 'INTEGER', 0, '计划进度序号（从 1 开始，范围 1–120）'),
  ('user_plan_checkins', 'completed_date', 'TEXT', 0, '完成打卡的本地日期字符串（YYYY-MM-DD），用于计算连续打卡天数'),
  ('user_plan_checkins', 'completed_at', 'INTEGER', 0, '完成打卡的毫秒时间戳，多端合并同天记录时以最新为准'),
  ('user_plan_checkins', 'sentence_ids_json', 'TEXT', 0, '当天锁定句段的 sentence.id JSON 数组'),
  ('user_plan_checkins', 'new_word_keys_json', 'TEXT', 0, '当天锁定新词的 lowercase word_key JSON 数组'),
  ('user_plan_checkins', 'is_review_day', 'INTEGER', 0, '当天是否为复习日：1=复习日，0=学习日'),

  ('_schema_docs', '*', 'TABLE', 0, '数据库结构文档表，记录本库所有业务表与字段的中文注释，方便 D1 控制台或 SQLite 客户端直接查询。'),
  ('_schema_docs', 'table_name', 'TEXT', 0, '数据表名称'),
  ('_schema_docs', 'column_name', 'TEXT', 0, '字段名称（''*'' 代表表级注释）'),
  ('_schema_docs', 'data_type', 'TEXT', 0, 'SQLite 字段类型'),
  ('_schema_docs', 'nullable', 'INTEGER', 0, '是否可为空（0=不可空，1=可空）'),
  ('_schema_docs', 'description', 'TEXT', 0, '表或字段的中文用途说明');
