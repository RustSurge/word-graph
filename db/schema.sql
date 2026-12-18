-- =============================================================================
-- 单词知识图谱 · SQLite 数据底库结构 (db/vocab.db)
-- 说明：
--   1. words / topics / word_topics / dictionary / headwords 迁移整合自牛津 3000/5000 + ECDICT 底库；
--   2. words 表保留牛津原始释义页及音频外链字段用于本地参考，前端导出静态 JSON 时不使用这些外链；
--   3. decks / deck_words 管理本项目各系列词包（CET4 高频、Oxford A1/A2 等）的分组与结构化释义；
--   4. _schema_docs 表集中记录所有表、视图与字段的中文注释，便于图形化工具及 SQL 直接检索。
-- =============================================================================

PRAGMA foreign_keys = ON;

DROP VIEW IF EXISTS headwords;
DROP TABLE IF EXISTS deck_words;
DROP TABLE IF EXISTS decks;
DROP TABLE IF EXISTS word_topics;
DROP TABLE IF EXISTS topics;
DROP TABLE IF EXISTS dictionary;
DROP TABLE IF EXISTS words;
DROP TABLE IF EXISTS _schema_docs;

-- -----------------------------------------------------------------------------
-- 表名：words — 牛津 3000/5000 原始词条表（按「单词 + 词性」拆行）
-- -----------------------------------------------------------------------------
CREATE TABLE words (
    id              INTEGER PRIMARY KEY,        -- 自增主键 ID
    word            TEXT NOT NULL,              -- 单词拼写（保留原始大小写及短语空格/连字符）
    pos             TEXT NOT NULL,              -- 词性（英文标签，如 noun / verb / adjective 等）
    list_category   TEXT NOT NULL,              -- 词表归属：Oxford 3000 或 Oxford 5000（仅 5000 新增词）
    cefr_level      TEXT NOT NULL,              -- CEFR 欧洲语言标准等级：A1 / A2 / B1 / B2 / C1
    definition_url  TEXT NOT NULL,              -- 牛津词典释义页链接（仅保留底库数据，前端导出不使用）
    uk_mp3          TEXT NOT NULL,              -- 英式发音 MP3 外链（仅保留底库数据，前端导出不使用）
    uk_ogg          TEXT NOT NULL,              -- 英式发音 OGG 外链（仅保留底库数据，前端导出不使用）
    us_mp3          TEXT NOT NULL,              -- 美式发音 MP3 外链（仅保留底库数据，前端导出不使用）
    us_ogg          TEXT NOT NULL,              -- 美式发音 OGG 外链（仅保留底库数据，前端导出不使用）
    CHECK (list_category IN ('Oxford 3000', 'Oxford 5000')),
    CHECK (cefr_level IN ('A1', 'A2', 'B1', 'B2', 'C1'))
);

CREATE UNIQUE INDEX idx_words_unique ON words(word, pos, definition_url);
CREATE INDEX idx_words_word ON words(word);
CREATE INDEX idx_words_word_lower ON words(LOWER(word));
CREATE INDEX idx_words_level ON words(cefr_level);
CREATE INDEX idx_words_pos ON words(pos);
CREATE INDEX idx_words_category ON words(list_category);

-- -----------------------------------------------------------------------------
-- 表名：topics — 牛津主题层级分类表
-- -----------------------------------------------------------------------------
CREATE TABLE topics (
    id          INTEGER PRIMARY KEY,            -- 主题主键 ID
    category    TEXT NOT NULL,                  -- 一级主题大类（如 People / Animals / Health）
    topic       TEXT NOT NULL,                  -- 二级主题名称（如 Birds / Education）
    subtopic    TEXT NOT NULL,                  -- 三级子主题名称（如 Bird behaviour）
    sublist_key TEXT NOT NULL UNIQUE            -- 主题内部唯一标识符（如 bird_behaviour_t）
);

CREATE INDEX idx_topics_category ON topics(category);

-- -----------------------------------------------------------------------------
-- 表名：word_topics — 词条与主题多对多关联表
-- -----------------------------------------------------------------------------
CREATE TABLE word_topics (
    word_id  INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,   -- 关联词条 ID（words.id）
    topic_id INTEGER NOT NULL REFERENCES topics(id) ON DELETE CASCADE,  -- 关联主题 ID（topics.id）
    PRIMARY KEY (word_id, topic_id)
);

CREATE INDEX idx_word_topics_topic ON word_topics(topic_id);

-- -----------------------------------------------------------------------------
-- 表名：dictionary — ECDICT 开源词典基础释义与音标底稿表（MIT 协议）
-- -----------------------------------------------------------------------------
CREATE TABLE dictionary (
    word           TEXT PRIMARY KEY,            -- 小写标准词头拼写（主索引）
    phonetic       TEXT,                        -- ECDICT 基础音标
    translation_zh TEXT,                        -- 中文释义（多行原始释义）
    definition_en  TEXT,                        -- 英文释义
    frq            INTEGER                      -- 现代语料库词频排名（数值越小越常见）
);

-- -----------------------------------------------------------------------------
-- 表名：decks — 图谱词包元数据注册表
-- -----------------------------------------------------------------------------
CREATE TABLE decks (
    id              TEXT PRIMARY KEY,           -- 词包唯一标识（如 cet4-01 / oxford-a1）
    series          TEXT NOT NULL,              -- 所属系列名称（如 英语四级 · 高频词库）
    short_series    TEXT NOT NULL,              -- 顶部切换器紧凑系列简称（如 CET4 高频）
    part_index      INTEGER NOT NULL,           -- 系列内分册序号（从 1 开始）
    subtitle        TEXT NOT NULL,              -- 词包副标题（如 基础核心高频）
    cefr_level      TEXT,                       -- 关联 CEFR 等级（A1/A2 等；非分级词包可为空）
    word_count      INTEGER NOT NULL,           -- 目标词汇总量
    group_count     INTEGER NOT NULL,           -- 知识图谱语义分组数量
    sentence_count  INTEGER,                    -- 配套语境短文句子总数（未配置可为空）
    vocab_json_path TEXT NOT NULL,              -- 导出的图谱 JSON 相对路径
    essay_json_path TEXT                        -- 导出的语境短文 JSON 相对路径
);

-- -----------------------------------------------------------------------------
-- 表名：deck_words — 词包词条与语义分组明细表
-- -----------------------------------------------------------------------------
CREATE TABLE deck_words (
    deck_id         TEXT NOT NULL REFERENCES decks(id) ON DELETE CASCADE,   -- 所属词包 ID（decks.id）
    word_key        TEXT NOT NULL,              -- 统一小写词头拼写
    display_word    TEXT NOT NULL,              -- 图谱展示词形（保留专有名词大小写）
    oxford_word_id  INTEGER REFERENCES words(id) ON DELETE SET NULL,        -- 匹配到的牛津主词条 ID（words.id，可为空）
    group_id        TEXT NOT NULL,              -- 所属图谱语义分组 ID
    group_name      TEXT NOT NULL,              -- 所属语义分组中文名
    is_center       INTEGER NOT NULL DEFAULT 0, -- 是否为分组中心词（1 是 / 0 否）
    phonetic_us     TEXT NOT NULL DEFAULT '',   -- 美式 IPA 音标
    phonetic_uk     TEXT NOT NULL DEFAULT '',   -- 英式 IPA 音标
    meaning_zh      TEXT NOT NULL,              -- 汇总中文释义（全角分号 ； 分隔）
    meanings_json   TEXT NOT NULL DEFAULT '[]', -- 按词性对齐的结构化释义 JSON 数组
    PRIMARY KEY (deck_id, word_key),
    CHECK (is_center IN (0, 1))
);

CREATE INDEX idx_deck_words_group ON deck_words(deck_id, group_id);
CREATE INDEX idx_deck_words_oxford ON deck_words(oxford_word_id);

-- -----------------------------------------------------------------------------
-- 视图名：headwords — 词头归并视图（按小写拼写合并同一单词的多个词性）
-- 说明：等级取同一拼写所有词性中最低的 CEFR 等级；词表优先标为 Oxford 3000。
-- -----------------------------------------------------------------------------
CREATE VIEW headwords AS
SELECT
    LOWER(w.word) AS word_key,                  -- 统一小写标准词头
    MIN(w.id) AS id,                            -- 代表词条 ID（取最小 words.id）
    CASE MIN(CASE w.cefr_level
        WHEN 'A1' THEN 1
        WHEN 'A2' THEN 2
        WHEN 'B1' THEN 3
        WHEN 'B2' THEN 4
        ELSE 5
    END)
        WHEN 1 THEN 'A1'
        WHEN 2 THEN 'A2'
        WHEN 3 THEN 'B1'
        WHEN 4 THEN 'B2'
        ELSE 'C1'
    END AS cefr_level,                          -- 合并后的最低 CEFR 等级（A1 优先于 A2）
    MIN(w.list_category) AS list_category,      -- 词表归属（Oxford 3000 优先于 Oxford 5000）
    GROUP_CONCAT(DISTINCT w.pos) AS poses       -- 该词包含的全部词性集合（逗号分隔）
FROM words w
GROUP BY LOWER(w.word);

-- -----------------------------------------------------------------------------
-- 表名：_schema_docs — 数据库表/视图及字段中文注释字典表
-- -----------------------------------------------------------------------------
CREATE TABLE _schema_docs (
    table_name  TEXT NOT NULL,                  -- 表名或视图名
    column_name TEXT NOT NULL,                  -- 字段名（'*' 表示表或视图整体说明）
    data_type   TEXT NOT NULL,                  -- 对象或字段数据类型（TABLE / VIEW / TEXT / INTEGER）
    nullable    INTEGER NOT NULL DEFAULT 1,     -- 是否允许为空（1 允许 / 0 非空）
    description TEXT NOT NULL,                  -- 表或字段详细中文注释
    PRIMARY KEY (table_name, column_name),
    CHECK (nullable IN (0, 1))
);
