# -*- coding: utf-8 -*-
"""
构建并同步本地 SQLite 底库 D:\\temp\\单词图谱\\db\\vocab.db。

功能：
1. 执行 db/schema.sql 创建带完整注释的表、视图与 _schema_docs 字典表；
2. 从 D:\\temp\\英语\\site\\data\\oxford.db 迁入 words（含保留外链列）、topics、word_topics、dictionary；
3. 从 public/data/words-*.json 导入当前项目已有的词包（decks / deck_words）并自动关联 headwords；
4. 写入完整的表级与字段级中文注释到 _schema_docs，并执行完整性与外键校验。
"""

import json
import sqlite3
import sys
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
SCHEMA_PATH = ROOT / "db" / "schema.sql"
TARGET_DB = ROOT / "db" / "vocab.db"
OXFORD_DB = Path(r"D:\temp\英语\site\data\oxford.db")

SCHEMA_DOCS = [
    # words
    ("words", "*", "TABLE", 0, "牛津 3000/5000 原始词条表，按「单词 + 词性」拆行存储，保留释义页及发音外链仅作底库留存，前端导出静态 JSON 时不使用外链。"),
    ("words", "id", "INTEGER PRIMARY KEY", 0, "自增主键 ID"),
    ("words", "word", "TEXT", 0, "单词拼写（保留原始大小写及空格/连字符）"),
    ("words", "pos", "TEXT", 0, "词性英文标签（如 noun / verb / adjective 等 17 类）"),
    ("words", "list_category", "TEXT", 0, "词表归属：Oxford 3000 或 Oxford 5000（仅 5000 新增词）"),
    ("words", "cefr_level", "TEXT", 0, "CEFR 等级（A1 / A2 / B1 / B2 / C1）"),
    ("words", "definition_url", "TEXT", 0, "牛津官网释义页链接（仅底库保留，前端不使用）"),
    ("words", "uk_mp3", "TEXT", 0, "英式发音 MP3 外链（仅底库保留，前端不使用）"),
    ("words", "uk_ogg", "TEXT", 0, "英式发音 OGG 外链（仅底库保留，前端不使用）"),
    ("words", "us_mp3", "TEXT", 0, "美式发音 MP3 外链（仅底库保留，前端不使用）"),
    ("words", "us_ogg", "TEXT", 0, "美式发音 OGG 外链（仅底库保留，前端不使用）"),
    # topics
    ("topics", "*", "TABLE", 0, "牛津 Topics 主题层级表，包含 18 个一级大类与 464 个细分主题，用于知识图谱语义分组参考。"),
    ("topics", "id", "INTEGER PRIMARY KEY", 0, "主题主键 ID"),
    ("topics", "category", "TEXT", 0, "一级主题大类（如 People / Animals / Travel）"),
    ("topics", "topic", "TEXT", 0, "二级主题名称（如 Birds / Education）"),
    ("topics", "subtopic", "TEXT", 0, "三级子主题名称（如 Bird behaviour）"),
    ("topics", "sublist_key", "TEXT UNIQUE", 0, "主题唯一标识键（如 bird_behaviour_t）"),
    # word_topics
    ("word_topics", "*", "TABLE", 0, "词条与主题多对多关联表，记录牛津词条所属的主题标签。"),
    ("word_topics", "word_id", "INTEGER", 0, "外键：关联 words.id，支持级联删除"),
    ("word_topics", "topic_id", "INTEGER", 0, "外键：关联 topics.id，支持级联删除"),
    # dictionary
    ("dictionary", "*", "TABLE", 0, "ECDICT 开源英汉词典基础表（MIT 协议），用于补充基础音标、中英文释义与语料词频。"),
    ("dictionary", "word", "TEXT PRIMARY KEY", 0, "小写标准词头拼写"),
    ("dictionary", "phonetic", "TEXT", 1, "ECDICT 基础音标"),
    ("dictionary", "translation_zh", "TEXT", 1, "中文释义文本"),
    ("dictionary", "definition_en", "TEXT", 1, "英文释义文本"),
    ("dictionary", "frq", "INTEGER", 1, "语料库词频排名（数值越小越常用）"),
    # decks
    ("decks", "*", "TABLE", 0, "本项目知识图谱词包注册表，记录 CET4 高频及 Oxford CEFR 各词包元数据。"),
    ("decks", "id", "TEXT PRIMARY KEY", 0, "词包唯一 ID（如 cet4-01 / cet4-02 / oxford-a1）"),
    ("decks", "series", "TEXT", 0, "所属系列全称（如 英语四级 · 高频词库）"),
    ("decks", "short_series", "TEXT", 0, "顶部栏紧凑系列简称（如 CET4 高频）"),
    ("decks", "part_index", "INTEGER", 0, "系列内分册序号（从 1 开始）"),
    ("decks", "subtitle", "TEXT", 0, "词包副标题（如 基础核心高频）"),
    ("decks", "cefr_level", "TEXT", 1, "对应 CEFR 等级标记（A1 / A2 等，非分级词包可为空）"),
    ("decks", "word_count", "INTEGER", 0, "目标词汇总量"),
    ("decks", "group_count", "INTEGER", 0, "图谱语义分组数量"),
    ("decks", "sentence_count", "INTEGER", 1, "配套语境短文句子总数"),
    ("decks", "vocab_json_path", "TEXT", 0, "导出的图谱 JSON 相对路径"),
    ("decks", "essay_json_path", "TEXT", 1, "导出的语境短文 JSON 相对路径"),
    # deck_words
    ("deck_words", "*", "TABLE", 0, "本项目各词包的词汇归属、中心词标记、美/英音标与结构化中文释义明细表。"),
    ("deck_words", "deck_id", "TEXT", 0, "外键：所属词包 ID（decks.id）"),
    ("deck_words", "word_key", "TEXT", 0, "统一小写词头拼写"),
    ("deck_words", "display_word", "TEXT", 0, "图谱展示用拼写（保留专有名词大小写）"),
    ("deck_words", "oxford_word_id", "INTEGER", 1, "关联牛津主词条 ID（words.id，通过 headwords 匹配，未命中可为空）"),
    ("deck_words", "group_id", "TEXT", 0, "所属语义分组 ID"),
    ("deck_words", "group_name", "TEXT", 0, "所属语义分组中文名"),
    ("deck_words", "is_center", "INTEGER", 0, "是否为分组中心词（1 是 / 0 否）"),
    ("deck_words", "phonetic_us", "TEXT", 0, "美式 IPA 音标"),
    ("deck_words", "phonetic_uk", "TEXT", 0, "英式 IPA 音标"),
    ("deck_words", "meaning_zh", "TEXT", 0, "汇总中文释义（全角分号 ； 分隔）"),
    ("deck_words", "meanings_json", "TEXT", 0, "按词性对齐的结构化释义 JSON 数组"),
    # headwords view
    ("headwords", "*", "VIEW", 0, "词头归并视图：按小写拼写合并 words 表同词多词性，取最低 CEFR 等级并聚合词性列表。"),
    ("headwords", "word_key", "TEXT", 0, "统一小写标准词头拼写"),
    ("headwords", "id", "INTEGER", 0, "代表词条 ID（最小 words.id）"),
    ("headwords", "cefr_level", "TEXT", 0, "合并后取最低的 CEFR 等级（A1 优先于 A2）"),
    ("headwords", "list_category", "TEXT", 0, "优先归属分类（Oxford 3000 优先）"),
    ("headwords", "poses", "TEXT", 0, "包含的全部词性标签列表（逗号分隔）"),
    # _schema_docs
    ("_schema_docs", "*", "TABLE", 0, "数据库元数据注释字典表，记录所有表、视图与字段的中文含义说明。"),
    ("_schema_docs", "table_name", "TEXT", 0, "表名或视图名"),
    ("_schema_docs", "column_name", "TEXT", 0, "字段名（'*' 表示表或视图整体注释）"),
    ("_schema_docs", "data_type", "TEXT", 0, "对象或字段类型"),
    ("_schema_docs", "nullable", "INTEGER", 0, "是否允许为空（1 允许 / 0 非空）"),
    ("_schema_docs", "description", "TEXT", 0, "表或字段的详细中文注释"),
]


def main() -> None:
    if not OXFORD_DB.exists():
        raise FileNotFoundError(f"未找到源数据库：{OXFORD_DB}")

    TARGET_DB.parent.mkdir(parents=True, exist_ok=True)
    if TARGET_DB.exists():
        TARGET_DB.unlink()

    conn = sqlite3.connect(TARGET_DB)
    conn.execute("PRAGMA journal_mode = DELETE")
    conn.execute("PRAGMA foreign_keys = ON")

    schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
    conn.executescript(schema_sql)

    # 1. 从 oxford.db 迁入 words / topics / word_topics / dictionary
    src = sqlite3.connect(OXFORD_DB)
    words_rows = src.execute(
        "SELECT id, word, pos, list_category, cefr_level, definition_url, uk_mp3, uk_ogg, us_mp3, us_ogg FROM words ORDER BY id"
    ).fetchall()
    topics_rows = src.execute(
        "SELECT id, category, topic, subtopic, sublist_key FROM topics ORDER BY id"
    ).fetchall()
    wt_rows = src.execute("SELECT word_id, topic_id FROM word_topics ORDER BY word_id, topic_id").fetchall()
    dict_rows = src.execute(
        "SELECT word, phonetic, translation_zh, definition_en, frq FROM dictionary ORDER BY word"
    ).fetchall()
    src.close()

    conn.executemany(
        "INSERT INTO words (id, word, pos, list_category, cefr_level, definition_url, uk_mp3, uk_ogg, us_mp3, us_ogg) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        words_rows,
    )
    conn.executemany(
        "INSERT INTO topics (id, category, topic, subtopic, sublist_key) VALUES (?, ?, ?, ?, ?)",
        topics_rows,
    )
    conn.executemany("INSERT INTO word_topics (word_id, topic_id) VALUES (?, ?)", wt_rows)
    conn.executemany(
        "INSERT INTO dictionary (word, phonetic, translation_zh, definition_en, frq) VALUES (?, ?, ?, ?, ?)",
        dict_rows,
    )

    # 2. 注册现有项目词包并写入 deck_words
    headword_map = dict(conn.execute("SELECT word_key, id FROM headwords").fetchall())

    existing_decks = [
        ("cet4-01", "英语四级 · 高频词库", "CET4 高频", 1, "基础核心高频", None, 351, 10, 35, "data/words-351.json", "data/essay-351.json"),
        ("cet4-02", "英语四级 · 高频词库", "CET4 高频", 2, "进阶拓展高频", None, 507, 12, 52, "data/words-507.json", "data/essay-507.json"),
    ]
    conn.executemany(
        """INSERT INTO decks (
            id, series, short_series, part_index, subtitle, cefr_level,
            word_count, group_count, sentence_count, vocab_json_path, essay_json_path
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        existing_decks,
    )

    for deck_id, json_rel in [("cet4-01", "public/data/words-351.json"), ("cet4-02", "public/data/words-507.json")]:
        ds = json.loads((ROOT / json_rel).read_text(encoding="utf-8"))
        gmap = {g["id"]: g["name"] for g in ds["groups"]}
        rows = []
        for n in ds["nodes"]:
            wkey = n["word"].lower()
            rows.append((
                deck_id,
                wkey,
                n["word"],
                headword_map.get(wkey),
                n["groupId"],
                gmap.get(n["groupId"], ""),
                1 if n.get("isCenter") else 0,
                n.get("phoneticUs") or n.get("phonetic") or "",
                n.get("phoneticUk") or n.get("phonetic") or "",
                n.get("meaning", ""),
                json.dumps(n.get("meanings", []), ensure_ascii=False),
            ))
        conn.executemany(
            """INSERT INTO deck_words (
                deck_id, word_key, display_word, oxford_word_id, group_id, group_name,
                is_center, phonetic_us, phonetic_uk, meaning_zh, meanings_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            rows,
        )

    # 3. 写入完整注释字典
    conn.executemany(
        "INSERT INTO _schema_docs (table_name, column_name, data_type, nullable, description) VALUES (?, ?, ?, ?, ?)",
        SCHEMA_DOCS,
    )

    conn.commit()
    conn.execute("VACUUM")

    # 4. 校验
    integrity = conn.execute("PRAGMA integrity_check").fetchone()[0]
    fk_check = conn.execute("PRAGMA foreign_key_check").fetchall()
    assert integrity == "ok", f"integrity_check failed: {integrity}"
    assert not fk_check, f"foreign_key_check failed: {fk_check}"

    print(f"OK! Built SQLite DB -> {TARGET_DB} ({TARGET_DB.stat().st_size / 1024 / 1024:.2f} MB)")
    for tbl in ["words", "topics", "word_topics", "dictionary", "decks", "deck_words", "_schema_docs"]:
        cnt = conn.execute(f"SELECT COUNT(*) FROM {tbl}").fetchone()[0]
        print(f"  {tbl:14s}: {cnt} rows")
    hw_cnt = conn.execute("SELECT COUNT(*) FROM headwords").fetchone()[0]
    print(f"  {'headwords (VIEW)':14s}: {hw_cnt} headwords")
    matched = conn.execute("SELECT deck_id, COUNT(*), COUNT(oxford_word_id) FROM deck_words GROUP BY deck_id").fetchall()
    for d_id, tot, m in matched:
        print(f"  deck {d_id}: {tot} words (matched in Oxford words: {m})")

    conn.close()


if __name__ == "__main__":
    main()
