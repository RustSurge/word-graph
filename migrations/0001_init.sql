-- ============================================================================
-- 单词图谱（Word Knowledge Graph）Cloudflare D1 云端数据库初始化脚本
-- 说明：包含用户账号表、会话令牌表、跨词库学习进度表，以及表/字段注释元数据表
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

-- 4. 数据库表与字段注释字典表（_schema_docs）：与主词库 db/vocab.db 保持一致，便于控制台检索结构说明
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

  ('user_word_progress', '*', 'TABLE', 0, '用户单词掌握进度表，按 word_key 跨 CET4 与 Oxford A1–C1 全系列词库共享生词与已掌握状态。'),
  ('user_word_progress', 'user_id', 'INTEGER', 0, '所属用户 ID（外键关联 users.id，级联删除）'),
  ('user_word_progress', 'word_key', 'TEXT', 0, '统一小写单词键（如 abandon、decision-making），全词库通用'),
  ('user_word_progress', 'status', 'TEXT', 0, '学习标记状态：''new'' 表示生词，''known'' 表示已掌握；取消标记时删除对应行'),
  ('user_word_progress', 'updated_at', 'INTEGER', 0, '最后更新毫秒时间戳，用于离线/游客记录与云端合并时按最新写入胜出'),

  ('_schema_docs', '*', 'TABLE', 0, '数据库结构文档表，记录本库所有业务表与字段的中文注释，方便 D1 控制台或 SQLite 客户端直接查询。'),
  ('_schema_docs', 'table_name', 'TEXT', 0, '数据表名称'),
  ('_schema_docs', 'column_name', 'TEXT', 0, '字段名称（''*'' 代表表级注释）'),
  ('_schema_docs', 'data_type', 'TEXT', 0, 'SQLite 字段类型'),
  ('_schema_docs', 'nullable', 'INTEGER', 0, '是否可为空（0=不可空，1=可空）'),
  ('_schema_docs', 'description', 'TEXT', 0, '表或字段的中文用途说明');
