-- ============================================================================
-- 单词图谱（Word Knowledge Graph）学习计划表迁移脚本
-- 说明：新增用户学习计划配置表与每日打卡记录表，支持跨词库多计划与 D1 云端同步
-- 执行：本地 bun run cf:migrate:local / 远程 bun run cf:migrate:remote
-- ============================================================================

-- 1. 用户学习计划表（user_study_plans）：每个用户对每套词库最多保存一份当前计划配置
CREATE TABLE IF NOT EXISTS user_study_plans (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- 关联用户 ID，删号时级联删除计划
  deck_id TEXT NOT NULL,                                           -- 词库 ID（如 cet4-01、oxford-a1）
  total_days INTEGER NOT NULL CHECK (total_days BETWEEN 7 AND 120), -- 计划总天数（7–120 天，可中途调整）
  weekly_review_day INTEGER NOT NULL DEFAULT 1 CHECK (weekly_review_day IN (0, 1)), -- 是否每 7 天设纯复习日（1=开启，0=关闭）
  is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)), -- 是否为当前激活展示的计划（1=当前激活）
  started_at INTEGER NOT NULL,                                     -- 计划首次创建时间戳（毫秒）
  updated_at INTEGER NOT NULL,                                     -- 计划最后修改时间戳（毫秒，用于多端合并）
  PRIMARY KEY (user_id, deck_id)                                   -- 复合主键：同一用户同一词库唯一一份计划
);

-- 按用户查询激活计划索引
CREATE INDEX IF NOT EXISTS idx_study_plans_user_active ON user_study_plans(user_id, is_active);

-- 2. 学习计划每日打卡表（user_plan_checkins）：锁定已完成天的句段与新词快照，中途改天数不打乱历史记录
CREATE TABLE IF NOT EXISTS user_plan_checkins (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- 关联用户 ID，删号时级联删除打卡
  deck_id TEXT NOT NULL,                                           -- 所属词库 ID（如 cet4-01、oxford-a1）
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

-- 3. 写入中文表与字段注释元数据（与 0001_init.sql 保持一致）
INSERT OR REPLACE INTO _schema_docs (table_name, column_name, data_type, nullable, description) VALUES
  ('user_study_plans', '*', 'TABLE', 0, '用户自定义学习计划表，支持在任意词库上配置 7–120 天语境学习计划与每周复习日开关。'),
  ('user_study_plans', 'user_id', 'INTEGER', 0, '所属用户 ID（外键关联 users.id，级联删除）'),
  ('user_study_plans', 'deck_id', 'TEXT', 0, '词库标识（如 cet4-01、oxford-a1）'),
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
  ('user_plan_checkins', 'is_review_day', 'INTEGER', 0, '当天是否为复习日：1=复习日，0=学习日');
